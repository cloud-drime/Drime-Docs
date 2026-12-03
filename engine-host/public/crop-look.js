/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: image crop mode drawn
 * in the editor's style, with Enter to confirm and Escape to cancel.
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
  var cell = /\/apps\/cell\//.test(location.pathname);

  var OVERLAY = cell ? 'ws-canvas-graphic-overlay' : 'id_viewer_overlay';
  var WASH = 'rgba(128, 128, 128, 0.392)';
  var DIM = 'rgba(0, 0, 0, 0.45)';
  var MARK = '#ffffff';
  var HALO = 'rgba(0, 0, 0, 0.32)';
  var FRAME_HALO = 'rgba(0, 0, 0, 0.28)';
  var PRIMARY = '#56e16c';
  var MARK_LENGTH = 16;
  var MARK_WIDTH = 4;
  var HALO_WIDTH = 6.5;
  var MID_MIN = 40;
  var HOVER_DISTANCE = 12;

  var proto = CanvasRenderingContext2D.prototype;
  var raw = {
    beginPath: proto.beginPath,
    moveTo: proto.moveTo,
    lineTo: proto.lineTo,
    stroke: proto.stroke,
  };

  var cropping = false;
  var canvas = null;
  var marks = [];
  var hovered = -1;
  var pointer = null;
  var edits = 0;
  var lastKey = null;

  function dpr() {
    return window.devicePixelRatio || 1;
  }

  function selectedImage() {
    try {
      if (cell) {
        var props = api.asc_getGraphicObjectProps() || [];
        for (var i = props.length - 1; i >= 0; i--) if (props[i].asc_getObjectType() === Asc.c_oAscTypeSelectElement.Image) return props[i].asc_getObjectValue();
        return null;
      }
      var elements = api.getSelectedElements() || [];
      for (var j = elements.length - 1; j >= 0; j--) if (elements[j].get_ObjectType() === Asc.c_oAscTypeSelectElement.Image) return elements[j].get_ObjectValue();
    } catch (e) {
      return null;
    }
    return null;
  }

  function read(value, field) {
    var getter = value['asc_get' + field] || value['get_' + field];
    var result = getter ? getter.call(value) : null;
    return typeof result === 'number' ? Math.round(result * 1000) / 1000 : result;
  }

  function stateKey() {
    var image = selectedImage();
    if (!image) return null;
    return ['Width', 'Height', 'CropWidthCoefficient', 'CropHeightCoefficient', 'IsCrop']
      .map(function (field) {
        return read(image, field);
      })
      .join('|');
  }

  function noteEdit() {
    if (!cropping) return;
    var key = stateKey();
    if (key !== null && lastKey !== null && key !== lastKey) edits++;
    if (key !== null) lastKey = key;
  }

  function setCropping(value) {
    value = !!value;
    if (value === cropping) return;
    cropping = value;
    marks = [];
    hovered = -1;
    if (cropping) {
      edits = 0;
      lastKey = stateKey();
      host.post({type: 'focus-request'});
    }
  }

  ['asc_cropFill', 'asc_cropFit'].forEach(function (method) {
    var original = api[method];
    if (typeof original !== 'function') return;
    api[method] = function () {
      var result = original.apply(this, arguments);
      setTimeout(noteEdit, 0);
      return result;
    };
  });

  ['mouseup', 'pointerup'].forEach(function (type) {
    window.addEventListener(
      type,
      function () {
        if (cropping) setTimeout(noteEdit, 0);
      },
      true,
    );
  });

  function undo() {
    if (cell) api.asc_Undo();
    else api.Undo();
  }

  function finish(cancel) {
    var count = cancel ? edits : 0;
    api.asc_endEditCrop();
    for (var i = 0; i < count; i++) undo();
    if (count) api.asc_endEditCrop();
    edits = 0;
  }

  window.addEventListener(
    'keydown',
    function (event) {
      if (!cropping || (event.key !== 'Enter' && event.key !== 'Escape')) return;
      event.preventDefault();
      event.stopPropagation();
      finish(event.key === 'Escape');
    },
    true,
  );

  function markPath(context, mark) {
    raw.beginPath.call(context);
    raw.moveTo.call(context, mark.points[0][0], mark.points[0][1]);
    for (var i = 1; i < mark.points.length; i++) raw.lineTo.call(context, mark.points[i][0], mark.points[i][1]);
  }

  function paintMark(context, mark, active) {
    var scale = dpr();
    context.save();
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.globalAlpha = 1;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    markPath(context, mark);
    context.lineWidth = HALO_WIDTH * scale;
    context.strokeStyle = HALO;
    raw.stroke.call(context);
    markPath(context, mark);
    context.lineWidth = MARK_WIDTH * scale;
    context.strokeStyle = active ? PRIMARY : MARK;
    raw.stroke.call(context);
    context.restore();
    raw.beginPath.call(context);
  }

  function unit(from, to) {
    var dx = to[0] - from[0];
    var dy = to[1] - from[1];
    var length = Math.hypot(dx, dy) || 1;
    return [dx / length, dy / length, length];
  }

  function marksOf(quad) {
    var scale = dpr();
    var inset = (MARK_WIDTH * scale) / 2;
    var centre = [(quad[0][0] + quad[1][0] + quad[2][0] + quad[3][0]) / 4, (quad[0][1] + quad[1][1] + quad[2][1] + quad[3][1]) / 4];
    var list = [
      [0, 1, 3],
      [1, 2, 0],
      [2, 3, 1],
      [3, 0, 2],
    ].map(function (order) {
      var corner = quad[order[0]];
      var along = unit(corner, quad[order[1]]);
      var back = unit(corner, quad[order[2]]);
      var lengthAlong = Math.min(MARK_LENGTH * scale, along[2] / 2 - inset);
      var lengthBack = Math.min(MARK_LENGTH * scale, back[2] / 2 - inset);
      var vertex = [corner[0] + (along[0] + back[0]) * inset, corner[1] + (along[1] + back[1]) * inset];
      return {
        points: [
          [vertex[0] + back[0] * lengthBack, vertex[1] + back[1] * lengthBack],
          vertex,
          [vertex[0] + along[0] * lengthAlong, vertex[1] + along[1] * lengthAlong],
        ],
        at: corner,
      };
    });
    [
      [0, 1],
      [2, 3],
      [3, 0],
      [1, 2],
    ].forEach(function (edge) {
      var from = quad[edge[0]];
      var to = quad[edge[1]];
      var direction = unit(from, to);
      if (direction[2] <= MID_MIN * scale) return;
      var middle = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
      var inward = unit(middle, centre);
      var half = Math.min(MARK_LENGTH * scale, direction[2] / 2 - inset) / 2;
      var anchor = [middle[0] + inward[0] * inset, middle[1] + inward[1] * inset];
      list.push({
        points: [
          [anchor[0] - direction[0] * half, anchor[1] - direction[1] * half],
          [anchor[0] + direction[0] * half, anchor[1] + direction[1] * half],
        ],
        at: middle,
      });
    });
    return list;
  }

  function pointerIndex() {
    if (!pointer || !canvas || !marks.length) return -1;
    var box = canvas.getBoundingClientRect();
    var ratio = canvas.width / (box.width || 1);
    var px = (pointer.x - box.left) * ratio;
    var py = (pointer.y - box.top) * ratio;
    var best = -1;
    var limit = HOVER_DISTANCE * dpr();
    marks.forEach(function (mark, index) {
      var distance = Math.hypot(mark.at[0] - px, mark.at[1] - py);
      if (distance <= limit) {
        limit = distance;
        best = index;
      }
    });
    return best;
  }

  ['pointermove', 'mousemove'].forEach(function (type) {
    document.addEventListener(
      type,
      function (event) {
        pointer = {x: event.clientX, y: event.clientY};
        if (!cropping || !marks.length || !canvas) return;
        var next = pointerIndex();
        if (next === hovered) return;
        var context = canvas.getContext('2d');
        if (hovered >= 0 && marks[hovered]) paintMark(context, marks[hovered], false);
        if (next >= 0) paintMark(context, marks[next], true);
        hovered = next;
      },
      true,
    );
  });

  function hook() {
    canvas = document.getElementById(OVERLAY);
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    var path = {rects: 0, moves: 0, lines: 0, closes: 0, rect: null, points: []};
    var frame = null;

    var beginPath = ctx.beginPath;
    var moveTo = ctx.moveTo;
    var lineTo = ctx.lineTo;
    var closePath = ctx.closePath;
    var rect = ctx.rect;
    var fill = ctx.fill;
    var stroke = ctx.stroke;
    var drawImage = ctx.drawImage;
    var clearRect = ctx.clearRect;

    function reset() {
      path.rects = path.moves = path.lines = path.closes = 0;
      path.rect = null;
      path.points = [];
    }

    ctx.beginPath = function () {
      reset();
      return beginPath.apply(this, arguments);
    };
    ctx.moveTo = function (x, y) {
      path.moves++;
      if (path.points.length < 5) path.points.push([x, y]);
      return moveTo.apply(this, arguments);
    };
    ctx.lineTo = function (x, y) {
      path.lines++;
      if (path.points.length < 5) path.points.push([x, y]);
      return lineTo.apply(this, arguments);
    };
    ctx.closePath = function () {
      path.closes++;
      return closePath.apply(this, arguments);
    };
    ctx.rect = function (x, y, w, h) {
      path.rects++;
      path.rect = {x: x, y: y, w: w, h: h};
      return rect.apply(this, arguments);
    };
    ctx.clearRect = function () {
      frame = null;
      return clearRect.apply(this, arguments);
    };

    function brackets(context) {
      return cropping && String(context.fillStyle).toLowerCase() === '#000000' && String(context.strokeStyle).toLowerCase() === '#ffffff' && path.closes >= 4;
    }

    function frameOf() {
      if (path.rects === 1 && path.lines === 0) {
        var box = path.rect;
        return [
          [box.x, box.y],
          [box.x + box.w, box.y],
          [box.x + box.w, box.y + box.h],
          [box.x, box.y + box.h],
        ];
      }
      if (path.rects === 0 && path.moves === 1 && path.lines === 3 && path.closes === 1) return path.points.slice(0, 4);
      return null;
    }

    ctx.stroke = function () {
      var quad = cropping && this.lineWidth >= 1 && this.globalAlpha === 1 && String(this.strokeStyle).toLowerCase() === '#000000' ? frameOf() : null;
      if (quad) {
        frame = quad;
        var scale = dpr();
        this.save();
        this.globalAlpha = 1;
        this.lineWidth = 3 * scale;
        this.strokeStyle = FRAME_HALO;
        raw.stroke.call(this);
        this.lineWidth = Math.max(1, Math.round(scale));
        this.strokeStyle = MARK;
        raw.stroke.call(this);
        this.restore();
        return undefined;
      }
      if (brackets(this)) {
        if (frame) return undefined;
        var style = this.strokeStyle;
        this.strokeStyle = HALO;
        var result = stroke.apply(this, arguments);
        this.strokeStyle = style;
        return result;
      }
      return stroke.apply(this, arguments);
    };

    ctx.fill = function () {
      if (brackets(this)) {
        if (frame) {
          marks = marksOf(frame);
          hovered = pointerIndex();
          var context = this;
          marks.forEach(function (mark, index) {
            paintMark(context, mark, index === hovered);
          });
          return undefined;
        }
        var colour = this.fillStyle;
        this.fillStyle = MARK;
        var painted = fill.apply(this, arguments);
        this.fillStyle = colour;
        return painted;
      }
      if (String(this.fillStyle).replace(/\s+/g, ' ').toLowerCase() === WASH) {
        var previous = this.fillStyle;
        this.save();
        this.globalAlpha = 1;
        this.fillStyle = DIM;
        var dimmed = fill.apply(this, arguments);
        this.restore();
        this.fillStyle = previous;
        return dimmed;
      }
      return fill.apply(this, arguments);
    };

    ctx.drawImage = function (source) {
      var picture = source instanceof HTMLImageElement || ((source instanceof HTMLCanvasElement || (window.ImageBitmap && source instanceof ImageBitmap)) && source.width > 64 && source.height > 64);
      if (cropping && picture && this.globalAlpha < 1) {
        this.save();
        this.globalAlpha = 1;
        var drawn = drawImage.apply(this, arguments);
        this.restore();
        return drawn;
      }
      return drawImage.apply(this, arguments);
    };
  }

  api.asc_registerCallback('asc_ChangeCropState', setCropping);
  api.asc_registerCallback('asc_onDocumentContentReady', hook);

  commands.cropLookState = function () {
    var box = canvas ? canvas.getBoundingClientRect() : null;
    var ratio = canvas && box ? canvas.width / (box.width || 1) : 1;
    var image = selectedImage();
    return {
      cropping: cropping,
      edits: edits,
      cropped: image ? !!read(image, 'IsCrop') : null,
      marks: marks.map(function (mark) {
        return {x: box.left + mark.at[0] / ratio, y: box.top + mark.at[1] / ratio, points: mark.points.map(function (point) {
          return [box.left + point[0] / ratio, box.top + point[1] / ratio];
        })};
      }),
    };
  };
})();
