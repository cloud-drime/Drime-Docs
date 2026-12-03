/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: slide list state,
 * layouts, slide operations, filmstrip and notes panes, slide images.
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
  var emit = host.emit;

  var api = host.api;
  var commands = host.commands;

  var RENDER_ID = 'docs-slide-render';
  var RENDER_MARGIN_MM = 5;
  var EMU_PER_MM = 36000;

  var panes = {thumbnails: true, notes: true};
  var ready = false;
  var scheduled = false;
  var lastState = '';

  function presentation() {
    var builder = api.getJsApi && api.getJsApi();
    return builder ? builder.GetPresentation() : null;
  }

  function slideCount() {
    return api.getCountPages() || 0;
  }

  function hiddenFlags(count) {
    var deck = presentation();
    var flags = [];
    for (var i = 0; i < count; i++) {
      var slide = deck && deck.GetSlideByIndex(i);
      flags.push(!!slide && slide.GetVisible() === false);
    }
    return flags;
  }

  function selectedSlides(count) {
    var selected = [];
    for (var i = 0; i < count; i++) if (api.asc_IsSlideSelected(i)) selected.push(i);
    return selected;
  }

  function slideState() {
    var count = slideCount();
    return {
      count: count,
      current: Math.max(0, api.getCurrentPage()),
      hidden: hiddenFlags(count),
      selected: selectedSlides(count),
      thumbnails: panes.thumbnails,
      notes: panes.notes,
      width: api.get_PresentationWidth(),
      height: api.get_PresentationHeight(),
    };
  }

  function pushState() {
    scheduled = false;
    if (!ready) return;
    if (host.slidePlaces) host.slidePlaces();
    var state = slideState();
    var key = JSON.stringify(state);
    if (key === lastState) return;
    lastState = key;
    emit('slide:state', state);
  }

  function scheduleState() {
    if (scheduled) return;
    scheduled = true;
    setTimeout(pushState, 0);
  }

  host.slideState = scheduleState;

  api.asc_registerCallback('asc_onDocumentContentReady', function () {
    ready = true;
    scheduleState();
  });
  ['asc_onCountPages', 'asc_onCurrentPage', 'asc_onFocusObject', 'asc_onCanUndo', 'asc_onCanRedo', 'asc_onPresentationSize'].forEach(function (name) {
    api.asc_registerCallback(name, scheduleState);
  });
  api.asc_registerCallback('asc_onThumbnailsShow', function (shown) {
    panes.thumbnails = !!shown;
    scheduleState();
  });
  api.asc_registerCallback('asc_onNotesShow', function (shown) {
    panes.notes = !!shown;
    scheduleState();
  });
  window.addEventListener('pointerup', scheduleState, true);
  window.addEventListener('keyup', scheduleState, true);

  api.asc_registerCallback('asc_onUpdateLayout', function (layouts) {
    emit(
      'slide:layouts',
      (layouts || []).map(function (layout) {
        return {
          index: layout.getIndex(),
          type: layout.getType(),
          name: layout.get_Name() || '',
          image: layout.get_Image() || '',
          width: layout.get_Width(),
          height: layout.get_Height(),
        };
      }),
    );
  });

  commands.slideState = function () {
    return slideState();
  };

  var IDS_PROPERTY = 'drime.slides';
  var ID_KEY = 'docsPlaceId';
  var ID_PATTERN = /^[0-9a-f]{8}$/;
  var THUMBNAILS_FOCUS = 0;
  var shared = host.places;
  var places = {adopted: false, order: '', structuring: 0, identity: new WeakMap(), next: 0};

  function freshId() {
    var value = new Uint32Array(1);
    window.crypto.getRandomValues(value);
    return (0x10000000 + (value[0] % 0xefffffff)).toString(16);
  }

  function slideObjects() {
    var deck = presentation();
    var out = [];
    for (var i = 0, count = deck ? deck.GetSlidesCount() : 0; i < count; i++) out.push(deck.GetSlideByIndex(i).Slide);
    return out;
  }

  function storedIds() {
    var deck = presentation();
    var value = deck && deck.GetCustomProperties().Get(IDS_PROPERTY);
    return typeof value === 'string' && value ? value.split(',') : [];
  }

  function adopt(slides) {
    var list = storedIds();
    var used = {};
    slides.forEach(function (slide) {
      if (slide[ID_KEY]) used[slide[ID_KEY]] = true;
    });
    var trusted = list.length === slides.length || !places.adopted ? Math.min(list.length, slides.length) : 0;
    slides.forEach(function (slide, index) {
      var id = list[index];
      if (slide[ID_KEY] || index >= trusted || !ID_PATTERN.test(id || '') || used[id]) return;
      slide[ID_KEY] = id;
      used[id] = true;
    });
    places.adopted = true;
    return slides;
  }

  function currentIds() {
    var stored = storedIds();
    return adopt(slideObjects()).map(function (slide) {
      return slide[ID_KEY] && stored.indexOf(slide[ID_KEY]) >= 0 ? slide[ID_KEY] : null;
    });
  }

  function writeIds() {
    var ids = adopt(slideObjects()).map(function (slide) {
      if (!slide[ID_KEY]) slide[ID_KEY] = freshId();
      return slide[ID_KEY];
    });
    var deck = presentation();
    if (deck && ids.join(',') !== storedIds().join(',')) deck.GetCustomProperties().Add(IDS_PROPERTY, ids.join(','));
    return ids;
  }

  function publishIds() {
    emit('slide:ids', currentIds());
  }

  function needsWrite() {
    var ids = currentIds();
    return ids.some(function (id) {
      return !id;
    }) || ids.join(',') !== storedIds().join(',');
  }

  function sessionKey(slide) {
    if (!places.identity.has(slide)) places.identity.set(slide, ++places.next);
    return places.identity.get(slide);
  }

  function orderKey() {
    return slideObjects().map(sessionKey).join(',');
  }

  shared.probe = function () {
    return {own: storedIds().join(','), rest: orderKey()};
  };

  function tag() {
    if (!shared.editing || !needsWrite()) {
      publishIds();
      return Promise.resolve(currentIds());
    }
    return host.inAction(writeIds).then(function (ids) {
      places.order = orderKey();
      publishIds();
      return ids;
    });
  }

  shared.tagger = tag;

  function structural(change) {
    places.structuring++;
    return host
      .inAction(function () {
        var result = change();
        if (shared.editing) {
          writeIds();
          shared.touched = true;
        }
        return result;
      })
      .then(
        function (result) {
          places.structuring--;
          places.order = orderKey();
          scheduleState();
          publishIds();
          return result;
        },
        function (error) {
          places.structuring--;
          throw error;
        },
      );
  }

  function reconcile() {
    var order = orderKey();
    if (order === places.order) return;
    places.order = order;
    if (!shared.editing || !shared.touched || places.structuring || Date.now() < shared.restoringUntil || !needsWrite()) {
      publishIds();
      return;
    }
    host.inAction(writeIds).then(function () {
      places.order = orderKey();
      publishIds();
    }, publishIds);
  }

  host.slidePlaces = reconcile;
  host.slideStructural = structural;

  function thumbnailsFocused() {
    return typeof api.asc_getCurrentFocusObject === 'function' && api.asc_getCurrentFocusObject() === THUMBNAILS_FOCUS;
  }

  window.addEventListener(
    'keydown',
    function (event) {
      if (!ready || !shared.editing || !thumbnailsFocused() || event.defaultPrevented) return;
      var key = String(event.key);
      var mod = (event.ctrlKey || event.metaKey) && !event.altKey;
      var remove = !mod && !event.shiftKey && (key === 'Delete' || key === 'Backspace');
      var duplicate = mod && !event.shiftKey && key.toLowerCase() === 'd';
      if (!remove && !duplicate) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (remove) commands.slideDelete();
      else commands.slideDuplicate();
    },
    true,
  );

  commands.slideIds = function () {
    places.order = places.order || orderKey();
    return currentIds();
  };

  commands.slideTagIds = tag;

  commands.slideAdd = function (layoutIndex) {
    return structural(function () {
      api.AddSlide(typeof layoutIndex === 'number' ? layoutIndex : undefined);
      return api.getCurrentPage();
    });
  };

  commands.slideDuplicate = function () {
    return structural(function () {
      api.DublicateSlide();
      return api.getCurrentPage();
    });
  };

  commands.slideDelete = function () {
    return structural(function () {
      api.DeleteSlide();
      return true;
    });
  };

  commands.slideHide = function (hidden) {
    api.asc_HideSlides(!!hidden);
    scheduleState();
    return true;
  };

  var MOVES = {up: 'asc_moveSlidesPrevPos', down: 'asc_moveSlidesNextPos', start: 'asc_moveSelectedSlidesToStart', end: 'asc_moveSelectedSlidesToEnd'};

  commands.slideMove = function (where) {
    var method = MOVES[where];
    if (!method) throw new Error('Unknown move ' + where);
    return structural(function () {
      api[method]();
      return true;
    });
  };

  commands.slideGoTo = function (index) {
    api.goToPage(Math.max(0, Math.min(slideCount() - 1, index)));
    scheduleState();
    return true;
  };

  commands.slideSelectAll = function () {
    api.SelectAllSlides();
    scheduleState();
    return true;
  };

  commands.slideApplyLayout = function (index) {
    api.ChangeLayout(index);
    scheduleState();
    return true;
  };

  commands.slidePanes = function (values) {
    if (values.thumbnails !== undefined && !!values.thumbnails !== panes.thumbnails) {
      api.ShowThumbnails(!!values.thumbnails);
      panes.thumbnails = !!values.thumbnails;
    }
    if (values.notes !== undefined && !!values.notes !== panes.notes) {
      api.asc_ShowNotes(!!values.notes);
      panes.notes = !!values.notes;
    }
    scheduleState();
    return {thumbnails: panes.thumbnails, notes: panes.notes};
  };

  function renderStage(width, height) {
    var stage = document.getElementById(RENDER_ID);
    if (!stage) {
      stage = document.createElement('div');
      stage.id = RENDER_ID;
      document.body.appendChild(stage);
    }
    stage.style.cssText = 'position:fixed;left:-20000px;top:0;width:' + width + 'px;height:' + height + 'px;overflow:hidden;pointer-events:none;';
    return stage;
  }

  commands.slideImages = function (indices, width) {
    var count = slideCount();
    var slideW = api.get_PresentationWidth() / EMU_PER_MM;
    var slideH = api.get_PresentationHeight() / EMU_PER_MM;
    var pxPerMm = 96 / 25.4;
    var margin = RENDER_MARGIN_MM * pxPerMm;
    var w = Math.max(64, Math.round(width));
    var h = Math.round((w * slideH) / slideW);
    var stage = renderStage(Math.round(w + 2 * margin), Math.round(h + 2 * margin));
    var images = {};
    try {
      var adjust = new Asc.CAscPresentationPrintOptions();
      var page = adjust.asc_getPageOptions();
      page.asc_setWidth(slideW);
      page.asc_setHeight(slideH);
      adjust.asc_getSlidesOnPageOptions().asc_setIsPrintComments(false);
      var options = new Asc.asc_CDownloadOptions(null, true);
      options.asc_setAdvancedOptions(adjust);
      api.asc_initPrintPreview(RENDER_ID, options);
      var canvas = stage.querySelector('canvas');
      var ratio = canvas.width / stage.offsetWidth;
      var crop = document.createElement('canvas');
      crop.width = Math.round(w * ratio);
      crop.height = Math.round(h * ratio);
      var context = crop.getContext('2d');
      indices.forEach(function (index) {
        if (index < 0 || index >= count) return;
        api.asc_drawPrintPreview(index);
        var widthMm = canvas.width / ratio / pxPerMm;
        var heightMm = canvas.height / ratio / pxPerMm;
        var scale = Math.min((widthMm - 2 * RENDER_MARGIN_MM) / slideW, (heightMm - 2 * RENDER_MARGIN_MM) / slideH);
        var x = ((widthMm - slideW * scale) / 2) * pxPerMm * ratio;
        var y = ((heightMm - slideH * scale) / 2) * pxPerMm * ratio;
        context.clearRect(0, 0, crop.width, crop.height);
        context.drawImage(canvas, Math.round(x) + 1, Math.round(y) + 1, crop.width - 2, crop.height - 2, 0, 0, crop.width, crop.height);
        images[index] = crop.toDataURL('image/webp', 0.86);
      });
    } finally {
      api.asc_closePrintPreview();
      stage.textContent = '';
    }
    return images;
  };
})();
