/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: presentation engine
 * chrome in the editor's colours.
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

  var query = new URLSearchParams(location.search);

  var DEFAULTS = {
    light: {dark: false, fg: [0, 38, 29], paper: [255, 255, 255], canvas: [246, 248, 250], primary: [86, 225, 108], divider: 0.12, muted: 0.6, hover: 0.04, ease: [0.22, 1, 0.36, 1], glide: 250},
    dark: {dark: true, fg: [255, 255, 255], paper: [23, 25, 26], canvas: [19, 19, 20], primary: [86, 225, 108], divider: 0.12, muted: 0.7, hover: 0.08, ease: [0.22, 1, 0.36, 1], glide: 250},
  };

  var GUTTER = 8;
  var RADIUS = 16;
  var THUMB_RADIUS = 6;
  var THUMB_RING = 2;
  var THUMB_GAP = 3;
  var SCROLL_SIZE = 7;
  var TEXT_SELECTION = [86, 225, 108];
  var STOCK_SPLITTER_MM = 1;
  var PX_TO_MM = 25.4 / 96;
  var MARQUEE_FILL = 0.2;
  var DROP_MARK_SIZE = 9;
  var HIDDEN_MARK_SIZE = 14;

  var TOUCH = query.get('mobile') === '1';

  function glyph(name) {
    return window.DocsGlyphs ? window.DocsGlyphs.shape(name) : null;
  }

  function mix(fg, bg, alpha) {
    return [0, 1, 2].map(function (i) {
      return Math.round(fg[i] * alpha + bg[i] * (1 - alpha));
    });
  }
  function hex(rgb) {
    return '#' + rgb.map(function (v) {
      return ('0' + Math.max(0, Math.min(255, v)).toString(16)).slice(-2);
    }).join('');
  }
  function rgba(rgb, alpha) {
    return 'rgba(' + rgb.join(',') + ',' + alpha + ')';
  }
  function grey(level) {
    return hex([level, level, level]);
  }

  function derive(t) {
    var onCanvas = function (alpha) {
      return hex(mix(t.fg, t.canvas, alpha));
    };
    var onPaper = function (alpha) {
      return hex(mix(t.fg, t.paper, alpha));
    };
    var thumb = t.dark ? mix([255, 255, 255], t.canvas, 0.26)[0] : 193;
    var thumbHover = t.dark ? mix([255, 255, 255], t.canvas, 0.36)[0] : 168;
    var thumbPressed = t.dark ? mix([255, 255, 255], t.canvas, 0.46)[0] : 146;
    var accent = t.dark ? t.primary : mix(t.primary, [0, 38, 29], 0.86);
    return {
      dark: t.dark,
      canvas: hex(t.canvas),
      paper: hex(t.paper),
      hairline: rgba(t.fg, t.dark ? 0.1 : 0.06),
      primary: hex(t.primary),
      ring: hex(accent),
      hoverRing: onPaper(t.dark ? 0.24 : 0.16),
      thumbLine: onPaper(t.dark ? 0.14 : 0.1),
      hiddenWash: rgba(t.paper, 0.55),
      textSelection: rgba(TEXT_SELECTION, 1),
      textSelectionAlpha: t.dark ? 0.4 : 0.24,
      ghost: '#8c8c8c',
      skin: {
        name: t.dark ? 'theme-dark' : 'theme-light',
        type: t.dark ? 'dark' : 'light',
        'canvas-background': hex(t.canvas),
        'canvas-page-border': t.dark ? hex(t.canvas) : onCanvas(0.08),
        'canvas-ruler-background': hex(t.canvas),
        'canvas-ruler-margins-background': hex(t.canvas),
        'canvas-ruler-border': hex(t.canvas),
        'canvas-ruler-mark': onCanvas(t.dark ? 0.32 : 0.3),
        'canvas-ruler-handle-border': hex(mix(t.fg, t.primary, t.dark ? 0 : 0.22)),
        'canvas-ruler-handle-border-disabled': hex(mix(t.primary, t.canvas, 0.4)),
        'background-normal': hex(t.primary),
        'canvas-high-contrast': onCanvas(0.8),
        'canvas-high-contrast-disabled': onCanvas(0.35),
        'background-toolbar': hex(t.paper),
        'border-toolbar': hex(t.paper),
        'border-preview-select': hex(accent),
        'border-preview-hover': onPaper(t.dark ? 0.24 : 0.16),
        'text-normal': onPaper(t.muted),
        'canvas-scroll-thumb': grey(thumb),
        'canvas-scroll-thumb-hover': grey(thumbHover),
        'canvas-scroll-thumb-pressed': grey(thumbPressed),
        'canvas-scroll-thumb-border': grey(thumb),
        'canvas-scroll-thumb-border-hover': grey(thumbHover),
        'canvas-scroll-thumb-border-pressed': grey(thumbPressed),
        'canvas-scroll-thumb-target': grey(thumb),
        'canvas-scroll-thumb-target-hover': grey(thumbHover),
        'canvas-scroll-thumb-target-pressed': grey(thumbPressed),
        'canvas-scroll-arrow': grey(thumb),
        'canvas-scroll-arrow-hover': grey(thumbHover),
        'canvas-scroll-arrow-pressed': grey(thumbPressed),
      },
    };
  }

  var tokens = query.get('theme') === 'dark' ? DEFAULTS.dark : DEFAULTS.light;
  var look = derive(tokens);
  var api = null;
  var status = {skin: 'pending', gutter: 'pending', scroll: 'pending', overlay: 'pending', thumbnails: 'pending', notes: 'pending', comments: 'pending', ghost: 'pending'};
  var ghost = 0;

  function warn(area, message) {
    status[area] = 'skipped: ' + message;
    if (window.console) console.warn('[slide-look] ' + area + ': ' + message);
  }

  function dpr() {
    return window.devicePixelRatio || 1;
  }

  var style = document.createElement('style');
  style.id = 'slide-look';
  document.head.appendChild(style);

  function bubble(selector, fill, inset) {
    if (TOUCH) return selector + '{background:' + look.canvas + '!important;border:0!important;clip-path:none!important;}';
    var right = inset ? inset + 'px' : '0';
    return [
      selector + '{background:' + fill + '!important;border:0!important;clip-path:inset(0 ' + right + ' 0 0 round ' + RADIUS + 'px);}',
      selector + '::after{content:"";position:absolute;top:0;bottom:0;left:0;right:' + right + ';border:1px solid ' + look.hairline + ';border-radius:' + RADIUS + 'px;pointer-events:none;z-index:20;}',
    ].join('\n');
  }

  function writeCss() {
    var size = SCROLL_SIZE + 'px';
    var inset = Math.floor((14 - SCROLL_SIZE) / 2) + 'px';
    var bars = '#id_vertical_scroll>canvas,#id_horizontal_scroll>canvas,#id_vertical_scroll_thmbnl>canvas,#id_vertical_scroll_notes>canvas';
    style.textContent = [
      TOUCH
        ? 'html,body,#editor_sdk{background:' + look.canvas + '!important;}'
        : 'html,body,#editor_sdk{background:transparent!important;}',
      bubble('#id_panel_thumbnails', look.paper, GUTTER),
      '#id_panel_thumbnails_split,#id_main_parent{background:transparent!important;border:0!important;}',
      bubble('#id_main', look.canvas, 0),
      bubble('#id_bottom_pannels_container', look.paper, 0),
      '#id_panel_notes,#id_notes{background:' + look.paper + '!important;}',
      '#id_panel_right,#id_horscrollpanel{background:transparent!important;}',
      '#id_vertical_scroll{width:' + size + '!important;left:' + inset + '!important;}',
      '#id_horizontal_scroll{height:' + size + '!important;top:' + inset + '!important;}',
      '#id_vertical_scroll_thmbnl{width:' + size + '!important;margin-left:1px;}',
      bars + '{opacity:0;transition:opacity 180ms ease-out;}',
      'html.slide-scrolling #id_vertical_scroll>canvas,html.slide-scrolling #id_horizontal_scroll>canvas,' +
        '#id_panel_right:hover #id_vertical_scroll>canvas,#id_horscrollpanel:hover #id_horizontal_scroll>canvas,' +
        '#id_panel_thumbnails:hover #id_vertical_scroll_thmbnl>canvas,#id_panel_notes:hover #id_vertical_scroll_notes>canvas,' +
        'html.slide-scroll-drag ' + bars.split(',').join(',html.slide-scroll-drag ') + '{opacity:1;transition-duration:90ms;}',
      '#splitter_id{background:none!important;}',
      '#splitter_id::after{content:"";position:absolute;inset:' + (GUTTER / 2 - 1) + 'px;border-radius:2px;background:' + look.primary + ';}',
      '#id_buttonTabs{border-radius:6px;}',
      '@media (prefers-reduced-motion: reduce){' + bars + '{transition:none;}}',
    ].join('\n');
  }
  writeCss();

  var scrollTimer = 0;
  function flashScrollbars() {
    document.documentElement.classList.add('slide-scrolling');
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(function () {
      document.documentElement.classList.remove('slide-scrolling');
    }, 900);
  }
  window.addEventListener('wheel', flashScrollbars, {capture: true, passive: true});
  window.addEventListener(
    'pointerdown',
    function (event) {
      var target = event.target;
      if (target && target.parentNode && /^id_(vertical|horizontal)_scroll/.test(target.parentNode.id)) document.documentElement.classList.add('slide-scroll-drag');
    },
    true,
  );
  window.addEventListener(
    'pointerup',
    function () {
      if (!document.documentElement.classList.contains('slide-scroll-drag')) return;
      document.documentElement.classList.remove('slide-scroll-drag');
      flashScrollbars();
    },
    true,
  );

  function hookScrollSettings() {
    var space = window.AscCommon;
    if (!space) return warn('scroll', 'no AscCommon');
    var found = Object.keys(space).filter(function (key) {
      var fn;
      try {
        fn = space[key];
      } catch (e) {
        return false;
      }
      if (typeof fn !== 'function' || fn.length !== 0) return false;
      var source = Function.prototype.toString.call(fn);
      return source.length < 3000 && source.indexOf('99999') > 0 && source.indexOf('.125') > 0 && /#f1f1f1/i.test(source);
    });
    if (found.length !== 1) return warn('scroll', found.length + ' ScrollSettings candidates');
    var Original = space[found[0]];
    var probe = new Original();
    var fields = Object.keys(probe);
    if (probe[fields[0]] !== true) return warn('scroll', 'first field is not showArrows');
    var cornerRadius = null;
    var booleans = 0;
    for (var i = fields.length - 1; i >= 0; i--) {
      if (typeof probe[fields[i]] === 'boolean') {
        booleans++;
        continue;
      }
      if (probe[fields[i]] === 0) cornerRadius = fields[i];
      break;
    }
    if (!cornerRadius || booleans !== 4) return warn('scroll', 'cornerRadius not found');
    var Settings = function () {
      Original.apply(this, arguments);
      this[fields[0]] = false;
      this[cornerRadius] = (SCROLL_SIZE - 2) / 2;
    };
    Settings.prototype = Original.prototype;
    space[found[0]] = Settings;
    status.scroll = 'ok';
  }

  function hookGhosts() {
    var space = window.AscFormat;
    if (!space) return warn('ghost', 'no AscFormat');
    var found = [];
    Object.keys(space).forEach(function (key) {
      var fn;
      try {
        fn = space[key];
      } catch (e) {
        return;
      }
      if (typeof fn !== 'function' || !fn.prototype) return;
      Object.getOwnPropertyNames(fn.prototype).forEach(function (name) {
        var own = Object.getOwnPropertyDescriptor(fn.prototype, name);
        if (!own || typeof own.value !== 'function') return;
        var source = Function.prototype.toString.call(own.value);
        if (source.indexOf('NATIVE_EDITOR_ENJINE') >= 0 && /160,\s*160,\s*160/.test(source)) found.push([fn.prototype, name]);
      });
    });
    if (found.length !== 1) return warn('ghost', found.length + ' preview drawers');
    var target = found[0][0];
    var name = found[0][1];
    var draw = target[name];
    target[name] = function () {
      ghost++;
      try {
        return draw.apply(this, arguments);
      } finally {
        ghost--;
      }
    };
    status.ghost = 'ok';
  }

  function outlineGhost(ctx) {
    var m = ctx.getTransform();
    var scale = Math.sqrt(m.a * m.a + m.b * m.b) || 1;
    raw.save.call(ctx);
    ctx.globalAlpha = 1;
    ctx.setLineDash([]);
    ctx.lineWidth = Math.max(1, Math.round(dpr())) / scale;
    strokeStyleOf.set.call(ctx, look.ghost);
    raw.stroke.call(ctx);
    raw.restore.call(ctx);
  }

  var appendToHead = document.head.appendChild;
  document.head.appendChild = function (node) {
    if (node && node.tagName === 'SCRIPT' && /\/sdk-all\.js(\?|$)/.test(node.src || '') && typeof node.onload === 'function') {
      document.head.appendChild = appendToHead;
      var start = node.onload;
      node.onload = function () {
        try {
          hookScrollSettings();
        } catch (e) {
          warn('scroll', String(e));
        }
        try {
          restyleCommentMarker();
        } catch (e) {
          warn('comments', String(e));
        }
        try {
          hookGhosts();
        } catch (e) {
          warn('ghost', String(e));
        }
        return start.apply(this, arguments);
      };
    }
    return appendToHead.apply(this, arguments);
  };

  var proto = CanvasRenderingContext2D.prototype;
  var fillStyleOf = Object.getOwnPropertyDescriptor(proto, 'fillStyle');
  var strokeStyleOf = Object.getOwnPropertyDescriptor(proto, 'strokeStyle');
  var raw = {
    fill: proto.fill,
    stroke: proto.stroke,
    rect: proto.rect,
    fillRect: proto.fillRect,
    strokeRect: proto.strokeRect,
    clearRect: proto.clearRect,
    beginPath: proto.beginPath,
    moveTo: proto.moveTo,
    lineTo: proto.lineTo,
    drawImage: proto.drawImage,
    save: proto.save,
    restore: proto.restore,
  };

  function normal(value) {
    return typeof value === 'string' ? value.replace(/\s+/g, '').toLowerCase() : '';
  }

  function trackColour(value) {
    var v = normal(value);
    if (v === 'rgba(51,102,204,255)' || v === '#3366cc' || v === 'rgb(51,102,204)') return 'selection';
    if (v === '#939393' || v === '#777777' || v === '#84e036') return 'track';
    if (v === '#9adbfe') return 'outline';
    if (v === '#fdf54a' || v === '#f888ff') return 'adjust';
    if (v === '#4d7399') return 'adjustLine';
    return null;
  }

  var getContext = HTMLCanvasElement.prototype.getContext;
  var tints = new WeakMap();
  function tinted(source, colour) {
    var known = tints.get(source);
    if (known && known.colour === colour && known.width === source.width) return known.canvas;
    var canvas = document.createElement('canvas');
    canvas.width = source.width;
    canvas.height = source.height;
    var c = getContext.call(canvas, '2d');
    c.drawImage(source, 0, 0);
    c.globalCompositeOperation = 'source-in';
    c.fillStyle = colour;
    c.fillRect(0, 0, canvas.width, canvas.height);
    tints.set(source, {colour: colour, width: source.width, canvas: canvas});
    return canvas;
  }

  function handleSizes() {
    var r = dpr();
    return [Math.round(8 * r), Math.round(6 * r), 8, 6];
  }

  function patchOverlay(ctx, withHandles) {
    var state = {fill: null, stroke: null, points: []};
    var stack = [];
    Object.defineProperty(ctx, 'fillStyle', {
      configurable: true,
      get: function () {
        return fillStyleOf.get.call(this);
      },
      set: function (value) {
        state.fill = trackColour(value);
        if (state.fill === 'selection') value = look.textSelection;
        else if (state.fill === 'track' || state.fill === 'outline') value = look.primary;
        else if (state.fill === 'adjust') value = '#ffffff';
        fillStyleOf.set.call(this, value);
      },
    });
    Object.defineProperty(ctx, 'strokeStyle', {
      configurable: true,
      get: function () {
        return strokeStyleOf.get.call(this);
      },
      set: function (value) {
        state.stroke = trackColour(value);
        if (state.stroke) value = look.primary;
        strokeStyleOf.set.call(this, value);
      },
    });
    ctx.save = function () {
      stack.push([state.fill, state.stroke]);
      return raw.save.apply(this, arguments);
    };
    ctx.restore = function () {
      var top = stack.pop();
      if (top) {
        state.fill = top[0];
        state.stroke = top[1];
      }
      return raw.restore.apply(this, arguments);
    };
    var selection = [];
    ctx.beginPath = function () {
      state.points.length = 0;
      selection = [];
      return raw.beginPath.apply(this, arguments);
    };
    ctx.moveTo = function (x, y) {
      if (state.fill === 'selection') selection.push([devicePoint(this, x, y)]);
      return raw.moveTo.apply(this, arguments);
    };
    ctx.lineTo = function (x, y) {
      if (state.fill === 'selection') {
        if (!selection.length) selection.push([]);
        selection[selection.length - 1].push(devicePoint(this, x, y));
      }
      return raw.lineTo.apply(this, arguments);
    };
    ctx.clearRect = function (x, y, w, h) {
      var result = raw.clearRect.apply(this, arguments);
      var wash = washes.get(this.canvas);
      if (wash && wash.width) {
        var paint = getContext.call(wash, '2d');
        var m = this.getTransform();
        paint.save();
        paint.setTransform(m.a, m.b, m.c, m.d, m.e, m.f);
        paint.clearRect(x, y, w, h);
        paint.restore();
      }
      return result;
    };
    ctx.rect = function (x, y, w, h) {
      if (state.fill === 'selection') selection.push([devicePoint(this, x, y), devicePoint(this, x + w, y), devicePoint(this, x + w, y + h), devicePoint(this, x, y + h)]);
      if (withHandles && state.stroke === 'track' && w === h && handleSizes().indexOf(w) >= 0) {
        if (window.DocsCharts && window.DocsCharts.squareHandles()) return raw.rect.apply(this, arguments);
        var r = w / 2 + 0.5 * dpr();
        var cx = x + w / 2;
        var cy = y + h / 2;
        this.moveTo(cx + r, cy);
        this.arc(cx, cy, r, 0, Math.PI * 2);
        return;
      }
      return raw.rect.apply(this, arguments);
    };
    ctx.fill = function () {
      if (ghost && withHandles) return outlineGhost(this);
      if (state.fill !== 'selection') return raw.fill.apply(this, arguments);
      if (!arguments.length && paintWash(this, selection)) return undefined;
      var alpha = this.globalAlpha;
      this.globalAlpha = alpha * (look.textSelectionAlpha / 0.2);
      var result = raw.fill.apply(this, arguments);
      this.globalAlpha = alpha;
      return result;
    };
    ctx.stroke = function () {
      if (ghost && withHandles && !arguments.length) return outlineGhost(this);
      if (state.fill === 'selection' && state.stroke === 'outline' && !arguments.length) return undefined;
      return raw.stroke.apply(this, arguments);
    };
    ctx.drawImage = function (source) {
      if (ghost && withHandles) return outlineGhost(this);
      if (withHandles && state.fill === 'track' && source instanceof HTMLCanvasElement && source.width <= 64 && source.height <= 64) {
        arguments[0] = tinted(source, look.primary);
      }
      return raw.drawImage.apply(this, arguments);
    };
    var marquee = false;
    ctx.fillRect = function () {
      marquee = state.fill === 'selection';
      if (!marquee) return raw.fillRect.apply(this, arguments);
      var alpha = this.globalAlpha;
      this.globalAlpha = MARQUEE_FILL;
      fillStyleOf.set.call(this, look.primary);
      var result = raw.fillRect.apply(this, arguments);
      this.globalAlpha = alpha;
      return result;
    };
    ctx.strokeRect = function () {
      if (!marquee || state.stroke !== 'outline') return raw.strokeRect.apply(this, arguments);
      marquee = false;
      var alpha = this.globalAlpha;
      var width = this.lineWidth;
      this.globalAlpha = 1;
      this.lineWidth = Math.max(1, Math.round(dpr()));
      var result = raw.strokeRect.apply(this, arguments);
      this.globalAlpha = alpha;
      this.lineWidth = width;
      return result;
    };
  }

  function roundBox(ctx, x, y, w, h, radius) {
    raw.beginPath.call(ctx);
    ctx.roundRect(x, y, w, h, radius);
  }

  var WASH = {light: {fill: 'rgb(213,247,218)', blend: 'multiply'}, dark: {fill: 'rgb(30,79,38)', blend: 'screen'}};
  var WASH_SAMPLE = {width: 64, height: 32, grid: 16, fresh: 300};
  var washes = new WeakMap();
  var tones = {key: '', tone: 'light', at: 0};

  function washOf(overlay) {
    var parent = overlay.parentNode;
    if (!parent) return null;
    var wash = washes.get(overlay);
    if (!wash) {
      wash = document.createElement('canvas');
      wash.setAttribute('data-selection-wash', overlay.id);
      washes.set(overlay, wash);
    }
    if (wash.parentNode !== parent || wash.nextSibling !== overlay) parent.insertBefore(wash, overlay);
    if (wash.width !== overlay.width) wash.width = overlay.width;
    if (wash.height !== overlay.height) wash.height = overlay.height;
    var style = overlay.style;
    var layer = parseInt(getComputedStyle(overlay).zIndex, 10);
    wash.style.cssText =
      'position:absolute;pointer-events:none;left:' + style.left + ';top:' + style.top + ';width:' + style.width + ';height:' + style.height +
      ';z-index:' + (isNaN(layer) ? 'auto' : Math.max(0, layer - 1)) + ';transform:' + (style.transform || 'none') + ';transform-origin:' + (style.transformOrigin || '0 0');
    return wash;
  }

  function devicePoint(ctx, x, y) {
    var m = ctx.getTransform();
    return [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f];
  }

  function toneUnder(overlay, box) {
    var content = document.getElementById(overlay.id.replace(/_overlay$/, ''));
    if (!content || !content.width || !content.height) return 'light';
    var x = Math.max(0, Math.min(content.width - 1, Math.round(box.left)));
    var y = Math.max(0, Math.min(content.height - 1, Math.round(box.top)));
    var w = Math.max(1, Math.min(WASH_SAMPLE.width, Math.round(box.right - box.left), content.width - x));
    var h = Math.max(1, Math.min(WASH_SAMPLE.height, Math.round(box.bottom - box.top), content.height - y));
    var key = [content.id, content.width, content.height, Math.round(x / WASH_SAMPLE.grid), Math.round(y / WASH_SAMPLE.grid)].join(':');
    if (key === tones.key && Date.now() - tones.at < WASH_SAMPLE.fresh) return tones.tone;
    var levels = [];
    try {
      var data = getContext.call(content, '2d').getImageData(x, y, w, h).data;
      for (var i = 0; i < data.length; i += 4) if (data[i + 3] > 200) levels.push(0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]);
    } catch (e) {
      return 'light';
    }
    if (levels.length * 2 < w * h) return look.dark ? 'dark' : 'light';
    levels.sort(function (a, b) {
      return a - b;
    });
    tones.key = key;
    tones.at = Date.now();
    tones.tone = levels[levels.length >> 1] >= 128 ? 'light' : 'dark';
    return tones.tone;
  }

  function paintWash(ctx, shapes) {
    if (!shapes.length) return false;
    var wash = washOf(ctx.canvas);
    if (!wash) return false;
    var path = new Path2D();
    var box = {left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity};
    shapes.forEach(function (points) {
      if (points.length < 2) return;
      points.forEach(function (point, index) {
        if (index) path.lineTo(point[0], point[1]);
        else path.moveTo(point[0], point[1]);
        box.left = Math.min(box.left, point[0]);
        box.top = Math.min(box.top, point[1]);
        box.right = Math.max(box.right, point[0]);
        box.bottom = Math.max(box.bottom, point[1]);
      });
      path.closePath();
    });
    if (!isFinite(box.left)) return false;
    var tone = WASH[toneUnder(ctx.canvas, box)];
    wash.style.mixBlendMode = tone.blend;
    var paint = getContext.call(wash, '2d');
    paint.save();
    paint.setTransform(1, 0, 0, 1, 0, 0);
    paint.globalAlpha = 1;
    paint.fillStyle = tone.fill;
    paint.fill(path);
    paint.restore();
    return true;
  }

  function patchThumbnailFrames(ctx) {
    var box = null;
    ctx.beginPath = function () {
      box = null;
      return raw.beginPath.apply(this, arguments);
    };
    ctx.rect = function (x, y, w, h) {
      box = [x, y, w, h];
      return raw.rect.apply(this, arguments);
    };
    ctx.stroke = function () {
      if (!box) return raw.stroke.apply(this, arguments);
      var ratio = dpr();
      var colour = normal(strokeStyleOf.get.call(this));
      var selected = colour === normal(look.skin['border-preview-select']);
      var hovered = colour === normal(look.skin['border-preview-hover']);
      var width = this.lineWidth;
      var inner = selected || hovered ? (width + Math.round(2 * ratio)) : width / 2;
      var page = [box[0] + inner, box[1] + inner, box[2] - 2 * inner, box[3] - 2 * inner];
      var radius = THUMB_RADIUS * ratio;
      raw.save.call(this);
      if (selected || hovered) {
        var ring = THUMB_RING * ratio;
        var gap = THUMB_GAP * ratio;
        this.lineWidth = ring;
        strokeStyleOf.set.call(this, selected ? look.ring : look.hoverRing);
        roundBox(this, page[0] - gap - ring / 2, page[1] - gap - ring / 2, page[2] + 2 * gap + ring, page[3] + 2 * gap + ring, radius + gap + ring / 2);
      } else {
        this.lineWidth = Math.max(1, Math.round(ratio));
        strokeStyleOf.set.call(this, look.thumbLine);
        roundBox(this, page[0] - this.lineWidth / 2, page[1] - this.lineWidth / 2, page[2] + this.lineWidth, page[3] + this.lineWidth, radius + this.lineWidth / 2);
      }
      raw.stroke.call(this);
      raw.restore.call(this);
      box = null;
      return undefined;
    };
    Object.defineProperty(ctx, 'strokeStyle', {
      configurable: true,
      get: function () {
        return strokeStyleOf.get.call(this);
      },
      set: function (value) {
        if (normal(value) === '#dedede') {
          value = look.primary;
          this.lineCap = 'round';
        }
        strokeStyleOf.set.call(this, value);
      },
    });
    ctx.drawImage = function (source) {
      if (source instanceof HTMLCanvasElement && source.width === DROP_MARK_SIZE && source.height === DROP_MARK_SIZE) return undefined;
      return raw.drawImage.apply(this, arguments);
    };
    status.thumbnails = 'ok';
  }

  function paintGlyph(ctx, shape, colour, weight) {
    fillStyleOf.set.call(ctx, colour);
    strokeStyleOf.set.call(ctx, colour);
    shape.items.forEach(function (item) {
      if (item.fill) raw.fill.call(ctx, item.path, item.rule);
      if (!item.stroke) return;
      ctx.lineWidth = weight || item.width;
      ctx.lineCap = item.cap;
      ctx.lineJoin = item.join;
      raw.stroke.call(ctx, item.path);
    });
  }

  function drawHiddenMark(ctx, x, bottom, colour) {
    var shape = glyph('hidden');
    if (!shape) return;
    var size = HIDDEN_MARK_SIZE * dpr();
    raw.save.call(ctx);
    ctx.translate(x - size / 2, bottom - size - 2 * dpr());
    ctx.scale(size / shape.size, size / shape.size);
    ctx.translate(-shape.x, -shape.y);
    ctx.globalAlpha = 1;
    paintGlyph(ctx, shape, colour);
    raw.restore.call(ctx);
  }

  function patchThumbnailPages(ctx) {
    var segment = [];
    var hidden = null;
    ctx.beginPath = function () {
      segment = [];
      return raw.beginPath.apply(this, arguments);
    };
    ctx.moveTo = function (x, y) {
      segment.push([x, y]);
      return raw.moveTo.apply(this, arguments);
    };
    ctx.lineTo = function (x, y) {
      segment.push([x, y]);
      return raw.lineTo.apply(this, arguments);
    };
    ctx.stroke = function () {
      var strike = !arguments.length && segment.length === 2 && segment[1][0] > segment[0][0] && segment[1][1] > segment[0][1] && segment[1][0] - segment[0][0] < 48 * dpr();
      if (!strike || !glyph('hidden')) return raw.stroke.apply(this, arguments);
      hidden = {x: (segment[0][0] + segment[1][0]) / 2, colour: strokeStyleOf.get.call(this)};
      raw.beginPath.call(this);
      return undefined;
    };
    ctx.drawImage = function (source, x, y, w, h) {
      if (arguments.length !== 5 || !(source instanceof HTMLCanvasElement) || w < 24) return raw.drawImage.apply(this, arguments);
      raw.save.call(this);
      roundBox(this, x, y, w, h, THUMB_RADIUS * dpr());
      this.clip();
      raw.drawImage.apply(this, arguments);
      raw.restore.call(this);
      return undefined;
    };
    ctx.fillRect = function (x, y, w, h) {
      var colour = normal(fillStyleOf.get.call(this));
      var wash = colour === normal(look.paper) && this.globalAlpha < 1;
      if (w < 24 || (colour !== '#ffffff' && !wash)) return raw.fillRect.apply(this, arguments);
      raw.save.call(this);
      if (wash) {
        this.globalAlpha = 1;
        fillStyleOf.set.call(this, look.hiddenWash);
      }
      roundBox(this, x, y, w, h, THUMB_RADIUS * dpr());
      raw.fill.call(this);
      raw.restore.call(this);
      if (wash && hidden) {
        drawHiddenMark(this, hidden.x, y + h, hidden.colour);
        hidden = null;
      }
      return undefined;
    };
  }

  function channels(value) {
    var v = normal(value);
    var m = /^#([0-9a-f]{6})$/.exec(v);
    if (m) return [parseInt(m[1].slice(0, 2), 16), parseInt(m[1].slice(2, 4), 16), parseInt(m[1].slice(4, 6), 16)];
    m = /^rgba?\((\d+),(\d+),(\d+)/.exec(v);
    return m ? [+m[1], +m[2], +m[3]] : null;
  }

  function luminance(rgb) {
    var c = rgb.map(function (v) {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }

  function contrast(a, b) {
    var x = luminance(a);
    var y = luminance(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  }

  var readableCache = {};
  function readableOnPaper(value) {
    if (!look.dark) return null;
    var key = normal(value) + '|' + look.paper;
    if (key in readableCache) return readableCache[key];
    var rgb = channels(value);
    var paper = channels(look.paper);
    var out = null;
    if (rgb && paper && contrast(rgb, paper) < 4.5) {
      var hsl = toHsl(rgb);
      var colour = rgb;
      for (var l = 1 - hsl[2] * (197 / 255); l <= 1.0001; l += 0.02) {
        colour = fromHsl([hsl[0], hsl[1], Math.min(1, l)]);
        if (contrast(colour, paper) >= 4.5) break;
      }
      out = hex(colour);
    }
    readableCache[key] = out;
    return out;
  }

  function toHsl(rgb) {
    var r = rgb[0] / 255;
    var g = rgb[1] / 255;
    var b = rgb[2] / 255;
    var max = Math.max(r, g, b);
    var min = Math.min(r, g, b);
    var l = (max + min) / 2;
    if (max === min) return [0, 0, l];
    var d = max - min;
    var s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    var h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [h / 6, s, l];
  }

  function fromHsl(hsl) {
    var h = hsl[0];
    var s = hsl[1];
    var l = hsl[2];
    if (!s) return [l, l, l].map(function (v) {
      return Math.round(v * 255);
    });
    var q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    var p = 2 * l - q;
    return [h + 1 / 3, h, h - 1 / 3].map(function (t) {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      var v = t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p;
      return Math.round(v * 255);
    });
  }

  var scratch = null;
  function tintNow(source, colour) {
    if (!scratch) scratch = document.createElement('canvas');
    if (scratch.width !== source.width || scratch.height !== source.height) {
      scratch.width = source.width;
      scratch.height = source.height;
    }
    var c = getContext.call(scratch, '2d');
    c.globalCompositeOperation = 'copy';
    c.drawImage(source, 0, 0);
    c.globalCompositeOperation = 'source-in';
    c.fillStyle = colour;
    c.fillRect(0, 0, scratch.width, scratch.height);
    return scratch;
  }

  function patchNotes(ctx) {
    ctx.fillRect = function () {
      if (normal(fillStyleOf.get.call(this)) === normal(look.canvas)) {
        var was = fillStyleOf.get.call(this);
        fillStyleOf.set.call(this, look.paper);
        var result = raw.fillRect.apply(this, arguments);
        fillStyleOf.set.call(this, was);
        return result;
      }
      return raw.fillRect.apply(this, arguments);
    };
    ctx.drawImage = function (source) {
      var draw = proto.drawImage;
      if (look.dark && source instanceof HTMLCanvasElement && source.width && source.height && source.width <= 256 && source.height <= 256) {
        var colour = readableOnPaper(fillStyleOf.get.call(this));
        if (colour) {
          var args = Array.prototype.slice.call(arguments);
          args[0] = tintNow(source, colour);
          return draw.apply(this, args);
        }
      }
      return draw.apply(this, arguments);
    };
    ctx.stroke = function () {
      var colour = readableOnPaper(strokeStyleOf.get.call(this));
      if (!colour) return raw.stroke.apply(this, arguments);
      var was = strokeStyleOf.get.call(this);
      strokeStyleOf.set.call(this, colour);
      var result = raw.stroke.apply(this, arguments);
      strokeStyleOf.set.call(this, was);
      return result;
    };
    watchNotesCaret();
    status.notes = 'ok';
  }

  var caretWatch = null;
  function inNotes(element) {
    var notes = document.getElementById('id_notes');
    if (!notes) return false;
    if (notes.parentNode && notes.parentNode.contains(element)) return true;
    var a = element.getBoundingClientRect();
    var b = notes.getBoundingClientRect();
    return a.width > 0 && a.left >= b.left && a.right <= b.right && a.top >= b.top && a.bottom <= b.bottom;
  }

  function watchNotesCaret() {
    var caret = document.getElementById('id_notes_target_cursor') || document.getElementById('id_target_cursor');
    if (!caret || caretWatch) return;
    var engineColour = null;
    var ours = null;
    var fix = function () {
      var current = caret.style.backgroundColor;
      if (ours && normal(current) !== ours) {
        engineColour = null;
        ours = null;
      }
      var colour = inNotes(caret) ? readableOnPaper(engineColour || current) : null;
      if (colour) {
        if (!engineColour) engineColour = current;
        if (String(channels(current)) !== String(channels(colour))) caret.style.backgroundColor = colour;
        ours = normal(caret.style.backgroundColor);
      } else if (engineColour) {
        var back = engineColour;
        engineColour = null;
        ours = null;
        caret.style.backgroundColor = back;
      }
    };
    caretWatch = {fix: fix};
    new MutationObserver(fix).observe(caret, {attributes: true, attributeFilter: ['style']});
    fix();
  }

  var patched = new WeakSet();
  HTMLCanvasElement.prototype.getContext = function (type) {
    var ctx = getContext.apply(this, arguments);
    if (ctx && type === '2d' && !patched.has(ctx)) {
      try {
        if (this.id === 'id_viewer_overlay') {
          patched.add(ctx);
          patchOverlay(ctx, true);
          status.overlay = 'ok';
        } else if (this.id === 'id_notes_overlay') {
          patched.add(ctx);
          patchOverlay(ctx, false);
        } else if (this.id === 'id_thumbnails_background') {
          patched.add(ctx);
          patchThumbnailFrames(ctx);
        } else if (this.id === 'id_thumbnails') {
          patched.add(ctx);
          patchThumbnailPages(ctx);
        } else if (this.id === 'id_notes') {
          patched.add(ctx);
          patchNotes(ctx);
        }
      } catch (e) {
        warn('overlay', String(e));
      }
    }
    return ctx;
  };

  function currentSkin() {
    var common = window.AscCommon || {};
    var marks = [look.skin['border-preview-select'], look.skin['background-toolbar']].map(normal);
    var found = null;
    Object.keys(common).some(function (key) {
      var value;
      try {
        value = common[key];
      } catch (e) {
        return false;
      }
      if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
      var colours = Object.keys(value).map(function (field) {
        return normal(value[field]);
      });
      if (marks.every(function (mark) {
        return colours.indexOf(mark) >= 0;
      })) found = value;
      return !!found;
    });
    return found;
  }

  function widenGutter() {
    var skin = currentSkin();
    if (!skin) return warn('gutter', 'skin not found');
    var keys = Object.keys(skin).filter(function (key) {
      return skin[key] === STOCK_SPLITTER_MM || skin[key] === GUTTER * PX_TO_MM;
    });
    if (keys.length !== 1) return warn('gutter', keys.length + ' splitter width candidates');
    skin[keys[0]] = GUTTER * PX_TO_MM;
    status.gutter = 'ok';
  }

  var setSkin = null;
  var appliedSkin = '';

  function applySkin() {
    if (!api) return;
    var key = JSON.stringify(look.skin);
    if (key === appliedSkin) return widenGutter();
    try {
      setSkin.call(api, Object.assign({}, look.skin));
      appliedSkin = key;
      status.skin = 'ok';
    } catch (e) {
      warn('skin', String(e));
    }
    widenGutter();
  }

  function toTokens(input) {
    var base = input && input.dark ? DEFAULTS.dark : DEFAULTS.light;
    var out = {};
    Object.keys(base).forEach(function (key) {
      var value = input && input[key];
      if (key === 'ease') {
        out.ease = Array.isArray(value) && value.length === 4 && value.every(Number.isFinite) ? value.slice() : base.ease;
        return;
      }
      var valid = Array.isArray(base[key])
        ? Array.isArray(value) && value.length >= 3 && value.slice(0, 3).every(function (n) {
            return typeof n === 'number' && isFinite(n);
          })
        : typeof value === typeof base[key];
      out[key] = valid ? (Array.isArray(value) ? value.slice(0, 3).map(Math.round) : value) : base[key];
    });
    return out;
  }

  var SPRITE_HEAD = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAR0AAAAl';
  var STOCK_FIRST_CELL = '5,0,16,15';
  var MARKER = 24;
  var MARKER_HALO = 3;
  var INK = [0, 38, 29];
  var CHAT_BUBBLE = 'M10,1C15,1,19,4.6,19,9.2C19,13.8,15,17.4,10,17.4C8.9,17.4,7.8,17.2,6.8,16.9L2.6,18.8C2.1,19,1.6,18.6,1.8,18.1L2.9,14.9C1.7,13.4,1,11.4,1,9.2C1,4.6,5,1,10,1Z';
  var CHAT_DOTS = 'M7.25,9.2A1.25,1.25,0,1,1,4.75,9.2A1.25,1.25,0,1,1,7.25,9.2Z' + 'M11.25,9.2A1.25,1.25,0,1,1,8.75,9.2A1.25,1.25,0,1,1,11.25,9.2Z' + 'M15.25,9.2A1.25,1.25,0,1,1,12.75,9.2A1.25,1.25,0,1,1,15.25,9.2Z';
  var chatPaths = null;
  var commentSprite = null;
  var markerSize = {width: 16, height: 15};

  function inAscCommon(test) {
    var common = window.AscCommon || {};
    var found = null;
    Object.keys(common).some(function (key) {
      try {
        if (test(common[key])) found = common[key];
      } catch (e) {}
      return !!found;
    });
    return found;
  }

  function findCommentSprite() {
    commentSprite =
      commentSprite ||
      inAscCommon(function (value) {
        return value instanceof HTMLImageElement && (value.getAttribute('src') || '').indexOf(SPRITE_HEAD) === 0;
      });
    return commentSprite;
  }

  function findSpriteCells() {
    return inAscCommon(function (value) {
      return Array.isArray(value) && value.length === 8 && Array.isArray(value[0]) && value[0].join(',') === STOCK_FIRST_CELL;
    });
  }

  function markColour() {
    return hex(tokens.dark ? tokens.primary : mix(tokens.primary, INK, 0.8));
  }

  function chat() {
    chatPaths = chatPaths || {bubble: new Path2D(CHAT_BUBBLE), dots: new Path2D(CHAT_DOTS)};
    return chatPaths;
  }

  function drawChat(c, x, y, size, fill, dots, halo, haloWidth) {
    var shape = glyph('comment');
    if (shape) {
      var box = shape.content;
      var scale = size / Math.max(box.width, box.height);
      raw.save.call(c);
      c.translate(x + (size - box.width * scale) / 2, y + (size - box.height * scale) / 2);
      c.scale(scale, scale);
      c.translate(-box.x, -box.y);
      var parts = shape.items.reduce(function (all, item) {
        return all.concat(item.parts);
      }, []);
      if (halo) {
        c.lineJoin = 'round';
        c.lineWidth = haloWidth / scale;
        strokeStyleOf.set.call(c, halo);
        raw.stroke.call(c, parts[0]);
      }
      fillStyleOf.set.call(c, fill);
      raw.fill.call(c, parts[0]);
      fillStyleOf.set.call(c, dots);
      parts.slice(1).forEach(function (part) {
        raw.fill.call(c, part);
      });
      raw.restore.call(c);
      return;
    }
    var k = size / 20;
    var paths = chat();
    raw.save.call(c);
    c.translate(x, y);
    c.scale(k, k);
    if (halo) {
      c.lineJoin = 'round';
      c.lineWidth = haloWidth / k;
      strokeStyleOf.set.call(c, halo);
      raw.stroke.call(c, paths.bubble);
    }
    fillStyleOf.set.call(c, fill);
    raw.fill.call(c, paths.bubble);
    fillStyleOf.set.call(c, dots);
    raw.fill.call(c, paths.dots);
    raw.restore.call(c);
  }

  var spriteCells = null;

  function restyleCommentMarker(repaint) {
    if (status.comments === 'ok' && !repaint) return;
    var sprite = findCommentSprite();
    var cells = (spriteCells = spriteCells || findSpriteCells());
    if (!sprite || !cells) return warn('comments', 'marker sprite not found');
    var canvas = document.createElement('canvas');
    canvas.width = 4 * (MARKER + 4) + 4 * (2 * MARKER + 4);
    canvas.height = 2 * MARKER;
    var c = getContext.call(canvas, '2d');
    cells.forEach(function (cell, index) {
      var scale = index >= 4 ? 2 : 1;
      var size = MARKER * scale;
      var x = index < 4 ? index * (MARKER + 4) : 4 * (MARKER + 4) + (index - 4) * (2 * MARKER + 4);
      var selected = index % 2 === 1;
      var inset = (MARKER_HALO / 2) * scale + scale;
      drawChat(c, x + inset, inset, size - 2 * inset, selected ? hex(INK) : markColour(), selected ? look.primary : '#ffffff', '#ffffff', MARKER_HALO * scale);
      cell[0] = x;
      cell[1] = 0;
      cell[2] = size;
      cell[3] = size;
    });
    sprite.src = canvas.toDataURL('image/png');
    markerSize = {width: MARKER, height: MARKER};
    status.comments = 'ok';
  }

  var commentCounts = [];
  var filmstrip = null;

  function findFilmstrip() {
    var count = api && api.getCountPages ? api.getCountPages() : 0;
    if (filmstrip && filmstrip.owner[filmstrip.key] && filmstrip.owner[filmstrip.key].length === count) return filmstrip;
    if (!count) return null;
    var seen = new Set();
    var queue = [[api, 0]];
    var budget = 6000;
    while (queue.length && budget-- > 0) {
      var item = queue.shift();
      var owner = item[0];
      if (seen.has(owner)) continue;
      seen.add(owner);
      var keys = Object.keys(owner);
      for (var i = 0; i < keys.length; i++) {
        var value;
        try {
          value = owner[keys[i]];
        } catch (e) {
          continue;
        }
        if (!value || typeof value !== 'object' || value === window || value instanceof Node) continue;
        if (Array.isArray(value)) {
          var page = value[0];
          if (value.length === count && page && typeof page.left === 'number' && typeof page.top === 'number' && typeof page.right === 'number' && typeof page.bottom === 'number') {
            filmstrip = {owner: owner, key: keys[i]};
            return filmstrip;
          }
          continue;
        }
        if (item[1] < 3) queue.push([value, item[1] + 1]);
      }
    }
    return null;
  }

  function drawCountBadge(ctx, x, y, w, h, count) {
    var ratio = dpr();
    var label = count > 99 ? '99+' : String(count);
    var mark = markColour();
    var ink = tokens.dark ? hex(INK) : '#ffffff';
    raw.save.call(ctx);
    ctx.font = '700 ' + Math.round(10 * ratio) + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
    var height = Math.round(18 * ratio);
    var icon = Math.round(11 * ratio);
    var pad = Math.round(5 * ratio);
    var gap = Math.round(3 * ratio);
    var width = pad + icon + gap + Math.ceil(ctx.measureText(label).width) + pad + Math.round(ratio);
    var left = x + w - width - Math.round(5 * ratio);
    var top = y + Math.round(5 * ratio);
    if (left < x || top + height > y + h) return raw.restore.call(ctx);
    roundBox(ctx, left, top, width, height, height / 2);
    fillStyleOf.set.call(ctx, mark);
    raw.fill.call(ctx);
    ctx.lineWidth = Math.max(1, Math.round(1.5 * ratio));
    strokeStyleOf.set.call(ctx, look.paper);
    raw.stroke.call(ctx);
    drawChat(ctx, left + pad, top + (height - icon) / 2, icon, ink, mark, null, 0);
    fillStyleOf.set.call(ctx, ink);
    ctx.textBaseline = 'middle';
    ctx.fillText(label, left + pad + icon + gap, top + height / 2 + 0.5 * ratio);
    raw.restore.call(ctx);
  }

  var badgedPages = false;

  function badgeFilmstrip() {
    var found = findFilmstrip();
    if (!found) return null;
    var pages = found.owner[found.key];
    var proto = Object.getPrototypeOf(pages[0]);
    if (!badgedPages) {
      var names = Object.keys(proto).filter(function (key) {
        return typeof proto[key] === 'function' && proto[key].length === 5;
      });
      if (names.length !== 1) return warn('comments', names.length + ' page painters');
      var paint = proto[names[0]];
      proto[names[0]] = function (ctx, x, y, w, h) {
        var result = paint.apply(this, arguments);
        try {
          var list = filmstrip && filmstrip.owner[filmstrip.key];
          var index = list ? list.indexOf(this) : -1;
          if (index >= 0 && commentCounts[index] > 0 && w > 40) drawCountBadge(ctx, x, y, w, h, commentCounts[index]);
        } catch (e) {}
        return result;
      };
      badgedPages = true;
    }
    return found.owner;
  }

  function repaintFilmstrip(owner) {
    var proto = Object.getPrototypeOf(owner);
    var painters = Object.keys(proto).filter(function (key) {
      var fn = proto[key];
      if (typeof fn !== 'function' || fn.length !== 0) return false;
      var source = Function.prototype.toString.call(fn);
      return source.indexOf('clearRect') > 0 && source.indexOf('Arial') > 0;
    });
    if (painters.length === 1) proto[painters[0]].call(owner);
  }

  function redraw() {
    var control = api && api.WordControl;
    if (!control) return;
    try {
      if (control.Thumbnails) control.Thumbnails.OnUpdateOverlay();
      api.Resize();
    } catch (e) {
    }
  }

  if (window.DocsGlyphs) {
    window.DocsGlyphs.onChange(function () {
      try {
        if (status.comments === 'ok') restyleCommentMarker(true);
        if (filmstrip) repaintFilmstrip(filmstrip.owner);
        redraw();
      } catch (e) {
        warn('comments', String(e));
      }
    });
  }

  window.DocsLook = {
    attach: function (engine) {
      api = engine;
      setSkin = api.asc_setSkin;
      api.asc_setSkin = applySkin;
      applySkin();
    },
    commentCounts: function (counts) {
      commentCounts = Array.isArray(counts) ? counts.slice() : [];
      try {
        restyleCommentMarker();
        var owner = badgeFilmstrip();
        if (owner) repaintFilmstrip(owner);
      } catch (e) {
        warn('comments', String(e));
      }
    },
    commentMarker: function () {
      return markerSize;
    },
    apply: function (input) {
      tokens = toTokens(input);
      look = derive(tokens);
      writeCss();
      applySkin();
      redraw();
      if (caretWatch) caretWatch.fix();
      if (status.comments === 'ok') {
        try {
          restyleCommentMarker(true);
          if (filmstrip) repaintFilmstrip(filmstrip.owner);
        } catch (e) {
          warn('comments', String(e));
        }
      }
      return look.skin;
    },
    status: function () {
      return Object.assign({dark: look.dark}, status);
    },
  };
})();
