/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: the link of a
 * selected picture (its own, or the text link around it) read and changed
 * for the editor's link card.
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
  var OWN_LINK = /"hlinkClick":\{[^{}]*?"id":"((?:[^"\\]|\\.)*)"/;
  var DOC_PR = /"docPr":\{(?:[^{}]|\{[^{}]*\})*?"id":(\d+)/;

  function selectedDrawing() {
    try {
      var drawings = api.getJsApi().GetDocument().GetSelectedDrawings() || [];
      return drawings.length === 1 ? drawings[0] : null;
    } catch (e) {
      return null;
    }
  }

  function wrappingLink(drawing, json) {
    var id = DOC_PR.exec(json);
    var paragraph = id && drawing.GetParentParagraph();
    if (!paragraph) return null;
    var marker = new RegExp('"docPr":\\{(?:[^{}]|\\{[^{}]*\\})*?"id":' + id[1] + '\\b');
    for (var i = 0, count = paragraph.GetElementsCount(); i < count; i++) {
      var element = paragraph.GetElement(i);
      if (element && element.GetClassType() === 'hyperlink' && marker.test(element.ToJSON())) return element;
    }
    return null;
  }

  function linkOf(drawing) {
    var json = drawing.ToJSON();
    var own = OWN_LINK.exec(json);
    if (own) return {value: JSON.parse('"' + own[1] + '"'), wrapper: null};
    var wrapper = wrappingLink(drawing, json);
    return wrapper ? {value: wrapper.GetLinkedText() || '', wrapper: wrapper} : null;
  }

  var version = 0;
  var known = new WeakMap();

  ['add_Hyperlink', 'change_Hyperlink', 'remove_Hyperlink', 'Undo', 'Redo'].forEach(function (name) {
    var original = api[name];
    if (typeof original !== 'function') return;
    api[name] = function () {
      version++;
      return original.apply(this, arguments);
    };
  });

  function identity(drawing) {
    var keys = Object.keys(drawing);
    for (var i = 0; i < keys.length; i++) {
      var value = drawing[keys[i]];
      if (value && typeof value === 'object') return value;
    }
    return null;
  }

  commands.docsDrawingLink = function () {
    var drawing = selectedDrawing();
    if (!drawing) return null;
    var id = identity(drawing);
    var hit = id && known.get(id);
    if (hit && hit.version === version) return hit.value;
    var value = null;
    try {
      var link = linkOf(drawing);
      value = link && link.value ? {value: link.value, tooltip: '', text: '', object: true} : null;
    } catch (e) {}
    if (id) known.set(id, {version: version, value: value});
    return value;
  };

  commands.docsDrawingLinkSet = function (url) {
    var drawing = selectedDrawing();
    var link = drawing && linkOf(drawing);
    if (!link || !url) return false;
    version++;
    if (link.wrapper) return link.wrapper.SetLink(String(url)) !== false;
    var props = new Asc.CHyperlinkProperty();
    props.put_Value(String(url));
    props.put_Text(null);
    api.change_Hyperlink(props);
    return true;
  };
})();
