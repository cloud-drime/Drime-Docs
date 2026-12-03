/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: connection points,
 * alignment guides and empty placeholder outlines drawn in the editor's
 * style.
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

  var DEFAULT_PRIMARY = '86 225 108';
  var DEFAULT_PAPER = '255 255 255';
  var OUTLINE = 'rgb(127 127 127 / 0.42)';
  var POINT_ENGINE = 6;
  var POINT_RADIUS = 3;
  var POINT_SNAP_RADIUS = 4.5;
  var POINT_RING = 1.5;
  var SNAP_DISTANCE = 12;
  var GUIDE_SEGMENTS = 10;

  var proto = CanvasRenderingContext2D.prototype;
  var raw = {
    setLineDash: proto.setLineDash,
    stroke: proto.stroke,
    fill: proto.fill,
    beginPath: proto.beginPath,
    moveTo: proto.moveTo,
    lineTo: proto.lineTo,
    arc: proto.arc,
    clearRect: proto.clearRect,
  };

  function token(name, fallback) {
    var tokens = host.skinTokens;
    return (tokens && tokens[name]) || fallback;
  }

  function dpr() {
    return window.devicePixelRatio || 1;
  }

  var dashed = new WeakSet();

  proto.setLineDash = function (segments) {
    if (segments && segments.length === 2 && segments[0] === 2 && segments[1] === 2) dashed.add(this);
    else dashed.delete(this);
    return raw.setLineDash.apply(this, arguments);
  };

  proto.stroke = function () {
    if (dashed.has(this) && this.lineWidth === 1 && String(this.strokeStyle).toLowerCase() === '#7f7f7f') {
      var style = this.strokeStyle;
      raw.setLineDash.call(this, []);
      this.strokeStyle = OUTLINE;
      var result = raw.stroke.apply(this, arguments);
      this.strokeStyle = style;
      raw.setLineDash.call(this, [2, 2]);
      return result;
    }
    return raw.stroke.apply(this, arguments);
  };

  var pointer = null;
  var onPointer = null;
  ['pointermove', 'mousemove'].forEach(function (type) {
    document.addEventListener(
      type,
      function (event) {
        pointer = {x: event.clientX, y: event.clientY};
        if (onPointer) onPointer();
      },
      true,
    );
  });

  function hookOverlay() {
    var canvas = document.getElementById('id_viewer_overlay');
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    var path = {segments: 0, x: null, y: null, sameX: true, sameY: true, minX: 0, maxX: 0, minY: 0, maxY: 0};
    var points = [];
    var shown = [];
    var shownSnap = -1;
    var skipStroke = false;

    var beginPath = ctx.beginPath;
    var moveTo = ctx.moveTo;
    var lineTo = ctx.lineTo;
    var rect = ctx.rect;
    var fill = ctx.fill;
    var stroke = ctx.stroke;

    function track(x, y) {
      if (path.x === null) {
        path.x = x;
        path.y = y;
        path.minX = path.maxX = x;
        path.minY = path.maxY = y;
        return;
      }
      if (x !== path.x) path.sameX = false;
      if (y !== path.y) path.sameY = false;
      if (x < path.minX) path.minX = x;
      if (x > path.maxX) path.maxX = x;
      if (y < path.minY) path.minY = y;
      if (y > path.maxY) path.maxY = y;
    }

    function reset() {
      path.segments = 0;
      path.x = path.y = null;
      path.sameX = path.sameY = true;
    }

    ctx.beginPath = function () {
      reset();
      return beginPath.apply(this, arguments);
    };
    ctx.moveTo = function (x, y) {
      track(x, y);
      return moveTo.apply(this, arguments);
    };
    ctx.lineTo = function (x, y) {
      path.segments++;
      track(x, y);
      return lineTo.apply(this, arguments);
    };

    ctx.rect = function (x, y, w, h) {
      var size = Math.round(POINT_ENGINE * dpr());
      if (w === h && Math.abs(w - size) <= 1 && String(this.strokeStyle).toLowerCase() === '#ff0000') {
        points.push({x: x + w / 2, y: y + h / 2});
        return undefined;
      }
      return rect.apply(this, arguments);
    };

    function nearest(list) {
      if (!pointer) return -1;
      var box = canvas.getBoundingClientRect();
      var ratio = canvas.width / (box.width || 1);
      var px = (pointer.x - box.left) * ratio;
      var py = (pointer.y - box.top) * ratio;
      var best = -1;
      var limit = SNAP_DISTANCE * dpr();
      list.forEach(function (point, index) {
        var distance = Math.hypot(point.x - px, point.y - py);
        if (distance <= limit) {
          limit = distance;
          best = index;
        }
      });
      return best;
    }

    function paintPoint(context, point, snap) {
      var scale = dpr();
      var primary = 'rgb(' + token('primary', DEFAULT_PRIMARY) + ')';
      var paper = 'rgb(' + token('paper', DEFAULT_PAPER) + ')';
      context.save();
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.globalAlpha = 1;
      context.lineWidth = POINT_RING * scale;
      raw.beginPath.call(context);
      raw.arc.call(context, point.x, point.y, (snap ? POINT_SNAP_RADIUS : POINT_RADIUS) * scale, 0, Math.PI * 2);
      context.fillStyle = snap ? primary : paper;
      context.strokeStyle = snap ? paper : primary;
      raw.fill.call(context);
      raw.stroke.call(context);
      context.restore();
      raw.beginPath.call(context);
    }

    function drawPoints(context) {
      var snapped = nearest(points);
      points.forEach(function (point, index) {
        paintPoint(context, point, index === snapped);
      });
      shown = points.slice();
      shownSnap = snapped;
    }

    onPointer = function () {
      if (!shown.length) return;
      var next = nearest(shown);
      if (next === shownSnap) return;
      var size = (POINT_SNAP_RADIUS + POINT_RING) * dpr() + 1;
      [shownSnap, next].forEach(function (index) {
        if (index < 0) return;
        var point = shown[index];
        raw.clearRect.call(ctx, point.x - size, point.y - size, size * 2, size * 2);
        paintPoint(ctx, point, index === next);
      });
      shownSnap = next;
    };

    var clearRect = ctx.clearRect;
    ctx.clearRect = function () {
      shown = [];
      shownSnap = -1;
      return clearRect.apply(this, arguments);
    };

    ctx.fill = function () {
      if (points.length && String(this.fillStyle).toLowerCase() === '#000000') {
        drawPoints(this);
        points = [];
        skipStroke = true;
        return undefined;
      }
      return fill.apply(this, arguments);
    };

    ctx.stroke = function () {
      if (skipStroke) {
        skipStroke = false;
        return undefined;
      }
      var vertical = path.sameX && path.maxY - path.minY > canvas.height / 2;
      var horizontal = path.sameY && path.maxX - path.minX > canvas.width / 2;
      if (path.segments >= GUIDE_SEGMENTS && (vertical || horizontal)) {
        var style = this.strokeStyle;
        var width = this.lineWidth;
        var x = path.x;
        var y = path.y;
        raw.beginPath.call(this);
        raw.moveTo.call(this, vertical ? x : path.minX, vertical ? path.minY : y);
        raw.lineTo.call(this, vertical ? x : path.maxX, vertical ? path.maxY : y);
        this.strokeStyle = 'rgb(' + token('primary', DEFAULT_PRIMARY) + ')';
        this.lineWidth = Math.max(1, Math.round(dpr()));
        var result = raw.stroke.call(this);
        this.strokeStyle = style;
        this.lineWidth = width;
        reset();
        return result;
      }
      return stroke.apply(this, arguments);
    };
  }

  api.asc_registerCallback('asc_onDocumentContentReady', hookOverlay);
})();
