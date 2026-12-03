/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: zoom, rulers and
 * guides of the presentation editor.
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
  var post = host.post;

  var view = {rulers: false, smartGuides: true};

  function emit() {
    post({type: 'events', events: [{name: 'slide:view', args: [Object.assign({}, view)]}]});
  }

  api.asc_registerCallback('asc_onDocumentContentReady', function () {
    api.asc_SetViewRulers(view.rulers);
    api.asc_setShowSmartGuides(view.smartGuides);
    emit();
  });

  commands.viewSet = function (key, value) {
    if (key === 'rulers') {
      view.rulers = !!value;
      api.asc_SetViewRulers(view.rulers);
    } else if (key === 'smartGuides') {
      view.smartGuides = !!value;
      api.asc_setShowSmartGuides(view.smartGuides);
    } else {
      throw new Error('Unknown view setting ' + key);
    }
    emit();
    return Object.assign({}, view);
  };

  var TOUCH = new URLSearchParams(location.search).get('mobile') === '1';
  var TAP_MS = 350;
  var TAP_GAP_MS = 350;
  var TAP_SLOP_PX = 24;
  var CLICK_RESET_MS = 520;
  var REQUEST_FRESH_MS = 3000;
  var touch = {down: null, last: null, lastDown: 0, reading: false, pending: null, inText: false};

  api.asc_registerCallback('asc_onFocusObject', function (elements) {
    touch.inText = (elements || []).some(function (element) {
      return element && element.get_ObjectType && element.get_ObjectType() === Asc.c_oAscTypeSelectElement.Paragraph;
    });
  });

  function canEdit() {
    var config = host.config();
    if (!config) return false;
    var permissions = (config.document && config.document.permissions) || {};
    return (config.editorConfig || {}).mode !== 'view' && permissions.edit !== false;
  }

  function apart(a, b) {
    return Math.abs(a.x - b.x) > TAP_SLOP_PX || Math.abs(a.y - b.y) > TAP_SLOP_PX;
  }

  function clickAt(x, y) {
    var target = document.elementFromPoint(x, y);
    if (!target || !onStage(target)) return false;
    var init = {clientX: x, clientY: y, screenX: x, screenY: y, button: 0, buttons: 1, pointerId: 1, pointerType: 'mouse', isPrimary: true, bubbles: true, cancelable: true, view: window};
    target.dispatchEvent(new PointerEvent('pointerdown', init));
    init.buttons = 0;
    target.dispatchEvent(new PointerEvent('pointerup', init));
    return true;
  }

  function openKeyboard() {
    if (!touch.inText) return;
    var area = document.getElementById('area_id');
    if (area && area.readOnly) area.readOnly = false;
    api.asc_enableKeyEvents(true);
    if (area && document.activeElement !== area) area.focus();
  }

  function editAt(point) {
    touch.pending = null;
    touch.reading = false;
    api.asc_removeRestriction(Asc.c_oAscRestrictionType.View);
    var x = Number(point.x);
    var y = Number(point.y);
    if (!isFinite(x) || !isFinite(y)) return false;
    setTimeout(function () {
      if (!clickAt(x, y)) return;
      setTimeout(openKeyboard, 0);
    }, Math.max(0, touch.lastDown + CLICK_RESET_MS - performance.now()));
    return true;
  }

  commands.viewReadOnly = function (readOnly) {
    var view = Asc.c_oAscRestrictionType.View;
    var pending = touch.pending;
    touch.pending = null;
    touch.reading = !!readOnly;
    if (readOnly) api.asc_addRestriction(view);
    else if (pending && performance.now() - pending.at < REQUEST_FRESH_MS) editAt(pending);
    else api.asc_removeRestriction(view);
    return true;
  };

  if (TOUCH) {
    window.addEventListener(
      'pointerdown',
      function (event) {
        if (event.pointerType !== 'touch') return;
        touch.lastDown = performance.now();
        touch.down = event.isPrimary ? {x: event.clientX, y: event.clientY, at: touch.lastDown, id: event.pointerId} : null;
        if (!event.isPrimary) touch.last = null;
      },
      true,
    );
    window.addEventListener(
      'pointercancel',
      function () {
        touch.down = null;
        touch.last = null;
      },
      true,
    );
    window.addEventListener(
      'pointerup',
      function (event) {
        var down = touch.down;
        if (event.pointerType !== 'touch' || !down || down.id !== event.pointerId) return;
        touch.down = null;
        var now = performance.now();
        var tap = {x: event.clientX, y: event.clientY, at: now};
        if (now - down.at > TAP_MS || apart(down, tap)) {
          touch.last = null;
          return;
        }
        var last = touch.last;
        touch.last = tap;
        if (!last || now - last.at > TAP_GAP_MS || apart(last, tap)) return;
        touch.last = null;
        if (!touch.reading || !canEdit() || !onStage(event.target)) return;
        touch.pending = tap;
        post({type: 'events', events: [{name: 'slide:edit-request', args: [{x: tap.x, y: tap.y}]}]});
      },
      true,
    );
  }

  var MIN_ZOOM = 10;
  var MAX_ZOOM = 500;
  var STEPS = [10, 25, 33, 50, 67, 75, 90, 100, 125, 150, 200, 300, 400, 500];
  var PX_PER_MM = 96 / 25.4;
  var EMU_PER_MM = 36000;
  var SLIDE_BORDER = 10;
  var GLIDE_TIME = 0.08;
  var PINCH_TIME = 0.025;
  var WHEEL_SETTLE = 160;
  var LAYERS = ['id_viewer', 'id_viewer_overlay', 'docs-gif-layer'];
  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var zoom = {value: 100, rect: null, loop: null, pointer: null, gesture: 1, committing: false};
  var preview = null;

  api.asc_registerCallback('asc_onZoomChange', function (percent) {
    if (percent > 0) zoom.value = percent;
    if (preview && !zoom.committing) drop();
  });

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function viewer() {
    return document.getElementById('id_viewer');
  }

  function slideMm() {
    return {width: api.get_PresentationWidth() / EMU_PER_MM, height: api.get_PresentationHeight() / EMU_PER_MM};
  }

  function reachable(test, depth) {
    var seen = new Set();
    var level = [api];
    for (var d = 0; d <= depth && level.length; d++) {
      var next = [];
      for (var i = 0; i < level.length; i++) {
        var node = level[i];
        if (!node || typeof node !== 'object' || seen.has(node) || node instanceof Node || node instanceof Window || ArrayBuffer.isView(node)) continue;
        seen.add(node);
        if (test(node)) return node;
        var keys = Object.keys(node);
        if (keys.length > 2000) continue;
        for (var k = 0; k < keys.length; k++) {
          var child = node[keys[k]];
          if (child && typeof child === 'object') next.push(child);
        }
      }
      level = next;
    }
    return null;
  }

  function slideSize(percent) {
    var mm = slideMm();
    var scale = (percent * PX_PER_MM) / 100;
    return {width: mm.width * scale, height: mm.height * scale};
  }

  function fitsSlide(rect) {
    var size = slideSize(zoom.value);
    return Math.abs(rect.right - rect.left - size.width) <= 2 && Math.abs(rect.bottom - rect.top - size.height) <= 2;
  }

  function pageRect() {
    if (zoom.rect && fitsSlide(zoom.rect)) return zoom.rect;
    zoom.rect = reachable(function (node) {
      return typeof node.left === 'number' && typeof node.right === 'number' && typeof node.top === 'number' && typeof node.bottom === 'number' && fitsSlide(node);
    }, 3);
    return zoom.rect;
  }

  function paintLoop() {
    if (!zoom.loop) {
      zoom.loop = reachable(function (node) {
        return node.requestAnimationFrame === window.requestAnimationFrame && typeof node.engine === 'function' && typeof node.interval === 'number';
      }, 3);
      if (zoom.loop) zoom.rest = zoom.loop.interval;
    }
    return zoom.loop;
  }

  function paintNow() {
    var loop = paintLoop();
    if (loop) loop.engine();
  }

  function paintEveryFrame(on) {
    var loop = paintLoop();
    if (loop) loop.interval = on ? 0 : zoom.rest;
  }

  function placeAxis(position, size, room) {
    if (size + 2 * SLIDE_BORDER < room) return (room - size) / 2;
    return clamp(position, room - size - SLIDE_BORDER - 1, SLIDE_BORDER);
  }

  function placeSlide(left, top) {
    var view = viewer();
    var rect = pageRect();
    if (!view || !rect) return;
    var maxX = api.GetDocWidthPx() - view.clientWidth - 1;
    if (maxX > 0) {
      api.ViewScrollToX(0);
      api.ViewScrollToX(Math.round(clamp(rect.left - left, 0, maxX)));
    }
    var height = api.GetDocHeightPx() / Math.max(1, api.getCountPages());
    var minY = api.getCurrentPage() * height;
    var maxY = minY + height - view.clientHeight - 1;
    if (maxY > minY) api.ViewScrollToY(Math.round(clamp(api.GetCurrentPixOffsetY() + rect.top - top, minY, maxY)));
  }

  function layers() {
    return LAYERS.map(function (id) {
      return document.getElementById(id);
    })
      .concat([document.querySelector('[data-selection-wash="id_viewer_overlay"]')])
      .filter(Boolean);
  }

  function showPreview() {
    var base = preview.base;
    var scale = preview.rect.width / base.width;
    var transform = 'translate(' + (preview.rect.left - base.left * scale) + 'px,' + (preview.rect.top - base.top * scale) + 'px) scale(' + scale + ')';
    layers().forEach(function (layer) {
      layer.style.transformOrigin = '0 0';
      layer.style.transform = transform;
    });
    post({type: 'events', events: [{name: 'asc_onZoomChange', args: [preview.zoom, 0]}]});
  }

  function clearPreview() {
    layers().forEach(function (layer) {
      layer.style.transform = '';
      layer.style.transformOrigin = '';
      layer.style.willChange = '';
    });
    var caret = document.getElementById('id_target_cursor');
    if (caret) caret.style.visibility = '';
  }

  function drop() {
    if (!preview) return;
    cancelAnimationFrame(preview.frame);
    clearTimeout(preview.timer);
    preview = null;
    clearPreview();
  }

  function commit() {
    if (!preview) return;
    var done = preview;
    cancelAnimationFrame(done.frame);
    clearTimeout(done.timer);
    preview = null;
    zoom.committing = true;
    try {
      api.zoom(done.zoom);
      placeSlide(done.rect.left, done.rect.top);
      paintNow();
    } finally {
      zoom.committing = false;
      clearPreview();
    }
    if (done.done) done.done();
  }

  function resize(percent, anchor) {
    var view = viewer();
    var size = slideSize(percent);
    var rect = preview.rect;
    var x = anchor ? anchor.x : view.clientWidth / 2;
    var y = anchor ? anchor.y : view.clientHeight / 2;
    var left = x - ((x - rect.left) / rect.width) * size.width;
    var top = y - ((y - rect.top) / rect.height) * size.height;
    preview.zoom = percent;
    preview.rect = {left: placeAxis(left, size.width, view.clientWidth), top: placeAxis(top, size.height, view.clientHeight), width: size.width, height: size.height};
  }

  function settleLater() {
    clearTimeout(preview.timer);
    var wait = Math.max(0, preview.settleAt - performance.now());
    preview.timer = setTimeout(function () {
      if (preview && !preview.frame) commit();
    }, wait);
  }

  function stepPreview(now) {
    if (!preview) return;
    var seconds = clamp((now - preview.last) / 1000, 0, 0.05);
    preview.last = now;
    var current = Math.log(preview.zoom);
    var goal = Math.log(preview.target);
    var next = current + (goal - current) * (1 - Math.exp(-seconds / preview.time));
    var arrived = Math.abs(goal - next) < 0.002;
    resize(arrived ? preview.target : Math.exp(next), preview.anchor);
    showPreview();
    if (arrived) {
      preview.frame = 0;
      settleLater();
    } else {
      preview.frame = requestAnimationFrame(stepPreview);
    }
  }

  function startPreview() {
    var view = viewer();
    var rect = view && pageRect();
    if (!rect) return false;
    var base = {left: rect.left, top: rect.top, width: rect.right - rect.left, height: rect.bottom - rect.top};
    preview = {base: base, rect: Object.assign({}, base), zoom: zoom.value, target: zoom.value, anchor: null, time: GLIDE_TIME, settleAt: 0, last: performance.now(), frame: 0, timer: 0, done: null};
    layers().forEach(function (layer) {
      layer.style.willChange = 'transform';
    });
    var caret = document.getElementById('id_target_cursor');
    if (caret) caret.style.visibility = 'hidden';
    return true;
  }

  function anchorIn(point) {
    var frame = document.getElementById('id_main_view');
    if (!point || !frame) return null;
    var box = frame.getBoundingClientRect();
    return {x: point.x - box.left, y: point.y - box.top};
  }

  function glideZoom(target, options) {
    options = options || {};
    target = clamp(target, MIN_ZOOM, MAX_ZOOM);
    if (!preview && !startPreview()) {
      api.zoom(target);
      if (options.done) options.done();
      return;
    }
    preview.target = target;
    preview.anchor = anchorIn(options.anchor);
    preview.time = options.time || GLIDE_TIME;
    preview.done = options.done || null;
    preview.settleAt = performance.now() + (options.settle || 0);
    clearTimeout(preview.timer);
    if (reducedMotion.matches) {
      resize(target, preview.anchor);
      commit();
      return;
    }
    if (!preview.frame) {
      preview.last = performance.now();
      preview.frame = requestAnimationFrame(stepPreview);
    }
  }

  function zoomTarget() {
    return preview ? preview.target : zoom.value;
  }

  function fitValue() {
    var view = viewer();
    var mm = slideMm();
    if (!view || !mm.width || !mm.height) return null;
    var horizontal = (100 * (view.clientWidth - 2 * SLIDE_BORDER)) / (mm.width * PX_PER_MM);
    var vertical = (100 * (view.clientHeight - 2 * SLIDE_BORDER)) / (mm.height * PX_PER_MM);
    return Math.max(5, Math.floor(Math.min(horizontal, vertical) - 0.5));
  }

  function zoomFit() {
    var fit = fitValue();
    if (fit === null) return api.zoomFitToPage();
    glideZoom(fit, {
      done: function () {
        api.zoomFitToPage();
      },
    });
  }

  function zoomStep(direction, anchor) {
    var current = Math.round(zoomTarget());
    var next =
      direction > 0
        ? STEPS.filter(function (value) {
            return value > current;
          })[0]
        : STEPS.filter(function (value) {
            return value < current;
          }).pop();
    if (next) glideZoom(next, {anchor: anchor});
  }

  commands.viewZoom = function (value) {
    if (value === 'page') zoomFit();
    else if (value === 'width') {
      drop();
      api.zoomFitToWidth();
    } else glideZoom(Math.round(value));
    return true;
  };

  commands.viewZoomStep = function (direction) {
    zoomStep(direction > 0 ? 1 : -1);
    return true;
  };

  function onStage(target) {
    var stage = document.getElementById('id_main');
    return !!(stage && target && stage.contains(target));
  }

  var STRIP_GLIDE_TIME = 0.09;
  var LINE_PX = 40;
  var strip = {scroll: null, field: null, max: 0, position: 0, target: 0, frame: 0, last: 0};

  function isStripScroll(node) {
    return (
      typeof node.scrollTo === 'function' &&
      typeof node.scrollBy === 'function' &&
      Object.keys(node).some(function (key) {
        var value = node[key];
        return value instanceof HTMLCanvasElement && value.isConnected && value.parentNode.id === 'id_vertical_scroll_thmbnl';
      })
    );
  }

  function stripScroll() {
    if (strip.scroll && isStripScroll(strip.scroll)) return strip.scroll;
    strip.field = null;
    strip.scroll = reachable(isStripScroll, 4);
    return strip.scroll;
  }

  function numbers(scroll) {
    var out = {};
    Object.keys(scroll).forEach(function (key) {
      if (typeof scroll[key] === 'number') out[key] = scroll[key];
    });
    return out;
  }

  function measureStrip(scroll) {
    var before = numbers(scroll);
    scroll.scrollBy(0, 1e7);
    var bottom = numbers(scroll);
    scroll.scrollBy(0, -1e7);
    var top = numbers(scroll);
    var field = strip.field;
    if (!field || top[field] !== 0) {
      field = Object.keys(bottom).filter(function (key) {
        return top[key] === 0 && bottom[key] > 0;
      }).sort(function (a, b) {
        return bottom[b] - bottom[a];
      })[0];
    }
    if (!field) return false;
    strip.field = field;
    strip.max = bottom[field];
    strip.position = clamp(before[field] || 0, 0, strip.max);
    scroll.scrollTo(0, strip.position);
    return true;
  }

  function stepStrip(now) {
    var scroll = stripScroll();
    if (!scroll) {
      strip.frame = 0;
      return;
    }
    var seconds = clamp((now - strip.last) / 1000, 0, 0.05);
    strip.last = now;
    strip.position += (strip.target - strip.position) * (1 - Math.exp(-seconds / STRIP_GLIDE_TIME));
    if (Math.abs(strip.target - strip.position) < 0.5) strip.position = strip.target;
    scroll.scrollTo(0, Math.round(strip.position));
    if (strip.position === strip.target) {
      strip.frame = 0;
      paintEveryFrame(false);
    } else {
      strip.frame = requestAnimationFrame(stepStrip);
    }
  }

  function glideStrip(delta) {
    var scroll = stripScroll();
    if (!scroll) return false;
    if (!strip.frame && !measureStrip(scroll)) return false;
    if (!strip.frame) strip.target = strip.position;
    strip.target = clamp(strip.target + delta, 0, strip.max);
    if (reducedMotion.matches) {
      strip.position = strip.target;
      scroll.scrollTo(0, Math.round(strip.position));
      return true;
    }
    if (!strip.frame) {
      paintEveryFrame(true);
      strip.last = performance.now();
      strip.frame = requestAnimationFrame(stepStrip);
    }
    return true;
  }

  function onStrip(target) {
    var panel = document.getElementById('id_panel_thumbnails');
    return !!(panel && target && panel.contains(target));
  }

  window.addEventListener(
    'wheel',
    function (event) {
      if (!(event.ctrlKey || event.metaKey) && onStrip(event.target) && !event.shiftKey) {
        commit();
        var lines = event.deltaMode === 1 ? LINE_PX : event.deltaMode === 2 ? window.innerHeight : 1;
        if (glideStrip(event.deltaY * lines)) {
          event.preventDefault();
          event.stopImmediatePropagation();
        }
        return;
      }
      if (!(event.ctrlKey || event.metaKey)) {
        commit();
        return;
      }
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!onStage(event.target)) return;
      var delta = event.deltaY * (event.deltaMode === 1 ? 33 : event.deltaMode === 2 ? 400 : 1);
      var pinch = event.deltaMode === 0 && Math.abs(event.deltaY) < 40;
      var factor = Math.exp(-(pinch ? delta * 0.01 : clamp(delta, -100, 100) * 0.002));
      glideZoom(zoomTarget() * factor, {anchor: {x: event.clientX, y: event.clientY}, time: pinch ? PINCH_TIME : GLIDE_TIME, settle: WHEEL_SETTLE});
    },
    {capture: true, passive: false},
  );

  window.addEventListener(
    'pointermove',
    function (event) {
      zoom.pointer = {x: event.clientX, y: event.clientY};
    },
    {capture: true, passive: true},
  );

  window.addEventListener('pointerdown', commit, true);
  window.addEventListener('resize', commit);

  window.addEventListener('gesturestart', function (event) {
    event.preventDefault();
    zoom.gesture = zoomTarget();
  });

  window.addEventListener('gesturechange', function (event) {
    event.preventDefault();
    if (onStage(event.target)) glideZoom(zoom.gesture * event.scale, {anchor: {x: event.clientX, y: event.clientY}, time: PINCH_TIME, settle: WHEEL_SETTLE});
  });

  window.addEventListener(
    'keydown',
    function (event) {
      var key = event.key;
      var mod = (event.ctrlKey || event.metaKey) && !event.altKey;
      var anchor = zoom.pointer && onStage(document.elementFromPoint(zoom.pointer.x, zoom.pointer.y)) ? zoom.pointer : null;
      if (mod && (key === '=' || key === '+' || event.code === 'NumpadAdd')) zoomStep(1, anchor);
      else if (mod && (key === '-' || key === '_' || event.code === 'NumpadSubtract')) zoomStep(-1, anchor);
      else if (mod && (key === '0' || event.code === 'Digit0' || event.code === 'Numpad0')) zoomFit();
      else {
        if (key !== 'Control' && key !== 'Meta') commit();
        return;
      }
      event.preventDefault();
      event.stopImmediatePropagation();
    },
    true,
  );
})();
