/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: the assistant's tools
 * for spreadsheets.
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
  var core = host && host.assistant;
  if (!core) return;

  var api = host.api;
  var read = core.read;
  var fail = core.fail;
  var clip = core.clip;
  var palette = window.DocsPalette || {};

  var MAX_ROW = 1048575;
  var MAX_COL = 16383;
  var READ_ROWS = 2000;
  var READ_COLUMNS = 50;
  var CELL_CHARS = 200;
  var SAMPLE_ROWS = 30;
  var PRINTS = 60;
  var CELL_WRITES = 20000;
  var CELL_SHIFTS = 200000;
  var CHUNK_CELLS = 5000;
  var EMU_PER_MM = 36000;
  var CHART_SIZE = {w: 120, h: 72};
  var RANGE = /^(?:('(?:[^']|'')+'|[^\s!':]+)!)?(\$?[A-Za-z]{0,3}\$?\d{0,7})(?::(\$?[A-Za-z]{0,3}\$?\d{0,7}))?$/;
  var DENIED = /\b(HYPERLINK|WEBSERVICE|IMPORTXML|IMPORTDATA|IMPORTHTML|IMPORTRANGE|IMPORTFEED|FILTERXML|IMAGE|CALL|REGISTER\.ID|EXEC|DDE)\s*\(/i;
  var DISPLAY = /[%:\/]|\d-\d|[^\d\s.,+\-eE()]/;
  var ERRORS = {
    '#NAME?': 'unknown function or name (use English function names)',
    '#REF!': 'reference to a cell that does not exist',
    '#VALUE!': 'wrong type of argument',
    '#DIV/0!': 'division by zero',
    '#N/A': 'value not available',
    '#NUM!': 'invalid number',
    '#NULL!': 'ranges that do not intersect',
    '#SPILL!': 'the result needs empty cells',
    '#CALC!': 'calculation error',
  };
  var CHARTS = {column: 'bar', bar: 'horizontalBar', line: 'lineNormal', area: 'area', pie: 'pie', doughnut: 'doughnut', scatter: 'scatter'};
  var SUMMARIES = {sum: 'Sum', count: 'Count', average: 'Average', min: 'Min', max: 'Max'};
  var ALIGN = {left: 'left', center: 'center', right: 'right'};
  var HIGHLIGHT = {good: ['03723B', 'DDF5E8'], bad: ['9F1D47', 'FBE3EB']};

  function columnName(index) {
    var name = '';
    for (var n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
    return name;
  }

  function columnIndex(name) {
    var value = 0;
    var upper = name.toUpperCase();
    for (var i = 0; i < upper.length; i++) value = value * 26 + (upper.charCodeAt(i) - 64);
    return value - 1;
  }

  function quoteSheet(name) {
    return "'" + String(name).replace(/'/g, "''") + "'";
  }

  function a1(box) {
    var wholeRows = box.c1 === 0 && box.c2 === MAX_COL;
    var wholeColumns = box.r1 === 0 && box.r2 === MAX_ROW;
    if (wholeColumns && !wholeRows) return columnName(box.c1) + ':' + columnName(box.c2);
    if (wholeRows && !wholeColumns) return box.r1 + 1 + ':' + (box.r2 + 1);
    var start = columnName(box.c1) + (box.r1 + 1);
    var end = columnName(box.c2) + (box.r2 + 1);
    return start === end ? start : start + ':' + end;
  }

  function full(sheet, box) {
    return quoteSheet(sheet) + '!' + a1(box);
  }

  function parseCell(text) {
    var match = /^\$?([A-Za-z]{0,3})\$?(\d{0,7})$/.exec(text);
    if (!match || (!match[1] && !match[2])) return null;
    var column = match[1] ? columnIndex(match[1]) : null;
    var row = match[2] ? Number(match[2]) - 1 : null;
    if ((column !== null && column > MAX_COL) || (row !== null && (row < 0 || row > MAX_ROW))) return null;
    return {column: column, row: row};
  }

  function parseRange(text, label) {
    var match = RANGE.exec(String(text).replace(/^\s+|\s+$/g, ''));
    var bad = function () {
      fail('invalid', label + ' must be an A1 range such as B2:D20, \'Sheet name\'!A1:C9, B:B or 3:5');
    };
    if (!match || (match[3] === undefined && /:/.test(text)) || match[3] === '') bad();
    var start = parseCell(match[2]);
    var end = match[3] ? parseCell(match[3]) : start;
    if (!start || !end) bad();
    var kinds = [start.column === null, start.row === null, end.column === null, end.row === null];
    if (kinds[0] !== kinds[2] || kinds[1] !== kinds[3] || ((kinds[0] || kinds[1]) && !match[3])) bad();
    var box = {
      c1: start.column === null ? 0 : start.column,
      c2: end.column === null ? MAX_COL : end.column,
      r1: start.row === null ? 0 : start.row,
      r2: end.row === null ? MAX_ROW : end.row,
    };
    if (box.c1 > box.c2) box = {c1: box.c2, c2: box.c1, r1: box.r1, r2: box.r2};
    if (box.r1 > box.r2) box = {c1: box.c1, c2: box.c2, r1: box.r2, r2: box.r1};
    var sheet = match[1] ? match[1].replace(/^'|'$/g, '').replace(/''/g, "'") : null;
    return {sheet: sheet, box: box};
  }

  function findSheet(Api, name) {
    if (!name) return Api.GetActiveSheet();
    var sheet = Api.GetSheet(name);
    if (sheet) return sheet;
    var lower = name.toLowerCase();
    sheet = Api.GetSheets().filter(function (item) {
      return item.GetName().toLowerCase() === lower;
    })[0];
    if (!sheet) fail('invalid', 'There is no sheet "' + clip(name, 60) + '". Sheets: ' + Api.GetSheets().map(function (item) {
      return item.GetName();
    }).join(', '));
    return sheet;
  }

  function sheetArg(Api, args) {
    return findSheet(Api, read.string(args, 'sheet', {max: 100}));
  }

  function inside(box, outer) {
    return box.r1 >= outer.r1 && box.r2 <= outer.r2 && box.c1 >= outer.c1 && box.c2 <= outer.c2;
  }

  function overlaps(a, b) {
    return a.r1 <= b.r2 && b.r1 <= a.r2 && a.c1 <= b.c2 && b.c1 <= a.c2;
  }

  function target(Api, value, label, context) {
    if (value === 'sel') {
      if (!core.pin) fail('scope', 'There is no pinned selection: ask the user to select the cells again');
      return {ws: findSheet(Api, core.pin.sheet), sheet: core.pin.sheet, box: core.pin.box, pinned: true};
    }
    var parsed = parseRange(value, label);
    var ws = findSheet(Api, parsed.sheet);
    var spot = {ws: ws, sheet: ws.GetName(), box: parsed.box};
    if (context && context.pin) {
      var pin = core.pin;
      if (!pin || pin.sheet !== spot.sheet || !inside(spot.box, pin.box)) fail('scope', full(spot.sheet, spot.box) + ' is outside the selection this request is limited to (' + full(pin.sheet, pin.box) + ')');
    }
    return spot;
  }

  function rangeArg(Api, args, name, context) {
    var value = read.string(args, name, {required: true, max: 200});
    return target(Api, value, name, context);
  }

  function rangeOf(spot, box) {
    return spot.ws.GetRange(a1(box || spot.box));
  }

  function usedBox(ws) {
    var used = ws.GetUsedRange();
    var address = used ? used.GetAddress(false, false, 'xlA1', false) : '';
    if (!address) return null;
    var parsed = parseRange(address, 'used range');
    var value = parsed.box.r1 === parsed.box.r2 && parsed.box.c1 === parsed.box.c2 ? used.GetValue() : 1;
    return value === '' || value === null ? null : parsed.box;
  }

  function clamp(box, used, rows, columns) {
    if (!used) return null;
    var out = {r1: Math.max(box.r1, box.r1 === 0 && box.r2 === MAX_ROW ? used.r1 : box.r1), c1: Math.max(box.c1, box.c1 === 0 && box.c2 === MAX_COL ? used.c1 : box.c1)};
    out.r2 = Math.min(box.r2, Math.max(used.r2, out.r1));
    out.c2 = Math.min(box.c2, Math.max(used.c2, out.c1));
    if (out.r1 > out.r2 || out.c1 > out.c2) return null;
    var cut = {rows: false, columns: false};
    if (rows && out.r2 - out.r1 + 1 > rows) {
      out.r2 = out.r1 + rows - 1;
      cut.rows = true;
    }
    if (columns && out.c2 - out.c1 + 1 > columns) {
      out.c2 = out.c1 + columns - 1;
      cut.columns = true;
    }
    out.cut = cut;
    return out;
  }

  function grid(value) {
    if (!Array.isArray(value)) return [[value]];
    if (!value.length) return [];
    return Array.isArray(value[0]) ? value : [value];
  }

  function number(value) {
    return Math.abs(value) >= 1e15 || value === 0 ? String(value) : String(Number(value.toPrecision(12)));
  }

  function shown(value, text) {
    if (value === null || value === undefined || value === '') return '';
    if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE';
    if (typeof value === 'number') return text && DISPLAY.test(text) ? String(text) : number(value);
    return String(value);
  }

  function cellText(value) {
    return clip(String(value).replace(/[\t\r\n]+/g, ' '), CELL_CHARS);
  }

  function readGrid(ws, box, what) {
    var range = ws.GetRange(a1(box));
    if (what === 'formulas') return grid(range.GetFormula());
    var values = grid(range.GetValue());
    var texts = grid(range.GetText());
    return values.map(function (row, r) {
      return row.map(function (value, c) {
        return shown(value, texts[r] && texts[r][c]);
      });
    });
  }

  function tsv(rows, box, budget) {
    var head = [''];
    for (var c = box.c1; c <= box.c2; c++) head.push(columnName(c));
    var lines = [head.join('\t')];
    var size = lines[0].length;
    var shownRows = 0;
    for (var r = 0; r < rows.length; r++) {
      var line = [String(box.r1 + r + 1)].concat(rows[r].map(cellText)).join('\t');
      if (budget && size + line.length + 1 > budget) break;
      lines.push(line);
      size += line.length + 1;
      shownRows++;
    }
    return {text: lines.join('\n'), rows: shownRows};
  }

  var prints = [];

  function contentOf(ws, box) {
    return grid(ws.GetRange(a1(box)).GetFormula()).map(function (row) {
      return row.join('\t');
    }).join('\n');
  }

  function remember(sheet, box, content) {
    prints = prints.filter(function (item) {
      return !(item.sheet === sheet && overlaps(item.box, box));
    });
    prints.push({sheet: sheet, box: {r1: box.r1, r2: box.r2, c1: box.c1, c2: box.c2}, hash: core.hash(content)});
    if (prints.length > PRINTS) prints.shift();
  }

  function checkFresh(spot) {
    prints.forEach(function (item) {
      if (item.sheet !== spot.sheet || !overlaps(item.box, spot.box)) return;
      if (core.hash(contentOf(spot.ws, item.box)) !== item.hash) {
        fail('stale', full(item.sheet, item.box) + ' changed since it was read: read it again before changing it');
      }
    });
    if (spot.pinned && core.pin && core.pin.hash && core.hash(contentOf(spot.ws, core.pin.box)) !== core.pin.hash) {
      fail('stale', 'The pinned selection changed since it was pinned: ask the user to select it again');
    }
  }

  function refresh(spot) {
    prints.forEach(function (item) {
      if (item.sheet === spot.sheet && overlaps(item.box, spot.box)) item.hash = core.hash(contentOf(spot.ws, item.box));
    });
    if (core.pin && core.pin.sheet === spot.sheet && overlaps(core.pin.box, spot.box)) core.pin.hash = core.hash(contentOf(spot.ws, core.pin.box));
  }

  function forgetSheet(sheet) {
    prints = prints.filter(function (item) {
      return item.sheet !== sheet;
    });
  }

  function cellsIn(box) {
    return (box.r2 - box.r1 + 1) * (box.c2 - box.c1 + 1);
  }

  function capCells(box, what) {
    if (box && cellsIn(box) > CELL_WRITES) fail('invalid', 'That is ' + cellsIn(box) + ' cells, too many for ' + what + ' in one step: work on at most ' + CELL_WRITES + ' cells at a time');
  }

  function capArea(spot, what) {
    var whole = spot.box.r2 === MAX_ROW || spot.box.c2 === MAX_COL;
    var used = whole ? usedBox(spot.ws) : null;
    capCells(whole ? used && clamp(spot.box, used, 0, 0) : spot.box, what);
  }

  function reading(body) {
    return core.script(function (Api) {
      return body(Api);
    }, false);
  }

  function mark() {
    return host.historyGroup ? host.historyGroup() : null;
  }

  var editableName = null;

  function engineEditable() {
    if (editableName === null) {
      var found = /!this\.([\w$]+)\(\)&&!this\.([\w$]+)\(\)/.exec(String(api.asc_addComment));
      editableName = found && typeof api[found[1]] === 'function' ? found[1] : '';
    }
    return editableName ? !!api[editableName]() : false;
  }

  function rolledBack(done) {
    var group = done ? done() : null;
    return !!done && (!group || group.to <= group.from) && !engineEditable();
  }

  function write(prepare) {
    var whole = mark();
    var steps = null;
    var result;
    function run(index) {
      var done = mark();
      return core
        .script(function (Api) {
          var step;
          if (!steps) {
            var apply = prepare(Api);
            steps = typeof apply === 'function' ? [apply] : apply;
          }
          step = steps[index];
          try {
            return step(Api);
          } catch (error) {
            throw core.partial(error);
          }
        }, true)
        .then(function (value) {
          if (!(value && value.point === false) && rolledBack(done)) {
            throw core.partial(new core.Failure('locked', 'The editor rolled the change back because the sheet cannot be changed right now.'));
          }
          result = value;
          return index + 1 < steps.length ? run(index + 1) : result;
        });
    }
    return core.transaction(function () {
      return run(0);
    }).then(function (value) {
      if (whole) whole();
      return value;
    });
  }

  function chunks(box) {
    var width = box.c2 - box.c1 + 1;
    var rows = Math.max(1, Math.floor(CHUNK_CELLS / width));
    var out = [];
    for (var r = box.r1; r <= box.r2; r += rows) out.push({r1: r, r2: Math.min(box.r2, r + rows - 1), c1: box.c1, c2: box.c2});
    return out;
  }

  function colour(Api, value) {
    return Api.CreateColorFromRGB(value.r, value.g, value.b);
  }

  function hexColour(Api, hex) {
    var value = String(hex).replace('#', '');
    return Api.CreateColorFromRGB(parseInt(value.slice(0, 2), 16), parseInt(value.slice(2, 4), 16), parseInt(value.slice(4, 6), 16));
  }

  function checkFormula(text, label) {
    if (DENIED.test(text)) fail('invalid', label + ' uses a function the assistant may not write (links, web or external calls)');
  }

  function errorsIn(rows, box) {
    var found = [];
    rows.forEach(function (row, r) {
      row.forEach(function (value, c) {
        if (typeof value === 'string' && ERRORS[value] && found.length < 10) found.push(columnName(box.c1 + c) + (box.r1 + r + 1) + ' ' + value + ' (' + ERRORS[value] + ')');
      });
    });
    return found;
  }

  function preview(rows, box, limit) {
    var out = [];
    for (var r = 0; r < rows.length && out.length < limit; r++) {
      for (var c = 0; c < rows[r].length && out.length < limit; c++) {
        out.push(columnName(box.c1 + c) + (box.r1 + r + 1) + '=' + cellText(rows[r][c] === '' ? '(empty)' : rows[r][c]));
      }
    }
    var total = rows.length * (rows[0] ? rows[0].length : 0);
    return out.join(' · ') + (total > out.length ? ' · …' : '');
  }

  function readBack(sheet, box) {
    return reading(function (Api) {
      var ws = findSheet(Api, sheet);
      var shownBox = {r1: box.r1, c1: box.c1, r2: Math.min(box.r2, box.r1 + 19), c2: Math.min(box.c2, box.c1 + 9)};
      var rows = readGrid(ws, shownBox, 'values');
      var raw = grid(ws.GetRange(a1(shownBox)).GetValue());
      return {rows: rows, errors: errorsIn(raw, shownBox)};
    });
  }

  function typeOf(value, text) {
    if (value === '' || value === null || value === undefined) return 'empty';
    if (typeof value === 'boolean') return 'boolean';
    if (typeof value === 'number') return text && /\d[-\/.]\d+[-\/.]\d|\d:\d/.test(text) ? 'date' : text && /%/.test(text) ? 'percent' : 'number';
    if (typeof value === 'string' && ERRORS[value]) return 'error';
    return 'text';
  }

  function profile(Api, ws, rowsWanted, budget) {
    var name = ws.GetName();
    var used = usedBox(ws);
    if (!used) return {text: '## ' + name + ' · empty sheet', used: null};
    var rowCount = used.r2 - used.r1 + 1;
    var columnCount = used.c2 - used.c1 + 1;
    var box = clamp(used, used, rowsWanted, READ_COLUMNS);
    var range = ws.GetRange(a1(box));
    var values = grid(range.GetValue());
    var texts = grid(range.GetText());
    var formulas = grid(range.GetFormula());
    var header = values[0] && values[0].every(function (value) {
      return typeof value === 'string';
    }) && values.length > 1 && values[0].some(function (value) {
      return value !== '';
    });
    var columns = [];
    for (var c = 0; c <= box.c2 - box.c1; c++) {
      var kinds = {};
      var withFormula = false;
      for (var r = header ? 1 : 0; r < values.length; r++) {
        var kind = typeOf(values[r][c], texts[r] && texts[r][c]);
        if (kind !== 'empty') kinds[kind] = (kinds[kind] || 0) + 1;
        if (String(formulas[r][c]).charAt(0) === '=') withFormula = true;
      }
      var found = Object.keys(kinds);
      var label = found.length === 0 ? 'empty' : found.length === 1 ? found[0] : found.sort(function (a, b) {
        return kinds[b] - kinds[a];
      })[0] + ' (mixed)';
      columns.push(columnName(box.c1 + c) + (header ? ' "' + cellText(values[0][c]) + '"' : '') + ' ' + label + (withFormula ? ', formulas' : ''));
    }
    var lines = [
      '## ' + name + ' · used ' + a1(used) + ' · ' + rowCount + ' row' + (rowCount === 1 ? '' : 's') + ' × ' + columnCount + ' column' + (columnCount === 1 ? '' : 's') + (header ? ' · header row ' + (used.r1 + 1) : ''),
      'Columns: ' + columns.join(' · ') + (box.cut.columns ? ' · … ' + (columnCount - READ_COLUMNS) + ' more columns' : ''),
    ];
    var head = lines.join('\n');
    var shownRows = values.map(function (row, r) {
      return row.map(function (value, c) {
        return shown(value, texts[r] && texts[r][c]);
      });
    });
    var table = tsv(shownRows, box, Math.max(200, budget - head.length - 120));
    var more = rowCount - table.rows;
    var tail = more > 0 ? '\n… ' + more + ' more row' + (more === 1 ? '' : 's') + ': read them with get_range.' : '';
    return {text: head + '\nRows ' + (box.r1 + 1) + '–' + (box.r1 + table.rows) + ' (TSV, the first field is the row number):\n' + table.text + tail, used: used};
  }

  function sheetList(Api) {
    return Api.GetSheets().map(function (ws) {
      var used = usedBox(ws);
      return ws.GetName() + ' (' + (used ? a1(used) : 'empty') + ')';
    });
  }

  function statsOf(Api, ws, box) {
    var fn = Api.GetWorksheetFunction();
    var range = ws.GetRange(a1(box));
    var numbers = fn.COUNT(range);
    var filled = fn.COUNTA(range);
    var out = {filled: filled, numbers: numbers};
    if (numbers > 0) {
      out.sum = fn.SUM(range);
      out.average = typeof out.sum === 'number' ? out.sum / numbers : fn.AVERAGE(range);
      out.min = fn.MIN(range);
      out.max = fn.MAX(range);
    }
    return out;
  }

  function statsText(stats) {
    var parts = [stats.filled + ' filled', stats.numbers + ' numbers'];
    if (stats.numbers > 0) {
      parts.push('sum ' + number(stats.sum), 'average ' + number(stats.average), 'min ' + number(stats.min), 'max ' + number(stats.max));
    }
    return parts.join(' · ');
  }

  function writtenText(verb, sheet, box, back, count) {
    var text = verb + ' ' + full(sheet, box) + '. Now: ' + preview(back.rows, box, 12) + '.';
    if (back.errors.length) text += ' Errors: ' + back.errors.join('; ') + '.';
    return {text: text, count: count, changed: [full(sheet, box)]};
  }

  function valuesArg(args) {
    var rows = read.list(args, 'values', {required: true, max: 500});
    var width = 0;
    var cells = rows.map(function (row, r) {
      if (!Array.isArray(row) || !row.length) fail('invalid', 'values[' + r + '] must be a non-empty list');
      if (row.length > 50) fail('invalid', 'values[' + r + '] has more than 50 cells');
      width = Math.max(width, row.length);
      return row.map(function (value, c) {
        if (value === null || value === undefined) return '';
        if (typeof value === 'number' || typeof value === 'boolean') return value;
        if (typeof value !== 'string') fail('invalid', 'values[' + r + '][' + c + '] must be text, a number, true/false or null');
        if (value.length > 5000) fail('invalid', 'values[' + r + '][' + c + '] is too long');
        if (value.charAt(0) === '=') checkFormula(value, 'values[' + r + '][' + c + ']');
        return value;
      });
    });
    return cells.map(function (row) {
      while (row.length < width) row.push('');
      return row;
    });
  }

  function bordersOn(Api, range, kind) {
    var line = kind === 'none' ? 'None' : 'Thin';
    var color = hexColour(Api, palette.line || '#171717');
    var sides = kind === 'outer' ? ['Top', 'Bottom', 'Left', 'Right'] : ['Top', 'Bottom', 'Left', 'Right', 'InsideHorizontal', 'InsideVertical'];
    sides.forEach(function (side) {
      range.SetBorders(side, line, color);
    });
  }

  function ruleArg(args) {
    var rule = read.object(args.rule, 'rule');
    var type = read.choice(rule, 'type', ['greater_than', 'less_than', 'between', 'equal', 'negative', 'positive', 'text_contains', 'duplicate', 'top', 'bottom', 'color_scale', 'data_bar'], {required: true});
    var value = rule.value;
    var value2 = rule.value2;
    if (value !== undefined && typeof value !== 'number' && typeof value !== 'string') fail('invalid', 'rule.value must be a number or text');
    if (value2 !== undefined && typeof value2 !== 'number' && typeof value2 !== 'string') fail('invalid', 'rule.value2 must be a number or text');
    if (typeof value === 'string' && value.length > 200) fail('invalid', 'rule.value is too long');
    if (['greater_than', 'less_than', 'equal', 'text_contains'].indexOf(type) >= 0 && (value === undefined || value === '')) fail('invalid', 'rule.value is required for ' + type);
    if (type === 'between' && (value === undefined || value2 === undefined)) fail('invalid', 'rule.value and rule.value2 are required for between');
    if ((type === 'top' || type === 'bottom') && value !== undefined && !(typeof value === 'number' && value >= 1 && value <= 1000 && Math.floor(value) === value)) fail('invalid', 'rule.value must be a whole number of items for ' + type);
    [value, value2].forEach(function (item) {
      if (typeof item === 'string' && item.charAt(0) === '=') checkFormula(item, 'rule.value');
    });
    return {type: type, value: value, value2: value2, color: read.colour(rule, 'color'), fill: read.colour(rule, 'fill')};
  }

  function applyRule(Api, range, rule) {
    var conditions = range.GetFormatConditions();
    var made;
    var tone = rule.type === 'negative' || rule.type === 'less_than' || rule.type === 'bottom' ? HIGHLIGHT.bad : HIGHLIGHT.good;
    switch (rule.type) {
      case 'greater_than':
        made = conditions.Add('xlCellValue', 'xlGreater', rule.value);
        break;
      case 'less_than':
        made = conditions.Add('xlCellValue', 'xlLess', rule.value);
        break;
      case 'between':
        made = conditions.Add('xlCellValue', 'xlBetween', rule.value, rule.value2);
        break;
      case 'equal':
        made = conditions.Add('xlCellValue', 'xlEqual', rule.value);
        break;
      case 'negative':
        made = conditions.Add('xlCellValue', 'xlLess', 0);
        break;
      case 'positive':
        made = conditions.Add('xlCellValue', 'xlGreater', 0);
        break;
      case 'text_contains':
        made = conditions.Add('xlTextString', 'xlContains', String(rule.value));
        break;
      case 'duplicate':
        made = conditions.AddUniqueValues();
        if (made && made.SetDupeUnique) made.SetDupeUnique('xlDuplicate');
        break;
      case 'top':
      case 'bottom':
        made = conditions.AddTop10();
        if (made) {
          made.SetTopBottom(rule.type === 'top' ? 'xlTop10Top' : 'xlTop10Bottom');
          made.SetRank(rule.value || 10);
        }
        break;
      case 'color_scale': {
        made = conditions.AddColorScale(3);
        var scale = palette.conditional && palette.conditional.scale;
        var criteria = made && made.GetColorScaleCriteria ? made.GetColorScaleCriteria() : null;
        if (scale && criteria && criteria.length === 3) {
          [scale.low, scale.mid, scale.high].forEach(function (hex, index) {
            criteria[index].SetColor(hexColour(Api, hex));
          });
        }
        return made;
      }
      case 'data_bar': {
        made = conditions.AddDatabar();
        var bar = rule.fill ? rule.fill.hex : ((palette.conditional && palette.conditional.bars) || [])[1] || '#05AB58';
        if (made && made.SetBarColor) made.SetBarColor(hexColour(Api, bar));
        return made;
      }
    }
    if (!made) return made;
    made.SetFillColor(rule.fill ? colour(Api, rule.fill) : hexColour(Api, tone[1]));
    var font = made.GetFont ? made.GetFont() : null;
    if (font) font.SetColor(rule.color ? colour(Api, rule.color) : hexColour(Api, tone[0]));
    return made;
  }

  function headerNames(ws, box) {
    return grid(ws.GetRange(a1({r1: box.r1, r2: box.r1, c1: box.c1, c2: box.c2})).GetValue())[0].map(function (value) {
      return String(value == null ? '' : value);
    });
  }

  function fieldIn(names, field, label) {
    var lower = String(field).toLowerCase();
    var index = names.map(function (name) {
      return name.toLowerCase();
    }).indexOf(lower);
    if (index < 0) fail('invalid', label + ' "' + clip(field, 60) + '" is not a header of the source. Headers: ' + names.filter(Boolean).join(', '));
    return names[index];
  }

  function sortKey(spot, by, index) {
    read.object(by, 'by[' + index + ']');
    var order = read.choice(by, 'order', ['asc', 'desc'], {required: true});
    var column = by.column;
    var at;
    if (typeof column === 'number' && Math.floor(column) === column && column >= 1) at = spot.box.c1 + column - 1;
    else if (typeof column === 'string' && /^[A-Za-z]{1,3}$/.test(column)) at = columnIndex(column);
    else fail('invalid', 'by[' + index + '].column must be a column letter or a position in the range (1 = first)');
    if (at < spot.box.c1 || at > spot.box.c2) fail('invalid', 'by[' + index + '].column is outside ' + full(spot.sheet, spot.box));
    return {cell: columnName(at) + (spot.box.r1 + 1), order: order === 'asc' ? 'xlAscending' : 'xlDescending'};
  }

  function newSheetName(Api, name, label) {
    if (/[\[\]:*?\/\\]/.test(name) || name.length > 31) fail('invalid', label + ' cannot contain [ ] : * ? / \\ and is at most 31 characters');
    var lower = name.toLowerCase();
    if (Api.GetSheets().some(function (ws) {
      return ws.GetName().toLowerCase() === lower;
    })) fail('invalid', 'A sheet named "' + name + '" already exists');
    return name;
  }

  function structural(args, axis, insert) {
    var at = read.integer(args, 'at', {required: true, min: 1, max: axis === 'rows' ? MAX_ROW + 1 : MAX_COL + 1});
    var count = read.integer(args, 'count', {required: true, min: 1, max: axis === 'rows' ? 1000 : 100});
    var last = at + count - 1;
    if (last > (axis === 'rows' ? MAX_ROW + 1 : MAX_COL + 1)) fail('invalid', 'The ' + axis + ' run past the end of the sheet');
    return write(function (Api) {
      var ws = sheetArg(Api, args);
      var name = ws.GetName();
      var used = usedBox(ws);
      var moved = !used ? 0 : axis === 'rows' ? Math.max(0, used.r2 - (at - 1) + 1) * (used.c2 - used.c1 + 1) : Math.max(0, used.c2 - (at - 1) + 1) * (used.r2 - used.r1 + 1);
      if (moved > CELL_SHIFTS) fail('invalid', 'This would move ' + moved + ' cells of ' + name + ' and freeze the editor for a long time: ask the user to do it, or work closer to the end of the data');
      var ref = axis === 'rows' ? at + ':' + last : columnName(at - 1) + ':' + columnName(last - 1);
      var shift = insert ? (axis === 'rows' ? 'down' : 'right') : (axis === 'rows' ? 'up' : 'left');
      return function () {
        var range = ws.GetRange(ref);
        if (insert) range.Insert(shift);
        else range.Delete(shift);
        forgetSheet(name);
        if (core.pin && core.pin.sheet === name) core.pin.hash = null;
        var noun = axis === 'rows' ? (count === 1 ? 'row' : 'rows') : count === 1 ? 'column' : 'columns';
        var where = axis === 'rows' ? 'row ' + at : 'column ' + columnName(at - 1);
        var text = (insert ? 'Inserted ' + count + ' ' + noun + ' at ' + where + ' of ' + name + '; the cells below or to the right moved.' : 'Deleted ' + noun + ' ' + ref + ' of ' + name + '; the cells below or to the right moved back.') + ' Read again before using earlier addresses.';
        var used = usedBox(ws);
        return {text: text + ' Used range now ' + (used ? a1(used) : 'empty') + '.', count: count, changed: [quoteSheet(name) + '!' + ref]};
      };
    });
  }

  core.extraAccess = function () {
    var session = window.DocsSession || {};
    if (state.viewMode) return 'view';
    return session.canEdit ? 'edit' : 'view';
  };

  var state = {viewMode: false, editing: false};
  if (typeof api.asc_getCellEditMode !== 'function') {
    api.asc_getCellEditMode = function () {
      return state.editing;
    };
  }
  var setViewMode = api.asc_setViewMode;
  if (typeof setViewMode === 'function') {
    api.asc_setViewMode = function (value) {
      state.viewMode = !!value;
      return setViewMode.apply(this, arguments);
    };
  }

  // Chart text colours go through commands that act on the selection, so the chart is selected while styled.
  function styleChart(Api, ws, chart) {
    var sheet = Api.GetActiveSheet();
    var cells = Api.GetSelection();
    var moved = sheet.GetName() !== ws.GetName();
    if (moved) ws.SetActive();
    chart.Select();
    var selected = typeof api.asc_getSelectedDrawingObjectsCount === 'function' && api.asc_getSelectedDrawingObjectsCount() === 1;
    try {
      window.DocsCharts.modernize(chart, {recorded: selected});
    } finally {
      if (moved) sheet.SetActive();
      if (cells) cells.Select();
    }
  }

  function blankValue(value) {
    return value === '' || value === null || value === undefined;
  }

  function headerArg(args, values) {
    if (read.has(args, 'header')) return read.bool(args, 'header', false);
    return values.length > 1 && values[0].every(function (value) {
      return typeof value === 'string';
    }) && values[0].some(function (value) {
      return value !== '';
    });
  }

  function columnsArg(args, spot, box, names) {
    var list = read.list(args, 'columns', {max: READ_COLUMNS});
    if (!list || !list.length) return null;
    return list.map(function (column, index) {
      var label = 'columns[' + index + ']';
      var at = -1;
      if (typeof column === 'number' && Math.floor(column) === column && column >= 1) {
        at = box.c1 + column - 1;
      } else if (typeof column === 'string') {
        var lower = column.replace(/^\s+|\s+$/g, '').toLowerCase();
        var found = names ? names.map(function (name) {
          return name.toLowerCase();
        }).indexOf(lower) : -1;
        if (found >= 0) at = box.c1 + found;
        else if (/^[A-Za-z]{1,3}$/.test(column)) at = columnIndex(column);
        else if (names) fieldIn(names, column, label);
      }
      if (at < 0) fail('invalid', label + ' must be a column letter, a position in the range (1 = first) or a header of the range');
      if (at < box.c1 || at > box.c2) fail('invalid', label + ' is outside ' + full(spot.sheet, box));
      return at;
    });
  }

  function columnsLabel(columns) {
    var contiguous = columns.every(function (column, index) {
      return !index || column === columns[index - 1] + 1;
    });
    return contiguous && columns.length > 2 ? columnName(columns[0]) + '–' + columnName(columns[columns.length - 1]) : columns.map(columnName).join(', ');
  }

  // Values compare exactly, case and spaces included; an empty row is never a duplicate.
  function duplicateRows(Api, args, spot, box) {
    if (cellsIn(box) > CELL_SHIFTS) fail('invalid', 'That is ' + cellsIn(box) + ' cells: work on at most ' + CELL_SHIFTS + ' cells at a time');
    var values = grid(spot.ws.GetRange(a1(box)).GetValue());
    var header = headerArg(args, values);
    var names = header ? values[0].map(function (value) {
      return String(blankValue(value) ? '' : value);
    }) : null;
    var keys = columnsArg(args, spot, box, names);
    if (!keys) {
      keys = [];
      for (var c = box.c1; c <= box.c2; c++) keys.push(c);
    }
    var seen = Object.create(null);
    var out = {header: header, keys: keys, rows: [], firsts: [], empty: [], distinct: 0, body: values.length - (header ? 1 : 0)};
    for (var r = header ? 1 : 0; r < values.length; r++) {
      var row = values[r];
      if (row.every(blankValue)) {
        out.empty.push(box.r1 + r);
        continue;
      }
      var key = JSON.stringify(keys.map(function (column) {
        var value = row[column - box.c1];
        return blankValue(value) ? '' : value;
      }));
      if (key in seen) {
        out.rows.push(box.r1 + r);
        out.firsts.push(seen[key]);
      } else {
        seen[key] = box.r1 + r;
        out.distinct++;
      }
    }
    return out;
  }

  function duplicateSummary(found) {
    return found.rows.length + ' duplicate row' + (found.rows.length === 1 ? '' : 's') + ' (each equal to an earlier row), ' + found.distinct + ' distinct row' + (found.distinct === 1 ? '' : 's') + ', ' + found.empty.length + ' empty row' + (found.empty.length === 1 ? '' : 's') + ' (not duplicates)';
  }

  function rowList(rows, limit) {
    return rows.slice(0, limit).map(function (row) {
      return row + 1;
    }).join(', ') + (rows.length > limit ? ', … (' + rows.length + ' in all)' : '');
  }

  function deleteRows(ws, box, rows) {
    var sorted = rows.slice().sort(function (a, b) {
      return a - b;
    });
    for (var i = sorted.length - 1; i >= 0; ) {
      var end = sorted[i];
      var start = end;
      while (i - 1 >= 0 && sorted[i - 1] === start - 1) {
        i--;
        start--;
      }
      i--;
      ws.GetRange(a1({r1: start, r2: end, c1: box.c1, c2: box.c2})).Delete('up');
    }
  }

  // calculate evaluates through the engine's worksheet functions, so it answers without writing a cell.
  var CALC_TOKENS = [
    ['string', /"(?:[^"]|"")*"/g],
    ['ref', /(?:'(?:[^']|'')+'|[A-Za-z_À-ɏ][\w.À-ɏ]*)!\$?[A-Za-z]{0,3}\$?\d{0,7}(?::\$?[A-Za-z]{0,3}\$?\d{0,7})?(?![\w(])/g],
    ['ref', /(?:\$?[A-Za-z]{1,3}\$?\d{1,7}(?::\$?[A-Za-z]{1,3}\$?\d{1,7})?|\$?[A-Za-z]{1,3}:\$?[A-Za-z]{1,3}|\$?\d{1,7}:\$?\d{1,7})(?![\w(.])/g],
    ['number', /(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/g],
    ['bool', /(?:TRUE|FALSE)(?![\w(.])/gi],
    ['name', /[A-Za-z_][\w.]*(?=\s*\()/g],
    ['op', /<=|>=|<>|[-+*\/^&=<>%(),;]/g],
  ];
  var CALC_DEPTH = 60;
  var COMPARE = ['=', '<>', '<', '>', '<=', '>='];

  function calcTokens(text) {
    var tokens = [];
    var at = 0;
    while (at < text.length) {
      if (/\s/.test(text.charAt(at))) {
        at++;
        continue;
      }
      var hit = null;
      for (var i = 0; i < CALC_TOKENS.length && !hit; i++) {
        var pattern = CALC_TOKENS[i][1];
        pattern.lastIndex = at;
        var match = pattern.exec(text);
        if (match && match.index === at) hit = {type: CALC_TOKENS[i][0], text: match[0]};
      }
      if (!hit) fail('invalid', 'formula: cannot read "' + clip(text.slice(at), 30) + '": use English function names, A1 references, numbers, "text" and + - * / ^ & = <> < > <= >=');
      tokens.push(hit);
      at += hit.text.length;
    }
    return tokens;
  }

  function calcParse(text) {
    var tokens = calcTokens(text);
    var at = 0;
    var depth = 0;
    function peek(value) {
      return tokens[at] && tokens[at].type === 'op' && tokens[at].text === value;
    }
    function take(value) {
      if (!peek(value)) fail('invalid', 'formula: "' + value + '" expected' + (tokens[at] ? ' before "' + tokens[at].text + '"' : ' at the end'));
      at++;
    }
    function binary(next, ops) {
      return function () {
        var node = next();
        while (tokens[at] && tokens[at].type === 'op' && ops.indexOf(tokens[at].text) >= 0) {
          var op = tokens[at++].text;
          node = {type: 'op', op: op, left: node, right: next()};
        }
        return node;
      };
    }
    function primary() {
      if (++depth > CALC_DEPTH) fail('invalid', 'formula: nested too deep');
      var token = tokens[at++];
      if (!token) fail('invalid', 'formula: ends too early');
      var node;
      if (token.type === 'number') node = {type: 'value', value: Number(token.text)};
      else if (token.type === 'string') node = {type: 'value', value: token.text.slice(1, -1).replace(/""/g, '"')};
      else if (token.type === 'bool') node = {type: 'value', value: token.text.toUpperCase() === 'TRUE'};
      else if (token.type === 'ref') node = {type: 'ref', text: token.text};
      else if (token.type === 'name') {
        take('(');
        var args = [];
        if (!peek(')')) {
          args.push(expression());
          while (peek(',') || peek(';')) {
            at++;
            args.push(expression());
          }
        }
        take(')');
        node = {type: 'call', name: token.text.toUpperCase(), args: args};
      } else if (token.text === '(') {
        node = expression();
        take(')');
      } else if (token.text === '-' || token.text === '+') {
        node = {type: 'unary', op: token.text, value: power()};
      } else {
        fail('invalid', 'formula: unexpected "' + token.text + '"');
      }
      while (peek('%')) {
        at++;
        node = {type: 'percent', value: node};
      }
      depth--;
      return node;
    }
    var power = binary(primary, ['^']);
    var product = binary(power, ['*', '/']);
    var sum = binary(product, ['+', '-']);
    var concat = binary(sum, ['&']);
    var expression = binary(concat, COMPARE);
    var tree = expression();
    if (at < tokens.length) fail('invalid', 'formula: unexpected "' + tokens[at].text + '"');
    return tree;
  }

  function calcError(value) {
    return value && typeof value === 'object' && value.error ? value : null;
  }

  function calcNumber(value) {
    if (calcError(value)) return value;
    if (typeof value === 'number') return value;
    if (typeof value === 'boolean') return value ? 1 : 0;
    if (blankValue(value)) return 0;
    var trimmed = String(value).replace(/^\s+|\s+$/g, '');
    return trimmed !== '' && isFinite(Number(trimmed)) ? Number(trimmed) : {error: '#VALUE!'};
  }

  function calcText(value) {
    if (typeof value === 'number') return number(value);
    if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE';
    return blankValue(value) ? '' : String(value);
  }

  function calcCompare(op, a, b) {
    var rank = function (value) {
      return typeof value === 'number' || blankValue(value) ? 0 : typeof value === 'string' ? 1 : 2;
    };
    var left = blankValue(a) ? (typeof b === 'string' ? '' : 0) : a;
    var right = blankValue(b) ? (typeof a === 'string' ? '' : 0) : b;
    var order = rank(left) - rank(right);
    if (!order) {
      if (typeof left === 'string') {
        left = left.toLowerCase();
        right = right.toLowerCase();
      }
      order = left < right ? -1 : left > right ? 1 : 0;
    }
    return {'=': order === 0, '<>': order !== 0, '<': order < 0, '>': order > 0, '<=': order <= 0, '>=': order >= 0}[op];
  }

  function calcOperate(op, a, b) {
    var failed = calcError(a) || calcError(b);
    if (failed) return failed;
    if (op === '&') return calcText(a) + calcText(b);
    if (COMPARE.indexOf(op) >= 0) return calcCompare(op, a, b);
    var x = calcNumber(a);
    var y = calcNumber(b);
    if (calcError(x)) return x;
    if (calcError(y)) return y;
    if (op === '/' && y === 0) return {error: '#DIV/0!'};
    var out = op === '+' ? x + y : op === '-' ? x - y : op === '*' ? x * y : op === '/' ? x / y : Math.pow(x, y);
    return isFinite(out) ? out : {error: '#NUM!'};
  }

  var CALC_ERRORS = {IFERROR: true, ISERROR: true, ISERR: true, ISNA: true, IFNA: true};

  function calcEvaluate(Api, node, sheet, asArgument) {
    if (node.type === 'value') return node.value;
    if (node.type === 'ref') {
      var parsed = parseRange(node.text, 'formula reference ' + node.text);
      var ws = findSheet(Api, parsed.sheet || sheet);
      var range = ws.GetRange(a1(parsed.box));
      if (asArgument) return range;
      if (parsed.box.r1 !== parsed.box.r2 || parsed.box.c1 !== parsed.box.c2) return {error: '#VALUE!'};
      var cell = range.GetValue();
      return typeof cell === 'string' && ERRORS[cell] ? {error: cell} : cell;
    }
    if (node.type === 'unary') {
      var inner = calcNumber(calcEvaluate(Api, node.value, sheet, false));
      return calcError(inner) || (node.op === '-' ? -inner : inner);
    }
    if (node.type === 'percent') {
      var base = calcNumber(calcEvaluate(Api, node.value, sheet, false));
      return calcError(base) || base / 100;
    }
    if (node.type === 'op') return calcOperate(node.op, calcEvaluate(Api, node.left, sheet, false), calcEvaluate(Api, node.right, sheet, false));
    var name = node.name;
    if (CALC_ERRORS[name]) {
      if (node.args.length < 1 || node.args.length > 2) fail('invalid', name + ': wrong number of arguments');
      var tried = calcEvaluate(Api, node.args[0], sheet, false);
      var error = calcError(tried);
      var na = !!error && error.error === '#N/A';
      if (name === 'ISERROR') return !!error;
      if (name === 'ISERR') return !!error && !na;
      if (name === 'ISNA') return na;
      if ((name === 'IFERROR' && error) || (name === 'IFNA' && na)) return node.args[1] ? calcEvaluate(Api, node.args[1], sheet, false) : 0;
      return tried;
    }
    var fn = Api.GetWorksheetFunction();
    var method = typeof fn[name] === 'function' ? fn[name] : fn[name.replace(/\./g, '_')];
    if (typeof method !== 'function') fail('invalid', name + ' is not available in calculate. For conditions use COUNTIFS, SUMIFS or AVERAGEIFS; array formulas (SUMPRODUCT, ranges in arithmetic) are not supported.');
    var args = [];
    for (var i = 0; i < node.args.length; i++) {
      var value = calcEvaluate(Api, node.args[i], sheet, true);
      if (calcError(value)) return value;
      args.push(value);
    }
    var result;
    try {
      result = method.apply(fn, args);
    } catch (thrown) {
      fail('invalid', name + ': ' + (/count/i.test(String(thrown && thrown.message)) ? 'wrong number of arguments' : clip(String((thrown && thrown.message) || thrown), 120)));
    }
    if (result === undefined || result === null) fail('invalid', name + ' could not be computed with these arguments');
    if (Array.isArray(result)) fail('invalid', name + ' returns several values here; calculate gives one value');
    return typeof result === 'string' && ERRORS[result] ? {error: result} : result;
  }

  function localReference(node) {
    if (node.type === 'ref') return node.text.indexOf('!') < 0;
    return [node.value, node.left, node.right].concat(node.args || []).some(function (child) {
      return child && typeof child === 'object' && child.type && localReference(child);
    });
  }

  function calcShown(value) {
    var error = calcError(value);
    if (error) return error.error + (ERRORS[error.error] ? ' (' + ERRORS[error.error] + ')' : '');
    if (typeof value === 'string') return '"' + clip(value, 500) + '"';
    return calcText(value);
  }

  core.tools({
    get_sheet_overview: {
      kind: 'read',
      run: function (args) {
        return reading(function (Api) {
          var ws = sheetArg(Api, args);
          var result = profile(Api, ws, SAMPLE_ROWS, core.LIMITS.read);
          var others = sheetList(Api).filter(function (item) {
            return item.indexOf(ws.GetName() + ' (') !== 0;
          });
          if (result.used) {
            var sample = {r1: result.used.r1, c1: result.used.c1, r2: Math.min(result.used.r2, result.used.r1 + SAMPLE_ROWS - 1), c2: Math.min(result.used.c2, result.used.c1 + READ_COLUMNS - 1)};
            remember(ws.GetName(), sample, contentOf(ws, sample));
          }
          return {text: result.text + (others.length ? '\nOther sheets: ' + others.join(' · ') : ''), count: 1};
        });
      },
    },

    get_range: {
      kind: 'read',
      run: function (args) {
        var what = read.choice(args, 'what', ['values', 'formulas'], {fallback: 'values'});
        return reading(function (Api) {
          var spot = rangeArg(Api, args, 'range');
          var box = clamp(spot.box, usedBox(spot.ws), READ_ROWS, READ_COLUMNS);
          if (!box) return {text: full(spot.sheet, spot.box) + ' is empty.', count: 0};
          var rows = readGrid(spot.ws, box, what);
          var table = tsv(rows, box, core.LIMITS.read);
          var readBox = {r1: box.r1, r2: box.r1 + Math.max(table.rows, 1) - 1, c1: box.c1, c2: box.c2};
          remember(spot.sheet, readBox, contentOf(spot.ws, readBox));
          var head = full(spot.sheet, readBox) + ' · ' + table.rows + ' row' + (table.rows === 1 ? '' : 's') + ' × ' + (box.c2 - box.c1 + 1) + ' column' + (box.c2 === box.c1 ? '' : 's') + ' · ' + what + ' (TSV, the first field is the row number):';
          var notes = [];
          var used = usedBox(spot.ws);
          var lastRow = Math.min(spot.box.r2, used ? used.r2 : spot.box.r2);
          if (readBox.r2 < lastRow) notes.push('… rows ' + (readBox.r2 + 2) + ' to ' + (lastRow + 1) + ' not shown: read ' + full(spot.sheet, {r1: readBox.r2 + 1, r2: lastRow, c1: box.c1, c2: box.c2}) + ' next.');
          if (box.cut.columns) notes.push('… only the first ' + READ_COLUMNS + ' columns are shown.');
          return {text: head + '\n' + table.text + (notes.length ? '\n' + notes.join('\n') : ''), count: table.rows * (box.c2 - box.c1 + 1)};
        });
      },
    },

    range_stats: {
      kind: 'read',
      run: function (args) {
        return reading(function (Api) {
          var spot = rangeArg(Api, args, 'range');
          var box = clamp(spot.box, usedBox(spot.ws), 0, READ_COLUMNS);
          if (!box) return {text: full(spot.sheet, spot.box) + ' is empty.', count: 0};
          var first = grid(spot.ws.GetRange(a1({r1: box.r1, r2: box.r1, c1: box.c1, c2: box.c2})).GetValue())[0];
          var second = box.r2 > box.r1 ? grid(spot.ws.GetRange(a1({r1: box.r1 + 1, r2: box.r1 + 1, c1: box.c1, c2: box.c2})).GetValue())[0] : [];
          var header = box.r2 > box.r1 && first.every(function (value) {
            return typeof value === 'string';
          }) && second.some(function (value) {
            return typeof value === 'number';
          });
          var body = {r1: header ? box.r1 + 1 : box.r1, r2: box.r2, c1: box.c1, c2: box.c2};
          var lines = [full(spot.sheet, body) + ' · ' + (body.r2 - body.r1 + 1) + ' rows × ' + (body.c2 - body.c1 + 1) + ' columns' + (header ? ' (header row ' + (box.r1 + 1) + ' left out)' : '')];
          for (var c = body.c1; c <= body.c2; c++) {
            var stats = statsOf(Api, spot.ws, {r1: body.r1, r2: body.r2, c1: c, c2: c});
            lines.push(columnName(c) + (header ? ' "' + cellText(first[c - box.c1]) + '"' : '') + ': ' + statsText(stats));
          }
          if (body.c2 > body.c1 && (body.r2 - body.r1 + 1) * (body.c2 - body.c1 + 1) <= 200000) lines.push('All: ' + statsText(statsOf(Api, spot.ws, body)));
          return {text: lines.join('\n'), count: body.c2 - body.c1 + 1};
        });
      },
    },

    calculate: {
      kind: 'read',
      run: function (args) {
        var formula = read.string(args, 'formula', {required: true, max: 2000}).replace(/^=\s*/, '');
        if (!formula) fail('invalid', 'formula must not be empty');
        checkFormula(formula, 'formula');
        var tree = calcParse(formula);
        return reading(function (Api) {
          var ws = sheetArg(Api, args);
          var value = calcEvaluate(Api, tree, ws.GetName(), false);
          return {text: '=' + formula + ' → ' + calcShown(value) + (localReference(tree) ? ' (references without a sheet are on ' + quoteSheet(ws.GetName()) + ')' : ''), count: 1};
        });
      },
    },

    find_duplicates: {
      kind: 'read',
      run: function (args) {
        return reading(function (Api) {
          var spot = rangeArg(Api, args, 'range');
          var box = clamp(spot.box, usedBox(spot.ws), 0, 0);
          if (!box) return {text: full(spot.sheet, spot.box) + ' is empty.', count: 0};
          var found = duplicateRows(Api, args, spot, box);
          var lines = [full(spot.sheet, box) + (found.header ? ' · header row ' + (box.r1 + 1) + ' left out' : '') + ' · compared on ' + columnsLabel(found.keys) + ', exact values.', duplicateSummary(found) + '.'];
          if (found.rows.length) {
            lines.push('Duplicates: ' + found.rows.slice(0, 20).map(function (row, index) {
              return 'row ' + (row + 1) + ' = row ' + (found.firsts[index] + 1);
            }).join(', ') + (found.rows.length > 20 ? ', … (' + found.rows.length + ' in all)' : '') + '.');
          }
          if (found.empty.length) lines.push('Empty rows: ' + rowList(found.empty, 20) + '.');
          if (found.rows.length) lines.push('remove_duplicates removes them in one step, keeping the first of each.');
          return {text: lines.join('\n'), count: found.rows.length};
        });
      },
    },

    remove_duplicates: {
      kind: 'write',
      run: function (args, context) {
        var empties = read.bool(args, 'empty_rows', false);
        return write(function (Api) {
          var spot = rangeArg(Api, args, 'range', context);
          var box = clamp(spot.box, usedBox(spot.ws), 0, 0);
          if (!box) fail('invalid', full(spot.sheet, spot.box) + ' is empty');
          var area = {ws: spot.ws, sheet: spot.sheet, box: {r1: box.r1, r2: box.r2, c1: box.c1, c2: box.c2}, pinned: spot.pinned};
          checkFresh(area);
          var found = duplicateRows(Api, args, spot, box);
          var gone = empties ? found.rows.concat(found.empty) : found.rows;
          var where = full(spot.sheet, box);
          var how = 'compared on ' + columnsLabel(found.keys) + ', exact values';
          var left = found.body - gone.length;
          var after = left + ' row' + (left === 1 ? '' : 's') + ' remain' + (left === 1 ? 's' : '') + (found.header ? ' under the header' : '') + ': ' + found.distinct + ' distinct, ' + (empties ? 0 : found.empty.length) + ' empty.';
          return function () {
            if (!gone.length) return {text: 'No duplicate rows in ' + where + ' (' + how + ')' + (empties ? ' and no empty rows' : '') + '; nothing was changed. ' + duplicateSummary(found) + '.', count: 0, point: false};
            deleteRows(spot.ws, box, gone);
            refresh(area);
            var parts = [];
            if (found.rows.length) parts.push(found.rows.length + ' duplicate row' + (found.rows.length === 1 ? '' : 's'));
            if (empties && found.empty.length) parts.push(found.empty.length + ' empty row' + (found.empty.length === 1 ? '' : 's'));
            return {
              text: 'Removed ' + parts.join(' and ') + ' from ' + where + (found.rows.length ? ', keeping the first of each (' + how + ')' : '') + '. ' + after + ' The rows below moved up: read the range again before using row numbers.',
              count: gone.length,
              changed: [where],
            };
          };
        });
      },
    },

    set_values: {
      kind: 'write',
      run: function (args, context) {
        var values = valuesArg(args);
        var where = null;
        return write(function (Api) {
          var spot = rangeArg(Api, args, 'range', context);
          var height = values.length;
          var width = values[0].length;
          var single = spot.box.r1 === spot.box.r2 && spot.box.c1 === spot.box.c2;
          var box = single ? {r1: spot.box.r1, c1: spot.box.c1, r2: spot.box.r1 + height - 1, c2: spot.box.c1 + width - 1} : spot.box;
          if (!single && (box.r2 - box.r1 + 1 !== height || box.c2 - box.c1 + 1 !== width)) {
            fail('invalid', full(spot.sheet, box) + ' is ' + (box.r2 - box.r1 + 1) + '×' + (box.c2 - box.c1 + 1) + ' but values is ' + height + '×' + width + ': give the top-left cell or a range of the same size');
          }
          if (box.r2 > MAX_ROW || box.c2 > MAX_COL) fail('invalid', 'The values run past the end of the sheet');
          if (context.pin && !inside(box, core.pin.box)) fail('scope', full(spot.sheet, box) + ' is outside the selection this request is limited to');
          var area = {ws: spot.ws, sheet: spot.sheet, box: box, pinned: spot.pinned};
          checkFresh(area);
          where = area;
          var parts = chunks(box);
          return parts.map(function (part, index) {
            return function (step) {
              var ws = findSheet(step, area.sheet);
              var slice = values.slice(part.r1 - box.r1, part.r2 - box.r1 + 1);
              if (ws.GetRange(a1(part)).SetValue(slice) === false) fail('invalid', 'The editor refused these values (check the formulas: English function names, commas between arguments).');
              if (index < parts.length - 1) return {count: 0};
              remember(area.sheet, box, contentOf(ws, box));
              refresh({ws: ws, sheet: area.sheet, box: box});
              return {count: height * width, steps: parts.length};
            };
          });
        }).then(function (result) {
          return readBack(where.sheet, where.box).then(function (back) {
            return writtenText('Wrote', where.sheet, where.box, back, result.count);
          });
        });
      },
    },

    set_formula: {
      kind: 'write',
      run: function (args, context) {
        var formula = read.string(args, 'formula', {required: true, max: 2000});
        if (formula.charAt(0) !== '=') fail('invalid', 'formula must start with =');
        checkFormula(formula, 'formula');
        var where = null;
        return write(function (Api) {
          var spot = rangeArg(Api, args, 'range', context);
          if (spot.box.r2 === MAX_ROW || spot.box.c2 === MAX_COL) fail('invalid', 'Give the formula range with its last row, such as E2:E200');
          capCells(spot.box, 'a formula fill');
          checkFresh(spot);
          where = spot;
          return function (step) {
            var ws = findSheet(step, spot.sheet);
            if (ws.GetRange(a1(spot.box)).SetValue(formula) === false) {
              fail('invalid', 'The editor refused the formula ' + clip(formula, 80) + ': check the syntax, use English function names and commas between arguments.');
            }
            remember(spot.sheet, spot.box, contentOf(ws, spot.box));
            refresh({ws: ws, sheet: spot.sheet, box: spot.box});
            return {count: cellsIn(spot.box)};
          };
        }).then(function (result) {
          return readBack(where.sheet, where.box).then(function (back) {
            return writtenText('Filled ' + clip(formula, 80) + ' into', where.sheet, where.box, back, result.count);
          });
        });
      },
    },

    insert_rows: {
      kind: 'write',
      run: function (args) {
        return structural(args, 'rows', true);
      },
    },

    insert_columns: {
      kind: 'write',
      run: function (args) {
        return structural(args, 'columns', true);
      },
    },

    delete_rows: {
      kind: 'write',
      run: function (args) {
        return structural(args, 'rows', false);
      },
    },

    delete_columns: {
      kind: 'write',
      run: function (args) {
        return structural(args, 'columns', false);
      },
    },

    format_cells: {
      kind: 'write',
      run: function (args, context) {
        var format = read.string(args, 'number_format', {max: 100});
        var bold = read.bool(args, 'bold');
        var italic = read.bool(args, 'italic');
        var color = read.colour(args, 'color');
        var fill = read.colour(args, 'fill');
        var align = read.choice(args, 'align', Object.keys(ALIGN));
        var borders = read.choice(args, 'borders', ['all', 'outer', 'none']);
        var wrap = read.bool(args, 'wrap');
        if ([format, bold, italic, color, fill, align, borders, wrap].every(function (value) {
          return value === undefined;
        })) fail('invalid', 'Give at least one of number_format, bold, italic, color, fill, align, borders, wrap');
        return write(function (Api) {
          var spot = rangeArg(Api, args, 'range', context);
          capArea(spot, 'formatting');
          var whole = spot.box.r2 === MAX_ROW || spot.box.c2 === MAX_COL;
          var parts = whole ? [spot.box] : chunks(spot.box);
          var said = [format && 'number format ' + format, bold !== undefined && (bold ? 'bold' : 'not bold'), italic !== undefined && (italic ? 'italic' : 'not italic'), color && 'text ' + '#' + color.hex, fill && 'fill #' + fill.hex, align && 'aligned ' + align, borders && 'borders ' + borders, wrap !== undefined && (wrap ? 'wrapped' : 'not wrapped')].filter(Boolean);
          return parts.map(function (part, index) {
            return function (step) {
              var ws = findSheet(step, spot.sheet);
              var range = ws.GetRange(a1(part));
              if (format) range.SetNumberFormat(format);
              if (bold !== undefined) range.SetBold(bold);
              if (italic !== undefined) range.SetItalic(italic);
              if (color) range.SetFontColor(colour(step, color));
              if (fill) range.SetFillColor(colour(step, fill));
              if (align) range.SetAlignHorizontal(ALIGN[align]);
              if (wrap !== undefined) range.SetWrap(wrap);
              if (index < parts.length - 1) return {count: 0};
              if (borders) bordersOn(step, ws.GetRange(a1(spot.box)), borders);
              return {text: 'Formatted ' + full(spot.sheet, spot.box) + ': ' + said.join(', ') + '.', count: 1, changed: [full(spot.sheet, spot.box)]};
            };
          });
        });
      },
    },

    format_as_table: {
      kind: 'write',
      run: function (args, context) {
        var header = read.bool(args, 'header', true);
        return write(function (Api) {
          var spot = rangeArg(Api, args, 'range', context);
          if (spot.box.r2 === spot.box.r1) fail('invalid', 'A table needs at least two rows');
          if (spot.box.r2 === MAX_ROW || spot.box.c2 === MAX_COL) fail('invalid', 'Give the table range with its last row and column, such as A1:D20');
          checkFresh(spot);
          return function () {
            var box = spot.box;
            if (!header) {
              rangeOf(spot, {r1: box.r1, r2: box.r1, c1: box.c1, c2: box.c2}).Insert('down');
              var names = [];
              for (var c = box.c1; c <= box.c2; c++) names.push('Column ' + (c - box.c1 + 1));
              rangeOf(spot, {r1: box.r1, r2: box.r1, c1: box.c1, c2: box.c2}).SetValue([names]);
              box = {r1: box.r1, r2: box.r2 + 1, c1: box.c1, c2: box.c2};
              forgetSheet(spot.sheet);
            }
            if (!spot.ws.FormatAsTable(a1(box))) fail('failed', 'The editor could not make a table there.');
            refresh({ws: spot.ws, sheet: spot.sheet, box: box});
            return {text: 'Formatted ' + full(spot.sheet, box) + ' as a table with a header row and filter buttons' + (header ? '' : ' (header row added above the data)') + '.', count: 1, changed: [full(spot.sheet, box)]};
          };
        });
      },
    },

    sort_range: {
      kind: 'write',
      run: function (args, context) {
        var by = read.list(args, 'by', {required: true, max: 3});
        var header = read.bool(args, 'header', false);
        var where = null;
        return write(function (Api) {
          var spot = rangeArg(Api, args, 'range', context);
          var box = clamp(spot.box, usedBox(spot.ws), 0, 0);
          if (!box) fail('invalid', full(spot.sheet, spot.box) + ' is empty');
          capCells(box, 'sorting');
          var keys = by.map(function (item, index) {
            return sortKey({sheet: spot.sheet, box: box}, item, index);
          });
          var area = {ws: spot.ws, sheet: spot.sheet, box: {r1: box.r1, r2: box.r2, c1: box.c1, c2: box.c2}, pinned: spot.pinned};
          checkFresh(area);
          where = area;
          return function () {
            var k = keys.concat([{}, {}]);
            spot.ws.GetRange(a1(area.box)).SetSort(k[0].cell, k[0].order, k[1].cell, k[1].order, k[2].cell, k[2].order, header ? 'xlYes' : 'xlNo');
            refresh(area);
            return {count: area.box.r2 - area.box.r1 + 1 - (header ? 1 : 0), keys: keys};
          };
        }).then(function (result) {
          return readBack(where.sheet, where.box).then(function (back) {
            var out = writtenText('Sorted', where.sheet, where.box, back, result.count);
            out.text = out.text.replace(/^Sorted (.*?)\. Now:/, 'Sorted $1 by ' + result.keys.map(function (key) {
              return key.cell.replace(/\d+$/, '') + (key.order === 'xlAscending' ? ' ascending' : ' descending');
            }).join(', ') + (header ? ', keeping the header row' : '') + '. Now:');
            return out;
          });
        });
      },
    },

    set_filter: {
      kind: 'write',
      run: function (args, context) {
        return write(function (Api) {
          var spot = rangeArg(Api, args, 'range', context);
          var existing = spot.ws.GetAutoFilter().GetRange();
          return function () {
            if (existing) {
              return {text: spot.sheet + ' already has filter buttons on ' + full(spot.sheet, parseRange(existing.GetAddress(false, false, 'xlA1', false), 'filter').box) + '; nothing was changed.', count: 0, point: false};
            }
            rangeOf(spot).SetAutoFilter();
            if (!spot.ws.GetAutoFilter().GetRange()) fail('failed', 'The editor could not add filter buttons there.');
            return {text: 'Added filter buttons to the header of ' + full(spot.sheet, spot.box) + '.', count: 1, changed: [full(spot.sheet, spot.box)]};
          };
        });
      },
    },

    conditional_format: {
      kind: 'write',
      run: function (args, context) {
        var rule = ruleArg(args);
        return write(function (Api) {
          var spot = rangeArg(Api, args, 'range', context);
          capArea(spot, 'conditional formatting');
          return function () {
            if (!applyRule(Api, rangeOf(spot), rule)) fail('failed', 'The editor could not add that rule.');
            var said = rule.type.replace(/_/g, ' ') + (rule.value !== undefined ? ' ' + rule.value : '') + (rule.value2 !== undefined ? ' and ' + rule.value2 : '');
            return {text: 'Added a conditional format (' + said + ') to ' + full(spot.sheet, spot.box) + '.', count: 1, changed: [full(spot.sheet, spot.box)]};
          };
        });
      },
    },

    data_validation: {
      kind: 'write',
      run: function (args, context) {
        var type = read.choice(args, 'type', ['list', 'number', 'date'], {required: true});
        var values = read.list(args, 'values', {max: 100, fallback: []});
        values.forEach(function (value, index) {
          if (typeof value !== 'string' || !value || value.length > 200) fail('invalid', 'values[' + index + '] must be non-empty text');
          if (/[,;]/.test(value)) fail('invalid', 'values[' + index + '] cannot contain a comma or a semicolon');
        });
        if (type === 'list' && !values.length) fail('invalid', 'values is required for a list');
        var bound = function (name) {
          if (!read.has(args, name)) return undefined;
          var value = args[name];
          if (typeof value === 'number' && isFinite(value)) return value;
          if (typeof value === 'string' && value.length <= 40 && value.charAt(0) !== '=') return value;
          fail('invalid', name + ' must be a number or a date text');
        };
        var min = bound('min');
        var max = bound('max');
        if (type !== 'list' && min === undefined && max === undefined) fail('invalid', 'Give min, max or both for a ' + type + ' rule');
        return write(function (Api) {
          var spot = rangeArg(Api, args, 'range', context);
          return function () {
            var validation = rangeOf(spot).GetValidation();
            validation.Delete();
            if (type === 'list') {
              validation.Add('xlValidateList', 'xlValidAlertStop', 'xlBetween', values.join(','));
            } else {
              var kind = type === 'date' ? 'xlValidateDate' : 'xlValidateDecimal';
              if (min !== undefined && max !== undefined) validation.Add(kind, 'xlValidAlertStop', 'xlBetween', min, max);
              else if (min !== undefined) validation.Add(kind, 'xlValidAlertStop', 'xlGreaterEqual', min);
              else validation.Add(kind, 'xlValidAlertStop', 'xlLessEqual', max);
            }
            var said = type === 'list' ? 'a dropdown (' + values.join(', ') + ')' : (type === 'date' ? 'dates' : 'numbers') + (min !== undefined ? ' from ' + min : '') + (max !== undefined ? ' up to ' + max : '');
            return {text: 'Cells ' + full(spot.sheet, spot.box) + ' now accept ' + said + '.', count: 1, changed: [full(spot.sheet, spot.box)]};
          };
        });
      },
    },

    create_chart: {
      kind: 'write',
      run: function (args, context) {
        var type = read.choice(args, 'type', Object.keys(CHARTS), {required: true});
        var title = read.string(args, 'title', {max: 200});
        return write(function (Api) {
          var spot = rangeArg(Api, args, 'range', context);
          var box = clamp(spot.box, usedBox(spot.ws), 0, 0);
          if (!box) fail('invalid', full(spot.sheet, spot.box) + ' is empty: a chart needs data');
          if ((box.r2 - box.r1 + 1) * (box.c2 - box.c1 + 1) > 50000) fail('invalid', 'The range is too large for a chart');
          if (!window.DocsCharts || typeof window.DocsCharts.modernize !== 'function') fail('failed', 'Charts are not available here');
          return function () {
            var rows = box.r2 - box.r1 + 1;
            var columns = box.c2 - box.c1 + 1;
            var source = quoteSheet(spot.sheet) + '!$' + columnName(box.c1) + '$' + (box.r1 + 1) + ':$' + columnName(box.c2) + '$' + (box.r2 + 1);
            var chart;
            try {
              chart = spot.ws.AddChart(source, columns > rows && rows <= 3, CHARTS[type], 2, CHART_SIZE.w * EMU_PER_MM, CHART_SIZE.h * EMU_PER_MM, box.c2 + 2, 0, box.r1, 0);
              if (chart && title) chart.SetTitle(title, 13);
              if (chart) styleChart(Api, spot.ws, chart);
            } catch (error) {
              if (error instanceof core.Failure) throw error;
              fail('failed', 'The editor could not draw a chart from ' + full(spot.sheet, box) + ' (internal error: ' + clip(String((error && error.message) || error), 120) + '). Nothing was kept. Do not call create_chart again with the same range: tell the user.');
            }
            if (!chart) fail('failed', 'The editor could not draw a chart from ' + full(spot.sheet, box) + '.');
            return {text: 'Added a ' + type + ' chart' + (title ? ' "' + clip(title, 80) + '"' : '') + ' of ' + full(spot.sheet, box) + ' on ' + spot.sheet + ', placed at column ' + columnName(box.c2 + 2) + ', row ' + (box.r1 + 1) + '. It follows the data.', count: 1, changed: [full(spot.sheet, box)]};
          };
        });
      },
    },

    create_pivot: {
      kind: 'write',
      run: function (args, context) {
        var rows = read.list(args, 'rows', {required: true, max: 5});
        var values = read.list(args, 'values', {required: true, max: 5});
        var columns = read.list(args, 'columns', {max: 3, fallback: []});
        rows.concat(columns).forEach(function (name, index) {
          if (typeof name !== 'string' || !name) fail('invalid', 'rows and columns must be header names (' + index + ')');
        });
        var specs = values.map(function (item, index) {
          read.object(item, 'values[' + index + ']');
          return {field: read.string(item, 'field', {required: true, max: 100}), summary: read.choice(item, 'summary', Object.keys(SUMMARIES), {fallback: 'sum'})};
        });
        var placed = null;
        return write(function (Api) {
          var spot = target(Api, read.string(args, 'source', {required: true, max: 200}), 'source', context);
          var box = clamp(spot.box, usedBox(spot.ws), 0, 0);
          if (!box || box.r2 === box.r1) fail('invalid', 'The source needs a header row and at least one row of data');
          var names = headerNames(spot.ws, box);
          var rowFields = rows.map(function (name) {
            return fieldIn(names, name, 'rows');
          });
          var columnFields = columns.map(function (name) {
            return fieldIn(names, name, 'columns');
          });
          var dataFields = specs.map(function (spec) {
            return {field: fieldIn(names, spec.field, 'values'), summary: spec.summary};
          });
          var sheetName = 'Pivot';
          for (var n = 2; Api.GetSheets().some(function (ws) {
            return ws.GetName().toLowerCase() === sheetName.toLowerCase();
          }); n++) sheetName = 'Pivot ' + n;
          return function () {
            var pivot = Api.InsertPivotNewWorksheet(spot.ws.GetRange(a1(box)), sheetName);
            if (!pivot) fail('failed', 'The editor could not create the pivot table.');
            pivot.AddFields({rows: rowFields, columns: columnFields});
            dataFields.forEach(function (item) {
              var field = pivot.AddDataField(item.field);
              if (field && item.summary !== 'sum') {
                field.SetFunction(SUMMARIES[item.summary]);
                field.SetName(SUMMARIES[item.summary] + ' of ' + item.field);
              }
            });
            placed = {sheet: pivot.GetParent().GetName(), name: pivot.GetName()};
            return {source: full(spot.sheet, box), rows: rowFields, columns: columnFields, data: dataFields};
          };
        }).then(function (made) {
          return reading(function (Api) {
            var ws = findSheet(Api, placed.sheet);
            var used = usedBox(ws);
            var box = used ? clamp(used, used, 15, 12) : null;
            var table = box ? tsv(readGrid(ws, box, 'values'), box, 3000).text : '(empty)';
            return {
              text: 'Created pivot table ' + placed.name + ' on the new sheet ' + placed.sheet + ' (now the active sheet) from ' + made.source + ': rows ' + made.rows.join(', ') + (made.columns.length ? ', columns ' + made.columns.join(', ') : '') + ', values ' + made.data.map(function (item) {
                return item.summary + ' of ' + item.field;
              }).join(', ') + '.\n' + table,
              count: 1,
              changed: [quoteSheet(placed.sheet) + '!' + (used ? a1(used) : 'A1')],
            };
          });
        });
      },
    },

    add_sheet: {
      kind: 'write',
      run: function (args) {
        var name = read.string(args, 'name', {required: true, max: 31});
        return write(function (Api) {
          newSheetName(Api, name, 'name');
          var active = Api.GetActiveSheet();
          return function () {
            Api.AddSheet(name);
            var made = findSheet(Api, name);
            active.SetActive();
            return {text: 'Added the sheet ' + made.GetName() + ' (the active sheet is still ' + active.GetName() + '). Sheets: ' + Api.GetSheets().map(function (ws) {
              return ws.GetName();
            }).join(', ') + '.', count: 1, changed: [quoteSheet(made.GetName()) + '!A1']};
          };
        });
      },
    },

    add_comment: {
      kind: 'comment',
      run: function (args, context) {
        var text = read.string(args, 'text', {required: true, max: 2000});
        var place = null;
        return reading(function (Api) {
          var spot = target(Api, read.string(args, 'cell', {required: true, max: 200}), 'cell', context);
          if (spot.box.r2 === MAX_ROW || spot.box.c2 === MAX_COL) fail('invalid', 'cell must be one cell such as B4');
          var box = {r1: spot.box.r1, c1: spot.box.c1, r2: spot.box.r1, c2: spot.box.c1};
          place = {sheet: spot.sheet, index: spot.ws.GetIndex(), box: box, before: spot.ws.GetComments().length};
          return place;
        }).then(function () {
          var now = Date.now();
          var data = new Asc.asc_CCommentData();
          data.asc_putText(text);
          data.asc_putTime(String(now - new Date().getTimezoneOffset() * 60000));
          data.asc_putOnlyOfficeTime(String(now));
          data.asc_putUserId(context.author.id);
          data.asc_putUserName(context.author.name);
          data.asc_putUserData('');
          data.asc_putDocumentFlag(false);
          data.asc_putSolved(false);
          var active = api.asc_getActiveWorksheetIndex();
          var selection = core.access() === 'comment' ? String(api.getJsApi().GetSelection().GetAddress(false, false, 'xlA1', false)).split(',')[0] : null;
          if (active !== place.index) api.asc_showWorksheet(place.index);
          if (selection) {
            api.asc_findCell(a1(place.box));
          } else {
            data.asc_putCol(place.box.c1);
            data.asc_putRow(place.box.r1);
          }
          var added = api.asc_addComment(data);
          if (selection && active === place.index) api.asc_findCell(selection);
          if (active !== place.index) api.asc_showWorksheet(active);
          if (added === false) fail('locked', 'The editor did not accept the comment right now. Nothing was written: try again in a moment.');
          var check = function (left) {
            return reading(function (Api) {
              var list = findSheet(Api, place.sheet).GetComments();
              return list.length > place.before && list.some(function (comment) {
                return comment.GetText() === text;
              });
            }).then(function (found) {
              if (found || !left) return found;
              return new Promise(function (resolve) {
                setTimeout(resolve, 150);
              }).then(function () {
                return check(left - 1);
              });
            });
          };
          return check(8);
        }).then(function (found) {
          if (!found) fail('locked', 'The editor did not keep the comment (the cell may already have one, or it is being edited). Nothing was written.');
          return {text: 'Commented on ' + full(place.sheet, place.box) + ': «' + core.oneLine(text, 120) + '»', count: 1, changed: [full(place.sheet, place.box)]};
        });
      },
    },
  });

  core.readPin = function () {
    return reading(function (Api) {
      var info = api.asc_getCellInfo();
      var type = info ? info.asc_getSelectionType() : 0;
      var S = Asc.c_oAscSelectionType;
      if ([S.RangeCells, S.RangeCol, S.RangeRow, S.RangeMax].indexOf(type) < 0) return {kind: 'none'};
      var selection = Api.GetSelection();
      if (!selection) return {kind: 'none'};
      var ws = selection.GetWorksheet();
      var address = String(selection.GetAddress(false, false, 'xlA1', false)).split(',')[0];
      var box = parseRange(address, 'selection').box;
      var sheet = ws.GetName();
      var shownBox = clamp(box, usedBox(ws) || box, READ_ROWS, READ_COLUMNS) || {r1: box.r1, r2: box.r1, c1: box.c1, c2: box.c1, cut: {}};
      var rows = readGrid(ws, shownBox, 'values');
      var text = tsv(rows, shownBox, core.LIMITS.pin).text;
      var cells = (box.r2 - box.r1 + 1) * (box.c2 - box.c1 + 1);
      return {
        kind: 'range',
        range: full(sheet, box),
        sheet: sheet,
        box: box,
        text: text,
        hash: core.hash(contentOf(ws, shownBox)),
        label: full(sheet, box) + (cells > 1 ? ' (' + (box.r2 - box.r1 + 1) + ' × ' + (box.c2 - box.c1 + 1) + ')' : ''),
      };
    });
  };

  core.snapshot = function (budget) {
    return reading(function (Api) {
      var active = Api.GetActiveSheet();
      var sheets = Api.GetSheets();
      var head = 'Spreadsheet · ' + sheets.length + ' sheet' + (sheets.length === 1 ? '' : 's') + ' · active: ' + active.GetName() + '\nSheets: ' + sheetList(Api).join(' · ');
      var room = Math.max(1000, budget - head.length - 50);
      var others = sheets.filter(function (ws) {
        return ws.GetName() !== active.GetName();
      });
      var activeShare = others.length ? Math.floor(room * 0.7) : room;
      var parts = [head, profile(Api, active, 200, activeShare).text.replace(/^## (.*?) ·/, '## $1 (active) ·')];
      var left = room - parts[1].length;
      others.forEach(function (ws) {
        if (left < 300) return;
        var part = profile(Api, ws, 5, Math.min(left, 1500)).text;
        left -= part.length;
        parts.push(part);
      });
      return parts.join('\n\n');
    });
  };

  var view = {ws: null, coord: null};

  function sheetView() {
    var source = String(api.asc_getActiveCellCoord);
    var owner = /this\.([\w$]+)\.([\w$]+)\(\)/.exec(source);
    var book = owner && api[owner[1]];
    var ws = book && typeof book[owner[2]] === 'function' ? book[owner[2]]() : null;
    if (!ws) return null;
    if (ws !== view.ws) {
      view.ws = ws;
      view.coord = null;
      var calls = source.match(/\.([\w$]+)\(\w+\)/g) || [];
      var active = calls.length ? calls[calls.length - 1].slice(1).split('(')[0] : null;
      if (active && typeof ws[active] === 'function') {
        var inner = ws[active].toString().match(/this\.([\w$]+)\(\w+,\w+\)/g) || [];
        var last = inner.length ? inner[inner.length - 1].slice(5).split('(')[0] : null;
        if (last && typeof ws[last] === 'function') view.coord = last;
      }
    }
    return view.coord ? ws : null;
  }

  function canvasOffset() {
    var element = document.getElementById('ws-canvas') || document.getElementById('editor_sdk');
    var box = element ? element.getBoundingClientRect() : null;
    return box ? {x: box.left, y: box.top} : {x: 0, y: 0};
  }

  function rectOf(box) {
    var ws = sheetView();
    if (!ws) return null;
    var last = {r: Math.min(box.r2, box.r1 + 300), c: Math.min(box.c2, box.c1 + 100)};
    var start = ws[view.coord](box.c1, box.r1);
    var end = ws[view.coord](last.c, last.r);
    if (!start || !end) return null;
    var offset = canvasOffset();
    var left = start.asc_getX() + offset.x;
    var top = start.asc_getY() + offset.y;
    return {
      left: Math.round(left),
      top: Math.round(top),
      right: Math.round(end.asc_getX() + end.asc_getWidth() + offset.x),
      bottom: Math.round(end.asc_getY() + end.asc_getHeight() + offset.y),
    };
  }

  core.reveal = function (value) {
    if (state.editing) fail('locked', 'A cell is being edited: try again when the user leaves it');
    var Api = api.getJsApi();
    var spot = target(Api, value, 'range');
    var index = spot.ws.GetIndex();
    if (api.asc_getActiveWorksheetIndex() !== index) api.asc_showWorksheet(index);
    api.asc_findCell(a1(spot.box));
    return {text: full(spot.sheet, spot.box)};
  };

  core.rects = function (handles) {
    if (handles.indexOf('sel') < 0 || !core.pin) return [];
    if (api.asc_getWorksheetName(api.asc_getActiveWorksheetIndex()) !== core.pin.sheet) return [];
    var rect = rectOf(core.pin.box);
    return rect ? [rect] : [];
  };

  var anchor = {queued: false, key: null, ready: false};

  function currentAnchor() {
    if (!anchor.ready || state.editing) return null;
    var info = api.asc_getCellInfo();
    var type = info ? info.asc_getSelectionType() : 0;
    var S = Asc.c_oAscSelectionType;
    if ([S.RangeCells, S.RangeCol, S.RangeRow, S.RangeMax].indexOf(type) < 0) return null;
    var selection = api.getJsApi().GetSelection();
    if (!selection) return null;
    var address = String(selection.GetAddress(false, false, 'xlA1', false)).split(',')[0];
    var box = parseRange(address, 'selection').box;
    var rect = rectOf(box);
    if (!rect) return null;
    return {rect: rect, ref: a1(box), sheet: selection.GetWorksheet().GetName()};
  }

  function publishAnchor() {
    if (anchor.queued) return;
    anchor.queued = true;
    requestAnimationFrame(function () {
      anchor.queued = false;
      var value = null;
      try {
        value = currentAnchor();
      } catch (error) {
        value = null;
      }
      var key = JSON.stringify(value);
      if (key === anchor.key) return;
      anchor.key = key;
      host.post({type: 'events', events: [{name: 'cell:range-anchor', args: [value]}]});
    });
  }

  api.asc_registerCallback('asc_onDocumentContentReady', function () {
    anchor.ready = true;
    publishAnchor();
  });
  api.asc_registerCallback('asc_onEditCell', function (value) {
    state.editing = value !== Asc.c_oAscCellEditorState.editEnd;
    publishAnchor();
  });
  ['asc_onSelectionChanged', 'asc_onActiveSheetChanged', 'asc_onZoomChanged', 'asc_onDocumentPlaceChanged'].forEach(function (name) {
    api.asc_registerCallback(name, publishAnchor);
  });
  window.addEventListener('resize', publishAnchor);

  var ERROR_VALUE = /^#(NAME\?|REF!|VALUE!|DIV\/0!|N\/A|NUM!|NULL!)$/;
  var HOVER_DELAY = 250;
  var hover = {cell: null, timer: 0, key: 'null', x: 0, y: 0};

  function lastAtOrBefore(limit, position, start) {
    if (start(0) > position) return -1;
    var high = 1;
    while (high < limit && start(high) <= position) high *= 2;
    var low = high >> 1;
    high = Math.min(high, limit - 1);
    while (low < high) {
      var middle = (low + high + 1) >> 1;
      if (start(middle) <= position) low = middle;
      else high = middle - 1;
    }
    return low;
  }

  function headersShown() {
    try {
      return api.asc_getSheetViewSettings().asc_getShowRowColHeaders();
    } catch (error) {
      return true;
    }
  }

  function cellUnder(clientX, clientY) {
    var ws = sheetView();
    if (!ws) return null;
    var offset = canvasOffset();
    var x = clientX - offset.x;
    var y = clientY - offset.y;
    var look = window.DocsLook || {};
    var shown = headersShown();
    if (y < (shown && look.headerHeight ? look.headerHeight() : 0) || x < (shown && look.rowHeaderWidth ? look.rowHeaderWidth() : 0)) return null;
    var coord = function (c, r) {
      return ws[view.coord](c, r);
    };
    var row = lastAtOrBefore(MAX_ROW + 1, y, function (r) {
      return coord(0, r).asc_getY();
    });
    var col = lastAtOrBefore(MAX_COL + 1, x, function (c) {
      return coord(c, 0).asc_getX();
    });
    if (row < 0 || col < 0) return null;
    var box = coord(col, row);
    if (x >= box.asc_getX() + box.asc_getWidth() || y >= box.asc_getY() + box.asc_getHeight()) return null;
    return {
      row: row,
      col: col,
      rect: {left: Math.round(box.asc_getX() + offset.x), top: Math.round(box.asc_getY() + offset.y), right: Math.round(box.asc_getX() + box.asc_getWidth() + offset.x), bottom: Math.round(box.asc_getY() + box.asc_getHeight() + offset.y)},
    };
  }

  function sendHover(value) {
    var key = JSON.stringify(value);
    if (key === hover.key) return;
    hover.key = key;
    host.post({type: 'events', events: [{name: 'cell:error-hover', args: [value]}]});
  }

  function errorAt(cell) {
    var sheet = api.getJsApi().GetActiveSheet();
    var range = sheet.GetRangeByNumber(cell.row, cell.col);
    var text = String(range.GetValue() == null ? '' : range.GetValue());
    if (!ERROR_VALUE.test(text)) text = String(range.GetText() || '');
    if (!ERROR_VALUE.test(text)) return null;
    var out = {rect: cell.rect, ref: columnName(cell.col) + (cell.row + 1), sheet: sheet.GetName(), error: text};
    var formula = range.GetFormula();
    if (typeof formula === 'string' && formula.charAt(0) === '=') out.formula = formula;
    return out;
  }

  function trackHover() {
    var cell = null;
    try {
      cell = anchor.ready && !state.editing ? cellUnder(hover.x, hover.y) : null;
    } catch (error) {
      cell = null;
    }
    var same = cell && hover.cell && cell.row === hover.cell.row && cell.col === hover.cell.col && cell.rect.top === hover.cell.rect.top && cell.rect.left === hover.cell.rect.left;
    if (same) return;
    hover.cell = cell;
    clearTimeout(hover.timer);
    sendHover(null);
    if (!cell) return;
    hover.timer = setTimeout(function () {
      if (hover.cell !== cell) return;
      var value = null;
      try {
        value = errorAt(cell);
      } catch (error) {
        value = null;
      }
      sendHover(value);
    }, HOVER_DELAY);
  }

  function leaveHover() {
    hover.cell = null;
    clearTimeout(hover.timer);
    sendHover(null);
  }

  window.addEventListener('mousemove', function (event) {
    hover.x = event.clientX;
    hover.y = event.clientY;
    trackHover();
  }, {capture: true, passive: true});
  window.addEventListener('wheel', function () {
    requestAnimationFrame(trackHover);
  }, {capture: true, passive: true});
  document.documentElement.addEventListener('mouseleave', leaveHover);
  window.addEventListener('blur', leaveHover);
  api.asc_registerCallback('asc_onActiveSheetChanged', leaveHover);
  api.asc_registerCallback('asc_onEditCell', function () {
    if (state.editing) leaveHover();
  });
})();
