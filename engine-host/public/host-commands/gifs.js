/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: animated GIF pictures
 * play in the document and presentation editors.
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

  var host = window.DocsBridge;
  if (!host) return;

  var api = host.api;
  var commands = host.commands;
  var LAYER_ID = 'docs-gif-layer';
  var CHIPS_ID = 'docs-gif-chips';
  var CACHE_RESERVE = 100;
  var documentApp = (/\/apps\/(\w+)\//.exec(location.pathname) || [])[1] === 'word';
  var proto = CanvasRenderingContext2D.prototype;
  var drawImage = proto.drawImage;
  var clearRect = proto.clearRect;
  var fillRect = proto.fillRect;
  var reducedMotion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : {matches: false};

  var kinds = new WeakMap();
  var caches = new WeakSet();
  var pending = new WeakSet();
  var entries = new Map();
  var blits = [];
  var viewer = null;
  var suspended = 0;
  var enabled = true;
  var scheduled = false;
  var refreshTimer = 0;
  var nodes = [];
  var items = [];
  var paused = Object.create(null);
  var played = Object.create(null);
  var selected = '';
  var hovered = -1;
  var labels = {play: 'Play', pause: 'Pause'};
  var spots = new WeakMap();
  var painted = [];

  function viewerCanvas() {
    if (!viewer || !viewer.isConnected) viewer = document.getElementById('id_viewer');
    return viewer;
  }

  function isGif(image) {
    if (!(image instanceof HTMLImageElement)) return false;
    var src = image.src;
    var known = kinds.get(image);
    if (known && known.src === src) return known.gif;
    var gif = false;
    if (/^data:image\/gif[;,]/i.test(src)) gif = true;
    else {
      try {
        gif = /\.gif$/i.test(new URL(src, location.href).pathname);
      } catch (e) {}
    }
    kinds.set(image, {src: src, gif: gif});
    return gif;
  }

  function placement(image, args) {
    var iw = image.naturalWidth || image.width;
    var ih = image.naturalHeight || image.height;
    if (args.length >= 9) return {sx: args[1], sy: args[2], sw: args[3], sh: args[4], dx: args[5], dy: args[6], dw: args[7], dh: args[8], iw: iw, ih: ih};
    if (args.length >= 5) return {sx: 0, sy: 0, sw: iw, sh: ih, dx: args[1], dy: args[2], dw: args[3], dh: args[4], iw: iw, ih: ih};
    return {sx: 0, sy: 0, sw: iw, sh: ih, dx: args[1], dy: args[2], dw: iw, dh: ih, iw: iw, ih: ih};
  }

  function apply(m, x, y) {
    return [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f];
  }

  function bounds(m, x, y, w, h) {
    var points = [apply(m, x, y), apply(m, x + w, y), apply(m, x, y + h), apply(m, x + w, y + h)];
    var xs = points.map(function (p) { return p[0]; });
    var ys = points.map(function (p) { return p[1]; });
    return {x: Math.min.apply(null, xs), y: Math.min.apply(null, ys), r: Math.max.apply(null, xs), b: Math.max.apply(null, ys)};
  }

  function punch(ctx, x, y, w, h) {
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = '#000';
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    if ('filter' in ctx) ctx.filter = 'none';
    fillRect.call(ctx, x, y, w, h);
    ctx.restore();
  }

  var opacity = Object.create(null);

  function plainSrc(src) {
    return String(src).replace(/[?#].*$/, '');
  }

  function scanOpaque(bytes) {
    if (bytes.length < 13 || String.fromCharCode(bytes[0], bytes[1], bytes[2]) !== 'GIF') return false;
    var width = bytes[6] | (bytes[7] << 8);
    var height = bytes[8] | (bytes[9] << 8);
    var at = 13;
    if (bytes[10] & 0x80) at += 3 * (1 << ((bytes[10] & 7) + 1));
    var skipBlocks = function () {
      while (at < bytes.length && bytes[at] !== 0) at += bytes[at] + 1;
      at++;
    };
    while (at < bytes.length) {
      var kind = bytes[at];
      if (kind === 0x3b) return true;
      if (kind === 0x21) {
        if (bytes[at + 1] === 0xf9 && bytes[at + 3] & 1) return false;
        at += 2;
        skipBlocks();
      } else if (kind === 0x2c) {
        var x = bytes[at + 1] | (bytes[at + 2] << 8);
        var y = bytes[at + 3] | (bytes[at + 4] << 8);
        var w = bytes[at + 5] | (bytes[at + 6] << 8);
        var h = bytes[at + 7] | (bytes[at + 8] << 8);
        if (x !== 0 || y !== 0 || w < width || h < height) return false;
        var packed = bytes[at + 9];
        at += 10;
        if (packed & 0x80) at += 3 * (1 << ((packed & 7) + 1));
        at++;
        skipBlocks();
      } else {
        return false;
      }
    }
    return false;
  }

  function isOpaque(src) {
    var key = plainSrc(src);
    var known = opacity[key];
    if (known !== undefined) return known === true;
    opacity[key] = 'pending';
    fetch(src)
      .then(function (response) { return response.ok ? response.arrayBuffer() : null; })
      .then(function (buffer) {
        opacity[key] = !!buffer && scanOpaque(new Uint8Array(buffer));
        if (opacity[key]) refreshSoon();
      })
      .catch(function () { opacity[key] = false; });
    return false;
  }

  function listOf(canvas, lists) {
    var list = lists.get(canvas);
    if (!list) lists.set(canvas, (list = []));
    return list;
  }

  function capture(ctx, image, args, lists) {
    lists = lists || entries;
    var canvas = ctx.canvas;
    var place = placement(image, args);
    if (!(place.dw > 0 && place.dh > 0 && place.sw > 0 && place.sh > 0)) return false;
    var m = ctx.getTransform();
    var area = bounds(m, place.dx, place.dy, place.dw, place.dh);
    var x = Math.max(0, Math.floor(area.x));
    var y = Math.max(0, Math.floor(area.y));
    var w = Math.min(canvas.width, Math.ceil(area.r)) - x;
    var h = Math.min(canvas.height, Math.ceil(area.b)) - y;
    if (w <= 0 || h <= 0) return false;
    var list = listOf(canvas, lists);
    var snap = null;
    if (ctx.globalAlpha < 1 || !isOpaque(image.src)) {
      var previous = list.recycle && list.recycle[list.length];
      snap = previous && previous.snap && previous.snap.width === w && previous.snap.height === h ? previous.snap : document.createElement('canvas');
      snap.width = w;
      snap.height = h;
      drawImage.call(snap.getContext('2d'), canvas, x, y, w, h, 0, 0, w, h);
    }
    var mask = null;
    if (documentApp && lists === entries) {
      mask = document.createElement('canvas');
      mask.width = w;
      mask.height = h;
      drawImage.call(mask.getContext('2d'), canvas, x, y, w, h, 0, 0, w, h);
    }
    punch(ctx, place.dx, place.dy, place.dw, place.dh);
    if (mask) {
      var cut = mask.getContext('2d');
      cut.globalCompositeOperation = 'destination-out';
      drawImage.call(cut, canvas, x, y, w, h, 0, 0, w, h);
    }
    list.push({src: image.src, image: image, m: [m.a, m.b, m.c, m.d, m.e, m.f], place: place, box: {x: x, y: y, w: w, h: h}, snap: snap, mask: mask, maskUrl: ''});
    if (lists === entries) schedule();
    return true;
  }

  function reset(canvas) {
    var list = entries.get(canvas);
    if (!list || !list.length) return;
    var fresh = [];
    fresh.recycle = list;
    list.forEach(function (entry) {
      if (entry.maskUrl) setTimeout(function () { URL.revokeObjectURL(entry.maskUrl); }, 2000);
    });
    entries.set(canvas, fresh);
    schedule();
  }

  function isCacheBlit(image, place) {
    return place.sx === 0 && place.sy === 0 && image.width - place.sw >= CACHE_RESERVE && image.height - place.sh >= CACHE_RESERVE;
  }

  function blit(ctx, image, args) {
    var place = placement(image, args);
    if (!caches.has(image)) {
      if (!isCacheBlit(image, place)) return drawImage.apply(ctx, args);
      caches.add(image);
      if (pending.has(image)) {
        pending.delete(image);
        refreshSoon();
      }
    }
    var m = ctx.getTransform();
    var sx = place.dw / place.sw;
    var sy = place.dh / place.sh;
    var map = m.multiply(new DOMMatrix([sx, 0, 0, sy, place.dx - place.sx * sx, place.dy - place.sy * sy]));
    var list = entries.get(image) || [];
    for (var i = 0; i < list.length; i++) {
      var entry = list[i];
      ctx.save();
      ctx.setTransform(map.multiply(new DOMMatrix(entry.m)));
      punch(ctx, entry.place.dx, entry.place.dy, entry.place.dw, entry.place.dh);
      ctx.restore();
    }
    var result = drawImage.apply(ctx, args);
    var target = bounds(m, place.dx, place.dy, place.dw, place.dh);
    blits = blits.filter(function (b) {
      return b.canvas !== image && (b.target.r <= target.x || b.target.x >= target.r || b.target.b <= target.y || b.target.y >= target.b);
    });
    blits.push({canvas: image, map: map, target: target});
    schedule();
    return result;
  }

  function spot(ctx, image, args) {
    var place = placement(image, args);
    if (!(place.dw >= 16 && place.dh >= 16)) return;
    var list = spots.get(ctx.canvas);
    if (!list) spots.set(ctx.canvas, (list = []));
    if (list.length < 500) list.push({src: image.src, m: ctx.getTransform(), place: place});
  }

  var capturing = null;

  function placementMatrix(entry) {
    var p = entry.place;
    return new DOMMatrix(entry.m).multiply(new DOMMatrix([p.dw / p.sw, 0, 0, p.dh / p.sh, p.dx - (p.sx * p.dw) / p.sw, p.dy - (p.sy * p.dh) / p.sh]));
  }

  function matrixOf(m) {
    return [m.a, m.b, m.c, m.d, m.e, m.f].map(function (value) {
      return Math.round(value * 10000) / 10000;
    });
  }

  function shoot(ctx, image, args) {
    var place = placement(image, args);
    var sx = place.dw / place.sw;
    var sy = place.dh / place.sh;
    var map = ctx.getTransform().multiply(new DOMMatrix([sx, 0, 0, sy, place.dx - place.sx * sx, place.dy - place.sy * sy]));
    var list = capturing.lists.get(image) || [];
    capturing.lists.set(image, []);
    capturing.shots.push({
      width: ctx.canvas.width,
      height: ctx.canvas.height,
      gifs: list.map(function (entry) {
        return {
          src: entry.src,
          width: entry.place.iw,
          height: entry.place.ih,
          matrix: matrixOf(map.multiply(placementMatrix(entry))),
          under: entry.snap ? {src: entry.snap.toDataURL('image/png'), width: entry.box.w, height: entry.box.h, matrix: matrixOf(map.multiply(new DOMMatrix([1, 0, 0, 1, entry.box.x, entry.box.y])))} : null,
        };
      }),
    });
    return drawImage.apply(ctx, args);
  }

  proto.drawImage = function (image) {
    var canvas = this.canvas;
    if (capturing) {
      if (image instanceof HTMLImageElement && isGif(image) && image.complete && image.naturalWidth && canvas.isConnected && canvas !== viewer) {
        if (capture(this, image, arguments, capturing.lists)) return;
      } else if (image instanceof HTMLCanvasElement && image.isConnected && !canvas.isConnected) {
        return shoot(this, image, arguments);
      }
    }
    if (enabled && !suspended && image instanceof HTMLImageElement && isGif(image) && image.complete && image.naturalWidth) {
      if (caches.has(canvas) || canvas === viewerCanvas()) {
        if (capture(this, image, arguments)) return;
      } else if (!canvas.isConnected) {
        pending.add(canvas);
      }
    } else if (enabled && !suspended && image instanceof HTMLCanvasElement && !image.isConnected && canvas === viewerCanvas()) {
      return blit(this, image, arguments);
    }
    if (documentApp && image instanceof HTMLImageElement && (!canvas.isConnected || canvas === viewerCanvas()) && !isGif(image)) spot(this, image, arguments);
    return drawImage.apply(this, arguments);
  };

  proto.clearRect = function (x, y) {
    if (x === 0 && y === 0 && caches.has(this.canvas)) {
      spots.delete(this.canvas);
      reset(this.canvas);
    }
    return clearRect.apply(this, arguments);
  };

  proto.fillRect = function (x, y, w, h) {
    var canvas = this.canvas;
    if (documentApp && x === 0 && y === 0 && w === canvas.width && h === canvas.height && canvas !== viewer && !canvas.isConnected) {
      caches.add(canvas);
      pending.delete(canvas);
      spots.delete(canvas);
      reset(canvas);
    } else if (x === 0 && y === 0 && canvas === viewer && w >= canvas.width && h >= canvas.height) {
      blits = [];
      spots.delete(canvas);
      reset(canvas);
      schedule();
    }
    return fillRect.apply(this, arguments);
  };

  function refreshSoon() {
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(function () {
      try {
        api.SetFontRenderingMode(3);
      } catch (e) {}
    }, 0);
  }

  function styles() {
    if (document.getElementById(LAYER_ID + '-style')) return;
    var style = document.createElement('style');
    style.id = LAYER_ID + '-style';
    style.textContent =
      '#' + LAYER_ID + '{position:absolute;overflow:hidden;pointer-events:none;contain:strict;}' +
      '#id_viewer.has-gifs{background-color:transparent!important;}' +
      '#' + LAYER_ID + ' .gif{position:absolute;left:0;top:0;transform-origin:0 0;will-change:transform;}' +
      '#' + LAYER_ID + ' .gif > *,#' + LAYER_ID + ' .gif .clip > *{position:absolute;left:0;top:0;transform-origin:0 0;max-width:none;}' +
      '#' + LAYER_ID + ' .gif .clip{-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat;-webkit-mask-size:100% 100%;mask-size:100% 100%;}' +
      '#' + CHIPS_ID + '{position:fixed;inset:0;pointer-events:none;z-index:6;overflow:hidden;}' +
      '#' + CHIPS_ID + ' button{position:absolute;display:flex;align-items:center;gap:4px;height:24px;padding:0 8px 0 6px;border:0;border-radius:8px;' +
      'font:600 11px/1 system-ui,-apple-system,"Segoe UI",sans-serif;letter-spacing:.02em;color:#fff;background:rgba(17,17,17,.72);' +
      'box-shadow:0 0 0 1px rgba(255,255,255,.14),0 2px 8px rgba(0,0,0,.24);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);' +
      'pointer-events:auto;cursor:pointer;opacity:0;transform:translateY(2px);transition:opacity 140ms ease,transform 140ms ease,background-color 120ms ease;}' +
      '#' + CHIPS_ID + ' button.is-shown{opacity:1;transform:none;}' +
      '#' + CHIPS_ID + ' button:hover{background:rgba(38,38,38,.86);}' +
      '#' + CHIPS_ID + ' button:focus-visible{outline:2px solid #fff;outline-offset:1px;}' +
      '#' + CHIPS_ID + ' svg{width:14px;height:14px;display:block;}' +
      '@media (prefers-reduced-motion:reduce){#' + CHIPS_ID + ' button{transition:none;}}';
    document.head.appendChild(style);
  }

  function layer() {
    var element = document.getElementById(LAYER_ID);
    var view = viewerCanvas();
    if (!view) return null;
    if (!element) {
      styles();
      element = document.createElement('div');
      element.id = LAYER_ID;
      element.setAttribute('aria-hidden', 'true');
    }
    if (element.nextSibling !== view) view.parentNode.insertBefore(element, view);
    element.style.left = view.style.left || view.offsetLeft + 'px';
    element.style.top = view.style.top || view.offsetTop + 'px';
    element.style.width = view.style.width || view.offsetWidth + 'px';
    element.style.height = view.style.height || view.offsetHeight + 'px';
    return element;
  }

  function chips() {
    var element = document.getElementById(CHIPS_ID);
    if (!element) {
      styles();
      element = document.createElement('div');
      element.id = CHIPS_ID;
      document.body.appendChild(element);
    }
    return element;
  }

  function css(m) {
    return 'matrix(' + [m.a, m.b, m.c, m.d, m.e, m.f].join(',') + ')';
  }

  function keyOf(list, index) {
    var src = list[index].src;
    var nth = 0;
    for (var i = 0; i < index; i++) if (list[i].src === src) nth++;
    return src.replace(/[?#].*$/, '') + '#' + nth;
  }

  function isPaused(key) {
    if (paused[key]) return true;
    return reducedMotion.matches && !played[key];
  }

  function collect() {
    var out = [];
    var view = viewerCanvas();
    blits.forEach(function (b) {
      var list = entries.get(b.canvas) || [];
      list.forEach(function (entry, index) {
        out.push({entry: entry, map: b.map, key: keyOf(list, index)});
      });
    });
    var direct = (view && entries.get(view)) || [];
    direct.forEach(function (entry, index) {
      out.push({entry: entry, map: new DOMMatrix(), key: keyOf(direct, index)});
    });
    return out;
  }

  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(render);
  }

  function nodeAt(index, root) {
    var node = nodes[index];
    if (!node) {
      var wrap = document.createElement('div');
      wrap.className = 'gif';
      var img = document.createElement('img');
      img.decoding = 'async';
      img.alt = '';
      var still = document.createElement('canvas');
      var clip = document.createElement('div');
      clip.className = 'clip';
      node = nodes[index] = {wrap: wrap, clip: clip, img: img, still: still, snap: null, src: '', key: '', paused: false, maskUrl: ''};
      clip.appendChild(img);
      clip.appendChild(still);
      wrap.appendChild(clip);
    }
    if (node.wrap.parentNode !== root) root.appendChild(node.wrap);
    return node;
  }

  function freeze(node, entry) {
    var still = node.still;
    var source = node.img.complete && node.img.naturalWidth ? node.img : entry.image;
    still.width = entry.place.iw;
    still.height = entry.place.ih;
    try {
      drawImage.call(still.getContext('2d'), source, 0, 0, still.width, still.height);
    } catch (e) {}
  }

  function render() {
    scheduled = false;
    var root = layer();
    var view = viewerCanvas();
    if (!root || !view) return;
    var visible = enabled && !suspended;
    root.style.display = visible ? '' : 'none';
    items = visible ? collect() : [];
    view.classList.toggle('has-gifs', items.length > 0);
    var ratio = view.width / (view.clientWidth || view.width) || 1;
    var scale = new DOMMatrix([1 / ratio, 0, 0, 1 / ratio, 0, 0]);
    items.forEach(function (item, index) {
      var entry = item.entry;
      var node = nodeAt(index, root);
      var p = entry.place;
      var toView = item.map;
      var area = bounds(toView, entry.box.x, entry.box.y, entry.box.w, entry.box.h);
      var onScreen = area.r > 0 && area.b > 0 && area.x < view.width && area.y < view.height;
      item.rect = {x: area.x / ratio, y: area.y / ratio, w: (area.r - area.x) / ratio, h: (area.b - area.y) / ratio};
      node.wrap.style.display = onScreen ? '' : 'none';
      node.wrap.style.transform = css(scale.multiply(toView));
      if (node.snap !== entry.snap) {
        if (node.snap && node.snap.parentNode === node.wrap) node.wrap.removeChild(node.snap);
        node.snap = entry.snap;
        if (entry.snap) node.wrap.insertBefore(entry.snap, node.wrap.firstChild);
      }
      if (entry.snap) entry.snap.style.transform = 'translate(' + entry.box.x + 'px,' + entry.box.y + 'px)';
      var placeMatrix = new DOMMatrix(entry.m).multiply(new DOMMatrix([p.dw / p.sw, 0, 0, p.dh / p.sh, p.dx - (p.sx * p.dw) / p.sw, p.dy - (p.sy * p.dh) / p.sh]));
      var masked = !!entry.mask;
      if (masked && !entry.maskUrl && !entry.maskPending) {
        entry.maskPending = true;
        entry.mask.toBlob(function (blob) {
          if (blob) entry.maskUrl = URL.createObjectURL(blob);
          schedule();
        });
      }
      var maskReady = !masked || !!entry.maskUrl;
      node.clip.style.transform = masked ? 'translate(' + entry.box.x + 'px,' + entry.box.y + 'px)' : '';
      node.clip.style.width = masked ? entry.box.w + 'px' : '';
      node.clip.style.height = masked ? entry.box.h + 'px' : '';
      node.clip.style.visibility = maskReady ? '' : 'hidden';
      if (node.maskUrl !== entry.maskUrl) {
        node.maskUrl = entry.maskUrl;
        var image = entry.maskUrl ? 'url(' + entry.maskUrl + ')' : '';
        node.clip.style.webkitMaskImage = image;
        node.clip.style.maskImage = image;
      }
      if (masked) placeMatrix = new DOMMatrix([1, 0, 0, 1, -entry.box.x, -entry.box.y]).multiply(placeMatrix);
      var transform = css(placeMatrix);
      node.img.style.transform = transform;
      node.still.style.transform = transform;
      node.img.width = p.iw;
      node.img.height = p.ih;
      var stop = isPaused(item.key);
      if (node.key !== item.key || node.src !== entry.src) {
        node.key = item.key;
        node.src = entry.src;
        node.paused = null;
        node.img.src = entry.src;
      }
      if (!onScreen && !stop) {
        node.img.style.visibility = 'hidden';
      } else {
        node.img.style.visibility = stop ? 'hidden' : '';
      }
      if (stop !== node.paused) {
        node.paused = stop;
        if (stop) freeze(node, entry);
        node.still.style.display = stop ? '' : 'none';
      }
    });
    for (var i = items.length; i < nodes.length; i++) {
      if (nodes[i].wrap.parentNode) nodes[i].wrap.parentNode.removeChild(nodes[i].wrap);
      nodes[i].img.removeAttribute('src');
      nodes[i].src = '';
      nodes[i].key = '';
    }
    nodes.length = Math.min(nodes.length, items.length);
    renderChips();
    painted.forEach(function (listener) {
      try {
        listener();
      } catch (e) {}
    });
  }

  var ICON_PAUSE = '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="4" y="3.5" width="2.6" height="9" rx="1" fill="currentColor"/><rect x="9.4" y="3.5" width="2.6" height="9" rx="1" fill="currentColor"/></svg>';
  var ICON_PLAY = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5.2 3.6v8.8a.8.8 0 0 0 1.2.7l6.9-4.4a.8.8 0 0 0 0-1.4L6.4 2.9a.8.8 0 0 0-1.2.7z" fill="currentColor"/></svg>';

  function renderChips() {
    var root = chips();
    var view = viewerCanvas();
    if (!view) return;
    var box = view.getBoundingClientRect();
    var moving = !!view.style.transform;
    var buttons = root.children;
    watch(view);
    items.forEach(function (item, index) {
      var button = buttons[index];
      if (!button) {
        button = document.createElement('button');
        button.type = 'button';
        button.addEventListener('pointerdown', stop, true);
        button.addEventListener('mousedown', stop, true);
        button.addEventListener('click', function (event) {
          stop(event);
          toggle(button.getAttribute('data-gif-key'));
        });
        root.appendChild(button);
      }
      var stopped = isPaused(item.key);
      var shown = index === hovered || (!!selected && item.entry.src.indexOf(selected) >= 0) || stopped;
      var label = stopped ? labels.play : labels.pause;
      if (button.getAttribute('data-gif-key') !== item.key) button.setAttribute('data-gif-key', item.key);
      if (button.getAttribute('data-state') !== (stopped ? 'paused' : 'playing')) {
        button.setAttribute('data-state', stopped ? 'paused' : 'playing');
        button.innerHTML = (stopped ? ICON_PLAY : ICON_PAUSE) + '<span>GIF</span>';
      }
      button.setAttribute('aria-label', label + ' GIF');
      button.title = label;
      var rect = item.rect;
      var inside = rect.w > 72 && rect.h > 40;
      button.style.left = Math.round(box.left + Math.max(0, rect.x) + 8) + 'px';
      button.style.top = Math.round(box.top + Math.min(box.height, rect.y + rect.h) - 32) + 'px';
      button.classList.toggle('is-shown', shown && inside && !moving && rect.y + rect.h > 0 && rect.x < box.width);
      button.tabIndex = shown ? 0 : -1;
    });
    while (buttons.length > items.length) root.removeChild(root.lastChild);
  }

  var watched = null;
  var observer = window.MutationObserver ? new MutationObserver(function () { renderChips(); }) : null;

  function watch(view) {
    if (!observer || watched === view) return;
    observer.disconnect();
    observer.observe(view, {attributes: true, attributeFilter: ['style']});
    watched = view;
  }

  function stop(event) {
    event.stopPropagation();
    if (event.type !== 'pointerdown') event.preventDefault();
  }

  function toggle(key) {
    if (!key) return;
    if (isPaused(key)) {
      delete paused[key];
      played[key] = true;
    } else {
      paused[key] = true;
      delete played[key];
    }
    schedule();
  }

  function hitTest(event) {
    var view = viewerCanvas();
    if (!view || !items.length) return -1;
    var box = view.getBoundingClientRect();
    var x = event.clientX - box.left;
    var y = event.clientY - box.top;
    for (var i = items.length - 1; i >= 0; i--) {
      var r = items[i].rect;
      if (r && x >= r.x && y >= r.y && x <= r.x + r.w && y <= r.y + r.h) return i;
    }
    return -1;
  }

  document.addEventListener('mousemove', function (event) {
    if (!items.length && hovered < 0) return;
    var next = hitTest(event);
    if (next !== hovered) {
      hovered = next;
      renderChips();
    }
  }, {passive: true, capture: true});

  function setSuspended(on) {
    suspended = Math.max(0, suspended + (on ? 1 : -1));
    schedule();
    refreshSoon();
  }

  api.asc_registerCallback('asc_onAnimPreviewStarted', function () { setSuspended(true); });
  api.asc_registerCallback('asc_onAnimPreviewFinished', function () { setSuspended(false); });

  api.asc_registerCallback('asc_onFocusObject', function (objects) {
    var next = '';
    (objects || []).forEach(function (object) {
      try {
        if (object.get_ObjectType() !== Asc.c_oAscTypeSelectElement.Image) return;
        var url = object.get_ObjectValue().get_ImageUrl();
        if (url && /\.gif$/i.test(String(url).replace(/[?#].*$/, ''))) next = String(url).replace(/^.*\//, '');
      } catch (e) {}
    });
    if (next !== selected) {
      selected = next;
      schedule();
    }
  });

  if (reducedMotion.addEventListener) reducedMotion.addEventListener('change', schedule);
  window.addEventListener('resize', schedule);

  commands.gifLayer = function (options) {
    options = options || {};
    if (options.labels) {
      labels.play = String(options.labels.play || labels.play);
      labels.pause = String(options.labels.pause || labels.pause);
    }
    if (typeof options.enabled === 'boolean' && options.enabled !== enabled) {
      enabled = options.enabled;
      refreshSoon();
    }
    schedule();
    return true;
  };

  commands.slideImagesWithGifs = function (indices, width) {
    var count = api.getCountPages();
    var valid = (indices || []).filter(function (index) {
      return index >= 0 && index < count;
    });
    var images;
    var taken;
    capturing = {lists: new Map(), shots: []};
    try {
      images = commands.slideImages(valid, width);
    } finally {
      taken = capturing;
      capturing = null;
    }
    var out = {};
    valid.forEach(function (index, n) {
      var shot = taken.shots[n];
      out[index] = {image: images[index], width: shot ? shot.width : 0, height: shot ? shot.height : 0, gifs: shot ? shot.gifs : []};
    });
    return out;
  };

  commands.gifState = function () {
    return items.map(function (item) {
      return {key: item.key, rect: item.rect, paused: isPaused(item.key)};
    });
  };

  function pictures(match) {
    var view = viewerCanvas();
    var out = [];
    if (!view || !documentApp) return out;
    var box = view.getBoundingClientRect();
    var ratio = view.width / (view.clientWidth || view.width) || 1;
    var layers = blits.map(function (b) {
      return {list: spots.get(b.canvas), map: b.map, clip: b.target};
    });
    layers.push({list: spots.get(view), map: new DOMMatrix(), clip: null});
    for (var i = layers.length - 1; i >= 0; i--) {
      var list = layers[i].list || [];
      for (var j = list.length - 1; j >= 0; j--) {
        var s = list[j];
        var area = bounds(layers[i].map.multiply(s.m), s.place.dx, s.place.dy, s.place.dw, s.place.dh);
        var clip = layers[i].clip;
        if (clip) area = {x: Math.max(area.x, clip.x), y: Math.max(area.y, clip.y), r: Math.min(area.r, clip.r), b: Math.min(area.b, clip.b)};
        if (area.r <= area.x || area.b <= area.y) continue;
        var picture = {src: s.src, area: area, rect: {x: box.left + area.x / ratio, y: box.top + area.y / ratio, w: (area.r - area.x) / ratio, h: (area.b - area.y) / ratio}};
        if (match(picture, ratio, box)) out.push(picture);
      }
    }
    return out;
  }

  host.pictureAt = function (x, y) {
    var found = pictures(function (picture) {
      var r = picture.rect;
      return x >= r.x && y >= r.y && x <= r.x + r.w && y <= r.y + r.h;
    });
    return found[0] || null;
  };

  host.picturesOf = function (src) {
    return pictures(
      typeof src === 'function'
        ? src
        : function (picture) {
            return picture.src === src;
          },
    );
  };

  host.onPainted = function (listener) {
    painted.push(listener);
  };

  commands.gifToggle = function (key) {
    toggle(key);
    return isPaused(key);
  };
})();
