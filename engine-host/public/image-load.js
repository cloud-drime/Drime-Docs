/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: document pictures
 * fetched in order, decoded off the main thread and drawn from bitmaps
 * sized for the screen.
 *
 * This program is a free software product. You can redistribute it and/or
 * modify it under the terms of the GNU Affero General Public License (AGPL)
 * version 3 as published by the Free Software Foundation, together with the
 * additional terms provided in the LICENSE file. It is distributed WITHOUT
 * ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or
 * FITNESS FOR A PARTICULAR PURPOSE. See the NOTICE file.
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
(function () {
  'use strict';

  var bridge = window.DocsBridge;
  if (!bridge || typeof createImageBitmap !== 'function' || typeof fetch !== 'function' || typeof WeakMap !== 'function') return;
  var SRC = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
  if (!SRC || !SRC.set || !SRC.get) return;

  var PIXEL = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
  var MEDIA = /\/cache\/files\/[^?#]*\/media\/[^?#]*\.(?:jpe?g|jfif|jpe|png|webp|bmp|avif)(?:[/?#]|$)/i;
  var MEDIA_URL_LIMIT = 2048;
  var NETWORK = 6;
  var DECODING = Math.min(6, Math.max(2, (navigator.hardwareConcurrency || 4) >> 1));
  var MICRO_EDGE = 384;
  var MAX_EDGE = 8192;
  var IDLE_MS = 2000;
  var AHEAD = 4;
  var BEHIND = 2;
  var RELEASE_MS = 120;
  var HOLD_MS = 300;
  var KEEP_BYTES = 16 * 1048576;
  var VISIBLE = 400;
  var screenEdge = Math.round(Math.max(screen.width || 0, screen.height || 0, 1280) * Math.max(1, window.devicePixelRatio || 1));
  var DISPLAY_EDGE = Math.min(MAX_EDGE, Math.max(1600, screenEdge));
  var memoryGb = navigator.deviceMemory || 4;
  var BUDGET = Math.min(3072, Math.max(1280, memoryGb * 320)) * 1048576;
  var app = (/\/apps\/(\w+)\//.exec(location.pathname) || [])[1];

  var records = new WeakMap();
  var live = new Set();
  var fetchQueue = [];
  var decodeQueue = [];
  var fetching = 0;
  var decoding = 0;
  var sequence = 0;
  var bitmapBytes = 0;
  var focus = 0;
  var viewEdge = 0;
  var rushing = 0;
  var background = 0;
  var BACKGROUND = Math.max(1, Math.floor(DECODING / 3));
  var stats = {
    displayEdge: DISPLAY_EDGE,
    budget: BUDGET,
    images: 0,
    fetched: 0,
    decoded: 0,
    upgrades: 0,
    requests: 0,
    redraws: 0,
    holds: 0,
    softShown: 0,
    softVisible: 0,
    gifSkips: 0,
    lastSharpAt: 0,
    errors: 0,
    lastError: '',
    evictions: 0,
    failed: 0,
    networkBytes: 0,
    startedAt: 0,
    firstReadyAt: 0,
    allReadyAt: 0,
  };

  function now() {
    return performance.now();
  }

  function isMedia(url) {
    return url.length <= MEDIA_URL_LIMIT && MEDIA.test(url);
  }

  function longEdge(record) {
    return Math.max(record.width, record.height);
  }

  function targetSize(record, edge) {
    var scale = Math.min(1, edge / longEdge(record));
    return {width: Math.max(1, Math.round(record.width * scale)), height: Math.max(1, Math.round(record.height * scale))};
  }

  function distance(record) {
    return record.order >= focus ? record.order - focus : (focus - record.order) * 3;
  }

  function near(record) {
    return record.order >= focus - BEHIND && record.order <= focus + AHEAD;
  }

  function restEdge(record) {
    var display = targetSize(record, DISPLAY_EDGE);
    var windowCost = (AHEAD + BEHIND + 1) * display.width * display.height * 4;
    var share = Math.max(0, BUDGET - windowCost) / Math.max(1, live.size);
    var area = share / 4;
    var edge = Math.sqrt((area * longEdge(record) * longEdge(record)) / (record.width * record.height));
    return Math.max(MICRO_EDGE, Math.min(DISPLAY_EDGE, Math.floor(edge)));
  }

  function displayBytes(record) {
    var display = targetSize(record, DISPLAY_EDGE);
    return display.width * display.height * 4;
  }

  function allFit() {
    var total = 0;
    live.forEach(function (record) {
      if (record.width) total += displayBytes(record);
    });
    return total <= BUDGET;
  }

  function wantedEdge(record) {
    return near(record) || allFit() ? DISPLAY_EDGE : restEdge(record);
  }

  function takeFirst(queue) {
    var best = -1;
    for (var i = 0; i < queue.length; i++) {
      if (best < 0 || queue[i].urgent > queue[best].urgent || (queue[i].urgent === queue[best].urgent && distance(queue[i]) < distance(queue[best]))) best = i;
    }
    return best < 0 ? null : queue.splice(best, 1)[0];
  }

  function forget(record) {
    records.delete(record.image);
    unsized(record.image);
    live.delete(record);
    if (record.bitmap) {
      bitmapBytes -= record.bitmap.width * record.bitmap.height * 4;
      record.bitmap.close();
      record.bitmap = null;
    }
    if (record.blobUrl) URL.revokeObjectURL(record.blobUrl);
    record.blobUrl = null;
    record.state = 'gone';
  }

  function native(record) {
    var image = record.image;
    var url = record.url;
    forget(record);
    stats.failed++;
    SRC.set.call(image, url);
    settle();
  }

  var releasing = [];
  var releaseTimer = 0;
  var lastRelease = -Infinity;

  function release(record) {
    releasing.push(record);
    if (releaseTimer) return;
    releaseTimer = setTimeout(flushReleases, Math.max(0, lastRelease + RELEASE_MS - now()));
  }

  function flushReleases() {
    releaseTimer = 0;
    lastRelease = now();
    var batch = releasing;
    releasing = [];
    batch.forEach(function (record) {
      if (record.state !== 'loading') return;
      record.state = 'ready';
      if (!stats.firstReadyAt) stats.firstReadyAt = now();
      record.image.addEventListener(
        'load',
        function () {
          drop(record);
        },
        {once: true},
      );
      sized(record);
      SRC.set.call(record.image, PIXEL);
    });
    settle();
  }

  var SIZES = ['width', 'naturalWidth', 'height', 'naturalHeight'];

  function sized(record) {
    var image = record.image;
    SIZES.forEach(function (name) {
      var vertical = name.toLowerCase().indexOf('height') >= 0;
      var natural = name.indexOf('natural') === 0;
      var set;
      Object.defineProperty(image, name, {
        configurable: true,
        get: function () {
          if (!natural && set !== undefined) return set;
          return vertical ? record.height : record.width;
        },
        set: function (value) {
          if (!natural) set = Number(value) || 0;
        },
      });
    });
  }

  function unsized(image) {
    SIZES.forEach(function (name) {
      delete image[name];
    });
  }

  function drop(record) {
    if (record.blobUrl) URL.revokeObjectURL(record.blobUrl);
    record.blobUrl = null;
    if (!near(record) || (record.blob && record.blob.size > KEEP_BYTES)) record.blob = null;
  }

  function bytes(record) {
    if (record.blob) return Promise.resolve(record.blob);
    return fetch(record.url, {credentials: 'same-origin', priority: record.urgent >= 3 ? 'high' : 'low'})
      .then(function (response) {
        if (!response.ok) throw new Error('HTTP ' + response.status);
        return response.blob();
      })
      .then(function (blob) {
        if (near(record) && blob.size <= KEEP_BYTES) record.blob = blob;
        return blob;
      });
  }

  function settle() {
    var pending = 0;
    live.forEach(function (record) {
      if (record.state === 'loading') pending++;
    });
    if (pending === 0 && !releasing.length) stats.allReadyAt = now();
  }

  function pumpNetwork() {
    while (fetching < (stats.fetched ? NETWORK : 2) && fetchQueue.length) {
      fetching++;
      load(takeFirst(fetchQueue));
    }
  }

  function load(record) {
    fetch(record.url, {credentials: 'same-origin', priority: record.order < NETWORK || record.urgent ? 'high' : 'low'})
      .then(function (response) {
        if (!response.ok) throw new Error('HTTP ' + response.status);
        return response.blob();
      })
      .then(function (blob) {
        if (record.state !== 'loading') return;
        stats.fetched++;
        stats.networkBytes += blob.size;
        record.size = blob.size;
        record.blob = blob;
        return dimensions(blob)
          .catch(function () {
            return null;
          })
          .then(function (size) {
            if (size && size.width > 0 && size.height > 0) return size;
            record.blobUrl = URL.createObjectURL(blob);
            return measure(record.blobUrl);
          })
          .then(function (size) {
            record.width = size.width;
            record.height = size.height;
            request(record, wantedEdge(record));
          });
      })
      .catch(function () {
        if (record.state === 'loading') native(record);
      })
      .then(function () {
        fetching--;
        pumpNetwork();
      });
  }

  function dimensions(blob) {
    return blob
      .slice(0, 131072)
      .arrayBuffer()
      .then(function (buffer) {
        var view = new DataView(buffer);
        var length = view.byteLength;
        if (length > 24 && view.getUint32(0) === 0x89504e47) return {width: view.getUint32(16), height: view.getUint32(20)};
        if (length < 4 || view.getUint16(0) !== 0xffd8) return null;
        var turned = false;
        var at = 2;
        while (at + 9 < length) {
          if (view.getUint8(at) !== 0xff) return null;
          var marker = view.getUint8(at + 1);
          if (marker === 0xff) {
            at++;
            continue;
          }
          var size = view.getUint16(at + 2);
          if (marker === 0xe1 && size > 16 && view.getUint32(at + 4) === 0x45786966 && turned === false) turned = rotated(view, at + 10, Math.min(length, at + 2 + size));
          else if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
            var height = view.getUint16(at + 5);
            var width = view.getUint16(at + 7);
            if (turned === null) return null;
            return turned ? {width: height, height: width} : {width: width, height: height};
          }
          at += 2 + size;
        }
        return null;
      });
  }

  function rotated(view, start, end) {
    if (start + 8 > end) return null;
    var mark = view.getUint16(start);
    if (mark !== 0x4949 && mark !== 0x4d4d) return null;
    var little = mark === 0x4949;
    var table = start + view.getUint32(start + 4, little);
    if (table + 2 > end) return null;
    var count = view.getUint16(table, little);
    for (var k = 0; k < count; k++) {
      var entry = table + 2 + k * 12;
      if (entry + 12 > end) return null;
      if (view.getUint16(entry, little) !== 0x0112) continue;
      var orientation = view.getUint16(entry + 8, little);
      return orientation >= 5 && orientation <= 8;
    }
    return false;
  }

  function measure(url) {
    return new Promise(function (resolve, reject) {
      var probe = new Image();
      probe.onload = function () {
        var size = {width: probe.naturalWidth, height: probe.naturalHeight};
        probe.onload = probe.onerror = null;
        if (size.width > 0 && size.height > 0) resolve(size);
        else reject(new Error('Empty image'));
      };
      probe.onerror = function () {
        reject(new Error('Undecodable image'));
      };
      SRC.set.call(probe, url);
    });
  }

  function request(record, edge) {
    edge = Math.min(Math.ceil(edge), longEdge(record), MAX_EDGE);
    if ((record.bitmap && record.bitmapEdge >= edge) || record.wanted >= edge) return;
    record.wanted = edge;
    stats.requests++;
    if (decodeQueue.indexOf(record) < 0) decodeQueue.push(record);
    pumpDecode();
  }

  function pumpDecode() {
    var waiting = [];
    while (decoding < (stats.decoded ? DECODING : 1) && decodeQueue.length) {
      var next = takeFirst(decodeQueue);
      if (next.urgent < 3 && next.bitmap && (rushing || background >= BACKGROUND)) {
        waiting.push(next);
        continue;
      }
      decoding++;
      decode(next);
    }
    Array.prototype.push.apply(decodeQueue, waiting);
  }

  function bitmapFrom(blob, size, quality, full) {
    var options = full ? {imageOrientation: 'from-image'} : {resizeWidth: size.width, resizeHeight: size.height, resizeQuality: quality, imageOrientation: 'from-image'};
    return createImageBitmap(blob, options).catch(function (error) {
      if (!(error instanceof TypeError)) throw error;
      delete options.imageOrientation;
      return createImageBitmap(blob, options);
    });
  }

  function decode(record) {
    var edge = record.wanted;
    var upgrade = !!record.bitmap;
    var rush = record.urgent >= 3;
    var later = !rush && upgrade;
    if (rush) rushing++;
    if (later) background++;
    if (upgrade && record.zoomed && edge >= longEdge(record) * 0.5 && longEdge(record) <= MAX_EDGE) edge = longEdge(record);
    record.zoomed = false;
    var size = targetSize(record, edge);
    bytes(record)
      .then(function (blob) {
        return bitmapFrom(blob, size, edge <= MICRO_EDGE ? 'medium' : 'high', size.width === record.width && size.height === record.height);
      })
      .then(function (bitmap) {
        var expected = record.width / record.height;
        if (Math.abs(bitmap.width / bitmap.height - expected) > 0.02 * expected) {
          bitmap.close();
          throw new Error('Orientation mismatch');
        }
        if (record.state === 'gone') {
          bitmap.close();
          return;
        }
        stats.decoded++;
        if (upgrade) stats.upgrades++;
        record.urgent = 0;
        keep(record, bitmap, Math.min(edge, longEdge(record)));
        if (record.state === 'loading') release(record);
        else repaint(rush && rushing === 1 ? 0 : 40);
      })
      .catch(function (error) {
        stats.errors++;
        stats.lastError = String(error).slice(0, 160);
        if (record.state === 'loading') native(record);
      })
      .then(function () {
        record.wanted = 0;
        if (rush) rushing--;
        if (later) background--;
        decoding--;
        pumpDecode();
        if (!rushing) evict();
      });
  }

  function keep(record, bitmap, edge) {
    if (record.bitmap) {
      bitmapBytes -= record.bitmap.width * record.bitmap.height * 4;
      record.bitmap.close();
    }
    record.bitmap = bitmap;
    record.bitmapEdge = edge;
    record.usedAt = now();
    bitmapBytes += bitmap.width * bitmap.height * 4;
  }

  function evict() {
    if (bitmapBytes <= BUDGET) return;
    var limit = now() - IDLE_MS;
    var fits = allFit();
    var oversized = [];
    var rest = [];
    live.forEach(function (record) {
      if (!record.bitmap || record.shrinking || record.usedAt >= limit) return;
      if (record.bitmapEdge > Math.min(DISPLAY_EDGE, longEdge(record))) oversized.push(record);
      else if (!fits && !near(record) && record.bitmapEdge > restEdge(record)) rest.push(record);
    });
    oversized.sort(function (a, b) {
      return a.usedAt - b.usedAt;
    });
    rest.sort(function (a, b) {
      return distance(b) - distance(a);
    });
    var freed = 0;
    oversized.concat(rest).forEach(function (record) {
      if (bitmapBytes - freed <= BUDGET) return;
      var edge = record.bitmapEdge > Math.min(DISPLAY_EDGE, longEdge(record)) ? Math.min(DISPLAY_EDGE, longEdge(record)) : restEdge(record);
      var size = targetSize(record, edge);
      freed += record.bitmap.width * record.bitmap.height * 4 - size.width * size.height * 4;
      shrink(record, edge);
    });
  }

  function shrink(record, edge) {
    edge = edge || MICRO_EDGE;
    var big = record.bitmap;
    var size = targetSize(record, edge);
    record.shrinking = true;
    stats.evictions++;
    createImageBitmap(big, {resizeWidth: size.width, resizeHeight: size.height, resizeQuality: 'medium'})
      .then(
        function (small) {
          if (record.bitmap !== big || record.state === 'gone') {
            small.close();
            return;
          }
          keep(record, small, edge);
          record.usedAt = 0;
        },
        function () {},
      )
      .then(function () {
        record.shrinking = false;
      });
  }

  var repaintTimer = 0;
  var zoom = null;
  var api = bridge.api;

  var redrawing = false;

  api.asc_registerCallback('asc_onZoomChange', function (value, type) {
    var before = zoom;
    zoom = {value: value, type: type};
    if (redrawing || !before || value === before.value) return;
    if (value < before.value) {
      live.forEach(function (record) {
        var display = Math.min(DISPLAY_EDGE, longEdge(record));
        if (record.bitmap && record.bitmapEdge > display && !record.shrinking) shrink(record, display);
      });
      return;
    }
    var factor = value / before.value;
    var recent = now() - 1500;
    live.forEach(function (record) {
      if (record.state !== 'ready' || !record.bitmap || !(record.seenAt > recent)) return;
      record.urgent = 3;
      record.zoomed = true;
      request(record, longEdge(record) * Math.max(record.seenW / record.width, record.seenH / record.height) * factor * 1.25);
    });
  });

  var showing = null;

  api.asc_registerCallback('asc_onDemonstrationSlideChanged', function (index) {
    showing = index;
  });
  api.asc_registerCallback('asc_onEndDemonstration', function () {
    showing = null;
    viewEdge = 0;
  });

  function redraw() {
    stats.redraws++;
    if (showing !== null && typeof api.DemonstrationGoToSlide === 'function') api.DemonstrationGoToSlide(showing);
    if (app === 'cell') {
      if (typeof api.asc_getZoom !== 'function') return;
      var scale = api.asc_getZoom();
      api.asc_setZoom(scale * 1.1);
      api.asc_setZoom(scale);
      return;
    }
    var last = zoom;
    redrawing = true;
    try {
      api.zoomIn();
      if (last && last.type === 2) api.zoomFitToPage();
      else if (last && last.type === 1) api.zoomFitToWidth();
      else api.zoom(last ? last.value : 100);
    } finally {
      redrawing = false;
    }
  }

  function repaint(delay) {
    if (repaintTimer && delay) return;
    clearTimeout(repaintTimer);
    repaintTimer = setTimeout(function () {
      repaintTimer = 0;
      try {
        redraw();
      } catch (e) {
      }
    }, delay);
  }

  var prefetchTimer = 0;
  var dwellTimer = 0;

  function nearEdge(record, fits) {
    return Math.min(longEdge(record), fits || !viewEdge ? DISPLAY_EDGE : Math.min(DISPLAY_EDGE, viewEdge));
  }

  function focusOn(record) {
    if (record.order === focus) return;
    focus = record.order;
    var fits = allFit();
    clearTimeout(dwellTimer);
    dwellTimer = setTimeout(function () {
      var recent = now() - 1500;
      live.forEach(function (other) {
        if (other.state === 'ready' && !other.blob && !other.wanted && other.seenAt > recent && other.size <= KEEP_BYTES) bytes(other).catch(function () {});
      });
    }, 1000);
    clearTimeout(prefetchTimer);
    prefetchTimer = setTimeout(function () {
      live.forEach(function (other) {
        if (!near(other)) {
          if (other.blob && other.state === 'ready' && !other.wanted) other.blob = null;
          return;
        }
        if (other.state !== 'ready' || !other.bitmap) return;
        var edge = nearEdge(other, fits);
        if (other.bitmapEdge >= edge * (fits ? 1 : 0.85)) return;
        if (!other.urgent) other.urgent = 1;
        request(other, edge);
      });
    }, fits ? 0 : HOLD_MS);
  }

  function track(image, url) {
    var record = {image: image, url: url, state: 'loading', order: sequence++, urgent: stats.allReadyAt ? 1 : 0, wanted: 0, bitmap: null, bitmapEdge: 0, usedAt: 0};
    records.set(image, record);
    live.add(record);
    if (!stats.startedAt) stats.startedAt = now();
    stats.allReadyAt = 0;
    stats.images++;
    fetchQueue.push(record);
    pumpNetwork();
  }

  Object.defineProperty(HTMLImageElement.prototype, 'src', {
    configurable: true,
    enumerable: SRC.enumerable,
    get: function () {
      var record = records.get(this);
      return record ? record.url : SRC.get.call(this);
    },
    set: function (value) {
      var url = String(value);
      var record = records.get(this);
      if (record) {
        if (record.url === url && record.state !== 'gone') {
          if (record.state === 'ready') SRC.set.call(this, PIXEL);
          return;
        }
        forget(record);
      }
      if (isMedia(url) && !/^(?:data|blob):/i.test(url)) track(this, url);
      else SRC.set.call(this, value);
    },
  });

  function drawWith(proto) {
    var draw = proto && proto.drawImage;
    if (typeof draw !== 'function') return;
    proto.drawImage = function (source, a, b, c, d, e, f, g, h) {
      var record = source instanceof HTMLImageElement ? records.get(source) : null;
      var bitmap = record && record.state === 'ready' ? record.bitmap : null;
      if (!bitmap) {
        var mark = source && this.canvas && !ours.has(this.canvas) ? marks.get(source) : null;
        if (mark && mark.entries.length && now() - mark.at < 500 && source.width && source.height) {
          mark.used = true;
          var t = this.getTransform();
          var count = arguments.length;
          var kx = (count >= 9 ? Math.abs(g / c) : count >= 5 ? Math.abs(c / source.width) : 1) * Math.sqrt(t.a * t.a + t.b * t.b);
          var ky = (count >= 9 ? Math.abs(h / d) : count >= 5 ? Math.abs(d / source.height) : 1) * Math.sqrt(t.c * t.c + t.d * t.d);
          painted(
            this.canvas,
            mark.entries.map(function (entry) {
              return {record: entry.record, w: entry.w * kx, h: entry.h * ky};
            }),
          );
        }
        return draw.apply(this, arguments);
      }
      record.usedAt = now();
      var n = arguments.length;
      var spanW = n >= 9 ? c / record.width : 1;
      var spanH = n >= 9 ? d / record.height : 1;
      var drawnW = n >= 9 ? g : n >= 5 ? c : record.width;
      var drawnH = n >= 9 ? h : n >= 5 ? d : record.height;
      var m = this.getTransform();
      var deviceW = (Math.abs(drawnW) * Math.sqrt(m.a * m.a + m.b * m.b)) / Math.max(Math.abs(spanW), 0.01);
      var deviceH = (Math.abs(drawnH) * Math.sqrt(m.c * m.c + m.d * m.d)) / Math.max(Math.abs(spanH), 0.01);
      var visible = deviceW >= VISIBLE || deviceH >= VISIBLE;
      if (visible && !redrawing) focusOn(record);
      if (visible && this.canvas && !ours.has(this.canvas)) painted(this.canvas, [{record: record, w: deviceW, h: deviceH}]);
      else want(record, deviceW, deviceH);
      var kx = bitmap.width / record.width;
      var ky = bitmap.height / record.height;
      if (n >= 9) return draw.call(this, bitmap, a * kx, b * ky, c * kx, d * ky, e, f, g, h);
      if (n >= 5) return draw.call(this, bitmap, a, b, c, d);
      return draw.call(this, bitmap, a, b, record.width, record.height);
    };
  }

  var shots = new WeakMap();
  var holds = new Map();
  var paints = new Map();
  var marks = new WeakMap();
  var ours = new WeakSet();
  var waits = [];
  var detached = [];
  var ticking = false;
  var tick = 0;
  var dragging = false;
  var pressed = null;

  window.addEventListener(
    'pointerdown',
    function (event) {
      pressed = {x: event.clientX, y: event.clientY};
    },
    true,
  );
  window.addEventListener(
    'pointermove',
    function (event) {
      if (pressed && event.buttons && Math.abs(event.clientX - pressed.x) + Math.abs(event.clientY - pressed.y) > 4) dragging = true;
    },
    true,
  );
  ['pointerup', 'pointercancel'].forEach(function (type) {
    window.addEventListener(
      type,
      function () {
        pressed = null;
        dragging = false;
      },
      true,
    );
  });

  function want(record, w, h) {
    var bitmap = record.bitmap;
    if (!bitmap || record.bitmapEdge >= Math.min(longEdge(record), MAX_EDGE)) return false;
    var needed = longEdge(record) * Math.max(w / record.width, h / record.height);
    if ((w > bitmap.width * 1.15 || h > bitmap.height * 1.15) && record.wanted < needed) {
      record.urgent = 3;
      request(record, needed * 1.25);
    }
    return bitmap.width < w * 0.85 || bitmap.height < h * 0.85;
  }

  function painted(canvas, entries) {
    if (!(canvas instanceof HTMLCanvasElement) || !canvas.isConnected) {
      var mark = marks.get(canvas);
      if (!mark || mark.tick !== tick) {
        mark = {tick: tick, at: 0, entries: [], used: false};
        marks.set(canvas, mark);
        detached.push(mark);
      }
      mark.at = now();
      if (mark.entries.length < 64) Array.prototype.push.apply(mark.entries, entries);
      schedule();
      return;
    }
    var soft = false;
    var shown = false;
    entries.forEach(function (entry) {
      var record = entry.record;
      if (want(record, entry.w, entry.h) && (entry.w >= VISIBLE || entry.h >= VISIBLE)) soft = true;
      if (entry.w < VISIBLE && entry.h < VISIBLE) return;
      shown = true;
      record.seenW = entry.w;
      record.seenH = entry.h;
      record.seenAt = now();
    });
    if (!shown) return;
    viewEdge = showing !== null ? Math.max(viewEdge, canvas.width, canvas.height) : Math.max(canvas.width, canvas.height);
    if (soft && !dragging && !hold(canvas)) stats.softVisible++;
    if (!soft) stats.lastSharpAt = now();
    paints.set(canvas, paints.get(canvas) || soft);
    schedule();
  }

  function schedule() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(settlePaints);
  }

  function settlePaints() {
    ticking = false;
    tick++;
    detached.forEach(function (mark) {
      if (mark.used) return;
      mark.entries.forEach(function (entry) {
        want(entry.record, entry.w, entry.h);
      });
    });
    detached = [];
    paints.forEach(function (soft, canvas) {
      if (soft) return;
      if (holds.has(canvas)) unhold(canvas, false);
      else snapshot(canvas);
    });
    paints.clear();
  }

  function snapshot(canvas) {
    if (!canvas.width || !canvas.height) return;
    var shot = shots.get(canvas);
    if (!shot || shot.width !== canvas.width || shot.height !== canvas.height) {
      shot = document.createElement('canvas');
      ours.add(shot);
      shot.width = canvas.width;
      shot.height = canvas.height;
      shots.set(canvas, shot);
    }
    var context = shot.getContext('2d');
    context.clearRect(0, 0, shot.width, shot.height);
    context.drawImage(canvas, 0, 0);
  }

  function hold(canvas) {
    if (holds.has(canvas)) return true;
    var shot = shots.get(canvas);
    if (!shot || shot.width !== canvas.width || shot.height !== canvas.height || !canvas.parentNode) return false;
    var cover = document.createElement('canvas');
    ours.add(cover);
    cover.width = shot.width;
    cover.height = shot.height;
    cover.style.cssText = canvas.style.cssText;
    cover.style.pointerEvents = 'none';
    cover.getContext('2d').drawImage(shot, 0, 0);
    canvas.parentNode.insertBefore(cover, canvas.nextSibling);
    holds.set(canvas, {
      cover: cover,
      since: now(),
      timer: setTimeout(function () {
        unhold(canvas, true);
      }, HOLD_MS),
    });
    return true;
  }

  function unhold(canvas, late) {
    var entry = holds.get(canvas);
    if (!entry) return;
    holds.delete(canvas);
    clearTimeout(entry.timer);
    entry.cover.remove();
    stats.holds++;
    if (late) stats.softShown++;
    waits.push(now() - entry.since);
    if (waits.length > 1000) waits.shift();
  }

  function held(canvas) {
    return holds.has(canvas);
  }

  function patternWith(proto) {
    var pattern = proto && proto.createPattern;
    if (typeof pattern !== 'function') return;
    proto.createPattern = function (source, repetition) {
      var record = source instanceof HTMLImageElement ? records.get(source) : null;
      var bitmap = record && record.state === 'ready' ? record.bitmap : null;
      if (!bitmap) return pattern.apply(this, arguments);
      record.usedAt = now();
      var made = pattern.call(this, bitmap, repetition);
      if (made && typeof made.setTransform === 'function' && typeof DOMMatrix === 'function') {
        made.setTransform(new DOMMatrix().scaleSelf(record.width / bitmap.width, record.height / bitmap.height));
      }
      return made;
    };
  }

  function gifBytesOnly(proto) {
    var override = proto && proto.overrideMimeType;
    var response = proto && Object.getOwnPropertyDescriptor(proto, 'response');
    if (app !== 'slide' || typeof override !== 'function' || !response || !response.get) return;
    var EMPTY = new ArrayBuffer(0);
    var binary = new WeakMap();
    proto.overrideMimeType = function (type) {
      if (/x-user-defined/i.test(String(type))) binary.set(this, {skip: undefined});
      return override.apply(this, arguments);
    };
    Object.defineProperty(proto, 'response', {
      configurable: true,
      enumerable: response.enumerable,
      get: function () {
        var value = response.get.call(this);
        var entry = binary.get(this);
        if (!entry || this.readyState !== 4 || !(value instanceof ArrayBuffer)) return value;
        if (entry.skip === undefined) {
          var head = new Uint8Array(value, 0, Math.min(4, value.byteLength));
          entry.skip = isMedia(String(this.responseURL)) && !(head.length === 4 && head[0] === 0x47 && head[1] === 0x49 && head[2] === 0x46 && head[3] === 0x38);
          if (entry.skip) stats.gifSkips++;
        }
        return entry.skip ? EMPTY : value;
      },
    });
  }

  drawWith(window.CanvasRenderingContext2D && CanvasRenderingContext2D.prototype);
  drawWith(window.OffscreenCanvasRenderingContext2D && OffscreenCanvasRenderingContext2D.prototype);
  patternWith(window.CanvasRenderingContext2D && CanvasRenderingContext2D.prototype);
  patternWith(window.OffscreenCanvasRenderingContext2D && OffscreenCanvasRenderingContext2D.prototype);
  gifBytesOnly(window.XMLHttpRequest && XMLHttpRequest.prototype);

  window.DocsImageLoad = {
    held: held,
    settled: function (count) {
      var done = 0;
      live.forEach(function (record) {
        if (record.order < count && record.state !== 'loading') done++;
      });
      return sequence >= count && done >= count;
    },
    stats: function () {
      var pending = 0;
      live.forEach(function (record) {
        if (record.state === 'loading') pending++;
      });
      var sorted = waits.slice().sort(function (a, b) {
        return a - b;
      });
      var at = function (p) {
        return sorted.length ? Math.round(sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))]) : null;
      };
      return Object.assign({}, stats, {pending: pending, bitmapBytes: bitmapBytes, tracked: live.size, focus: focus, memoryGb: memoryGb, holdP50: at(0.5), holdP95: at(0.95)});
    },
  };
})();
