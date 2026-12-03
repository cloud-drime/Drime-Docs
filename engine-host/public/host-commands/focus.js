/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: keyboard focus kept
 * on the document engine's input, and a click on the body leaves the header
 * and footer.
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
  var ready = false;
  var timer = 0;

  api.asc_registerCallback('asc_onDocumentContentReady', function () {
    ready = true;
  });

  function holdsText(element) {
    return !!element && (element.tagName === 'INPUT' || element.tagName === 'TEXTAREA' || element.isContentEditable);
  }

  function adrift() {
    var active = document.activeElement;
    return !active || active === document.body || active === document.documentElement;
  }

  function restore() {
    if (timer) return;
    timer = setTimeout(function () {
      timer = 0;
      if (ready && document.hasFocus() && adrift()) api.asc_enableKeyEvents(true);
    }, 0);
  }

  document.addEventListener(
    'focusout',
    function (event) {
      if (!event.relatedTarget && holdsText(event.target)) restore();
    },
    true,
  );
  document.addEventListener(
    'mouseup',
    function () {
      if (adrift()) restore();
    },
    true,
  );

  var REPLAY_AFTER_MS = 220;
  var inHeader = false;
  var press = null;
  var pending = 0;

  api.asc_registerCallback('asc_onFocusObject', function (elements) {
    inHeader = (elements || []).some(function (element) {
      return element && element.get_ObjectType && element.get_ObjectType() === Asc.c_oAscTypeSelectElement.Header;
    });
  });

  function caret() {
    var rect = api.asc_getAnchorPosition();
    return rect ? {x: rect.asc_getX(), y: rect.asc_getY(), width: rect.asc_getWidth()} : null;
  }

  function sameCaret(a, b) {
    return !!a && !!b && Math.abs(a.x - b.x) < 1 && Math.abs(a.y - b.y) < 1 && Math.abs(a.width - b.width) < 1;
  }

  function onCaret(start) {
    var view = document.getElementById('id_main_view');
    var box = view ? view.getBoundingClientRect() : {left: 0, top: 0};
    var x = start.x - box.left;
    var y = start.y - box.top;
    return !!start.caret && x >= start.caret.x - 24 && x <= start.caret.x + start.caret.width + 24 && y >= start.caret.y - 6 && y <= start.caret.y + 28;
  }

  function onPage(target) {
    return !!target && !!target.closest && !!target.closest('#editor_sdk') && target.tagName === 'CANVAS';
  }

  function replay(start) {
    var init = {
      clientX: start.x,
      clientY: start.y,
      screenX: start.screenX,
      screenY: start.screenY,
      button: 0,
      buttons: 1,
      pointerId: start.pointerId,
      pointerType: 'mouse',
      isPrimary: true,
      bubbles: true,
      cancelable: true,
      view: window,
    };
    start.target.dispatchEvent(new PointerEvent('pointerdown', init));
    init.buttons = 0;
    start.target.dispatchEvent(new PointerEvent('pointerup', init));
  }

  document.addEventListener(
    'pointerdown',
    function (event) {
      if (!event.isTrusted) return;
      if (pending) {
        clearTimeout(pending);
        pending = 0;
      }
      press = null;
      if (!inHeader || event.button !== 0 || event.shiftKey || event.ctrlKey || event.metaKey || !onPage(event.target)) return;
      press = {target: event.target, x: event.clientX, y: event.clientY, screenX: event.screenX, screenY: event.screenY, pointerId: event.pointerId, caret: caret()};
    },
    true,
  );

  document.addEventListener(
    'pointerup',
    function (event) {
      var start = press;
      press = null;
      if (!start || !event.isTrusted) return;
      if (Math.abs(event.clientX - start.x) > 3 || Math.abs(event.clientY - start.y) > 3) return;
      pending = setTimeout(function () {
        pending = 0;
        if (inHeader && sameCaret(caret(), start.caret) && !onCaret(start)) replay(start);
      }, REPLAY_AFTER_MS);
    },
    true,
  );
})();
