/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: document tabs and
 * collapsible headings of the document editor.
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

  var STYLE_NAMES = ['Tab title 1', 'Tab title 2', 'Tab title 3'];
  var PREFIX = '_Tab_';
  var SIZES = [52, 40, 32];
  var AFTER = [240, 200, 160];
  var EMOJI = /^((?:\p{Extended_Pictographic}|\p{Regional_Indicator})(?:\u{FE0F}|\u{20E3}|\p{Emoji_Modifier}|\u{200D}(?:\p{Extended_Pictographic}|\p{Regional_Indicator})|\p{Regional_Indicator})*)\s*/u;
  var FORWARD = {ArrowDown: true, ArrowRight: true, PageDown: true, End: true, Enter: true, Delete: true, Tab: true};
  var BACKWARD = {ArrowUp: true, ArrowLeft: true, PageUp: true, Home: true, Backspace: true};
  var ARROW = 22;

  var pages = null;
  var K = null;
  var X = null;
  var styleLevels = {};
  var styleIds = [];
  var tabs = [];
  var activeId = null;
  var collapsed = new Set();
  var lastKey = null;
  var published = '';
  var publishTimer = 0;
  var arrows = null;

  function keys() {
    if (X) return X;
    pages = window.DocsPages;
    K = pages && pages.available() ? pages.keys() : null;
    if (!K) return null;
    var doc = api.getJsApi().GetDocument();
    var apiParagraph = null;
    for (var i = 0, n = doc.GetElementsCount(); i < n && !apiParagraph; i++) {
      var element = doc.GetElement(i);
      if (element && element.GetClassType() === 'paragraph') apiParagraph = element;
    }
    var normal = doc.GetStyle('Normal');
    if (!apiParagraph || !normal) return null;
    var styleSource = /this\.([\w$]+)\(\)\.([\w$]+)/.exec(String(Object.getPrototypeOf(apiParagraph).GetStyle));
    var internal = apiParagraph[K.apiParagraph];
    if (!styleSource || !internal) return null;
    var styleField = Object.keys(normal)[0];
    var style = normal[styleField];
    var styleKeys = Object.keys(style);
    var parent = styleKeys[1];
    if (internal[parent] !== K.logic || !Array.isArray(internal[K.content])) return null;
    var create = String(Object.getPrototypeOf(doc).CreateStyle);
    var getStyles = /=this\.Document\.([\w$]+)\(\)/.exec(create);
    var ctor = /new AscWord\.([\w$]+)\(/.exec(create);
    var add = /([\w$]+)\.([\w$]+)\(([\w$]+)\);[\w$]+\(\1\);return new/.exec(create);
    X = {
      pStyle: styleSource[2],
      parent: parent,
      styleField: styleField,
      styleId: styleKeys[0],
      getStyles: getStyles ? getStyles[1] : null,
      styleCtor: ctor ? ctor[1] : null,
      addStyle: add ? add[2] : null,
      bookmarkName: null,
    };
    return X;
  }

  function refreshStyles() {
    styleLevels = {};
    styleIds = [];
    var doc = api.getJsApi().GetDocument();
    STYLE_NAMES.forEach(function (name, level) {
      var style = doc.GetStyle(name);
      var internal = style && style[X.styleField];
      if (!internal) return;
      styleLevels[internal[X.styleId]] = level + 1;
      styleIds.push(internal[X.styleId]);
    });
  }

  function isParagraph(element) {
    return element instanceof K.Paragraph;
  }

  function tabLevel(element) {
    if (!isParagraph(element) || !styleIds.length) return 0;
    try {
      var id = element[K.compiled](false)[K.paraPr][X.pStyle];
      return (id && styleLevels[id]) || 0;
    } catch (e) {
      return 0;
    }
  }

  function headingLevel(element) {
    if (!isParagraph(element) || tabLevel(element)) return null;
    try {
      var level = element[K.compiled](false)[K.paraPr][K.outline];
      return typeof level === 'number' && level >= 0 && level < 9 ? level : null;
    } catch (e) {
      return null;
    }
  }

  function bookmarkOf(paragraph) {
    var items = paragraph[K.content] || [];
    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      if (!(item instanceof AscCommonWord.CParagraphBookmark)) continue;
      if (!X.bookmarkName) {
        X.bookmarkName =
          Object.keys(item).filter(function (name) {
            return typeof item[name] === 'string' && item[name].indexOf(PREFIX) === 0;
          })[0] || null;
      }
      var name = X.bookmarkName && item[X.bookmarkName];
      if (typeof name === 'string' && name.indexOf(PREFIX) === 0) return name;
    }
    return null;
  }

  function scan() {
    var content = pages.content();
    var found = [];
    if (styleIds.length) {
      for (var i = 0; i < content.length; i++) {
        var level = tabLevel(content[i]);
        if (level) found.push({index: i, level: level, paragraph: content[i]});
      }
    }
    var list = [];
    if (!found.length) return list;
    if (found[0].index > 0) list.push({id: null, level: 1, start: 0, index: -1, paragraph: null});
    found.forEach(function (entry) {
      list.push({id: bookmarkOf(entry.paragraph), level: entry.level, start: entry.index, index: entry.index, paragraph: entry.paragraph});
    });
    list.forEach(function (tab, at) {
      tab.end = at + 1 < list.length ? list[at + 1].start - 1 : content.length - 1;
    });
    return list;
  }

  function activeTab() {
    if (tabs.length < 2) return null;
    for (var i = 0; i < tabs.length; i++) if (tabs[i].id === activeId) return tabs[i];
    return tabs[0];
  }

  function tabAt(index) {
    for (var i = 0; i < tabs.length; i++) if (index >= tabs[i].start && index <= tabs[i].end) return tabs[i];
    return null;
  }

  function collapseRange(paragraph, low, high) {
    var content = pages.content();
    var at = content.indexOf(paragraph);
    if (at < low || at > high) return null;
    var level = headingLevel(paragraph);
    if (level === null) return null;
    var end = high;
    for (var i = at + 1; i <= high; i++) {
      var next = headingLevel(content[i]);
      if ((next !== null && next <= level) || tabLevel(content[i])) {
        end = i - 1;
        break;
      }
    }
    return end > at ? {heading: at, from: at + 1, to: end} : null;
  }

  function provide() {
    if (!keys()) return null;
    refreshStyles();
    tabs = scan();
    var content = pages.content();
    var last = content.length - 1;
    var result = {hidden: [], after: [], before: []};
    var active = activeTab();
    if (active) {
      if (active.start > 0) result.hidden.push([0, active.start - 1]);
      if (active.end < last) result.hidden.push([active.end + 1, last]);
    }
    tabs.forEach(function (tab) {
      if (tab.index > 0) result.before.push(tab.index);
    });
    if (!pages.pageless()) collapsed.clear();
    if (collapsed.size) {
      var low = active ? active.start : 0;
      var high = active ? active.end : last;
      collapsed.forEach(function (paragraph) {
        if (content.indexOf(paragraph) < 0 || headingLevel(paragraph) === null) {
          collapsed.delete(paragraph);
          return;
        }
        var range = collapseRange(paragraph, low, high);
        if (!range) return;
        result.hidden.push([range.from, range.to]);
        result.after.push(range.heading);
        if (range.to + 1 <= last) result.before.push(range.to + 1);
      });
    }
    schedulePublish();
    return result;
  }

  function titleParts(paragraph) {
    var text = '';
    try {
      text = api.getJsApi().GetDocument().GetElement(pages.content().indexOf(paragraph)).GetText().replace(/[\r\n]+$/, '');
    } catch (e) {}
    var match = EMOJI.exec(text);
    return match ? {emoji: match[1], title: text.slice(match[0].length)} : {emoji: null, title: text};
  }

  function state() {
    if (!keys()) return {available: false, pageless: false, tabs: [], active: null, collapsed: []};
    var active = activeTab();
    return {
      available: true,
      pageless: pages.pageless(),
      tabs: tabs.map(function (tab) {
        var parts = tab.paragraph ? titleParts(tab.paragraph) : {emoji: null, title: null};
        return {id: tab.id, level: tab.level, title: parts.title, emoji: parts.emoji, index: tab.index};
      }),
      active: active ? active.id : tabs.length ? tabs[0].id : null,
      collapsed: Array.from(collapsed)
        .map(function (paragraph) {
          return pages.content().indexOf(paragraph);
        })
        .filter(function (index) {
          return index >= 0;
        }),
    };
  }

  function publish() {
    var next = state();
    var text = JSON.stringify(next);
    if (text === published) return;
    published = text;
    emit('docs:tabs', next);
  }

  function schedulePublish() {
    if (publishTimer) return;
    publishTimer = setTimeout(function () {
      publishTimer = 0;
      publish();
    }, 120);
  }

  function refreshView(from) {
    pages.refresh(from);
    schedulePublish();
    placeArrows();
  }

  function topIndex(apiParagraph) {
    var node = apiParagraph && apiParagraph[K.apiParagraph];
    var content = pages.content();
    for (var depth = 0; node && depth < 24; depth++) {
      if (node[X.parent] === K.logic) return content.indexOf(node);
      node = node[X.parent];
    }
    return -1;
  }

  function caretIndex() {
    try {
      return topIndex(api.getJsApi().GetDocument().GetCurrentParagraph());
    } catch (e) {
      return -1;
    }
  }

  function paragraphNear(index, forward, low, high) {
    var doc = api.getJsApi().GetDocument();
    for (var i = index; i >= low && i <= high; i += forward ? 1 : -1) {
      var element = doc.GetElement(i);
      if (element && element.GetClassType() === 'paragraph') return element;
    }
    return null;
  }

  function caretTo(index, atEnd, low, high) {
    var paragraph = paragraphNear(index, !atEnd, low, high);
    if (!paragraph) return false;
    var length = atEnd ? paragraph.GetText().replace(/[\r\n]+$/, '').length : 0;
    paragraph.GetRange(length, length).Select();
    return true;
  }

  function reselect() {
    try {
      var range = api.getJsApi().GetDocument().GetRangeBySelect();
      if (range) range.Select();
    } catch (e) {}
  }

  function hiddenOwner(index) {
    var active = activeTab();
    if (active && (index < active.start || index > active.end)) return {tab: tabAt(index), active: active};
    var content = pages.content();
    var owner = null;
    collapsed.forEach(function (paragraph) {
      var range = collapseRange(paragraph, active ? active.start : 0, active ? active.end : content.length - 1);
      if (range && index >= range.from && index <= range.to && (!owner || range.heading > owner.heading)) owner = range;
    });
    return owner ? {collapse: owner, paragraph: content[owner.heading], active: active} : null;
  }

  function resolveHidden(index, key) {
    var owner = hiddenOwner(index);
    if (!owner) return;
    var content = pages.content();
    var low = owner.active ? owner.active.start : 0;
    var high = owner.active ? owner.active.end : content.length - 1;
    if (key && key.shift) return;
    if (owner.tab !== undefined) {
      if (key) caretTo(key.forward ? high : low, key.forward, low, high);
      else if (owner.tab) select(owner.tab.id, true);
      return;
    }
    if (key) {
      var range = owner.collapse;
      if (key.forward && range.to + 1 <= high) caretTo(range.to + 1, false, low, high);
      else caretTo(range.heading, true, low, high);
      return;
    }
    collapsed.delete(owner.paragraph);
    refreshView(owner.collapse.heading);
    setTimeout(reselect, 250);
  }

  function select(id, keepSelection) {
    var target = null;
    tabs.forEach(function (tab) {
      if (tab.id === id) target = tab;
    });
    if (!target && tabs.length) target = tabs[0];
    if (!target) return false;
    activeId = target.id;
    refreshView();
    if (keepSelection) setTimeout(reselect, 0);
    else caretTo(target.index >= 0 ? target.index + 1 : target.start, false, target.start, target.end) || caretTo(target.start, false, target.start, target.end);
    return true;
  }

  function freshId() {
    var value = new Uint32Array(1);
    window.crypto.getRandomValues(value);
    return PREFIX + ('00000000' + value[0].toString(16)).slice(-8);
  }

  function subtreeEnd(position) {
    var tab = tabs[position];
    var end = tab.end;
    for (var i = position + 1; i < tabs.length && tabs[i].level > tab.level; i++) end = tabs[i].end;
    return end;
  }

  function position(id) {
    for (var i = 0; i < tabs.length; i++) if (tabs[i].id === id) return i;
    return -1;
  }

  function edit(fn, scope) {
    if (!keys()) return Promise.reject(new Error('Tabs are not available'));
    scope.names = STYLE_NAMES;
    scope.sizes = SIZES;
    scope.after = AFTER;
    scope.keys = {styleField: X.styleField, styleId: X.styleId, getStyles: X.getStyles, styleCtor: X.styleCtor, addStyle: X.addStyle, apiParagraph: K.apiParagraph, content: K.content};
    return host.builder(fn, scope, true).then(function (value) {
      pages.refresh();
      return value;
    });
  }

  function titleStyles() {
    var scope = Asc.scope;
    var keys = scope.keys;
    var doc = Api.GetDocument();
    var normal = doc.GetStyle('Normal');
    var normalId = normal[keys.styleField][keys.styleId];
    return scope.names.map(function (name, at) {
      var style = doc.GetStyle(name);
      if (style) return style;
      if (keys.getStyles && keys.styleCtor && keys.addStyle && typeof AscWord[keys.styleCtor] === 'function') {
        doc.Document[keys.getStyles]()[keys.addStyle](new AscWord[keys.styleCtor](name, normalId, normalId, undefined, false));
        style = doc.GetStyle(name);
      }
      if (!style) {
        style = doc.CreateStyle(name, 'paragraph');
        style.SetBasedOn(normal);
      }
      var paraPr = style.GetParaPr();
      paraPr.SetPageBreakBefore(true);
      paraPr.SetKeepNext(true);
      paraPr.SetSpacingBefore(0);
      paraPr.SetSpacingAfter(scope.after[at]);
      style.GetTextPr().SetFontSize(scope.sizes[at]);
      return style;
    });
  }

  var BUILDER_STYLES = String(titleStyles);

  function builderFn(body) {
    return new Function('var titleStyles = ' + BUILDER_STYLES + ';\n' + body);
  }

  var ADD = builderFn(
    [
      'var scope = Asc.scope;',
      'var doc = Api.GetDocument();',
      'var styles = titleStyles();',
      'var at = scope.at < 0 ? doc.GetElementsCount() : scope.at;',
      'if (scope.first) {',
      '  var first = Api.CreateParagraph();',
      '  first.AddText(scope.first.title);',
      '  first.SetStyle(styles[0]);',
      '  doc.AddElement(0, first);',
      '  first.GetRange().AddBookmark(scope.first.id);',
      '  at += 1;',
      '}',
      'var title = Api.CreateParagraph();',
      'title.AddText(scope.title);',
      'title.SetStyle(styles[scope.level - 1]);',
      'var body = Api.CreateParagraph();',
      'body.SetStyle(doc.GetStyle("Normal"));',
      'if (at >= doc.GetElementsCount()) { doc.Push(title); doc.Push(body); }',
      'else { doc.AddElement(at, title); doc.AddElement(at + 1, body); }',
      'title.GetRange().AddBookmark(scope.id);',
      'return at;',
    ].join('\n'),
  );

  var RETITLE = builderFn(
    [
      'var scope = Asc.scope;',
      'var doc = Api.GetDocument();',
      'var styles = titleStyles();',
      'scope.titles.forEach(function (entry) {',
      '  var paragraph = doc.GetElement(entry.index);',
      '  if (!paragraph || paragraph.GetClassType() !== "paragraph") return;',
      '  if (typeof entry.text === "string") {',
      '    paragraph.RemoveAllElements();',
      '    paragraph.AddText(entry.text);',
      '  }',
      '  if (entry.level) paragraph.SetStyle(styles[entry.level - 1]);',
      '  if (entry.id) paragraph.GetRange().AddBookmark(entry.id);',
      '});',
      'return true;',
    ].join('\n'),
  );

  var REMOVE = builderFn(
    [
      'var scope = Asc.scope;',
      'var doc = Api.GetDocument();',
      'for (var i = scope.to; i >= scope.from; i--) doc.RemoveElement(i);',
      'return true;',
    ].join('\n'),
  );

  function titleText(tab, title, emoji) {
    var parts = titleParts(tab.paragraph);
    var nextEmoji = emoji === undefined ? parts.emoji : emoji;
    var nextTitle = title === undefined ? parts.title : title;
    return (nextEmoji ? nextEmoji + ' ' : '') + nextTitle;
  }

  function plainId(tab) {
    return tab.id || freshId();
  }

  host.commands.docTabsState = function () {
    if (!keys()) return state();
    refreshStyles();
    tabs = scan();
    return state();
  };

  host.commands.docTabsSelect = function (id) {
    if (!keys()) return false;
    refreshStyles();
    tabs = scan();
    return select(id, false);
  };

  host.commands.docTabsReveal = function (id) {
    if (!keys()) return false;
    refreshStyles();
    tabs = scan();
    if (position(id) < 0) return false;
    return select(id, false);
  };

  host.commands.docTabsAdd = function (options) {
    if (!keys()) return Promise.resolve(null);
    refreshStyles();
    tabs = scan();
    options = options || {};
    var parent = options.parent ? position(options.parent) : -1;
    var level = parent >= 0 ? Math.min(3, tabs[parent].level + 1) : 1;
    var at = parent >= 0 ? subtreeEnd(parent) + 1 : -1;
    var scope = {at: at, title: String(options.title || ''), level: level, id: freshId(), first: null};
    if (!tabs.length || tabs[0].index < 0) scope.first = {title: String(options.firstTitle || ''), id: freshId()};
    return edit(ADD, scope).then(function () {
      refreshStyles();
      tabs = scan();
      select(scope.id, false);
      return scope.id;
    });
  };

  host.commands.docTabsRename = function (id, title) {
    if (!keys()) return Promise.resolve(false);
    refreshStyles();
    tabs = scan();
    var at = position(id);
    if (at < 0 || !tabs[at].paragraph) return Promise.resolve(false);
    var tab = tabs[at];
    return edit(RETITLE, {titles: [{index: tab.index, text: titleText(tab, String(title || '')), id: plainId(tab)}]});
  };

  host.commands.docTabsEmoji = function (id, emoji) {
    if (!keys()) return Promise.resolve(false);
    refreshStyles();
    tabs = scan();
    var at = position(id);
    if (at < 0 || !tabs[at].paragraph) return Promise.resolve(false);
    var tab = tabs[at];
    return edit(RETITLE, {titles: [{index: tab.index, text: titleText(tab, undefined, emoji || null), id: plainId(tab)}]});
  };

  host.commands.docTabsDelete = function (id) {
    if (!keys()) return Promise.resolve(false);
    refreshStyles();
    tabs = scan();
    var at = position(id);
    if (at < 0 || tabs.length < 2) return Promise.resolve(false);
    var end = subtreeEnd(at);
    if (tabs[at].start === 0 && end >= pages.content().length - 1) return Promise.resolve(false);
    var neighbour = at > 0 ? tabs[at - 1].id : null;
    for (var i = at + 1; i < tabs.length; i++) {
      if (tabs[i].start > end) {
        if (at === 0) neighbour = tabs[i].id;
        break;
      }
    }
    var wasActive = (activeTab() || tabs[0]).id === id;
    return edit(REMOVE, {from: tabs[at].start, to: end}).then(function () {
      refreshStyles();
      tabs = scan();
      if (wasActive) select(neighbour, false);
      return true;
    });
  };

  function dragKeys() {
    if (X.drag !== undefined) return X.drag;
    X.drag = null;
    var dd = K.dd;
    var END = /^function\(([\w$]+)\)\{this\.([\w$]+)=!1;!0!==\1\?[\w$]+\(this\.[\w$]+\.[\w$]+,this\.([\w$]+),AscCommon\.([\w$]+)\.([\w$]+)\)/;
    var ends = Object.keys(dd).filter(function (name) {
      return typeof dd[name] === 'function' && END.test(String(dd[name]));
    });
    if (ends.length !== 1) return null;
    var end = END.exec(String(dd[ends[0]]));
    var opening = 'this.' + end[2] + '=!0;this.' + end[3] + '=null;';
    var starts = Object.keys(dd).filter(function (name) {
      return typeof dd[name] === 'function' && /^function\(\)\{/.test(String(dd[name])) && String(dd[name]).indexOf(opening) >= 0;
    });
    var NEAR = /^function\([\w$]+,[\w$]+,[\w$]+,([\w$]+),[\w$]+\)\{void 0===\1&&\(\1=!1\)/;
    var near = [];
    for (var level = Object.getPrototypeOf(K.logic); level && level !== Object.prototype; level = Object.getPrototypeOf(level)) {
      Object.getOwnPropertyNames(level).forEach(function (name) {
        var fn;
        try {
          fn = level[name];
        } catch (e) {
          return;
        }
        if (typeof fn === 'function' && near.indexOf(name) < 0 && NEAR.test(String(fn))) near.push(name);
      });
    }
    var flags = window.AscCommon && window.AscCommon[end[4]];
    if (starts.length !== 1 || near.length !== 1 || !flags || !(end[5] in flags)) return null;
    X.drag = {end: ends[0], start: starts[0], track: end[3], flags: flags, ctrl: end[5], near: near[0]};
    return X.drag;
  }

  function anchorAt(index) {
    var paragraph = pages.content()[index];
    if (!isParagraph(paragraph)) return null;
    var records = paragraph[K.paraPages];
    var line = paragraph[K.lines][0];
    if (!records || !records.length || !line) return null;
    var rel = records[0][K.endLine] < 0 && records.length > 1 ? 1 : 0;
    var record = records[rel];
    var recordKeys = Object.keys(record);
    var lineFields = Object.keys(line);
    var page = pages.pageOf(index) + rel;
    var y = record[recordKeys[1]] + (line[lineFields[1]] + line[lineFields[2]]) / 2;
    return K.logic[X.drag.near](page, record[recordKeys[0]] + 0.1, y);
  }

  function selectElements(from, to) {
    var doc = api.getJsApi().GetDocument();
    var first = doc.GetElement(from);
    var next = doc.GetElement(to + 1);
    if (!first || !next || first.GetClassType() !== 'paragraph' || next.GetClassType() !== 'paragraph') return false;
    var start = first.GetRange(0, 0);
    var stop = next.GetRange(0, 0);
    var range = start && stop ? start.ExpandTo(stop) : null;
    if (!range) return false;
    range.Select();
    return true;
  }

  function dragRange(from, to, target, copy) {
    var drag = dragKeys();
    if (!drag || !selectElements(from, to)) return false;
    var anchor = anchorAt(target);
    if (!anchor) return false;
    var dd = K.dd;
    var count = pages.content().length;
    dd[drag.start]();
    dd[drag.track] = anchor;
    var pressed = drag.flags[drag.ctrl];
    drag.flags[drag.ctrl] = !!copy;
    try {
      dd[drag.end](false);
    } finally {
      drag.flags[drag.ctrl] = pressed;
    }
    return copy ? pages.content().length > count : true;
  }

  var CLEAN_COPY = builderFn(
    [
      'var scope = Asc.scope;',
      'var doc = Api.GetDocument();',
      'var styles = titleStyles();',
      'var paragraphs = [];',
      'for (var i = scope.from; i <= scope.to; i++) {',
      '  var element = doc.GetElement(i);',
      '  if (!element) continue;',
      '  var type = element.GetClassType();',
      '  if (type === "paragraph") paragraphs.push(element);',
      '  else if (type === "blockLvlSdt") paragraphs = paragraphs.concat(element.GetContent().GetAllParagraphs());',
      '  else if (type === "table") {',
      '    for (var r = 0; r < element.GetRowsCount(); r++) {',
      '      for (var c = 0; c < element.GetRow(r).GetCellsCount(); c++) paragraphs = paragraphs.concat(element.GetCell(r, c).GetContent().GetAllParagraphs());',
      '    }',
      '  }',
      '}',
      'paragraphs.forEach(function (paragraph) {',
      '  var items = paragraph[scope.keys.apiParagraph][scope.keys.content] || [];',
      '  for (var at = items.length - 2; at >= 0; at--) {',
      '    if (items[at] instanceof AscCommonWord.CParagraphBookmark) paragraph.RemoveElement(at);',
      '  }',
      '});',
      'scope.titles.forEach(function (entry) {',
      '  var title = doc.GetElement(entry.index);',
      '  if (!title || title.GetClassType() !== "paragraph") return;',
      '  title.RemoveAllElements();',
      '  title.AddText(entry.text);',
      '  title.SetStyle(styles[entry.level - 1]);',
      '  title.GetRange().AddBookmark(entry.id);',
      '});',
      'return true;',
    ].join('\n'),
  );

  var APPEND = builderFn(['var doc = Api.GetDocument();', 'var paragraph = Api.CreateParagraph();', 'paragraph.SetStyle(doc.GetStyle("Normal"));', 'doc.Push(paragraph);', 'return true;'].join('\n'));

  function blankParagraph(index) {
    var element = api.getJsApi().GetDocument().GetElement(index);
    return !!element && element.GetClassType() === 'paragraph' && !tabLevel(pages.content()[index]) && !element.GetText().replace(/[\r\n]+$/, '');
  }

  function movableEnd(id) {
    var at = position(id);
    var end = subtreeEnd(at);
    var last = pages.content().length - 1;
    if (end < last) return Promise.resolve(end);
    if (last > tabs[at].start && blankParagraph(last)) return Promise.resolve(last - 1);
    return edit(APPEND, {}).then(function () {
      refreshStyles();
      tabs = scan();
      return pages.content().length - 2;
    });
  }

  host.commands.docTabsDuplicate = function (id, copyTitle) {
    if (!keys() || !dragKeys()) return Promise.resolve(null);
    refreshStyles();
    tabs = scan();
    var at = position(id);
    if (at < 0 || !tabs[at].paragraph) return Promise.resolve(null);
    return movableEnd(id).then(function (end) {
      at = position(id);
      var start = tabs[at].start;
      var originals = [];
      for (var i = at; i < tabs.length && tabs[i].start <= end; i++) originals.push(tabs[i]);
      if (!dragRange(start, end, end + 1, true)) return null;
      var titles = originals.map(function (tab, order) {
        return {index: end + 1 + (tab.index - start), text: order === 0 ? titleText(tab, String(copyTitle || '')) : titleText(tab), level: tab.level, id: freshId()};
      });
      return edit(CLEAN_COPY, {from: end + 1, to: end + 1 + (end - start), titles: titles}).then(function () {
        refreshStyles();
        tabs = scan();
        select(titles[0].id, false);
        return titles[0].id;
      });
    });
  };

  host.commands.docTabsMove = function (id, direction) {
    if (!keys()) return Promise.resolve(false);
    refreshStyles();
    tabs = scan();
    var at = position(id);
    if (at < 0 || !tabs[at].paragraph) return Promise.resolve(false);
    var tab = tabs[at];
    var end = subtreeEnd(at);
    if (direction === 'in' || direction === 'out') {
      var delta = direction === 'in' ? 1 : -1;
      var previous = at - 1;
      while (previous >= 0 && tabs[previous].level > tab.level) previous--;
      if (direction === 'in' && (previous < 0 || tabs[previous].level !== tab.level || tab.level >= 3)) return Promise.resolve(false);
      if (direction === 'out' && tab.level <= 1) return Promise.resolve(false);
      var titles = [];
      for (var i = at; i < tabs.length && tabs[i].start <= end; i++) {
        if (tabs[i].paragraph) titles.push({index: tabs[i].index, level: Math.max(1, Math.min(3, tabs[i].level + delta)), id: plainId(tabs[i])});
      }
      return edit(RETITLE, {titles: titles}).then(function () {
        return true;
      });
    }
    var moving = -1;
    var before = -1;
    if (direction === 'up') {
      for (var u = at - 1; u >= 0; u--) {
        if (tabs[u].level < tab.level) break;
        if (tabs[u].level === tab.level) {
          moving = at;
          before = u;
          break;
        }
      }
    } else if (direction === 'down') {
      for (var d = at + 1; d < tabs.length; d++) {
        if (tabs[d].start <= end) continue;
        if (tabs[d].level < tab.level) break;
        if (tabs[d].level === tab.level) {
          moving = d;
          before = at;
          break;
        }
      }
    }
    if (moving < 0 || !tabs[before].paragraph || !dragKeys()) return Promise.resolve(false);
    var movingId = tabs[moving].id;
    var beforeId = tabs[before].id;
    return movableEnd(movingId).then(function (rangeEnd) {
      var from = position(movingId);
      var target = position(beforeId);
      if (from < 0 || target < 0) return false;
      var moved = dragRange(tabs[from].start, rangeEnd, tabs[target].index, false);
      refreshStyles();
      tabs = scan();
      select(tab.id, false);
      return moved;
    });
  };

  host.commands.docTabsOutline = function () {
    var outline = host.commands.outlineSnapshot ? host.commands.outlineSnapshot() : {items: [], current: -1};
    if (!keys()) return outline;
    refreshStyles();
    tabs = scan();
    var active = activeTab();
    if (!active) return outline;
    var manager = api.asc_GetDocumentOutlineManager();
    var proto = manager && Object.getPrototypeOf(manager);
    var level = /this\.([\w$]+)\[[\w$]+\]\.([\w$]+)\}$/.exec(String(proto && proto.get_Level));
    var text = /var [\w$]+=this\.([\w$]+)\[[\w$]+\]\.([\w$]+);/.exec(String(proto && proto.get_Text));
    if (!level || !text || level[1] !== text[1]) return outline;
    var elements = manager[level[1]] || [];
    var content = pages.content();
    var items = outline.items.filter(function (item) {
      var entry = elements[item.index];
      var paragraph = entry && entry[text[2]];
      if (!paragraph) return false;
      var node = paragraph;
      for (var depth = 0; node && depth < 24 && node[X.parent] !== K.logic; depth++) node = node[X.parent];
      var at = node ? content.indexOf(node) : -1;
      return at >= active.start && at <= active.end && !tabLevel(paragraph);
    });
    return {items: items, current: outline.current};
  };

  host.commands.collapseAll = function (collapse) {
    if (!keys() || !pages.pageless()) return false;
    var content = pages.content();
    var first = -1;
    if (collapse) {
      var active = activeTab();
      var low = active ? active.start : 0;
      var high = active ? active.end : content.length - 1;
      var caret = caretIndex();
      var outer = null;
      for (var i = low; i <= high; i++) {
        var range = headingLevel(content[i]) !== null ? collapseRange(content[i], low, high) : null;
        if (!range) continue;
        if (first < 0) first = i;
        if (!outer && caret >= range.from && caret <= range.to) outer = range;
        collapsed.add(content[i]);
      }
      if (outer) caretTo(outer.heading, true, low, high);
    } else {
      collapsed.forEach(function (paragraph) {
        var at = content.indexOf(paragraph);
        if (at >= 0 && (first < 0 || at < first)) first = at;
      });
      collapsed.clear();
    }
    if (first >= 0) refreshView(first);
    return true;
  };

  function caretOutOf(paragraph) {
    var active = activeTab();
    var content = pages.content();
    var low = active ? active.start : 0;
    var high = active ? active.end : content.length - 1;
    var range = collapseRange(paragraph, low, high);
    var caret = caretIndex();
    if (range && caret >= range.from && caret <= range.to) caretTo(range.heading, true, low, high);
  }

  host.commands.collapseToggle = function (index) {
    if (!keys() || !pages.pageless()) return false;
    var paragraph = pages.content()[index];
    if (headingLevel(paragraph) === null) return false;
    if (collapsed.delete(paragraph)) {
      refreshView(index);
      return false;
    }
    caretOutOf(paragraph);
    collapsed.add(paragraph);
    refreshView(index);
    return true;
  };

  function viewer() {
    return document.getElementById('id_viewer');
  }

  function ensureArrows() {
    if (arrows) return arrows;
    var canvas = viewer();
    if (!canvas || !canvas.parentNode) return null;
    var layer = document.createElement('div');
    layer.setAttribute('data-docs-collapse', '');
    layer.style.cssText = 'position:absolute;left:0;top:0;width:0;height:0;z-index:12;pointer-events:none;';
    canvas.parentNode.appendChild(layer);
    var style = document.createElement('style');
    style.textContent =
      '[data-docs-collapse] button{position:absolute;width:' + ARROW + 'px;height:' + ARROW + 'px;margin:0;padding:0;border:0;border-radius:6px;background:transparent;color:inherit;opacity:.55;display:flex;align-items:center;justify-content:center;cursor:pointer;pointer-events:auto;transition:opacity 120ms ease-out,background-color 120ms ease-out;}' +
      '[data-docs-collapse] button:hover{opacity:1;background:var(--docs-hover,rgba(0,0,0,.05));}' +
      '[data-docs-collapse] button svg{transition:transform 160ms ease-out;}' +
      '[data-docs-collapse] button[data-collapsed] svg{transform:rotate(-90deg);}' +
      '@media (prefers-reduced-motion:reduce){[data-docs-collapse] button,[data-docs-collapse] button svg{transition:none;}}';
    document.head.appendChild(style);
    arrows = {layer: layer, buttons: new Map(), hover: -1, geometry: null};
    canvas.parentNode.addEventListener('mousemove', onMove, true);
    canvas.parentNode.addEventListener('mouseleave', function () {
      arrows.hover = -1;
      placeArrows();
    });
    return arrows;
  }

  function lineKeys(paragraph, page) {
    var record = paragraph[K.paraPages][page];
    var line = paragraph[K.lines][0];
    if (!record || !line) return null;
    var recordKeys = Object.keys(record);
    var lineFields = Object.keys(line);
    return {x: record[recordKeys[0]], y: record[recordKeys[1]] + line[lineFields[1]], bottom: record[recordKeys[1]] + line[lineFields[2]]};
  }

  function geometry() {
    if (arrows.geometry) return arrows.geometry;
    var list = [];
    var dd = K.dd;
    var first = dd[K.first];
    var last = dd[K.end];
    var hidden = pages.hiddenPages();
    var logicPages = pages.logicPages();
    var content = pages.content();
    var canvas = viewer();
    if (first < 0 || !canvas || !logicPages[first]) return (arrows.geometry = list);
    var low = logicPages[first][K.pos];
    var high = logicPages[Math.min(last, logicPages.length - 1)][K.endPos];
    for (var i = Math.max(0, low); i <= high && i < content.length; i++) {
      var paragraph = content[i];
      if (headingLevel(paragraph) === null) continue;
      var records = paragraph[K.paraPages];
      if (!records || !records.length) continue;
      var rel = records[0][K.endLine] < 0 && records.length > 1 ? 1 : 0;
      var page = pages.pageOf(i) + rel;
      if (page < 0 || hidden.has(page) || !dd[K.dpages][page]) continue;
      var drawn = dd[K.dpages][page];
      var rect = drawn[K.rect];
      var scale = (rect.right - rect.left) / drawn[K.dwidth];
      var line = lineKeys(paragraph, rel);
      if (!line || !(scale > 0)) continue;
      list.push({
        index: i,
        paragraph: paragraph,
        left: canvas.offsetLeft + rect.left + line.x * scale - ARROW - 6,
        top: canvas.offsetTop + rect.top + line.y * scale,
        height: (line.bottom - line.y) * scale,
        right: canvas.offsetLeft + rect.right,
        sheetLeft: canvas.offsetLeft + rect.left,
      });
    }
    return (arrows.geometry = list);
  }

  function onMove(event) {
    if (!arrows || !pages || !pages.pageless()) return;
    var canvas = viewer();
    var box = canvas.parentNode.getBoundingClientRect();
    var x = event.clientX - box.left;
    var y = event.clientY - box.top;
    var hover = -1;
    geometry().forEach(function (entry) {
      if (y >= entry.top - 4 && y <= entry.top + entry.height + 4 && x >= entry.sheetLeft && x <= entry.right) hover = entry.index;
    });
    if (hover !== arrows.hover) {
      arrows.hover = hover;
      placeArrows(true);
    }
  }

  function placeArrows(keepGeometry) {
    if (!arrows) {
      if (!pages || !pages.pageless() || !ensureArrows()) return;
    }
    if (!keepGeometry) arrows.geometry = null;
    var dark = !!(window.DocsLook && window.DocsLook.status && window.DocsLook.status().dark);
    arrows.layer.style.color = dark ? 'rgb(255,255,255)' : 'rgb(0,38,29)';
    var wanted = new Map();
    if (pages && pages.available() && pages.pageless()) {
      geometry().forEach(function (entry) {
        if (entry.index === arrows.hover || collapsed.has(entry.paragraph)) wanted.set(entry.index, entry);
      });
    }
    arrows.buttons.forEach(function (button, index) {
      if (!wanted.has(index)) {
        button.remove();
        arrows.buttons.delete(index);
      }
    });
    wanted.forEach(function (entry, index) {
      var button = arrows.buttons.get(index);
      if (!button) {
        button = document.createElement('button');
        button.type = 'button';
        button.tabIndex = -1;
        var glyph = window.DocsGlyphs && window.DocsGlyphs.element('chevron', 16);
        if (glyph) button.appendChild(glyph);
        button.addEventListener('mousedown', function (event) {
          event.preventDefault();
          event.stopPropagation();
        });
        button.addEventListener('click', function (event) {
          event.preventDefault();
          event.stopPropagation();
          var at = pages.content().indexOf(entry.paragraph);
          if (at >= 0) host.commands.collapseToggle(at);
          emit('docs:collapse', {index: at, collapsed: collapsed.has(entry.paragraph)});
        });
        arrows.layer.appendChild(button);
        arrows.buttons.set(index, button);
      }
      if (collapsed.has(entry.paragraph)) button.setAttribute('data-collapsed', '');
      else button.removeAttribute('data-collapsed');
      button.setAttribute('aria-expanded', collapsed.has(entry.paragraph) ? 'false' : 'true');
      button.style.left = Math.round(entry.left) + 'px';
      button.style.top = Math.round(entry.top + entry.height / 2 - ARROW / 2) + 'px';
    });
  }

  var installed = false;

  function install() {
    if (installed || !window.DocsPages || !window.DocsPages.available()) return;
    installed = true;
    pages = window.DocsPages;
    pages.provide('tabs', provide);
    pages.onTarget(function () {
      var index = caretIndex();
      if (index < 0) return false;
      var key = lastKey && Date.now() - lastKey.at < 600 ? lastKey : null;
      setTimeout(function () {
        resolveHidden(index, key);
      }, 0);
      return true;
    });
    pages.onSettled(function () {
      schedulePublish();
      placeArrows();
    });
    pages.onPlace(function () {
      placeArrows();
    });
    document.addEventListener(
      'keydown',
      function (event) {
        if (FORWARD[event.key] || BACKWARD[event.key]) lastKey = {forward: !!FORWARD[event.key], shift: event.shiftKey, at: Date.now()};
      },
      true,
    );
    api.asc_registerCallback('asc_onSetSearchCurrent', function () {
      var index = caretIndex();
      if (index >= 0 && hiddenOwner(index)) resolveHidden(index, null);
    });
    if (window.DocsGlyphs) window.DocsGlyphs.onChange(function () {
      if (!arrows) return;
      arrows.buttons.forEach(function (button) {
        button.remove();
      });
      arrows.buttons.clear();
      placeArrows();
    });
    keys();
    pages.refresh();
    schedulePublish();
  }

  if (window.DocsPages && window.DocsPages.available()) setTimeout(install, 0);
  else window.addEventListener('docs-pages-ready', function () {
    setTimeout(install, 0);
  });
})();
