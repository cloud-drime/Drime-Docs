/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: look of the engine
 * applied from outside its files.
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

  var TEXT_SELECTION = [86, 225, 108];
  var FIELD_INK = [0, 38, 29];
  var CELL_FILL_ALPHA = 0.1;
  var TABLE_CELL_SELECTION = 0;
  var TABLE_SELECTION_DRAW = /switch\(this\.Selection\.[\w$]+\)\{case [\w$]+:for\(var (\w)=0;\1<this\.Selection\.[\w$]+\.length/;
  var VMERGE_CONTINUE = 2;
  var CELL_PR_FIELDS = 12;
  var CELL_PR_BORDERS = 3;
  var CELL_PR_VMERGE = 6;
  var PAGE_RADIUS = 4;
  var SHEET_REACH = 5;
  var SHEET_LINE = 0.08;
  var SCROLL_SIZE = 7;
  var RULER_FONT = /^(\d+)pt Arial$/;
  var RULER_TEXT_PX = 10;
  var UI_FAMILY = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

  var CONTROL_FONT = /^(\d+(?:\.5)?)px Helvetica, Arial, sans-serif$/;
  var CONTROL_TEXT_WEIGHT = 500;
  var CONTROL_CHIP_RADIUS = 6;
  var CONTROL_BOX_RADIUS = 4;
  var CONTROL_COLOURS = {
    light: {line: 'rgba(0,38,29,0.18)', wash: 'rgba(0,38,29,0.04)', chip: 'rgb(244,246,248)', chipHover: 'rgb(232,235,237)', chipActive: 'rgb(222,226,228)', ink: 'rgba(0,38,29,0.87)', muted: 'rgba(0,38,29,0.6)', paper: '#ffffff'},
    dark: {line: 'rgba(255,255,255,0.24)', wash: 'rgba(255,255,255,0.06)', chip: 'rgb(52,54,57)', chipHover: 'rgb(64,67,70)', chipActive: 'rgb(76,79,82)', ink: 'rgba(255,255,255,0.92)', muted: 'rgba(255,255,255,0.7)', paper: '#26282b'},
  };
  var CONTROL_FILLS = {
    '#f1f1f1': 'chip',
    '#d8dadc': 'chipHover',
    '#7c838a': 'chipActive',
    '#cfcfcf': 'chipHover',
    '#e1e1e1': 'chipHover',
    '#cccccc': 'chipActive',
    '#444444': 'muted',
    '#adadad': 'muted',
    '#ffffff': 'paper',
    'rgba(205,205,205,0.5)': 'wash',
  };
  var CONTROL_STROKES = {'#adadad': 'line', 'rgba(0,0,0,0.3)': 'line', '#444444': 'muted'};
  var CONTROL_OWN_WASH = /^rgba\(\d+,\d+,\d+,0\.25\)$/;
  var CHIP_ROLES = {chip: 1, chipHover: 1, chipActive: 1};
  var HANDLE_RADIUS = 4.5;
  var MOVER_RADIUS = 4;
  var MOVER_BOX = 13;
  var FIELD_SHADE_CALL = /this\.([\w$]+)\(\s*206\s*,\s*212\s*,\s*223\s*,\s*204\s*\)/;
  var FIELD_SHADE = {light: [0, 38, 29, 20], dark: [255, 255, 255, 30]};
  var COMMENT_COLOUR_CALL = /\?\s*0\s*:\s*-1\s*,\s*(?:!1|false)\s*\)/;
  var COMMENT_MARK_CALL = /\?\s*!this\.[\w$]+\s*:\s*this\.[\w$]+\s*\)/;
  var COMMENT_TINT = 0.22;
  var COMMENT_ACTIVE_TINT = 0.48;
  var COMMENT_LIGHT_PAGE = [255, 255, 255];
  var COMMENT_DARK_PAGE = [38, 40, 43];
  var TRACK_IN = 1;
  var TRACK_HIDDEN = 2;

  var TOUCH = query.get('mobile') === '1';
  var TOUCH_MARK = '#146fe1';
  var TOUCH_RAIL_LINE = '#616161';
  var TOUCH_RAIL_WIDTH = 2;
  var TOUCH_DIAMOND = /^function\((\w),(\w),(\w)\)\{this\.([\w$]+)\(\1-\3,\2-\3\);this\.([\w$]+)\(\1\+\3,\2\+\3\);this\.([\w$]+)\.moveTo\(\1-\3,\2\);this\.\6\.lineTo\(\1,\2-\3\)/;
  var TOUCH_ROUNDED = /^function\((\w),(\w),(\w),(\w),(\w)\)\{if\(\3<2\*\5\|\|\4<2\*\5\)returnthis\.[\w$]+\(\1,\2,\3,\4\)/;
  var TOUCH_ROUNDED_ON = /^function\((\w),(\w),(\w),(\w),(\w),(\w)\)\{if\(\4<2\*\6\|\|\5<2\*\6\)return\1\.rect\(\2,\3,\4,\5\)/;

  var EDIT_TEXT = /^(?:(First|Even|Odd) Page )?(Header|Footer)(?: -Section (\d+)-)?$/i;
  var EDIT_CHIP = {height: 20, padding: 8, radius: 6, inset: 12, gap: 6, space: 6, clearance: 3, size: 11, weight: 500};
  var EDIT_COLOURS = {
    light: {chip: [244, 246, 248], ink: 'rgba(0,38,29,0.6)', line: 'rgba(0,38,29,0.12)', locked: 'rgba(237,55,87,0.7)'},
    dark: {chip: null, ink: 'rgba(255,255,255,0.7)', line: 'rgba(255,255,255,0.16)', locked: 'rgba(237,55,87,0.8)'},
  };
  var EDIT_LABELS = {
    en: ['Header', 'Footer', 'First page', 'Even page', 'Odd page', 'Section {n}', 'Same as previous'],
    de: ['Kopfzeile', 'Fußzeile', 'Erste Seite', 'Gerade Seite', 'Ungerade Seite', 'Abschnitt {n}', 'Wie vorherige'],
    es: ['Encabezado', 'Pie de página', 'Primera página', 'Página par', 'Página impar', 'Sección {n}', 'Igual que el anterior'],
    fr: ['En-tête', 'Pied de page', 'Première page', 'Page paire', 'Page impaire', 'Section {n}', 'Identique au précédent'],
    it: ['Intestazione', 'Piè di pagina', 'Prima pagina', 'Pagina pari', 'Pagina dispari', 'Sezione {n}', 'Uguale al precedente'],
    ja: ['ヘッダー', 'フッター', '最初のページ', '偶数ページ', '奇数ページ', 'セクション {n}', '前と同じ'],
    ko: ['머리글', '바닥글', '첫 페이지', '짝수 페이지', '홀수 페이지', '섹션 {n}', '이전과 동일'],
    nl: ['Koptekst', 'Voettekst', 'Eerste pagina', 'Even pagina', 'Oneven pagina', 'Sectie {n}', 'Zelfde als vorige'],
    pl: ['Nagłówek', 'Stopka', 'Pierwsza strona', 'Strona parzysta', 'Strona nieparzysta', 'Sekcja {n}', 'Taki sam jak poprzedni'],
    'pt-br': ['Cabeçalho', 'Rodapé', 'Primeira página', 'Página par', 'Página ímpar', 'Seção {n}', 'Igual ao anterior'],
    'zh-cn': ['页眉', '页脚', '第一页', '偶数页', '奇数页', '分区 {n}', '与上一节相同'],
    'zh-tw': ['頁首', '頁尾', '第一頁', '偶數頁', '奇數頁', '區段 {n}', '與上一節相同'],
  };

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
      return hex(mix(t.fg, t.canvas, alpha));
    };
    var thumb = t.dark ? mix([255, 255, 255], t.canvas, 0.26)[0] : 193;
    var thumbHover = t.dark ? mix([255, 255, 255], t.canvas, 0.36)[0] : 168;
    var thumbPressed = t.dark ? mix([255, 255, 255], t.canvas, 0.46)[0] : 146;
    var pageBorder = t.dark ? hex(t.canvas) : ink(SHEET_LINE);
    return {
      dark: t.dark,
      canvas: hex(t.canvas),
      pageBorder: pageBorder,
      primary: hex(t.primary),
      primaryFill: rgba(t.primary, 1),
      textSelection: rgba(TEXT_SELECTION, 1),
      textSelectionAlpha: t.dark ? 0.4 : 0.24,
      fieldInk: rgba(FIELD_INK, 1),
      hover: rgba(t.fg, t.hover),
      sheet: {border: t.dark ? null : pageBorder},
      ruler: {numbers: ink(t.muted), weight: 400},
      skin: {
        name: t.dark ? 'theme-dark' : 'theme-light',
        type: t.dark ? 'dark' : 'light',
        'canvas-background': hex(t.canvas),
        'canvas-page-border': pageBorder,
        'canvas-ruler-background': hex(t.canvas),
        'canvas-ruler-margins-background': hex(t.canvas),
        'canvas-ruler-border': hex(t.canvas),
        'canvas-ruler-mark': ink(t.dark ? 0.32 : 0.3),
        'canvas-ruler-handle-border': hex(mix(t.fg, t.primary, t.dark ? 0 : 0.22)),
        'canvas-ruler-handle-border-disabled': hex(mix(t.primary, t.canvas, 0.4)),
        'background-normal': hex(t.primary),
        'canvas-high-contrast': ink(0.8),
        'canvas-high-contrast-disabled': ink(0.35),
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
  var locale = 'en';
  var editLabelsSeen = {};
  var editPlacement = {};
  var prefetching = false;
  var renderingPage = -1;
  var editLines = {};
  var editLineStamp = 0;
  var contentDark = false;
  var controls = {drawing: false, track: null, hidden: false, header: null, tocHidden: 0, restyled: 0};
  var status = {skin: 'pending', scroll: 'pending', glide: 'pending', overlay: 'pending', viewer: 'pending', ruler: 'pending', headerFooter: 'pending', controls: 'pending', cells: 'pending', endMarks: 'pending', pageCache: 'pending', pagesPrefetched: 0, touchTables: 'pending'};

  function warn(area, message) {
    status[area] = 'skipped: ' + message;
    if (window.console) console.warn('[docs-look] ' + area + ': ' + message);
  }

  function dpr() {
    return window.devicePixelRatio || 1;
  }

  var style = document.createElement('style');
  style.id = 'docs-look';
  document.head.appendChild(style);

  function writeCss() {
    var size = SCROLL_SIZE + 'px';
    var inset = Math.floor((14 - SCROLL_SIZE) / 2) + 'px';
    style.textContent = [
      'html,body{background:' + look.canvas + ';}',
      '#id_vertical_scroll{width:' + size + '!important;left:' + inset + '!important;}',
      '#id_horizontal_scroll{height:' + size + '!important;top:' + inset + '!important;}',
      '#id_vertical_scroll>canvas,#id_horizontal_scroll>canvas{opacity:0;transition:opacity 180ms ease-out;}',
      'html.docs-scrolling #id_vertical_scroll>canvas,html.docs-scrolling #id_horizontal_scroll>canvas,' +
        '#id_panel_right:hover #id_vertical_scroll>canvas,#id_horscrollpanel:hover #id_horizontal_scroll>canvas,' +
        'html.docs-scroll-drag #id_vertical_scroll>canvas,html.docs-scroll-drag #id_horizontal_scroll>canvas{opacity:1;transition-duration:90ms;}',
      '#id_buttonTabs{border-radius:6px;cursor:pointer;transition:background-color 120ms ease-out;}',
      '#id_buttonTabs:hover{background-color:' + look.hover + ';}',
      '@media (prefers-reduced-motion: reduce){#id_vertical_scroll>canvas,#id_horizontal_scroll>canvas,#id_buttonTabs{transition:none;}}',
    ].join('\n');
  }
  writeCss();

  var scrollTimer = 0;
  function flashScrollbars() {
    document.documentElement.classList.add('docs-scrolling');
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(function () {
      document.documentElement.classList.remove('docs-scrolling');
    }, 900);
  }
  window.addEventListener('wheel', flashScrollbars, {capture: true, passive: true});
  window.addEventListener(
    'pointerdown',
    function (event) {
      var target = event.target;
      if (target && target.parentNode && /^id_(vertical|horizontal)_scroll$/.test(target.parentNode.id)) {
        document.documentElement.classList.add('docs-scroll-drag');
      }
    },
    true,
  );
  window.addEventListener(
    'pointerup',
    function () {
      if (document.documentElement.classList.contains('docs-scroll-drag')) {
        document.documentElement.classList.remove('docs-scroll-drag');
        flashScrollbars();
      }
    },
    true,
  );

  function hookScrollSettings() {
    var space = window.AscCommon;
    if (!space) return warn('scroll', 'no AscCommon');
    var found = [];
    Object.keys(space).forEach(function (key) {
      var fn;
      try {
        fn = space[key];
      } catch (e) {
        return;
      }
      if (typeof fn !== 'function' || fn.length !== 0) return;
      var source;
      try {
        source = Function.prototype.toString.call(fn);
      } catch (e) {
        return;
      }
      if (source.length < 3000 && source.indexOf('99999') > 0 && source.indexOf('.125') > 0 && /#f1f1f1/i.test(source)) found.push(key);
    });
    if (found.length !== 1) return warn('scroll', found.length + ' ScrollSettings candidates');
    var key = found[0];
    var Original = space[key];
    var probe;
    try {
      probe = new Original();
    } catch (e) {
      return warn('scroll', 'ScrollSettings threw: ' + e);
    }
    var fields = Object.keys(probe);
    var showArrows = fields[0];
    if (probe[showArrows] !== true) return warn('scroll', 'first field is not showArrows');
    var cornerRadius = null;
    var booleans = 0;
    for (var i = fields.length - 1; i >= 0; i--) {
      var value = probe[fields[i]];
      if (typeof value === 'boolean') {
        booleans++;
        continue;
      }
      if (value === 0) cornerRadius = fields[i];
      break;
    }
    if (!cornerRadius || booleans !== 4) return warn('scroll', 'cornerRadius not found (' + booleans + ' trailing flags)');
    var radius = (SCROLL_SIZE - 2) / 2;
    var Settings = function () {
      Original.apply(this, arguments);
      this[showArrows] = false;
      this[cornerRadius] = radius;
    };
    Settings.prototype = Original.prototype;
    space[key] = Settings;
    status.scroll = 'ok';
  }

  function sourceOf(fn) {
    try {
      return Function.prototype.toString.call(fn);
    } catch (e) {
      return '';
    }
  }

  function exportsMatching(test) {
    var space = window.AscCommon;
    return Object.keys(space).filter(function (key) {
      var fn;
      try {
        fn = space[key];
      } catch (e) {
        return false;
      }
      return typeof fn === 'function' && test(fn);
    });
  }

  function wrapExport(key, afterConstruct) {
    var space = window.AscCommon;
    var Original = space[key];
    var Wrapped = function () {
      Original.apply(this, arguments);
      afterConstruct(this, arguments);
    };
    Wrapped.prototype = Original.prototype;
    Object.assign(Wrapped, Original);
    space[key] = Wrapped;
  }

  var SCROLL_FIELDS = /([\w$]+)\.[\w$]+\s*=\s*\1\.[\w$]+\s*=\s*([\w$]+)\.([\w$]+)\s*[,;]\s*\1\.[\w$]+\s*=\s*\2\.([\w$]+)\s*[,;]\s*\2\.[\w$]+\(\s*"onscrollvertical"/;
  var PAINT_STOP_LOOP = /for\s*\(\s*(?:var\s+|let\s+)?([\w$]+)\s*=\s*0\s*;\s*\1\s*<\s*this\.([\w$]+)\.([\w$]+)\s*;[^)]*\)\s*this\.\2\.([\w$]+)\(\1\)/;
  var PREFETCH_MAX_PIXELS = 8000000;
  var scrollEngine = {vertical: null, current: null, max: null, loop: null, interval: null, restInterval: 0, interceptor: null, prefetch: null};

  function hookScrollObject() {
    var has = Object.prototype.hasOwnProperty;
    var method = null;
    var fields = null;
    var found = exportsMatching(function (fn) {
      var proto = fn.prototype;
      if (!proto || !has.call(proto, 'scrollBy') || !has.call(proto, 'scrollTo')) return false;
      return Object.getOwnPropertyNames(proto).some(function (name) {
        var own = Object.getOwnPropertyDescriptor(proto, name);
        var match = own && typeof own.value === 'function' && SCROLL_FIELDS.exec(sourceOf(own.value));
        if (match) {
          method = name;
          fields = match;
        }
        return match;
      });
    });
    if (found.length !== 1) return warn('glide', found.length + ' scroll object candidates');
    scrollEngine.current = fields[3];
    scrollEngine.max = fields[4];
    wrapExport(found[0], function (instance, args) {
      if (args[0] !== 'id_vertical_scroll') return;
      var own = instance[method];
      instance[method] = function (that, event, position, top, bottom, attack) {
        if (scrollEngine.interceptor && scrollEngine.interceptor(position, attack)) return;
        return own.apply(this, arguments);
      };
      scrollEngine.vertical = instance;
    });
    return true;
  }

  function hookPaintLoop() {
    var found = exportsMatching(function (fn) {
      if (fn.length !== 2) return false;
      var source = sourceOf(fn);
      return source.length < 2000 && source.indexOf('webkitRequestAnimationFrame') > 0 && /\|\|\s*40\b/.test(source);
    });
    if (found.length !== 1) return warn('glide', found.length + ' paint loop candidates');
    wrapExport(found[0], function (instance, args) {
      var interval = Object.keys(instance).filter(function (key) {
        return instance[key] === args[0];
      })[0];
      if (!interval) return warn('glide', 'paint loop has no interval field');
      scrollEngine.loop = instance;
      scrollEngine.interval = interval;
      scrollEngine.restInterval = instance[interval];
    });
    return true;
  }

  function pagePainter(control) {
    var names = Object.keys(control).filter(function (key) {
      if (typeof control[key] !== 'function') return false;
      var source = sourceOf(control[key]);
      return source.indexOf('"rgba(51,102,204,255)"') > 0 && PAINT_STOP_LOOP.test(source);
    });
    return names.length === 1 ? sourceOf(control[names[0]]) : null;
  }

  function pageCacheFields(source) {
    var stopLoop = PAINT_STOP_LOOP.exec(source);
    var doc = stopLoop[2].replace(/\$/g, '\\$');
    var endLoop = new RegExp('=\\s*this\\.' + doc + '\\.([\\w$]+)\\s*\\+\\s*1\\s*;\\s*[\\w$]+\\s*<\\s*this\\.' + doc + '\\.([\\w$]+)').exec(source);
    var render = new RegExp('null\\s*==\\s*[\\w$]+\\.([\\w$]+)\\s*\\)?\\s*(?:&&|\\{)?\\s*this\\.' + doc + '\\.([\\w$]+)\\(').exec(source);
    var page = new RegExp('=\\s*this\\.' + doc + '\\.([\\w$]+)\\[[\\w$]+\\]\\.([\\w$]+)').exec(source);
    if (!endLoop || !render || !page) return null;
    return {doc: stopLoop[2], first: stopLoop[3], stop: stopLoop[4], end: endLoop[1], count: endLoop[2], cached: render[1], start: render[2], pages: page[1], drawing: page[2]};
  }

  function hookPageCache() {
    if (!scrollEngine.loop) return warn('pageCache', 'no paint loop');
    var control = Object.keys(api)
      .map(function (key) {
        return api[key];
      })
      .filter(function (value) {
        return (
          value &&
          typeof value === 'object' &&
          Object.keys(value).some(function (key) {
            return value[key] === scrollEngine.loop;
          })
        );
      })[0];
    if (!control) return warn('pageCache', 'no page controller');
    var source = pagePainter(control);
    if (!source) return warn('pageCache', 'no page painter');
    var fields = pageCacheFields(source);
    if (!fields) return warn('pageCache', 'page painter does not match');
    var doc = control[fields.doc];
    var stop = doc[fields.stop];
    var start = doc[fields.start];
    var kept = {};

    doc[fields.start] = function (index) {
      var previous = renderingPage;
      renderingPage = index;
      try {
        return start.apply(this, arguments);
      } finally {
        renderingPage = previous;
      }
    };

    function drop(index) {
      delete kept[index];
      stop.call(doc, index);
    }

    doc[fields.stop] = function (index) {
      if (index >= doc[fields.first] && index <= doc[fields.end]) {
        Object.keys(kept).map(Number).forEach(drop);
        return stop.call(this, index);
      }
      if (kept[index]) return;
      return stop.call(this, index);
    };

    api.asc_registerCallback('asc_onDocumentChanged', function () {
      var first = doc[fields.first];
      var last = doc[fields.end];
      Object.keys(kept)
        .map(Number)
        .forEach(function (index) {
          if (index < first || index > last) drop(index);
          else delete kept[index];
        });
    });

    scrollEngine.prefetch = function () {
      var first = doc[fields.first];
      var last = doc[fields.end];
      if (first < 0 || last < 0) return false;
      var wanted = [last + 1, first - 1].filter(function (index) {
        return index >= 0 && index < doc[fields.count];
      });
      Object.keys(kept)
        .map(Number)
        .forEach(function (index) {
          if (wanted.indexOf(index) < 0 && (index < first || index > last)) drop(index);
        });
      var missing = wanted.filter(function (index) {
        var page = doc[fields.pages][index];
        if (!page) return false;
        var drawing = page[fields.drawing];
        var area = (drawing.right - drawing.left) * (drawing.bottom - drawing.top) * dpr() * dpr();
        if (area > PREFETCH_MAX_PIXELS) return false;
        kept[index] = true;
        return !drawing[fields.cached];
      });
      if (!missing.length) return false;
      prefetching = true;
      try {
        doc[fields.start](missing[0]);
      } finally {
        prefetching = false;
      }
      status.pagesPrefetched++;
      return missing.length > 1;
    };
    status.pageCache = 'ok';
  }

  function hookScrollEngine() {
    if (!window.AscCommon) return warn('glide', 'no AscCommon');
    if (hookScrollObject() && hookPaintLoop()) status.glide = 'ok';
  }

  function controlPalette() {
    return contentDark ? CONTROL_COLOURS.dark : CONTROL_COLOURS.light;
  }

  function isContentsTable(track) {
    return track.type === Asc.c_oAscContentControlSpecificType.TOC;
  }

  function adoptTrackClass(track) {
    var proto = Object.getPrototypeOf(track);
    var name = Object.getOwnPropertyNames(proto).filter(function (key) {
      var own = Object.getOwnPropertyDescriptor(proto, key);
      return own && typeof own.value === 'function' && sourceOf(own.value).indexOf('"rgba(205, 205, 205, 0.5)"') > 0;
    })[0];
    if (!name) return warn('controls', 'no track colour method');
    var setColour = proto[name];
    proto[name] = function () {
      if (controls.drawing && this !== controls.track) {
        controls.track = this;
        controls.header = null;
        controls.hidden = isContentsTable(this);
        if (controls.hidden) controls.tocHidden++;
        else controls.restyled++;
      }
      return setColour.apply(this, arguments);
    };
    status.controls = 'ok';
  }

  function hookContentControls() {
    if (!window.AscCommon) return warn('controls', 'no AscCommon');
    var found = exportsMatching(function (fn) {
      if (fn.length !== 1) return false;
      var source = sourceOf(fn);
      return source.indexOf('"toc"') > 0 && source.indexOf('"img"') > 0 && source.indexOf('px Helvetica, Arial, sans-serif') > 0;
    });
    if (found.length !== 1) return warn('controls', found.length + ' content control classes');
    var adopted = false;
    wrapExport(found[0], function (instance) {
      var names = Object.keys(instance).filter(function (key) {
        if (typeof instance[key] !== 'function') return false;
        var source = sourceOf(instance[key]);
        return source.indexOf('px Helvetica, Arial, sans-serif') > 0 && source.indexOf('.drawImage(') > 0;
      });
      if (names.length !== 1) return warn('controls', names.length + ' content control drawers');
      var draw = instance[names[0]];
      var list = /this\.([\w$]+)\.length/.exec(sourceOf(draw));
      if (!list) return warn('controls', 'no track list');
      instance[names[0]] = function () {
        var tracks = this[list[1]];
        if (!adopted && tracks.length) {
          adopted = true;
          adoptTrackClass(tracks[0]);
        }
        tracks.forEach(function (track) {
          if (track.state === TRACK_IN && isContentsTable(track)) track.state = TRACK_HIDDEN;
        });
        controls.drawing = true;
        controls.track = null;
        controls.hidden = false;
        controls.header = null;
        try {
          return draw.apply(this, arguments);
        } finally {
          controls.drawing = false;
        }
      };
      status.controls = 'waiting for a control';
    });
  }

  function editLabels() {
    var code = String(locale).toLowerCase().replace('_', '-');
    var base = code.split('-')[0];
    if (base === 'zh') code = /-(tw|hk|mo|hant)/.test(code) ? 'zh-tw' : 'zh-cn';
    else if (base === 'pt') code = 'pt-br';
    return EDIT_LABELS[code] || EDIT_LABELS[base] || EDIT_LABELS.en;
  }

  function editLabel(text) {
    var words = editLabels();
    var match = EDIT_TEXT.exec(text || '');
    if (!match) return text || '';
    var parts = [words[match[2].toLowerCase() === 'header' ? 0 : 1]];
    if (match[1]) parts.push(words[{first: 2, even: 3, odd: 4}[match[1].toLowerCase()]]);
    if (match[3]) parts.push(words[5].replace('{n}', match[3]));
    return parts.join(' · ');
  }

  function readBand(ctx, top, height) {
    var width = ctx.canvas.width;
    try {
      return {data: ctx.getImageData(0, top, width, height).data, width: width, height: height};
    } catch (e) {
      return null;
    }
  }

  function inkBetween(band, page, from, to) {
    for (var y = 0; y < band.height; y++) {
      for (var x = Math.max(0, from); x < Math.min(band.width, to); x++) {
        var i = (y * band.width + x) * 4;
        if (Math.abs(band.data[i] - page[0]) + Math.abs(band.data[i + 1] - page[1]) + Math.abs(band.data[i + 2] - page[2]) > 48) return true;
      }
    }
    return false;
  }

  function drawEditMarks(ctx, kind, seen, repeated, withChips) {
    var ratio = dpr();
    var pageWidth = ctx.canvas.width;
    var height = EDIT_CHIP.height * ratio;
    var gap = EDIT_CHIP.gap * ratio;
    var padding = EDIT_CHIP.padding * ratio;
    var space = EDIT_CHIP.space * ratio;
    var clearance = Math.round(EDIT_CHIP.clearance * ratio);
    var inset = EDIT_CHIP.inset * ratio;
    var top = Math.round(kind === 'header' ? seen.y - gap - height : seen.y + gap);
    var room = withChips && top - clearance >= 0 && top + height + clearance <= ctx.canvas.height;
    var band = room ? readBand(ctx, top - clearance, Math.ceil(height) + 2 * clearance) : null;
    var page = band ? [band.data[4], band.data[5], band.data[6]] : [255, 255, 255];
    var colours = page[0] + page[1] + page[2] < 384 ? EDIT_COLOURS.dark : EDIT_COLOURS.light;
    var chip = colours.chip || mix([255, 255, 255], page, 0.12);

    var label = editLabel(seen.text);
    if (!prefetching) editLabelsSeen[kind] = label;
    var texts = repeated ? [label, editLabels()[6]] : [label];

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.setLineDash([]);
    ctx.font = EDIT_CHIP.weight + ' ' + EDIT_CHIP.size * ratio + 'px ' + UI_FAMILY;
    var widths = texts.map(function (text) {
      return Math.ceil(ctx.measureText(text).width + 2 * padding);
    });
    var total = widths.reduce(function (sum, value) {
      return sum + value;
    }, space * (widths.length - 1));
    var fitsLeft = !band || !inkBetween(band, page, Math.floor(inset - clearance), Math.ceil(inset + total + clearance));
    var left = fitsLeft ? inset : pageWidth - inset - total;
    if (!prefetching) editPlacement[kind] = room ? (fitsLeft ? 'left' : 'right') : 'none';

    ctx.lineWidth = seen.lineWidth;
    ctx.strokeStyle = seen.locked ? colours.locked : colours.line;
    ctx.beginPath();
    ctx.moveTo(0, seen.y);
    ctx.lineTo(pageWidth, seen.y);
    ctx.stroke();

    if (room) {
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      texts.forEach(function (text, index) {
        var x = Math.round(left);
        ctx.fillStyle = 'rgb(' + chip.join(',') + ')';
        ctx.beginPath();
        ctx.roundRect(x, top, widths[index], height, EDIT_CHIP.radius * ratio);
        ctx.fill();
        ctx.fillStyle = colours.ink;
        ctx.fillText(text, x + padding, top + height / 2);
        left += widths[index] + space;
      });
    }
    ctx.restore();
  }

  function shadow(target, overrides) {
    var saved = Object.keys(overrides).map(function (key) {
      var own = Object.getOwnPropertyDescriptor(target, key);
      target[key] = overrides[key];
      return [key, own];
    });
    return function () {
      saved.forEach(function (entry) {
        if (entry[1]) Object.defineProperty(target, entry[0], entry[1]);
        else delete target[entry[0]];
      });
    };
  }

  var contextKey = null;
  function contextOf(graphics) {
    if (contextKey && graphics[contextKey] instanceof CanvasRenderingContext2D) return graphics[contextKey];
    contextKey = null;
    Object.keys(graphics).some(function (key) {
      if (graphics[key] instanceof CanvasRenderingContext2D) contextKey = key;
      return contextKey;
    });
    return contextKey ? graphics[contextKey] : null;
  }

  function editMarksDrawer(kind, original, strings) {
    return function (yPos, lockType, section, repeated) {
      var ctx = contextOf(this);
      if (!ctx) return original.apply(this, arguments);
      var seen = {y: null, lineWidth: 1, locked: false, text: ''};
      var quiet = {};
      quiet[strings[0]] = function (font, size, bold, italic, text) {
        seen.text = text;
      };
      quiet[strings[1]] = function () {};
      var restoreGraphics = shadow(this, quiet);
      var restoreContext = shadow(ctx, {
        moveTo: function (x, y) {
          if (seen.y === null) seen.y = y;
        },
        lineTo: function () {},
        stroke: function () {
          seen.lineWidth = ctx.lineWidth;
          seen.locked = normal(ctx.strokeStyle) === '#ee3525';
        },
      });
      try {
        original.apply(this, arguments);
      } finally {
        restoreContext();
        restoreGraphics();
      }
      if (renderingPage >= 0) recordEditLine(kind, yPos, section, repeated, arguments[4], seen.locked);
      if (seen.y !== null) drawEditMarks(ctx, kind, seen, repeated, renderingPage < 0);
    };
  }

  function recordEditLine(kind, mm, section, repeated, info, locked) {
    var flags = info && typeof info === 'object' ? Object.keys(info).map(function (key) {
      return !!info[key];
    }) : [];
    var lines = editLines[renderingPage] || (editLines[renderingPage] = {});
    lines[kind] = {mm: mm, first: !!flags[0], even: !!flags[1], section: section >= 0 ? section + 1 : 0, repeated: !!repeated, locked: !!locked};
    editLineStamp++;
  }

  function hookHeaderFooter() {
    var space = window.AscCommon;
    if (!space) return warn('headerFooter', 'no AscCommon');
    var has = Object.prototype.hasOwnProperty;
    var found = null;
    Object.keys(space).some(function (key) {
      var proto;
      try {
        proto = typeof space[key] === 'function' && space[key].prototype;
      } catch (e) {
        return false;
      }
      if (!proto || !has.call(proto, 'drawImage') || !has.call(proto, 'transform')) return false;
      var drawers = {};
      Object.getOwnPropertyNames(proto).forEach(function (name) {
        var own = Object.getOwnPropertyDescriptor(proto, name);
        if (!own || typeof own.value !== 'function' || own.value.length !== 5) return;
        var source = Function.prototype.toString.call(own.value);
        if (source.indexOf('"Same as Previous"') < 0) return;
        var kind = source.indexOf('("Header")') > 0 ? 'header' : source.indexOf('("Footer")') > 0 ? 'footer' : null;
        var strings = (source.match(/this\.[\w$]+\("Courier New"/g) || []).map(function (call) {
          return call.slice(5, call.indexOf('('));
        });
        if (kind && strings.length === 2 && strings[0] !== strings[1]) drawers[kind] = {name: name, strings: strings};
      });
      if (drawers.header && drawers.footer) found = {proto: proto, drawers: drawers};
      return found;
    });
    if (!found) return warn('headerFooter', 'no header and footer edit drawers');
    ['header', 'footer'].forEach(function (kind) {
      var drawer = found.drawers[kind];
      found.proto[drawer.name] = editMarksDrawer(kind, found.proto[drawer.name], drawer.strings);
    });
    status.headerFooter = 'ok';
    hookFieldShade(found.proto);
  }

  function commentColour(original, current) {
    var page = contentDark ? COMMENT_DARK_PAGE : COMMENT_LIGHT_PAGE;
    var tone = mix(tokens.primary, page, current ? COMMENT_ACTIVE_TINT : COMMENT_TINT);
    var copy = Object.assign(Object.create(Object.getPrototypeOf(original)), original);
    Object.keys(copy)
      .filter(function (key) {
        return typeof copy[key] === 'number';
      })
      .slice(0, 3)
      .forEach(function (key, index) {
        copy[key] = tone[index];
      });
    return copy;
  }

  function methodMatching(space, test) {
    var found = null;
    Object.keys(space).some(function (key) {
      var proto;
      try {
        proto = typeof space[key] === 'function' && space[key].prototype;
      } catch (e) {
        return false;
      }
      if (!proto) return false;
      var name = Object.getOwnPropertyNames(proto).filter(function (candidate) {
        var own = Object.getOwnPropertyDescriptor(proto, candidate);
        return own && typeof own.value === 'function' && test(own.value, sourceOf(own.value));
      })[0];
      if (name) found = {proto: proto, name: name};
      return found;
    });
    return found;
  }

  function hookComments() {
    if (!window.AscWord || !window.AscCommon) return warn('comments', 'no AscWord');
    var colour = methodMatching(window.AscWord, function (fn, source) {
      return fn.length === 2 && COMMENT_COLOUR_CALL.test(source);
    });
    if (!colour) return warn('comments', 'no comment colour method');
    var authorColour = colour.proto[colour.name];
    colour.proto[colour.name] = function (id, current) {
      return commentColour(authorColour.apply(this, arguments), current);
    };
    var mark = methodMatching(window.AscCommon, function (fn, source) {
      return COMMENT_MARK_CALL.test(source);
    });
    if (!mark) return warn('comments', 'no comment mark method');
    mark.proto[mark.name] = function () {};
    status.comments = 'ok';
  }

  // The engine draws a tracked paragraph or cell end mark (¶, ¤) even with formatting marks hidden.
  var END_MARK_CODES = /\b164\b[\s\S]*\b182\b|\b182\b[\s\S]*\b164\b/;
  var GLYPH_DRAW = /AscFonts\.[\w$]+\(this\.[\w$]+,/;
  var VISIBLE_WIDTH = /this\.([\w$]+)\s*=\s*AscFonts\.[\w$]+\(this\.[\w$]+\)\s*\*/;

  function marksHidden() {
    return !!api && typeof api.get_ShowParaMarks === 'function' && !api.get_ShowParaMarks();
  }

  function hookEndMarks() {
    if (!window.AscWord) return warn('endMarks', 'no AscWord');
    var measure = methodMatching(window.AscWord, function (fn, source) {
      return END_MARK_CODES.test(source);
    });
    if (!measure) return warn('endMarks', 'no paragraph end class');
    var proto = measure.proto;
    var drawers = Object.getOwnPropertyNames(proto).filter(function (name) {
      var own = Object.getOwnPropertyDescriptor(proto, name);
      return name !== measure.name && own && typeof own.value === 'function' && own.value.length === 3 && GLYPH_DRAW.test(sourceOf(own.value));
    });
    if (drawers.length !== 1) return warn('endMarks', drawers.length + ' end mark drawers');
    // The revision underline follows the mark's visible width, so that width is zero while marks are hidden.
    var width = VISIBLE_WIDTH.exec(sourceOf(proto[measure.name]));
    if (!width) return warn('endMarks', 'no visible width in the measure');
    var field = width[1];
    var draw = proto[drawers[0]];
    proto[drawers[0]] = function () {
      if (marksHidden()) {
        if (this[field]) {
          this.docsHiddenWidth = this[field];
          this[field] = 0;
        }
        return;
      }
      if (this.docsHiddenWidth) {
        this[field] = this.docsHiddenWidth;
        this.docsHiddenWidth = 0;
      }
      return draw.apply(this, arguments);
    };
    status.endMarks = 'ok';
  }

  var cellSelection = {drawing: false, info: null, pr: null, vmerge: null};

  function tableFields(source) {
    function pick(pattern) {
      var match = pattern.exec(source);
      if (!match) throw new Error('table selection drawer changed: ' + pattern.source.slice(0, 32));
      return match;
    }
    var x = pick(/\?(\w)\.([\w$]+)\+(\w)\.([\w$]+):\1\.\2\+\3\.([\w$]+);var \w=\1\.\2\+\3\.([\w$]+)/);
    var row = pick(/=this\.([\w$]+)\[(\w)\.([\w$]+)\],\w=[\w$]+\(\w,\2\.([\w$]+)\)/);
    var cellPages = pick(/=(\w)\.([\w$]+)\.([\w$]+)\(\),\w=\w-\1\.\2\.([\w$]+)\(\)/);
    var rowsInfo = pick(/this\.([\w$]+)\[(\w)\]\.([\w$]+)\[\w\]\+this\.\1\[\2\]\.[\w$]+\[\w\]/);
    var bottoms = pick(/this\.([\w$]+)\[Math\.min\(\w\+\w-1,this\.[\w$]+\[\w\]\.([\w$]+)\)\]/);
    var add = pick(/this\.([\w$]+)\.([\w$]+)\(\w,\w,\w,\w-\w,\w\)\)/);
    return {
      use: pick(/this\.Selection\.([\w$]+)&&!\(0>/)[1],
      pages: pick(/>=this\.([\w$]+)\.length\)\)\{var/)[1],
      absolutePage: pick(/\w=this\.([\w$]+)\(\w\);switch/)[1],
      type: pick(/switch\(this\.Selection\.([\w$]+)\)/)[1],
      data: pick(/<this\.Selection\.([\w$]+)\.length/)[1],
      content: row[1],
      row: row[3],
      cell: row[4],
      pageX: x[2],
      cellStart: x[5],
      cellEnd: x[6],
      cellContent: cellPages[2],
      pageCount: cellPages[3],
      startPage: cellPages[4],
      firstRow: pick(/0!=\w\?this\.[\w$]+\[\w\]\.([\w$]+):/)[1],
      lastRow: bottoms[2],
      rowsInfo: rowsInfo[1],
      rowTop: rowsInfo[3],
      bottoms: bottoms[1],
      gridColumn: pick(/\(this,\w,\w,\w\.([\w$]+),[\w$]+\(\w\)\)/)[1],
      drawing: add[1],
      addSelection: add[2],
    };
  }

  function cellsInfoOf(row, fields) {
    if (!cellSelection.info) {
      cellSelection.info =
        Object.keys(row).filter(function (key) {
          var list = row[key];
          return Array.isArray(list) && list !== row[fields.content] && !!list[0] && typeof list[0][fields.cellStart] === 'number' && typeof list[0][fields.cellEnd] === 'number';
        })[0] || null;
    }
    return cellSelection.info ? row[cellSelection.info] : null;
  }

  function vmergeOf(cell) {
    if (cellSelection.pr === null) {
      cellSelection.pr =
        Object.keys(cell).filter(function (key) {
          var value = cell[key];
          if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
          var keys = Object.keys(value);
          var borders = keys.length === CELL_PR_FIELDS && value[keys[CELL_PR_BORDERS]];
          return !!borders && typeof borders === 'object' && Object.keys(borders).length === 4;
        })[0] || '';
      if (cellSelection.pr) cellSelection.vmerge = Object.keys(cell[cellSelection.pr])[CELL_PR_VMERGE];
    }
    var pr = cellSelection.pr && cell[cellSelection.pr];
    return pr ? pr[cellSelection.vmerge] : undefined;
  }

  function mergedRows(rows, first, column, fields) {
    var count = 1;
    for (var index = first + 1; index < rows.length; index++) {
      var info = cellsInfoOf(rows[index], fields) || [];
      var below = null;
      for (var cell = 0; cell < info.length; cell++) {
        if (info[cell][fields.gridColumn] === column) {
          below = rows[index][fields.content][cell];
          break;
        }
      }
      if (!below || vmergeOf(below) !== VMERGE_CONTINUE) break;
      count++;
    }
    return count;
  }

  function selectedCellRects(table, page, fields) {
    var tablePage = table[fields.pages][page];
    var rows = table[fields.content];
    var rowsInfo = table[fields.rowsInfo];
    var bottoms = table[fields.bottoms];
    var data = table.Selection[fields.data];
    var rects = [];
    for (var i = 0; i < data.length; i++) {
      var row = rows[data[i][fields.row]];
      var cell = row && row[fields.content][data[i][fields.cell]];
      var info = row && cellsInfoOf(row, fields);
      if (!cell || !info) return null;
      var content = cell[fields.cellContent];
      var relative = page - content[fields.startPage]();
      if (relative < 0 || relative >= content[fields.pageCount]()) continue;
      var metrics = info[data[i][fields.cell]];
      var first = relative !== 0 ? tablePage[fields.firstRow] : data[i][fields.row];
      var last = Math.min(first + mergedRows(rows, first, metrics[fields.gridColumn], fields) - 1, tablePage[fields.lastRow]);
      while (last > first && !(bottoms[last] && typeof bottoms[last][page] === 'number')) last--;
      var top = rowsInfo[first] && rowsInfo[first][fields.rowTop][page];
      var bottom = bottoms[last] && bottoms[last][page];
      if (typeof top !== 'number' || typeof bottom !== 'number') continue;
      rects.push([tablePage[fields.pageX] + metrics[fields.cellStart], top, metrics[fields.cellEnd] - metrics[fields.cellStart], bottom - top]);
    }
    return rects;
  }

  function hookTableSelection() {
    var space = window.AscWord;
    if (!space) return warn('cells', 'no AscWord');
    var test = function (fn, source) {
      return fn.length === 1 && TABLE_SELECTION_DRAW.test(source);
    };
    var found = (typeof space.Table === 'function' && methodMatching({Table: space.Table}, test)) || methodMatching(space, test);
    if (!found) return warn('cells', 'no table selection drawer');
    var draw = found.proto[found.name];
    var fields = tableFields(sourceOf(draw));
    found.proto[found.name] = function (page) {
      var selection = this.Selection;
      if (!selection || selection[fields.use] === false || selection[fields.type] !== TABLE_CELL_SELECTION || !(page >= 0 && page < this[fields.pages].length)) {
        return draw.apply(this, arguments);
      }
      var rects = null;
      try {
        rects = selectedCellRects(this, page, fields);
      } catch (e) {
        if (status.cells === 'ok') warn('cells', String(e));
      }
      if (!rects) return draw.apply(this, arguments);
      var drawing = this[fields.drawing];
      var absolute = this[fields.absolutePage](page);
      cellSelection.drawing = true;
      try {
        rects.forEach(function (box) {
          drawing[fields.addSelection](absolute, box[0], box[1], box[2], box[3]);
        });
      } finally {
        cellSelection.drawing = false;
      }
    };
    status.cells = 'ok';
  }

  function hookFieldShade(graphics) {
    var hooked = Object.getOwnPropertyNames(graphics).some(function (name) {
      var own = Object.getOwnPropertyDescriptor(graphics, name);
      var match = own && typeof own.value === 'function' && FIELD_SHADE_CALL.exec(sourceOf(own.value));
      if (!match) return false;
      var draw = own.value;
      var setColour = match[1];
      graphics[name] = function () {
        var self = this;
        var override = {};
        override[setColour] = function () {
          return graphics[setColour].apply(self, contentDark ? FIELD_SHADE.dark : FIELD_SHADE.light);
        };
        var restore = shadow(this, override);
        try {
          return draw.apply(this, arguments);
        } finally {
          restore();
        }
      };
      return true;
    });
    status.fieldShade = hooked ? 'ok' : 'skipped: no field shade drawer';
  }

  var touchRules = {drawing: false, box: null, dots: false};

  function compactSource(source) {
    return source.replace(/\s+/g, '');
  }

  function hookTouchTables() {
    if (!TOUCH) {
      status.touchTables = 'off';
      return;
    }
    if (!window.AscCommon) return warn('touchTables', 'no AscCommon');
    var rules = methodMatching(window.AscCommon, function (fn, source) {
      return source.indexOf('"rgba(223, 223, 223, 0.5)"') > 0 && source.indexOf('"#616161"') > 0 && source.indexOf('"#146FE1"') > 0;
    });
    var diamond = methodMatching(window.AscCommon, function (fn, source) {
      return fn.length === 3 && TOUCH_DIAMOND.test(compactSource(source));
    });
    var rounded = methodMatching(window.AscCommon, function (fn, source) {
      return fn.length === 5 && TOUCH_ROUNDED.test(compactSource(source));
    });
    var roundedOn = methodMatching(window.AscCommon, function (fn, source) {
      return fn.length === 6 && TOUCH_ROUNDED_ON.test(compactSource(source));
    });
    if (!rules) return warn('touchTables', 'no table rails painter');
    if (!diamond || !rounded || !roundedOn) return warn('touchTables', 'no overlay helpers');

    var paint = rules.proto[rules.name];
    rules.proto[rules.name] = function () {
      touchRules.drawing = true;
      touchRules.box = null;
      touchRules.dots = false;
      try {
        return paint.apply(this, arguments);
      } finally {
        touchRules.drawing = false;
        touchRules.box = null;
        touchRules.dots = false;
      }
    };

    var drawDiamond = diamond.proto[diamond.name];
    var fields = TOUCH_DIAMOND.exec(compactSource(sourceOf(drawDiamond)));
    diamond.proto[diamond.name] = function (x, y, r) {
      if (!touchRules.drawing) return drawDiamond.apply(this, arguments);
      var context = this[fields[6]];
      var radius = (HANDLE_RADIUS * dpr()) / contextScale(context);
      var reach = Math.max(r, radius);
      this[fields[4]](x - reach, y - reach);
      this[fields[5]](x + reach, y + reach);
      touchRules.dots = true;
      context.moveTo(x + radius, y);
      context.arc(x, y, radius, 0, Math.PI * 2);
    };

    var drawRounded = rounded.proto[rounded.name];
    rounded.proto[rounded.name] = function (x, y, w, h) {
      var result = drawRounded.apply(this, arguments);
      if (touchRules.drawing) touchRules.box = [x, y, w, h];
      return result;
    };
    var drawRoundedOn = roundedOn.proto[roundedOn.name];
    roundedOn.proto[roundedOn.name] = function (context, x, y, w, h) {
      var result = drawRoundedOn.apply(this, arguments);
      if (touchRules.drawing) touchRules.box = [x, y, w, h];
      return result;
    };
    status.touchTables = 'ok';
  }

  var appendToHead = document.head.appendChild;
  document.head.appendChild = function (node) {
    if (node && node.tagName === 'SCRIPT' && /\/sdk-all\.js(\?|$)/.test(node.src || '') && typeof node.onload === 'function') {
      var start = node.onload;
      node.onload = function () {
        var started = performance.now();
        try {
          hookScrollSettings();
        } catch (e) {
          warn('scroll', String(e));
        }
        try {
          hookScrollEngine();
        } catch (e) {
          warn('glide', String(e));
        }
        try {
          hookHeaderFooter();
        } catch (e) {
          warn('headerFooter', String(e));
        }
        try {
          hookContentControls();
        } catch (e) {
          warn('controls', String(e));
        }
        try {
          hookComments();
        } catch (e) {
          warn('comments', String(e));
        }
        try {
          hookEndMarks();
        } catch (e) {
          warn('endMarks', String(e));
        }
        try {
          hookTableSelection();
        } catch (e) {
          warn('cells', String(e));
        }
        try {
          hookTouchTables();
        } catch (e) {
          warn('touchTables', String(e));
        }
        status.hookMs = Math.round(performance.now() - started);
        return start.apply(this, arguments);
      };
    }
    return appendToHead.apply(this, arguments);
  };

  var proto = CanvasRenderingContext2D.prototype;
  var fillStyleOf = Object.getOwnPropertyDescriptor(proto, 'fillStyle');
  var strokeStyleOf = Object.getOwnPropertyDescriptor(proto, 'strokeStyle');
  var fontOf = Object.getOwnPropertyDescriptor(proto, 'font');
  var raw = {
    fill: proto.fill,
    stroke: proto.stroke,
    rect: proto.rect,
    fillRect: proto.fillRect,
    fillText: proto.fillText,
    strokeRect: proto.strokeRect,
    clearRect: proto.clearRect,
    beginPath: proto.beginPath,
    drawImage: proto.drawImage,
    moveTo: proto.moveTo,
    lineTo: proto.lineTo,
    save: proto.save,
    restore: proto.restore,
  };

  function normal(value) {
    return typeof value === 'string' ? value.replace(/\s+/g, '').toLowerCase() : '';
  }

  function engineColour(value) {
    var v = normal(value);
    if (v === 'rgba(51,102,204,255)' || v === '#3366cc' || v === 'rgb(51,102,204)') return 'selection';
    if (v === '#939393' || v === '#777777' || v === '#84e036') return 'track';
    if (v === '#9adbfe') return 'outline';
    if (v === '#fdf54a' || v === '#f888ff') return 'adjust';
    if (v === '#4d7399') return 'adjustLine';
    if (v === 'rgb(140,140,140)') return 'resize';
    if (v === '#375082') return 'field';
    return null;
  }

  function edgeAnchors(values, line) {
    var anchors = [];
    values
      .slice()
      .sort(function (a, b) {
        return a - b;
      })
      .forEach(function (value) {
        if (!anchors.length || value - anchors[anchors.length - 1] > line) anchors.push(value);
      });
    return anchors;
  }

  function anchorIndex(anchors, value) {
    for (var i = anchors.length - 1; i > 0; i--) if (value >= anchors[i]) return i;
    return 0;
  }

  function cellRegion(cells, line) {
    var edges = cells.map(function (box) {
      return [Math.round(box[0]), Math.round(box[1]), Math.round(box[0] + box[2]) - 1, Math.round(box[1] + box[3]) - 1];
    });
    var xs = [];
    var ys = [];
    edges.forEach(function (edge) {
      xs.push(edge[0], edge[2]);
      ys.push(edge[1], edge[3]);
    });
    xs = edgeAnchors(xs, line);
    ys = edgeAnchors(ys, line);
    var covered = {};
    edges.forEach(function (edge) {
      for (var i = anchorIndex(xs, edge[0]); i < anchorIndex(xs, edge[2]); i++) {
        for (var j = anchorIndex(ys, edge[1]); j < anchorIndex(ys, edge[3]); j++) covered[i + ',' + j] = true;
      }
    });
    var fill = new Path2D();
    var outline = new Path2D();
    Object.keys(covered).forEach(function (key) {
      var i = +key.split(',')[0];
      var j = +key.split(',')[1];
      var left = xs[i];
      var top = ys[j];
      var width = xs[i + 1] - left;
      var height = ys[j + 1] - top;
      fill.rect(left, top, width, height);
      if (!covered[i + ',' + (j - 1)]) outline.rect(left, top, width + line, line);
      if (!covered[i + ',' + (j + 1)]) outline.rect(left, top + height, width + line, line);
      if (!covered[i - 1 + ',' + j]) outline.rect(left, top, line, height + line);
      if (!covered[i + 1 + ',' + j]) outline.rect(left + width, top, line, height + line);
    });
    return {fill: fill, outline: outline};
  }

  var WASH = {light: {fill: 'rgb(213,247,218)', blend: 'multiply'}, dark: {fill: 'rgb(30,79,38)', blend: 'screen'}};
  var WASH_SAMPLE = {width: 64, height: 32, grid: 16, fresh: 300};
  var washes = new WeakMap();
  var washBoxes = new WeakMap();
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
    if (wash.width !== overlay.width || wash.height !== overlay.height) washBoxes.delete(wash);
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
    washBoxes.set(wash, (washBoxes.get(wash) || []).concat([box]));
    return true;
  }

  function forgetWash(wash, x, y, w, h, m) {
    var boxes = washBoxes.get(wash);
    if (!boxes) return;
    var xs = [m.a * x + m.c * y + m.e, m.a * (x + w) + m.c * (y + h) + m.e];
    var ys = [m.b * x + m.d * y + m.f, m.b * (x + w) + m.d * (y + h) + m.f];
    var left = Math.min(xs[0], xs[1]);
    var right = Math.max(xs[0], xs[1]);
    var top = Math.min(ys[0], ys[1]);
    var bottom = Math.max(ys[0], ys[1]);
    washBoxes.set(wash, boxes.filter(function (box) {
      return box.right <= left || box.left >= right || box.bottom <= top || box.top >= bottom;
    }));
  }

  function selectionWash() {
    var union = null;
    Array.prototype.forEach.call(document.querySelectorAll('canvas[data-selection-wash]'), function (wash) {
      var boxes = washBoxes.get(wash);
      if (!boxes || !boxes.length || !wash.width) return;
      var frame = wash.getBoundingClientRect();
      var sx = frame.width / wash.width;
      var sy = frame.height / wash.height;
      boxes.forEach(function (box) {
        var rect = {left: frame.left + box.left * sx, top: frame.top + box.top * sy, right: frame.left + box.right * sx, bottom: frame.top + box.bottom * sy};
        union = union ? {left: Math.min(union.left, rect.left), top: Math.min(union.top, rect.top), right: Math.max(union.right, rect.right), bottom: Math.max(union.bottom, rect.bottom)} : rect;
      });
    });
    return union;
  }

  function clearWash(ctx, x, y, w, h) {
    var wash = washes.get(ctx.canvas);
    if (!wash || !wash.width) return;
    if (wash.width !== ctx.canvas.width || wash.height !== ctx.canvas.height) {
      wash.width = ctx.canvas.width;
      wash.height = ctx.canvas.height;
      washBoxes.delete(wash);
      return;
    }
    var paint = getContext.call(wash, '2d');
    var m = ctx.getTransform();
    forgetWash(wash, x, y, w, h, m);
    paint.save();
    paint.setTransform(m.a, m.b, m.c, m.d, m.e, m.f);
    paint.clearRect(x, y, w, h);
    paint.restore();
  }

  function drawCellSelection(ctx, cells, texts, alpha, shapes) {
    var region = cellRegion(cells, Math.max(1, Math.round(dpr())));
    var fillWas = fillStyleOf.get.call(ctx);
    if (texts.length && !paintWash(ctx, shapes)) {
      var text = new Path2D();
      texts.forEach(function (box) {
        text.rect(box[0], box[1], box[2], box[3]);
      });
      ctx.globalAlpha = alpha * (look.textSelectionAlpha / 0.2);
      raw.fill.call(ctx, text);
    }
    fillStyleOf.set.call(ctx, look.primaryFill);
    ctx.globalAlpha = alpha * (CELL_FILL_ALPHA / 0.2);
    raw.fill.call(ctx, region.fill);
    fillStyleOf.set.call(ctx, look.primary);
    ctx.globalAlpha = 1;
    raw.fill.call(ctx, region.outline);
    fillStyleOf.set.call(ctx, fillWas);
    ctx.globalAlpha = alpha;
  }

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

  var movers = new WeakMap();

  function isTableMover(source) {
    if (!(source instanceof HTMLCanvasElement) || source.width !== source.height || source.width > 64) return false;
    var known = movers.get(source);
    if (known !== undefined) return known;
    var corner = getContext.call(source, '2d').getImageData(0, 0, 1, 1).data;
    var result = Math.abs(corner[0] - 140) < 12 && Math.abs(corner[1] - 140) < 12 && Math.abs(corner[2] - 140) < 12 && corner[3] > 200;
    movers.set(source, result);
    return result;
  }

  function drawTableMover(ctx, x, y, w, h) {
    var palette = controlPalette();
    var unit = w / MOVER_BOX;
    raw.save.call(ctx);
    raw.beginPath.call(ctx);
    ctx.roundRect(x + unit / 2, y + unit / 2, w - unit, h - unit, MOVER_RADIUS * unit);
    fillStyleOf.set.call(ctx, palette.paper);
    raw.fill.call(ctx);
    strokeStyleOf.set.call(ctx, palette.line);
    ctx.lineWidth = unit;
    raw.stroke.call(ctx);
    raw.beginPath.call(ctx);
    [-1.75, 1.75].forEach(function (dx) {
      [-3, 0, 3].forEach(function (dy) {
        var cx = x + w / 2 + dx * unit;
        var cy = y + h / 2 + dy * unit;
        ctx.moveTo(cx + 0.85 * unit, cy);
        ctx.arc(cx, cy, 0.85 * unit, 0, Math.PI * 2);
      });
    });
    fillStyleOf.set.call(ctx, palette.muted);
    raw.fill.call(ctx);
    raw.beginPath.call(ctx);
    raw.restore.call(ctx);
  }

  function contextScale(ctx) {
    var matrix = ctx.getTransform();
    return Math.hypot(matrix.a, matrix.b) || 1;
  }

  function sameBox(a, b) {
    return a[0] === b[0] && a[1] === b[1] && a[2] === b[2] && a[3] === b[3];
  }

  function patchOverlay(ctx) {
    var state = {fill: null, stroke: null, rawFill: '', rawStroke: '', rects: [], boxes: [], points: [], wash: [], chipped: false, resize: false};
    var stack = [];

    function roundBox(context, box, radius) {
      raw.beginPath.call(context);
      context.roundRect(box[0], box[1], box[2], box[3], (radius * dpr()) / contextScale(context));
    }

    function controlFill(context, args) {
      if (controls.hidden) return;
      var role = CONTROL_FILLS[state.rawFill];
      var box = state.boxes.length === 1 ? state.boxes[0] : null;
      if (box && CHIP_ROLES[role]) {
        if (!controls.header) controls.header = box;
        state.chipped = true;
        roundBox(context, box, CONTROL_CHIP_RADIUS);
        return raw.fill.call(context);
      }
      if (box && (role === 'wash' || CONTROL_OWN_WASH.test(state.rawFill))) {
        roundBox(context, box, CONTROL_BOX_RADIUS);
        return raw.fill.call(context);
      }
      if (role === 'muted' && state.boxes.length === 6) {
        raw.beginPath.call(context);
        state.boxes.forEach(function (dot) {
          var radius = dot[2] / 2 + 0.15 * dpr();
          context.moveTo(dot[0] + dot[2] / 2 + radius, dot[1] + dot[3] / 2);
          context.arc(dot[0] + dot[2] / 2, dot[1] + dot[3] / 2, radius, 0, Math.PI * 2);
        });
        return raw.fill.call(context);
      }
      return raw.fill.apply(context, args);
    }

    function controlStroke(context, args) {
      if (controls.hidden || state.chipped) return;
      var box = state.boxes.length === 1 ? state.boxes[0] : null;
      if (box && controls.header && sameBox(box, controls.header)) return;
      if (box) {
        roundBox(context, box, CONTROL_BOX_RADIUS);
        return raw.stroke.call(context);
      }
      return raw.stroke.apply(context, args);
    }

    function touchFill(context, args) {
      var box = touchRules.box;
      if (box) {
        raw.beginPath.call(context);
        if (Math.abs(box[2] - box[3]) <= dpr() && box[2] <= 64 * dpr()) {
          touchRules.box = null;
          return drawTableMover(context, box[0], box[1], box[2], box[3]);
        }
        var line = (TOUCH_RAIL_WIDTH * dpr()) / contextScale(context);
        if (box[2] >= box[3]) context.roundRect(box[0], box[1] + (box[3] - line) / 2, box[2], line, line / 2);
        else context.roundRect(box[0] + (box[2] - line) / 2, box[1], line, box[3], line / 2);
        fillStyleOf.set.call(context, controlPalette().line);
        return raw.fill.call(context);
      }
      if (touchRules.dots) return raw.fill.apply(context, args);
      if (state.rawFill === TOUCH_MARK) {
        raw.beginPath.call(context);
        return undefined;
      }
      return raw.fill.apply(context, args);
    }

    function adjustHandle(context) {
      var points = state.points;
      var centreX = points[1][0];
      var centreY = points[0][1];
      raw.beginPath.call(context);
      context.arc(centreX, centreY, HANDLE_RADIUS * dpr(), 0, Math.PI * 2);
      return raw.fill.call(context);
    }

    Object.defineProperty(ctx, 'fillStyle', {
      configurable: true,
      get: function () {
        return fillStyleOf.get.call(this);
      },
      set: function (value) {
        state.fill = engineColour(value);
        state.rawFill = normal(value);
        if (state.fill === 'selection') value = look.textSelection;
        else if (state.fill === 'field') value = look.fieldInk;
        else if (state.fill === 'track' || state.fill === 'outline') value = look.primary;
        else if (state.fill === 'adjust') value = '#ffffff';
        else if (touchRules.drawing && state.rawFill === TOUCH_MARK) value = look.primary;
        else if (controls.drawing && CONTROL_FILLS[state.rawFill]) value = controlPalette()[CONTROL_FILLS[state.rawFill]];
        fillStyleOf.set.call(this, value);
      },
    });
    Object.defineProperty(ctx, 'strokeStyle', {
      configurable: true,
      get: function () {
        return strokeStyleOf.get.call(this);
      },
      set: function (value) {
        state.stroke = engineColour(value);
        state.rawStroke = normal(value);
        if (state.stroke === 'resize') value = controlPalette().line;
        else if (state.stroke) value = look.primary;
        else if (controls.drawing && CONTROL_STROKES[state.rawStroke]) value = controlPalette()[CONTROL_STROKES[state.rawStroke]];
        strokeStyleOf.set.call(this, value);
      },
    });
    ctx.save = function () {
      stack.push([state.fill, state.stroke, state.rawFill, state.rawStroke]);
      return raw.save.apply(this, arguments);
    };
    ctx.restore = function () {
      var top = stack.pop();
      if (top) {
        state.fill = top[0];
        state.stroke = top[1];
        state.rawFill = top[2];
        state.rawStroke = top[3];
      }
      return raw.restore.apply(this, arguments);
    };
    ctx.beginPath = function () {
      touchRules.box = null;
      touchRules.dots = false;
      state.rects.length = 0;
      state.boxes.length = 0;
      state.points.length = 0;
      state.wash = [];
      state.chipped = false;
      state.resize = false;
      return raw.beginPath.apply(this, arguments);
    };
    function rememberPoint(x, y) {
      if (state.points.length === 4) state.points.shift();
      state.points.push([x, y]);
    }
    function washing() {
      return state.fill === 'selection' && !cellSelection.drawing && !controls.drawing;
    }
    ctx.moveTo = function (x, y) {
      rememberPoint(x, y);
      if (washing()) state.wash.push([devicePoint(this, x, y)]);
      return raw.moveTo.apply(this, arguments);
    };
    ctx.lineTo = function (x, y) {
      rememberPoint(x, y);
      if (washing()) {
        if (!state.wash.length) state.wash.push([]);
        state.wash[state.wash.length - 1].push(devicePoint(this, x, y));
      }
      return raw.lineTo.apply(this, arguments);
    };
    ctx.clearRect = function (x, y, w, h) {
      var result = raw.clearRect.apply(this, arguments);
      clearWash(this, x, y, w, h);
      return result;
    };
    ctx.stroke = function () {
      if (touchRules.drawing && (touchRules.box !== null || state.rawStroke === TOUCH_RAIL_LINE)) return undefined;
      if (controls.drawing) return controlStroke(this, arguments);
      if (state.fill === 'selection' && state.stroke === 'outline' && !arguments.length) return undefined;
      if (state.resize) {
        var fillWas = fillStyleOf.get.call(this);
        fillStyleOf.set.call(this, controlPalette().paper);
        raw.fill.call(this);
        fillStyleOf.set.call(this, fillWas);
      }
      return raw.stroke.apply(this, arguments);
    };
    ctx.fillText = function () {
      if (!controls.drawing) return proto.fillText.apply(this, arguments);
      if (controls.hidden) return;
      var palette = controlPalette();
      fillStyleOf.set.call(this, state.rawFill === '#ffffff' ? palette.ink : palette.muted);
      return raw.fillText.apply(this, arguments);
    };
    ctx.rect = function (x, y, w, h) {
      if (controls.drawing) {
        state.boxes.push([x, y, w, h]);
        return raw.rect.apply(this, arguments);
      }
      if (state.stroke === 'resize' && w === h && w === Math.round(6 * dpr())) {
        var unit = dpr();
        state.resize = true;
        return this.roundRect(x - unit / 2, y - unit / 2, w + unit, h + unit, 2 * unit);
      }
      if (state.stroke === 'track' && w === h && handleSizes().indexOf(w) >= 0) {
        if (window.DocsCharts && window.DocsCharts.squareHandles()) return raw.rect.apply(this, arguments);
        var r = w / 2 + 0.5 * dpr();
        var cx = x + w / 2;
        var cy = y + h / 2;
        this.moveTo(cx + r, cy);
        this.arc(cx, cy, r, 0, Math.PI * 2);
        return;
      }
      if (state.fill === 'selection' && state.rects.length < 4000) state.rects.push([x, y, w, h, cellSelection.drawing]);
      if (washing()) state.wash.push([devicePoint(this, x, y), devicePoint(this, x + w, y), devicePoint(this, x + w, y + h), devicePoint(this, x, y + h)]);
      return raw.rect.apply(this, arguments);
    };
    ctx.fill = function () {
      if (touchRules.drawing) return touchFill(this, arguments);
      if (controls.drawing) return controlFill(this, arguments);
      if (state.fill === 'adjust' && state.points.length === 4) return adjustHandle(this);
      if (state.fill !== 'selection') return raw.fill.apply(this, arguments);
      var alpha = this.globalAlpha;
      var cells = state.rects.filter(function (box) {
        return box[4];
      });
      if (cells.length) {
        return drawCellSelection(
          this,
          cells,
          state.rects.filter(function (box) {
            return !box[4];
          }),
          alpha,
          state.wash,
        );
      }
      if (!arguments.length && paintWash(this, state.wash)) return undefined;
      this.globalAlpha = alpha * (look.textSelectionAlpha / 0.2);
      var result = raw.fill.apply(this, arguments);
      this.globalAlpha = alpha;
      return result;
    };
    ctx.drawImage = function (source, x, y, w, h) {
      if (controls.drawing) {
        if (controls.hidden) return;
        if (source.width > 0) arguments[0] = tinted(source, controlPalette().muted);
        return raw.drawImage.apply(this, arguments);
      }
      if (isTableMover(source)) return drawTableMover(this, x, y, w === undefined ? source.width : w, h === undefined ? source.height : h);
      if (state.fill === 'track' && source instanceof HTMLCanvasElement && source.width <= 64 && source.height <= 64) {
        arguments[0] = tinted(source, look.primary);
      }
      return raw.drawImage.apply(this, arguments);
    };
    ctx.fillRect = function () {
      if (state.fill !== 'selection') return raw.fillRect.apply(this, arguments);
      var alpha = this.globalAlpha;
      fillStyleOf.set.call(this, look.primaryFill);
      this.globalAlpha = Math.min(alpha, CELL_FILL_ALPHA);
      var result = raw.fillRect.apply(this, arguments);
      this.globalAlpha = alpha;
      fillStyleOf.set.call(this, look.textSelection);
      return result;
    };
    status.overlay = 'ok';
  }

  function drawSheet(ctx, x, y, w, h) {
    var ratio = dpr();
    var line = ctx.lineWidth || 1;
    var px = x + line / 2;
    var py = y + line / 2;
    var pw = w - line;
    var ph = h - line;
    var radius = PAGE_RADIUS * ratio;
    var reach = SHEET_REACH * ratio;
    var fillWas = fillStyleOf.get.call(ctx);
    var strokeWas = strokeStyleOf.get.call(ctx);
    var ring = new Path2D();
    ring.rect(px - reach, py - reach, pw + 2 * reach, ph + 2 * reach);
    ring.roundRect(px, py, pw, ph, radius);
    fillStyleOf.set.call(ctx, look.canvas);
    raw.fill.call(ctx, ring, 'evenodd');
    if (look.sheet.border) {
      var outline = new Path2D();
      outline.roundRect(x, y, w, h, radius + line / 2);
      strokeStyleOf.set.call(ctx, look.sheet.border);
      raw.stroke.call(ctx, outline);
    }
    fillStyleOf.set.call(ctx, fillWas);
    strokeStyleOf.set.call(ctx, strokeWas);
  }

  function patchViewer(ctx) {
    if (typeof Path2D !== 'function' || typeof Path2D.prototype.roundRect !== 'function') return warn('viewer', 'no Path2D.roundRect');
    ctx.strokeRect = function (x, y, w, h) {
      if (normal(strokeStyleOf.get.call(this)) !== look.pageBorder) return raw.strokeRect.apply(this, arguments);
      drawSheet(this, x, y, w, h);
    };
    status.viewer = 'ok';
  }

  function isTabStop(path) {
    return path.length === 2 && path[0][0] === 'm' && path[1][0] === 'l' && path[0][1] === path[1][1] && Math.abs(path[1][2] - path[0][2]) <= 4 * dpr();
  }

  function patchRuler(ctx) {
    var path = [];
    ctx.beginPath = function () {
      path.length = 0;
      return raw.beginPath.apply(this, arguments);
    };
    ctx.moveTo = function (x, y) {
      path.push(['m', x, y]);
      return raw.moveTo.apply(this, arguments);
    };
    ctx.lineTo = function (x, y) {
      path.push(['l', x, y]);
      return raw.lineTo.apply(this, arguments);
    };
    ctx.stroke = function () {
      if (arguments.length || !isTabStop(path) || normal(strokeStyleOf.get.call(this)) !== look.skin['canvas-ruler-handle-border']) {
        return raw.stroke.apply(this, arguments);
      }
      var strokeWas = strokeStyleOf.get.call(this);
      strokeStyleOf.set.call(this, look.skin['canvas-ruler-mark']);
      raw.stroke.call(this);
      strokeStyleOf.set.call(this, strokeWas);
    };
  }

  function hookRulerText() {
    if (!fontOf || !fontOf.get || !fontOf.set) return warn('ruler', 'no font accessor');
    var probe = getContext.call(document.createElement('canvas'), '2d');
    var rulerFonts = new Set();
    Object.defineProperty(proto, 'font', {
      configurable: true,
      enumerable: fontOf.enumerable,
      get: fontOf.get,
      set: function (value) {
        var match = typeof value === 'string' && RULER_FONT.exec(value);
        if (match) {
          value = look.ruler.weight + ' ' + (Number(match[1]) / 7) * RULER_TEXT_PX + 'px ' + UI_FAMILY;
          fontOf.set.call(probe, value);
          rulerFonts.add(fontOf.get.call(probe));
          status.ruler = 'ok';
        } else if (typeof value === 'string' && CONTROL_FONT.test(value)) {
          value = CONTROL_TEXT_WEIGHT + ' ' + value.replace('Helvetica, Arial, sans-serif', UI_FAMILY);
        }
        fontOf.set.call(this, value);
      },
    });
    proto.fillText = function () {
      if (!rulerFonts.size || !rulerFonts.has(fontOf.get.call(this))) return raw.fillText.apply(this, arguments);
      var fillWas = fillStyleOf.get.call(this);
      fillStyleOf.set.call(this, look.ruler.numbers);
      var result = raw.fillText.apply(this, arguments);
      fillStyleOf.set.call(this, fillWas);
      return result;
    };
    status.ruler = 'waiting for a ruler';
  }

  var patched = new WeakSet();
  var getContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type) {
    var ctx = getContext.apply(this, arguments);
    if (ctx && type === '2d' && !patched.has(ctx)) {
      try {
        if (this.id === 'id_viewer_overlay') {
          patched.add(ctx);
          patchOverlay(ctx);
        } else if (this.id === 'id_viewer') {
          patched.add(ctx);
          patchViewer(ctx);
        } else if (this.id === 'id_hor_ruler') {
          patched.add(ctx);
          patchRuler(ctx);
        }
      } catch (e) {
        warn(this.id === 'id_viewer' ? 'viewer' : 'overlay', String(e));
      }
    }
    return ctx;
  };

  try {
    hookRulerText();
  } catch (e) {
    warn('ruler', String(e));
  }

  var setSkin = null;
  var appliedSkin = '';

  function applySkin(extra) {
    if (!api) return;
    var skin = Object.assign({}, extra, look.skin);
    var key = JSON.stringify(skin);
    if (key === appliedSkin) return;
    try {
      setSkin.call(api, skin);
      appliedSkin = key;
      status.skin = 'ok';
    } catch (e) {
      warn('skin', String(e));
    }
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

  window.DocsLook = {
    attach: function (engine) {
      api = engine;
      setSkin = api.asc_setSkin;
      api.asc_setSkin = applySkin;
      applySkin();
      var setLocale = api.asc_setLocale;
      api.asc_setLocale = function (value) {
        if (typeof value === 'string' && value) locale = value;
        return setLocale.apply(this, arguments);
      };
      var setContentDark = api.asc_setContentDarkMode;
      api.asc_setContentDarkMode = function (value) {
        contentDark = !!value;
        return setContentDark.apply(this, arguments);
      };
      api.asc_registerCallback('asc_onDocumentContentReady', function () {
        api.asc_SetDocumentPlaceChangedEnabled(true);
        try {
          hookPageCache();
        } catch (e) {
          warn('pageCache', String(e));
        }
      });
      api.asc_registerCallback('asc_onDocumentPlaceChanged', flashScrollbars);
    },
    apply: function (input) {
      tokens = toTokens(input);
      look = derive(tokens);
      writeCss();
      applySkin();
      return look.skin;
    },
    motion: function () {
      return {ease: tokens.ease, glide: tokens.glide};
    },
    scrollEngine: function () {
      return status.glide === 'ok' ? scrollEngine : null;
    },
    selectionWash: selectionWash,
    editLine: function (page, kind) {
      var line = editLines[page] && editLines[page][kind];
      return line ? Object.assign({stamp: editLineStamp}, line) : null;
    },
    status: function () {
      return {
        skin: status.skin,
        scroll: status.scroll,
        glide: status.glide,
        pageCache: status.pageCache,
        pagesPrefetched: status.pagesPrefetched,
        overlay: status.overlay,
        viewer: status.viewer,
        ruler: status.ruler,
        headerFooter: status.headerFooter,
        controls: status.controls,
        cells: status.cells,
        fieldShade: status.fieldShade,
        comments: status.comments,
        endMarks: status.endMarks,
        touchTables: status.touchTables,
        tocHidden: controls.tocHidden,
        controlsRestyled: controls.restyled,
        editLabels: Object.assign({}, editLabelsSeen),
        editPlacement: Object.assign({}, editPlacement),
        dark: look.dark,
        hookMs: status.hookMs,
      };
    },
  };
})();
