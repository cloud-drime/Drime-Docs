/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: text colour and
 * highlight of the presentation editor.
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

  function rgb(hex) {
    var value = parseInt(String(hex).replace('#', ''), 16);
    return [value >> 16, (value >> 8) & 0xff, value & 0xff];
  }

  function colorFrom(spec) {
    var isTheme = typeof spec === 'object' && spec !== null && spec.effectId !== undefined;
    var channels = rgb(isTheme ? spec.color : spec);
    var color = new Asc.asc_CColor();
    color.put_type(isTheme ? Asc.c_oAscColor.COLOR_TYPE_SCHEME : Asc.c_oAscColor.COLOR_TYPE_SRGB);
    color.put_r(channels[0]);
    color.put_g(channels[1]);
    color.put_b(channels[2]);
    color.put_a(0xff);
    if (isTheme) color.put_value(spec.effectId);
    return color;
  }

  commands.slideTextColor = function (spec) {
    api.put_TextColor(colorFrom(spec));
    return true;
  };

  commands.slideHighlight = function (hex) {
    if (!hex) {
      api.SetMarkerFormat(true, false);
      return true;
    }
    var channels = rgb(hex);
    api.SetMarkerFormat(true, true, channels[0], channels[1], channels[2]);
    return true;
  };
})();
