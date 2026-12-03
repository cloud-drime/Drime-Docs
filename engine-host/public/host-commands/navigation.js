/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: navigation area
 * commands of the document editor.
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

  var TITLE_LEVELS = {Title: 0, Subtitle: 1};
  var MERGED = '__docsTitle';
  var outlineKeys;

  function keysOf(manager) {
    if (outlineKeys === undefined) {
      var proto = Object.getPrototypeOf(manager);
      var level = /this\.([\w$]+)\[[\w$]+\]\.([\w$]+)\}$/.exec(String(proto.get_Level));
      var text = /var [\w$]+=this\.([\w$]+)\[[\w$]+\]\.([\w$]+);/.exec(String(proto.get_Text));
      var current = /return this\.([\w$]+)\}$/.exec(String(proto.get_CurrentPosition));
      outlineKeys = level && text && level[1] === text[1] ? {elements: level[1], level: level[2], paragraph: text[2], current: current && current[1]} : null;
    }
    return outlineKeys;
  }

  function titleLevel(paragraph) {
    var style = paragraph.GetStyle();
    var name = style && style.GetName();
    if (!Object.prototype.hasOwnProperty.call(TITLE_LEVELS, name) || paragraph.GetOutlineLvl() != null) return null;
    return paragraph.GetText().trim() ? TITLE_LEVELS[name] : null;
  }

  function outlineEntry(keys, paragraph, level, merged) {
    var item = {};
    item[keys.paragraph] = paragraph;
    item[keys.level] = level;
    if (merged) item[MERGED] = true;
    return item;
  }

  function withTitles(manager) {
    var keys = manager && keysOf(manager);
    var elements = keys && manager[keys.elements];
    if (!Array.isArray(elements)) return;
    try {
      var hadStart = elements.length > 0 && elements[0][keys.paragraph] === null;
      var content = api.getJsApi().GetDocument();
      var position = new Map();
      var titles = [];
      for (var at = 0, count = content.GetElementsCount(); at < count; at++) {
        var element = content.GetElement(at);
        if (!element || element.GetClassType() !== 'paragraph' || !element[keys.paragraph]) continue;
        position.set(element[keys.paragraph], at);
        var level = titleLevel(element);
        if (level !== null) titles.push({item: outlineEntry(keys, element[keys.paragraph], level, true), at: at, order: Infinity});
      }
      var last = -1;
      var listed = [];
      elements.forEach(function (item, order) {
        if (item[MERGED] || item[keys.paragraph] === null) return;
        if (position.has(item[keys.paragraph])) last = position.get(item[keys.paragraph]);
        listed.push({item: item, at: last, order: order});
      });
      var merged = listed.concat(titles).sort(function (a, b) {
        return a.at - b.at || a.order - b.order;
      });
      var head = merged.length ? position.get(merged[0].item[keys.paragraph]) : undefined;
      var start = merged.length > 0 && (head === undefined ? hadStart : head !== 0);
      var next = (start ? [outlineEntry(keys, null, 0, false)] : []).concat(
        merged.map(function (entry) {
          return entry.item;
        }),
      );
      elements.length = 0;
      Array.prototype.push.apply(elements, next);
      var cursor = content.GetCurrentParagraph();
      var cursorAt = cursor && position.get(cursor[keys.paragraph]);
      if (keys.current && cursorAt !== undefined) {
        var found = start ? 0 : -1;
        merged.forEach(function (entry, index) {
          if (entry.at <= cursorAt) found = index + (start ? 1 : 0);
        });
        manager[keys.current] = found;
      }
    } catch (e) {
    }
  }

  function snapshot() {
    var manager = api.asc_GetDocumentOutlineManager();
    if (!manager) return {items: [], current: -1};
    withTitles(manager);
    var count = manager.get_ElementsCount();
    var firstIsHeading = !manager.isFirstItemNotHeader();
    var previousLevel = -1;
    var headerLevel = -1;
    var items = [];
    for (var i = 0; i < count; i++) {
      var level = manager.get_Level(i);
      var hasParent = true;
      if (level > previousLevel && i > 0) items[i - 1].hasSubItems = true;
      if (headerLevel < 0 || level <= headerLevel) {
        if (i > 0 || firstIsHeading) headerLevel = level;
        hasParent = false;
      }
      items.push({
        index: i,
        level: level,
        text: manager.get_Text(i).replace(/[\r\n]+$/, ''),
        hasParent: hasParent,
        hasSubItems: false,
        isEmpty: manager.isEmptyItem(i),
        isNotHeader: false,
      });
      previousLevel = level;
    }
    if (count > 0 && !firstIsHeading) {
      items[0].hasSubItems = false;
      items[0].isNotHeader = true;
    }
    return {items: items, current: manager.get_CurrentPosition()};
  }

  var timer = 0;

  function publish() {
    if (timer) return;
    timer = setTimeout(function () {
      timer = 0;
      emit('docs:outline', snapshot());
    }, 120);
  }

  [
    'asc_onDocumentOutlineUpdate',
    'asc_onDocumentOutlineUpdateAdd',
    'asc_onDocumentOutlineUpdateChange',
    'asc_onDocumentOutlineUpdateRemove',
  ].forEach(function (name) {
    api.asc_registerCallback(name, publish);
  });

  api.asc_registerCallback('asc_onDocumentOutlineCurrentPosition', function (index) {
    emit('docs:outline-position', index);
  });

  var styleName = null;
  api.asc_registerCallback('asc_onParaStyleName', function (name) {
    var titled = Object.prototype.hasOwnProperty.call(TITLE_LEVELS, name) || Object.prototype.hasOwnProperty.call(TITLE_LEVELS, styleName);
    styleName = name;
    if (titled && shown) publish();
  });

  var shown = false;

  host.commands.outlineShow = function () {
    shown = true;
    api.asc_ShowDocumentOutline();
    return snapshot();
  };

  host.commands.outlineHide = function () {
    shown = false;
    api.asc_HideDocumentOutline();
  };

  host.commands.outlineSnapshot = snapshot;

  function borrowed(read) {
    if (!shown) api.asc_ShowDocumentOutline();
    try {
      return read();
    } finally {
      if (!shown) api.asc_HideDocumentOutline();
    }
  }

  host.commands.outlineHeadings = function () {
    return borrowed(function () {
      return snapshot().items;
    });
  };

  var HEADING_PREFIX = '_Heading_';

  function hex(id) {
    return ('00000000' + id.toString(16)).slice(-8);
  }

  function readHeadings() {
    return new Promise(function (resolve) {
      var manager = api.asc_GetBookmarksManager();
      var seen = {};
      resolve(
        api
          .getJsApi()
          .GetDocument()
          .GetAllHeadingParagraphs()
          .map(function (paragraph, index) {
            var paraId = paragraph.GetParaId();
            var name = paraId ? HEADING_PREFIX + hex(paraId) : null;
            var duplicate = !!name && !!seen[name];
            if (name) seen[name] = true;
            var tagged = !!name && !duplicate && manager.asc_HaveBookmark(name);
            return {index: index, text: paragraph.GetText().replace(/[\r\n]+$/, ''), anchor: tagged ? hex(paraId) : null, duplicate: duplicate};
          }),
      );
    });
  }

  host.commands.headingIds = readHeadings;

  var shared = host.places;

  function freshParaId() {
    var value = new Uint32Array(1);
    window.crypto.getRandomValues(value);
    return 1 + (value[0] % 0x7ffffffe);
  }

  shared.probe = function () {
    var manager = api.asc_GetBookmarksManager();
    var content = api.getJsApi().GetDocument();
    var own = [];
    var rest = [content.GetElementsCount()];
    content.GetAllHeadingParagraphs().forEach(function (paragraph) {
      var paraId = paragraph.GetParaId();
      own.push(paraId + (paraId && manager.asc_HaveBookmark(HEADING_PREFIX + hex(paraId)) ? '+' : '-'));
      rest.push(paragraph.GetText());
    });
    return {own: own.join(','), rest: rest.join('\n')};
  };

  host.commands.headingTag = function (items) {
    return readHeadings().then(function (headings) {
      var wanted = (items || headings).filter(function (item) {
        var heading = headings[item.index];
        return heading && !heading.anchor && heading.text;
      });
      if (!wanted.length || !shared.editing) return headings;
      return host
        .builder(
          function () {
            var paragraphs = Api.GetDocument().GetAllHeadingParagraphs();
            Asc.scope.items.forEach(function (item) {
              var paragraph = paragraphs[item.index];
              if (!paragraph || !paragraph.GetText().replace(/[\r\n]+$/, '')) return;
              var id = paragraph.GetParaId();
              if (!id || item.duplicate) {
                id = item.fresh;
                paragraph.SetParaId(id);
              }
              paragraph.GetRange().AddBookmark(Asc.scope.prefix + ('00000000' + id.toString(16)).slice(-8));
            });
            return true;
          },
          {
            items: wanted.map(function (item) {
              return {index: item.index, duplicate: !!headings[item.index].duplicate, fresh: freshParaId()};
            }),
            prefix: HEADING_PREFIX,
          },
        )
        .then(readHeadings);
    });
  };

  shared.tagger = function () {
    return host.commands.headingTag();
  };

  host.commands.headingReveal = function (anchor) {
    var name = HEADING_PREFIX + String(anchor);
    var manager = api.asc_GetBookmarksManager();
    if (!/^[0-9a-f]{8}$/.test(String(anchor)) || !manager.asc_HaveBookmark(name)) return false;
    manager.asc_GoToBookmark(name);
    return true;
  };

  host.commands.outlineReveal = function (index, text) {
    return borrowed(function () {
      var manager = api.asc_GetDocumentOutlineManager();
      withTitles(manager);
      if (!manager || index < 0 || index >= manager.get_ElementsCount()) return false;
      if (manager.get_Text(index).replace(/[\r\n]+$/, '') !== text) return false;
      manager.goto(index);
      return true;
    });
  };

  var ACTIONS = {
    goto: function (manager, index) {
      manager.goto(index);
    },
    promote: function (manager, index) {
      manager.promote(index);
    },
    demote: function (manager, index) {
      manager.demote(index);
    },
    before: function (manager, index) {
      manager.insertHeader(index, true);
    },
    after: function (manager, index) {
      manager.insertHeader(index, false);
    },
    subheading: function (manager, index) {
      manager.insertSubHeader(index);
    },
    select: function (manager, index) {
      manager.selectContent(index);
    },
  };

  host.commands.outlineAction = function (action, index) {
    var manager = api.asc_GetDocumentOutlineManager();
    if (!manager || !Object.prototype.hasOwnProperty.call(ACTIONS, action)) return false;
    withTitles(manager);
    ACTIONS[action](manager, index);
    return true;
  };
})();
