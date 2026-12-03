/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: the assistant's tools
 * for presentations.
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
  var commands = host.commands;
  var read = core.read;
  var fail = core.fail;
  var book = core.book;
  var oneLine = core.oneLine;
  var palette = window.DocsPalette || {};

  var EMU_PER_MM = 36000;
  var LINE = 160;
  var NOTES_LINE = 200;
  var THEME_WAIT = 15000;
  var ANCHOR_EVERY = 120;
  var LAYOUTS = {title: 'title', title_content: 'obj', section: 'secHead', two_content: 'twoObj', comparison: 'twoTxTwoObj', title_only: 'titleOnly', blank: 'blank'};
  var LAYOUT_FALLBACK = {twoTxTwoObj: 'twoObj'};
  var LAYOUT_NAMES = {title: 'title', obj: 'title_content', secHead: 'section', twoObj: 'two_content', twoTxTwoObj: 'comparison', titleOnly: 'title_only', blank: 'blank'};
  var SHAPES = {rectangle: 'rect', rounded_rectangle: 'roundRect', ellipse: 'ellipse', triangle: 'triangle', arrow: 'rightArrow', line: 'line', star: 'star5', callout: 'wedgeRoundRectCallout'};
  var CHARTS = {column: 'bar', bar: 'horizontalBar', line: 'lineNormal', area: 'area', pie: 'pie', doughnut: 'doughnut'};
  var TITLES = ['title', 'ctrTitle'];
  var BODIES = ['body', 'subTitle', 'obj'];

  var serials = new WeakMap();
  var nextSerial = 0;

  function deckOf(Api) {
    return Api.GetPresentation();
  }

  function serialOf(slide) {
    var key = slide.Slide;
    if (!serials.has(key)) serials.set(key, ++nextSerial);
    return serials.get(key);
  }

  function slideHandle(slide) {
    return book.name('s', serialOf(slide));
  }

  function objectHandle(drawing) {
    return book.name('o', drawing.GetInternalId());
  }

  function slides(Api) {
    return deckOf(Api).GetAllSlides();
  }

  function clean(text) {
    return String(text == null ? '' : text).replace(/[\r\n]+$/, '');
  }

  function contentText(content) {
    var parts = [];
    for (var i = 0; i < content.GetElementsCount(); i++) {
      var element = content.GetElement(i);
      if (element && element.GetClassType() === 'paragraph') parts.push(clean(element.GetText({Numbering: false, NewLineSeparator: '\n', TabSymbol: '\t'})));
    }
    return parts.join('\n');
  }

  function tableCells(table) {
    var out = [];
    for (var r = 0; ; r++) {
      var row = table.GetRow(r);
      if (!row) break;
      var line = [];
      for (var c = 0; c < row.GetCellsCount(); c++) line.push(contentText(row.GetCell(c).GetContent()));
      out.push(line);
    }
    return out;
  }

  function placeholderOf(drawing) {
    var placeholder = drawing.GetPlaceholder();
    return placeholder ? placeholder.GetType() : null;
  }

  function kindOf(drawing) {
    var type = drawing.GetClassType();
    return type === 'shape' || type === 'image' || type === 'chart' || type === 'table' ? type : type === 'group' ? 'group' : 'object';
  }

  function textOf(drawing) {
    var type = drawing.GetClassType();
    if (type === 'shape') {
      var content = drawing.GetDocContent();
      return content ? contentText(content) : '';
    }
    if (type === 'table') {
      return tableCells(drawing).map(function (row) {
        return row.join('\t');
      }).join('\n');
    }
    return '';
  }

  function notesOf(slide) {
    var page = slide.GetNotesPage();
    var shape = page && page.GetBodyShape();
    var content = shape && shape.GetDocContent();
    return content ? contentText(content) : '';
  }

  function slideText(slide) {
    return slide.GetAllDrawings().map(function (drawing) {
      return objectHandle(drawing) + '=' + textOf(drawing);
    }).join('\n');
  }

  function rememberSlide(slide) {
    var handle = slideHandle(slide);
    book.print(handle, slideText(slide));
    book.print(handle + ':notes', notesOf(slide));
    slide.GetAllDrawings().forEach(function (drawing) {
      book.print(objectHandle(drawing), textOf(drawing));
    });
    return handle;
  }

  function layoutName(slide) {
    var layout = slide.GetLayout();
    if (!layout) return 'no layout';
    var type = layout.GetLayoutType();
    return (layout.GetName() || type) + (LAYOUT_NAMES[type] ? ' (' + LAYOUT_NAMES[type] + ')' : '');
  }

  function titleDrawing(slide) {
    for (var i = 0; i < TITLES.length; i++) {
      var found = slide.GetDrawingsByPlaceholderType(TITLES[i]);
      if (found && found.length) return found[0];
    }
    return null;
  }

  function bodyDrawing(slide) {
    for (var i = 0; i < BODIES.length; i++) {
      var found = (slide.GetDrawingsByPlaceholderType(BODIES[i]) || []).filter(function (drawing) {
        return drawing.GetClassType() === 'shape' && drawing.GetDocContent();
      });
      if (found.length) return found[0];
    }
    return null;
  }

  function describe(drawing) {
    var kind = kindOf(drawing);
    var role = placeholderOf(drawing);
    var label = role && role !== 'unknown' ? role : kind;
    if (kind === 'table') {
      var rows = tableCells(drawing);
      label = 'table ' + rows.length + '×' + (rows[0] ? rows[0].length : 0);
    } else if (kind === 'chart') {
      label = 'chart';
    } else if (kind === 'shape' && role && role !== 'unknown') {
      label = role;
    }
    return label;
  }

  function percent(value, total) {
    return Math.round((value / total) * 1000) / 10;
  }

  function objectLine(Api, drawing, full) {
    var deck = deckOf(Api);
    var text = textOf(drawing);
    var parts = [objectHandle(drawing), describe(drawing)];
    if (full) {
      parts.push('x ' + percent(drawing.GetPosX(), deck.GetWidth()) + '% y ' + percent(drawing.GetPosY(), deck.GetHeight()) + '% w ' + percent(drawing.GetWidth(), deck.GetWidth()) + '% h ' + percent(drawing.GetHeight(), deck.GetHeight()) + '%');
    }
    if (text) parts.push(full ? core.clip(text.replace(/\n/g, ' ⏎ '), 2000) : oneLine(text.replace(/\n/g, ' / '), LINE));
    else if (kindOf(drawing) === 'shape') parts.push('(empty)');
    return parts.join(' · ');
  }

  // The slide line carries the title's handle so a deck can be rewritten from the outline alone.
  function slideLine(Api, slide, index, count) {
    var drawing = titleDrawing(slide);
    var title = drawing ? textOf(drawing) : '';
    return rememberSlide(slide) + ' · ' + (index + 1) + '/' + count + ' · ' + layoutName(slide) + (slide.GetVisible() === false ? ' · hidden' : '') + ' · ' + (title ? objectHandle(drawing) + ' «' + oneLine(title, 120) + '»' : '(no title)');
  }

  function outline(Api, budget) {
    var all = slides(Api);
    var heads = [];
    var blocks = all.map(function (slide, i) {
      var head = slideLine(Api, slide, i, all.length);
      heads.push(head);
      var block = [head];
      slide.GetAllDrawings().forEach(function (drawing) {
        if (TITLES.indexOf(placeholderOf(drawing)) >= 0) return;
        block.push('  ' + objectLine(Api, drawing, false));
      });
      var notes = notesOf(slide);
      if (notes) block.push('  notes · ' + oneLine(notes, NOTES_LINE));
      return block.join('\n');
    });
    var full = blocks.join('\n');
    if (full.length <= budget) return {text: full, listed: all.length, total: all.length};
    var note = 'Objects and notes are not shown for this many slides: call get_slide for a slide.';
    var compact = heads.join('\n');
    if (compact.length + note.length + 1 <= budget) return {text: note + '\n' + compact, listed: all.length, total: all.length};
    var lines = [note];
    var size = note.length;
    var listed = 0;
    var rest = function (from) {
      return 'Not shown, in order: ' + all.slice(from).map(slideHandle).join(', ') + '.';
    };
    while (listed < all.length && size + heads[listed].length + 1 + core.clip(rest(listed + 1), 4000).length + 1 <= budget) {
      size += heads[listed].length + 1;
      lines.push(heads[listed]);
      listed++;
    }
    if (listed < all.length) lines.push(core.clip(rest(listed), Math.max(200, budget - size - 1)));
    return {text: lines.join('\n'), listed: listed, total: all.length};
  }

  function deckHead(Api) {
    var theme = commands.slideCurrentTheme ? commands.slideCurrentTheme() : null;
    var count = deckOf(Api).GetSlidesCount();
    return 'Presentation · ' + count + ' slide' + (count === 1 ? '' : 's') + (theme && theme.name ? ' · theme ' + theme.name : '') + '. Layouts: ' + Object.keys(LAYOUTS).join(', ') + '.';
  }

  function slideBySerial(Api, serial) {
    var all = slides(Api);
    for (var i = 0; i < all.length; i++) {
      if (serials.get(all[i].Slide) === serial) return all[i];
    }
    return null;
  }

  function pinSlide(Api) {
    var pin = core.pin;
    if (!pin) fail('scope', 'There is no pinned selection');
    var slide = slideBySerial(Api, pin.serial);
    if (!slide) fail('stale', 'The pinned slide no longer exists: ask the user to select it again');
    return slide;
  }

  function resolveSlide(Api, handle) {
    if (handle === 'sel') return pinSlide(Api);
    if (handle.charAt(0) !== 's') fail('invalid', handle + ' is not a slide');
    var key = book.key(handle);
    if (key === null) fail('invalid', 'Unknown handle ' + handle + ': read the deck outline again');
    var slide = slideBySerial(Api, key);
    if (!slide) fail('stale', handle + ' no longer exists: read the deck outline again');
    return slide;
  }

  function resolveObject(Api, handle) {
    var id;
    if (handle === 'sel') {
      if (!core.pin || !core.pin.objectId) fail('invalid', 'The selection is not an object: use a handle from the outline');
      id = core.pin.objectId;
    } else {
      if (handle.charAt(0) !== 'o') fail('invalid', handle + ' is not an object');
      id = book.key(handle);
      if (id === null) fail('invalid', 'Unknown handle ' + handle + ': read the slide again');
    }
    var drawing = Api.GetByInternalId(id);
    var slide = drawing && typeof drawing.GetParentSlide === 'function' ? drawing.GetParentSlide() : null;
    var present = slide && slide.GetSlideIndex() >= 0 && slide.GetAllDrawings().some(function (item) {
      return item.GetInternalId() === id;
    });
    if (!present) fail('stale', (handle === 'sel' ? 'The pinned object' : handle) + ' no longer exists: read the slide again');
    return drawing;
  }

  var lockField = null;

  function innerOf(wrapper) {
    var keys = Object.keys(wrapper);
    for (var i = 0; i < keys.length; i++) {
      var value = wrapper[keys[i]];
      if (value && typeof value === 'object' && Object.keys(value).length > 20) return value;
    }
    return null;
  }

  function lockShaped(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
    var keys = Object.keys(value);
    return keys.length === 2 && typeof value[keys[0]] === 'number' && value[keys[0]] >= 1 && value[keys[0]] <= 5 && (value[keys[1]] === null || typeof value[keys[1]] !== 'number');
  }

  function lockedByOthers(inner) {
    if (!inner) return false;
    if (!lockField) {
      var found = Object.keys(inner).filter(function (key) {
        return lockShaped(inner[key]);
      });
      if (found.length !== 1) return false;
      lockField = found[0];
    }
    var lock = inner[lockField];
    if (!lockShaped(lock)) return false;
    return lock[Object.keys(lock)[0]] > 2;
  }

  function unlocked(wrapper, name) {
    if (lockedByOthers(innerOf(wrapper))) fail('locked', 'Another person is editing ' + name + ' right now. Nothing was written: try again in a moment.');
  }

  function slideUnlocked(slide) {
    slide.GetAllDrawings().forEach(function (drawing) {
      unlocked(drawing, objectHandle(drawing) + ' on ' + slideHandle(slide));
    });
  }

  function checkedSlide(Api, handle) {
    var slide = resolveSlide(Api, handle);
    book.check(slideHandle(slide), slideText(slide));
    return slide;
  }

  function checkedObject(Api, handle) {
    var drawing = resolveObject(Api, handle);
    book.check(objectHandle(drawing), textOf(drawing));
    unlocked(drawing, objectHandle(drawing));
    return drawing;
  }

  function inScope(context, kind, handle) {
    if (!context.pin || handle === 'sel') return;
    var pin = core.pin;
    if (kind === 's') {
      if (book.key(handle) !== pin.serial) fail('scope', handle + ' is outside the selection this request is limited to');
      return;
    }
    var id = book.key(handle);
    if (pin.objectId ? id !== pin.objectId : !pin.objectIds || pin.objectIds.indexOf(id) < 0) {
      fail('scope', handle + ' is outside the selection this request is limited to');
    }
  }

  function grouped(run) {
    var done = host.historyGroup ? host.historyGroup() : null;
    return core.transaction(run).then(function (result) {
      if (done) done();
      return result;
    });
  }

  function write(prepare) {
    return grouped(function () {
      return core.script(function (Api) {
        var apply = prepare(Api);
        try {
          return apply();
        } catch (error) {
          throw core.partial(error);
        }
      }, true);
    });
  }

  function structure(prepare) {
    if (typeof host.slideStructural !== 'function') return write(prepare);
    return grouped(function () {
      return host.slideStructural(function () {
        var Api = api.getJsApi();
        var apply = prepare(Api);
        try {
          return apply();
        } catch (error) {
          throw core.partial(error);
        }
      }).catch(function (error) {
        throw core.scriptFailure(error);
      });
    });
  }

  function wholeDeck(context) {
    if (context.pin) fail('scope', 'This request is limited to the selection: this tool changes the presentation outside it');
  }

  function reading(body) {
    return core.script(body, false);
  }

  function layoutFor(slide, name) {
    var master = slide.GetLayout() ? slide.GetLayout().GetMaster() : null;
    if (!master) fail('failed', 'The slide has no master');
    var type = LAYOUTS[name];
    var layouts = master.GetAllLayouts();
    var pick = function (wanted) {
      for (var i = 0; i < layouts.length; i++) {
        if (layouts[i].GetLayoutType() === wanted) return layouts[i];
      }
      return null;
    };
    var found = pick(type) || (LAYOUT_FALLBACK[type] && pick(LAYOUT_FALLBACK[type])) || pick('obj');
    if (!found) fail('invalid', 'This presentation has no layout for ' + name);
    return found;
  }

  function fillContent(Api, content, lines) {
    var first = content.GetElement(0);
    var count = content.GetElementsCount();
    for (var i = count - 1; i >= Math.max(1, lines.length); i--) content.GetElement(i).Delete();
    lines.forEach(function (line, index) {
      var paragraph = content.GetElement(index);
      if (!paragraph) {
        paragraph = first && typeof first.Copy === 'function' ? first.Copy() : Api.CreateParagraph();
        content.Push(paragraph);
      }
      if (paragraph.GetClassType() !== 'paragraph') return;
      if (clean(paragraph.GetText({Numbering: false})) || line) paragraph.SetText(line);
    });
    if (!lines.length && first && first.GetClassType() === 'paragraph') first.SetText('');
  }

  function setShapeText(Api, drawing, text) {
    var content = drawing.GetDocContent();
    if (!content) fail('invalid', objectHandle(drawing) + ' has no text');
    fillContent(Api, content, String(text).split('\n'));
  }

  function settingText(Api, handle, text, context) {
    var drawing = checkedObject(Api, handle);
    var name = objectHandle(drawing);
    inScope(context, 'o', name);
    if (drawing.GetClassType() !== 'shape' || !drawing.GetDocContent()) fail('invalid', name + ' is a ' + kindOf(drawing) + ': only shapes and text boxes hold text');
    return {
      name: name,
      apply: function () {
        setShapeText(Api, drawing, text);
        var now = textOf(drawing);
        book.print(name, now);
        rememberSlide(drawing.GetParentSlide());
        return {text: 'Set the text of ' + name + ': «' + oneLine(text, 120) + '»', count: 1, changed: [name], now: now};
      },
    };
  }

  function setNotes(Api, slide, text) {
    var page = slide.GetNotesPage();
    var shape = page && page.GetBodyShape();
    if (!shape || !shape.GetDocContent()) {
      if (!slide.AddNotesText(text)) fail('failed', 'The editor could not write the notes');
      return;
    }
    fillContent(Api, shape.GetDocContent(), text ? String(text).split('\n') : []);
  }

  function bulletsArg(args) {
    var list = read.list(args, 'bullets', {max: 20});
    if (!list) return undefined;
    return list.map(function (item, index) {
      if (typeof item !== 'string') fail('invalid', 'bullets[' + index + '] must be text');
      if (item.length > 500) fail('invalid', 'bullets[' + index + '] is too long');
      return item;
    });
  }

  function slideHandles(args, name, max) {
    var list = read.list(args, name, {required: true, max: max});
    var seen = {};
    return list.map(function (handle, index) {
      var value = read.handle({h: handle}, 'h', {required: true});
      if (seen[value]) fail('invalid', name + '[' + index + '] repeats ' + value);
      seen[value] = true;
      return value;
    });
  }

  function colour(hex) {
    var value = String(hex || '').replace('#', '');
    return {r: parseInt(value.slice(0, 2), 16), g: parseInt(value.slice(2, 4), 16), b: parseInt(value.slice(4, 6), 16)};
  }

  function solid(Api, rgb) {
    return Api.CreateSolidFill(Api.CreateRGBColor(rgb.r, rgb.g, rgb.b));
  }

  function emu(value, total) {
    return Math.round((value / 100) * total);
  }

  function centered(paragraph) {
    if (typeof paragraph.SetJc === 'function') paragraph.SetJc('center');
  }

  function themeEntry(value) {
    var list = commands.slideThemes ? commands.slideThemes().themes : [];
    var lower = String(value).toLowerCase();
    return list.filter(function (theme) {
      return theme.id === lower || String(theme.name).toLowerCase() === lower;
    })[0] || null;
  }

  function waitForTheme(entry) {
    return new Promise(function (resolve, reject) {
      var started = Date.now();
      (function poll() {
        var current = commands.slideCurrentTheme();
        if (current && current.name === entry.name) {
          resolve(current);
          return;
        }
        if (Date.now() - started > THEME_WAIT) {
          reject(new core.Failure('failed', 'The theme did not finish loading'));
          return;
        }
        setTimeout(poll, 100);
      })();
    });
  }

  core.tools({
    get_deck_outline: {
      kind: 'read',
      run: function () {
        return reading(function (Api) {
          var head = deckHead(Api);
          var result = outline(Api, core.LIMITS.read * 2 - head.length - 1);
          return {text: head + '\n' + result.text, count: result.listed};
        });
      },
    },

    get_slide: {
      kind: 'read',
      run: function (args, context) {
        var handle = read.handle(args, 'slide', {required: true});
        return reading(function (Api) {
          var slide = resolveSlide(Api, handle);
          inScope(context, 's', slideHandle(slide));
          var all = slides(Api);
          var index = slide.GetSlideIndex();
          var lines = [slideLine(Api, slide, index, all.length)];
          slide.GetAllDrawings().forEach(function (drawing) {
            lines.push(objectLine(Api, drawing, true));
            if (kindOf(drawing) === 'table') {
              tableCells(drawing).slice(0, 20).forEach(function (row, r) {
                lines.push('  row ' + r + ': ' + row.map(function (cell) {
                  return oneLine(cell, 60);
                }).join(' | '));
              });
            }
          });
          var notes = notesOf(slide);
          lines.push('notes · ' + (notes ? core.clip(notes, 4000) : '(none)'));
          return {text: core.clip(lines.join('\n'), core.LIMITS.read), count: slide.GetAllDrawings().length};
        });
      },
    },

    add_slide: {
      kind: 'write',
      run: function (args, context) {
        wholeDeck(context);
        var after = read.handle(args, 'after', {extra: ['start', 'end'], fallback: 'end'});
        var layout = read.choice(args, 'layout', Object.keys(LAYOUTS), {required: true});
        var title = read.string(args, 'title', {max: 300, trim: false});
        var bullets = bulletsArg(args);
        var notes = read.string(args, 'notes', {max: 5000, trim: false});
        if (after !== 'sel' && after !== 'start' && after !== 'end' && after.charAt(0) !== 's') fail('invalid', 'after must be a slide handle, sel, start or end');
        return structure(function (Api) {
          var deck = deckOf(Api);
          var all = slides(Api);
          var anchor = after === 'start' || after === 'end' ? all[after === 'start' ? 0 : all.length - 1] : resolveSlide(Api, after);
          if (!anchor) fail('failed', 'The presentation has no slide to start from');
          var found = layoutFor(anchor, layout);
          var position = after === 'start' ? 0 : anchor.GetSlideIndex() + 1;
          return function () {
            var slide = Api.CreateSlide();
            if (!slide.ApplyLayout(found)) fail('failed', 'The editor could not apply the layout');
            deck.AddSlide(slide, position);
            if (slide.GetSlideIndex() < 0) fail('failed', 'The editor did not add the slide');
            var titleShape = titleDrawing(slide);
            if (title !== undefined && titleShape) setShapeText(Api, titleShape, title);
            var body = bodyDrawing(slide);
            if (bullets && body) setShapeText(Api, body, bullets.join('\n'));
            if (notes !== undefined) setNotes(Api, slide, notes);
            var handle = rememberSlide(slide);
            var missing = [];
            if (title !== undefined && !titleShape) missing.push('title');
            if (bullets && !body) missing.push('bullets');
            return {
              text: 'Added ' + handle + ' at position ' + (slide.GetSlideIndex() + 1) + ' with layout ' + layoutName(slide) + (title ? ' «' + oneLine(title, 80) + '»' : '') + (missing.length ? '. This layout has no place for: ' + missing.join(', ') : '') + '.',
              count: 1,
              changed: [handle],
            };
          };
        });
      },
    },

    set_slide_text: {
      kind: 'write',
      run: function (args, context) {
        var handle = read.handle(args, 'slide', {required: true});
        var title = read.string(args, 'title', {max: 300, trim: false});
        var bullets = bulletsArg(args);
        if (title === undefined && !bullets) fail('invalid', 'Give title, bullets or both');
        return write(function (Api) {
          var slide = checkedSlide(Api, handle);
          inScope(context, 's', slideHandle(slide));
          var titleShape = title !== undefined ? titleDrawing(slide) : null;
          var body = bullets ? bodyDrawing(slide) : null;
          if (title !== undefined && !titleShape) fail('invalid', slideHandle(slide) + ' has no title placeholder: use set_text on an object or apply_layout first');
          if (bullets && !body) fail('invalid', slideHandle(slide) + ' has no body placeholder: use apply_layout title_content first');
          if (titleShape) unlocked(titleShape, objectHandle(titleShape));
          if (body) unlocked(body, objectHandle(body));
          return function () {
            if (titleShape) setShapeText(Api, titleShape, title);
            if (body) setShapeText(Api, body, bullets.join('\n'));
            var name = rememberSlide(slide);
            return {text: 'Updated ' + name + ': ' + (title !== undefined ? 'title «' + oneLine(title, 80) + '»' : '') + (title !== undefined && bullets ? ', ' : '') + (bullets ? bullets.length + ' bullet' + (bullets.length === 1 ? '' : 's') : '') + '.', count: 1, changed: [name]};
          };
        });
      },
    },

    set_text: {
      kind: 'write',
      run: function (args, context) {
        var handle = read.handle(args, 'object', {required: true});
        var text = read.string(args, 'text', {required: true, empty: true, trim: false, max: 5000});
        return write(function (Api) {
          return settingText(Api, handle, text, context).apply;
        });
      },
    },

    set_texts: {
      kind: 'write',
      run: function (args, context) {
        var items = core.batch.items(args, function (entry, field) {
          return {
            handle: field('object', read.handle, {required: true}),
            text: field('text', read.string, {required: true, empty: true, trim: false, max: 5000}),
          };
        }, 'handle');
        return write(function (Api) {
          var seen = {};
          var steps = core.batch.prepare(items, 'set_texts', function (item) {
            var step = settingText(Api, item.handle, item.text, context);
            if (seen[step.name]) fail('invalid', item.handle + ' is ' + step.name + ', already in items');
            seen[step.name] = true;
            return step;
          });
          return function () {
            var results = steps.map(function (step) {
              return step.apply();
            });
            var parts = results.map(function (result) {
              return result.changed[0] + ' «' + oneLine(result.now.replace(/\n/g, ' / '), 60) + '»';
            });
            return {
              text: 'Set the text of ' + results.length + ' object' + (results.length > 1 ? 's' : '') + ': ' + parts.join(', ') + '.',
              count: results.length,
              changed: results.map(function (result) {
                return result.changed[0];
              }),
            };
          };
        });
      },
    },

    delete_slides: {
      kind: 'write',
      run: function (args, context) {
        wholeDeck(context);
        var handles = slideHandles(args, 'slides', 100);
        return structure(function (Api) {
          var targets = handles.map(function (handle) {
            return checkedSlide(Api, handle);
          });
          if (targets.length >= deckOf(Api).GetSlidesCount()) fail('invalid', 'A presentation keeps at least one slide');
          targets.forEach(slideUnlocked);
          return function () {
            var names = targets.map(slideHandle);
            targets.forEach(function (slide) {
              if (!slide.Delete()) fail('failed', 'The editor could not delete ' + slideHandle(slide));
            });
            return {text: 'Deleted ' + names.join(', ') + '. The presentation now has ' + deckOf(Api).GetSlidesCount() + ' slides.', count: names.length, changed: names};
          };
        });
      },
    },

    move_slide: {
      kind: 'write',
      run: function (args, context) {
        wholeDeck(context);
        var handle = read.handle(args, 'slide', {required: true});
        var to = read.integer(args, 'to', {required: true, min: 1, max: 1000});
        return structure(function (Api) {
          var slide = resolveSlide(Api, handle);
          var count = deckOf(Api).GetSlidesCount();
          var target = Math.min(to, count) - 1;
          return function () {
            var from = slide.GetSlideIndex();
            if (from !== target && !slide.MoveTo(target > from ? target + 1 : target)) fail('failed', 'The editor could not move the slide');
            if (slide.GetSlideIndex() !== target && from !== target) slide.MoveTo(target);
            var name = slideHandle(slide);
            return {text: 'Moved ' + name + ' to position ' + (slide.GetSlideIndex() + 1) + ' of ' + count + '.', count: 1, changed: [name]};
          };
        });
      },
    },

    duplicate_slide: {
      kind: 'write',
      run: function (args, context) {
        wholeDeck(context);
        var handle = read.handle(args, 'slide', {required: true});
        return structure(function (Api) {
          var slide = resolveSlide(Api, handle);
          return function () {
            var copy = slide.Duplicate(slide.GetSlideIndex() + 1);
            if (!copy) fail('failed', 'The editor could not duplicate the slide');
            var name = rememberSlide(copy);
            return {text: 'Duplicated ' + slideHandle(slide) + ' as ' + name + ' at position ' + (copy.GetSlideIndex() + 1) + '.', count: 1, changed: [name]};
          };
        });
      },
    },

    apply_layout: {
      kind: 'write',
      run: function (args, context) {
        wholeDeck(context);
        var handle = read.handle(args, 'slide', {required: true});
        var layout = read.choice(args, 'layout', Object.keys(LAYOUTS), {required: true});
        return write(function (Api) {
          var slide = checkedSlide(Api, handle);
          var found = layoutFor(slide, layout);
          slideUnlocked(slide);
          return function () {
            if (!slide.ApplyLayout(found)) fail('failed', 'The editor could not change the layout');
            var name = rememberSlide(slide);
            return {text: 'Applied layout ' + layoutName(slide) + ' to ' + name + '.', count: 1, changed: [name]};
          };
        });
      },
    },

    apply_theme: {
      kind: 'write',
      run: function (args, context) {
        wholeDeck(context);
        var value = read.string(args, 'theme', {required: true, max: 60});
        var entry = themeEntry(value);
        if (!entry) {
          var list = commands.slideThemes ? commands.slideThemes().themes : [];
          fail('invalid', 'Unknown theme "' + core.clip(value, 40) + '". Themes: ' + list.map(function (theme) {
            return theme.id;
          }).join(', '));
        }
        var current = commands.slideCurrentTheme();
        if (current && current.name === entry.name) return {text: 'The presentation already uses the theme ' + entry.name + '.', count: 0};
        if (!commands.slideApplyTheme(entry.id, 'all')) fail('failed', 'The editor could not start applying the theme');
        return waitForTheme(entry).then(function () {
          return {text: 'Applied the theme ' + entry.name + ' to every slide.', count: 1};
        });
      },
    },

    add_table: {
      kind: 'write',
      run: function (args, context) {
        wholeDeck(context);
        var handle = read.handle(args, 'slide', {required: true});
        var rows = read.list(args, 'rows', {required: true, max: 20});
        var header = read.bool(args, 'header', true);
        var columns = 0;
        rows = rows.map(function (row, r) {
          if (!Array.isArray(row) || !row.length) fail('invalid', 'rows[' + r + '] must be a list of cell texts');
          if (row.length > 10) fail('invalid', 'rows[' + r + '] has more than 10 cells');
          columns = Math.max(columns, row.length);
          return row.map(function (cell, c) {
            if (cell === null || cell === undefined) return '';
            if (typeof cell === 'number' || typeof cell === 'boolean') return String(cell);
            if (typeof cell !== 'string' || cell.length > 500) fail('invalid', 'rows[' + r + '][' + c + '] must be text up to 500 characters');
            return cell;
          });
        });
        return write(function (Api) {
          var slide = resolveSlide(Api, handle);
          var deck = deckOf(Api);
          return function () {
            var table = Api.CreateTable(rows.length, columns);
            if (!table) fail('failed', 'The editor could not build the table');
            if (!slide.AddObject(table)) fail('failed', 'The editor could not add the table');
            rows.forEach(function (values, r) {
              var row = table.GetRow(r);
              values.forEach(function (text, c) {
                if (!text || c >= row.GetCellsCount()) return;
                var paragraph = row.GetCell(c).GetContent().GetElement(0);
                if (paragraph) paragraph.AddText(text);
              });
            });
            table.SetTableLook(false, !!header, false, false, true, false);
            table.SetPosition(Math.round((deck.GetWidth() - table.GetWidth()) / 2), Math.round(Math.max(0, (deck.GetHeight() - table.GetHeight()) / 2)));
            var name = objectHandle(table);
            book.print(name, textOf(table));
            rememberSlide(slide);
            return {text: 'Added table ' + name + ' (' + rows.length + '×' + columns + ') to ' + slideHandle(slide) + '.', count: rows.length * columns, changed: [name]};
          };
        });
      },
    },

    add_shape: {
      kind: 'write',
      run: function (args, context) {
        wholeDeck(context);
        var handle = read.handle(args, 'slide', {required: true});
        var kind = read.choice(args, 'kind', Object.keys(SHAPES), {required: true});
        var text = read.string(args, 'text', {max: 1000, trim: false});
        var box = ['x', 'y', 'w', 'h'].map(function (key) {
          return read.number(args, key, {required: true, min: 0, max: 100});
        });
        var fill = read.colour(args, 'fill');
        if (!(box[2] > 0) || !(box[3] > 0 || kind === 'line')) fail('invalid', 'w and h must be greater than 0');
        return write(function (Api) {
          var slide = resolveSlide(Api, handle);
          var deck = deckOf(Api);
          return function () {
            var preset = SHAPES[kind];
            var isLine = kind === 'line';
            var fillColour = fill || colour((palette.shape && palette.shape.fill) || '#05AB58');
            var lineColour = colour(isLine ? palette.line || '#171717' : (palette.shape && palette.shape.line) || '#05AB58');
            var shape = Api.CreateShape(preset, emu(box[2], deck.GetWidth()), Math.max(1, emu(box[3], deck.GetHeight())), isLine ? Api.CreateNoFill() : solid(Api, fillColour), Api.CreateStroke(isLine ? 19050 : 0, isLine ? solid(Api, lineColour) : Api.CreateNoFill()));
            shape.SetPosition(emu(box[0], deck.GetWidth()), emu(box[1], deck.GetHeight()));
            if (!slide.AddObject(shape)) fail('failed', 'The editor could not add the shape');
            if (text && !isLine) {
              shape.SetVerticalTextAlign('center');
              var paragraph = shape.GetDocContent().GetElement(0);
              centered(paragraph);
              var light = (0.299 * fillColour.r + 0.587 * fillColour.g + 0.114 * fillColour.b) / 255 > 0.6;
              var ink = colour(light ? palette.ink || '#171717' : (palette.shape && palette.shape.text) || '#FFFFFF');
              var run = Api.CreateRun();
              run.AddText(text);
              run.SetColor(ink.r, ink.g, ink.b);
              paragraph.AddElement(run);
            }
            var name = objectHandle(shape);
            book.print(name, textOf(shape));
            rememberSlide(slide);
            return {text: 'Added ' + kind.replace('_', ' ') + ' ' + name + ' to ' + slideHandle(slide) + (text ? ' with «' + oneLine(text, 60) + '»' : '') + '.', count: 1, changed: [name]};
          };
        });
      },
    },

    add_chart: {
      kind: 'write',
      run: function (args, context) {
        wholeDeck(context);
        var handle = read.handle(args, 'slide', {required: true});
        var type = read.choice(args, 'type', Object.keys(CHARTS), {required: true});
        var categories = read.list(args, 'categories', {required: true, max: 50}).map(function (value, index) {
          if (typeof value !== 'string' && typeof value !== 'number') fail('invalid', 'categories[' + index + '] must be text');
          return String(value);
        });
        var series = read.list(args, 'series', {required: true, max: 10}).map(function (item, index) {
          read.object(item, 'series[' + index + ']');
          var name = read.string(item, 'name', {required: true, empty: true, max: 100});
          var values = read.list(item, 'values', {required: true, max: 50}).map(function (value, v) {
            if (typeof value !== 'number' || !isFinite(value)) fail('invalid', 'series[' + index + '].values[' + v + '] must be a number');
            return value;
          });
          if (values.length !== categories.length) fail('invalid', 'series[' + index + '] has ' + values.length + ' values for ' + categories.length + ' categories');
          return {name: name, values: values};
        });
        var title = read.string(args, 'title', {max: 200});
        return write(function (Api) {
          var slide = resolveSlide(Api, handle);
          var deck = deckOf(Api);
          return function () {
            var width = Math.round(deck.GetWidth() * 0.7);
            var height = Math.round(deck.GetHeight() * 0.62);
            var chart = Api.CreateChart(CHARTS[type], series.map(function (item) {
              return item.values;
            }), series.map(function (item) {
              return item.name;
            }), categories, width, height, 2);
            if (!chart) fail('failed', 'The editor could not build that chart');
            chart.SetPosition(Math.round((deck.GetWidth() - width) / 2), Math.round(deck.GetHeight() * 0.24));
            if (!slide.AddObject(chart)) fail('failed', 'The editor could not add the chart');
            if (window.DocsCharts && typeof window.DocsCharts.modernize === 'function') window.DocsCharts.modernize(chart, {recorded: true});
            if (title) chart.SetTitle(title, 14);
            var name = objectHandle(chart);
            rememberSlide(slide);
            return {text: 'Added a ' + type + ' chart ' + name + ' to ' + slideHandle(slide) + ' (' + series.length + ' series × ' + categories.length + ' categories)' + (title ? ' titled «' + oneLine(title, 60) + '»' : '') + '.', count: 1, changed: [name]};
          };
        });
      },
    },

    set_notes: {
      kind: 'write',
      run: function (args, context) {
        var handle = read.handle(args, 'slide', {required: true});
        var text = read.string(args, 'text', {required: true, empty: true, trim: false, max: 5000});
        return write(function (Api) {
          var slide = resolveSlide(Api, handle);
          inScope(context, 's', slideHandle(slide));
          book.check(slideHandle(slide) + ':notes', notesOf(slide));
          var notesPage = slide.GetNotesPage();
          var notesShape = notesPage && notesPage.GetBodyShape();
          if (notesShape) unlocked(notesShape, 'the notes of ' + slideHandle(slide));
          return function () {
            setNotes(Api, slide, text);
            var name = slideHandle(slide);
            book.print(name + ':notes', notesOf(slide));
            return {text: 'Set the speaker notes of ' + name + ': «' + oneLine(text, 120) + '»', count: 1, changed: [name]};
          };
        });
      },
    },

    add_comment: {
      kind: 'comment',
      run: function (args, context) {
        var handle = read.handle(args, 'slide', {required: true});
        var text = read.string(args, 'text', {required: true, max: 2000});
        return reading(function (Api) {
          var slide = resolveSlide(Api, handle);
          inScope(context, 's', slideHandle(slide));
          return {index: slide.GetSlideIndex(), name: slideHandle(slide)};
        }).then(function (target) {
          if (api.getCurrentPage() !== target.index) api.goToPage(target.index);
          var now = Date.now();
          var data = new Asc.asc_CCommentDataSlide();
          data.asc_putText(text);
          data.asc_putTime(String(now - new Date().getTimezoneOffset() * 60000));
          data.asc_putOnlyOfficeTime(String(now));
          data.asc_putUserId(context.author.id);
          data.asc_putUserName(context.author.name);
          data.asc_putUserData('');
          data.asc_putSolved(false);
          data.asc_putDocumentFlag(false);
          var done = host.historyGroup ? host.historyGroup() : null;
          var id = api.asc_addComment(data);
          if (done) done();
          if (!id) fail('failed', 'The editor could not add the comment');
          return {text: 'Commented on ' + target.name + ': «' + oneLine(text, 120) + '»', count: 1, changed: [target.name]};
        });
      },
    },
  });

  core.readPin = function () {
    return reading(function (Api) {
      var selection = Api.GetSelection();
      var shapes = selection.GetShapes();
      var deck = deckOf(Api);
      var current = deck.GetCurrentSlide();
      if (!current) return {kind: 'none'};
      var slide = shapes.length ? shapes[0].GetParentSlide() || current : current;
      var serial = serialOf(slide);
      var slideName = rememberSlide(slide);
      var number = slide.GetSlideIndex() + 1;
      if (shapes.length === 1) {
        var drawing = shapes[0];
        var range = selection.GetType() === 'text' ? selection.GetTextRange() : null;
        var selected = range && typeof range.GetText === 'function' ? clean(range.GetText()).replace(/\r\n/g, '\n') : '';
        var objectName = objectHandle(drawing);
        var kind = kindOf(drawing);
        return {
          kind: selected ? 'text' : 'object',
          serial: serial,
          objectId: drawing.GetInternalId(),
          handles: [slideName, objectName],
          slide: number,
          object: kind,
          text: selected || textOf(drawing),
          chars: (selected || textOf(drawing)).length,
          label: 'Slide ' + number + ' · ' + (selected ? 'text in ' : '') + describe(drawing) + ' (' + objectName + ')',
        };
      }
      var ids = (shapes.length ? shapes : slide.GetAllDrawings()).map(function (item) {
        return item.GetInternalId();
      });
      return {
        kind: 'object',
        serial: serial,
        objectId: null,
        objectIds: ids,
        handles: [slideName],
        slide: number,
        object: shapes.length ? 'group' : 'slide',
        text: slideText(slide).replace(/^o\d+=/gm, ''),
        label: 'Slide ' + number + (shapes.length ? ' · ' + shapes.length + ' objects' : '') + ' (' + slideName + ')',
      };
    });
  };

  core.snapshot = function (budget) {
    return reading(function (Api) {
      var head = deckHead(Api);
      var result = outline(Api, Math.max(1000, budget - head.length - 1));
      return head + '\n' + result.text;
    });
  };

  core.reveal = function (handle) {
    if (!/^[so]\d{1,6}$/.test(handle) && handle !== 'sel') fail('invalid', 'handle must be a slide (s4) or an object (o9) from the outline');
    var Api = api.getJsApi();
    var drawing = handle.charAt(0) === 'o' || (handle === 'sel' && core.pin && core.pin.objectId) ? resolveObject(Api, handle) : null;
    var slide = drawing ? drawing.GetParentSlide() : resolveSlide(Api, handle);
    var index = slide.GetSlideIndex();
    if (api.getCurrentPage() !== index) api.goToPage(index);
    if (drawing) drawing.Select(true);
    queueAnchor();
    return {slide: index + 1, handle: drawing ? objectHandle(drawing) : slideHandle(slide)};
  };

  function slideFrame() {
    var rect = commands.motionSlideRect ? commands.motionSlideRect() : null;
    if (!rect || !(rect.width > 0)) return null;
    return {left: rect.left, top: rect.top, scale: rect.width / (api.get_PresentationWidth() / EMU_PER_MM)};
  }

  function drawingRect(drawing, frame) {
    var x = drawing.GetPosX() / EMU_PER_MM;
    var y = drawing.GetPosY() / EMU_PER_MM;
    var w = drawing.GetWidth() / EMU_PER_MM;
    var h = drawing.GetHeight() / EMU_PER_MM;
    return {left: frame.left + x * frame.scale, top: frame.top + y * frame.scale, right: frame.left + (x + w) * frame.scale, bottom: frame.top + (y + h) * frame.scale};
  }

  core.rects = function (handles) {
    var Api = api.getJsApi();
    var frame = slideFrame();
    var current = Api && deckOf(Api).GetCurrentSlide();
    if (!frame || !current) return [];
    var out = [];
    handles.forEach(function (handle) {
      try {
        var isSlide = handle.charAt(0) === 's' && handle !== 'sel' || (handle === 'sel' && core.pin && !core.pin.objectId);
        if (isSlide) {
          if (resolveSlide(Api, handle).Slide !== current.Slide) return;
          out.push({left: frame.left, top: frame.top, right: frame.left + (api.get_PresentationWidth() / EMU_PER_MM) * frame.scale, bottom: frame.top + (api.get_PresentationHeight() / EMU_PER_MM) * frame.scale});
          return;
        }
        var drawing = resolveObject(Api, handle);
        if (drawing.GetParentSlide().Slide === current.Slide) out.push(drawingRect(drawing, frame));
      } catch (error) {
      }
    });
    return out;
  };

  var anchor = {key: 'null', emptyKey: 'null', queued: false, timer: 0};

  function emptyKind(drawing) {
    if (drawing.GetClassType() !== 'shape') return null;
    var content = drawing.GetDocContent();
    if (!content || contentText(content) !== '') return null;
    var type = placeholderOf(drawing);
    if (TITLES.indexOf(type) >= 0) return 'title';
    if (BODIES.indexOf(type) >= 0) return 'body';
    return !type && drawing.GetLockValue('txBox') ? 'text' : null;
  }

  function send(name, key, value) {
    var text = JSON.stringify(value);
    if (text === anchor[key]) return;
    anchor[key] = text;
    host.post({type: 'events', events: [{name: name, args: [value]}]});
  }

  function measureAnchor() {
    anchor.queued = false;
    var value = null;
    var empty = null;
    try {
      var Api = api.getJsApi();
      var selection = Api ? Api.GetSelection() : null;
      var shapes = selection ? selection.GetShapes() : [];
      var frame = shapes.length === 1 ? slideFrame() : null;
      if (frame) {
        var drawing = shapes[0];
        var kind = selection.GetType() === 'text' ? 'text' : kindOf(drawing);
        var rect = drawingRect(drawing, frame);
        var box = {left: Math.round(rect.left), top: Math.round(rect.top), right: Math.round(rect.right), bottom: Math.round(rect.bottom)};
        value = {rect: box, kind: kind === 'group' || kind === 'object' ? 'shape' : kind, handle: objectHandle(drawing)};
        var blank = core.access() === 'edit' ? emptyKind(drawing) : null;
        if (blank) empty = {rect: box, kind: blank, handle: value.handle};
      }
    } catch (error) {
      value = null;
      empty = null;
    }
    send('slide:object-anchor', 'key', value);
    send('slide:empty-placeholder', 'emptyKey', empty);
    clearTimeout(anchor.timer);
    if (value) anchor.timer = setTimeout(queueAnchor, ANCHOR_EVERY);
  }

  function queueAnchor() {
    if (anchor.queued) return;
    anchor.queued = true;
    requestAnimationFrame(measureAnchor);
  }

  ['asc_onFocusObject', 'asc_onCurrentPage', 'asc_onZoomChange', 'asc_onCountPages'].forEach(function (name) {
    api.asc_registerCallback(name, queueAnchor);
  });
  window.addEventListener('resize', queueAnchor);
  window.addEventListener('wheel', queueAnchor, {passive: true, capture: true});
  window.addEventListener('pointerup', queueAnchor, true);
  window.addEventListener('keyup', queueAnchor, true);
})();
