/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: the password asked to
 * open an encrypted document, spreadsheet or presentation.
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

  function drm() {
    return window.Asc.c_oAscAdvancedOptionsID.DRM;
  }

  api.asc_registerCallback('asc_onAdvancedOptions', function (type, options) {
    if (type === drm()) post({type: 'file:password-required', warning: typeof options === 'string' ? options : ''});
  });

  commands.fileOpenWithPassword = function (password) {
    api.asc_setAdvancedOptions(drm(), new window.Asc.asc_CDRMAdvancedOptions(String(password)));
    return true;
  };
})();
