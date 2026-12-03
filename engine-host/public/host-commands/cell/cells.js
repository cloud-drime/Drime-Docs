/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: rows, columns and
 * cells of the spreadsheet editor.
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

  var MAX_ROW = 1048575;
  var MAX_COL = 16383;

  function columnName(index) {
    var name = '';
    for (var n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
    return name;
  }

  function columnIndex(name) {
    var value = 0;
    for (var i = 0; i < name.length; i++) value = value * 26 + (name.charCodeAt(i) - 64);
    return value - 1;
  }

  var selectionName = '';
  api.asc_registerCallback('asc_onSelectionNameChanged', function (name) {
    selectionName = String(name || '');
  });

  function parseRange(name) {
    var ref = String(name || '').replace(/\$/g, '').split('!').pop().toUpperCase();
    var parts = ref.split(':');
    var start = /^([A-Z]*)(\d*)$/.exec(parts[0]);
    var end = /^([A-Z]*)(\d*)$/.exec(parts[1] || parts[0]);
    if (!start || !end || (!start[1] && !start[2])) return null;
    return {
      c1: start[1] ? columnIndex(start[1]) : 0,
      c2: end[1] ? columnIndex(end[1]) : MAX_COL,
      r1: start[2] ? Number(start[2]) - 1 : 0,
      r2: end[2] ? Number(end[2]) - 1 : MAX_ROW,
    };
  }

  function rowsRef(r1, r2) {
    return r1 + 1 + ':' + (r2 + 1);
  }

  function colsRef(c1, c2) {
    return columnName(c1) + ':' + columnName(c2);
  }

  commands.cellsSelect = function (ref) {
    api.asc_findCell(ref);
    return true;
  };

  var pasteCount = 0;

  commands.cellsClipboard = function (type) {
    var before = pasteCount;
    var result = type === 'cut' ? api.asc_Cut() : type === 'copy' ? api.asc_Copy() : api.asc_Paste();
    return {ok: !!result, pastes: before};
  };

  commands.cellsPasteCount = function () {
    return pasteCount;
  };

  var pendingPaste = null;

  function specialProps(spec) {
    var props = new Asc.SpecialPasteProps();
    props.asc_setProps(spec.props);
    if (spec.operation !== undefined) props.asc_setOperation(spec.operation);
    if (spec.transpose !== undefined) props.asc_setTranspose(!!spec.transpose);
    if (spec.skipBlanks !== undefined) props.asc_setSkipBlanks(!!spec.skipBlanks);
    return props;
  }

  commands.cellsPasteSpecial = function (spec) {
    var before = pasteCount;
    pendingPaste = spec;
    return {ok: !!api.asc_Paste(), pastes: before};
  };

  api.asc_registerCallback('asc_onShowSpecialPasteOptions', function (options) {
    pasteCount++;
    var available = (options && options.asc_getOptions()) || [];
    emit('cell:paste-options', {options: available.slice(), table: !!(options && options.asc_getContainTables && options.asc_getContainTables())});
    var spec = pendingPaste;
    pendingPaste = null;
    if (!spec || spec.props === Asc.c_oSpecialPasteProps.paste && spec.operation === undefined) return;
    if (available.indexOf(spec.props) < 0) {
      emit('cell:paste-unavailable', spec.props);
      return;
    }
    setTimeout(function () {
      api.asc_SpecialPaste(specialProps(spec));
    }, 0);
  });
  api.asc_registerCallback('asc_onHideSpecialPasteOptions', function () {
    emit('cell:paste-options', null);
  });

  commands.cellsApplySpecialPaste = function (spec) {
    api.asc_SpecialPaste(specialProps(spec));
    return true;
  };

  function insertAfter(isRow) {
    var range = parseRange(selectionName);
    if (!range) return false;
    var before = selectionName;
    if (isRow) {
      var count = range.r2 - range.r1 + 1;
      if (range.r2 + count > MAX_ROW) return false;
      api.asc_findCell(rowsRef(range.r2 + 1, range.r2 + count));
      api.asc_insertCells(Asc.c_oAscInsertOptions.InsertRows);
    } else {
      var width = range.c2 - range.c1 + 1;
      if (range.c2 + width > MAX_COL) return false;
      api.asc_findCell(colsRef(range.c2 + 1, range.c2 + width));
      api.asc_insertCells(Asc.c_oAscInsertOptions.InsertColumns);
    }
    api.asc_findCell(before);
    return true;
  }

  commands.cellsInsert = function (where) {
    var options = Asc.c_oAscInsertOptions;
    switch (where) {
      case 'row-above':
        api.asc_insertCells(options.InsertRows);
        return true;
      case 'row-below':
        return insertAfter(true);
      case 'column-left':
        api.asc_insertCells(options.InsertColumns);
        return true;
      case 'column-right':
        return insertAfter(false);
      case 'shift-down':
        api.asc_insertCells(options.InsertCellsAndShiftDown);
        return true;
      case 'shift-right':
        api.asc_insertCells(options.InsertCellsAndShiftRight);
        return true;
    }
    return false;
  };

  commands.cellsDelete = function (what) {
    var options = Asc.c_oAscDeleteOptions;
    var value = {rows: options.DeleteRows, columns: options.DeleteColumns, 'shift-up': options.DeleteCellsAndShiftTop, 'shift-left': options.DeleteCellsAndShiftLeft}[what];
    if (!value) return false;
    api.asc_deleteCells(value);
    return true;
  };

  function clearValidation() {
    var props = api.asc_getDataValidationProps();
    if (!props || typeof props !== 'object') props = api.asc_getDataValidationProps(null);
    if (!props || typeof props !== 'object') return false;
    props.asc_setType(Asc.c_oAscEDataValidationType.None);
    api.asc_setDataValidation(props);
    return true;
  }

  commands.cellsClear = function (what) {
    var clean = Asc.c_oAscCleanOptions;
    switch (what) {
      case 'contents':
        api.asc_emptyCells(clean.Text);
        return true;
      case 'formatting':
        api.asc_emptyCells(clean.Format);
        return true;
      case 'links':
        api.asc_emptyCells(clean.Hyperlinks);
        return true;
      case 'comments':
        api.asc_RemoveAllComments(false, true);
        return true;
      case 'validation':
        return clearValidation();
      case 'all':
        api.asc_emptyCells(clean.All, false);
        return true;
    }
    return false;
  };

  commands.cellsHide = function (isRow) {
    if (isRow) api.asc_hideRows();
    else api.asc_hideColumns();
    return true;
  };

  commands.cellsShow = function (spec) {
    var method = spec.row ? 'asc_showRows' : 'asc_showColumns';
    if (spec.all) api[method](0, spec.row ? MAX_ROW : MAX_COL);
    else if (spec.start !== undefined) api[method](spec.start, spec.end);
    else api[method]();
    return true;
  };

  commands.cellsSize = function () {
    return {
      row: api.asc_getRowHeight(),
      column: api.asc_getColumnWidth(),
      maxRow: Asc.c_oAscMaxRowHeight,
      maxColumn: Asc.c_oAscMaxColumnWidth,
    };
  };

  commands.cellsSetSize = function (spec) {
    if (spec.autofit) {
      if (spec.row) api.asc_autoFitRowHeight();
      else api.asc_autoFitColumnWidth();
    } else if (spec.row) {
      api.asc_setRowHeight(spec.value);
    } else {
      api.asc_setColumnWidth(spec.value);
    }
    return true;
  };

  commands.cellsHideShowInfo = function () {
    var info = api.asc_getCellInfo();
    var hide = info && info.asc_getHideShowInfo && info.asc_getHideShowInfo();
    if (!hide) return null;
    var range = function (value) {
      return value ? {name: value.asc_getName(), start: value.asc_getStart(), end: value.asc_getEnd(), count: value.asc_getCount()} : null;
    };
    return {
      row: !!hide.asc_getIsRow(),
      all: !!hide.asc_getIsAll(),
      allHidden: !!hide.asc_getIsAllHidden(),
      inside: !!hide.asc_getHasHiddenInside(),
      count: hide.asc_getCount(),
      multi: !!hide.asc_getIsMultiselect(),
      before: range(hide.asc_getHiddenBefore()),
      after: range(hide.asc_getHiddenAfter()),
    };
  };

  commands.cellsCopyLink = function () {
    var info = api.asc_getCellInfo();
    var link = info && info.asc_getHyperlink();
    var url = link && link.asc_getHyperlinkUrl();
    if (url) api.asc_CopyData(url);
    return !!url;
  };

  commands.cellsParseRange = parseRange;
})();
