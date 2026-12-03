/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: a change made of
 * several engine steps undoes and redoes as one.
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
  var cell = /\/apps\/cell\//.test(location.pathname);
  var UNDO = cell ? 'asc_Undo' : 'Undo';
  var REDO = cell ? 'asc_Redo' : 'Redo';
  var undo = api[UNDO];
  var redo = api[REDO];
  var MAX_GROUPS = 20;
  var groups = [];

  function history() {
    return window.AscCommon && AscCommon.History;
  }

  function counters(target) {
    var out = {numbers: {}, lists: {}};
    Object.keys(target).forEach(function (key) {
      var value = target[key];
      if (typeof value === 'number') out.numbers[key] = value;
      else if (Array.isArray(value)) out.lists[key] = value.length;
    });
    return out;
  }

  function locate(before, after) {
    var numbers = Object.keys(after.numbers);
    var lists = Object.keys(after.lists);
    for (var i = 0; i < numbers.length; i++) {
      var key = numbers[i];
      var delta = after.numbers[key] - before.numbers[key];
      if (!(delta > 0)) continue;
      for (var j = 0; j < lists.length; j++) {
        var list = lists[j];
        var grew = after.lists[list] - (before.lists[list] || 0);
        var redone = before.numbers[key] < (before.lists[list] || 0) - 1;
        if ((grew === delta || (redone && grew < delta)) && after.numbers[key] === after.lists[list] - 1) return {index: key, list: list};
      }
    }
    return null;
  }

  function intact(group, target) {
    var list = target[group.list];
    if (!Array.isArray(list)) return false;
    for (var i = 0; i < group.points.length; i++) {
      if (list[group.from + 1 + i] !== group.points[i]) return false;
    }
    return true;
  }

  function take(kind) {
    var target = history();
    if (!target || !groups.length) return false;
    for (var i = groups.length - 1; i >= 0; i--) {
      var group = groups[i];
      var at = target[group.index];
      var start = kind === 'undo' ? group.to : group.from;
      if (at !== start) continue;
      if (!intact(group, target)) {
        groups.splice(i, 1);
        continue;
      }
      var step = kind === 'undo' ? undo : redo;
      var end = kind === 'undo' ? group.from : group.to;
      for (var n = 0; n < group.points.length && target[group.index] !== end; n++) {
        var position = target[group.index];
        step.call(api);
        if (target[group.index] === position) break;
      }
      return true;
    }
    return false;
  }

  api[UNDO] = function () {
    if (take('undo')) return;
    return undo.apply(this, arguments);
  };

  api[REDO] = function () {
    if (take('redo')) return;
    return redo.apply(this, arguments);
  };

  function shortcut(event) {
    if (!(event.ctrlKey || event.metaKey) || event.altKey) return '';
    var key = String(event.key).toLowerCase();
    if (key === 'z') return event.shiftKey ? 'redo' : 'undo';
    return key === 'y' && !event.shiftKey ? 'redo' : '';
  }

  document.addEventListener('keydown', function (event) {
    if (!groups.length) return;
    var kind = shortcut(event);
    if (kind && take(kind)) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, true);

  host.historyGroup = function () {
    var target = history();
    if (!target) return function () {
      return null;
    };
    var before = counters(target);
    return function () {
      var found = locate(before, counters(target));
      if (!found) return null;
      var from = before.numbers[found.index];
      var to = target[found.index];
      var group = {index: found.index, list: found.list, from: from, to: to, points: target[found.list].slice(from + 1, to + 1)};
      if (to - from >= 2) {
        groups.push(group);
        if (groups.length > MAX_GROUPS) groups.shift();
      }
      return group;
    };
  };

  // A cell still in edit is not in the history yet: an undo would only reach the cell editor.
  host.historyTop = function (group) {
    var target = history();
    if (cell && typeof api.asc_getCellEditMode === 'function' && api.asc_getCellEditMode()) return false;
    return !!target && !!group && target[group.index] === group.to && intact(group, target);
  };

  host.historyUndo = function (group) {
    var target = history();
    if (!host.historyTop(group)) return false;
    for (var n = 0; n <= group.points.length && target[group.index] > group.from; n++) {
      var position = target[group.index];
      api[UNDO]();
      if (target[group.index] === position) break;
    }
    return target[group.index] <= group.from;
  };
})();
