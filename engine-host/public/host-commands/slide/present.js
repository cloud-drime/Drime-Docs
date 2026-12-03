/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: slideshow played over
 * the whole frame, driven by the editor's controls.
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
  var STAGE_ID = 'drime-show';
  var showing = null;

  function emit(value) {
    post({type: 'events', events: [{name: 'slide:show', args: [value]}]});
  }

  var SWIPE_PX = 48;
  var KEYS = {l: 'laser', p: 'pen', h: 'highlighter', e: 'eraser', b: 'black', w: 'white'};
  var touch = null;
  var moved = 0;

  function styles() {
    if (document.getElementById(STAGE_ID + '-style')) return;
    var style = document.createElement('style');
    style.id = STAGE_ID + '-style';
    style.textContent =
      '#' + STAGE_ID + '{animation:drime-show-in 480ms cubic-bezier(.22,1,.36,1) both;transition:opacity 220ms ease;}' +
      '#' + STAGE_ID + '.is-leaving{opacity:0;}' +
      '#' + STAGE_ID + ' > div[style*="monospace"]{opacity:0;}' +
      '@keyframes drime-show-in{from{opacity:0;transform:scale(.985);}}' +
      '@media (prefers-reduced-motion:reduce){#' + STAGE_ID + '{animation:none;transition:none;}}';
    document.head.appendChild(style);
  }

  function stage() {
    var element = document.getElementById(STAGE_ID);
    if (!element) {
      styles();
      element = document.createElement('div');
      element.id = STAGE_ID;
      element.style.cssText = 'position:fixed;inset:0;z-index:10000;background:#000;';
      element.addEventListener('pointermove', function () {
        var now = Date.now();
        if (now - moved < 250) return;
        moved = now;
        post({type: 'events', events: [{name: 'slide:show-pointer', args: [now]}]});
      }, {passive: true, capture: true});
      element.addEventListener('touchstart', function (event) {
        var point = event.touches[0];
        touch = point ? {x: point.clientX, y: point.clientY} : null;
      }, {passive: true});
      element.addEventListener('touchend', function (event) {
        var point = event.changedTouches[0];
        if (!touch || !point) return;
        var dx = point.clientX - touch.x;
        var dy = point.clientY - touch.y;
        touch = null;
        if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(dy) * 1.4) commands.presentStep(dx < 0 ? 1 : -1);
      }, {passive: true});
      document.body.appendChild(element);
    }
    return element;
  }

  document.addEventListener('keydown', function (event) {
    if (!showing || event.ctrlKey || event.metaKey || event.altKey) return;
    var tool = KEYS[String(event.key).toLowerCase()];
    if (tool) post({type: 'events', events: [{name: 'slide:show-key', args: [tool, Date.now()]}]});
  }, true);

  function stroke(values) {
    var value = parseInt(String(values.color || '#e8364f').replace('#', ''), 16);
    var color = new Asc.asc_CColor();
    color.put_type(Asc.c_oAscColor.COLOR_TYPE_SRGB);
    color.put_r(value >> 16);
    color.put_g((value >> 8) & 0xff);
    color.put_b(value & 0xff);
    var result = new Asc.asc_CStroke();
    result.put_type(Asc.c_oAscStrokeType.STROKE_COLOR);
    result.put_color(color);
    result.asc_putPrstDash(Asc.c_oDashType.solid);
    result.put_width(values.size || 1);
    result.put_transparent(Math.round((values.opacity === undefined ? 100 : values.opacity) * 2.55));
    return result;
  }

  api.asc_registerCallback('asc_onDemonstrationSlideChanged', function (index) {
    if (!showing) return;
    showing.slide = index;
    emit(Object.assign({}, showing));
  });

  api.asc_registerCallback('asc_onEndDemonstration', function () {
    showing = null;
    var element = document.getElementById(STAGE_ID);
    if (element) element.remove();
    emit(null);
  });

  commands.presentStart = function (from) {
    var start = from === 'beginning' ? 0 : typeof from === 'number' ? from : Math.max(0, api.getCurrentPage());
    stage();
    showing = {slide: start, count: api.getCountPages()};
    api.DemonstrationEndShowMessage(' ');
    api.StartDemonstration(STAGE_ID, start, null, true);
    window.focus();
    emit(Object.assign({}, showing));
    return true;
  };

  commands.presentStep = function (direction) {
    if (!showing) return false;
    if (direction > 0) api.DemonstrationNextSlide();
    else api.DemonstrationPrevSlide();
    return true;
  };

  commands.presentEnd = function () {
    if (!showing) return false;
    api.asc_StopInkDrawer();
    var element = document.getElementById(STAGE_ID);
    if (element) element.classList.add('is-leaving');
    setTimeout(function () {
      if (showing) api.EndDemonstration(true);
    }, 200);
    return true;
  };

  commands.presentGoTo = function (index) {
    if (!showing) return false;
    api.DemonstrationGoToSlide(Math.max(0, Math.min(showing.count - 1, index)));
    return true;
  };

  commands.presentInk = function (tool, values) {
    if (!showing) return false;
    if (tool === 'pen' || tool === 'highlighter') api.asc_StartDrawInk(stroke(values || {}));
    else if (tool === 'eraser') api.asc_StartInkEraser();
    else if (tool === 'clear') api.asc_EraseAllInksOnSlide();
    else api.asc_StopInkDrawer();
    window.focus();
    return true;
  };

  function notesText(index) {
    var builder = api.getJsApi && api.getJsApi();
    var slide = builder && builder.GetPresentation().GetSlideByIndex(index);
    var notes = slide && slide.GetNotesPage && slide.GetNotesPage();
    var body = notes && notes.GetBodyShape && notes.GetBodyShape();
    var content = body && body.GetDocContent && body.GetDocContent();
    if (!content) return '';
    var lines = [];
    for (var i = 0; i < content.GetElementsCount(); i++) {
      var element = content.GetElement(i);
      lines.push(element && element.GetText ? element.GetText().replace(/\r?\n$/, '') : '');
    }
    return lines.join('\n').trim();
  }

  commands.presentNotes = function (indices) {
    var out = {};
    indices.forEach(function (index) {
      try {
        out[index] = notesText(index);
      } catch (e) {
        out[index] = '';
      }
    });
    return out;
  };
})();
