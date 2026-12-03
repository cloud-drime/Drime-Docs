/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: right-click menu
 * state of the presentation editor.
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

  function kindOf(type) {
    var types = Asc.c_oAscContextMenuTypes;
    if (type === types.Thumbnails) return 'thumbnails';
    if (type === types.Main) return 'main';
    return 'other';
  }

  api.asc_registerCallback('asc_onContextMenu', function (event) {
    if (!event) {
      emit('slide:context-menu', null);
      return;
    }
    var snapshot = {
      x: Math.round(event.get_X()),
      y: Math.round(event.get_Y()),
      kind: kindOf(event.get_Type()),
      slideSelected: !!event.get_IsSlideSelect(),
      slideHidden: !!event.get_IsSlideHidden(),
    };
    setTimeout(function () {
      if (host.slideState) host.slideState();
      api.asc_OnShowContextMenu();
      emit('slide:context-menu', snapshot);
    }, 0);
  });

  commands.contextClosed = function () {
    api.asc_OnHideContextMenu();
    return true;
  };
})();
