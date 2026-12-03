/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: keyboard focus kept
 * on the presentation engine's input (slide, notes), shortcuts.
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

  api.asc_registerCallback('asc_onEndAddShape', restore);

  function bindShortcuts() {
    var types = Asc.c_oAscPresentationShortcutType;
    api.asc_resetAllShortcutTypes();
    api.asc_applyAscShortcuts([new Asc.CAscShortcut(types.EditRedo, Asc.c_oAscKeyCodes.KeyZ, true, true, false, false)]);
  }

  api.asc_registerCallback('asc_onDocumentContentReady', function () {
    ready = true;
    bindShortcuts();
  });

  window.addEventListener('keydown', function (event) {
    if (event.defaultPrevented || !(event.ctrlKey || event.metaKey) || event.altKey || !ready) return;
    var key = String(event.key).toLowerCase();
    var redo = key === 'y' || (key === 'z' && event.shiftKey);
    if (key !== 'z' && !redo) return;
    event.preventDefault();
    if (redo) api.Redo();
    else api.Undo();
  });
})();
