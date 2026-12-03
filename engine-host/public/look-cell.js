/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: spreadsheet engine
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

  var SELECTION = [72, 121, 92];
  var GRIDLINE = [202, 202, 202];
  var EDITOR_TEXT_SELECTION = [190, 190, 255];
  var TEXT_SELECTION = [86, 225, 108];
  var WASH = {light: {fill: 'rgb(213,247,218)', blend: 'multiply'}, dark: {fill: 'rgb(30,79,38)', blend: 'screen'}};
  var WASH_SAMPLE = {width: 64, height: 32};
  var SCROLL_SIZE = 7;
  var SCROLL_GUTTER = 14;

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
    var ink = function (alpha) {
      return hex(mix(t.fg, t.paper, alpha));
    };
    var accent = t.dark ? t.primary : mix(t.primary, [0, 38, 29], 0.62);
    var pale = mix(t.primary, t.paper, t.dark ? 0.16 : 0.14);
    var thumb = t.dark ? mix([255, 255, 255], t.paper, 0.26)[0] : 193;
    var thumbHover = t.dark ? mix([255, 255, 255], t.paper, 0.36)[0] : 168;
    var thumbPressed = t.dark ? mix([255, 255, 255], t.paper, 0.46)[0] : 146;
    return {
      dark: t.dark,
      paper: hex(t.paper),
      ink: hex(t.fg),
      selection: accent,
      selectionFill: rgba(accent, t.dark ? 0.16 : 0.1),
      handle: accent,
      gridline: ink(t.dark ? 0.1 : 0.07),
      header: {
        background: hex(t.paper),
        text: ink(t.muted),
        border: ink(t.dark ? 0.1 : 0.08),
        active: hex(pale),
        activeText: hex(t.dark ? t.primary : mix(t.primary, [0, 38, 29], 0.45)),
        solid: hex(accent),
        solidText: t.dark ? '#00261d' : '#ffffff',
        hover: ink(t.dark ? 0.08 : 0.04),
      },
      strip: {
        ink: hex(t.fg),
        field: ink(t.dark ? 0.08 : 0.045),
        focus: hex(t.primary),
        divider: ink(t.dark ? 0.12 : 0.08),
      },
      thumb: grey(thumb),
      thumbHover: grey(thumbHover),
      thumbPressed: grey(thumbPressed),
      guide: hex(accent),
      frozen: ink(t.dark ? 0.28 : 0.22),
      chevron: {
        pale: {ink: hex(t.dark ? t.primary : mix(t.primary, [0, 38, 29], 0.45)), hover: rgba(accent, t.dark ? 0.24 : 0.16)},
        solid: {ink: t.dark ? '#00261d' : '#ffffff', hover: t.dark ? 'rgba(0,38,29,0.16)' : 'rgba(255,255,255,0.24)'},
      },
      skinName: t.dark ? 'theme-dark' : 'theme-light',
    };
  }

  var tokens = query.get('theme') === 'dark' ? DEFAULTS.dark : DEFAULTS.light;
  var look = derive(tokens);
  var api = null;
  var status = {skin: 'pending', canvas: 'pending', scroll: 'pending'};

  function warn(area, message) {
    status[area] = 'skipped: ' + message;
    if (window.console) console.warn('[sheet-look] ' + area + ': ' + message);
  }

  var style = document.createElement('style');
  style.id = 'sheet-look';
  document.head.appendChild(style);

  function writeCss() {
    var root = document.documentElement.style;
    root.setProperty('--strip-ink', look.strip.ink);
    root.setProperty('--strip-field', look.strip.field);
    root.setProperty('--strip-focus', look.strip.focus);
    root.setProperty('--strip-divider', look.strip.divider);
    var size = SCROLL_SIZE + 'px';
    var inset = Math.floor((SCROLL_GUTTER - SCROLL_SIZE) / 2) + 'px';
    var bars = '#ws-v-scrollbar>canvas,#ws-h-scrollbar>canvas';
    var shown = ['html.cell-scrolling', 'html.cell-scroll-drag'].map(function (state) {
      return state + ' #ws-v-scrollbar>canvas,' + state + ' #ws-h-scrollbar>canvas';
    });
    shown.push('html.cell-near-v #ws-v-scrollbar>canvas', 'html.cell-near-h #ws-h-scrollbar>canvas');
    style.textContent = [
      'html,body{background:' + look.paper + ';color-scheme:' + (look.dark ? 'dark' : 'light') + ';}',
      '#ws-v-scrollbar{width:' + size + '!important;right:' + inset + '!important;background:transparent!important;}',
      '#ws-h-scrollbar{height:' + size + '!important;bottom:' + inset + '!important;background:transparent!important;}',
      '#ws-scrollbar-corner{background:transparent!important;}',
      bars + '{opacity:0;transition:opacity 180ms ease-out;}',
      shown.join(',') + '{opacity:1;transition-duration:90ms;}',
      '@media (prefers-reduced-motion: reduce){' + bars + '{transition:none;}}',
    ].join('\n');
  }
  writeCss();

  var scrollTimer = 0;
  function flashScrollbars() {
    document.documentElement.classList.add('cell-scrolling');
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(function () {
      document.documentElement.classList.remove('cell-scrolling');
    }, 900);
  }
  window.addEventListener('wheel', flashScrollbars, {capture: true, passive: true});
  window.addEventListener(
    'pointermove',
    function (event) {
      var root = document.documentElement;
      var near = SCROLL_GUTTER + 6;
      root.classList.toggle('cell-near-v', window.innerWidth - event.clientX <= near);
      root.classList.toggle('cell-near-h', window.innerHeight - event.clientY <= near);
    },
    {capture: true, passive: true},
  );
  window.addEventListener(
    'pointerdown',
    function (event) {
      var target = event.target;
      if (target && target.parentNode && /^ws-[vh]-scrollbar$/.test(target.parentNode.id)) document.documentElement.classList.add('cell-scroll-drag');
    },
    true,
  );
  window.addEventListener(
    'pointerup',
    function () {
      if (!document.documentElement.classList.contains('cell-scroll-drag')) return;
      document.documentElement.classList.remove('cell-scroll-drag');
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
        return start.apply(this, arguments);
      };
    }
    return appendToHead.apply(this, arguments);
  };

  function skin() {
    return {
      name: look.skinName,
      type: look.dark ? 'dark' : 'light',
      'canvas-background': look.paper,
      'canvas-cell-title-background': look.header.background,
      'canvas-cell-title-background-selected': look.header.active,
      'canvas-cell-title-background-hover': look.header.hover,
      'canvas-cell-title-border': look.header.border,
      'canvas-cell-title-border-selected': look.header.border,
      'canvas-cell-title-border-hover': look.header.border,
      'canvas-cell-title-text': look.header.text,
      'canvas-select-all-icon': look.header.border,
      'canvas-scroll-thumb': look.thumb,
      'canvas-scroll-thumb-hover': look.thumbHover,
      'canvas-scroll-thumb-pressed': look.thumbPressed,
      'canvas-scroll-thumb-border': look.thumb,
      'canvas-scroll-thumb-border-hover': look.thumbHover,
      'canvas-scroll-thumb-border-pressed': look.thumbPressed,
      'canvas-scroll-arrow': look.thumb,
      'canvas-scroll-arrow-hover': look.thumbHover,
      'canvas-scroll-arrow-pressed': look.thumbPressed,
      'canvas-scroll-thumb-target': look.thumb,
      'canvas-scroll-thumb-target-hover': look.thumbHover,
      'canvas-scroll-thumb-target-pressed': look.thumbPressed,
    };
  }

  function rgbOf(value) {
    var match = /^#([0-9a-f]{6})$/i.exec(value);
    if (!match) return null;
    var n = parseInt(match[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  var PICKING = [238, 53, 37];
  var picking;

  function rangePickingColour() {
    if (picking !== undefined || !window.AscCommonExcel) return picking || null;
    var shared = window.AscCommonExcel;
    picking = null;
    Object.keys(shared).some(function (key) {
      var value = shared[key];
      var keys = value && typeof value === 'object' && !Array.isArray(value) ? Object.keys(value) : [];
      if (keys.length < 3 || keys.length > 5 || value[keys[0]] !== PICKING[0] || value[keys[1]] !== PICKING[1] || value[keys[2]] !== PICKING[2]) return false;
      picking = value;
      return true;
    });
    return picking;
  }

  function colourFields(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
    var sample = rangePickingColour();
    if (sample && !(value instanceof sample.constructor)) return null;
    var keys = Object.keys(value);
    if (keys.length < 3 || keys.length > 5) return null;
    for (var i = 0; i < 3; i++) if (typeof value[keys[i]] !== 'number') return null;
    return keys;
  }

  function sameColour(value, rgb) {
    var keys = colourFields(value);
    return !!keys && value[keys[0]] === rgb[0] && value[keys[1]] === rgb[1] && value[keys[2]] === rgb[2];
  }

  function paint(value, rgb) {
    var keys = colourFields(value);
    if (!keys || !rgb) return;
    value[keys[0]] = rgb[0];
    value[keys[1]] = rgb[1];
    value[keys[2]] = rgb[2];
  }

  var patched = {selection: [], gridline: [], headerText: [], textSelection: null};

  function workbookView() {
    var controller = api && api.controller;
    return controller && controller.view;
  }

  function findColours(root, targets) {
    var seen = new Set();
    var found = {};
    Object.keys(targets).forEach(function (name) {
      found[name] = [];
    });
    (function walk(node, depth) {
      if (!node || typeof node !== 'object' || seen.has(node) || depth > 4) return;
      if (node instanceof Node || ArrayBuffer.isView(node) || (Array.isArray(node) && node.length > 400)) return;
      seen.add(node);
      var keys;
      try {
        keys = Object.keys(node);
      } catch (e) {
        return;
      }
      if (keys.length > 400) return;
      keys.forEach(function (key) {
        var value;
        try {
          value = node[key];
        } catch (e) {
          return;
        }
        Object.keys(targets).forEach(function (name) {
          if (sameColour(value, targets[name])) found[name].push(value);
        });
        if (value && typeof value === 'object') walk(value, depth + 1);
      });
    })(root, 0);
    return found;
  }

  function headerTextColours(view, text) {
    var colours = [];
    var seen = new Set();
    (function walk(node, depth) {
      if (!node || typeof node !== 'object' || seen.has(node) || depth > 4 || node instanceof Node || ArrayBuffer.isView(node)) return;
      if (Array.isArray(node) && node.length > 400) return;
      seen.add(node);
      if (Array.isArray(node) && node.length === 3 && [0, 1, 2].every(function (index) {
        var style = node[index];
        return style && typeof style === 'object' && Object.keys(style).length >= 5;
      })) {
        var active = node[1];
        Object.keys(active).forEach(function (key) {
          if (sameColour(active[key], text) && sameColour(node[0][key], text)) colours.push(active[key]);
        });
        return;
      }
      Object.keys(node).forEach(function (key) {
        var value = node[key];
        if (value && typeof value === 'object') walk(value, depth + 1);
      });
    })(view, 0);
    return colours;
  }

  function patchColours() {
    try {
      patchCanvasColours();
    } catch (error) {
      warn('canvas', String(error));
    }
  }

  function patchCanvasColours() {
    var view = workbookView();
    if (!view) return warn('canvas', 'no workbook view');
    if (!patched.selection.length) {
      var found = findColours(view, {selection: SELECTION, gridline: GRIDLINE});
      patched.selection = found.selection;
      patched.gridline = found.gridline;
    }
    patched.headerText = headerTextColours(view, rgbOf(look.header.text) || [0, 0, 0]);
    patched.selection.forEach(function (colour) {
      paint(colour, look.selectionRgb);
    });
    patched.gridline.forEach(function (colour) {
      paint(colour, rgbOf(look.gridline));
    });
    patched.headerText.forEach(function (colour) {
      paint(colour, rgbOf(look.header.activeText));
    });
    if (!patched.textSelection) patched.textSelection = findColours(view, {text: EDITOR_TEXT_SELECTION}).text;
    patched.textSelection.forEach(function (colour) {
      paint(colour, TEXT_SELECTION);
      var keys = colourFields(colour);
      if (keys && keys.length > 3 && typeof colour[keys[3]] === 'number') colour[keys[3]] = look.dark ? 0.4 : 0.24;
    });
    status.canvas = patched.selection.length && patched.gridline.length ? 'ok' : 'partial: ' + patched.selection.length + ' selection, ' + patched.gridline.length + ' gridline';
  }

  var proto = CanvasRenderingContext2D.prototype;
  var fillStyleOf = Object.getOwnPropertyDescriptor(proto, 'fillStyle');
  var raw = {fillRect: proto.fillRect};

  function normal(value) {
    return typeof value === 'string' ? value.replace(/\s+/g, '').toLowerCase() : '';
  }

  function headerSide(x, y, w, h) {
    var r = window.devicePixelRatio || 1;
    if (y <= 1 && h <= 40 * r && w > h * 0.8 && x > 0) return 'column';
    if (x <= 1 && w <= 90 * r && y > 0) return 'row';
    return null;
  }

  var solidLines = {column: [], row: []};

  function spans(list, side) {
    return list.filter(function (item) {
      return item.side === side;
    });
  }

  function reachesEnd(list, start, size, along) {
    if (!list.length) return false;
    var first = Math.min.apply(null, list.map(function (item) {
      return item[start];
    }));
    var last = Math.max.apply(null, list.map(function (item) {
      return item[start] + item[size];
    }));
    var step = Math.max.apply(null, list.map(function (item) {
      return item[size];
    }));
    return first <= along.from + 1 && last >= along.to - step * 2;
  }

  function sameLine(a, b) {
    return a.side === 'column' ? Math.abs(a.x - b.x) < 1 && Math.abs(a.w - b.w) < 1 : Math.abs(a.y - b.y) < 1 && Math.abs(a.h - b.h) < 1;
  }

  function recolour(item) {
    var r = window.devicePixelRatio || 1;
    var edge = Math.ceil(2 * r);
    var w = Math.round(item.w - (item.side === 'row' ? edge : 0));
    var h = Math.round(item.h - (item.side === 'column' ? edge : 0));
    if (w <= 0 || h <= 0) return;
    var image = item.ctx.getImageData(Math.round(item.x), Math.round(item.y), w, h);
    var data = image.data;
    var bg = rgbOf(look.header.active);
    var ink = rgbOf(look.header.activeText);
    var solid = rgbOf(look.header.solid);
    var text = rgbOf(look.header.solidText);
    var axis = [ink[0] - bg[0], ink[1] - bg[1], ink[2] - bg[2]];
    var length = axis[0] * axis[0] + axis[1] * axis[1] + axis[2] * axis[2] || 1;
    for (var i = 0; i < data.length; i += 4) {
      var t = ((data[i] - bg[0]) * axis[0] + (data[i + 1] - bg[1]) * axis[1] + (data[i + 2] - bg[2]) * axis[2]) / length;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      data[i] = Math.round(text[0] * t + solid[0] * (1 - t));
      data[i + 1] = Math.round(text[1] * t + solid[1] * (1 - t));
      data[i + 2] = Math.round(text[2] * t + solid[2] * (1 - t));
      data[i + 3] = 255;
    }
    item.ctx.putImageData(image, Math.round(item.x), Math.round(item.y));
  }

  var activeHeaders = [];

  function settleHeaders() {
    var list = activeHeaders;
    activeHeaders = [];
    var columns = spans(list, 'column');
    var rows = spans(list, 'row');
    if (columns.length && rows.length) {
      var canvas = list[0].ctx.canvas;
      var top = columns[0].y + columns[0].h;
      var left = rows[0].x + rows[0].w;
      solidLines.column = reachesEnd(rows, 'y', 'h', {from: top, to: canvas.height}) ? columns : [];
      solidLines.row = reachesEnd(columns, 'x', 'w', {from: left, to: canvas.width}) ? rows : [];
    }
    list.forEach(function (item) {
      if (solidLines[item.side].some(function (line) {
        return sameLine(line, item);
      })) recolour(item);
    });
  }

  var corner = {w: 0, h: 0};
  var overlayListeners = [];
  var overlayNotified = false;

  function scaleOf(canvas) {
    return canvas.clientWidth ? canvas.width / canvas.clientWidth : window.devicePixelRatio || 1;
  }

  function notifyOverlay() {
    if (overlayNotified) return;
    overlayNotified = true;
    Promise.resolve().then(function () {
      overlayNotified = false;
      overlayListeners.forEach(function (listener) {
        try {
          listener();
        } catch (e) {
          warn('overlay', String(e));
        }
      });
    });
  }

  var selection = {range: null, active: null, stripe: false};

  function bands(ctx, box, thickness) {
    var previous = fillStyleOf.get.call(ctx);
    fillStyleOf.set.call(ctx, look.handleFill);
    var t = thickness;
    raw.fillRect.call(ctx, box.x - t, box.y - t, box.w - 1 + 2 * t, t);
    raw.fillRect.call(ctx, box.x - t, box.y + box.h - 1, box.w - 1 + 2 * t, t);
    raw.fillRect.call(ctx, box.x - t, box.y, t, box.h - 1);
    raw.fillRect.call(ctx, box.x + box.w - 1, box.y, t, box.h - 1);
    fillStyleOf.set.call(ctx, previous);
  }

  function deviceBox(x, y, w, h) {
    var left = Math.round(x);
    var top = Math.round(y);
    return {x: left, y: top, w: Math.round(x + w) - left, h: Math.round(y + h) - top};
  }

  raw.clearRect = proto.clearRect;
  proto.clearRect = function (x, y, w, h) {
    var canvas = this.canvas;
    if (!api || !canvas || canvas.id !== 'ws-canvas-overlay') return raw.clearRect.apply(this, arguments);
    notifyOverlay();
    var result = raw.clearRect.apply(this, arguments);
    if (w >= canvas.width && h >= canvas.height) {
      selection = {range: null, active: null, stripe: false};
    } else if (selection.active) {
      var range = selection.active;
      selection.active = null;
      if (x >= range.x && y >= range.y && x + w <= range.x + range.w + 1 && y + h <= range.y + range.h + 1) {
        var retina = scaleOf(canvas) >= 2 ? 1 : 0;
        var cell = deviceBox(x - 1, y - 1, w + 2 + retina, h + 2 + retina);
        raw.clearRect.call(this, cell.x, cell.y, cell.w - 1, cell.h - 1);
        bands(this, cell, Math.max(2, Math.round(2 * scaleOf(canvas))));
      }
    }
    return result;
  };

  var FROZEN_LINE = '#818181';

  raw.stroke = proto.stroke;
  var strokeStyleOf = Object.getOwnPropertyDescriptor(proto, 'strokeStyle');

  function selectionStroke(ctx) {
    var style = normal(strokeStyleOf.get.call(ctx));
    if (selection.stripe && ctx.lineWidth === 1 && style === '#ffffff') {
      selection.stripe = false;
      return true;
    }
    if (!selection.range || ctx.lineWidth < 2 || style !== look.handleFill || ctx.getLineDash().length) return false;
    var scale = scaleOf(ctx.canvas);
    bands(ctx, selection.range, Math.max(1, Math.round(scale)));
    selection.active = selection.range;
    selection.range = null;
    selection.stripe = true;
    return true;
  }

  function restroked(ctx, colour, args, dash) {
    var previousDash = ctx.getLineDash();
    var previous = strokeStyleOf.get.call(ctx);
    strokeStyleOf.set.call(ctx, colour);
    if (dash) ctx.setLineDash(dash);
    try {
      return raw.stroke.apply(ctx, args);
    } finally {
      strokeStyleOf.set.call(ctx, previous);
      if (dash) ctx.setLineDash(previousDash);
    }
  }

  proto.stroke = function () {
    var canvas = this.canvas;
    if (api && canvas && canvas.id === 'ws-canvas' && this.lineWidth === 1 && normal(strokeStyleOf.get.call(this)) === FROZEN_LINE) return restroked(this, look.frozen, arguments);
    if (api && canvas && canvas.id === 'ws-canvas-overlay' && selectionStroke(this)) return undefined;
    if (!api || !canvas || canvas.id !== 'ws-canvas-overlay' || this.lineWidth !== 2 || normal(strokeStyleOf.get.call(this)) !== '#000000') return raw.stroke.apply(this, arguments);
    return restroked(this, look.guide, arguments, [6, 4]);
  };

  proto.fillRect = function (x, y, w, h) {
    var canvas = this.canvas;
    if (!api || !canvas) return raw.fillRect.apply(this, arguments);
    if (canvas.id === 'ws-canvas') {
      if (x === 0 && y === 0 && w > 0 && h > 0 && w < canvas.width / 3 && h < canvas.height / 4) {
        var scale = scaleOf(canvas);
        corner = {w: w / scale, h: h / scale};
      }
      return raw.fillRect.apply(this, arguments);
    }
    if (canvas.id !== 'ws-canvas-overlay') return raw.fillRect.apply(this, arguments);
    var style = fillStyleOf.get.call(this);
    if (typeof style === 'object' && style instanceof CanvasPattern && (w <= 2 || h <= 2)) {
      var ratio = scaleOf(canvas);
      fillStyleOf.set.call(this, look.guide);
      try {
        return w <= 2 ? raw.fillRect.call(this, x - ratio / 2, y, 2 * ratio, h) : raw.fillRect.call(this, x, y - ratio / 2, w, 2 * ratio);
      } finally {
        fillStyleOf.set.call(this, style);
      }
    }
    var fill = normal(style);
    if (fill.indexOf(look.rangeFillPrefix) === 0) selection = {range: deviceBox(x, y, w, h), active: null, stripe: false};
    if (w === h && w > 0 && w <= 16 && (fill === look.handleFill || fill === '#ffffff')) {
      this.beginPath();
      this.arc(x + w / 2, y + h / 2, w / 2 + (fill === look.handleFill ? 0.5 : 0.75), 0, Math.PI * 2);
      this.fill();
      return undefined;
    }
    if (fill === look.headerActiveFill) {
      var side = headerSide(x, y, w, h);
      if (side) {
        if (!activeHeaders.length) Promise.resolve().then(settleHeaders);
        activeHeaders.push({ctx: this, side: side, x: x, y: y, w: w, h: h});
      }
    }
    return raw.fillRect.apply(this, arguments);
  };

  (function commentMarks() {
    var MARK = '#ff9000';
    var SOLVED = '#cacaca';
    var SELECTED = '#ffff00';
    var baseFill = proto.fill;
    var baseFillRect = proto.fillRect;

    function colours() {
      var t = tokens;
      return {
        mark: hex(t.dark ? t.primary : mix(t.primary, [0, 38, 29], 0.8)),
        solved: hex(mix(t.fg, t.paper, t.dark ? 0.4 : 0.3)),
        selected: hex(t.primary),
      };
    }

    function painted(ctx, colour, draw, args) {
      var previous = fillStyleOf.get.call(ctx);
      fillStyleOf.set.call(ctx, colour);
      try {
        return draw.apply(ctx, args);
      } finally {
        fillStyleOf.set.call(ctx, previous);
      }
    }

    proto.fill = function () {
      var canvas = this.canvas;
      if (api && canvas && canvas.id === 'ws-canvas') {
        var fill = normal(fillStyleOf.get.call(this));
        if (fill === MARK) return painted(this, colours().mark, baseFill, arguments);
        if (fill === SOLVED || fill === normal(look.gridline)) return painted(this, colours().solved, baseFill, arguments);
      }
      return baseFill.apply(this, arguments);
    };

    function toneUnder(ctx, x, y, w, h) {
      var content = document.getElementById('ce-canvas');
      if (!content || !content.width || !content.height) return look.dark ? 'dark' : 'light';
      var m = ctx.getTransform();
      var left = Math.max(0, Math.min(content.width - 1, Math.round(m.a * x + m.c * y + m.e)));
      var top = Math.max(0, Math.min(content.height - 1, Math.round(m.b * x + m.d * y + m.f)));
      var width = Math.max(1, Math.min(WASH_SAMPLE.width, Math.round(Math.abs(m.a * w)), content.width - left));
      var height = Math.max(1, Math.min(WASH_SAMPLE.height, Math.round(Math.abs(m.d * h)), content.height - top));
      var levels = [];
      try {
        var data = content.getContext('2d').getImageData(left, top, width, height).data;
        for (var i = 0; i < data.length; i += 4) if (data[i + 3] > 0) levels.push(0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]);
      } catch (e) {
        return look.dark ? 'dark' : 'light';
      }
      if (!levels.length) return look.dark ? 'dark' : 'light';
      levels.sort(function (a, b) {
        return a - b;
      });
      return levels[levels.length >> 1] >= 128 ? 'light' : 'dark';
    }

    function editorWash(ctx, args) {
      var tone = WASH[toneUnder(ctx, args[0], args[1], args[2], args[3])];
      if (ctx.canvas.style.mixBlendMode !== tone.blend) ctx.canvas.style.mixBlendMode = tone.blend;
      var alpha = ctx.globalAlpha;
      ctx.globalAlpha = 1;
      try {
        return painted(ctx, tone.fill, baseFillRect, args);
      } finally {
        ctx.globalAlpha = alpha;
      }
    }

    proto.fillRect = function () {
      var canvas = this.canvas;
      if (api && canvas && canvas.id === 'ws-canvas-overlay' && normal(fillStyleOf.get.call(this)) === SELECTED) {
        return painted(this, colours().selected, baseFillRect, arguments);
      }
      if (api && canvas && canvas.id === 'ce-canvas-overlay' && arguments.length === 4) return editorWash(this, arguments);
      return baseFillRect.apply(this, arguments);
    };
  })();

  (function objectChrome() {
    var FRAME = {'#939393': true, '#777777': true, '#84e036': true, '#4d7399': true};
    var ADJUST = {'#fdf54a': true, '#f888ff': true};
    var TEXT = {'#3366cc': true, 'rgba(51,102,204,255)': true, 'rgb(51,102,204)': true};
    var TEXT_FILL = '#' + TEXT_SELECTION.map(function (value) {
      return (value < 16 ? '0' : '') + value.toString(16);
    }).join('');
    var rawGetContext = HTMLCanvasElement.prototype.getContext;
    var patchedContexts = new WeakSet();
    var tints = new WeakMap();
    var WASH_LAYERS = ['ws-canvas-graphic', 'ws-canvas'];
    var washes = new WeakMap();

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
      var layer = parseInt(getComputedStyle(overlay).zIndex, 10);
      wash.style.cssText =
        'position:absolute;pointer-events:none;left:' + overlay.offsetLeft + 'px;top:' + overlay.offsetTop + 'px;width:' + overlay.offsetWidth + 'px;height:' + overlay.offsetHeight + 'px' +
        ';z-index:' + (isNaN(layer) ? 'auto' : layer);
      return wash;
    }

    function shapeTone(box) {
      for (var n = 0; n < WASH_LAYERS.length; n++) {
        var content = document.getElementById(WASH_LAYERS[n]);
        if (!content || !content.width || !content.height) continue;
        var x = Math.max(0, Math.min(content.width - 1, Math.round(box.left)));
        var y = Math.max(0, Math.min(content.height - 1, Math.round(box.top)));
        var w = Math.max(1, Math.min(WASH_SAMPLE.width, Math.round(box.right - box.left), content.width - x));
        var h = Math.max(1, Math.min(WASH_SAMPLE.height, Math.round(box.bottom - box.top), content.height - y));
        var levels = [];
        try {
          var data = rawGetContext.call(content, '2d').getImageData(x, y, w, h).data;
          for (var i = 0; i < data.length; i += 4) if (data[i + 3] > 200) levels.push(0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]);
        } catch (e) {
          continue;
        }
        if (levels.length * 2 < w * h) continue;
        levels.sort(function (a, b) {
          return a - b;
        });
        return levels[levels.length >> 1] >= 128 ? 'light' : 'dark';
      }
      return look.dark ? 'dark' : 'light';
    }

    function devicePoint(ctx, x, y) {
      var m = ctx.getTransform();
      return [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f];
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
      var tone = WASH[shapeTone(box)];
      wash.style.mixBlendMode = tone.blend;
      var paint = rawGetContext.call(wash, '2d');
      paint.save();
      paint.setTransform(1, 0, 0, 1, 0, 0);
      paint.globalAlpha = 1;
      paint.fillStyle = tone.fill;
      paint.fill(path);
      paint.restore();
      return true;
    }

    function clearWash(ctx, x, y, w, h) {
      var wash = washes.get(ctx.canvas);
      if (!wash || !wash.width) return;
      if (wash.width !== ctx.canvas.width || wash.height !== ctx.canvas.height) {
        wash.width = ctx.canvas.width;
        wash.height = ctx.canvas.height;
        return;
      }
      var paint = rawGetContext.call(wash, '2d');
      var m = ctx.getTransform();
      paint.save();
      paint.setTransform(m.a, m.b, m.c, m.d, m.e, m.f);
      paint.clearRect(x, y, w, h);
      paint.restore();
    }

    function tinted(source, colour) {
      var known = tints.get(source);
      if (known && known.colour === colour && known.width === source.width) return known.canvas;
      var canvas = document.createElement('canvas');
      canvas.width = source.width;
      canvas.height = source.height;
      var c = rawGetContext.call(canvas, '2d');
      c.drawImage(source, 0, 0);
      c.globalCompositeOperation = 'source-in';
      c.fillStyle = colour;
      c.fillRect(0, 0, canvas.width, canvas.height);
      tints.set(source, {colour: colour, width: source.width, canvas: canvas});
      return canvas;
    }

    function texting(ctx) {
      var key = normal(fillStyleOf.get.call(ctx));
      return key === TEXT_FILL || !!TEXT[key];
    }

    function patch(ctx) {
      var frame = false;
      var selection = [];
      Object.defineProperty(ctx, 'fillStyle', {
        configurable: true,
        get: function () {
          return fillStyleOf.get.call(this);
        },
        set: function (value) {
          fillStyleOf.set.call(this, value);
          var key = normal(fillStyleOf.get.call(this));
          frame = !!FRAME[key];
          if (frame) fillStyleOf.set.call(this, look.handleFill);
          else if (TEXT[key]) fillStyleOf.set.call(this, TEXT_FILL);
          else if (ADJUST[key]) fillStyleOf.set.call(this, '#ffffff');
        },
      });
      Object.defineProperty(ctx, 'strokeStyle', {
        configurable: true,
        get: function () {
          return strokeStyleOf.get.call(this);
        },
        set: function (value) {
          strokeStyleOf.set.call(this, value);
          if (FRAME[normal(strokeStyleOf.get.call(this))]) strokeStyleOf.set.call(this, look.handleFill);
        },
      });
      var beginPath = ctx.beginPath;
      ctx.beginPath = function () {
        selection = [];
        return beginPath.apply(this, arguments);
      };
      var moveTo = ctx.moveTo;
      ctx.moveTo = function (x, y) {
        if (texting(this)) selection.push([devicePoint(this, x, y)]);
        return moveTo.apply(this, arguments);
      };
      var lineTo = ctx.lineTo;
      ctx.lineTo = function (x, y) {
        if (texting(this)) {
          if (!selection.length) selection.push([]);
          selection[selection.length - 1].push(devicePoint(this, x, y));
        }
        return lineTo.apply(this, arguments);
      };
      var rect = ctx.rect;
      ctx.rect = function (x, y, w, h) {
        if (texting(this)) selection.push([devicePoint(this, x, y), devicePoint(this, x + w, y), devicePoint(this, x + w, y + h), devicePoint(this, x, y + h)]);
        return rect.apply(this, arguments);
      };
      var fill = ctx.fill;
      ctx.fill = function () {
        if (!arguments.length && texting(this) && paintWash(this, selection)) return undefined;
        return fill.apply(this, arguments);
      };
      var stroke = ctx.stroke;
      ctx.stroke = function () {
        if (!arguments.length && texting(this) && normal(strokeStyleOf.get.call(this)) === '#9adbfe') return undefined;
        return stroke.apply(this, arguments);
      };
      var clearRect = ctx.clearRect;
      ctx.clearRect = function (x, y, w, h) {
        var result = clearRect.apply(this, arguments);
        clearWash(this, x, y, w, h);
        return result;
      };
      var drawImage = ctx.drawImage;
      ctx.drawImage = function (source) {
        if (frame && source instanceof HTMLCanvasElement && source.width <= 64 && source.height <= 64) arguments[0] = tinted(source, look.handleFill);
        return drawImage.apply(this, arguments);
      };
    }

    HTMLCanvasElement.prototype.getContext = function (type) {
      var ctx = rawGetContext.apply(this, arguments);
      if (ctx && type === '2d' && this.id === 'ws-canvas-graphic-overlay' && !patchedContexts.has(ctx)) {
        patchedContexts.add(ctx);
        try {
          patch(ctx);
          status.objects = 'ok';
        } catch (e) {
          warn('objects', String(e));
        }
      }
      return ctx;
    };
  })();

  function decorate(value) {
    value.selectionRgb = value.selection;
    value.handleFill = hex(value.selection);
    value.headerActiveFill = normal(value.header.active);
    value.rangeFillPrefix = 'rgba(' + value.selection.join(',') + ',';
    return value;
  }
  look = decorate(look);

  function redraw() {
    try {
      api.asc_Resize();
    } catch (e) {
      warn('canvas', 'redraw ' + e);
    }
  }

  var setSkin = null;
  var appliedSkin = '';

  function applySkin(extra) {
    if (!api) return;
    var next = Object.assign({}, extra, skin());
    var key = JSON.stringify(next);
    if (key === appliedSkin) return;
    try {
      setSkin.call(api, next);
      appliedSkin = key;
      status.skin = 'ok';
    } catch (e) {
      warn('skin', String(e));
    }
    if (ready) {
      patchColours();
      redraw();
    }
  }

  var ready = false;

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

  (function filterButtons() {
    var GLYPH = '#787878';
    var chained = {
      fillRect: proto.fillRect,
      strokeRect: proto.strokeRect,
      stroke: proto.stroke,
      beginPath: proto.beginPath,
      moveTo: proto.moveTo,
      lineTo: proto.lineTo,
    };
    var square = null;
    var button = null;
    var funnel = false;
    var fills = [];
    var points = [];

    function onGrid(ctx) {
      return !!api && !!ctx.canvas && ctx.canvas.id === 'ws-canvas';
    }

    function darkness(style) {
      var value = normal(style);
      var rgb = rgbOf(value);
      if (!rgb) {
        var match = /^rgba?\((\d+),(\d+),(\d+)(?:,([\d.]+))?\)$/.exec(value);
        if (!match || (match[4] !== undefined && Number(match[4]) < 0.5)) return false;
        rgb = [Number(match[1]), Number(match[2]), Number(match[3])];
      }
      return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2] < 140;
    }

    function backgroundIsDark(x, y) {
      for (var i = fills.length - 1; i >= 0; i--) {
        var fill = fills[i];
        if (x >= fill.x && x <= fill.x + fill.w && y >= fill.y && y <= fill.y + fill.h) return darkness(fill.style);
      }
      return false;
    }

    function chevron(ctx, box, colour) {
      var scale = scaleOf(ctx.canvas);
      var cx = box.x + box.w / 2;
      var cy = box.y + box.w / 2;
      var half = 3.5 * scale;
      var drop = 1.9 * scale;
      var previous = {stroke: strokeStyleOf.get.call(ctx), width: ctx.lineWidth, cap: ctx.lineCap, join: ctx.lineJoin};
      chained.beginPath.call(ctx);
      chained.moveTo.call(ctx, cx - half, cy - drop);
      chained.lineTo.call(ctx, cx, cy + drop);
      chained.lineTo.call(ctx, cx + half, cy - drop);
      strokeStyleOf.set.call(ctx, colour);
      ctx.lineWidth = 1.5 * scale;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      chained.stroke.call(ctx);
      strokeStyleOf.set.call(ctx, previous.stroke);
      ctx.lineWidth = previous.width;
      ctx.lineCap = previous.cap;
      ctx.lineJoin = previous.join;
      chained.beginPath.call(ctx);
    }

    function sortArrow(ctx, box, descending, colour) {
      var scale = scaleOf(ctx.canvas);
      var cx = box.x + box.w / 2;
      var cy = box.y + box.w / 2;
      var reach = 3.5 * scale;
      var head = 2.4 * scale;
      var tip = descending ? cy + reach : cy - reach;
      var back = descending ? -head : head;
      var previous = {stroke: strokeStyleOf.get.call(ctx), width: ctx.lineWidth, cap: ctx.lineCap, join: ctx.lineJoin};
      chained.beginPath.call(ctx);
      chained.moveTo.call(ctx, cx, cy - reach);
      chained.lineTo.call(ctx, cx, cy + reach);
      chained.moveTo.call(ctx, cx - head, tip + back);
      chained.lineTo.call(ctx, cx, tip);
      chained.lineTo.call(ctx, cx + head, tip + back);
      strokeStyleOf.set.call(ctx, colour);
      ctx.lineWidth = 1.5 * scale;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      chained.stroke.call(ctx);
      strokeStyleOf.set.call(ctx, previous.stroke);
      ctx.lineWidth = previous.width;
      ctx.lineCap = previous.cap;
      ctx.lineJoin = previous.join;
      chained.beginPath.call(ctx);
    }

    function pointsDown(box) {
      var middle = box.x + box.w / 2;
      var head = points.filter(function (point) {
        return Math.abs(point[0] - middle) >= 1;
      });
      if (!head.length) return true;
      var y = head.reduce(function (sum, point) {
        return sum + point[1];
      }, 0) / head.length;
      return y > box.y + box.h / 2;
    }

    function bounds() {
      if (!points.length) return null;
      var box = {x1: Infinity, y1: Infinity, x2: -Infinity, y2: -Infinity};
      points.forEach(function (point) {
        box.x1 = Math.min(box.x1, point[0]);
        box.y1 = Math.min(box.y1, point[1]);
        box.x2 = Math.max(box.x2, point[0]);
        box.y2 = Math.max(box.y2, point[1]);
      });
      return {x: box.x1, y: box.y1, w: box.x2 - box.x1, h: box.y2 - box.y1};
    }

    function inside(box) {
      return !!button && !!box && box.x >= button.x - 1 && box.y >= button.y - 1 && box.x + box.w <= button.x + button.w + 1 && box.y + box.h <= button.y + button.w + 1;
    }

    function flush(ctx) {
      var held = square;
      square = null;
      if (!held) return;
      var previous = fillStyleOf.get.call(ctx);
      fillStyleOf.set.call(ctx, held.style);
      chained.fillRect.call(ctx, held.x, held.y, held.w, held.w);
      fillStyleOf.set.call(ctx, previous);
    }

    proto.fillRect = function (x, y, w, h) {
      if (onGrid(this)) {
        flush(this);
        if (w === h && w >= 8 && w <= 48) {
          square = {x: x, y: y, w: w, style: fillStyleOf.get.call(this)};
          return undefined;
        }
        button = null;
        fills.push({x: x, y: y, w: w, h: h, style: fillStyleOf.get.call(this)});
        if (fills.length > 400) fills.splice(0, fills.length - 300);
      }
      return chained.fillRect.apply(this, arguments);
    };

    proto.beginPath = function () {
      if (onGrid(this)) {
        flush(this);
        points = [];
      }
      return chained.beginPath.apply(this, arguments);
    };

    proto.moveTo = function (x, y) {
      if (button && onGrid(this)) points.push([x, y]);
      return chained.moveTo.apply(this, arguments);
    };

    proto.lineTo = function (x, y) {
      if (button && onGrid(this)) points.push([x, y]);
      return chained.lineTo.apply(this, arguments);
    };

    proto.strokeRect = function (x, y, w, h) {
      var frame = square;
      if (!onGrid(this) || !frame || Math.abs(frame.w - w) > 2 || Math.abs(frame.x - x) > 2 || Math.abs(frame.y - y) > 2) {
        if (onGrid(this)) flush(this);
        return chained.strokeRect.apply(this, arguments);
      }
      square = null;
      var dark = backgroundIsDark(x - 2, y + h / 2);
      button = {x: x, y: y, w: w, dark: dark};
      funnel = false;
      var previous = fillStyleOf.get.call(this);
      fillStyleOf.set.call(this, dark ? 'rgba(255, 255, 255, 0.22)' : look.header.hover);
      chained.beginPath.call(this);
      if (this.roundRect) this.roundRect(x, y, w, h, w / 3);
      else this.rect(x, y, w, h);
      this.fill();
      chained.beginPath.call(this);
      fillStyleOf.set.call(this, previous);
      return undefined;
    };

    proto.stroke = function () {
      if (onGrid(this)) flush(this);
      if (!onGrid(this) || normal(strokeStyleOf.get.call(this)) !== GLYPH) return chained.stroke.apply(this, arguments);
      var scale = scaleOf(this.canvas);
      var mark = this.lineWidth >= 1.5 * scale;
      var box = bounds();
      var ink = button && button.dark ? '#ffffff' : look.header.text;
      if (!mark && !funnel && inside(box) && box.h > 5 * scale && box.w <= 8 * scale && box.x + box.w / 2 > button.x + button.w / 2) {
        button.sorted = true;
        sortArrow(this, button, pointsDown(box), ink);
        return undefined;
      }
      if (!mark && !funnel && inside(box) && box.h <= 5 * scale && box.w >= box.h) {
        if (!button.sorted) chevron(this, button, ink);
        return undefined;
      }
      var colour = mark || funnel ? look.handleFill : ink;
      funnel = mark;
      return restroked(this, colour, arguments);
    };
  })();

  var listChip = null;
  var listChipAt = null;

  (function listChips() {
    var GLYPH = '#787878';
    var WHITE = [255, 255, 255];
    var chained = {fillRect: proto.fillRect, strokeRect: proto.strokeRect, beginPath: proto.beginPath, stroke: proto.stroke, clearRect: proto.clearRect, drawImage: proto.drawImage};
    var square = null;
    var swallow = false;
    var shown = null;
    var mode = 'pending';
    var keys = null;
    var layer = null;
    var chips = [];
    var frame = 0;
    var missed = null;
    var timing = {frames: 0, last: 0, max: 0, total: 0};

    function onOverlay(ctx) {
      return !!api && !!ctx.canvas && ctx.canvas.id === 'ws-canvas-overlay';
    }

    function onGrid(ctx) {
      return !!api && !!ctx.canvas && ctx.canvas.id === 'ws-canvas';
    }

    function flush(ctx) {
      var held = square;
      square = null;
      if (held) chained.fillRect.call(ctx, held.x, held.y, held.w, held.h);
    }

    function activeList() {
      try {
        var cell = api.getJsApi().GetActiveSheet().GetActiveCell();
        var rule = cell.GetValidation();
        var list = !!rule && rule.GetType() === 'xlValidateList';
        return {list: list, empty: !list || String(cell.GetText() || '') === ''};
      } catch (e) {
        return null;
      }
    }

    function shapeOf(near, far, zoom) {
      var x = near.asc_getX();
      var y = far.asc_getY();
      var w = far.asc_getX() + far.asc_getWidth() - x;
      var h = far.asc_getHeight();
      if (!(w > 0 && h > 0)) return null;
      var pad = Math.min(2, h / 6);
      var height = Math.max(4, Math.min(h - 2 * pad, 18 * zoom));
      var arrow = Math.max(4, Math.min(w - 2 * pad, Math.max(12, 16 * zoom)));
      var reach = Math.min(Math.max(24, arrow + 2 * pad), Math.max(w / 2, w - 16));
      return {
        zoom: zoom,
        cell: {x: x, y: y, w: w, h: h},
        chip: {x: x + pad, y: y + h - pad - height, w: w - 2 * pad, h: height},
        arrow: arrow,
        target: {x: x + w - reach, y: y, w: reach, h: h},
      };
    }

    function zoomOf() {
      return (api.asc_getZoom && api.asc_getZoom()) || 1;
    }

    function geometry() {
      var near = api.asc_getActiveCellCoord(false);
      var far = api.asc_getActiveCellCoord(true);
      return near && far ? shapeOf(near, far, zoomOf()) : null;
    }

    function deviceArea(shape, s) {
      return {x: shape.cell.x * s, y: shape.cell.y * s, w: shape.cell.w * s, h: shape.cell.h * s};
    }

    function paperUnder(cell, s) {
      try {
        var grid = document.getElementById('ws-canvas');
        var px = grid.getContext('2d').getImageData(Math.round((cell.x + cell.w) * s - 3 * s), Math.round(cell.y * s + 2 * s), 1, 1).data;
        return [px[0], px[1], px[2]];
      } catch (e) {
        return WHITE;
      }
    }

    function paperOf(range) {
      try {
        var colour = range.GetFillColor();
        if (colour && typeof colour === 'object' && typeof colour.GetRGB === 'function') {
          var rgb = colour.GetRGB();
          return [rgb.r, rgb.g, rgb.b];
        }
      } catch (e) {
        return WHITE;
      }
      return WHITE;
    }

    function paint(ctx, shape, empty, paper) {
      var s = scaleOf(ctx.canvas);
      var cell = shape.cell;
      var top = shape.chip.y * s;
      var height = shape.chip.h * s;
      var left = shape.chip.x * s;
      var right = (shape.chip.x + shape.chip.w) * s;
      var arrow = shape.arrow * s;
      var radius = Math.min(height / 2, 5 * s * Math.max(1, shape.zoom));
      var edge = right - arrow;
      var fade = 6 * s;
      var size = Math.max(0.8, Math.min(1.6, shape.zoom)) * s;
      var cx = right - arrow / 2;
      var cy = top + height / 2;
      var darkCell = 0.2126 * paper[0] + 0.7152 * paper[1] + 0.0722 * paper[2] < 140;
      var fg = darkCell ? WHITE : DEFAULTS.light.fg;
      ctx.save();
      chained.beginPath.call(ctx);
      ctx.rect(cell.x * s, cell.y * s, cell.w * s, cell.h * s);
      ctx.clip();
      chained.beginPath.call(ctx);
      if (ctx.roundRect) ctx.roundRect(left, top, right - left, height, radius);
      else ctx.rect(left, top, right - left, height);
      ctx.clip();
      if (!empty) {
        var ramp = ctx.createLinearGradient(edge - fade, 0, edge, 0);
        ramp.addColorStop(0, rgba(paper, 0));
        ramp.addColorStop(1, rgba(paper, 1));
        fillStyleOf.set.call(ctx, ramp);
        raw.fillRect.call(ctx, edge - fade, top, right - edge + fade, height);
      }
      fillStyleOf.set.call(ctx, rgba(fg, (darkCell ? 0.16 : 0.1) * (empty ? 0.6 : 1)));
      raw.fillRect.call(ctx, left, top, right - left, height);
      chained.beginPath.call(ctx);
      ctx.moveTo(cx - 3.5 * size, cy - 1.9 * size);
      ctx.lineTo(cx, cy + 1.9 * size);
      ctx.lineTo(cx + 3.5 * size, cy - 1.9 * size);
      strokeStyleOf.set.call(ctx, hex(mix(fg, paper, darkCell ? 0.78 : 0.62)));
      ctx.lineWidth = 1.5 * size;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      raw.stroke.call(ctx);
      ctx.restore();
      chained.beginPath.call(ctx);
      return deviceArea(shape, s);
    }

    function discover() {
      var source = String(api.asc_getActiveCellCoord);
      var head = /this\.([\w$]+)\.([\w$]+)\(\)/.exec(source);
      var active = /\.([\w$]+)\([\w$]+\)\}$/.exec(source);
      var book = head && api[head[1]];
      var view = book && typeof book[head[2]] === 'function' ? book[head[2]]() : null;
      if (!view || !view.model || !active || typeof view[active[1]] !== 'function') return null;
      var activeSource = String(view[active[1]]);
      var coord = /return this\.([\w$]+)\(/.exec(activeSource);
      var merged = /\([\w$]+=this\.model\.([\w$]+)\(/.exec(activeSource);
      var c2 = /=[\w$]+\.r1,[\w$]+=[\w$]+\.([\w$]+)\)/.exec(activeSource);
      if (!coord || !merged || !c2 || typeof view[coord[1]] !== 'function' || typeof view.model[merged[1]] !== 'function') return null;
      var coordSource = String(view[coord[1]]);
      var visible = /=this\.([\w$]+)\.([\w$]+),[\w$]+=this\.\1\.r1/.exec(coordSource);
      var frozen = /if\(this\.([\w$]+)\)\{var [\w$]+=this\.[\w$]+\(\),[\w$]+=this\.\1\.([\w$]+)\(\),[\w$]+=this\.\1\.([\w$]+)\(\)/.exec(coordSource);
      var range = visible && view[visible[1]];
      if (!range || !frozen || typeof range.r1 !== 'number' || typeof range[visible[2]] !== 'number' || typeof range[c2[1]] !== 'number') return null;
      return {book: head[1], view: head[2], coord: coord[1], merged: merged[1], visible: visible[1], c1: visible[2], c2: c2[1], frozen: frozen[1], frozenCol: frozen[2], frozenRow: frozen[3], rules: null, ranges: null};
    }

    function isRule(item) {
      return !!item && typeof item.asc_getType === 'function' && typeof item.asc_getShowDropDown === 'function';
    }

    function fewKeys(value, limit) {
      if (ArrayBuffer.isView(value) || value instanceof Node) return null;
      var names = [];
      for (var name in value) {
        if (!Object.prototype.hasOwnProperty.call(value, name)) continue;
        if (names.length === limit) return null;
        names.push(name);
      }
      return names;
    }

    function rulesOf(model) {
      if (keys.rules) {
        var holder = model[keys.rules[0]];
        var list = holder && holder[keys.rules[1]];
        return Array.isArray(list) ? list : null;
      }
      if (missed && missed.model === model && Date.now() - missed.at < 300) return null;
      var found = null;
      Object.keys(model).some(function (key) {
        var value = model[key];
        if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
        return (fewKeys(value, 32) || []).some(function (inner) {
          var items = value[inner];
          if (!Array.isArray(items) || !items.length || !items.every(isRule)) return false;
          found = [key, inner];
          return true;
        });
      });
      if (!found) {
        missed = {model: model, at: Date.now()};
        return null;
      }
      keys.rules = found;
      return model[found[0]][found[1]];
    }

    function isRange(item) {
      return !!item && typeof item.r1 === 'number' && typeof item.r2 === 'number' && typeof item[keys.c1] === 'number' && typeof item[keys.c2] === 'number';
    }

    function rangesOf(rule) {
      if (keys.ranges && Array.isArray(rule[keys.ranges])) return rule[keys.ranges];
      var name = Object.keys(rule).filter(function (key) {
        var items = rule[key];
        return Array.isArray(items) && items.length && items.every(isRange);
      })[0];
      if (!name) return [];
      keys.ranges = name;
      return rule[name];
    }

    function spans(view) {
      var range = view[keys.visible];
      var rows = [[range.r1, range.r2]];
      var cols = [[range[keys.c1], range[keys.c2]]];
      var pane = view[keys.frozen];
      if (pane) {
        var col = pane[keys.frozenCol]();
        var row = pane[keys.frozenRow]();
        if (row > 0) rows.unshift([0, row - 1]);
        if (col > 0) cols.unshift([0, col - 1]);
      }
      return {rows: rows, cols: cols};
    }

    function layerFor(grid) {
      if (!layer || layer.parentNode !== grid.parentNode) {
        if (layer && layer.parentNode) layer.parentNode.removeChild(layer);
        layer = document.createElement('canvas');
        layer.id = 'docs-list-chips';
        layer.setAttribute('aria-hidden', 'true');
        layer.style.position = 'absolute';
        layer.style.pointerEvents = 'none';
        grid.parentNode.insertBefore(layer, grid.nextSibling);
      }
      if (layer.width !== grid.width) layer.width = grid.width;
      if (layer.height !== grid.height) layer.height = grid.height;
      var place = {left: grid.offsetLeft + 'px', top: grid.offsetTop + 'px', width: grid.clientWidth + 'px', height: grid.clientHeight + 'px'};
      Object.keys(place).forEach(function (key) {
        if (layer.style[key] !== place[key]) layer.style[key] = place[key];
      });
      return layer;
    }

    function paintLayer() {
      var grid = document.getElementById('ws-canvas');
      if (!grid || !grid.parentNode) return;
      var ctx = layerFor(grid).getContext('2d');
      raw.clearRect.call(ctx, 0, 0, layer.width, layer.height);
      chips = [];
      var book = api[keys.book];
      var view = book && book[keys.view]();
      if (!view || !view.model) return;
      var rules = rulesOf(view.model);
      if (!rules || !rules.length) return;
      var List = Asc.c_oAscEDataValidationType.List;
      var lists = rules.filter(function (rule) {
        return rule.asc_getType() === List && !rule.asc_getShowDropDown();
      });
      if (!lists.length) return;
      var sheet = api.getJsApi().GetActiveSheet();
      var area = spans(view);
      var zoom = zoomOf();
      var s = scaleOf(grid);
      var seen = {};
      ctx.save();
      chained.beginPath.call(ctx);
      ctx.rect(corner.w * s, corner.h * s, layer.width, layer.height);
      ctx.clip();

      function chipAt(row, col) {
        var key = row + ':' + col;
        if (seen[key]) return;
        seen[key] = true;
        var right = col;
        var merged = view.model[keys.merged](row, col);
        if (merged) {
          if (merged.r1 !== row || merged[keys.c1] !== col) return;
          right = merged[keys.c2];
        }
        var near = view[keys.coord](col, row);
        var shape = shapeOf(near, right === col ? near : view[keys.coord](right, row), zoom);
        if (!shape) return;
        var range = sheet.GetRangeByNumber(row, col);
        paint(ctx, shape, String(range.GetText() || '') === '', paperOf(range));
        chips.push({row: row, col: col, cell: shape.cell, target: shape.target});
      }

      lists.forEach(function (rule) {
        rangesOf(rule).forEach(function (range) {
          area.rows.forEach(function (rows) {
            var r1 = Math.max(range.r1, rows[0]);
            var r2 = Math.min(range.r2, rows[1]);
            area.cols.forEach(function (cols) {
              var c1 = Math.max(range[keys.c1], cols[0]);
              var c2 = Math.min(range[keys.c2], cols[1]);
              for (var row = r1; row <= r2; row++) for (var col = c1; col <= c2; col++) chipAt(row, col);
            });
          });
        });
      });
      ctx.restore();
    }

    function fallBack(reason) {
      mode = 'active';
      chips = [];
      if (layer) raw.clearRect.call(layer.getContext('2d'), 0, 0, layer.width, layer.height);
      warn('chips', reason + '; the drop-down chip shows on the selected cell only');
    }

    function settle() {
      if (mode !== 'pending' || !api || !ready) return;
      try {
        keys = discover();
      } catch (e) {
        keys = null;
      }
      if (!keys) return fallBack('the cell layout was not found');
      mode = 'layer';
      status.chips = 'ok';
      status.chipFrames = timing;
      var setRule = api.asc_setDataValidation;
      api.asc_setDataValidation = function () {
        var result = setRule.apply(this, arguments);
        missed = null;
        schedule();
        return result;
      };
    }

    function redraw() {
      frame = 0;
      settle();
      if (mode !== 'layer') return;
      var started = performance.now();
      try {
        paintLayer();
      } catch (e) {
        return fallBack(String(e));
      }
      var spent = performance.now() - started;
      timing.frames++;
      timing.chips = chips.length;
      timing.last = spent;
      timing.total += spent;
      timing.max = Math.max(timing.max, spent);
    }

    function schedule() {
      if (frame || mode === 'active' || !api || !ready) return;
      frame = requestAnimationFrame(redraw);
    }

    proto.fillRect = function (x, y, w, h) {
      if (onGrid(this)) schedule();
      if (onOverlay(this) && Math.abs(w - h) <= 2 && w >= 5 && w <= 64 && normal(fillStyleOf.get.call(this)) === '#ffffff') {
        flush(this);
        square = {x: x, y: y, w: w, h: h};
        return undefined;
      }
      if (square && onOverlay(this)) flush(this);
      return chained.fillRect.apply(this, arguments);
    };

    proto.strokeRect = function (x, y, w, h) {
      var held = square;
      if (!onOverlay(this) || !held || Math.abs(held.w - w) > 2 || Math.abs(held.x - x) > 2 || Math.abs(held.y - y) > 2) {
        if (held && onOverlay(this)) flush(this);
        return chained.strokeRect.apply(this, arguments);
      }
      var kind = activeList();
      var shape = kind && geometry();
      if (!shape) {
        flush(this);
        return chained.strokeRect.apply(this, arguments);
      }
      square = null;
      settle();
      if (kind.list && mode === 'layer') {
        shown = deviceArea(shape, scaleOf(this.canvas));
        schedule();
      } else {
        var area = paint(this, shape, kind.empty, paperUnder(shape.cell, scaleOf(this.canvas)));
        shown = kind.list ? area : null;
      }
      swallow = true;
      return undefined;
    };

    proto.beginPath = function () {
      if (square && onOverlay(this)) flush(this);
      return chained.beginPath.apply(this, arguments);
    };

    proto.stroke = function () {
      if (swallow && onOverlay(this)) {
        swallow = false;
        if (normal(strokeStyleOf.get.call(this)) === GLYPH) return undefined;
      }
      return chained.stroke.apply(this, arguments);
    };

    proto.clearRect = function (x, y, w, h) {
      if (onOverlay(this) || onGrid(this)) schedule();
      if (shown && onOverlay(this) && x < shown.x + shown.w && x + w > shown.x && y < shown.y + shown.h && y + h > shown.y) shown = null;
      return chained.clearRect.apply(this, arguments);
    };

    proto.drawImage = function () {
      if (onGrid(this)) schedule();
      return chained.drawImage.apply(this, arguments);
    };

    listChip = function () {
      return shown ? geometry() : null;
    };

    listChipAt = function (x, y) {
      if (mode !== 'layer') return null;
      for (var i = 0; i < chips.length; i++) {
        var chip = chips[i];
        var t = chip.target;
        if (x < t.x || x > t.x + t.w || y < t.y || y > t.y + t.h) continue;
        var near = api.asc_getActiveCellCoord(false);
        var active = !!near && Math.abs(near.asc_getX() - chip.cell.x) < 0.5 && Math.abs(near.asc_getY() - chip.cell.y) < 0.5;
        return {row: chip.row, col: chip.col, active: active};
      }
      return null;
    };
  })();

  window.DocsLook = {
    attach: function (engine) {
      api = engine;
      setSkin = api.asc_setSkin;
      api.asc_setSkin = applySkin;
      var setDialogMode = api.asc_setSelectionDialogMode;
      api.asc_setSelectionDialogMode = function (type) {
        paint(rangePickingColour(), type ? look.selectionRgb : PICKING);
        return setDialogMode.apply(this, arguments);
      };
      applySkin();
      api.asc_registerCallback('asc_onDocumentContentReady', function () {
        ready = true;
        patchColours();
        redraw();
      });
    },
    apply: function (input) {
      tokens = toTokens(input);
      look = decorate(derive(tokens));
      writeCss();
      applySkin();
      return look.skinName;
    },
    status: function () {
      return Object.assign({}, status, {dark: look.dark});
    },
    headerHeight: function () {
      return corner.h;
    },
    rowHeaderWidth: function () {
      return corner.w;
    },
    listChip: function () {
      return listChip ? listChip() : null;
    },
    listChipAt: function (x, y) {
      return listChipAt ? listChipAt(x, y) : null;
    },
    chevronColours: function (solid) {
      return solid ? look.chevron.solid : look.chevron.pale;
    },
    onOverlay: function (listener) {
      overlayListeners.push(listener);
    },
  };
})();
