/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: view settings of the
 * spreadsheet editor (gridlines, headings, formulas, frozen panes, zoom
 * with Ctrl and the wheel).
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
  var ready = false;
  var paneField = null;

  function paneOf(settings) {
    if (!paneField) {
      var match = /this\.([\w$]+)&&this\.\1\.[\w$]+\(\)/.exec(Function.prototype.toString.call(settings.asc_getIsFreezePane));
      paneField = match ? match[1] : '';
    }
    return paneField ? settings[paneField] : null;
  }

  function frozenCell(settings) {
    if (!settings.asc_getIsFreezePane()) return {row: 0, col: 0};
    var pane = paneOf(settings);
    var cell = null;
    if (pane) {
      Object.keys(pane).forEach(function (key) {
        var value = pane[key];
        if (value && typeof value === 'object' && !Array.isArray(value)) cell = value;
      });
    }
    if (!cell) return null;
    var numbers = Object.keys(cell).filter(function (key) {
      return typeof cell[key] === 'number';
    });
    if (numbers.length < 2) return null;
    return {row: cell[numbers[0]] - 1, col: cell[numbers[1]] - 1};
  }

  var formulasField = null;

  function showsFormulas(settings) {
    if (formulasField === null) {
      var match = /this\.([\w$]+)/.exec(Function.prototype.toString.call(settings.asc_getShowFormulas));
      formulasField = match ? match[1] : '';
    }
    return formulasField ? settings[formulasField] === true : settings.asc_getShowFormulas();
  }

  var selectionName = '';

  function state() {
    var settings = api.asc_getSheetViewSettings();
    var range = commands.cellsParseRange ? commands.cellsParseRange(selectionName) : null;
    return {
      gridlines: settings.asc_getShowGridLines(),
      headings: settings.asc_getShowRowColHeaders(),
      formulas: showsFormulas(settings),
      zeros: settings.asc_getShowZeros(),
      frozen: frozenCell(settings),
      selection: range,
    };
  }

  var scheduled = false;

  function publish() {
    scheduled = false;
    if (!ready) return;
    try {
      post({type: 'events', events: [{name: 'cell:view', args: [state()]}]});
    } catch (error) {
      console.error('View state', error);
    }
  }

  function schedule() {
    if (scheduled) return;
    scheduled = true;
    setTimeout(publish, 0);
  }

  api.asc_registerCallback('asc_onSelectionNameChanged', function (name) {
    selectionName = String(name || '');
    schedule();
  });
  ['asc_onUpdateSheetViewSettings', 'asc_onActiveSheetChanged', 'asc_onSheetsChanged', 'asc_onUndoRedo'].forEach(function (name) {
    api.asc_registerCallback(name, schedule);
  });
  api.asc_registerCallback('asc_onDocumentContentReady', function () {
    ready = true;
    publish();
  });

  var ZOOM_MIN = 0.5;
  var ZOOM_MAX = 2;
  var ZOOM_IDLE_MS = 250;
  var wheelZoom = {target: 0, frame: 0, at: 0};

  function wheelFactor(event) {
    var delta = event.deltaY * (event.deltaMode === 1 ? 33 : event.deltaMode === 2 ? 400 : 1);
    var pinch = event.deltaMode === 0 && Math.abs(event.deltaY) < 40;
    return Math.exp(-(pinch ? delta * 0.01 : Math.max(-100, Math.min(100, delta)) * 0.002));
  }

  function applyWheelZoom() {
    wheelZoom.frame = 0;
    var next = Math.round(wheelZoom.target * 100) / 100;
    if (next !== Math.round(api.asc_getZoom() * 100) / 100) api.asc_setZoom(next);
  }

  window.addEventListener(
    'wheel',
    function (event) {
      if (!event.ctrlKey || document.getElementById('docs-viewer-look')) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!ready) return;
      var now = performance.now();
      var base = wheelZoom.target && now - wheelZoom.at < ZOOM_IDLE_MS ? wheelZoom.target : api.asc_getZoom();
      wheelZoom.at = now;
      wheelZoom.target = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, base * wheelFactor(event)));
      if (!wheelZoom.frame) wheelZoom.frame = requestAnimationFrame(applyWheelZoom);
    },
    {capture: true, passive: false},
  );

  commands.viewState = state;

  var sheetView = null;

  function worksheetView() {
    if (sheetView === null) {
      var match = /this\.([\w$]+)\.([\w$]+)\(\)/.exec(Function.prototype.toString.call(api.asc_freezePane));
      sheetView = match ? {book: match[1], sheet: match[2]} : false;
    }
    var book = sheetView && api[sheetView.book];
    return book && typeof book[sheetView.sheet] === 'function' ? book[sheetView.sheet]() : null;
  }

  commands.viewViewport = function () {
    var ws = worksheetView();
    if (!ws) return null;
    var keys = Object.keys(ws);
    for (var i = 0; i < keys.length; i++) {
      var value = ws[keys[i]];
      if (!value || typeof value !== 'object' || typeof value.r1 !== 'number' || typeof value.r2 !== 'number') continue;
      var numbers = Object.keys(value).filter(function (key) {
        return typeof value[key] === 'number';
      });
      return {
        col: value[numbers[0]],
        row: value.r1,
        lastCol: value[numbers[2]],
        lastRow: value.r2,
        active: selectionName,
        sheet: api.asc_getActiveWorksheetIndex(),
      };
    }
    return null;
  };

  var stripStyle = document.createElement('style');
  stripStyle.textContent = 'html.strip-hidden #formula-strip{display:none;}html.strip-hidden #editor_sdk{top:0!important;}';
  document.head.appendChild(stripStyle);

  commands.viewFormulaBar = function (show) {
    document.documentElement.classList.toggle('strip-hidden', !show);
    if (ready) api.asc_Resize();
    return !!show;
  };

  commands.viewFreeze = function (spec) {
    var row = Math.max(0, spec.row | 0);
    var col = Math.max(0, spec.col | 0);
    api.asc_freezePane(null, col, row);
    schedule();
    return true;
  };

  commands.viewSet = function (name, value) {
    if (name === 'gridlines') api.asc_setDisplayGridlines(!!value);
    else if (name === 'headings') api.asc_setDisplayHeadings(!!value);
    else if (name === 'formulas') api.asc_setShowFormulas(!!value);
    else if (name === 'zeros') api.asc_setShowZeros(!!value);
    else return false;
    schedule();
    return true;
  };
})();
