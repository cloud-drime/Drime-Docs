/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: view area commands of
 * the document editor, zoom with Ctrl and the wheel.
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
  var emit = host.emit;

  var STORAGE_KEY = 'docs-view/2';
  var DEFAULTS = {
    rulers: false,
    paraMarks: false,
    tableGridlines: true,
    multipage: false,
    statusBar: true,
    spellCheck: true,
    ignoreUppercase: true,
    ignoreNumbers: true,
    darkDocument: false,
  };

  var PERSISTED = ['rulers', 'paraMarks', 'tableGridlines', 'multipage', 'statusBar'];

  var state = (function () {
    var saved = {};
    try {
      saved = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
    } catch (e) {
    }
    var merged = Object.assign({}, DEFAULTS);
    PERSISTED.forEach(function (key) {
      if (typeof saved[key] === 'boolean') merged[key] = saved[key];
    });
    return merged;
  })();

  api.asc_SetViewRulers(state.rulers);

  function persist() {
    try {
      var saved = {};
      PERSISTED.forEach(function (key) {
        saved[key] = state[key];
      });
      localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
    } catch (e) {
    }
  }

  function publishState() {
    emit('docs:view', Object.assign({}, state));
  }

  var documentReady = false;
  var skinDark = false;

  function canEdit() {
    var config = host.config();
    if (!config) return false;
    var permissions = config.document.permissions || {};
    return config.editorConfig.mode !== 'view' && permissions.edit !== false;
  }

  function applySpellSettings() {
    var settings = new AscCommon.CSpellCheckSettings();
    settings.put_IgnoreWordsInUppercase(state.ignoreUppercase);
    settings.put_IgnoreWordsWithNumbers(state.ignoreNumbers);
    api.asc_setSpellCheckSettings(settings);
  }

  var setSpellCheck = api.asc_setSpellCheck;
  api.asc_setSpellCheck = function (value) {
    state.spellCheck = !!value;
    setSpellCheck.call(api, value);
    publishState();
  };

  var setSpellCheckSettings = api.asc_setSpellCheckSettings;
  api.asc_setSpellCheckSettings = function (settings) {
    state.ignoreUppercase = settings.get_IgnoreWordsInUppercase();
    state.ignoreNumbers = settings.get_IgnoreWordsWithNumbers();
    setSpellCheckSettings.call(api, settings);
    publishState();
  };

  var setContentDarkMode = api.asc_setContentDarkMode;
  api.asc_setContentDarkMode = function (value) {
    state.darkDocument = !!value;
    setContentDarkMode.call(api, state.darkDocument && skinDark);
    publishState();
  };

  var APPLIERS = {
    rulers: function (value) {
      api.asc_SetViewRulers(value);
    },
    paraMarks: function (value) {
      api.put_ShowParaMarks(value);
    },
    tableGridlines: function (value) {
      api.put_ShowTableEmptyLine(value);
    },
    multipage: function (value) {
      api.zoomCustomMode();
      api.SetMultipageViewMode(value);
    },
    spellCheck: function (value) {
      api.asc_setSpellCheck(value);
    },
    ignoreUppercase: applySpellSettings,
    ignoreNumbers: applySpellSettings,
    darkDocument: function (value) {
      api.asc_setContentDarkMode(value);
    },
  };

  host.commands.viewState = function () {
    publishState();
    return Object.assign({}, state);
  };

  host.commands.viewSet = function (patch) {
    Object.keys(patch).forEach(function (key) {
      if (!Object.prototype.hasOwnProperty.call(DEFAULTS, key) || state[key] === !!patch[key]) return;
      state[key] = !!patch[key];
      if (documentReady && APPLIERS[key]) APPLIERS[key](state[key]);
    });
    persist();
    publishState();
    return Object.assign({}, state);
  };

  api.asc_registerCallback('asc_onDocumentContentReady', function () {
    documentReady = true;
    if (state.multipage) APPLIERS.multipage(true);
    api.put_ShowParaMarks(state.paraMarks);
    api.put_ShowTableEmptyLine(state.tableGridlines);
    if (canEdit()) api.asc_SetViewRulers(state.rulers);
    publishState();
    publishLanguages();
    if (scrollReady()) settleSoon();
  });

  api.asc_registerCallback('asc_onZoomChange', function (percent, type) {
    zoomPercent = Number(percent) || zoomPercent;
    if ((type === 1 || type === 2) && state.multipage) {
      state.multipage = false;
      persist();
      api.SetMultipageViewMode(false);
      publishState();
    }
  });

  var ZOOM_MIN = 50;
  var ZOOM_MAX = 200;
  var ZOOM_IDLE_MS = 250;
  var zoomPercent = 100;
  var wheelZoom = {target: 0, frame: 0, at: 0};

  function wheelFactor(event) {
    var delta = event.deltaY * (event.deltaMode === 1 ? 33 : event.deltaMode === 2 ? 400 : 1);
    var pinch = event.deltaMode === 0 && Math.abs(event.deltaY) < 40;
    return Math.exp(-(pinch ? delta * 0.01 : Math.max(-100, Math.min(100, delta)) * 0.002));
  }

  function applyWheelZoom() {
    wheelZoom.frame = 0;
    var next = Math.round(wheelZoom.target);
    if (next !== Math.round(zoomPercent)) api.zoom(next);
  }

  window.addEventListener(
    'wheel',
    function (event) {
      if (!event.ctrlKey || !documentReady || document.getElementById('docs-viewer-look')) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      var now = performance.now();
      var base = wheelZoom.target && now - wheelZoom.at < ZOOM_IDLE_MS ? wheelZoom.target : zoomPercent;
      wheelZoom.at = now;
      wheelZoom.target = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, base * wheelFactor(event)));
      if (!wheelZoom.frame) wheelZoom.frame = requestAnimationFrame(applyWheelZoom);
    },
    {capture: true, passive: false},
  );

  api.asc_registerCallback('asc_onShowParaMarks', function (value) {
    if (state.paraMarks === !!value) return;
    state.paraMarks = !!value;
    persist();
    publishState();
  });

  var SKINS = {
    light: {
      name: 'theme-light',
      type: 'light',
      'canvas-background': '#FFFFFF',
      'canvas-page-border': '#E3E6EA',
      'canvas-ruler-background': '#FFFFFF',
      'canvas-ruler-margins-background': '#FFFFFF',
      'canvas-ruler-border': '#FFFFFF',
      'canvas-ruler-mark': '#6F767E',
      'canvas-ruler-handle-border': '#2F7BF6',
      'canvas-ruler-handle-border-disabled': '#A8C5F5',
      'background-normal': '#2F7BF6',
      'canvas-high-contrast': '#C9CDD3',
      'canvas-high-contrast-disabled': '#DFE2E6',
      'canvas-scroll-thumb': '#E9EBEE',
      'canvas-scroll-thumb-hover': '#D6DADF',
      'canvas-scroll-thumb-pressed': '#C2C7CE',
      'canvas-scroll-thumb-border': '#E9EBEE',
      'canvas-scroll-thumb-border-hover': '#D6DADF',
      'canvas-scroll-thumb-border-pressed': '#C2C7CE',
      'canvas-scroll-arrow': '#9AA1AA',
      'canvas-scroll-arrow-hover': '#6F7680',
      'canvas-scroll-arrow-pressed': '#6F7680',
      'canvas-scroll-thumb-target': '#C2C7CE',
      'canvas-scroll-thumb-target-hover': '#FFFFFF',
      'canvas-scroll-thumb-target-pressed': '#FFFFFF',
    },
    dark: {
      name: 'theme-dark',
      type: 'dark',
      'canvas-background': '#131314',
      'canvas-page-border': '#2B2D30',
      'canvas-ruler-background': '#131314',
      'canvas-ruler-margins-background': '#131314',
      'canvas-ruler-border': '#131314',
      'canvas-ruler-mark': '#8A9099',
      'canvas-ruler-handle-border': '#5B9BFF',
      'canvas-ruler-handle-border-disabled': '#35527F',
      'background-normal': '#5B9BFF',
      'canvas-high-contrast': '#3A3D41',
      'canvas-high-contrast-disabled': '#2F3236',
      'canvas-scroll-thumb': '#2A2C2F',
      'canvas-scroll-thumb-hover': '#3A3D41',
      'canvas-scroll-thumb-pressed': '#4A4E53',
      'canvas-scroll-thumb-border': '#2A2C2F',
      'canvas-scroll-thumb-border-hover': '#3A3D41',
      'canvas-scroll-thumb-border-pressed': '#4A4E53',
      'canvas-scroll-arrow': '#7E858E',
      'canvas-scroll-arrow-hover': '#B9BEC5',
      'canvas-scroll-arrow-pressed': '#B9BEC5',
      'canvas-scroll-thumb-target': '#4A4E53',
      'canvas-scroll-thumb-target-hover': '#131314',
      'canvas-scroll-thumb-target-pressed': '#131314',
    },
  };

  host.commands.applySkin = function (options) {
    skinDark = !!(options && options.dark);
    api.asc_setSkin(Object.assign({}, skinDark ? SKINS.dark : SKINS.light));
    if (documentReady) setContentDarkMode.call(api, state.darkDocument && skinDark);
  };

  function searchSettings(options) {
    var settings = new AscCommon.CSearchSettings();
    settings.put_Text(options.text);
    settings.put_MatchCase(!!options.matchCase);
    settings.put_WholeWords(!!options.wholeWord);
    return settings;
  }

  function hasPunctuation(text) {
    for (var i = 0; i < text.length; i++) {
      if (AscCommon.IsPunctuation(text.charCodeAt(i)) || text.charAt(i).trim() === '') return true;
    }
    return false;
  }

  host.commands.searchFind = function (options) {
    var punctuation = hasPunctuation(options.text);
    var count = api.asc_findText(
      searchSettings({text: options.text, matchCase: options.matchCase, wholeWord: options.wholeWord && !punctuation}),
      options.forward !== false,
    );
    return {count: count || 0, punctuation: punctuation};
  };

  host.commands.searchReplace = function (options) {
    var error = api.asc_GetErrorForReplaceString(options.replaceWith);
    if (error) return {error: error};
    var punctuation = hasPunctuation(options.text);
    var more = api.asc_replaceText(
      searchSettings({text: options.text, matchCase: options.matchCase, wholeWord: options.wholeWord && !punctuation}),
      options.replaceWith,
      !!options.all,
    );
    return {more: !!more};
  };

  api.asc_registerCallback('asc_onDocInfo', function (info) {
    if (!info) return;
    emit('docs:doc-info', {
      pages: info.get_PageCount(),
      paragraphs: info.get_ParagraphCount(),
      words: info.get_WordsCount(),
      symbols: info.get_SymbolsCount(),
      symbolsWithSpaces: info.get_SymbolsWSCount(),
    });
  });

  var spellLanguages = [];

  function publishLanguages() {
    emit('docs:spell-languages', spellLanguages);
  }

  api.asc_registerCallback('asc_onSpellCheckInit', function (languages) {
    spellLanguages = (languages || []).map(Number);
    publishLanguages();
  });

  function readSpell() {
    var spell = null;
    var elements = api.getSelectedElements(true) || [];
    for (var i = 0; i < elements.length; i++) {
      if (elements[i].get_ObjectType() === Asc.c_oAscTypeSelectElement.SpellCheck) {
        spell = elements[i].get_ObjectValue();
        break;
      }
    }
    if (!spell || spell.get_Checked() !== false) return null;
    return {word: spell.get_Word(), variants: spell.get_Variants() || null};
  }

  host.commands.spellState = readSpell;

  api.asc_registerCallback('asc_onSpellCheckVariantsFound', function () {
    emit('docs:spell', readSpell());
  });

  var THUMB_HOST_ID = 'docs-page-thumbnail-host';
  var PREVIEW_MARGIN = 25;

  function thumbnailHost(width, height) {
    var element = document.getElementById(THUMB_HOST_ID);
    if (!element) {
      element = document.createElement('div');
      element.id = THUMB_HOST_ID;
      element.style.cssText = 'position:fixed;left:-20000px;top:0;visibility:hidden;';
      document.body.appendChild(element);
    }
    element.style.width = width + 'px';
    element.style.height = height + 'px';
    return element;
  }

  host.commands.pageThumbnail = function (page, width) {
    var size = api.asc_getPageSize(page);
    if (!size) return null;
    var height = Math.max(1, Math.round((width * size.H) / size.W));
    var element = thumbnailHost(width + PREVIEW_MARGIN * 2, height + PREVIEW_MARGIN * 2);
    api.asc_initPrintPreview(THUMB_HOST_ID);
    var canvas = element.querySelector('canvas');
    if (!canvas) return null;
    var image = null;
    try {
      api.asc_drawPrintPreview(page);
      var ratio = canvas.width / (width + PREVIEW_MARGIN * 2);
      var margin = Math.round(PREVIEW_MARGIN * ratio);
      var target = document.createElement('canvas');
      target.width = Math.max(1, canvas.width - margin * 2 - 2);
      target.height = Math.max(1, canvas.height - margin * 2 - 2);
      target.getContext('2d').drawImage(canvas, margin + 1, margin + 1, target.width, target.height, 0, 0, target.width, target.height);
      image = target.toDataURL('image/jpeg', 0.82);
    } finally {
      api.asc_closePrintPreview();
    }
    return {image: image, width: size.W, height: size.H};
  };

  var NOTCH_MIN_DELTA = 16;
  var LINE_HEIGHT = 40;
  var FAR_VIEWPORTS = 1.5;
  var LANDING_VIEWPORTS = 0.75;
  var PAGE_STEP = 0.9;
  var KEY_WINDOW = 160;
  var FAST_PAINT_WINDOW = 220;
  var SETTLE_DELAY = 120;
  var GESTURE_GAP = 200;
  var GLIDE_TIME_CONSTANTS = 5;
  var CADENCE_STIFFNESS = 1.5;
  var CADENCE_BLEND = 0.35;
  var SLOWEST_STIFFNESS = 0.6;
  var REST_KICK = 0.5;
  var REST_SPEED = 20;
  var MAX_FRAME_STEP = 50;
  var SCROLL_KEYS = {ArrowUp: 1, ArrowDown: 1, ArrowLeft: 1, ArrowRight: 1, PageUp: 1, PageDown: 1, Home: 1, End: 1, ' ': 1};

  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var engineScroll = null;
  var glide = null;
  var glideFrame = 0;
  var directFrame = 0;
  var staged = [];
  var stageFrame = 0;
  var driving = false;
  var keyWindowEnds = 0;
  var exactPosition = null;
  var committed = null;
  var gesture = {last: -Infinity, smooth: false, notch: -Infinity, cadence: 0};
  var fastPaintTimer = 0;
  var settleTimer = 0;
  var viewMode = false;
  var pointer = null;

  var setViewMode = api.asc_setViewMode;
  api.asc_setViewMode = function (value) {
    viewMode = !!value;
    return setViewMode.apply(this, arguments);
  };

  function glideStiffness() {
    return (GLIDE_TIME_CONSTANTS * 1000) / Math.max(50, window.DocsLook.motion().glide);
  }

  function scrollReady() {
    if (!engineScroll && window.DocsLook) {
      engineScroll = window.DocsLook.scrollEngine();
      if (engineScroll) engineScroll.interceptor = interceptEngineScroll;
    }
    return !!(engineScroll && engineScroll.vertical);
  }

  function scrollPosition() {
    return engineScroll.vertical[engineScroll.current];
  }

  function clampScroll(value) {
    return Math.max(0, Math.min(value, engineScroll.vertical[engineScroll.max]));
  }

  function viewportHeight() {
    var viewer = document.getElementById('id_viewer');
    return viewer ? viewer.getBoundingClientRect().height : window.innerHeight;
  }

  function paintFast() {
    if (!engineScroll.loop) return;
    engineScroll.loop[engineScroll.interval] = 0;
    clearTimeout(fastPaintTimer);
    fastPaintTimer = setTimeout(function () {
      engineScroll.loop[engineScroll.interval] = engineScroll.restInterval;
    }, FAST_PAINT_WINDOW);
  }

  function paintNow() {
    if (engineScroll.loop && typeof engineScroll.loop.engine === 'function') engineScroll.loop.engine();
  }

  function moveTo(value) {
    var next = clampScroll(Math.round(value));
    if (next === scrollPosition()) {
      committed = next;
      return false;
    }
    driving = true;
    try {
      api.ViewScrollToY(next);
    } finally {
      driving = false;
    }
    committed = scrollPosition();
    paintFast();
    return true;
  }

  function currentPosition() {
    if (glide) return glide.position;
    if (exactPosition !== null && (directFrame || scrollPosition() === committed)) return exactPosition;
    return scrollPosition();
  }

  function replayPointer() {
    if (!pointer) return;
    var target = document.elementFromPoint(pointer.clientX, pointer.clientY);
    if (!target || !target.closest('#id_main_view')) return;
    target.dispatchEvent(
      new PointerEvent('pointermove', {
        bubbles: true,
        cancelable: true,
        clientX: pointer.clientX,
        clientY: pointer.clientY,
        buttons: pointer.buttons,
        pointerId: pointer.pointerId,
        pointerType: 'mouse',
      }),
    );
  }

  var whenIdle = window.requestIdleCallback || function (callback) {
    return setTimeout(callback, 1);
  };

  function prefetchPages() {
    if (glide || !engineScroll.prefetch || performance.now() < keyWindowEnds) return;
    if (engineScroll.prefetch()) whenIdle(prefetchPages);
  }

  function settleSoon() {
    clearTimeout(settleTimer);
    settleTimer = setTimeout(function () {
      replayPointer();
      whenIdle(prefetchPages);
    }, SETTLE_DELAY);
  }

  function publishMotion(time, position, direct) {
    emit('docs:scroll-motion', {
      time: performance.timeOrigin + (glide ? glide.time : time),
      position: glide ? glide.position : position,
      direct: !glide && direct,
      glide: glide ? {velocity: glide.velocity, target: glide.target, omega: glide.omega} : null,
      max: engineScroll.vertical[engineScroll.max],
      step: MAX_FRAME_STEP,
      rest: REST_SPEED,
    });
  }

  function stage(apply) {
    staged.push(apply);
    if (!stageFrame) stageFrame = requestAnimationFrame(applyStaged);
  }

  function applyStaged(time) {
    stageFrame = 0;
    var inputs = staged;
    staged = [];
    inputs.forEach(function (apply) {
      apply(time);
    });
    publishMotion(time, currentPosition(), true);
  }

  function glideFrameTick(time) {
    glideFrame = 0;
    if (!glide) return;
    var stalled = time - glide.time > MAX_FRAME_STEP;
    var step = Math.min(MAX_FRAME_STEP, Math.max(0, time - glide.time)) / 1000;
    glide.time = Math.max(glide.time, time);
    var omega = glide.omega;
    var offset = glide.position - glide.target;
    var decay = Math.exp(-omega * step);
    var carry = glide.velocity + omega * offset;
    glide.position = glide.target + (offset + carry * step) * decay;
    glide.velocity = (glide.velocity - omega * carry * step) * decay;
    var resting = Math.abs(glide.target - glide.position) < 0.5 && Math.abs(glide.velocity) < REST_SPEED;
    if (resting) glide.position = glide.target;
    if (moveTo(glide.position)) {
      paintNow();
      if (pointer && pointer.buttons) replayPointer();
    }
    if (resting) {
      glide = null;
      settleSoon();
      publishMotion(time, scrollPosition(), false);
    } else {
      glideFrame = requestAnimationFrame(glideFrameTick);
      if (stalled) publishMotion(time, null, false);
    }
  }

  function stopGlide() {
    glide = null;
    exactPosition = null;
  }

  function glideTo(target, at, omega, far) {
    var to = clampScroll(target);
    var from = currentPosition();
    var velocity = glide ? glide.velocity : null;
    if (far && Math.abs(to - from) > FAR_VIEWPORTS * viewportHeight()) {
      from = clampScroll(to - Math.sign(to - from) * LANDING_VIEWPORTS * viewportHeight());
      velocity = null;
    }
    glide = {
      position: from,
      velocity: velocity === null ? REST_KICK * omega * (to - from) : velocity,
      target: to,
      omega: omega,
      time: glide ? glide.time : at,
    };
    exactPosition = null;
    paintFast();
    if (!glideFrame) glideFrame = requestAnimationFrame(glideFrameTick);
  }

  function directFrameTick(time) {
    directFrame = 0;
    if (exactPosition !== null && moveTo(exactPosition)) paintNow();
    if (!glide && !stageFrame) publishMotion(time, scrollPosition(), true);
  }

  function directTo(value) {
    exactPosition = clampScroll(value);
    paintFast();
    if (!directFrame) directFrame = requestAnimationFrame(directFrameTick);
  }

  function interceptEngineScroll(position, attack) {
    if (driving) return false;
    paintFast();
    if (Math.abs(position - scrollPosition()) < 0.5) return false;
    if (!attack && !reducedMotion.matches && performance.now() < keyWindowEnds) {
      stage(function (time) {
        glideTo(position, time, glideStiffness(), true);
      });
      return true;
    }
    stopGlide();
    publishMotion(performance.now(), clampScroll(position), false);
    return false;
  }

  function wheelPixels(event) {
    if (event.deltaMode === 1) return event.deltaY * LINE_HEIGHT;
    if (event.deltaMode === 2) return event.deltaY * viewportHeight();
    return event.deltaY;
  }

  function isWheelNotch(event, now) {
    if (now - gesture.last > GESTURE_GAP) gesture.smooth = false;
    gesture.last = now;
    if (event.deltaMode !== 0) return true;
    var notch = Math.abs(event.deltaY) >= NOTCH_MIN_DELTA && event.wheelDeltaY !== 0 && event.wheelDeltaY % 120 === 0;
    if (!notch) gesture.smooth = true;
    return !gesture.smooth;
  }

  function notchStiffness(now) {
    var interval = now - gesture.notch;
    gesture.notch = now;
    if (interval >= GESTURE_GAP) gesture.cadence = 0;
    else gesture.cadence = gesture.cadence ? gesture.cadence + (interval - gesture.cadence) * CADENCE_BLEND : interval;
    var fastest = glideStiffness();
    if (!gesture.cadence) return fastest;
    return Math.max(fastest * SLOWEST_STIFFNESS, Math.min(fastest, (CADENCE_STIFFNESS * 1000) / gesture.cadence));
  }

  window.addEventListener(
    'wheel',
    function (event) {
      if (event.ctrlKey || event.metaKey || !scrollReady()) return;
      if (!event.target.closest || !event.target.closest('#editor_sdk')) return;
      if (event.shiftKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) {
        paintFast();
        return;
      }
      var pixels = wheelPixels(event);
      if (!pixels) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      var now = event.timeStamp || performance.now();
      if (isWheelNotch(event, now) && !reducedMotion.matches) {
        var omega = notchStiffness(now);
        stage(function (time) {
          glideTo((glide ? glide.target : currentPosition()) + pixels, time, omega, false);
        });
        return;
      }
      stage(function () {
        if (glide) {
          glide.position = clampScroll(glide.position + pixels);
          glide.target = clampScroll(glide.target + pixels);
          return;
        }
        directTo(currentPosition() + pixels);
        settleSoon();
      });
    },
    {capture: true, passive: false},
  );

  window.addEventListener(
    'pointermove',
    function (event) {
      if (event.isTrusted) pointer = {clientX: event.clientX, clientY: event.clientY, buttons: event.buttons, pointerId: event.pointerId};
    },
    {capture: true, passive: true},
  );

  function viewModeTarget(event) {
    if (event.ctrlKey || event.metaKey || event.altKey) return null;
    var position = glide ? glide.target : currentPosition();
    var step = viewportHeight() * PAGE_STEP;
    if (event.key === 'PageDown' || (event.key === ' ' && !event.shiftKey)) return position + step;
    if (event.key === 'PageUp' || event.key === ' ') return position - step;
    if (event.key === 'Home') return 0;
    if (event.key === 'End') return engineScroll.vertical[engineScroll.max];
    return null;
  }

  window.addEventListener(
    'keydown',
    function (event) {
      if (!SCROLL_KEYS[event.key] || (event.key === ' ' && !viewMode) || !scrollReady()) return;
      keyWindowEnds = performance.now() + KEY_WINDOW;
      paintFast();
      if (!viewMode) return;
      var target = viewModeTarget(event);
      if (target === null) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (reducedMotion.matches) {
        if (moveTo(target)) paintNow();
      } else {
        stage(function (time) {
          glideTo(target, time, glideStiffness(), true);
        });
      }
    },
    true,
  );

  window.addEventListener(
    'keydown',
    function (event) {
      if ((event.ctrlKey || event.metaKey) && event.shiftKey && !event.altKey && event.key.toLowerCase() === 'c') {
        event.preventDefault();
        event.stopImmediatePropagation();
        host.post({type: 'shortcut', id: 'view.word-count'});
        return;
      }
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
      var key = event.key.toLowerCase();
      if (key === 'f' || key === 'h') {
        event.preventDefault();
        event.stopImmediatePropagation();
        host.post({type: 'shortcut', id: key === 'f' ? 'view.find' : 'view.replace'});
        return;
      }
      if (key === '=' || key === '+' || event.code === 'NumpadAdd') {
        api.zoomIn();
      } else if (key === '-' || event.code === 'NumpadSubtract') {
        api.zoomOut();
      } else if (key === '0' || event.code === 'Numpad0') {
        api.zoom(100);
      } else {
        return;
      }
      event.preventDefault();
      event.stopImmediatePropagation();
    },
    true,
  );
})();
