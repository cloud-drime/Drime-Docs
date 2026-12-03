/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: default look of links
 * in documents that have none yet.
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

  var LINK_STYLE = 'Hyperlink';
  var documentKeepsItsLinks = false;

  function isLink(element) {
    var type = element.GetClassType();
    if (type === 'hyperlink') return true;
    if (type === 'inlineLvlSdt') return containsLink(element);
    if (type !== 'run') return false;
    var style = element.GetTextPr().GetStyle();
    return !!style && style.GetName() === LINK_STYLE;
  }

  function containsLink(parent) {
    for (var i = 0, count = parent.GetElementsCount(); i < count; i++) {
      var element = parent.GetElement(i);
      if (element && isLink(element)) return true;
    }
    return false;
  }

  function documentHasLink() {
    return api.getJsApi().GetDocument().GetAllParagraphs().some(containsLink);
  }

  function linkStyleIsUnusedStock() {
    if (documentKeepsItsLinks) return false;
    try {
      if (api.asc_IsDefaultStyleChanged(LINK_STYLE)) return false;
      documentKeepsItsLinks = documentHasLink();
      return !documentKeepsItsLinks;
    } catch (error) {
      documentKeepsItsLinks = true;
      return false;
    }
  }

  function applyLinkColor() {
    try {
      api.getJsApi().GetDocument().GetStyle(LINK_STYLE).GetTextPr().SetColor(0x25, 0x63, 0xeb, false);
    } catch (error) {
      documentKeepsItsLinks = true;
    }
  }

  var addHyperlink = api.add_Hyperlink;

  api.add_Hyperlink = function () {
    var args = arguments;
    if (!linkStyleIsUnusedStock()) return addHyperlink.apply(api, args);
    if (host.pendingAction) {
      applyLinkColor();
      return addHyperlink.apply(api, args);
    }
    host.pendingLink = function () {
      applyLinkColor();
      return addHyperlink.apply(api, args);
    };
    try {
      return api.native_callCommand('function(){return DocsBridge.pendingLink();}', '{}');
    } finally {
      host.pendingLink = null;
    }
  };
})();
