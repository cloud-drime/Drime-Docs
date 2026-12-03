/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: previews of the
 * pattern fills, drawn by the engine.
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

  var hatch = null;

  function patterns() {
    if (hatch) return hatch;
    var common = window.AscCommon || {};
    var names = null;
    var brush = null;
    Object.keys(common).forEach(function (key) {
      var value;
      try {
        value = common[key];
      } catch (e) {
        return;
      }
      if (!names && Array.isArray(value) && value.indexOf('dashDnDiag') >= 0 && value.indexOf('cross') >= 0) names = value;
      if (!brush && typeof value === 'function' && value.length === 9) {
        try {
          var sample = value('cross', 0, 0, 0, 255, 255, 255, 255, 255);
          if (sample && typeof sample.toDataURL === 'function') brush = value;
        } catch (e) {
          return;
        }
      }
    });
    if (names && brush) hatch = {names: names, brush: brush};
    return hatch;
  }

  function rgb(hex) {
    var value = parseInt(String(hex).replace('#', ''), 16);
    return [value >> 16, (value >> 8) & 0xff, value & 0xff];
  }

  host.commands.mediaPatternPreviews = function (types, foreground, background) {
    var found = patterns();
    var previews = {};
    if (!found) return previews;
    var fg = rgb(foreground);
    var bg = rgb(background);
    types.forEach(function (type) {
      var name = found.names[type];
      if (name) previews[type] = found.brush(name, fg[0], fg[1], fg[2], 255, bg[0], bg[1], bg[2], 255).toDataURL();
    });
    return previews;
  };
})();
