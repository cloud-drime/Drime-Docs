/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: font list, font pack
 * manifest and font previews shared by the document and spreadsheet
 * editors.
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

  var fontsBase = new URL('../../../fonts/', location.href).href;
  var fonts = [];
  var manifest = null;
  var previews = {};

  function publishFonts() {
    emit('docs:home:fonts', {
      list: fonts,
      thumbWidth: 300,
      thumbHeight: Asc.FONT_THUMBNAIL_HEIGHT || 28,
      manifest: manifest,
    });
  }

  function loadManifest() {
    fetch(fontsBase + 'manifest.json', {credentials: 'omit'})
      .then(function (response) {
        return response.ok ? response.json() : null;
      })
      .then(function (data) {
        if (!data || !Array.isArray(data.families)) return;
        manifest = data;
        if (fonts.length) publishFonts();
      })
      .catch(function () {});
  }

  api.asc_registerCallback('asc_onInitEditorFonts', function (list) {
    fonts = list.map(function (font) {
      return {name: font.asc_getFontName(), id: font.asc_getFontId() || font.asc_getFontName(), thumb: font.asc_getFontThumbnail()};
    });
    publishFonts();
  });

  loadManifest();

  function preview(slug) {
    if (!previews[slug]) {
      previews[slug] = fetch(fontsBase + 'previews/' + encodeURIComponent(slug) + '.png')
        .then(function (response) {
          return response.ok ? response.blob() : null;
        })
        .then(function (blob) {
          if (!blob) return null;
          return new Promise(function (resolve) {
            var reader = new FileReader();
            reader.onload = function () {
              resolve(reader.result);
            };
            reader.onerror = function () {
              resolve(null);
            };
            reader.readAsDataURL(blob);
          });
        })
        .catch(function () {
          return null;
        });
    }
    return previews[slug];
  }

  commands.fontPreviews = function (slugs) {
    return Promise.all(slugs.map(preview)).then(function (images) {
      var out = {};
      slugs.forEach(function (slug, index) {
        out[slug] = images[index];
      });
      return out;
    });
  };

  function fileOf(name, style) {
    try {
      var file = AscFonts.pickFont(name, style || 0);
      return file && typeof file === 'object'
        ? Object.keys(file).map(function (key) {
            return file[key];
          }).filter(function (value) {
            return typeof value === 'string';
          })[0] || null
        : file || null;
    } catch (e) {
      return null;
    }
  }

  var SLOTS = [[1, 'regular'], [5, 'bold'], [3, 'italic'], [7, 'boldItalic']];
  var faceByFile = null;

  function faces() {
    if (!faceByFile) {
      faceByFile = {};
      var infos = host.fontTable.infos;
      var files = host.fontTable.files;
      infos.forEach(function (info) {
        SLOTS.forEach(function (slot) {
          var file = files[info[slot[0]]];
          if (info[slot[0]] >= 0 && file && !faceByFile[file]) faceByFile[file] = {family: info[0], face: slot[1]};
        });
      });
    }
    return faceByFile;
  }

  commands.fontSubstitute = function (name) {
    if (!window.AscFonts || typeof AscFonts.pickFont !== 'function') return null;
    var used = fileOf(name, 0);
    var found = used && faces()[used];
    return found ? found.family : null;
  };

  commands.fontResolve = function (name, style) {
    if (!window.AscFonts || typeof AscFonts.pickFont !== 'function') return null;
    var used = fileOf(name, style || 0);
    var found = used && faces()[used];
    return found ? {family: found.family, face: found.face, file: used} : {family: null, face: null, file: used};
  };
})();
