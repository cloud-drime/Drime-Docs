/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: word count kept up to
 * date while the person types, from the engine's own statistics.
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
  var emit = host.emit;

  var IDLE = 600;
  var HEARTBEAT = 5000;

  var live = false;
  var timer = null;
  var heartbeat = null;
  var counting = false;
  var stopped = false;
  var latest = null;
  var totals = null;

  function selectionStats() {
    var text = '';
    try {
      text = api.asc_GetSelectedText(true) || '';
    } catch (e) {
    }
    if (!text) return null;
    var words = text.match(/\S+/g);
    return {words: words ? words.length : 0, symbols: text.replace(/\s/g, '').length, symbolsWithSpaces: text.replace(/[\r\n]/g, '').length};
  }

  function publish() {
    if (!live || !totals) return;
    emit('docs:live-count', {total: totals, selection: selectionStats()});
  }

  function count() {
    if (!live || counting) return;
    counting = true;
    stopped = false;
    latest = null;
    try {
      api.startGetDocInfo();
    } catch (e) {
      counting = false;
    }
  }

  function schedule() {
    if (!live) return;
    clearTimeout(timer);
    timer = setTimeout(count, IDLE);
  }

  api.asc_registerCallback('asc_onDocInfo', function (info) {
    if (!counting || !info) return;
    latest = {
      pages: info.get_PageCount(),
      paragraphs: info.get_ParagraphCount(),
      words: info.get_WordsCount(),
      symbols: info.get_SymbolsCount(),
      symbolsWithSpaces: info.get_SymbolsWSCount(),
    };
  });

  api.asc_registerCallback('asc_onGetDocInfoStop', function () {
    stopped = true;
  });

  api.asc_registerCallback('asc_onGetDocInfoEnd', function () {
    if (!counting) return;
    counting = false;
    if (stopped || !latest) {
      schedule();
      return;
    }
    totals = latest;
    publish();
  });

  ['asc_onCanUndo', 'asc_onCanRedo', 'asc_onDocumentModifiedChanged'].forEach(function (name) {
    api.asc_registerCallback(name, schedule);
  });

  var selectionTimer = null;
  api.asc_registerCallback('asc_onFocusObject', function () {
    if (!live) return;
    clearTimeout(selectionTimer);
    selectionTimer = setTimeout(publish, 120);
    schedule();
  });

  host.commands.wordCountLive = function (on) {
    live = !!on;
    clearInterval(heartbeat);
    clearTimeout(timer);
    if (!live) {
      totals = null;
      return false;
    }
    heartbeat = setInterval(count, HEARTBEAT);
    count();
    return true;
  };
})();
