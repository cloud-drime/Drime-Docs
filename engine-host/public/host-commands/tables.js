/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: tables area commands
 * of the document editor.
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

  var latestObjects = null;
  var scheduled = false;
  var lastPublished = '';

  function protectionType() {
    var props = api.asc_getDocumentProtection ? api.asc_getDocumentProtection() : null;
    return props ? props.asc_getEditType() : Asc.c_oAscEDocProtect.None;
  }

  function computeContext(objects) {
    var TYPE = Asc.c_oAscTypeSelectElement;
    var context = {
      inTable: false,
      tableLocked: false,
      headerLocked: false,
      canAddTable: false,
      inEquation: false,
      richEditLock: false,
      richDelLock: false,
      plainEditLock: false,
      plainDelLock: false,
      controlPlain: false,
      canMerge: false,
      canSplit: false,
    };
    var protect = protectionType();
    var EDIT = Asc.c_oAscEDocProtect;
    var readOnly = protect === EDIT.ReadOnly;
    var commentsOnly = protect === EDIT.Comments;
    var formsOnly = protect === EDIT.Forms;
    var lockInsertReadOnly = readOnly;
    var lockInsertComments = commentsOnly;

    (objects || []).forEach(function (object) {
      var type = object.get_ObjectType();
      var value = object.get_ObjectValue();
      if (type === TYPE.Paragraph) {
        context.canAddTable = value.get_CanAddTable();
        context.richDelLock = !value.can_DeleteBlockContentControl();
        context.richEditLock = !value.can_EditBlockContentControl();
        context.plainDelLock = !value.can_DeleteInlineContentControl();
        context.plainEditLock = !value.can_EditInlineContentControl();
      } else if (type === TYPE.Header) {
        context.headerLocked = !!value.get_Locked();
      } else if (type === TYPE.Math) {
        context.inEquation = true;
      } else if (type === TYPE.Table) {
        context.inTable = true;
        context.tableLocked = !!value.get_Locked();
      } else if (type === TYPE.UnProtectedRegion && protect !== EDIT.None) {
        lockInsertReadOnly = readOnly && !value.get_canInsObject();
        lockInsertComments = commentsOnly && !value.get_canInsObject();
      }
    });

    if (api.asc_IsContentControl()) {
      var control = api.asc_GetContentControlProperties();
      context.controlPlain = !!control && control.get_ContentControlType() === Asc.c_oAscSdtLevelType.Inline;
    }

    context.protected = readOnly || formsOnly || commentsOnly;
    context.canInsertTable =
      context.canAddTable &&
      !context.headerLocked &&
      !context.richEditLock &&
      !context.plainEditLock &&
      !context.inEquation &&
      !context.controlPlain &&
      !context.richDelLock &&
      !context.plainDelLock &&
      !lockInsertReadOnly &&
      !formsOnly &&
      !lockInsertComments;
    context.canEditTable = context.inTable && !context.tableLocked && !context.headerLocked && !context.protected;
    context.canUnmerge = false;
    context.canSort = false;
    context.headerRows = 0;
    context.currentRow = 0;
    context.caretBorders = null;
    if (context.canEditTable) {
      context.canMerge = !!api.CheckBeforeMergeCells();
      context.canSplit = !!api.CheckBeforeSplitCells();
    }
    if (context.inTable) {
      try {
        tableFacts(context, objects);
      } catch (error) {
        context.canUnmerge = context.canSort = false;
      }
    }
    return context;
  }

  function caretCell() {
    var builder = typeof api.getJsApi === 'function' ? api.getJsApi() : null;
    var paragraph = builder ? builder.GetDocument().GetCurrentParagraph() : null;
    var cell = paragraph ? paragraph.GetParentTableCell() : null;
    if (!cell) return null;
    return {builder: builder, cell: cell, table: cell.GetParentTable(), row: cell.GetRowIndex(), index: cell.GetIndex()};
  }

  function tableGrid(table) {
    var json = JSON.parse(table.ToJSON(false, false));
    var rows = json.content.map(function (row) {
      var column = (row.trPr && row.trPr.gridBefore) || 0;
      return {
        header: !!(row.trPr && row.trPr.tblHeader),
        cells: row.content.map(function (cell) {
          var span = (cell.tcPr && cell.tcPr.gridSpan) || 1;
          var info = {start: column, span: span};
          column += span;
          return info;
        }),
      };
    });
    var headers = 0;
    while (headers < rows.length && rows[headers].header) headers++;
    return {json: json, rows: rows, headers: headers};
  }

  function parsed(json) {
    try {
      return JSON.parse(json) || {};
    } catch (error) {
      return {};
    }
  }

  function cellInfo(cell, start) {
    var pr = parsed(cell.ToJSON());
    return {start: start, span: pr.gridSpan || 1, vMerge: pr.vMerge, borders: pr.tcBorders || {}};
  }

  function rowCells(row, until) {
    var column = parsed(row.ToJSON()).gridBefore || 0;
    var cells = [];
    for (var i = 0, count = row.GetCellsCount(); i < count && (until === undefined || column <= until); i++) {
      var info = cellInfo(row.GetCell(i), column);
      column += info.span;
      cells.push(info);
    }
    return cells;
  }

  function headerCount(table) {
    var count = 0;
    for (var total = table.GetRowsCount(); count < total && parsed(table.GetRow(count).ToJSON()).tblHeader; ) count++;
    return count;
  }

  function mergedSpan(table, rowIndex, cellIndex) {
    var cells = rowCells(table.GetRow(rowIndex));
    var cell = cells[cellIndex];
    if (!cell) return {columns: 1, rows: 1, cells: cells};
    var rows = 1;
    for (var i = rowIndex + 1, total = table.GetRowsCount(); cell.vMerge !== 'continue' && i < total; i++) {
      var below = rowCells(table.GetRow(i), cell.start).filter(function (other) {
        return other.start === cell.start;
      })[0];
      if (!below || below.vMerge !== 'continue') break;
      rows++;
    }
    return {columns: cell.span, rows: rows, cells: cells};
  }

  function tracking() {
    var local = api.asc_GetLocalTrackRevisions();
    return local === null ? !!api.asc_GetGlobalTrackRevisions() : !!local;
  }

  function holdsComment(node) {
    if (!node || typeof node !== 'object') return false;
    if (node.type === 'commentRangeStart' || node.type === 'commentRangeEnd') return true;
    var content = node.content;
    if (Array.isArray(content)) return content.some(holdsComment);
    return !!content && typeof content === 'object' && holdsComment(content);
  }

  function sortProblem(builder, table, headers) {
    if (tracking()) return 'tracking';
    var total = table.GetRowsCount();
    if (total - headers < 2) return 'rows';
    for (var r = headers; r < total; r++) {
      var row = table.GetRow(r);
      for (var c = 0, count = row.GetCellsCount(); c < count; c++) {
        if (parsed(row.GetCell(c).ToJSON()).vMerge === 'continue') return 'merged';
      }
    }
    if (!builder.GetDocument().GetAllComments().length) return null;
    return (parsed(table.ToJSON(false, false)).content || []).some(holdsComment) ? 'comments' : null;
  }

  function cellSelected(objects) {
    var table = (objects || []).filter(function (object) {
      return object.get_ObjectType() === Asc.c_oAscTypeSelectElement.Table;
    })[0];
    return !!table && !!table.get_ObjectValue().get_CellSelect();
  }

  var MM_PER_EIGHTH_PT = 25.4 / 72 / 8;

  function borderLine(border) {
    if (!border || !border.value) return null;
    var color = border.color;
    return {
      Value: border.value === 'single' ? 1 : 0,
      Size: border.sz === undefined || border.sz === null ? null : border.sz * MM_PER_EIGHTH_PT,
      Color: color ? {R: color.r, G: color.g, B: color.b, Auto: !!color.auto} : null,
    };
  }

  function caretBorders(span, row, index, total) {
    var borders = (span.cells[index] && span.cells[index].borders) || {};
    return {
      sides: {Left: borderLine(borders.start), Right: borderLine(borders.end), Top: borderLine(borders.top), Bottom: borderLine(borders.bottom)},
      edges: {top: row === 0, bottom: row + span.rows >= total, left: index === 0, right: index === span.cells.length - 1},
    };
  }

  function tableFacts(context, objects) {
    var caret = caretCell();
    if (!caret) return;
    var selected = cellSelected(objects);
    var total = caret.table.GetRowsCount();
    var headers = headerCount(caret.table);
    var span = mergedSpan(caret.table, caret.row, caret.index);
    context.currentRow = caret.row;
    context.headerRows = headers;
    context.caretBorders = selected ? null : caretBorders(span, caret.row, caret.index, total);
    if (!context.canEditTable) return;
    context.canUnmerge = !selected && (span.columns > 1 || span.rows > 1);
    context.canSort = total - headers >= 2;
  }

  function sortKey(table, grid, rowIndex, column) {
    var cells = grid.rows[rowIndex].cells;
    for (var i = 0; i < cells.length; i++) {
      if (column >= cells[i].start && column < cells[i].start + cells[i].span) return String(table.GetCell(rowIndex, i).GetText() || '').trim();
    }
    return '';
  }

  function placeCaret(table, row, cell) {
    var target = table.GetRow(Math.min(row, table.GetRowsCount() - 1));
    var index = Math.min(cell, target.GetCellsCount() - 1);
    table.SelectRange(target.GetIndex(), index, target.GetIndex(), index);
    api.Cursor_MoveLeft();
  }

  function publishContext() {
    scheduled = false;
    var context;
    try {
      context = computeContext(latestObjects);
    } catch (error) {
      return;
    }
    var serialized = JSON.stringify(context);
    if (serialized !== lastPublished) {
      lastPublished = serialized;
      emit('docs:tables:context', context);
    }
  }

  api.asc_registerCallback('asc_onFocusObject', function (objects) {
    latestObjects = objects;
    if (!scheduled) {
      scheduled = true;
      requestAnimationFrame(publishContext);
    }
  });

  var armed = false;
  var previews = [];

  function toPlainPreview(template) {
    return {
      id: template.asc_getId(),
      name: template.asc_getDisplayName(),
      type: template.asc_getType(),
      image: template.asc_getImage(),
    };
  }

  api.asc_registerCallback('asc_onBeginTableStylesPreview', function () {
    previews = [];
  });
  api.asc_registerCallback('asc_onAddTableStylesPreview', function (templates) {
    templates.forEach(function (template) {
      previews.push(toPlainPreview(template));
    });
  });
  api.asc_registerCallback('asc_onEndTableStylesPreview', function () {
    emit('docs:tables:styles', previews);
  });
  api.asc_registerCallback('asc_onInitTableTemplates', function () {
    if (armed) api.asc_generateTableStylesPreviews();
  });

  commands.tablesGenerateStyles = function () {
    armed = true;
    api.asc_generateTableStylesPreviews();
    return true;
  };

  commands.tablesStylePreview = function (id) {
    var found = api.asc_getTableStylesPreviews(false, [id]);
    return found && found.length ? toPlainPreview(found[0]) : null;
  };

  function selectedTable() {
    var objects = api.getSelectedElements() || [];
    for (var i = objects.length - 1; i >= 0; i--) {
      if (objects[i].get_ObjectType() === Asc.c_oAscTypeSelectElement.Table) return objects[i].get_ObjectValue();
    }
    return null;
  }

  var NEW_TABLE = {widthPercent: 100, rowHeightMm: 10, paddingMm: 2.5};

  commands.tablesInsert = function (columns, rows) {
    api.put_Table(columns, rows);
    var padding = new Asc.asc_CPaddings();
    padding.put_Left(NEW_TABLE.paddingMm);
    padding.put_Right(NEW_TABLE.paddingMm);
    padding.put_Top(NEW_TABLE.paddingMm);
    padding.put_Bottom(NEW_TABLE.paddingMm);
    var props = new Asc.CTableProp();
    props.put_Width(-NEW_TABLE.widthPercent);
    props.put_RowHeight(NEW_TABLE.rowHeightMm);
    props.put_DefaultMargins(padding);
    api.selectTable();
    api.tblApply(props);
    api.Cursor_MoveLeft();
    return true;
  };

  commands.tablesPositionValues = function () {
    var table = selectedTable();
    if (!table) return null;
    var H = Asc.c_oAscHAnchor;
    var V = Asc.c_oAscVAnchor;
    var x = {};
    var y = {};
    x[H.Margin] = table.get_Value_X(H.Margin);
    x[H.Page] = table.get_Value_X(H.Page);
    x[H.Text] = table.get_Value_X(H.Text);
    y[V.Margin] = table.get_Value_Y(V.Margin);
    y[V.Page] = table.get_Value_Y(V.Page);
    y[V.Text] = table.get_Value_Y(V.Text);
    return {x: x, y: y};
  };

  var conversion = null;

  function conversionSize() {
    var size = conversion.get_Size();
    return {rows: size[0], columns: size[1]};
  }

  commands.tablesPreConvertText = function () {
    conversion = api.asc_PreConvertTextToTable();
    if (!conversion) return null;
    var size = conversionSize();
    return {
      rows: size.rows,
      columns: size.columns,
      autoFit: conversion.get_AutoFitType(),
      fit: conversion.get_Fit(),
      separatorType: conversion.get_SeparatorType(),
      separator: conversion.get_Separator(),
    };
  };

  commands.tablesPreConvertSet = function (change) {
    if (!conversion) return null;
    if (change.columns !== undefined) conversion.put_ColsCount(change.columns, true);
    else if (change.separator !== undefined) conversion.put_Separator(change.separator, true);
    else if (change.separatorType !== undefined) conversion.put_SeparatorType(change.separatorType, true);
    return conversionSize();
  };

  commands.tablesConvertText = function (settings) {
    if (!conversion) return false;
    conversion.put_AutoFitType(settings.autoFit);
    if (settings.autoFit === Asc.c_oAscTextToTableAutoFitType.Fixed) conversion.put_Fit(settings.fit);
    api.asc_ConvertTextToTable(conversion);
    conversion = null;
    return true;
  };

  commands.tablesFormulaState = function () {
    var parsed = api.asc_ParseTableFormulaInstrLine(api.asc_GetTableFormula());
    var bookmarks = [];
    var manager = api.asc_GetBookmarksManager();
    if (manager) {
      for (var i = 0, count = manager.asc_GetCount(); i < count; i++) {
        var name = manager.asc_GetName(i);
        if (!manager.asc_IsInternalUseBookmark(name)) bookmarks.push(name);
      }
    }
    return {formula: parsed[0], format: parsed[1], formats: api.asc_GetTableFormulaFormats(), bookmarks: bookmarks};
  };

  commands.tablesApplyFormula = function (formula, format) {
    api.asc_AddTableFormula(api.asc_CreateInstructionLine(formula, format));
    return true;
  };

  commands.tablesUnmerge = function () {
    var caret = caretCell();
    if (!caret || cellSelected(api.getSelectedElements())) return false;
    var span = mergedSpan(caret.table, caret.row, caret.index);
    if (span.columns < 2 && span.rows < 2) return false;
    return api.SplitCell(span.columns, span.rows) !== false;
  };

  commands.tablesSortCheck = function () {
    var caret = caretCell();
    if (!caret) return 'rows';
    return sortProblem(caret.builder, caret.table, headerCount(caret.table));
  };

  function tableBookmarks(builder, table) {
    var document = builder.GetDocument();
    var id = table.GetInternalId();
    return document.GetAllBookmarksNames().map(function (name) {
      var range = document.GetBookmark(name).GetRange();
      var paragraph = range && range.GetParagraph(0);
      var cell = paragraph && paragraph.GetParentTableCell();
      if (!cell || cell.GetParentTable().GetInternalId() !== id) return null;
      var text = String(range.GetText() || '');
      var whole = String(paragraph.GetText() || '');
      var occurrence = whole.indexOf(text) < 0 ? -1 : whole.slice(0, whole.indexOf(text)).split(text).length - 1;
      return {name: name, row: cell.GetRowIndex(), cell: cell.GetIndex(), paragraph: paragraph.GetPosInParent(), text: text, occurrence: text && text !== whole ? occurrence : -1};
    }).filter(Boolean);
  }

  function restoreBookmarks(table, marks, rowOf) {
    marks.forEach(function (mark) {
      try {
        var cell = table.GetCell(rowOf[mark.row] === undefined ? mark.row : rowOf[mark.row], mark.cell);
        var paragraph = cell && cell.GetContent().GetElement(mark.paragraph);
        if (!paragraph || !paragraph.GetRange) return;
        var found = mark.occurrence >= 0 ? paragraph.Search(mark.text, true) || [] : [];
        var range = found[mark.occurrence] || paragraph.GetRange();
        if (range) range.AddBookmark(mark.name);
      } catch (error) {
        return;
      }
    });
  }

  function keptMarks(builder) {
    return {comments: builder.GetDocument().GetAllComments().length};
  }

  commands.tablesSort = function (descending) {
    var caret = caretCell();
    if (!caret || sortProblem(caret.builder, caret.table, headerCount(caret.table))) return false;
    var grid = tableGrid(caret.table);
    var column = grid.rows[caret.row].cells[caret.index].start;
    var collator = new Intl.Collator(undefined, {numeric: true, sensitivity: 'base'});
    var entries = [];
    for (var i = grid.headers; i < grid.rows.length; i++) entries.push({index: i, key: sortKey(caret.table, grid, i, column)});
    var sorted = entries.slice().sort(function (a, b) {
      if (!a.key !== !b.key) return a.key ? -1 : 1;
      var order = collator.compare(a.key, b.key);
      return (descending ? -order : order) || a.index - b.index;
    });
    var unchanged = sorted.every(function (entry, position) {
      return entry.index === grid.headers + position;
    });
    if (unchanged) return true;
    var json = grid.json;
    json.content = json.content.slice(0, grid.headers).concat(
      sorted.map(function (entry) {
        return json.content[entry.index];
      }),
    );
    var before = keptMarks(caret.builder);
    var marks = [];
    try {
      marks = tableBookmarks(caret.builder, caret.table);
    } catch (error) {
      return false;
    }
    var rowOf = {};
    sorted.forEach(function (entry, position) {
      rowOf[entry.index] = grid.headers + position;
    });
    return host
      .inAction(function () {
        var parent = caret.table.GetParent();
        var position = caret.table.GetPosInParent();
        if (!parent || position < 0) return false;
        var document = caret.builder.GetDocument();
        marks.forEach(function (mark, index) {
          var old = document.GetBookmark(mark.name);
          if (old) old.SetName('_sorted_' + index + '_' + mark.name);
        });
        if (!caret.table.Delete()) return false;
        var fresh = caret.builder.FromJSON(JSON.stringify(json));
        if (!fresh) return false;
        parent.AddElement(position, fresh);
        placeCaret(fresh, grid.headers, caret.index);
        return true;
      })
      .then(function (done) {
        var after = keptMarks(caret.builder);
        if (done && after.comments >= before.comments) return done;
        if (done) api.Undo();
        return false;
      })
      .then(function (done) {
        if (!done || !marks.length) return done;
        return host.inAction(function () {
          var now = caretCell();
          if (now) restoreBookmarks(now.table, marks, rowOf);
          return true;
        });
      });
  };

  commands.tablesPinHeaderRows = function (upToCaret) {
    var caret = caretCell();
    if (!caret) return false;
    var count = upToCaret ? caret.row + 1 : 0;
    return host.inAction(function () {
      var table = caret.table;
      var last = Math.max(0, count - 1);
      table.SelectRange(0, 0, last, table.GetRow(last).GetCellsCount() - 1);
      var props = new Asc.CTableProp();
      props.put_RowsInHeader(count > 0);
      api.tblApply(props);
      placeCaret(table, caret.row, caret.index);
      return true;
    });
  };
})();
