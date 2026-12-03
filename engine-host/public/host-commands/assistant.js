/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: the assistant's tools
 * for text documents.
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
  var book = core.book;
  var oneLine = core.oneLine;
  var palette = window.DocsPalette || {};

  var OUTLINE_LIMIT = 400;
  var TABLE_ROWS = 60;
  var TABLE_COLUMNS = 12;
  var ALIGN = {left: 'left', center: 'center', right: 'right', justify: 'both'};
  var ALIGN_CODE = {right: 0, left: 1, center: 2, justify: 3};
  var MM_PER_PT = 25.4 / 72;
  var LINE_AUTO = 1;
  var HIGHLIGHTS = ['yellow', 'green', 'cyan', 'magenta', 'blue', 'red', 'darkBlue', 'darkCyan', 'darkGreen', 'darkMagenta', 'darkRed', 'darkYellow', 'darkGray', 'lightGray', 'black', 'none'];
  var SCHEMES = /^(https?:\/\/|mailto:)/i;
  var HAIRLINE = 4;
  var CELL_MARGIN = 142;
  var ROW_HEIGHT = 567;

  function clean(text) {
    return String(text == null ? '' : text).replace(/[\r\n]+$/, '');
  }

  // A list label ("1.\t") is not in the paragraph's text, so a pin read with it could not be found again.
  var OWN_TEXT = {Numbering: false};

  function textOf(range) {
    return clean(range ? range.GetText(OWN_TEXT) : '');
  }

  var REMOVED = 1;
  var view = {revisions: false, suggest: false};
  var review = {run: null, info: null, type: null, user: null};

  function refreshView() {
    view.revisions = !!api.asc_HaveRevisionsChanges(true);
  }

  function innerRun(run) {
    if (review.run) return run[review.run] || null;
    var key = Object.keys(run).filter(function (name) {
      var value = run[name];
      return value && typeof value === 'object' && Object.keys(value).some(function (field) {
        return Array.isArray(value[field]);
      });
    })[0];
    if (key) review.run = key;
    return key ? run[key] : null;
  }

  function reviewInfo(inner) {
    if (review.info) return inner[review.info] || null;
    var keys = Object.keys(inner);
    for (var i = 0; i < keys.length; i++) {
      var value = inner[keys[i]];
      if (!value || typeof value !== 'object' || Array.isArray(value)) continue;
      var fields = Object.keys(value);
      if (fields.length > 12) continue;
      var type = fields.filter(function (field) {
        return value[field] === 1 || value[field] === 2;
      })[0];
      var user = fields.filter(function (field) {
        return typeof value[field] === 'string';
      })[0];
      var dated = fields.some(function (field) {
        return typeof value[field] === 'number' && value[field] > 1e11;
      });
      if (type && user && dated) {
        review.info = keys[i];
        review.type = type;
        review.user = user;
        return value;
      }
    }
    return null;
  }

  function revisionOf(run) {
    var inner = innerRun(run);
    var info = inner ? reviewInfo(inner) : null;
    return info && review.type && info[review.type] ? {type: info[review.type], user: info[review.user]} : null;
  }

  function elementRuns(element) {
    var type = element.GetClassType();
    if (type === 'run') return [element];
    if (type !== 'hyperlink') return null;
    var out = [];
    for (var i = 0; i < element.GetElementsCount(); i++) {
      var inner = element.GetElement(i);
      if (inner && inner.GetClassType() === 'run') out.push(inner);
    }
    return out;
  }

  function runsOf(paragraph) {
    var out = [];
    for (var i = 0; i < paragraph.GetElementsCount(); i++) out = out.concat(elementRuns(paragraph.GetElement(i)) || []);
    return out;
  }

  function finalText(paragraph) {
    var out = '';
    for (var i = 0; i < paragraph.GetElementsCount(); i++) {
      var element = paragraph.GetElement(i);
      var runs = elementRuns(element);
      if (!runs) {
        out += element.GetText ? element.GetText() : '';
        continue;
      }
      runs.forEach(function (run) {
        var revision = revisionOf(run);
        if (!revision || revision.type !== REMOVED) out += run.GetText({NewLineSeparator: '\n', TabSymbol: '\t'});
      });
    }
    return out;
  }

  function paraText(paragraph) {
    var text = view.revisions ? finalText(paragraph) : paragraph.GetText({Numbering: false, Math: true, NewLineSeparator: '\n', TabSymbol: '\t'});
    if (/\r\n$/.test(text)) return text.slice(0, -2);
    return /\t$/.test(text) && paragraph.GetParentTableCell() ? text.slice(0, -1) : clean(text);
  }

  function removedParagraph(paragraph) {
    if (!view.revisions) return false;
    var runs = runsOf(paragraph);
    var last = runs[runs.length - 1];
    var revision = last ? revisionOf(last) : null;
    return !!revision && revision.type === REMOVED && paraText(paragraph) === '';
  }

  function revisionUsers(paragraph) {
    var users = [];
    runsOf(paragraph).forEach(function (run) {
      var revision = revisionOf(run);
      if (revision && users.indexOf(revision.user) < 0) users.push(revision.user);
    });
    return users;
  }

  function styleName(paragraph) {
    var style = paragraph.GetStyle();
    return style ? style.GetName() : 'Normal';
  }

  function listOf(paragraph) {
    var level = paragraph.GetNumbering();
    if (!level) return null;
    var marker = clean(paragraph.GetText({Numbering: true})).slice(0, paragraph.GetText({Numbering: true}).length - paragraph.GetText({Numbering: false}).length);
    var numbered = /^\s*([0-9]+|[a-z]{1,4}|[ivxlcdm]+)[.)]/i.test(marker);
    return {kind: numbered ? 'number' : 'bullet', level: level.GetLevelIndex()};
  }

  function headingLevel(name) {
    var match = /^heading ([1-9])$/i.exec(name);
    if (match) return Number(match[1]);
    return /^title$/i.test(name) ? 1 : 0;
  }

  function tableSize(table) {
    var rows = table.GetRowsCount();
    var columns = 0;
    for (var r = 0; r < rows; r++) columns = Math.max(columns, table.GetRow(r).GetCellsCount());
    return {rows: rows, columns: columns};
  }

  function cellText(cell) {
    var content = cell.GetContent();
    var parts = [];
    for (var i = 0; i < content.GetElementsCount(); i++) {
      var element = content.GetElement(i);
      if (element.GetClassType() === 'paragraph') parts.push(paraText(element));
      else if (element.GetClassType() === 'table') parts.push('[table]');
    }
    return parts.join('\n');
  }

  function tableCells(table) {
    var out = [];
    var rows = table.GetRowsCount();
    for (var r = 0; r < rows; r++) {
      var row = table.GetRow(r);
      var line = [];
      for (var c = 0; c < row.GetCellsCount(); c++) line.push(cellText(row.GetCell(c)));
      out.push(line);
    }
    return out;
  }

  function tableText(table) {
    return tableCells(table).map(function (row) {
      return row.join('\t');
    }).join('\n');
  }

  function contentOf(element) {
    return element.GetClassType() === 'table' ? tableText(element) : paraText(element);
  }

  function handleOf(element) {
    return book.name(element.GetClassType() === 'table' ? 't' : 'p', element.GetInternalId());
  }

  function remember(element) {
    var handle = handleOf(element);
    book.print(handle, contentOf(element));
    return handle;
  }

  function walk(content, visit) {
    var count = content.GetElementsCount();
    for (var i = 0; i < count; i++) {
      var element = content.GetElement(i);
      var type = element.GetClassType();
      if (type === 'paragraph' && removedParagraph(element)) continue;
      if (type === 'paragraph' || type === 'table') {
        if (visit(element) === false) return false;
      } else if (type === 'blockLvlSdt' && element.GetContent) {
        if (walk(element.GetContent(), visit) === false) return false;
      }
    }
    return true;
  }

  function alive(element) {
    try {
      if (element.GetPosInParent() < 0) return false;
      if (element.GetClassType() === 'paragraph') element.GetRange();
      return true;
    } catch (error) {
      return false;
    }
  }

  function resolve(Api, handle, kinds) {
    var kind = handle.charAt(0);
    if (kinds.indexOf(kind) < 0) fail('invalid', handle + ' is not ' + (kinds === 't' ? 'a table' : kinds === 'p' ? 'a paragraph' : 'a paragraph or a table'));
    var key = book.key(handle);
    if (key === null) fail('invalid', 'Unknown handle ' + handle + ': read the outline again');
    var element = Api.GetByInternalId(key);
    if (!element || !element.GetClassType || element.GetClassType() !== (kind === 't' ? 'table' : 'paragraph') || !alive(element)) {
      fail('stale', handle + ' no longer exists: read the outline again');
    }
    return element;
  }

  function checked(Api, handle, kinds) {
    if (handle === 'sel' && kinds === 't') {
      var tables = core.pin ? core.pin.tables : [];
      if (!tables.length) fail('invalid', 'The selection is not inside a table');
      handle = book.name('t', tables[0]);
    }
    var element = resolve(Api, handle, kinds);
    book.check(handle, contentOf(element));
    return element;
  }

  function pinParagraphIds() {
    return core.pin ? core.pin.paragraphs.concat(core.pin.tables) : [];
  }

  function inScope(context, handle) {
    if (!context.pin || handle === 'sel') return;
    var key = book.key(handle);
    if (key === null || pinParagraphIds().indexOf(key) < 0) fail('scope', handle + ' is outside the selection this request is limited to');
  }

  var PIN_GONE = 'The pinned selection changed: ask the user to select it again';

  function repin(doc, text) {
    var before = core.pin;
    var again = pinFrom(doc, doc.GetRangeBySelect());
    if (!again || again.text !== clean(text)) {
      core.pin = null;
      return;
    }
    again.paragraphs = before.paragraphs.concat(again.paragraphs.filter(function (id) {
      return before.paragraphs.indexOf(id) < 0;
    }));
    again.tables = before.tables;
    core.pin = again;
  }

  function pinParagraph(Api, id) {
    var paragraph = Api.GetByInternalId(id);
    if (!paragraph || paragraph.GetClassType() !== 'paragraph' || !alive(paragraph)) fail('stale', PIN_GONE);
    return paragraph;
  }

  function needleOf(paragraph, part) {
    var text = textOf(part);
    if (!text) return null;
    var found = paragraph.Search(text, true) || [];
    var start = part.GetStartPos();
    for (var i = 0; i < found.length; i++) {
      if (found[i].GetStartPos() === start) return {id: paragraph.GetInternalId(), text: text, index: i, count: found.length};
    }
    return null;
  }

  function locate(Api, needle) {
    var found = pinParagraph(Api, needle.id).Search(needle.text, true) || [];
    if (found.length !== needle.count || !found[needle.index]) fail('stale', PIN_GONE);
    return found[needle.index];
  }

  function pinRange(Api) {
    var pin = core.pin;
    if (!pin) fail('scope', 'There is no pinned selection');
    var first = pinParagraph(Api, pin.startId);
    if (!pin.head) return {range: null, paragraph: first};
    var range = locate(Api, pin.head);
    if (pin.tail) range = range.ExpandTo(locate(Api, pin.tail));
    if (!range || textOf(range) !== pin.text) fail('stale', PIN_GONE);
    return {range: range, paragraph: first};
  }

  function pinFrom(doc, selected) {
    var text = textOf(selected);
    var paragraphs = text ? selected.GetAllParagraphs() : [];
    var current = paragraphs[0] || doc.GetCurrentParagraph();
    if (!current || current.GetClassType() !== 'paragraph') return null;
    if (!paragraphs.length) paragraphs = [current];
    var last = paragraphs[paragraphs.length - 1];
    var head = null;
    var tail = null;
    if (text) {
      var single = paragraphs.length === 1;
      // The builder does not intersect ranges across containers (body into a table): take the whole paragraph.
      var part = function (paragraph) {
        return selected.IntersectWith(paragraph.GetRange()) || paragraph.GetRange();
      };
      head = needleOf(current, single ? selected : part(current));
      tail = single ? null : needleOf(last, part(last));
      if (!head || (!single && !tail)) return null;
    }
    var tables = [];
    paragraphs.forEach(function (paragraph) {
      var table = paragraph.GetParentTable();
      if (table && tables.indexOf(table.GetInternalId()) < 0) tables.push(table.GetInternalId());
    });
    var handles = paragraphs.map(remember);
    return {
      kind: 'text',
      text: text,
      chars: text.length,
      head: head,
      tail: tail,
      startId: current.GetInternalId(),
      paragraphs: paragraphs.map(function (paragraph) {
        return paragraph.GetInternalId();
      }),
      tables: tables,
      handles: handles,
      paragraph: describeParagraph(current, handles[0]),
      label: !text ? 'Cursor in ' + handles[0] : paragraphs.length > 1 ? paragraphs.length + ' paragraphs (' + handles[0] + '–' + handles[handles.length - 1] + ')' : 'Text in ' + handles[0],
    };
  }

  function describeParagraph(paragraph, handle) {
    var style = styleName(paragraph);
    var level = headingLevel(style);
    var out = {handle: handle, style: style, heading: level > 0, text: core.clip(paraText(paragraph), 500)};
    if (level) out.level = level;
    return out;
  }

  function rangesOf(Api, handle, find, matchCase) {
    var target = handle === 'sel' ? pinRange(Api) : null;
    var ranges = [];
    if (handle === 'sel') {
      if (!target.range) fail('invalid', 'The pinned selection is empty');
      if (!find) {
        ranges = [target.range];
      } else {
        var from = target.range.GetStartPos();
        var to = target.range.GetEndPos();
        target.range.GetAllParagraphs().forEach(function (paragraph) {
          (paragraph.Search(find, matchCase) || []).forEach(function (range) {
            if (range.GetStartPos() >= from && range.GetEndPos() <= to) ranges.push(range);
          });
        });
      }
    } else {
      var element = checked(Api, handle, 'pt');
      if (element.GetClassType() === 'table') {
        if (find) {
          var size = tableSize(element);
          for (var r = 0; r < size.rows; r++) {
            var row = element.GetRow(r);
            for (var c = 0; c < row.GetCellsCount(); c++) {
              eachParagraph(row.GetCell(c).GetContent(), function (paragraph) {
                ranges = ranges.concat(paragraph.Search(find, matchCase) || []);
              });
            }
          }
        } else {
          ranges = tableRanges(element);
        }
      } else {
        ranges = find ? element.Search(find, matchCase) || [] : [element.GetRange()].filter(Boolean);
      }
    }
    if (find && !ranges.length) fail('invalid', '"' + core.clip(find, 80) + '" was not found in ' + handle);
    return ranges;
  }

  function eachParagraph(content, visit) {
    for (var i = 0; i < content.GetElementsCount(); i++) {
      var element = content.GetElement(i);
      var type = element.GetClassType();
      if (type === 'paragraph') {
        visit(element);
      } else if (type === 'table') {
        for (var r = 0; r < element.GetRowsCount(); r++) {
          var row = element.GetRow(r);
          for (var c = 0; c < row.GetCellsCount(); c++) eachParagraph(row.GetCell(c).GetContent(), visit);
        }
      }
    }
  }

  function tableRanges(table) {
    var ranges = [];
    var size = tableSize(table);
    for (var r = 0; r < size.rows; r++) {
      var row = table.GetRow(r);
      for (var c = 0; c < row.GetCellsCount(); c++) {
        eachParagraph(row.GetCell(c).GetContent(), function (paragraph) {
          var range = paragraph.GetRange();
          if (range) ranges.push(range);
        });
      }
    }
    return ranges;
  }

  function stylesOf(doc, type) {
    return doc.GetAllStyles().filter(function (style) {
      return style.GetType() === type;
    }).map(function (style) {
      return style.GetName();
    });
  }

  var HIDDEN_STYLES = /^(toc \d|footnote|endnote|header|footer|table of figures|toc heading|caption|normal table|no list)/i;

  function usefulStyles(doc) {
    return stylesOf(doc, 'paragraph').filter(function (name) {
      return !HIDDEN_STYLES.test(name);
    });
  }

  function findStyle(doc, name, type) {
    var exact = doc.GetStyle(name);
    if (exact && exact.GetType() === type) return exact;
    var lower = name.toLowerCase();
    var match = doc.GetAllStyles().filter(function (style) {
      return style.GetType() === type && style.GetName().toLowerCase() === lower;
    })[0];
    if (!match) fail('invalid', 'Unknown ' + type + ' style "' + core.clip(name, 60) + '". Styles: ' + (type === 'paragraph' ? usefulStyles(doc) : stylesOf(doc, type)).slice(0, 40).join(', '));
    return match;
  }

  function summary(text) {
    return '«' + oneLine(text, 120) + '»';
  }

  function outlineLine(element, handle) {
    if (element.GetClassType() === 'table') {
      var size = tableSize(element);
      var head = tableCells(element)[0] || [];
      return handle + ' · table ' + size.rows + '×' + size.columns + ' · ' + oneLine(head.map(function (cell) {
        return oneLine(cell, 24);
      }).join(' | '), 120);
    }
    var list = listOf(element);
    var parts = [handle, styleName(element)];
    if (list) parts.push((list.kind === 'number' ? 'numbered' : 'bulleted') + ' list, level ' + (list.level + 1));
    var text = paraText(element);
    parts.push(text ? oneLine(text) : '(empty)');
    return parts.join(' · ');
  }

  function outline(Api, from, limit, budget) {
    var doc = Api.GetDocument();
    var lines = [];
    var started = !from;
    var total = 0;
    var size = 0;
    var cut = false;
    walk(doc, function (element) {
      total++;
      var handle = remember(element);
      if (!started) {
        if (handle !== from) return;
        started = true;
      }
      if (cut || lines.length >= limit) {
        cut = true;
        return;
      }
      var line = outlineLine(element, handle);
      if (budget && size + line.length + 1 > budget) {
        cut = true;
        return;
      }
      size += line.length + 1;
      lines.push(line);
    });
    if (from && !started) fail('invalid', 'Unknown handle ' + from + ': read the outline again');
    return {lines: lines, total: total, cut: cut, doc: doc};
  }

  function outlineText(result, styles) {
    var head = 'Document outline: ' + result.lines.length + ' of ' + result.total + ' blocks. Paragraph styles: ' + styles.join(', ') + '.';
    var tail = result.cut ? '\n… more blocks follow: call get_outline with from set to the last handle above.' : '';
    return head + '\n' + result.lines.join('\n') + tail;
  }

  function linkedText(paragraph) {
    var out = '';
    var linked = false;
    for (var i = 0; i < paragraph.GetElementsCount(); i++) {
      var element = paragraph.GetElement(i);
      var runs = elementRuns(element);
      if (!runs) {
        out += element.GetText ? element.GetText() : '';
        continue;
      }
      var text = runs.filter(function (run) {
        var revision = revisionOf(run);
        return !revision || revision.type !== REMOVED;
      }).map(function (run) {
        return run.GetText({NewLineSeparator: '\n', TabSymbol: '\t'});
      }).join('');
      if (element.GetClassType() === 'hyperlink' && text) {
        out += '[' + text + '](' + element.GetLinkedText() + ')';
        linked = true;
      } else {
        out += text;
      }
    }
    return linked ? out.replace(/[\r\n]+$/, '') : paraText(paragraph);
  }

  // A one-row table of multi-paragraph cells is a layout: a markdown row would clip each column.
  function layoutMarkdown(table, handle) {
    if (table.GetRowsCount() !== 1) return null;
    var row = table.GetRow(0);
    var count = row.GetCellsCount();
    var columns = [];
    var nested = false;
    for (var c = 0; c < count; c++) {
      var lines = [];
      var content = row.GetCell(c).GetContent();
      for (var i = 0; i < content.GetElementsCount(); i++) {
        var element = content.GetElement(i);
        var type = element.GetClassType();
        if (type === 'table') {
          nested = true;
          lines.push(markdownOf(element, remember(element)));
        } else if (type === 'paragraph' && paraText(element)) {
          lines.push(markdownOf(element, remember(element)));
        }
      }
      columns.push(lines);
    }
    if (!nested && !columns.some(function (lines) {
      return lines.length > 1;
    })) return null;
    var out = ['[' + handle + '] ' + (count > 1 ? 'layout in ' + count + ' columns' : 'box') + ', a one-row table; its paragraphs take their handles:'];
    columns.forEach(function (lines, index) {
      if (count > 1) out.push('column ' + index + ':');
      out.push.apply(out, lines);
    });
    return out.join('\n');
  }

  function markdownOf(element, handle) {
    if (element.GetClassType() === 'table') {
      var layout = layoutMarkdown(element, handle);
      if (layout) return layout;
      var rows = tableCells(element).slice(0, TABLE_ROWS);
      var columns = rows.reduce(function (max, row) {
        return Math.max(max, row.length);
      }, 0);
      var line = function (row) {
        var cells = [];
        for (var c = 0; c < columns; c++) cells.push(oneLine(row[c] || '', 200).replace(/\|/g, '\\|'));
        return '| ' + cells.join(' | ') + ' |';
      };
      var out = ['[' + handle + '] table, rows and columns count from 0:'];
      rows.forEach(function (row, index) {
        out.push(line(row));
        if (index === 0) out.push('|' + new Array(columns + 1).join(' --- |'));
      });
      return out.join('\n');
    }
    var text = linkedText(element);
    var name = styleName(element);
    var level = headingLevel(name);
    var list = listOf(element);
    var prefix = level ? new Array(level + 1).join('#') + ' ' : '';
    if (list) prefix = new Array(list.level + 1).join('  ') + (list.kind === 'number' ? '1. ' : '- ');
    return '[' + handle + '] ' + prefix + text;
  }

  function newParagraph(Api, doc, spec, numberings) {
    var paragraph = Api.CreateParagraph();
    var lines = spec.text.split('\n');
    lines.forEach(function (line, index) {
      if (index) paragraph.AddLineBreak();
      if (line) paragraph.AddText(line);
    });
    if (spec.style) paragraph.SetStyle(spec.style);
    if (spec.list) {
      if (!numberings[spec.list]) numberings[spec.list] = doc.CreateNumbering(spec.list === 'number' ? 'numbered' : 'bullet');
      paragraph.SetNumbering(numberings[spec.list].GetLevel(spec.level || 0));
    }
    return paragraph;
  }

  function anchorOf(Api, after, context) {
    if (after === 'start' || after === 'end') {
      if (context.pin) fail('scope', 'This request is limited to the selection: insert after sel or a handle inside it');
      return {edge: after};
    }
    if (after === 'sel') {
      var pin = pinRange(Api);
      var last = pin.range ? pin.range.GetAllParagraphs().pop() : pin.paragraph;
      return {element: last || pin.paragraph};
    }
    inScope(context, after);
    return {element: checked(Api, after, 'pt')};
  }

  function insertAfter(doc, anchor, element) {
    if (anchor.edge === 'start') {
      doc.AddElement(0, element);
      anchor.edge = null;
      anchor.element = element;
      return;
    }
    if (anchor.edge === 'end') {
      doc.Push(element);
      anchor.edge = null;
      anchor.element = element;
      return;
    }
    var parent = anchor.element.GetParent();
    var position = anchor.element.GetPosInParent();
    if (!parent || position < 0) fail('stale', 'The insertion point no longer exists');
    parent.AddElement(position + 1, element);
    anchor.element = element;
  }

  function paragraphSpecs(doc, list) {
    return list.map(function (item, index) {
      read.object(item, 'paragraphs[' + index + ']');
      var spec = {text: read.string(item, 'text', {required: true, empty: true, trim: false, max: 10000})};
      var style = read.string(item, 'style', {max: 80});
      if (style) spec.style = findStyle(doc, style, 'paragraph');
      spec.list = read.choice(item, 'list', ['bullet', 'number']);
      spec.level = read.integer(item, 'level', {min: 0, max: 8, fallback: 0});
      return spec;
    });
  }

  function handlesArg(args, name, max) {
    var list = read.list(args, name, {required: true, max: max || 200});
    var seen = {};
    return list.map(function (handle, index) {
      var item = {};
      item[name + '[' + index + ']'] = handle;
      var value = read.handle(item, name + '[' + index + ']', {required: true});
      if (seen[value]) fail('invalid', name + '[' + index + '] repeats ' + value);
      seen[value] = true;
      return value;
    });
  }

  function apiColour(Api, colour) {
    return Api.RGB(colour.r, colour.g, colour.b);
  }

  function selectParagraph(paragraph) {
    var range = paraText(paragraph) ? paragraph.GetRange() : null;
    if (range) range.Select();
    else paragraph.Select();
  }

  function suggestIn(range, text) {
    range.Delete();
    if (text) range.AddText(text, 'after');
  }

  function suggestWhole(paragraph, text) {
    var live = runsOf(paragraph).filter(function (run) {
      var value = run.GetText();
      if (!value || /^[\r\n\t]+$/.test(value)) return false;
      var revision = revisionOf(run);
      return !revision || revision.type !== REMOVED;
    });
    var source = live.reduce(function (best, run) {
      return !best || run.GetText().length > best.GetText().length ? run : best;
    }, null);
    var pr = source ? source.GetTextPr() : null;
    for (var i = live.length - 1; i >= 0; i--) {
      var range = live[i].GetRange();
      if (range) range.Delete();
    }
    if (!text) return;
    var added = paragraph.AddText(text);
    if (pr && added) added.SetTextPr(pr);
  }

  function suggestReplace(Api, handle, find, text, context) {
    if (handle === 'sel') {
      var pinned = pinRange(Api);
      if (!pinned.range) fail('invalid', 'The pinned selection is empty');
      var ranges = find ? rangesOf(Api, 'sel', find, true) : [pinned.range];
      return function () {
        for (var i = ranges.length - 1; i >= 0; i--) suggestIn(ranges[i], text);
        core.pin = null;
        var owner = remember(pinned.paragraph);
        var now = paraText(pinned.paragraph);
        return {text: 'Suggested the replacement in ' + owner + '. Now: ' + summary(now), count: ranges.length, changed: [owner], now: now};
      };
    }
    var paragraph = checked(Api, handle, 'p');
    var users = revisionUsers(paragraph);
    if (users.some(function (user) {
      return user !== 'uid-' + context.author.name;
    })) fail('locked', handle + ' holds suggestions from another person: they must be accepted or rejected before the assistant changes it');
    var before = paraText(paragraph);
    if (find && before.indexOf(find) < 0) fail('invalid', '"' + core.clip(find, 80) + '" was not found in ' + handle);
    var desired = find ? before.split(find).join(text) : text;
    var targeted = !!find && !users.length;
    return function () {
      if (targeted) {
        var matches = paragraph.Search(find, true) || [];
        for (var i = matches.length - 1; i >= 0; i--) suggestIn(matches[i], text);
      } else if (desired !== before) {
        suggestWhole(paragraph, desired);
      }
      var name = remember(paragraph);
      var now = paraText(paragraph);
      return {text: 'Suggested ' + (find ? 'a replacement of "' + core.clip(find, 60) + '" in ' : 'new text for ') + name + '. Now: ' + summary(now), count: 1, changed: [name], now: now};
    };
  }

  // ReplaceTextSmart fills one selected paragraph per string, so a range over several paragraphs gets one line each.
  function replaceIn(Api, range, text) {
    var paragraphs = range.GetAllParagraphs();
    var lines = paragraphs.length > 1 ? text.split(/\r?\n/) : [text];
    range.Select();
    if (!Api.ReplaceTextSmart(lines, '\t', '\n')) fail('failed', 'The editor could not replace the text');
    for (var i = paragraphs.length - 1; i >= lines.length; i--) {
      if (!paraText(paragraphs[i]) && !paragraphs[i].GetParentTableCell()) paragraphs[i].Delete();
    }
  }

  var LOOKS = ['Bold', 'Italic', 'Underline', 'Strikeout'];
  var WORD = /[^\s.,;:!?()[\]{}«»"'’“”\/\\]+/g;
  var LETTER = /[0-9A-Za-zÀ-ɏ]/;

  function lookOf(run) {
    var pr = run.GetTextPr();
    return LOOKS.map(function (name) {
      return !!pr['Get' + name]();
    });
  }

  // Smart replace maps formatting by character position, so a rewrite reapplies it by word.
  function markedWords(paragraph) {
    var runs = runsOf(paragraph).filter(function (run) {
      var value = run.GetText();
      var revision = revisionOf(run);
      return value && !/^[\r\n\t]+$/.test(value) && (!revision || revision.type !== REMOVED);
    });
    var main = runs.reduce(function (best, run) {
      return !best || run.GetText().length > best.GetText().length ? run : best;
    }, null);
    if (!main) return null;
    var base = lookOf(main);
    var seen = {};
    var words = [];
    runs.forEach(function (run) {
      var look = lookOf(run);
      if (look.join() === base.join()) return;
      (run.GetText().match(WORD) || []).forEach(function (word) {
        var key = word + '|' + look.join();
        if (seen[key]) return;
        seen[key] = true;
        words.push({word: word, look: look});
      });
    });
    return {base: base, words: words};
  }

  function setLook(range, look) {
    LOOKS.forEach(function (name, index) {
      range['Set' + name](look[index]);
    });
  }

  function restyle(paragraph, marks) {
    var whole = paragraph.GetRange();
    if (whole) setLook(whole, marks.base);
    var text = paraText(paragraph);
    marks.words.forEach(function (mark) {
      var hits = paragraph.Search(mark.word, true) || [];
      var from = 0;
      for (var n = 0; n < hits.length; n++) {
        var at = text.indexOf(mark.word, from);
        if (at < 0) break;
        from = at + mark.word.length;
        if (!LETTER.test(text.charAt(at - 1)) && !LETTER.test(text.charAt(from))) setLook(hits[n], mark.look);
      }
    });
  }

  function replacing(Api, doc, handle, find, text, context) {
    if (context.review === 'suggest') return suggestReplace(Api, handle, find, text, context);
    var paragraph = handle === 'sel' ? null : checked(Api, handle, 'p');
    var ranges = paragraph && !find && !paraText(paragraph) ? [] : rangesOf(Api, handle, find, true);
    var marks = paragraph && !find && ranges.length ? markedWords(paragraph) : null;
    return function () {
      if (paragraph && !ranges.length) {
        paragraph.AddText(text);
      } else {
        for (var i = ranges.length - 1; i >= 0; i--) replaceIn(Api, ranges[i], text);
      }
      if (marks && marks.words.length) restyle(paragraph, marks);
      var owner = paragraph || (handle === 'sel' ? Api.GetByInternalId(core.pin.startId) : null);
      if (handle === 'sel') repin(doc, text);
      var name = owner ? remember(owner) : handle;
      var now = owner ? paraText(owner) : text;
      return {text: 'Replaced ' + (find ? ranges.length + ' occurrence' + (ranges.length > 1 ? 's' : '') + ' in ' : 'the text of ') + name + '. Now: ' + summary(now), count: Math.max(1, ranges.length), changed: [name], now: now};
    };
  }

  // A builder Copy() carries no revision mark, so a suggested move rebuilds the paragraph while tracking.
  function movableAsSuggestion(element, handle) {
    if (element.GetClassType() === 'table') fail('invalid', handle + ' is a table: a table cannot be moved as a suggestion. Leave it in place, or ask the user to apply changes directly.');
    var drawings = element.GetAllDrawingObjects ? element.GetAllDrawingObjects() : [];
    var other = false;
    for (var i = 0; i < element.GetElementsCount(); i++) {
      if (!elementRuns(element.GetElement(i))) other = true;
    }
    if (other || (drawings && drawings.length)) fail('invalid', handle + ' holds an image, a field or a form control: it cannot be moved as a suggestion. Leave it in place, or ask the user to apply changes directly.');
  }

  // One run per source run: paragraph.AddText would carry the previous run's look into the next.
  function addRun(Api, paragraph, text, pr) {
    var run = Api.CreateRun();
    if (pr) run.SetTextPr(pr);
    text.split('\n').forEach(function (line, index) {
      if (index) run.AddLineBreak();
      line.split('\t').forEach(function (part, at) {
        if (at) run.AddTabStop();
        if (part) run.AddText(part);
      });
    });
    paragraph.AddElement(run);
    return run;
  }

  function trackedCopy(Api, doc, anchor, source) {
    var copy = Api.CreateParagraph();
    var style = source.GetStyle();
    if (style) copy.SetStyle(style);
    var pr = source.GetParaPr();
    var set = function (name, value) {
      if (value !== undefined && value !== null && value !== '') copy['Set' + name](value);
    };
    set('Jc', pr.GetJc());
    set('SpacingBefore', pr.GetSpacingBefore());
    set('SpacingAfter', pr.GetSpacingAfter());
    set('IndLeft', pr.GetIndLeft());
    set('IndRight', pr.GetIndRight());
    set('IndFirstLine', pr.GetIndFirstLine());
    var line = pr.GetSpacingLineValue();
    if (typeof line === 'number' && pr.GetSpacingLineRule()) copy.SetSpacingLine(line, pr.GetSpacingLineRule());
    var level = source.GetNumbering();
    if (level) copy.SetNumbering(level);
    var links = [];
    for (var i = 0; i < source.GetElementsCount(); i++) {
      var element = source.GetElement(i);
      var runs = elementRuns(element).filter(function (run) {
        var revision = revisionOf(run);
        return !revision || revision.type !== REMOVED;
      });
      var added = runs.filter(function (run) {
        return run.GetText();
      }).map(function (run) {
        return addRun(Api, copy, run.GetText({NewLineSeparator: '\n', TabSymbol: '\t'}), run.GetTextPr());
      });
      if (element.GetClassType() === 'hyperlink' && added.length) links.push({runs: added, url: element.GetLinkedText()});
    }
    insertAfter(doc, anchor, copy);
    links.forEach(function (link) {
      var range = link.runs[0].GetRange();
      if (link.runs.length > 1) range = range.ExpandTo(link.runs[link.runs.length - 1].GetRange());
      if (range) range.AddHyperlink(link.url);
    });
    return copy;
  }

  var REPLACE_ALL_LIMIT = 2000;

  // Search ranges and text matches disagree around pending deletions and fields: `aligned` is false then.
  function matchesIn(paragraph, find, matchCase, wholeWord) {
    var hits = paragraph.Search(find, matchCase) || [];
    var text = paraText(paragraph);
    var hay = matchCase ? text : text.toLowerCase();
    var needle = matchCase ? find : find.toLowerCase();
    var kept = [];
    var spots = [];
    var count = 0;
    for (var from = 0, at = hay.indexOf(needle); at >= 0; at = hay.indexOf(needle, from)) {
      from = at + needle.length;
      if (!wholeWord || (!LETTER.test(text.charAt(at - 1)) && !LETTER.test(text.charAt(from)))) {
        spots.push(at);
        if (count < hits.length) kept.push(hits[count]);
      }
      count++;
    }
    return {hits: kept, spots: spots, text: text, aligned: count === hits.length};
  }

  function ownerOf(paragraph) {
    var cell = paragraph.GetParentTableCell ? paragraph.GetParentTableCell() : null;
    return (cell && paragraph.GetParentTable()) || paragraph;
  }

  function ownerName(paragraph) {
    return handleOf(ownerOf(paragraph));
  }

  function rememberOwner(paragraph) {
    return remember(ownerOf(paragraph));
  }

  function replacedText(text, spots, length, value) {
    var out = text;
    for (var i = spots.length - 1; i >= 0; i--) out = out.slice(0, spots[i]) + value + out.slice(spots[i] + length);
    return out;
  }

  function documentOrder(doc) {
    var order = {};
    var next = 0;
    walk(doc, function (element) {
      order[element.GetInternalId()] = next++;
    });
    return order;
  }

  function write(context, prepare) {
    return core.transaction(function () {
      return core.script(function (Api) {
        var doc = Api.GetDocument();
        refreshView();
        var apply = prepare(Api, doc);
        var restore = context.review === 'suggest' ? suggest(doc, context.author.name) : null;
        try {
          if (restore) view.revisions = view.suggest = true;
          var result = apply();
          if (restore && result && typeof result.text === 'string' && !/^Suggested|applied directly/.test(result.text)) {
            result.text = result.text.replace(/\.?$/, '.') + ' This is a suggestion: it shows as a tracked change and takes effect only when the user accepts it.';
          }
          return result;
        } catch (error) {
          throw core.partial(error);
        } finally {
          view.suggest = false;
          if (restore) restore();
        }
      }, true);
    });
  }

  function docInfo() {
    var Info = Asc.asc_CDocInfo;
    var found = null;
    Object.keys(api).some(function (key) {
      var value = api[key];
      if (value instanceof Info) found = value;
      return !!found;
    });
    return found;
  }

  function suggest(doc, name) {
    var info = docInfo();
    var user = info && info.get_UserInfo();
    if (!user) {
      doc.SetAssistantTrackRevisions(true, name);
      return function () {
        doc.SetAssistantTrackRevisions(false);
      };
    }
    var saved = {id: user.get_Id(), name: user.get_FullName(), local: api.asc_GetLocalTrackRevisions()};
    api.asc_SetLocalTrackRevisions(true);
    user.put_Id('uid-' + name);
    user.put_FullName(name);
    return function () {
      user.put_Id(saved.id);
      user.put_FullName(saved.name);
      api.asc_SetLocalTrackRevisions(saved.local);
    };
  }

  function reading(body) {
    return core.script(function (Api) {
      refreshView();
      return body(Api, Api.GetDocument());
    }, false);
  }

  var ASSISTANT_COLOUR = colourOf('#2fbf66');
  var ASSISTANT_USER = /^uid-/;

  function assistantColours() {
    var source = window.AscCommon && String(api.asc_getUserColorById);
    var match = source && /AscCommon\.([A-Za-z_$][\w$]*)\(/.exec(source);
    var key = match && match[1];
    if (!key || typeof AscCommon[key] !== 'function') return;
    var original = AscCommon[key];
    AscCommon[key] = function (userId, userName, isDark, isNumeric) {
      var value = original.apply(this, arguments);
      if (!ASSISTANT_USER.test(String(userId || ''))) return value;
      var rgb = isDark === -1 ? blend(ASSISTANT_COLOUR, WHITE, 0.4) : ASSISTANT_COLOUR;
      if (isNumeric === true) return (rgb.r << 16) | (rgb.g << 8) | rgb.b;
      if (value && typeof value === 'object') {
        var copy = Object.create(Object.getPrototypeOf(value));
        var channel = 0;
        Object.keys(value).forEach(function (field) {
          copy[field] = typeof value[field] === 'number' && channel < 3 ? [rgb.r, rgb.g, rgb.b][channel++] : value[field];
        });
        return copy;
      }
      return value;
    };
  }

  assistantColours();

  function cellAt(table, row, column, label) {
    var size = tableSize(table);
    if (row < 0 || row >= size.rows) fail('invalid', label + ': row ' + row + ' is outside the table (rows 0 to ' + (size.rows - 1) + ')');
    var line = table.GetRow(row);
    if (column < 0 || column >= line.GetCellsCount()) fail('invalid', label + ': column ' + column + ' is outside row ' + row + ' (columns 0 to ' + (line.GetCellsCount() - 1) + ')');
    return line.GetCell(column);
  }

  function setCellText(Api, cell, text) {
    var content = cell.GetContent();
    var first = content.GetElement(0);
    for (var i = content.GetElementsCount() - 1; i > 0; i--) content.GetElement(i).Delete();
    if (!first || first.GetClassType() !== 'paragraph') {
      content.RemoveAllElements();
      first = Api.CreateParagraph();
      content.Push(first);
    }
    if (view.suggest) {
      if (paraText(first) !== text) suggestWhole(first, text);
      return;
    }
    var range = paraText(first) ? first.GetRange() : null;
    if (range && text) {
      replaceIn(Api, range, text);
    } else if (range) {
      range.Delete();
    } else if (text) {
      first.SetText(text);
    }
  }

  function rowsArg(args, name, columns, max) {
    var rows = read.list(args, name, {required: true, max: max || TABLE_ROWS});
    return rows.map(function (row, r) {
      if (!Array.isArray(row)) fail('invalid', name + '[' + r + '] must be a list of cell texts');
      if (row.length > (columns || TABLE_COLUMNS)) fail('invalid', name + '[' + r + '] has more than ' + (columns || TABLE_COLUMNS) + ' cells');
      return row.map(function (cell, c) {
        if (cell === null || cell === undefined) return '';
        if (typeof cell === 'number' || typeof cell === 'boolean') return String(cell);
        if (typeof cell !== 'string') fail('invalid', name + '[' + r + '][' + c + '] must be text');
        if (cell.length > 2000) fail('invalid', name + '[' + r + '][' + c + '] is too long');
        return cell;
      });
    });
  }

  function styleTable(Api, doc, table, styleName, header) {
    var grid = styleName ? findStyle(doc, styleName, 'table') : doc.GetStyle('Table Grid');
    if (grid) table.SetStyle(grid);
    table.SetWidth('percent', 100);
    ['Top', 'Bottom', 'Left', 'Right'].forEach(function (side) {
      table['SetTableCellMargin' + side](side === 'Top' || side === 'Bottom' ? 0 : CELL_MARGIN);
    });
    if (!styleName) {
      var rgb = colourOf(palette.tableBorder || '#D9D9D9');
      ['Top', 'Bottom', 'Left', 'Right', 'InsideH', 'InsideV'].forEach(function (side) {
        table['SetTableBorder' + side]('single', HAIRLINE, 0, rgb.r, rgb.g, rgb.b);
      });
    }
    table.SetTableLook(false, !!header, false, false, false, false);
    for (var r = 0; r < table.GetRowsCount(); r++) table.GetRow(r).SetHeight('atLeast', ROW_HEIGHT);
    if (header) markHeader(Api, table, !styleName);
  }

  function markHeader(Api, table, fill) {
    var row = table.GetRow(0);
    row.SetTableHeader(true);
    var shade = colourOf(palette.tableHeader || '#F2F2F2');
    for (var c = 0; c < row.GetCellsCount(); c++) {
      var cell = row.GetCell(c);
      if (fill) cell.SetShd('clear', shade.r, shade.g, shade.b, false);
      eachParagraph(cell.GetContent(), function (paragraph) {
        var range = paragraph.GetRange();
        if (range) range.SetBold(true);
      });
    }
  }

  function fillRow(Api, table, r, values) {
    var row = table.GetRow(r);
    values.forEach(function (text, c) {
      if (c < row.GetCellsCount() && text) setCellText(Api, row.GetCell(c), text);
    });
  }

  function indexList(args, name, size, keywords) {
    if (!read.has(args, name)) return null;
    var value = args[name];
    if (typeof value === 'string' && keywords && keywords[value] !== undefined) return [keywords[value]];
    if (!Array.isArray(value) || !value.length || value.length > 200) fail('invalid', name + ' must be a list of indexes' + (keywords ? ' or one of ' + Object.keys(keywords).join(', ') : ''));
    return value.map(function (index) {
      if (typeof index !== 'number' || Math.floor(index) !== index || index < 0 || index >= size) fail('invalid', name + ': ' + index + ' is outside 0 to ' + (size - 1));
      return index;
    });
  }

  function tableReadBack(handle, table) {
    var size = tableSize(table);
    return handle + ' · table ' + size.rows + '×' + size.columns;
  }

  var COMPOSE_OPS = 200;
  var COMPOSE_ROWS = 60;
  var COMPOSE_CELLS = 8;
  var COMPOSE_FONTS = ['Inter', 'Inter Tight', 'Manrope', 'DM Sans', 'Plus Jakarta Sans', 'Outfit', 'Figtree', 'Work Sans', 'Montserrat', 'Poppins', 'Lato', 'Open Sans', 'Raleway', 'Nunito Sans', 'Source Sans 3', 'IBM Plex Sans', 'Space Grotesk', 'Sora', 'Lexend', 'Rubik', 'Karla', 'Libre Franklin', 'Public Sans', 'Schibsted Grotesk', 'Urbanist', 'Red Hat Display', 'Hanken Grotesk', 'Albert Sans', 'Geist', 'Barlow', 'Roboto', 'Archivo', 'Playfair Display', 'Merriweather', 'Lora', 'Libre Baskerville', 'EB Garamond', 'Cormorant Garamond', 'Source Serif 4', 'Fraunces', 'Newsreader', 'Crimson Text', 'PT Serif', 'Bitter', 'Roboto Slab', 'Zilla Slab', 'Bodoni Moda', 'DM Serif Display', 'Instrument Serif', 'Bebas Neue', 'Oswald', 'JetBrains Mono', 'IBM Plex Mono'];
  var ONE_WEIGHT = ['DM Serif Display', 'Instrument Serif', 'Bebas Neue'];
  var COMPOSE_STYLES = {normal: 'Normal', title: 'Title', h1: 'Heading 1', h2: 'Heading 2', h3: 'Heading 3'};
  var COMPOSE_ATTRS = ['muted', 'accent', 'center', 'right', 'small', 'large', 'caps', 'xl', 'xxl', 'xxxl', 'display', 'spaced', 'left', 'dropcap', 'short', 'thick'];
  var COMPOSE_DISPLAY = ['Great Vibes', 'Pinyon Script', 'Allura', 'Parisienne', 'Alex Brush', 'Dancing Script', 'Sacramento', 'Satisfy', 'Cinzel', 'Cinzel Decorative', 'Abril Fatface', 'Yeseva One', 'Italiana', 'Marcellus', 'Anton', 'Archivo Black', 'Big Shoulders Display', 'Unbounded', 'Caveat', 'Kalam', 'Shadows Into Light', 'Homemade Apple'];
  var COMPOSE_LINKS = /^(https?:\/\/|mailto:)\S+$/i;
  // Lengths are in twentieths of a point; margins run top, right, bottom, left.
  var COMPOSE_MARGINS = {normal: [1440, 1440, 1440, 1440], narrow: [720, 720, 720, 720], wide: [1440, 2880, 1440, 2880]};
  var COMPOSE_PAGES = {a4: [11906, 16838], a5: [8391, 11906], a6: [5954, 8391], letter: [12240, 15840]};
  var COMPOSE_RATIOS = {'4:3': 3 / 4, '3:2': 2 / 3, '16:9': 9 / 16, '1:1': 1, '3:4': 4 / 3, '2:3': 3 / 2};
  var COMPOSE_SCALES = {xl: 1.6, xxl: 2.4, xxxl: 3.6};
  var COMPOSE_PADS = {s: [120, 180], m: [200, 280], l: [320, 440]};
  var COMPOSE_GAPS = {s: 60, m: 110, l: 180};
  var COMPOSE_SPACES = {s: 120, m: 240, l: 480, xl: 960};
  var COMPOSE_CARDS = 24;
  var COMPOSE_HEADER_LINES = 6;
  var COMPOSE_TAIL = 480;
  var COVER_TAIL = 200;
  // The checkbox control's default font is not installed, so its glyphs come from this family.
  var CHECK_FONT = 'DejaVu Sans';
  var WHITE = {r: 255, g: 255, b: 255};
  var composer = {stack: null, theme: null, last: null, list: null, table: null, callout: null, paragraph: null, pending: {}};

  function colourOf(hex) {
    var value = hex.replace('#', '');
    return {hex: value.toUpperCase(), r: parseInt(value.slice(0, 2), 16), g: parseInt(value.slice(2, 4), 16), b: parseInt(value.slice(4, 6), 16)};
  }

  function blend(colour, over, share) {
    var mix = function (a, b) {
      return Math.round(a * share + b * (1 - share));
    };
    var out = {r: mix(colour.r, over.r), g: mix(colour.g, over.g), b: mix(colour.b, over.b)};
    out.hex = [out.r, out.g, out.b].map(function (value) {
      return ('0' + value.toString(16)).slice(-2);
    }).join('').toUpperCase();
    return out;
  }

  function composeFont(name, extra) {
    if (!name || (COMPOSE_FONTS.indexOf(name) < 0 && (extra || []).indexOf(name) < 0)) return 'Inter';
    var found = typeof host.commands.fontResolve === 'function' ? host.commands.fontResolve(name, 0) : null;
    return !found || found.family === name ? name : 'Inter';
  }

  function themeOf(spec) {
    var ink = colourOf(spec.ink || '1F2328');
    var accent = colourOf(spec.accent || '2E7D5B');
    var soft = spec.soft ? colourOf(spec.soft) : blend(accent, WHITE, 0.12);
    var heading = composeFont(spec.heading || spec.font);
    return {ink: ink, accent: accent, soft: soft, muted: blend(ink, WHITE, 0.55), rule: blend(ink, WHITE, 0.16), line: blend(ink, WHITE, 0.3), font: composeFont(spec.font), heading: heading, display: spec.display ? composeFont(spec.display, COMPOSE_DISPLAY) : heading};
  }

  // Compose arguments never fail: a missing or unknown value takes the default.
  function pick(op, name, choices, fallback) {
    var value = op[name];
    return typeof value === 'string' && choices.indexOf(value) >= 0 ? value : fallback;
  }

  function amount(op, name, min, max, fallback) {
    var value = typeof op[name] === 'string' ? parseFloat(op[name]) : op[name];
    return typeof value === 'number' && isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback;
  }

  function words(op, name, max) {
    var value = op[name];
    return typeof value === 'string' && value.trim() ? core.clip(value.replace(/[\r\n\t]+/g, ' ').trim(), max) : null;
  }

  function fillOf(value, fallback) {
    var theme = composer.theme;
    if (typeof value === 'string' && /^#?[0-9a-f]{6}$/i.test(value)) return colourOf(value);
    var named = {soft: theme.soft, accent: theme.accent, ink: theme.ink, none: null};
    return typeof value === 'string' && Object.prototype.hasOwnProperty.call(named, value) ? named[value] : fallback;
  }

  function dark(colour) {
    return !!colour && (0.299 * colour.r + 0.587 * colour.g + 0.114 * colour.b) / 255 < 0.6;
  }

  function styleSpecs(theme) {
    var display = ONE_WEIGHT.indexOf(theme.heading) >= 0;
    return {
      Normal: {font: theme.font, size: 10.5, colour: theme.ink, before: 0, after: 6, line: 1.25},
      Title: {font: theme.heading, size: 26, colour: theme.ink, bold: !display, before: 0, after: 4, line: 1.05},
      'Heading 1': {font: theme.heading, size: 11.5, colour: theme.accent, bold: !display, caps: true, spacing: 24, before: 16, after: 6, line: 1.1, keep: true},
      'Heading 2': {font: theme.heading, size: 11.5, colour: theme.ink, bold: !display, before: 10, after: 2, line: 1.15, keep: true},
      'Heading 3': {font: theme.font, size: 10.5, colour: theme.muted, bold: true, before: 6, after: 2, line: 1.15, keep: true},
    };
  }

  function applyTheme(doc, theme) {
    var specs = styleSpecs(theme);
    Object.keys(specs).forEach(function (name) {
      var style = doc.GetStyle(name);
      if (!style) return;
      var spec = specs[name];
      var text = style.GetTextPr();
      text.SetFontFamily(spec.font);
      text.SetFontSize(spec.size * 2);
      text.SetColor(spec.colour.r, spec.colour.g, spec.colour.b, false);
      text.SetBold(!!spec.bold);
      text.SetCaps(!!spec.caps);
      text.SetSpacing(spec.spacing || 0);
      var para = style.GetParaPr();
      para.SetSpacingBefore(spec.before * 20);
      para.SetSpacingAfter(spec.after * 20);
      para.SetSpacingLine(Math.round(spec.line * 240), 'auto');
      if (spec.keep) para.SetKeepNext(true);
    });
    composer.theme = theme;
  }

  // A frame is where the next block goes: the body, a cell, a header; `behind` is the colour under it.
  function composeFrame(content, anchor, inverse, extra) {
    var frame = {content: content, anchor: anchor, inverse: !!inverse, columns: null, behind: WHITE, width: 9000, align: null};
    Object.keys(extra || {}).forEach(function (key) {
      frame[key] = extra[key];
    });
    return frame;
  }

  function topFrame() {
    return composer.stack[composer.stack.length - 1];
  }

  function bodyWidth(doc) {
    var sections = doc.GetSections();
    var section = sections[sections.length - 1];
    return section.GetPageWidth() - section.GetPageMarginLeft() - section.GetPageMarginRight();
  }

  function bodyHeight(doc) {
    var sections = doc.GetSections();
    var section = sections[sections.length - 1];
    return section.GetPageHeight() - section.GetPageMarginTop() - section.GetPageMarginBottom();
  }

  function spacer(Api, line) {
    var paragraph = Api.CreateParagraph();
    paragraph.SetSpacingBefore(0);
    paragraph.SetSpacingAfter(0);
    paragraph.SetSpacingLine(line, 'exact');
    return paragraph;
  }

  // A container's first block goes to its top, so the container's own empty paragraph stays last.
  function place(frame, element, gapLine) {
    if (composer.breakBefore && frame === composer.stack[0]) {
      composer.breakBefore = false;
      var page = spacer(composer.api, 20);
      page.AddPageBreak();
      place(frame, page);
    }
    // Adjacent tables merge into one, so a short paragraph keeps them apart.
    if (element.GetClassType() === 'table' && frame.anchor && frame.anchor.GetClassType() === 'table') {
      var gap = spacer(composer.api, gapLine || 160);
      frame.content.AddElement(frame.anchor.GetPosInParent() + 1, gap);
      frame.anchor = gap;
    }
    if (frame.anchor) {
      frame.content.AddElement(frame.anchor.GetPosInParent() + 1, element);
    } else {
      frame.content.AddElement(0, element);
      if ((frame.columns || frame.boxed) && element.GetClassType() === 'paragraph') element.SetSpacingBefore(0);
      // A header or footer starts with an empty paragraph, which the first line replaces.
      if (frame.reuse) {
        frame.content.RemoveElement(1);
        frame.reuse = false;
      }
    }
    frame.anchor = element;
    return element;
  }

  function pageColourNow() {
    try {
      var colour = typeof api.asc_getPageColor === 'function' ? api.asc_getPageColor() : null;
      return colour && colour.get_r ? {r: colour.get_r(), g: colour.get_g(), b: colour.get_b()} : null;
    } catch (error) {
      return null;
    }
  }

  function emptyDocument(doc) {
    var first = doc.GetElement(0);
    return doc.GetElementsCount() === 1 && first.GetClassType() === 'paragraph' && !paraText(first);
  }

  function composeBegin(Api, doc, at, lang) {
    var anchor = null;
    var fresh = at === 'replace' || ((at === 'start' || at === 'end') && emptyDocument(doc));
    if (at === 'replace') doc.RemoveAllElements();
    composer.lang = lang || null;
    if (fresh && lang) doc.GetDefaultTextPr().SetLanguage(lang);
    if (!fresh && at === 'end') {
      var count = doc.GetElementsCount();
      var last = doc.GetElement(count - 1);
      anchor = last.GetClassType() === 'paragraph' && !paraText(last) ? (count > 1 ? doc.GetElement(count - 2) : null) : last;
    }
    var content = doc;
    if (/^after:/.test(at)) {
      anchor = resolve(Api, at.slice(6), 'pt');
      content = anchor.GetParent() || doc;
    }
    composer.last = composer.list = composer.table = composer.callout = composer.paragraph = null;
    composer.fresh = fresh;
    composer.breakBefore = false;
    composer.pending = {};
    composer.pageColour = pageColourNow();
    composer.sectionEnd = null;
    if (fresh) composer.tocLive = composer.tocFix = composer.tocDirty = null;
    if (fresh || !composer.theme) {
      if (fresh) applyTheme(doc, themeOf({}));
      else composer.theme = themeOf({});
    }
    composer.stack = [composeFrame(content, anchor, false, {behind: composer.pageColour || WHITE, width: bodyWidth(doc)})];
  }

  function attrsOf(list) {
    var out = {};
    (list || []).forEach(function (name) {
      out[name] = true;
    });
    return out;
  }

  function baseSize(style) {
    return {title: 26, h1: 11.5, h2: 11.5, h3: 10.5}[style] || 10.5;
  }

  function addRuns(Api, paragraph, runs, attrs, frame, style, strong) {
    var theme = composer.theme;
    var colour = attrs.accent ? (frame.inverse ? WHITE : theme.accent) : attrs.muted ? (frame.inverse ? blend(WHITE, theme.accent, 0.78) : theme.muted) : frame.inverse ? WHITE : null;
    var scale = attrs.xxxl ? COMPOSE_SCALES.xxxl : attrs.xxl ? COMPOSE_SCALES.xxl : attrs.xl ? COMPOSE_SCALES.xl : 0;
    var size = scale ? baseSize(style) * scale : attrs.small ? baseSize(style) * 0.86 : attrs.large ? baseSize(style) * 1.3 : 0;
    var fields = false;
    // A blank that ends the line is an underlined tab to a right stop at the edge.
    var last = runs.length - 1;
    while (last > 0 && !runs[last].blank && !runs[last].field && !runs[last].text.trim()) last--;
    runs.forEach(function (spec, index) {
      if (spec.field) {
        if (spec.field === 'pages') paragraph.AddPagesCount();
        else paragraph.AddPageNumber();
        fields = true;
        return;
      }
      var holder = null;
      var run;
      if (spec.link) {
        holder = Api.CreateHyperlink(spec.link, spec.text);
        run = holder.GetElement(0);
      } else {
        run = Api.CreateRun();
        if (spec.blank && index >= last) {
          paragraph.SetTabs([Math.max(1440, frame.width - 40)], ['right']);
          run.AddTabStop();
        } else if (spec.blank) {
          run.AddText(new Array(Math.round(spec.blank * 1.8) + 1).join(' '));
        } else {
          run.AddText(spec.text);
        }
        if (spec.blank) run.SetUnderline(true);
      }
      if (spec.bold || strong) run.SetBold(true);
      if (spec.italic) run.SetItalic(true);
      if (spec.initial) run.SetColor(theme.accent.r, theme.accent.g, theme.accent.b, false);
      else if (colour) run.SetColor(colour.r, colour.g, colour.b, false);
      else if (spec.link) run.SetColor(theme.accent.r, theme.accent.g, theme.accent.b, false);
      if (size) run.SetFontSize(Math.round(size * 4) / 2);
      if (attrs.display) run.SetFontFamily(theme.display);
      else if (spec.initial) run.SetFontFamily(theme.heading);
      if (attrs.caps) {
        run.SetCaps(true);
        run.SetSpacing(16);
      }
      if (attrs.spaced) run.SetSpacing(60);
      if (composer.lang) run.SetLanguage(composer.lang);
      paragraph.AddElement(holder || run);
    });
    // Page fields have no run of their own, so the paragraph carries their look.
    if (fields && colour) paragraph.SetColor(colour.r, colour.g, colour.b, false);
    if (fields && size) paragraph.SetFontSize(Math.round(size * 4) / 2);
    var align = attrs.left ? 'left' : attrs.center ? 'center' : attrs.right ? 'right' : frame.align;
    if (align) paragraph.SetJc(align);
    if (scale) paragraph.SetSpacingLine(250, 'auto');
    if (!frame.hidden) composer.paragraph = paragraph;
  }

  function initialRuns(runs) {
    var first = runs[0];
    if (!first || first.link || first.blank || first.field || !first.text.trim()) return runs;
    var text = first.text.replace(/^\s+/, '');
    return [{text: text.charAt(0), bold: first.bold, italic: first.italic, initial: true}, {text: text.slice(1), bold: first.bold, italic: first.italic}].concat(runs.slice(1));
  }

  function composeParagraph(Api, doc, frame, style, runs, attrs) {
    var paragraph = Api.CreateParagraph();
    if (style !== 'normal') paragraph.SetStyle(doc.GetStyle(COMPOSE_STYLES[style]));
    var strong = false;
    if (frame.quiet) {
      if (++frame.lines > COMPOSE_HEADER_LINES) fail('invalid', 'a header or a footer holds at most ' + COMPOSE_HEADER_LINES + ' lines');
      if (!attrs.accent && !attrs.large && !attrs.xl && !attrs.xxl && !attrs.xxxl) attrs.small = attrs.muted = true;
    }
    if (frame.signature) {
      if (frame.signature.count++) attrs.small = attrs.muted = true;
      else strong = true;
    }
    addRuns(Api, paragraph, attrs.dropcap ? initialRuns(runs) : runs, attrs, frame, style, strong);
    place(frame, paragraph);
    if (attrs.dropcap) paragraph.SetDropCap('drop', 3);
    return paragraph;
  }

  function composeCheck(Api, frame, op) {
    var colour = frame.inverse ? WHITE : composer.theme.accent;
    var paragraph = Api.CreateParagraph();
    var box = Api.CreateCheckBoxContentControl({checked: op.checked, checkedSymbol: 9745, uncheckedSymbol: 9744});
    var glyph = box.GetElement(0);
    if (glyph) {
      glyph.SetFontFamily(CHECK_FONT);
      glyph.SetColor(colour.r, colour.g, colour.b, false);
    }
    paragraph.AddInlineLvlSdt(box);
    var indent = op.level === 2 ? 720 : 360;
    paragraph.SetTabs([indent], ['left']);
    var tab = Api.CreateRun();
    tab.AddTabStop();
    paragraph.AddElement(tab);
    paragraph.SetIndLeft(indent);
    paragraph.SetIndFirstLine(-360);
    paragraph.SetSpacingAfter(60);
    addRuns(Api, paragraph, op.runs, op.attrs, frame, 'normal');
    return place(frame, paragraph);
  }

  function composeListItem(Api, doc, frame, op) {
    if (op.kind === 'check') return composeCheck(Api, frame, op);
    var list = composer.list;
    if (!list || list.frame !== frame || list.kind !== op.kind || composer.last !== 'list_item') {
      var numbering = doc.CreateNumbering(op.kind === 'number' ? 'numbered' : 'bullet');
      [0, 1].forEach(function (index) {
        var level = numbering.GetLevel(index);
        var pr = level && level.GetTextPr ? level.GetTextPr() : null;
        var colour = frame.inverse ? WHITE : composer.theme.accent;
        if (pr) pr.SetColor(colour.r, colour.g, colour.b, false);
      });
      list = composer.list = {frame: frame, kind: op.kind, numbering: numbering};
    }
    var paragraph = Api.CreateParagraph();
    paragraph.SetNumbering(list.numbering.GetLevel(op.level - 1));
    paragraph.SetSpacingAfter(60);
    paragraph.SetIndLeft(op.level === 2 ? 620 : 300);
    paragraph.SetIndFirstLine(-220);
    addRuns(Api, paragraph, op.runs, op.attrs, frame, 'normal');
    return place(frame, paragraph);
  }

  // The editor draws gridlines on borderless tables, so layout tables get hairlines in the colour behind them.
  function hiddenBorders(table, colour) {
    ['Top', 'Bottom', 'Left', 'Right', 'InsideH', 'InsideV'].forEach(function (side) {
      table['SetTableBorder' + side]('single', 2, 0, colour.r, colour.g, colour.b);
    });
  }

  function cellParagraph(cell) {
    var paragraph = cell.GetContent().GetElement(0);
    paragraph.SetSpacingAfter(0);
    return paragraph;
  }

  // Amounts, numbers and percentages, written out or as placeholders such as [amount] €.
  var NUMERIC = /^[([]?[-+−]?\s*[€$£]?\s*\d[\d   .,']*\s*(€|\$|£|%|k€|M€|EUR|USD|CHF|GBP|HT|TTC)?\s*[)\]]?$/i;
  var NUMERIC_HOLDER = /^(\[[^\]]*\]\s*(€|\$|£|%)|(€|\$|£)\s*\[[^\]]*\]|\[[^\]]*(€|\$|£|%)\s*\])$/;

  function numeric(runs) {
    var text = runs.map(function (run) {
      return run.text || '';
    }).join('').trim();
    return !!text && (NUMERIC.test(text) || NUMERIC_HOLDER.test(text));
  }

  function cellEdge(cell, side, line, colour) {
    cell['SetCellBorder' + side]('single', line || 2, 0, colour.r, colour.g, colour.b);
  }

  function composeRow(Api, frame, op) {
    var theme = composer.theme;
    var state = composer.table;
    var row;
    if (!state || state.frame !== frame || composer.last !== 'table_row') {
      var look = op.look || 'lines';
      var table = Api.CreateTable(1, op.cells.length);
      table.SetWidth('percent', 100);
      table.SetTableLayout('autofit');
      hiddenBorders(table, frame.behind);
      var rules = look === 'grid' ? ['Top', 'Bottom', 'Left', 'Right', 'InsideH', 'InsideV'] : look === 'keys' ? [] : look === 'striped' ? ['Top', 'Bottom'] : ['Top', 'Bottom', 'InsideH'];
      rules.forEach(function (side) {
        table['SetTableBorder' + side]('single', 4, 0, theme.rule.r, theme.rule.g, theme.rule.b);
      });
      table.SetTableCellMarginTop(look === 'keys' ? 30 : 70);
      table.SetTableCellMarginBottom(look === 'keys' ? 30 : 70);
      table.SetTableCellMarginLeft(look === 'keys' ? 0 : 110);
      table.SetTableCellMarginRight(110);
      if (look === 'keys' && op.cells.length === 2) {
        table.GetRow(0).GetCell(0).SetWidth('percent', 32);
        table.GetRow(0).GetCell(1).SetWidth('percent', 68);
      }
      place(frame, table);
      state = composer.table = {frame: frame, table: table, rows: 1, columns: op.cells.length, look: look, header: look !== 'plain' && look !== 'keys' && op.header !== false, numeric: []};
      row = table.GetRow(0);
    } else {
      if (state.rows >= COMPOSE_ROWS) fail('invalid', 'a table holds at most ' + COMPOSE_ROWS + ' rows');
      state.table.AddRows(state.table.GetRow(state.rows - 1).GetCell(0), 1, false);
      row = state.table.GetRow(state.rows);
      state.rows++;
      while (state.columns < op.cells.length) {
        state.table.AddColumns(state.table.GetRow(0).GetCell(state.columns - 1), 1, false);
        state.columns++;
      }
    }
    var header = state.rows === 1 && state.header;
    var data = state.rows - 1 - (state.header ? 1 : 0);
    // A new row copies the look of the row above, so every cell sets its own.
    var fill = header || op.total ? theme.soft : state.look === 'striped' && data % 2 === 1 ? blend(theme.soft, frame.behind, 0.55) : frame.behind;
    var rule = state.look === 'keys' || (state.look === 'striped' && !header) ? 0 : 4;
    var cellFrame = {inverse: !header && !op.total && frame.inverse, width: frame.width / Math.max(1, state.columns), align: null, hidden: frame.hidden};
    row.SetTableHeader(header);
    op.cells.forEach(function (runs, index) {
      var cell = row.GetCell(index);
      cell.SetShd('clear', fill.r, fill.g, fill.b, false);
      cellEdge(cell, 'Left', state.look === 'grid' ? 4 : 0, state.look === 'grid' ? theme.rule : fill);
      cellEdge(cell, 'Right', state.look === 'grid' ? 4 : 0, state.look === 'grid' ? theme.rule : fill);
      cellEdge(cell, 'Top', op.total ? 8 : rule, op.total ? theme.ink : rule ? theme.rule : fill);
      cellEdge(cell, 'Bottom', rule || (header && state.look === 'striped') ? 4 : 0, rule || header ? theme.rule : fill);
      var key = state.look === 'keys' && index === 0;
      var paragraph = cellParagraph(cell);
      addRuns(Api, paragraph, runs, key ? {muted: true} : {}, cellFrame, 'normal', header || op.total || key);
      if (header || !numeric(runs)) return;
      paragraph.SetJc('right');
      if (state.numeric[index]) return;
      state.numeric[index] = true;
      if (state.header) cellParagraph(state.table.GetRow(0).GetCell(index)).SetJc('right');
    });
    return state.table;
  }

  function composeCallout(Api, frame, op) {
    var theme = composer.theme;
    var state = composer.callout;
    if (!state || state.frame !== frame || composer.last !== 'callout') {
      var table = Api.CreateTable(1, 1);
      table.SetWidth('percent', 100);
      hiddenBorders(table, theme.soft);
      var cell = table.GetRow(0).GetCell(0);
      cell.SetShd('clear', theme.soft.r, theme.soft.g, theme.soft.b, false);
      cell.SetCellMarginTop(180);
      cell.SetCellMarginBottom(180);
      cell.SetCellMarginLeft(260);
      cell.SetCellMarginRight(260);
      place(frame, table);
      state = composer.callout = {frame: frame, table: table, content: cell.GetContent(), lines: 0};
    }
    var paragraph = state.lines ? Api.CreateParagraph() : state.content.GetElement(0);
    if (state.lines) {
      state.content.Push(paragraph);
      state.content.GetElement(state.lines - 1).SetSpacingAfter(80);
    }
    paragraph.SetSpacingAfter(0);
    addRuns(Api, paragraph, op.runs, op.attrs, frame, 'normal');
    state.lines++;
    return state.table;
  }

  function composeDivider(Api, frame, attrs) {
    var colour = frame.inverse ? WHITE : attrs.muted ? composer.theme.line : composer.theme.accent;
    var paragraph = Api.CreateParagraph();
    paragraph.SetBottomBorder('single', attrs.thick ? 18 : 6, 0, colour.r, colour.g, colour.b);
    paragraph.SetSpacingBefore(120);
    paragraph.SetSpacingAfter(200);
    paragraph.SetSpacingLine(100, 'exact');
    if (attrs.short) {
      paragraph.SetIndLeft(Math.round(frame.width * 0.4));
      paragraph.SetIndRight(Math.round(frame.width * 0.4));
    }
    return place(frame, paragraph);
  }

  function composeColumns(Api, doc, frame, op) {
    if (composer.stack.some(function (item) {
      return item.columns;
    })) fail('invalid', 'columns cannot nest: close the open columns with columns_end first');
    var theme = composer.theme;
    var table = Api.CreateTable(1, 2);
    table.SetWidth('percent', 100);
    hiddenBorders(table, frame.behind);
    var cells = [table.GetRow(0).GetCell(0), table.GetRow(0).GetCell(1)];
    var sidebar = op.side === 'left' ? 0 : 1;
    cells[sidebar].SetWidth('percent', op.width);
    cells[1 - sidebar].SetWidth('percent', 100 - op.width);
    var fill = op.fill === 'accent' ? theme.accent : op.fill === 'soft' ? theme.soft : null;
    if (fill) {
      cells[sidebar].SetShd('clear', fill.r, fill.g, fill.b, false);
      edges(cells[sidebar], 'none', fill, fill);
    }
    var pad = fill ? 320 : 0;
    if (op.height === 'page') {
      // A row's height leaves out its cell margins; keep room for the paragraph that ends the body.
      table.GetRow(0).SetHeight('atLeast', Math.max(1440, bodyHeight(doc) - 2 * pad - COMPOSE_TAIL));
    }
    cells[sidebar].SetCellMarginTop(pad);
    cells[sidebar].SetCellMarginBottom(pad);
    cells[sidebar].SetCellMarginLeft(fill ? 300 : 0);
    cells[sidebar].SetCellMarginRight(fill ? 300 : 0);
    cells[1 - sidebar].SetCellMarginTop(fill ? 320 : 0);
    cells[1 - sidebar].SetCellMarginBottom(0);
    cells[1 - sidebar].SetCellMarginLeft(sidebar === 0 ? 440 : 0);
    cells[1 - sidebar].SetCellMarginRight(sidebar === 1 ? 440 : 0);
    place(frame, table);
    var inverse = op.fill === 'accent';
    cells.forEach(function (cell) {
      var tail = cell.GetContent().GetElement(0);
      tail.SetSpacingBefore(0);
      tail.SetSpacingAfter(0);
      tail.SetSpacingLine(20, 'exact');
    });
    var looks = cells.map(function (cell, index) {
      var share = index === sidebar ? op.width : 100 - op.width;
      var inset = index === sidebar ? (fill ? 600 : 0) : 440;
      return {behind: index === sidebar && fill ? fill : frame.behind, width: Math.round(frame.width * share / 100) - inset};
    });
    var column = composeFrame(cells[0].GetContent(), null, inverse && sidebar === 0, looks[0]);
    column.columns = {table: table, cells: cells, sidebar: sidebar, inverse: inverse, index: 0, looks: looks};
    composer.stack.push(column);
  }

  function composeNext() {
    var frame = topFrame();
    if (!frame.columns || frame.columns.index !== 0) fail('invalid', 'columns_next needs open columns, in their first column');
    composer.stack.pop();
    var columns = frame.columns;
    var next = composeFrame(columns.cells[1].GetContent(), null, columns.inverse && columns.sidebar === 1, columns.looks[1]);
    next.columns = {table: columns.table, cells: columns.cells, sidebar: columns.sidebar, inverse: columns.inverse, index: 1, looks: columns.looks};
    composer.stack.push(next);
  }

  function composeEnd() {
    if (!topFrame().columns) fail('invalid', 'columns_end needs open columns');
    composer.stack.pop();
  }

  function composePage(doc, op) {
    var margins = pick(op, 'margins', Object.keys(COMPOSE_MARGINS), null);
    var size = pick(op, 'size', Object.keys(COMPOSE_PAGES), null);
    var orientation = pick(op, 'orientation', ['portrait', 'landscape'], null);
    doc.GetSections().forEach(function (section) {
      if (size || orientation) {
        var dims = size ? COMPOSE_PAGES[size] : [section.GetPageWidth(), section.GetPageHeight()];
        var short = Math.min(dims[0], dims[1]);
        var long = Math.max(dims[0], dims[1]);
        var landscape = orientation ? orientation === 'landscape' : dims[0] > dims[1] && !size;
        section.SetPageSize(landscape ? long : short, landscape ? short : long, !landscape);
      }
      if (margins) {
        var values = COMPOSE_MARGINS[margins];
        section.SetPageMargins(values[3], values[0], values[1], values[2]);
      }
    });
    var colour = op.color === undefined ? undefined : op.color === 'none' ? null : fillOf(op.color, undefined);
    if (colour !== undefined) {
      composer.pageColour = colour;
      composer.pending.pageColour = colour;
    }
    composer.stack[0].width = bodyWidth(doc);
    if (colour !== undefined) composer.stack[0].behind = colour || WHITE;
  }

  function boxing(kind) {
    var depth = composer.stack.filter(function (frame) {
      return frame.boxed || frame.columns;
    }).length;
    if (depth >= 2) fail('invalid', kind + ' cannot go here: containers nest two deep at most');
  }

  function topOnly(kind) {
    if (composer.stack.length > 1) fail('invalid', kind + ' goes in the body, not inside another block: close the open block first');
  }

  // A cell must end with a paragraph: its own stays last, one point high.
  function tail(cell) {
    var content = cell.GetContent();
    var paragraph = content.GetElement(content.GetElementsCount() - 1);
    paragraph.SetSpacingBefore(0);
    paragraph.SetSpacingAfter(0);
    paragraph.SetSpacingLine(20, 'exact');
    return paragraph;
  }

  function margins(cell, pad) {
    cell.SetCellMarginTop(pad[0]);
    cell.SetCellMarginBottom(pad[0]);
    cell.SetCellMarginLeft(pad[1]);
    cell.SetCellMarginRight(pad[1]);
  }

  function edges(cell, border, stroke, inner) {
    var line = {thin: 6, thick: 24, double: 24}[border] || 0;
    ['Top', 'Bottom', 'Left', 'Right'].forEach(function (side) {
      if (border === 'left' && side === 'Left') cellEdge(cell, side, 24, stroke);
      else if (line) cellEdge(cell, side, line, stroke);
      else cellEdge(cell, side, 0, inner);
    });
  }

  function boxTable(Api, doc, frame, spec) {
    var inner = spec.fill || frame.behind;
    var table = Api.CreateTable(1, 1);
    if (spec.bleed) {
      var sections = doc.GetSections();
      var section = sections[sections.length - 1];
      table.SetWidth('twips', section.GetPageWidth());
      table.SetTableInd(-section.GetPageMarginLeft());
    } else {
      table.SetWidth('percent', spec.width);
      if (spec.width < 100) table.SetJc('center');
    }
    hiddenBorders(table, frame.behind);
    var cell = table.GetRow(0).GetCell(0);
    if (spec.fill) cell.SetShd('clear', spec.fill.r, spec.fill.g, spec.fill.b, false);
    edges(cell, spec.border, composer.theme.accent, inner);
    var content = cell;
    var nested = null;
    if (spec.border === 'double') {
      margins(cell, [100, 100]);
      nested = Api.CreateTable(1, 1);
      nested.SetWidth('percent', 100);
      hiddenBorders(nested, inner);
      content = nested.GetRow(0).GetCell(0);
      if (spec.fill) content.SetShd('clear', spec.fill.r, spec.fill.g, spec.fill.b, false);
      edges(content, 'thin', composer.theme.accent, inner);
      cell.GetContent().AddElement(0, nested);
      tail(cell);
    }
    margins(content, spec.pad);
    if (spec.bleed) {
      content.SetCellMarginLeft(sections[sections.length - 1].GetPageMarginLeft());
      content.SetCellMarginRight(sections[sections.length - 1].GetPageMarginRight());
    }
    if (spec.valign) content.SetVerticalAlign(spec.valign);
    if (spec.height) {
      var outer = spec.height - 2 * (nested ? 100 : spec.pad[0]);
      table.GetRow(0).SetHeight('atLeast', outer);
      if (nested) nested.GetRow(0).SetHeight('atLeast', outer - 2 * spec.pad[0] - 80);
    }
    tail(content);
    place(frame, table);
    return {table: table, cell: content};
  }

  function openBox(Api, doc, frame, kind, op) {
    boxing(kind);
    var theme = composer.theme;
    var spec;
    if (kind === 'cover') {
      topOnly('a cover');
      spec = {fill: fillOf(op.fill, null), border: pick(op, 'border', ['none', 'thin', 'thick', 'double'], 'none'), pad: [480, 720], width: 100, valign: pick(op, 'valign', ['center', 'top', 'bottom'], 'center'), align: pick(op, 'align', ['center', 'left'], 'center')};
      spec.height = Math.max(2880, bodyHeight(doc) - COVER_TAIL);
    } else if (kind === 'banner') {
      spec = {fill: fillOf(op.fill, theme.accent) || theme.accent, border: 'none', pad: [400, 560], width: 100, align: pick(op, 'align', ['left', 'center'], null), bleed: !!op.bleed && composer.stack.length === 1};
    } else {
      spec = {fill: fillOf(op.fill, theme.soft), border: pick(op, 'border', ['none', 'thin', 'thick', 'left', 'double'], 'none'), pad: COMPOSE_PADS[pick(op, 'pad', ['s', 'm', 'l'], 'm')], width: Math.round(amount(op, 'width', 20, 100, 100)), align: pick(op, 'align', ['left', 'center', 'right'], null)};
    }
    var made = boxTable(Api, doc, frame, spec);
    // A tiny paragraph after a cover keeps a cover that ends the document to one page.
    if (kind === 'cover') {
      var next = frame.content.GetElement(made.table.GetPosInParent() + 1);
      var after = next && next.GetClassType() === 'paragraph' && !paraText(next) ? next : place(frame, Api.CreateParagraph());
      after.SetSpacingBefore(0);
      after.SetSpacingAfter(0);
      after.SetSpacingLine(240, 'auto');
      after.SetFontSize(2);
      frame.anchor = after;
    }
    var width = spec.bleed ? frame.width : Math.round(frame.width * spec.width / 100) - 2 * spec.pad[1] - (spec.border === 'double' ? 240 : 0);
    composer.stack.push(composeFrame(made.cell.GetContent(), null, dark(spec.fill), {boxed: true, behind: spec.fill || frame.behind, width: width, align: spec.align, cover: kind === 'cover'}));
    return made.table;
  }

  // Cell spacing holds only on a table's first row, so each row of cards is its own table.
  function gridRow(Api, grid) {
    var parent = grid.parent;
    var table = Api.CreateTable(1, grid.cols);
    // Cell spacing also insets the outer cards: in the body the row widens to keep them on the text edges.
    if (parent === composer.stack[0]) {
      table.SetWidth('twips', parent.width + 2 * grid.gap);
      table.SetTableInd(-grid.gap);
    } else {
      table.SetWidth('percent', 100);
    }
    table.SetCellSpacing(grid.gap);
    hiddenBorders(table, parent.behind);
    var inner = grid.fill || parent.behind;
    for (var c = 0; c < grid.cols; c++) {
      var cell = table.GetRow(0).GetCell(c);
      cell.SetWidth('percent', Math.floor(100 / grid.cols));
      if (grid.fill) cell.SetShd('clear', grid.fill.r, grid.fill.g, grid.fill.b, false);
      edges(cell, grid.border, composer.theme.line, inner);
      margins(cell, grid.fill || grid.border !== 'none' ? COMPOSE_PADS.m : [0, 0]);
      tail(cell);
    }
    place(parent, table, 20);
    grid.table = table;
    grid.index = 0;
    return table;
  }

  function gridCard(grid) {
    var cell = grid.table.GetRow(0).GetCell(grid.index);
    var pad = grid.fill || grid.border !== 'none' ? COMPOSE_PADS.m[1] : 0;
    var width = Math.round((grid.parent.width - (grid.cols - 1) * grid.gap) / grid.cols) - 2 * pad;
    return composeFrame(cell.GetContent(), null, dark(grid.fill), {boxed: true, behind: grid.fill || grid.parent.behind, width: width, align: grid.align, grid: grid});
  }

  function openGrid(Api, frame, op) {
    boxing('a grid');
    var grid = {parent: frame, cols: Math.round(amount(op, 'cols', 2, 4, 2)), fill: fillOf(op.fill, composer.theme.soft), border: pick(op, 'border', ['none', 'thin'], 'none'), gap: COMPOSE_GAPS[pick(op, 'gap', ['s', 'm', 'l'], 'm')], align: pick(op, 'align', ['left', 'center'], null), cards: 1};
    var table = gridRow(Api, grid);
    composer.stack.push(gridCard(grid));
    return table;
  }

  function gridNext(Api, frame) {
    var grid = frame.grid;
    if (grid.cards >= COMPOSE_CARDS) fail('invalid', 'a grid holds at most ' + COMPOSE_CARDS + ' cards');
    settle(frame);
    composer.stack.pop();
    grid.cards++;
    if (++grid.index === grid.cols) gridRow(Api, grid);
    composer.stack.push(gridCard(grid));
  }

  function gridClose(frame) {
    var grid = frame.grid;
    var blank = grid.parent.behind;
    for (var c = grid.index + 1; c < grid.cols; c++) {
      var cell = grid.table.GetRow(0).GetCell(c);
      cell.SetShd('clear', blank.r, blank.g, blank.b, false);
      edges(cell, 'none', blank, blank);
    }
  }

  function openSignature(Api, frame, op) {
    boxing('a signature');
    var align = pick(op, 'align', ['right', 'left', 'center'], 'right');
    var table = Api.CreateTable(1, align === 'center' ? 1 : 2);
    table.SetWidth('percent', align === 'center' ? 50 : 100);
    if (align === 'center') table.SetJc('center');
    hiddenBorders(table, frame.behind);
    var cells = [];
    for (var c = 0; c < (align === 'center' ? 1 : 2); c++) {
      var cell = table.GetRow(0).GetCell(c);
      edges(cell, 'none', frame.behind, frame.behind);
      margins(cell, [0, c ? 240 : 0]);
      cell.SetCellMarginRight(c ? 0 : 240);
      tail(cell);
      cells.push(cell);
    }
    place(frame, table);
    var block = {parent: frame, cells: cells, used: [], label: words(op, 'label', 80)};
    signatory(Api, block, align === 'right' ? 1 : 0);
    return table;
  }

  function signatory(Api, block, index) {
    var theme = composer.theme;
    var parent = block.parent;
    block.used.push(index);
    var frame = composeFrame(block.cells[index].GetContent(), null, parent.inverse, {boxed: true, behind: parent.behind, width: Math.round(parent.width / block.cells.length) - 240, align: parent.align, signature: {count: 0, block: block}});
    composer.stack.push(frame);
    if (block.label) {
      var label = Api.CreateParagraph();
      addRuns(Api, label, [{text: block.label}], {muted: true, small: true}, frame, 'normal');
      place(frame, label);
    }
    var line = spacer(Api, 760);
    var ink = parent.inverse ? WHITE : theme.line;
    line.SetBottomBorder('single', 6, 0, ink.r, ink.g, ink.b);
    line.SetSpacingAfter(80);
    place(frame, line);
  }

  function signatureNext(Api, frame) {
    var block = frame.signature.block;
    if (block.used.length >= block.cells.length) fail('invalid', 'a signature block holds ' + (block.cells.length === 1 ? 'one signatory when centered' : 'two signatories'));
    composer.stack.pop();
    signatory(Api, block, block.used[0] ? 0 : 1);
  }

  function openHeader(Api, doc, kind, op) {
    topOnly('a ' + kind);
    var section = doc.GetSections()[0];
    var content = kind === 'header' ? section.GetHeader('default', true) : section.GetFooter('default', true);
    if (composer.fresh) {
      content.RemoveAllElements();
      if (!content.GetElementsCount()) content.Push(Api.CreateParagraph());
    }
    var first = content.GetElement(0);
    var empty = content.GetElementsCount() === 1 && first.GetClassType() === 'paragraph' && !paraText(first);
    if (pick(op, 'first', ['none', 'same'], 'same') === 'none') {
      section.SetTitlePage(true);
      if (kind === 'header') section.GetHeader('title', true);
      else section.GetFooter('title', true);
    }
    composer.stack.push(composeFrame(content, empty ? null : content.GetElement(content.GetElementsCount() - 1), false, {hidden: true, quiet: true, lines: 0, reuse: empty, behind: composer.pageColour || WHITE, width: bodyWidth(doc), header: kind}));
  }

  // A flow is a section with columns between two continuous breaks; its last paragraph carries the section.
  function openFlow(Api, doc, frame, op) {
    topOnly('a flow');
    var cols = Math.round(amount(op, 'cols', 2, 3, 2));
    var before = frame.anchor;
    if (before && before.GetClassType() !== 'paragraph') before = place(frame, spacer(Api, 20));
    if (before && before !== composer.sectionEnd) doc.CreateSection(before);
    var end = place(frame, spacer(Api, 20));
    var section = doc.CreateSection(end);
    section.SetEqualColumns(cols, 567);
    section.SetType('continuous');
    doc.GetFinalSection().SetType('continuous');
    composer.stack.push(composeFrame(doc, before, false, {behind: frame.behind, width: Math.round((frame.width - (cols - 1) * 567) / cols), flow: {end: end, parent: frame}}));
    return end;
  }

  function settle(frame) {
    var last = frame.anchor;
    if (frame.boxed && !frame.signature && last && last.GetClassType() === 'paragraph') last.SetSpacingAfter(0);
  }

  function composeOpen(Api, doc, frame, op) {
    var kind = pick(op, 'kind', ['cover', 'box', 'banner', 'grid', 'signature', 'header', 'footer', 'flow'], null);
    if (!kind) fail('invalid', 'open needs a kind: cover, box, banner, grid, signature, header, footer or flow');
    if (kind === 'grid') return openGrid(Api, frame, op);
    if (kind === 'signature') return openSignature(Api, frame, op);
    if (kind === 'header' || kind === 'footer') return openHeader(Api, doc, kind, op);
    if (kind === 'flow') {
      openFlow(Api, doc, frame, op);
      return null;
    }
    return openBox(Api, doc, frame, kind, op);
  }

  function composeNextAny(Api) {
    var frame = topFrame();
    if (frame.columns) return composeNext();
    if (frame.grid) return gridNext(Api, frame);
    if (frame.signature) return signatureNext(Api, frame);
    fail('invalid', 'next needs open columns, a grid or a signature');
  }

  function composeClose() {
    var frame = topFrame();
    if (frame.columns) return composeEnd();
    if (composer.stack.length < 2) fail('invalid', 'close needs an open block');
    settle(frame);
    if (frame.grid) gridClose(frame);
    composer.stack.pop();
    if (frame.cover) composer.breakBefore = true;
    if (frame.flow) {
      frame.flow.parent.anchor = frame.flow.end;
      composer.sectionEnd = frame.flow.end;
    }
  }

  // A builder script cannot insert a table of contents: the editor does it right after the script.
  function composeToc(Api, frame, op) {
    topOnly('the table of contents');
    if (composer.tocLive || composer.pending.toc) fail('invalid', 'a document holds one table of contents');
    var title = words(op, 'title', 80);
    if (title) {
      var theme = composer.theme;
      var spec = styleSpecs(theme)['Heading 1'];
      var heading = Api.CreateParagraph();
      var run = Api.CreateRun();
      run.AddText(title);
      run.SetFontFamily(spec.font);
      run.SetFontSize(Math.round(spec.size * 1.6 * 2));
      run.SetColor(theme.accent.r, theme.accent.g, theme.accent.b, false);
      run.SetBold(!!spec.bold);
      run.SetCaps(true);
      run.SetSpacing(24);
      if (composer.lang) run.SetLanguage(composer.lang);
      heading.AddElement(run);
      heading.SetSpacingAfter(240);
      heading.SetKeepNext(true);
      place(frame, heading);
    }
    var prev = frame.anchor;
    var holder = place(frame, Api.CreateParagraph());
    composer.pending.toc = {holder: holder, prev: prev, levels: Math.round(amount(op, 'levels', 1, 3, 2))};
    return holder;
  }

  function fixTocAnchor(doc) {
    var fix = composer.tocFix;
    composer.tocFix = null;
    if (composer.stack[0].anchor !== fix.holder) return;
    var start = fix.prev && alive(fix.prev) ? fix.prev.GetPosInParent() + 1 : 0;
    for (var i = start; i < doc.GetElementsCount(); i++) {
      if (doc.GetElement(i).GetClassType() !== 'blockLvlSdt') continue;
      var next = doc.GetElement(i + 1);
      composer.stack[0].anchor = next && next.GetClassType() === 'paragraph' ? next : doc.GetElement(i);
      return;
    }
  }

  function composeImage(Api, doc, frame, op) {
    var ratio = COMPOSE_RATIOS[pick(op, 'ratio', Object.keys(COMPOSE_RATIOS), '4:3')];
    var width = Math.round(frame.width * amount(op, 'width', 20, 100, 100) / 100);
    var height = Math.round(width * ratio);
    var tallest = Math.round(bodyHeight(doc) * 0.55);
    if (height > tallest) {
      width = Math.round(width * tallest / height);
      height = tallest;
    }
    var align = pick(op, 'align', ['center', 'left', 'right'], frame.align || 'center');
    var caption = words(op, 'caption', 200);
    // The caption shares the picture's paragraph: balanced columns ignore "keep with next".
    var paragraph = Api.CreateParagraph();
    paragraph.AddInlineLvlSdt(Api.CreatePictureContentControl(width * 635, height * 635));
    if (caption) {
      paragraph.AddLineBreak();
      addRuns(Api, paragraph, [{text: caption}], {muted: true, small: true}, frame, 'normal');
      paragraph.SetKeepLines(true);
    }
    paragraph.SetJc(align);
    paragraph.SetSpacingAfter(160);
    place(frame, paragraph);
    if (!frame.hidden) composer.paragraph = paragraph;
    return paragraph;
  }

  function composeSpace(Api, frame, op) {
    var size = pick(op, 'size', Object.keys(COMPOSE_SPACES), null);
    return place(frame, size ? spacer(Api, COMPOSE_SPACES[size]) : Api.CreateParagraph());
  }

  function runsArg(op, label) {
    var list = read.list(op, 'runs', {required: true, max: 200});
    return list.map(function (run, index) {
      var name = label + '.runs[' + index + ']';
      read.object(run, name);
      // A blank's width is in characters.
      var blank = run.blank === undefined ? 0 : Math.round(amount(run, 'blank', 3, 80, 0));
      var field = pick(run, 'field', ['page', 'pages'], null);
      var text = blank || field ? '' : read.string(run, 'text', {required: true, empty: true, trim: false, max: 5000});
      if (/[\r\n]/.test(text)) fail('invalid', name + '.text has a line break: one paragraph per line');
      var link = blank || field ? null : read.string(run, 'link', {max: 2000});
      if (link && !COMPOSE_LINKS.test(link)) fail('invalid', name + '.link must start with https://, http:// or mailto:');
      return {text: text, bold: read.bool(run, 'bold', false), italic: read.bool(run, 'italic', false), link: link || null, blank: blank, field: field};
    });
  }

  function attrsArg(op) {
    var list = Array.isArray(op.attrs) ? op.attrs : [];
    return attrsOf(list.filter(function (name) {
      return COMPOSE_ATTRS.indexOf(name) >= 0;
    }));
  }

  function composeOp(Api, doc, op, label) {
    read.object(op, label);
    var kind = read.choice(op, 'op', ['begin', 'theme', 'page', 'paragraph', 'list_item', 'table_row', 'callout', 'divider', 'space', 'pagebreak', 'columns_begin', 'columns_next', 'columns_end', 'open', 'next', 'close', 'toc', 'image'], {required: true});
    if (kind === 'begin') {
      var at = read.string(op, 'at', {required: true, max: 20});
      if (!/^(replace|start|end|after:[pt]\d{1,6})$/.test(at)) fail('invalid', label + '.at must be replace, start, end or after:<handle>');
      var lang = read.string(op, 'lang', {max: 20});
      if (lang && !/^[a-z]{2,3}(-[A-Za-z]{2,4})?$/.test(lang)) fail('invalid', label + '.lang must be a language tag such as fr-FR');
      composeBegin(Api, doc, at, lang);
      return {kind: kind};
    }
    if (!composer.stack) fail('invalid', 'compose has not begun: send {op: "begin", at} first');
    var frame = topFrame();
    var top = composer.stack.length === 1;
    var made = null;
    if (kind === 'theme') {
      var colour = function (name) {
        var value = read.colour(op, name);
        return value ? value.hex : undefined;
      };
      applyTheme(doc, themeOf({ink: colour('ink'), accent: colour('accent'), soft: colour('soft'), font: read.string(op, 'font', {max: 80}), heading: read.string(op, 'heading', {max: 80}), display: words(op, 'display', 80)}));
    } else if (kind === 'page') {
      composePage(doc, op);
    } else if (kind === 'paragraph') {
      var style = read.choice(op, 'style', Object.keys(COMPOSE_STYLES), {fallback: 'normal'});
      if (/^h[123]$/.test(style) && !frame.hidden) composer.pending.headings = true;
      made = composeParagraph(Api, doc, frame, style, runsArg(op, label), attrsArg(op));
    } else if (kind === 'list_item') {
      made = composeListItem(Api, doc, frame, {kind: read.choice(op, 'kind', ['bullet', 'number', 'check'], {required: true}), level: read.integer(op, 'level', {min: 1, max: 2, fallback: 1}), checked: op.checked === true, runs: runsArg(op, label), attrs: attrsArg(op)});
    } else if (kind === 'table_row') {
      var cells = read.list(op, 'cells', {required: true, max: COMPOSE_CELLS}).map(function (cell, index) {
        return runsArg({runs: cell}, label + '.cells[' + index + ']');
      });
      made = composeRow(Api, frame, {cells: cells, header: read.bool(op, 'header', true), look: pick(op, 'look', ['lines', 'striped', 'grid', 'plain', 'keys'], null), total: op.total === true});
    } else if (kind === 'callout') {
      made = composeCallout(Api, frame, {runs: runsArg(op, label), attrs: attrsArg(op)});
    } else if (kind === 'divider') {
      made = composeDivider(Api, frame, attrsArg(op));
    } else if (kind === 'space') {
      made = composeSpace(Api, frame, op);
    } else if (kind === 'open') {
      made = composeOpen(Api, doc, frame, op);
    } else if (kind === 'next') {
      composeNextAny(Api);
    } else if (kind === 'close') {
      composeClose();
    } else if (kind === 'toc') {
      made = composeToc(Api, frame, op);
    } else if (kind === 'image') {
      made = composeImage(Api, doc, frame, op);
    } else if (kind === 'pagebreak') {
      if (composer.stack.length > 1) fail('invalid', 'a page break goes in the body, not in a column');
      var page = Api.CreateParagraph();
      page.AddPageBreak();
      made = place(frame, page);
    } else if (kind === 'columns_begin') {
      composeColumns(Api, doc, frame, {side: read.choice(op, 'side', ['left', 'right'], {required: true}), width: Math.max(20, Math.min(45, read.number(op, 'width', {fallback: 33}))), fill: read.choice(op, 'fill', ['none', 'soft', 'accent'], {fallback: 'soft'}), height: read.choice(op, 'height', ['auto', 'page'], {fallback: 'auto'})});
      made = topFrame().columns.table;
    } else if (kind === 'columns_next') {
      composeNext();
    } else if (kind === 'columns_end') {
      composeEnd();
    }
    composer.last = kind;
    return {kind: kind, made: made, body: top};
  }

  // Steps a builder script cannot take run in the editor right after it.
  function composeEditorSteps(steps) {
    composer.pending = {};
    if (steps.pageColour !== undefined && typeof api.asc_putPageColor === 'function') {
      var colour = steps.pageColour;
      api.asc_putPageColor(colour ? new Asc.asc_CColor(colour.r, colour.g, colour.b) : null);
    }
    if (steps.toc && typeof host.commands.refsTocApply === 'function') {
      host.commands.refsTocApply('toc', {hyperlink: true, showPages: true, rightTab: true, leader: Asc.c_oAscTabLeader.Dot, stylesType: Asc.c_oAscTOCStylesType.Current, styles: [], outlineStart: 1, outlineEnd: steps.toc.levels});
      composer.tocLive = true;
      composer.tocFix = {prev: steps.toc.prev, holder: steps.toc.holder};
      composer.tocDirty = true;
    } else if (steps.headings && composer.tocLive && typeof host.commands.refsTocUpdate === 'function') {
      host.commands.refsTocUpdate(false, false);
      composer.tocDirty = true;
    }
  }

  // Counting the pages lays the document out, so the contents get the final page numbers.
  core.turnEnding.push(function () {
    if (!composer.tocDirty || typeof host.commands.refsTocUpdate !== 'function') return;
    composer.tocDirty = false;
    api.getJsApi().GetDocument().GetPageCount();
    host.commands.refsTocUpdate(true, false);
  });

  // The body must end with a paragraph, not a table.
  function ensureTail(Api, doc) {
    var last = doc.GetElement(doc.GetElementsCount() - 1);
    if (last && last.GetClassType() === 'table') doc.Push(Api.CreateParagraph());
  }

  function followWriting(doc) {
    var range = composer.paragraph && composer.paragraph.GetRange ? composer.paragraph.GetRange() : null;
    if (range) doc.MoveCursorToPos(range.GetEndPos());
  }

  core.tools({
    get_outline: {
      kind: 'read',
      run: function (args) {
        var from = read.handle(args, 'from');
        var limit = read.integer(args, 'limit', {min: 1, max: OUTLINE_LIMIT, fallback: 200});
        return reading(function (Api, doc) {
          var result = outline(Api, from, limit, core.LIMITS.read * 2);
          return {text: outlineText(result, usefulStyles(doc)), count: result.lines.length};
        });
      },
    },

    read_text: {
      kind: 'read',
      run: function (args) {
        var from = read.handle(args, 'from', {required: true});
        var to = read.handle(args, 'to');
        return reading(function (Api, doc) {
          if (from === 'sel') {
            var pin = pinRange(Api);
            return {text: '[sel] ' + (pin.range ? textOf(pin.range) : '(empty: the cursor is in ' + remember(pin.paragraph) + ')'), count: 1};
          }
          resolve(Api, from, 'pt');
          if (to) resolve(Api, to, 'pt');
          var out = [];
          var size = 0;
          var started = false;
          var cut = false;
          var done = false;
          walk(doc, function (element) {
            var handle = remember(element);
            if (!started && handle !== from) return;
            started = true;
            var block = markdownOf(element, handle);
            if (size + block.length > core.LIMITS.read) {
              cut = true;
              return false;
            }
            size += block.length + 1;
            out.push(block);
            if (!to || handle === to) {
              done = true;
              return false;
            }
          });
          if (to && !done && !cut) fail('invalid', to + ' comes before ' + from);
          var text = out.join('\n');
          if (cut) text += '\n… cut at ' + core.LIMITS.read + ' characters: continue with read_text from the next handle.';
          return {text: text, count: out.length};
        });
      },
    },

    find_text: {
      kind: 'read',
      run: function (args) {
        var query = read.string(args, 'query', {required: true, max: 500, trim: false});
        var matchCase = read.bool(args, 'match_case', false);
        var limit = read.integer(args, 'limit', {min: 1, max: 50, fallback: 20});
        var needle = matchCase ? query : query.toLowerCase();
        return reading(function (Api, doc) {
          var lines = [];
          var total = 0;
          function scan(paragraph, table) {
            var text = paraText(paragraph);
            var haystack = matchCase ? text : text.toLowerCase();
            for (var at = haystack.indexOf(needle); at >= 0; at = haystack.indexOf(needle, at + needle.length)) {
              total++;
              if (lines.length >= limit) continue;
              var before = text.slice(Math.max(0, at - 50), at);
              var after = text.slice(at + query.length, at + query.length + 50);
              var where = table ? ' (in ' + remember(table) + ')' : '';
              lines.push(remember(paragraph) + where + ' · ' + oneLine((before ? '…' + before : '') + '«' + text.slice(at, at + query.length) + '»' + (after ? after + '…' : ''), 260));
            }
          }
          walk(doc, function (element) {
            if (element.GetClassType() === 'paragraph') {
              scan(element, null);
              return;
            }
            var size = tableSize(element);
            for (var r = 0; r < size.rows; r++) {
              var row = element.GetRow(r);
              for (var c = 0; c < row.GetCellsCount(); c++) {
                eachParagraph(row.GetCell(c).GetContent(), function (paragraph) {
                  scan(paragraph, element);
                });
              }
            }
          });
          var head = total ? total + ' match' + (total > 1 ? 'es' : '') + (total > lines.length ? ', first ' + lines.length + ' shown' : '') + ':' : 'No match for "' + core.clip(query, 80) + '".';
          return {text: [head].concat(lines).join('\n'), count: total};
        });
      },
    },

    replace_text: {
      kind: 'write',
      run: function (args, context) {
        var handle = read.handle(args, 'handle', {required: true});
        var find = read.string(args, 'find', {max: 2000, trim: false});
        var text = read.string(args, 'text', {required: true, empty: true, trim: false, max: 10000});
        inScope(context, handle);
        return write(context, function (Api, doc) {
          return replacing(Api, doc, handle, find, text, context);
        });
      },
    },

    replace_paragraphs: {
      kind: 'write',
      run: function (args, context) {
        var items = core.batch.items(args, function (entry, field) {
          return {
            handle: field('handle', read.handle, {required: true}),
            find: field('find', read.string, {max: 2000, trim: false}),
            text: field('text', read.string, {required: true, empty: true, trim: false, max: 20000}),
          };
        }, 'handle');
        items.forEach(function (item) {
          inScope(context, item.handle);
        });
        if (items.some(function (item) {
          return item.handle === 'sel';
        })) {
          items.forEach(function (item) {
            if (item.handle !== 'sel' && pinParagraphIds().indexOf(book.key(item.handle)) >= 0) {
              fail('invalid', item.handle + ' is inside the selection that sel already replaces: give one or the other');
            }
          });
        }
        return write(context, function (Api, doc) {
          var order = documentOrder(doc);
          var steps = core.batch.prepare(items, 'replace_paragraphs', function (item) {
            var key = item.handle === 'sel' ? core.pin && core.pin.startId : book.key(item.handle);
            return {at: order.hasOwnProperty(key) ? order[key] : -1, apply: replacing(Api, doc, item.handle, item.find, item.text, context)};
          });
          return function () {
            var done = steps.slice().sort(function (a, b) {
              return b.at - a.at;
            }).map(function (step) {
              step.result = step.apply();
              return step;
            });
            var parts = steps.map(function (step) {
              return step.result.changed[0] + ' «' + oneLine(step.result.now, 60) + '»';
            });
            var many = steps.length + ' paragraph' + (steps.length > 1 ? 's' : '');
            return {
              text: (context.review === 'suggest' ? 'Suggested new text for ' : 'Replaced the text of ') + many + ': ' + parts.join(', ') + '.',
              count: done.length,
              changed: steps.map(function (step) {
                return step.result.changed[0];
              }),
            };
          };
        });
      },
    },

    compose_apply: {
      kind: 'write',
      run: function (args, context) {
        var ops = read.list(args, 'ops', {required: true, max: COMPOSE_OPS});
        var failed = null;
        return write({review: 'apply', author: context.author, pin: null}, function (Api, doc) {
          return function () {
            var names = [];
            var applied = 0;
            composer.api = Api;
            composer.pending = {};
            if (composer.tocFix && composer.stack) fixTocAnchor(doc);
            for (var i = 0; i < ops.length; i++) {
              var done;
              try {
                done = composeOp(Api, doc, ops[i], 'ops[' + i + ']');
              } catch (error) {
                failed = {index: i, op: ops[i] && ops[i].op, error: error instanceof core.Failure ? error : new core.Failure('failed', core.clip(String((error && error.message) || error), 200))};
                break;
              }
              applied++;
              if (done.made && done.body) {
                var name = remember(done.made);
                if (names.indexOf(name) < 0) names.push(name);
              }
            }
            if (composer.stack) {
              ensureTail(Api, doc);
              // The editor inserts the contents where the caret is.
              if (composer.pending.toc) composer.pending.toc.holder.Select();
              else followWriting(doc);
            }
            return {text: 'Composed ' + applied + ' op' + (applied === 1 ? '' : 's') + '.', count: applied, changed: names};
          };
        }).then(function (result) {
          composeEditorSteps(composer.pending);
          if (typeof api.scrollToTarget === 'function') api.scrollToTarget();
          if (!failed) return result;
          var error = new core.Failure(failed.error.code, 'ops[' + failed.index + '] (' + (failed.op || 'unknown') + '): ' + failed.error.message.replace(/\.?$/, '.') + (result.count ? ' The ' + result.count + ' op' + (result.count === 1 ? '' : 's') + ' before it ' + (result.count === 1 ? 'is' : 'are') + ' written.' : ''));
          error.index = failed.index;
          throw error;
        });
      },
    },

    replace_all: {
      kind: 'write',
      run: function (args, context) {
        var find = read.string(args, 'find', {required: true, max: 2000, trim: false});
        var text = read.string(args, 'text', {required: true, empty: true, trim: false, max: 20000});
        var matchCase = read.bool(args, 'match_case', false);
        var wholeWord = read.bool(args, 'whole_word', false);
        var suggesting = context.review === 'suggest';
        return write(context, function (Api, doc) {
          var pinned = context.pin ? pinRange(Api) : null;
          if (pinned && !pinned.range) fail('invalid', 'The pinned selection is empty');
          var from = pinned ? pinned.range.GetStartPos() : -Infinity;
          var to = pinned ? pinned.range.GetEndPos() : Infinity;
          var targets = [];
          var held = [];
          var total = 0;
          doc.GetAllParagraphs().forEach(function (paragraph) {
            var found = matchesIn(paragraph, find, matchCase, wholeWord);
            if (pinned) {
              if (!found.aligned) return;
              found.hits = found.hits.filter(function (range) {
                return range.GetStartPos() >= from && range.GetEndPos() <= to;
              });
            }
            var count = found.aligned ? found.hits.length : found.spots.length;
            if (!count) return;
            if (suggesting && revisionUsers(paragraph).some(function (user) {
              return user !== 'uid-' + context.author.name;
            })) held.push(paragraph);
            found.paragraph = paragraph;
            targets.push(found);
            total += count;
          });
          var where = pinned ? 'the selection' : 'the document';
          if (!total) fail('invalid', 'No occurrence of "' + core.clip(find, 80) + '" in ' + where + ': nothing was changed.');
          if (total > REPLACE_ALL_LIMIT) fail('invalid', total + ' occurrences of "' + core.clip(find, 80) + '": more than ' + REPLACE_ALL_LIMIT + ' in one step. Narrow the search (match_case, whole_word) or replace part by part.');
          if (held.length) fail('locked', held.map(ownerName).join(', ') + ' hold suggestions from another person: they must be accepted or rejected before the assistant changes them. Nothing was written.');
          return function () {
            var names = [];
            targets.forEach(function (target) {
              if (target.aligned) {
                for (var i = target.hits.length - 1; i >= 0; i--) {
                  if (suggesting) suggestIn(target.hits[i], text);
                  else replaceIn(Api, target.hits[i], text);
                }
              } else {
                suggestWhole(target.paragraph, replacedText(target.text, target.spots, find.length, text));
              }
              var name = rememberOwner(target.paragraph);
              if (names.indexOf(name) < 0) names.push(name);
            });
            var listed = names.slice(0, 40).join(', ') + (names.length > 40 ? ', …' : '');
            return {
              text: (suggesting ? 'Suggested replacing ' : 'Replaced ') + total + ' occurrence' + (total > 1 ? 's' : '') + ' of "' + core.clip(find, 80) + '" with "' + core.clip(text, 80) + '" in ' + listed + '.',
              count: total,
              changed: names,
            };
          };
        });
      },
    },

    insert_paragraphs: {
      kind: 'write',
      run: function (args, context) {
        var after = read.handle(args, 'after', {required: true, extra: ['start', 'end']});
        var list = read.list(args, 'paragraphs', {required: true, max: 200});
        return write(context, function (Api, doc) {
          var specs = paragraphSpecs(doc, list);
          var anchor = anchorOf(Api, after, context);
          return function () {
            var numberings = {};
            var made = specs.map(function (spec) {
              var paragraph = newParagraph(Api, doc, spec, numberings);
              insertAfter(doc, anchor, paragraph);
              return paragraph;
            });
            var handles = made.map(remember);
            if (context.pin) core.pin.paragraphs = core.pin.paragraphs.concat(made.map(function (paragraph) {
              return paragraph.GetInternalId();
            }));
            return {text: 'Inserted ' + handles.length + ' paragraph' + (handles.length > 1 ? 's' : '') + ': ' + handles.map(function (h, i) {
              return h + ' ' + summary(specs[i].text);
            }).join(', '), count: handles.length, changed: handles};
          };
        });
      },
    },

    delete_paragraphs: {
      kind: 'write',
      run: function (args, context) {
        var handles = handlesArg(args, 'handles', 200);
        handles.forEach(function (handle) {
          inScope(context, handle);
        });
        return write(context, function (Api, doc) {
          var targets = handles.map(function (handle) {
            if (handle === 'sel') {
              var pin = pinRange(Api);
              if (!pin.range) fail('invalid', 'The pinned selection is empty');
              return {handle: handle, range: pin.range};
            }
            return {handle: handle, element: checked(Api, handle, 'pt')};
          });
          return function () {
            targets.forEach(function (target) {
              if (target.range) target.range.Delete();
              else target.element.Delete();
            });
            return {text: 'Deleted ' + handles.join(', ') + '.', count: targets.length, changed: handles};
          };
        });
      },
    },

    move_paragraphs: {
      kind: 'write',
      run: function (args, context) {
        var handles = handlesArg(args, 'handles', 200);
        var after = read.handle(args, 'after', {required: true, extra: ['start', 'end']});
        if (handles.indexOf('sel') >= 0) fail('invalid', 'Move paragraphs by their handles, not sel');
        if (handles.indexOf(after) >= 0) fail('invalid', 'after cannot be one of the moved paragraphs');
        handles.forEach(function (handle) {
          inScope(context, handle);
        });
        return write(context, function (Api, doc) {
          var elements = handles.map(function (handle) {
            var element = checked(Api, handle, 'pt');
            if (context.review === 'suggest') movableAsSuggestion(element, handle);
            return element;
          });
          var anchor = anchorOf(Api, after, context);
          return function () {
            var copies = elements.map(function (element) {
              if (context.review === 'suggest') return trackedCopy(Api, doc, anchor, element);
              var copy = element.Copy();
              insertAfter(doc, anchor, copy);
              return copy;
            });
            elements.forEach(function (element) {
              element.Delete();
            });
            var moved = copies.map(remember);
            return {text: 'Moved ' + handles.length + ' block' + (handles.length > 1 ? 's' : '') + ' after ' + after + '. New handles: ' + handles.map(function (h, i) {
              return h + ' → ' + moved[i];
            }).join(', '), count: moved.length, changed: moved};
          };
        });
      },
    },

    set_style: {
      kind: 'write',
      run: function (args, context) {
        var handles = handlesArg(args, 'handles', 200);
        var name = read.string(args, 'style', {required: true, max: 80});
        handles.forEach(function (handle) {
          inScope(context, handle);
        });
        return write(context, function (Api, doc) {
          var style = findStyle(doc, name, 'paragraph');
          var paragraphs = paragraphTargets(Api, doc, handles);
          return function () {
            paragraphs.forEach(function (paragraph) {
              if (context.review !== 'suggest') {
                paragraph.SetStyle(style);
                return;
              }
              selectParagraph(paragraph);
              api.put_Style(style.GetName());
            });
            var changed = paragraphs.map(remember);
            return {text: 'Applied style ' + style.GetName() + ' to ' + changed.join(', ') + '.', count: changed.length, changed: changed};
          };
        });
      },
    },

    format_text: {
      kind: 'write',
      run: function (args, context) {
        var handles = handlesArg(args, 'handles', 200);
        var find = read.string(args, 'find', {max: 2000, trim: false});
        var bold = read.bool(args, 'bold');
        var italic = read.bool(args, 'italic');
        var underline = read.bool(args, 'underline');
        var strike = read.bool(args, 'strike');
        var color = read.colour(args, 'color');
        var highlight = read.has(args, 'highlight') ? highlightArg(args) : undefined;
        var size = read.number(args, 'size', {min: 1, max: 400});
        var font = read.string(args, 'font', {max: 80});
        if ([bold, italic, underline, strike, color, highlight, size, font].every(function (value) {
          return value === undefined;
        })) fail('invalid', 'Give at least one of bold, italic, underline, strike, color, highlight, size, font');
        handles.forEach(function (handle) {
          inScope(context, handle);
        });
        return write(context, function (Api, doc) {
          var ranges = [];
          handles.forEach(function (handle) {
            ranges = ranges.concat(rangesOf(Api, handle, find, true));
          });
          return function () {
            ranges.forEach(function (range) {
              if (bold !== undefined) range.SetBold(bold);
              if (italic !== undefined) range.SetItalic(italic);
              if (underline !== undefined) range.SetUnderline(underline);
              if (strike !== undefined) range.SetStrikeout(strike);
              if (color) range.SetColor(apiColour(Api, color));
              if (highlight) {
                if (highlight.name) range.SetHighlight(highlight.name);
                else range.SetShd('clear', apiColour(Api, highlight.colour));
              }
              if (size !== undefined) range.SetFontSize(Math.round(size * 2));
              if (font) range.SetFontFamily(font);
            });
            var changed = handles.filter(function (handle) {
              return handle !== 'sel';
            });
            return {text: 'Formatted ' + ranges.length + ' range' + (ranges.length > 1 ? 's' : '') + ' in ' + handles.join(', ') + '.', count: ranges.length, changed: changed};
          };
        });
      },
    },

    set_paragraph_format: {
      kind: 'write',
      run: function (args, context) {
        var handles = handlesArg(args, 'handles', 200);
        var align = read.choice(args, 'align', Object.keys(ALIGN));
        var before = read.number(args, 'space_before', {min: 0, max: 1584});
        var after = read.number(args, 'space_after', {min: 0, max: 1584});
        var line = read.number(args, 'line_spacing', {min: 0.5, max: 5});
        var indent = read.number(args, 'indent_left', {min: 0, max: 1584});
        if ([align, before, after, line, indent].every(function (value) {
          return value === undefined;
        })) fail('invalid', 'Give at least one of align, space_before, space_after, line_spacing, indent_left');
        handles.forEach(function (handle) {
          inScope(context, handle);
        });
        return write(context, function (Api, doc) {
          var paragraphs = paragraphTargets(Api, doc, handles);
          return function () {
            paragraphs.forEach(function (paragraph) {
              if (context.review === 'suggest') {
                selectParagraph(paragraph);
                if (align) api.put_PrAlign(ALIGN_CODE[align]);
                var change = {};
                if (before !== undefined || after !== undefined || line !== undefined) {
                  change.spacing = {};
                  if (before !== undefined) change.spacing.before = before * MM_PER_PT;
                  if (after !== undefined) change.spacing.after = after * MM_PER_PT;
                  if (line !== undefined) {
                    change.spacing.line = line;
                    change.spacing.lineRule = LINE_AUTO;
                  }
                }
                if (indent !== undefined) change.ind = {left: indent * MM_PER_PT};
                if (change.spacing || change.ind) host.commands.homeParagraphApply(change, null);
                return;
              }
              if (align) paragraph.SetJc(ALIGN[align]);
              if (before !== undefined) paragraph.SetSpacingBefore(Math.round(before * 20), false);
              if (after !== undefined) paragraph.SetSpacingAfter(Math.round(after * 20), false);
              if (line !== undefined) paragraph.SetSpacingLine(Math.round(line * 240), 'auto');
              if (indent !== undefined) paragraph.SetIndLeft(Math.round(indent * 20));
            });
            var changed = paragraphs.map(remember);
            return {text: 'Formatted paragraphs ' + changed.join(', ') + '.', count: changed.length, changed: changed};
          };
        });
      },
    },

    make_list: {
      kind: 'write',
      run: function (args, context) {
        var handles = handlesArg(args, 'handles', 200);
        var kind = read.choice(args, 'kind', ['bullet', 'number', 'none'], {required: true});
        handles.forEach(function (handle) {
          inScope(context, handle);
        });
        return write(context, function (Api, doc) {
          var paragraphs = paragraphTargets(Api, doc, handles);
          return function () {
            var numbering = kind === 'none' ? null : doc.CreateNumbering(kind === 'number' ? 'numbered' : 'bullet');
            paragraphs.forEach(function (paragraph) {
              if (!numbering) {
                paragraph.SetNumbering(null);
                return;
              }
              var current = paragraph.GetNumbering();
              paragraph.SetNumbering(numbering.GetLevel(current ? current.GetLevelIndex() : 0));
            });
            var changed = paragraphs.map(remember);
            var direct = context.review === 'suggest' ? ' Lists are applied directly: the editor does not track list changes as suggestions.' : '';
            return {text: (kind === 'none' ? 'Removed the list from ' : 'Made a ' + (kind === 'number' ? 'numbered' : 'bulleted') + ' list of ') + changed.join(', ') + '.' + direct, count: changed.length, changed: changed};
          };
        });
      },
    },

    insert_table: {
      kind: 'write',
      run: function (args, context) {
        var after = read.handle(args, 'after', {required: true, extra: ['start', 'end']});
        var rows = rowsArg(args, 'rows', TABLE_COLUMNS, TABLE_ROWS);
        var header = read.bool(args, 'header', true);
        var styleName = read.string(args, 'style', {max: 80});
        var columns = rows.reduce(function (max, row) {
          return Math.max(max, row.length);
        }, 0);
        if (!rows.length || !columns) fail('invalid', 'rows must hold at least one cell');
        return write(context, function (Api, doc) {
          if (styleName) findStyle(doc, styleName, 'table');
          var anchor = anchorOf(Api, after, context);
          return function () {
            var table = Api.CreateTable(rows.length, columns);
            insertAfter(doc, anchor, table);
            rows.forEach(function (values, r) {
              fillRow(Api, table, r, values);
            });
            styleTable(Api, doc, table, styleName, header);
            var handle = remember(table);
            if (context.pin) core.pin.tables.push(table.GetInternalId());
            return {text: 'Inserted ' + tableReadBack(handle, table) + (header ? ' with a header row' : '') + '.', count: rows.length * columns, changed: [handle]};
          };
        });
      },
    },

    table_add_rows: {
      kind: 'write',
      run: function (args, context) {
        var handle = read.handle(args, 'table', {required: true});
        var at = read.integer(args, 'at', {min: 0, max: 10000});
        inScope(context, handle);
        return write(context, function (Api) {
          var table = checked(Api, handle, 't');
          var size = tableSize(table);
          var rows = rowsArg(args, 'rows', size.columns, TABLE_ROWS);
          if (!rows.length) fail('invalid', 'rows must not be empty');
          var position = at === undefined || at > size.rows ? size.rows : at;
          return function () {
            var before = position < size.rows;
            var reference = table.GetRow(before ? position : size.rows - 1).GetCell(0);
            table.AddRows(reference, rows.length, before);
            rows.forEach(function (values, i) {
              var r = position + i;
              var row = table.GetRow(r);
              for (var c = 0; c < row.GetCellsCount(); c++) setCellText(Api, row.GetCell(c), '');
              fillRow(Api, table, r, values);
              row.SetTableHeader(false);
            });
            book.print(handle, tableText(table));
            return {text: 'Added ' + rows.length + ' row' + (rows.length > 1 ? 's' : '') + ' at row ' + position + '. ' + tableReadBack(handle, table) + '.', count: rows.length, changed: [handle]};
          };
        });
      },
    },

    table_add_column: {
      kind: 'write',
      run: function (args, context) {
        var handle = read.handle(args, 'table', {required: true});
        var at = read.integer(args, 'at', {min: 0, max: 100});
        var title = read.string(args, 'header', {required: true, empty: true, max: 2000});
        var values = read.list(args, 'values', {max: 1000, fallback: []});
        inScope(context, handle);
        return write(context, function (Api) {
          var table = checked(Api, handle, 't');
          var size = tableSize(table);
          if (size.columns >= 63) fail('invalid', 'The table already has the maximum number of columns');
          var position = at === undefined || at > size.columns ? size.columns : at;
          var texts = [title].concat(values.map(function (value) {
            return value === null || value === undefined ? '' : String(value);
          }));
          return function () {
            var before = position < size.columns;
            table.AddColumns(table.GetRow(0).GetCell(before ? position : table.GetRow(0).GetCellsCount() - 1), 1, before);
            for (var r = 0; r < table.GetRowsCount(); r++) {
              var line = table.GetRow(r);
              if (position < line.GetCellsCount()) setCellText(Api, line.GetCell(position), texts[r] || '');
            }
            book.print(handle, tableText(table));
            return {text: 'Added column ' + position + ' "' + core.clip(title, 60) + '". ' + tableReadBack(handle, table) + '.', count: table.GetRowsCount(), changed: [handle]};
          };
        });
      },
    },

    table_set_cells: {
      kind: 'write',
      run: function (args, context) {
        var handle = read.handle(args, 'table', {required: true});
        var cells = read.list(args, 'cells', {required: true, max: 720});
        inScope(context, handle);
        return write(context, function (Api) {
          var table = checked(Api, handle, 't');
          var targets = cells.map(function (item, index) {
            read.object(item, 'cells[' + index + ']');
            var row = read.integer(item, 'row', {required: true, min: 0});
            var column = read.integer(item, 'col', {required: true, min: 0});
            var text = read.string(item, 'text', {required: true, empty: true, trim: false, max: 2000});
            return {cell: cellAt(table, row, column, 'cells[' + index + ']'), text: text};
          });
          return function () {
            targets.forEach(function (target) {
              setCellText(Api, target.cell, target.text);
            });
            book.print(handle, tableText(table));
            return {text: 'Set ' + targets.length + ' cell' + (targets.length > 1 ? 's' : '') + ' in ' + handle + '.', count: targets.length, changed: [handle]};
          };
        });
      },
    },

    table_delete: {
      kind: 'write',
      run: function (args, context) {
        var handle = read.handle(args, 'table', {required: true});
        inScope(context, handle);
        return write(context, function (Api) {
          var table = checked(Api, handle, 't');
          var size = tableSize(table);
          var rows = indexList(args, 'rows', size.rows);
          var columns = indexList(args, 'columns', size.columns);
          if (rows && rows.length >= size.rows) rows = null, columns = null;
          var whole = !rows && !columns;
          return function () {
            if (whole) {
              table.Delete();
              return {text: 'Deleted table ' + handle + '.', count: 1, changed: [handle]};
            }
            (rows || []).slice().sort(function (a, b) {
              return b - a;
            }).forEach(function (r) {
              table.RemoveRow(table.GetRow(r).GetCell(0));
            });
            (columns || []).slice().sort(function (a, b) {
              return b - a;
            }).forEach(function (c) {
              if (c < table.GetRow(0).GetCellsCount()) table.RemoveColumn(table.GetRow(0).GetCell(c));
            });
            book.print(handle, tableText(table));
            return {text: 'Deleted ' + (rows ? rows.length + ' row' + (rows.length > 1 ? 's' : '') : '') + (rows && columns ? ' and ' : '') + (columns ? columns.length + ' column' + (columns.length > 1 ? 's' : '') : '') + '. ' + tableReadBack(handle, table) + '.', count: (rows || []).length + (columns || []).length, changed: [handle]};
          };
        });
      },
    },

    table_format: {
      kind: 'write',
      run: function (args, context) {
        var handle = read.handle(args, 'table', {required: true});
        var bold = read.bool(args, 'bold');
        var fill = read.colour(args, 'fill');
        var color = read.colour(args, 'color');
        var align = read.choice(args, 'align', Object.keys(ALIGN));
        if ([bold, fill, color, align].every(function (value) {
          return value === undefined;
        })) fail('invalid', 'Give at least one of bold, fill, color, align');
        inScope(context, handle);
        return write(context, function (Api) {
          var table = checked(Api, handle, 't');
          var size = tableSize(table);
          var rows = indexList(args, 'rows', size.rows, {header: 0, last: size.rows - 1}) || range(size.rows);
          var columns = indexList(args, 'columns', size.columns) || range(size.columns);
          return function () {
            var count = 0;
            rows.forEach(function (r) {
              var row = table.GetRow(r);
              columns.forEach(function (c) {
                if (c >= row.GetCellsCount()) return;
                var cell = row.GetCell(c);
                count++;
                if (fill) cell.SetShd('clear', fill.r, fill.g, fill.b, false);
                eachParagraph(cell.GetContent(), function (paragraph) {
                  if (align && context.review === 'suggest') {
                    selectParagraph(paragraph);
                    api.put_PrAlign(ALIGN_CODE[align]);
                  } else if (align) {
                    paragraph.SetJc(ALIGN[align]);
                  }
                  var target = paragraph.GetRange();
                  if (!target) return;
                  if (bold !== undefined) target.SetBold(bold);
                  if (color) target.SetColor(apiColour(Api, color));
                });
              });
            });
            var direct = fill && context.review === 'suggest' ? ' The cell fill is applied directly: the editor does not track it as a suggestion.' : '';
            return {text: 'Formatted ' + count + ' cell' + (count > 1 ? 's' : '') + ' in ' + handle + '.' + direct, count: count, changed: [handle]};
          };
        });
      },
    },

    set_link: {
      kind: 'write',
      run: function (args, context) {
        var handle = read.handle(args, 'handle', {required: true});
        var find = read.string(args, 'find', {max: 2000, trim: false});
        if (!read.has(args, 'url') && !(Object.prototype.hasOwnProperty.call(args, 'url') && args.url === null)) fail('invalid', 'url is required (null removes the link)');
        var url = args.url === null ? null : read.string(args, 'url', {required: true, max: 2000});
        if (url !== null && !SCHEMES.test(url)) fail('invalid', 'url must start with http://, https:// or mailto:');
        inScope(context, handle);
        return write(context, function (Api, doc) {
          var ranges = rangesOf(Api, handle, find, true);
          return function () {
            var count = 0;
            ranges.forEach(function (range) {
              if (url) {
                if (range.AddHyperlink(url)) count++;
              } else {
                count += unlink(range);
              }
            });
            if (url && !count) fail('failed', 'The editor could not add the link there');
            return {text: (url ? 'Linked ' : 'Removed ' + count + ' link' + (count === 1 ? '' : 's') + ' from ') + (find ? summary(find) + ' in ' : '') + handle + (url ? ' to ' + url : '') + '.', count: count, changed: handle === 'sel' ? [] : [handle]};
          };
        });
      },
    },

    add_comment: {
      kind: 'comment',
      run: function (args, context) {
        var handle = read.handle(args, 'handle', {required: true});
        var find = read.string(args, 'find', {max: 2000, trim: false});
        var text = read.string(args, 'text', {required: true, max: 4000});
        inScope(context, handle);
        return reading(function (Api, doc) {
          rangesOf(Api, handle, find, true)[0].Select();
          return true;
        }).then(function () {
          var now = Date.now();
          var data = new Asc.asc_CCommentDataWord(null);
          data.asc_putText(text);
          data.asc_putTime(String(now - new Date().getTimezoneOffset() * 60000));
          data.asc_putOnlyOfficeTime(String(now));
          data.asc_putUserId(context.author.id);
          data.asc_putUserName(context.author.name);
          data.asc_putSolved(false);
          data.asc_putDocumentFlag(false);
          var id = api.asc_addComment(data);
          if (!id) fail('locked', 'The editor did not add the comment: that part is locked or protected.');
          return {text: 'Commented on ' + (find ? summary(find) + ' in ' : '') + handle + ': ' + summary(text), count: 1, changed: handle === 'sel' ? [] : [handle]};
        });
      },
    },

    insert_break: {
      kind: 'write',
      run: function (args, context) {
        var after = read.handle(args, 'after', {required: true});
        var kind = read.choice(args, 'kind', ['page', 'section'], {required: true});
        return write(context, function (Api, doc) {
          var anchor = anchorOf(Api, after, context);
          if (kind === 'section' && anchor.element.GetClassType() !== 'paragraph') fail('invalid', 'A section break goes after a paragraph');
          if (kind === 'section' && anchor.element.GetParentTable()) fail('invalid', 'A section break cannot go inside a table');
          return function () {
            if (kind === 'page') {
              var paragraph = Api.CreateParagraph();
              paragraph.AddPageBreak();
              insertAfter(doc, anchor, paragraph);
              var handle = remember(paragraph);
              return {text: 'Inserted a page break as ' + handle + ' after ' + after + '.', count: 1, changed: [handle]};
            }
            var section = doc.CreateSection(anchor.element);
            if (!section) fail('failed', 'The editor could not add a section break there');
            section.SetType('nextPage');
            var direct = context.review === 'suggest' ? ' The section break is applied directly: the editor does not track it as a suggestion.' : '';
            return {text: 'Inserted a section break (next page) after ' + after + '.' + direct, count: 1, changed: [after]};
          };
        });
      },
    },

    insert_toc: {
      kind: 'write',
      run: function (args, context) {
        var after = read.handle(args, 'after', {required: true, extra: ['start', 'end']});
        if (typeof host.commands.refsTocPreset !== 'function') fail('failed', 'Tables of contents are not available here');
        var done = host.historyGroup ? host.historyGroup() : null;
        return write({review: 'apply', author: context.author, pin: context.pin}, function (Api, doc) {
          var anchor = anchorOf(Api, after, context);
          return function () {
            var holder = Api.CreateParagraph();
            insertAfter(doc, anchor, holder);
            holder.Select();
            return remember(holder);
          };
        }).then(function (holder) {
          var outcome = host.commands.refsTocPreset('dots', false);
          if (done) done();
          if (outcome !== 'inserted') fail('failed', 'The editor could not add a table of contents');
          return {text: 'Inserted a table of contents after ' + after + ', built from the headings. Its page numbers update with the document.', count: 1, changed: [holder]};
        });
      },
    },
  });

  function range(count) {
    var out = [];
    for (var i = 0; i < count; i++) out.push(i);
    return out;
  }

  function highlightArg(args) {
    var value = args.highlight;
    if (typeof value === 'string' && HIGHLIGHTS.indexOf(value) >= 0) return {name: value};
    var colour = read.colour(args, 'highlight');
    return {colour: colour};
  }

  function selectedHyperlink() {
    var list = api.getSelectedElements(true) || [];
    for (var i = list.length - 1; i >= 0; i--) {
      if (list[i].get_ObjectType() === Asc.c_oAscTypeSelectElement.Hyperlink) return list[i].get_ObjectValue();
    }
    return null;
  }

  function unlink(range) {
    var count = 0;
    range.GetAllParagraphs().forEach(function (paragraph) {
      for (var i = paragraph.GetElementsCount() - 1; i >= 0; i--) {
        var element = paragraph.GetElement(i);
        if (!element || element.GetClassType() !== 'hyperlink') continue;
        var target = element.GetRange();
        if (!target) continue;
        target.Select();
        var props = selectedHyperlink();
        if (!props) continue;
        api.remove_Hyperlink(props);
        count++;
      }
    });
    return count;
  }

  function paragraphTargets(Api, doc, handles) {
    var out = [];
    handles.forEach(function (handle) {
      if (handle === 'sel') {
        var pin = pinRange(Api);
        out = out.concat(pin.range ? pin.range.GetAllParagraphs() : [pin.paragraph]);
        return;
      }
      var element = checked(Api, handle, 'pt');
      if (element.GetClassType() === 'table') {
        var size = tableSize(element);
        for (var r = 0; r < size.rows; r++) {
          var row = element.GetRow(r);
          for (var c = 0; c < row.GetCellsCount(); c++) eachParagraph(row.GetCell(c).GetContent(), function (paragraph) {
            out.push(paragraph);
          });
        }
      } else {
        out.push(element);
      }
    });
    return out;
  }

  core.readPin = function () {
    return reading(function (Api, doc) {
      return pinFrom(doc, doc.GetRangeBySelect()) || {kind: 'none'};
    });
  };

  var assistantPin = host.commands.assistantPin;
  host.commands.assistantPin = function () {
    return Promise.resolve(assistantPin()).then(function (result) {
      if (core.pin) result.paragraphs = core.pin.paragraphs.length;
      return result;
    });
  };

  core.snapshot = function (budget) {
    return reading(function (Api, doc) {
      var result = outline(Api, null, OUTLINE_LIMIT, Math.max(2000, budget - 600));
      var stats = 'Text document · ' + result.total + ' blocks.';
      return stats + '\n' + outlineText(result, usefulStyles(doc));
    });
  };

  var paragraphId = {wrapper: null, key: null};

  function attached(Api, element) {
    if (!element) return true;
    if (!paragraphId.key) {
      var sample = Api.GetDocument().GetElement(0);
      var id = sample && sample.GetInternalId ? sample.GetInternalId() : null;
      Object.keys(sample || {}).some(function (name) {
        var inner = sample[name];
        if (!inner || typeof inner !== 'object') return false;
        var key = Object.keys(inner).filter(function (field) {
          return inner[field] === id;
        })[0];
        if (key) paragraphId.key = key;
        return !!key;
      });
    }
    var found = paragraphId.key && element[paragraphId.key] ? Api.GetByInternalId(element[paragraphId.key]) : null;
    return !paragraphId.key || (!!found && alive(found));
  }

  function assistantChanges(who) {
    if (!api.asc_HaveRevisionsChanges(false)) return [];
    var report = api.asc_GetTrackRevisionsReportByAuthors() || {};
    var id = 'uid-' + who.name;
    var Api = api.getJsApi();
    return (report[who.name] || []).filter(function (change) {
      var user = change.get_UserId();
      return (user === id || user === who.id) && attached(Api, change.Element);
    });
  }

  // One revision per editor action: after one is settled, the others in the report point at stale positions.
  function settleChanges(action, who, steps) {
    return core.script(function () {
      var mine = assistantChanges(who);
      if (!mine.length) return 0;
      if (action === 'accept') api.asc_AcceptChanges(mine[mine.length - 1]);
      else api.asc_RejectChanges(mine[mine.length - 1]);
      return mine.length;
    }, true).then(function (seen) {
      var left = assistantChanges(who).length;
      return left && seen && steps > 1 ? settleChanges(action, who, steps - 1) : left;
    });
  }

  core.review = function (action, who) {
    var total = assistantChanges(who).length;
    if (action === 'count' || !total) return {ok: true, count: total};
    var done = host.historyGroup ? host.historyGroup() : null;
    return settleChanges(action, who, total * 2 + 4).then(
      function (left) {
        if (done) done();
        return {ok: left === 0, count: total, left: left};
      },
      function (error) {
        if (done) done();
        return {ok: false, count: total, left: assistantChanges(who).length, error: (error && error.code) || 'failed', message: String((error && error.message) || error)};
      },
    );
  };

  function revealTarget(Api, handle) {
    if (handle === 'sel') {
      var pin = pinRange(Api);
      return pin.range || pin.paragraph;
    }
    if (!/^[pt]\d{1,6}$/.test(handle)) fail('invalid', 'handle must be a paragraph or table handle, or sel');
    var element = resolve(Api, handle, 'pt');
    if (element.GetClassType() === 'table') return element;
    return paraText(element) ? element.GetRange() : element;
  }

  function viewBox() {
    var view = (document.getElementById('id_main_view') || document.getElementById('editor_sdk')).getBoundingClientRect();
    return {left: view.left, top: view.top, right: view.right, bottom: view.bottom};
  }

  function boundsRect(view) {
    var points = api.asc_GetSelectionBounds();
    if (!points || !points.length || points.some(function (p) {
      return p[0] === 0 && p[1] === 0;
    })) return null;
    var xs = points.map(function (p) {
      return p[0];
    });
    var ys = points.map(function (p) {
      return p[1];
    });
    return {left: Math.min.apply(null, xs) + view.left, top: Math.min.apply(null, ys) + view.top, right: Math.max.apply(null, xs) + view.left, bottom: Math.max.apply(null, ys) + view.top};
  }

  function visible(rect, view) {
    return rect.bottom - rect.top >= 2 && rect.bottom > view.top && rect.top < view.bottom && rect.right > view.left && rect.left < view.right;
  }

  var zoom = 100;
  api.asc_registerCallback('asc_onZoomChange', function (value) {
    if (typeof value === 'number' && value > 0) zoom = value;
  });

  function column(paragraph, rect) {
    var pr = paragraph.GetParaPr();
    var section = paragraph.GetSection();
    if (!section) return rect;
    var scale = (zoom / 100) * (96 / 1440);
    var first = pr.GetIndFirstLine() || 0;
    var left = rect.left - first * scale;
    var width = section.GetPageWidth() - section.GetPageMarginLeft() - section.GetPageMarginRight() - (pr.GetIndLeft() || 0) - (pr.GetIndRight() || 0);
    return {left: Math.min(rect.left, left), top: rect.top, right: Math.max(rect.right, left + width * scale), bottom: rect.bottom};
  }

  function measure(Api, handle, view) {
    var target = revealTarget(Api, handle);
    target.Select();
    var rect = boundsRect(view);
    if (!rect) return null;
    var whole = handle !== 'sel' && handle.charAt(0) === 'p';
    var lines = rect.bottom - rect.top > 30 * (zoom / 100);
    if (!whole && !lines) return rect;
    var paragraph = whole ? resolve(Api, handle, 'p') : target.GetAllParagraphs ? target.GetAllParagraphs()[0] : target;
    return paragraph && paragraph.GetParentTableCell && !paragraph.GetParentTableCell() ? column(paragraph, rect) : rect;
  }

  core.rects = function (handles) {
    return reading(function (Api, doc) {
      var saved = doc.GetRangeBySelect();
      if (!saved) return [];
      var start = saved.GetStartPos();
      var end = saved.GetEndPos();
      var view = viewBox();
      var out = [];
      handles.forEach(function (handle) {
        try {
          var rect = measure(Api, handle, view);
          if (rect && visible(rect, view)) out.push({left: Math.round(rect.left), top: Math.round(rect.top), right: Math.round(rect.right), bottom: Math.round(rect.bottom)});
        } catch (error) {
        }
      });
      if (start === end) doc.MoveCursorToPos(start);
      else doc.GetRange(start, end).Select();
      return out;
    });
  };

  core.reveal = function (handle) {
    return reading(function (Api) {
      revealTarget(Api, handle).Select();
      return {text: handle};
    }).then(function (result) {
      api.scrollToTarget();
      return result;
    });
  };

  var line = {key: 'null', queued: false, typing: false, typingTimer: 0, dragging: false, poll: 0, caret: null};

  function caretBox() {
    var caret = document.getElementById('id_target_cursor');
    if (caret && caret.style.display !== 'none') {
      var box = caret.getBoundingClientRect();
      if (box.width || box.height) line.caret = {left: box.left, top: box.top, bottom: box.bottom};
    }
    return line.caret;
  }

  function emptyParagraph(Api) {
    if (line.typing || line.dragging || core.access() !== 'edit' || api.asc_GetSelectedText() !== '') return null;
    var selected = api.getSelectedElements() || [];
    var T = Asc.c_oAscTypeSelectElement;
    if (selected.some(function (element) {
      var type = element.get_ObjectType();
      return type === T.Image || type === T.Shape || type === T.Chart || type === T.Header;
    })) return null;
    var doc = Api.GetDocument();
    var paragraph = doc.GetCurrentParagraph();
    if (!paragraph || paragraph.GetClassType() !== 'paragraph' || paraText(paragraph) !== '' || paragraph.GetParentTableCell()) return null;
    var parent = paragraph.GetParent();
    if (!parent || parent.GetClassType() !== 'document' || paragraph.GetAllDrawingObjects().length || paragraph.GetAllContentControls().length) return null;
    return {paragraph: paragraph, document: doc.GetElementsCount() === 1};
  }

  function emptyLine() {
    var Api = api.getJsApi();
    var found = Api ? emptyParagraph(Api) : null;
    var caret = found ? caretBox() : null;
    if (!caret) return null;
    var section = found.paragraph.GetSection();
    var pr = found.paragraph.GetParaPr();
    var scale = (zoom / 100) * (96 / 1440);
    var width = section ? section.GetPageWidth() - section.GetPageMarginLeft() - section.GetPageMarginRight() - (pr.GetIndLeft() || 0) - (pr.GetIndRight() || 0) - (pr.GetIndFirstLine() || 0) : 0;
    return {
      rect: {left: Math.round(caret.left), top: Math.round(caret.top), right: Math.round(caret.left + Math.max(width * scale, 2)), bottom: Math.round(caret.bottom)},
      document: found.document,
      empty: found.document ? 'document' : 'line',
    };
  }

  function measureLine() {
    line.queued = false;
    var value = null;
    try {
      value = emptyLine();
    } catch (error) {
      value = null;
    }
    var key = JSON.stringify(value);
    if (key !== line.key) {
      line.key = key;
      host.post({type: 'events', events: [{name: 'docs:empty-line', args: [value]}]});
    }
    clearTimeout(line.poll);
    if (value) line.poll = setTimeout(queueLine, 250);
  }

  function queueLine() {
    if (line.queued) return;
    line.queued = true;
    requestAnimationFrame(measureLine);
  }

  ['asc_onSelectionEnd', 'asc_onFocusObject', 'asc_onCountPages', 'asc_onZoomChange', 'asc_onDocumentContentReady', 'asc_onChangeRestrictions'].forEach(function (name) {
    api.asc_registerCallback(name, queueLine);
  });
  window.addEventListener('keydown', function (event) {
    if (event.key.length !== 1 || event.ctrlKey || event.metaKey) return;
    line.typing = true;
    clearTimeout(line.typingTimer);
    line.typingTimer = setTimeout(function () {
      line.typing = false;
      queueLine();
    }, 800);
    queueLine();
  }, true);
  window.addEventListener('keyup', queueLine, true);
  window.addEventListener('pointerdown', function () {
    line.dragging = true;
    queueLine();
  }, true);
  window.addEventListener('pointerup', function () {
    line.dragging = false;
    queueLine();
  }, true);
  window.addEventListener('resize', queueLine);
  window.addEventListener('wheel', queueLine, {passive: true, capture: true});
})();
