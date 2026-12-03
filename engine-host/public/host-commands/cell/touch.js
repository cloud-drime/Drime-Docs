/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: a finger extends the
 * spreadsheet selection without moving or filling cells.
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
  var INSET = 8;
  var EDGE = 18;
  var CLEARANCE = 7;
  var status = {guard: 'pending'};
  var touching = 0;

  function isTouch(event) {
    return event instanceof Event && (event.pointerType === 'touch' || event.type === 'touchstart');
  }

  function cellsSelected() {
    var types = Asc.c_oAscSelectionType;
    var info = api.asc_getCellInfo();
    var kind = info && info.asc_getSelectionType();
    return kind === types.RangeCells || kind === types.RangeCol || kind === types.RangeRow || kind === types.RangeMax;
  }

  // A handle drag presses the opposite corner, over the fill handle and move border: aim at the anchor cell instead.
  function inward(event) {
    var canvas = document.getElementById('ws-canvas');
    var rect = api.asc_getActiveCellCoord();
    if (!canvas || !rect) return;
    var origin = canvas.getBoundingClientRect();
    var x = event.pageX - origin.left;
    var y = event.pageY - origin.top;
    var left = rect.asc_getX();
    var top = rect.asc_getY();
    var width = rect.asc_getWidth();
    var height = rect.asc_getHeight();
    var cx = left + width / 2;
    var cy = top + height / 2;
    if (x >= left && x <= left + width && y >= top && y <= top + height) {
      x = cx;
      y = cy;
    } else {
      x += Math.sign(cx - x) * Math.min(INSET, Math.abs(cx - x));
      y += Math.sign(cy - y) * Math.min(INSET, Math.abs(cy - y));
    }
    event.pageX = x + origin.left;
    event.pageY = y + origin.top;
    if (press) press.handle = true;
  }

  var TAP_SLOP = 10;
  var TAP_TIME = 450;
  var LONG_PRESS = 500;
  var press = null;
  var hold = null;
  var pendingTap = null;
  var click = null;

  window.addEventListener(
    'pointerdown',
    function (event) {
      press = event.pointerType === 'touch' && event.isPrimary ? {x: event.clientX, y: event.clientY, at: Date.now(), handle: false} : null;
      hold = press && {x: press.x, y: press.y, at: press.at, moved: false, range: selectedRange()};
    },
    true,
  );

  function selectedRange() {
    try {
      return api.asc_getActiveRangeStr(Asc.referenceType.A) || '';
    } catch (e) {
      return '';
    }
  }

  function bounds(range) {
    var match = /^\$?([A-Z]+)\$?(\d+)(?::\$?([A-Z]+)\$?(\d+))?$/.exec(range);
    if (!match) return null;
    var column = function (letters) {
      return letters.split('').reduce(function (n, c) {
        return n * 26 + c.charCodeAt(0) - 64;
      }, 0);
    };
    var c1 = column(match[1]);
    var r1 = Number(match[2]);
    var c2 = match[3] ? column(match[3]) : c1;
    var r2 = match[4] ? Number(match[4]) : r1;
    return {c1: Math.min(c1, c2), r1: Math.min(r1, r2), c2: Math.max(c1, c2), r2: Math.max(r1, r2)};
  }

  // The engine's tap narrows the range before a long press opens the menu for it.
  function keepRange(range) {
    var before = bounds(range);
    var now = bounds(selectedRange());
    if (!before || !now || (before.c1 === before.c2 && before.r1 === before.r2)) return;
    var inside = now.c1 >= before.c1 && now.c2 <= before.c2 && now.r1 >= before.r1 && now.r2 <= before.r2;
    if (inside && (now.c1 !== before.c1 || now.c2 !== before.c2 || now.r1 !== before.r1 || now.r2 !== before.r2)) api.asc_findCell(range);
  }

  window.addEventListener(
    'pointermove',
    function (event) {
      if (hold && event.pointerType === 'touch' && (Math.abs(event.clientX - hold.x) > TAP_SLOP || Math.abs(event.clientY - hold.y) > TAP_SLOP)) hold.moved = true;
    },
    true,
  );

  window.addEventListener('pointercancel', function () {
    hold = null;
  }, true);

  // The engine's touch mode has no context menu: a still long press opens the cell menu.
  window.addEventListener(
    'pointerup',
    function (event) {
      var start = hold;
      hold = null;
      if (!start || event.pointerType !== 'touch' || start.moved || Date.now() - start.at < LONG_PRESS) return;
      setTimeout(function () {
        if (!commands.contextOpenAtCell) return;
        keepRange(start.range);
        commands.contextOpenAtCell();
      }, 60);
    },
    true,
  );

  function isTap(event) {
    if (!event || touching) return false;
    if (event instanceof Event) return event.pointerType === 'touch' && /up|end/.test(event.type);
    return typeof event.identifier === 'number';
  }

  function activeRect() {
    var canvas = document.getElementById('ws-canvas');
    var rect = api.asc_getActiveCellCoord();
    if (!canvas || !rect) return null;
    var origin = canvas.getBoundingClientRect();
    var left = origin.left + rect.asc_getX();
    var top = origin.top + rect.asc_getY();
    return {left: left, top: top, right: left + rect.asc_getWidth(), bottom: top + rect.asc_getHeight()};
  }

  function nearActiveEdge(event) {
    var rect = activeRect();
    if (!rect) return false;
    var x = event.clientX;
    var y = event.clientY;
    var inside = x > rect.left - EDGE && x < rect.right + EDGE && y > rect.top - EDGE && y < rect.bottom + EDGE;
    var core = x > rect.left + EDGE && x < rect.right - EDGE && y > rect.top + EDGE && y < rect.bottom - EDGE;
    return inside && !core;
  }

  // A click on the active cell's border starts moving the cells.
  function clear(value, low, high) {
    if (value < low) return Math.min(value, low - CLEARANCE);
    if (value > high) return Math.max(value, high + CLEARANCE);
    return Math.min(Math.max(value, low + CLEARANCE), high - CLEARANCE);
  }

  function clickPoint(x, y) {
    var rect = activeRect();
    return rect ? {x: clear(x, rect.left, rect.right), y: clear(y, rect.top, rect.bottom)} : {x: x, y: y};
  }

  function guard() {
    var controller = api.controller;
    var proto = controller && Object.getPrototypeOf(controller);
    if (!proto) return false;
    var source = function (key) {
      return typeof proto[key] === 'function' ? Function.prototype.toString.call(proto[key]) : '';
    };
    var keys = Object.getOwnPropertyNames(proto);
    var downName = keys.filter(function (key) {
      return source(key).indexOf('"graphicObjectMouseDown"') >= 0;
    })[0];
    var upName = keys.filter(function (key) {
      var text = source(key);
      return text.split('"graphicObjectMouseUp"').length > 2 && text.indexOf('"updateWorksheet"') >= 0;
    })[0];
    if (!downName || !upName) return false;
    var mouseDown = proto[downName];
    var mouseUp = proto[upName];
    var depth = 0;

    // Runs inside the engine's touch handling: its touch handles stay, with a mouse's hit zones.
    click = function (point) {
      var event = {pageX: point.x, pageY: point.y, clientX: point.x, clientY: point.y, altKey: false, shiftKey: false, ctrlKey: false, metaKey: false, button: 0};
      mouseDown.call(controller, event);
      mouseUp.call(controller, event);
    };

    proto[downName] = function (event) {
      // A finger's hit zone on the active cell's border covers its filter and list buttons and the next cell.
      if (isTap(event) && cellsSelected() && nearActiveEdge(event)) {
        pendingTap = clickPoint(event.clientX, event.clientY);
        return false;
      }
      if (!touching && isTouch(event)) {
        touching++;
        try {
          return mouseDown.apply(this, arguments);
        } finally {
          touching--;
        }
      }
      if (touching && event) {
        if (event instanceof Event || typeof event.identifier === 'number') {
          // A finger on the selection's border would move the cells.
          if (cellsSelected()) {
            if (press) press.handle = true;
            return false;
          }
        } else {
          inward(event);
        }
      }
      return mouseDown.apply(this, arguments);
    };

    // A tap near a selection corner grabs its handle and moves nothing, so it ends with a click.
    proto[upName] = function (event) {
      depth++;
      try {
        return mouseUp.apply(this, arguments);
      } finally {
        depth--;
        var start = press;
        if (depth === 1 && start && start.handle && event && Date.now() - start.at <= TAP_TIME && Math.abs(event.clientX - start.x) <= TAP_SLOP && Math.abs(event.clientY - start.y) <= TAP_SLOP) {
          press = null;
          click(clickPoint(start.x, start.y));
        }
      }
    };
    return true;
  }

  api.asc_registerCallback('asc_onTapEvent', function () {
    var point = pendingTap;
    pendingTap = null;
    if (point && click) click(point);
  });

  api.asc_registerCallback('asc_onDocumentContentReady', function () {
    status.guard = guard() ? 'ok' : 'skipped: no grid mouse handler';
  });

  commands.cellTouchStatus = function () {
    return Object.assign({}, status);
  };
})();
