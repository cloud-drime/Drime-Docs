/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: online videos
 * inserted in documents as linked pictures.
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
  var MAX_WIDTH_MM = 160;
  var HOVER_MS = 120;
  var RESCAN_MS = 2000;
  var PLAY_BUTTON = 0.12;
  var IMAGE_FILE = /(^|\/)media\/|\.(png|jpe?g|gif|bmp|svg|emf|wmf|tiff?|webp)$/i;
  var WEB_URL = /^https?:\/\/[^\s]+$/i;
  var MODIFIERS = ['Shift', 'Control', 'Meta', 'Alt', 'AltGraph', 'CapsLock', 'Fn'];
  var idle = window.requestIdleCallback || function (fn) { return setTimeout(fn, 50); };

  var patterns = [];
  var kinds = Object.create(null);
  var linksSent = '';
  var bySrc = Object.create(null);
  var scannedAt = 0;
  var scanQueued = false;
  var hovered = null;
  var hoverKey = '';
  var hoverTimer = 0;
  var point = null;
  var lastSrc = '';
  var following = null;
  var suggestion = null;

  function builderDocument() {
    try {
      return api.getJsApi().GetDocument();
    } catch (e) {
      return null;
    }
  }

  function pictureCount() {
    try {
      return builderDocument().GetAllImages().length;
    } catch (e) {
      return -1;
    }
  }

  function currentParagraph() {
    try {
      return builderDocument().GetCurrentParagraph();
    } catch (e) {
      return null;
    }
  }

  function textOf(paragraph) {
    try {
      return paragraph ? paragraph.GetText() : null;
    } catch (e) {
      return null;
    }
  }

  function selectedPicture() {
    var found = null;
    (api.getSelectedElements() || []).forEach(function (element) {
      if (element.get_ObjectType() === Asc.c_oAscTypeSelectElement.Image) found = element.get_ObjectValue();
    });
    return found;
  }

  function waitForPicture(before, timeout) {
    return new Promise(function (resolve) {
      var started = Date.now();
      (function check() {
        var count = pictureCount();
        var picture = selectedPicture();
        if ((count > before || before < 0) && picture) resolve(picture);
        else if (Date.now() - started > timeout) resolve(null);
        else setTimeout(check, 100);
      })();
    });
  }

  function isWebVideo(video) {
    return !!video && typeof video.url === 'string' && WEB_URL.test(video.url);
  }

  function insertPicture(video) {
    if (!isWebVideo(video)) return Promise.resolve(null);
    var urls = (video.images || []).map(function (image) { return image.url; });
    var before = pictureCount();
    api.AddImageUrl(urls, undefined, video.token || undefined);
    return waitForPicture(before, 30000).then(function (picture) {
      if (!picture) return null;
      var ratio = video.ratio > 0 ? video.ratio : 16 / 9;
      var props = new Asc.asc_CImgProperty();
      props.put_Width(MAX_WIDTH_MM);
      props.put_Height(MAX_WIDTH_MM / ratio);
      if (props.asc_putTitle) props.asc_putTitle(video.title || '');
      if (props.asc_putDescription) props.asc_putDescription(video.description || video.title || video.url);
      api.ImgApply(props);
      var link = new Asc.CHyperlinkProperty();
      link.put_Value(video.url);
      link.put_ToolTip(video.title || video.url);
      api.add_Hyperlink(link);
      if (video.provider) kinds[video.url] = video.provider;
      scanSoon(true);
      return video.url;
    });
  }

  commands.videoInsert = function (video) {
    var done = host.historyGroup();
    return insertPicture(video).then(function (url) {
      if (url) done();
      return url;
    });
  };

  function baseName(src) {
    return String(src || '').replace(/[?#].*$/, '').replace(/^.*\//, '');
  }

  function objectsOf(value) {
    var out = [];
    Object.keys(value).forEach(function (key) {
      var item = value[key];
      if (item && typeof item === 'object') out.push(item);
    });
    return out;
  }

  function shapeOf(image) {
    return objectsOf(image).filter(function (item) { return item.parent && typeof item.parent === 'object'; })[0] || null;
  }

  function rasterOf(shape) {
    var queue = [shape];
    var seen = [];
    for (var depth = 0; depth < 3 && queue.length; depth++) {
      var next = [];
      for (var i = 0; i < queue.length; i++) {
        var keys = Object.keys(queue[i]);
        for (var k = 0; k < keys.length; k++) {
          if (keys[k] === 'parent') continue;
          var value = queue[i][keys[k]];
          if (typeof value === 'string' && IMAGE_FILE.test(value)) return value;
          if (value && typeof value === 'object' && !Array.isArray(value) && seen.indexOf(value) < 0 && seen.length < 400) {
            seen.push(value);
            next.push(value);
          }
        }
      }
      queue = next;
    }
    return '';
  }

  function webLinkOf(shape) {
    var drawing = shape.parent;
    var groups = objectsOf(drawing);
    for (var i = 0; i < groups.length; i++) {
      if (Array.isArray(groups[i])) continue;
      var inner = objectsOf(groups[i]);
      for (var j = 0; j < inner.length; j++) {
        var id = inner[j].id;
        if (typeof id === 'string' && /^https?:\/\//i.test(id)) return id;
      }
    }
    return '';
  }

  function holds(root, targets) {
    var seen = new Set();
    var queue = [root];
    for (var depth = 0; depth < 5 && queue.length; depth++) {
      var next = [];
      for (var i = 0; i < queue.length; i++) {
        var keys = Object.keys(queue[i]);
        for (var k = 0; k < keys.length; k++) {
          if (keys[k] === 'parent') continue;
          var value = queue[i][keys[k]];
          if (!value || typeof value !== 'object' || seen.has(value)) continue;
          if (targets.indexOf(value) >= 0) return true;
          seen.add(value);
          if (seen.size > 4000) return false;
          if (!(value instanceof Node) && value !== window) next.push(value);
        }
      }
      queue = next;
    }
    return false;
  }

  function hyperlinkOf(image, shape) {
    var paragraph = image.GetParentParagraph();
    if (!paragraph) return '';
    var targets = [shape, shape.parent];
    for (var i = 0, count = paragraph.GetElementsCount(); i < count; i++) {
      var element = paragraph.GetElement(i);
      if (element && element.GetClassType() === 'hyperlink' && holds(element, targets)) return element.GetLinkedText() || '';
    }
    return '';
  }

  function announce(links) {
    var key = links.join('\n');
    if (key === linksSent) return;
    linksSent = key;
    host.emit('media:links', links);
  }

  function scan() {
    scanQueued = false;
    scannedAt = Date.now();
    var doc = builderDocument();
    if (!doc) return;
    var map = Object.create(null);
    var links = [];
    var images = [];
    try {
      images = doc.GetAllImages();
    } catch (e) {}
    images.forEach(function (image) {
      try {
        var shape = shapeOf(image);
        var src = shape && baseName(rasterOf(shape));
        if (!src) return;
        var link = webLinkOf(shape) || hyperlinkOf(image, shape);
        var info = link ? {link: link, title: image.GetTitle() || ''} : null;
        if (!(src in map)) map[src] = info;
        else if (!info || !map[src] || map[src].link !== info.link) map[src] = null;
        if (link && links.indexOf(link) < 0) links.push(link);
      } catch (e) {}
    });
    bySrc = map;
    announce(links);
  }

  function scanSoon(now) {
    if (now) scannedAt = 0;
    if (scanQueued) return;
    scanQueued = true;
    idle(scan, {timeout: 600});
  }

  function sameRect(a, b) {
    return !!a && !!b && Math.round(a.x) === Math.round(b.x) && Math.round(a.y) === Math.round(b.y) && Math.round(a.w) === Math.round(b.w) && Math.round(a.h) === Math.round(b.h);
  }

  function setHover(next) {
    var key = next ? next.url + '|' + next.selected + '|' + [next.rect.x, next.rect.y, next.rect.w, next.rect.h].map(Math.round).join(',') : '';
    if (key === hoverKey) return;
    hoverKey = key;
    hovered = next;
    host.emit('media:hover', next ? {url: next.url, provider: next.provider, title: next.title, rect: next.rect, src: next.src, selected: next.selected} : null);
  }

  function probe() {
    hoverTimer = 0;
    if (!point || !host.pictureAt || following) return setHover(null);
    var hit = host.pictureAt(point.x, point.y);
    if (!hit) {
      lastSrc = '';
      return setHover(null);
    }
    if (hit.src !== lastSrc && Date.now() - scannedAt > RESCAN_MS) scan();
    lastSrc = hit.src;
    var info = bySrc[baseName(hit.src)];
    var provider = info && kinds[info.link];
    if (!provider) return setHover(null);
    setHover({src: hit.src, url: info.link, provider: provider, title: info.title, rect: hit.rect, selected: isSelected(hit.src)});
  }

  function isSelected(src) {
    try {
      var picture = selectedPicture();
      return !!picture && baseName(picture.get_ImageUrl()) === baseName(src);
    } catch (e) {
      return false;
    }
  }

  function inside(rect, x, y) {
    return x >= rect.x && y >= rect.y && x <= rect.x + rect.w && y <= rect.y + rect.h;
  }

  document.addEventListener('mousemove', function (event) {
    point = {x: event.clientX, y: event.clientY};
    clearTimeout(hoverTimer);
    if (event.buttons) {
      setHover(null);
      return;
    }
    if (hovered && !inside(hovered.rect, point.x, point.y)) setHover(null);
    hoverTimer = setTimeout(probe, HOVER_MS);
  }, {passive: true, capture: true});

  document.addEventListener('mouseout', function (event) {
    if (event.relatedTarget) return;
    clearTimeout(hoverTimer);
    point = null;
    setHover(null);
  }, true);

  document.addEventListener('wheel', function () {
    setHover(null);
  }, {passive: true, capture: true});

  function caretRect() {
    var caret = document.getElementById('id_target_cursor');
    if (!caret) return null;
    var rect = caret.getBoundingClientRect();
    return rect.height ? {x: rect.left, y: rect.top, w: rect.width, h: rect.height} : null;
  }

  function suggest(next) {
    suggestion = next;
    host.emit('media:paste-suggest', next ? {url: next.url, rect: next.rect, state: next.state} : null);
  }

  function dismiss() {
    if (suggestion) suggest(null);
  }

  function insertedAt(before, after, text) {
    if (after.length !== before.length + text.length) return -1;
    var common = 0;
    while (common < before.length && before.charCodeAt(common) === after.charCodeAt(common)) common++;
    for (var at = common; at >= 0 && at >= common - text.length; at--) {
      if (after.slice(at, at + text.length) === text && after.slice(0, at) === before.slice(0, at) && after.slice(at + text.length) === before.slice(at)) return at;
    }
    return -1;
  }

  document.addEventListener('paste', function (event) {
    dismiss();
    if (!patterns.length || !event.clipboardData) return;
    var text = String(event.clipboardData.getData('text/plain') || '').trim();
    if (!text || text.length > 2048 || /\s/.test(text)) return;
    if (!patterns.some(function (pattern) { return pattern.test(text); })) return;
    if (selectedPicture()) return;
    var before = textOf(currentParagraph());
    if (before === null) return;
    var started = Date.now();
    (function check() {
      var after = textOf(currentParagraph());
      var at = after === null ? -1 : insertedAt(before, after, text);
      if (at >= 0) {
        var rect = caretRect();
        if (rect) suggest({url: text, offset: at, text: after, rect: rect, state: 'ready'});
      } else if (Date.now() - started < 1500) {
        setTimeout(check, 40);
      }
    })();
  }, true);

  function accept() {
    if (!suggestion || suggestion.state !== 'ready') return;
    suggestion.state = 'busy';
    suggest(suggestion);
    host.emit('media:paste-accept', {url: suggestion.url});
  }

  document.addEventListener('keydown', function (event) {
    if (hovered) setHover(null);
    if (!suggestion) return;
    var plain = !event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey;
    if (event.key === 'Tab' && plain) {
      event.preventDefault();
      event.stopImmediatePropagation();
      accept();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopImmediatePropagation();
      dismiss();
    } else if (MODIFIERS.indexOf(event.key) < 0) {
      dismiss();
    }
  }, true);

  function videoAt(x, y) {
    if (!host.pictureAt) return null;
    var hit = host.pictureAt(x, y);
    if (!hit) return null;
    if (Date.now() - scannedAt > RESCAN_MS && hit.src !== lastSrc) scan();
    var info = bySrc[baseName(hit.src)];
    var provider = info && kinds[info.link];
    return provider ? {src: hit.src, rect: hit.rect, url: info.link, provider: provider, title: info.title} : null;
  }

  function onPlayButton(video, x, y) {
    var r = video.rect;
    var radius = Math.max(16, Math.min(r.w, r.h) * PLAY_BUTTON);
    var dx = x - (r.x + r.w / 2);
    var dy = y - (r.y + r.h / 2);
    return dx * dx + dy * dy <= radius * radius;
  }

  var pressed = null;

  function swallow(event) {
    event.preventDefault();
    event.stopImmediatePropagation();
  }

  document.addEventListener('pointerdown', function (event) {
    if (!event.isPrimary) return;
    dismiss();
    setHover(null);
    pressed = null;
    if (following && Date.now() - following.at > 400) {
      following = null;
      host.emit('media:stop', 'outside');
    }
    if (event.button !== 0 || event.shiftKey || event.ctrlKey || event.metaKey || event.altKey) return;
    var video = videoAt(event.clientX, event.clientY);
    if (!video || !onPlayButton(video, event.clientX, event.clientY)) return;
    pressed = {video: video, x: event.clientX, y: event.clientY};
    swallow(event);
  }, true);

  document.addEventListener('pointerup', function (event) {
    if (!pressed || !event.isPrimary) return;
    var press = pressed;
    pressed = null;
    swallow(event);
    if (Math.abs(event.clientX - press.x) > 6 || Math.abs(event.clientY - press.y) > 6) return;
    playPicture(press.video);
  }, true);

  ['mousedown', 'mouseup', 'click', 'dblclick'].forEach(function (name) {
    document.addEventListener(name, function (event) {
      if (pressed || (following && following.at && Date.now() - following.at < 400)) swallow(event);
    }, true);
  });

  if (host.onPainted) {
    host.onPainted(function () {
      if (suggestion) {
        var rect = caretRect();
        if (rect && !sameRect(rect, suggestion.rect)) {
          suggestion.rect = rect;
          suggest(suggestion);
        }
      }
      if (following) {
        var near = null;
        var best = Infinity;
        host.picturesOf(following.src).forEach(function (picture) {
          var r = picture.rect;
          var d = Math.abs(r.x - following.rect.x) + Math.abs(r.y - following.rect.y) + Math.abs(r.w - following.rect.w);
          if (d < best) {
            best = d;
            near = r;
          }
        });
        var clip = viewerClip();
        if (!sameRect(near, following.sent) || !sameRect(clip, following.clip)) {
          if (near) following.rect = near;
          following.sent = near;
          following.clip = clip;
          host.emit('media:rect', {id: following.id, rect: near, clip: clip});
        }
      }
    });
  }

  commands.videoSuggestion = function (action) {
    if (action === 'accept') accept();
    else dismiss();
    return true;
  };

  commands.videoReplaceLink = function (video) {
    var pending = suggestion;
    if (!pending || !isWebVideo(video)) return false;
    suggest(null);
    if (textOf(currentParagraph()) !== pending.text) return false;
    var done = host.historyGroup();
    return host
      .inAction(function () {
        var paragraph = api.getJsApi().GetDocument().GetCurrentParagraph();
        var range = null;
        for (var extra = -1; extra <= 1 && !range; extra++) {
          var candidate = paragraph.GetRange(pending.offset, pending.offset + pending.url.length + extra);
          if (candidate && candidate.GetText() === pending.url) range = candidate;
        }
        if (!range) return false;
        range.Select();
        range.Delete();
        return true;
      })
      .then(function (removed) {
        if (!removed) return false;
        return insertPicture(video).then(function (url) {
          if (url) done();
          else api.Undo();
          return url;
        });
      });
  };

  commands.videoLabels = function () {
    return true;
  };

  commands.videoPatterns = function (list) {
    patterns = (list || []).map(function (source) {
      try {
        return new RegExp(source, 'i');
      } catch (e) {
        return null;
      }
    }).filter(Boolean);
    return patterns.length;
  };

  commands.videoKinds = function (map) {
    kinds = Object.create(null);
    Object.keys(map || {}).forEach(function (link) {
      if (typeof map[link] === 'string') kinds[link] = map[link];
    });
    if (point && !hoverTimer) hoverTimer = setTimeout(probe, 0);
    return Object.keys(kinds).length;
  };

  function viewerClip() {
    var view = document.getElementById('id_viewer');
    if (!view) return null;
    var box = view.getBoundingClientRect();
    return {x: box.left, y: box.top, w: box.width, h: box.height};
  }

  function playPicture(video) {
    var clip = viewerClip();
    following = {id: 'video-' + Date.now(), src: video.src, rect: video.rect, sent: video.rect, clip: clip, at: Date.now()};
    setHover(null);
    host.emit('media:play', {id: following.id, url: video.url, provider: video.provider, title: video.title || '', rect: video.rect, clip: clip, context: 'edit'});
    return following.id;
  }

  function selectedSpot() {
    var picture = selectedPicture();
    if (!picture || !host.picturesOf) return null;
    var name = baseName(picture.get_ImageUrl());
    var anchor = point || {x: 0, y: 0};
    var found = null;
    var best = Infinity;
    host.picturesOf(function (spot) {
      return baseName(spot.src) === name;
    }).forEach(function (spot) {
      var r = spot.rect;
      var d = Math.abs(r.x + r.w / 2 - anchor.x) + Math.abs(r.y + r.h / 2 - anchor.y);
      if (d < best) {
        best = d;
        found = spot;
      }
    });
    return found;
  }

  commands.videoPlay = function (video) {
    if (!video || !video.url) return '';
    var spot = video.src && video.rect ? {src: video.src, rect: video.rect} : selectedSpot();
    if (!spot) return '';
    var info = bySrc[baseName(spot.src)];
    return playPicture({url: video.url, provider: video.provider, title: video.title || (info && info.title) || '', src: spot.src, rect: spot.rect});
  };

  commands.videoFollow = function (target) {
    if (!target) following = null;
    return true;
  };

  commands.videoHoverState = function () {
    return hovered ? {url: hovered.url, provider: hovered.provider, title: hovered.title, rect: hovered.rect, src: hovered.src} : null;
  };
})();
