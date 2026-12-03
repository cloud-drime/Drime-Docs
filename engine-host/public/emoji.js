/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: emoji drawn in colour
 * with the browser's emoji font, in the space the engine lays out for them.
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

  if (typeof Intl === 'undefined' || typeof Intl.Segmenter !== 'function') return;

  var FAMILY = 'emoji, "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
  var PICTOGRAPH = /\p{Extended_Pictographic}|\p{Regional_Indicator}/u;
  var PRESENTED = /\p{Emoji_Presentation}|\p{Emoji_Modifier}|️|⃣/u;
  var MARKS = /^[️⃣\u{1F3FB}-\u{1F3FF}\u{E0020}-\u{E007F}]+$/u;
  var FLAG = /^\p{Regional_Indicator}+$/u;
  var DRAW = /\[0\]&15/;
  var FONT = /\[0\]>>8/;
  var GLYPH_CALL = /1===[\w$]+\[2\]\)[\w$]+\.([\w$]+)\(/;
  var MATRIX = /=this\.([\w$]+)\.([\w$]+)\(([\w$]+),\s*([\w$]+)\)[;,]\s*[\w$]+=this\.\1\.([\w$]+)\(\3,\s*\4\)/;
  var POINT = 25.4 / 72;

  var segmenter = new Intl.Segmenter(undefined, {granularity: 'grapheme'});
  var geometry = new WeakMap();
  var contextKeys = new WeakMap();
  var queue = new Map();
  var scheduled = false;
  var busy = false;

  function sourceOf(fn) {
    try {
      return Function.prototype.toString.call(fn);
    } catch (e) {
      return '';
    }
  }

  function only(space, test) {
    var names = Object.keys(space).filter(function (name) {
      var fn = space[name];
      return typeof fn === 'function' && test(fn, sourceOf(fn));
    });
    return names.length === 1 ? names[0] : null;
  }

  function contextOf(graphics) {
    var proto = Object.getPrototypeOf(graphics);
    var key = contextKeys.get(proto);
    if (key && graphics[key] instanceof CanvasRenderingContext2D) return graphics[key];
    key = Object.keys(graphics).filter(function (name) {
      return graphics[name] instanceof CanvasRenderingContext2D;
    })[0];
    if (!key) return null;
    contextKeys.set(proto, key);
    return graphics[key];
  }

  function geometryOf(graphics, glyphMethod) {
    var proto = Object.getPrototypeOf(graphics);
    if (!geometry.has(proto)) {
      var match = MATRIX.exec(sourceOf(proto[glyphMethod]));
      geometry.set(proto, match ? {matrix: match[1], x: match[2], y: match[5]} : null);
    }
    return geometry.get(proto);
  }

  function toDevice(graphics, shape, x, y) {
    var matrix = graphics[shape.matrix];
    return {x: matrix[shape.x](x, y), y: matrix[shape.y](x, y)};
  }

  function joins(head, tail) {
    return Array.from(segmenter.segment(head + tail)).length === 1;
  }

  function capture(ctx, draw, graphics, args, keep) {
    var glyphs = [];
    ctx.drawImage = function (image, sx, sy, sw, sh, dx, dy) {
      if (arguments.length !== 9) return Object.getPrototypeOf(ctx).drawImage.apply(ctx, arguments);
      if (!sw || !sh) return;
      var glyph = {x: dx, y: dy, w: sw, h: sh, alpha: ctx.globalAlpha, image: null};
      if (keep) {
        glyph.image = document.createElement('canvas');
        glyph.image.width = sw;
        glyph.image.height = sh;
        glyph.image.getContext('2d').drawImage(image, sx, sy, sw, sh, 0, 0, sw, sh);
      }
      glyphs.push(glyph);
    };
    busy = true;
    try {
      draw.apply(graphics, args);
    } finally {
      busy = false;
      delete ctx.drawImage;
    }
    return glyphs;
  }

  function paint(ctx, item) {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.font = item.em + 'px ' + FAMILY;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.direction = 'ltr';
    ctx.fillStyle = '#000';
    var metrics = ctx.measureText(item.text);
    var width = metrics.width;
    var fit = width > item.advance && width > 0 ? item.advance / width : 1;
    if (item.glyphs.length) {
      var left = Math.min.apply(Math, item.glyphs.map(function (glyph) {
        return glyph.x;
      }));
      var top = Math.min.apply(Math, item.glyphs.map(function (glyph) {
        return glyph.y;
      }));
      var right = Math.max.apply(Math, item.glyphs.map(function (glyph) {
        return glyph.x + glyph.w;
      }));
      var bottom = Math.max.apply(Math, item.glyphs.map(function (glyph) {
        return glyph.y + glyph.h;
      }));
      ctx.translate((left + right) / 2, (top + bottom) / 2);
      ctx.scale(fit, fit);
      ctx.fillText(
        item.text,
        (metrics.actualBoundingBoxLeft - metrics.actualBoundingBoxRight) / 2,
        (metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2,
      );
    } else {
      ctx.translate(item.x, item.y);
      ctx.rotate(item.angle);
      ctx.translate((item.advance - width * fit) / 2, 0);
      ctx.scale(fit, fit);
      ctx.fillText(item.text, 0, 0);
    }
    ctx.restore();
  }

  function replay(ctx, item) {
    item.glyphs.forEach(function (glyph) {
      if (!glyph.image) return;
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = glyph.alpha;
      ctx.drawImage(glyph.image, glyph.x, glyph.y);
      ctx.restore();
    });
  }

  var flagsDrawn = null;
  function drawsFlags(ctx) {
    if (flagsDrawn === null) {
      ctx.save();
      ctx.font = '100px ' + FAMILY;
      flagsDrawn = ctx.measureText('\u{1F1EB}\u{1F1F7}').width < 1.5 * ctx.measureText('\u{1F1EB}').width;
      ctx.restore();
    }
    return flagsDrawn;
  }

  function native(ctx, text) {
    return PRESENTED.test(text) && (!FLAG.test(text) || drawsFlags(ctx));
  }

  function flush(ctx) {
    var item = queue.get(ctx);
    if (!item) return;
    queue.delete(ctx);
    busy = true;
    try {
      if (native(ctx, item.text)) paint(ctx, item);
      else replay(ctx, item);
    } finally {
      busy = false;
    }
  }

  function flushAll() {
    scheduled = false;
    Array.from(queue.keys()).forEach(flush);
  }

  function flushFirst(proto, name) {
    var original = proto[name];
    proto[name] = function () {
      if (queue.size && !busy) flushAll();
      return original.apply(this, arguments);
    };
  }

  function install() {
    var fonts = window.AscFonts;
    if (!fonts) return false;
    var drawName = only(fonts, function (fn, source) {
      return DRAW.test(source) && FONT.test(source) && GLYPH_CALL.test(source);
    });
    var pointsName = only(fonts, function (fn, source) {
      return fn.length === 1 && source.indexOf('.concat(') > 0 && source.indexOf('+=6') > 0;
    });
    var widthName = only(fonts, function (fn, source) {
      return fn.length === 1 && /\[1\]\*[\w$]+:0\}$/.test(source);
    });
    if (!drawName || !pointsName || !widthName) return false;
    var draw = fonts[drawName];
    var codePoints = fonts[pointsName];
    var widthOf = fonts[widthName];
    var glyphMethod = GLYPH_CALL.exec(sourceOf(draw))[1];
    ['drawImage', 'putImageData', 'fillRect', 'clearRect', 'fill', 'stroke', 'fillText', 'save', 'restore', 'setTransform', 'clip'].forEach(function (name) {
      flushFirst(CanvasRenderingContext2D.prototype, name);
    });

    fonts[drawName] = function (id, graphics, x, y, size, scale) {
      var points = codePoints(id);
      var text = points && points.length ? String.fromCodePoint.apply(String, points) : '';
      var ctx = text && graphics ? contextOf(graphics) : null;
      if (!ctx) return draw.apply(this, arguments);
      var waiting = queue.get(ctx);
      var shape = geometryOf(graphics, glyphMethod);
      var factor = size * (scale === undefined ? 1 : scale);
      if (waiting && shape && joins(waiting.text, text)) {
        waiting.text += text;
        waiting.advance += widthOf(id) * factor * waiting.pixels;
        waiting.glyphs = waiting.glyphs.concat(capture(ctx, draw, this, arguments, !native(ctx, waiting.text)));
        return;
      }
      if (waiting) flush(ctx);
      if (!shape || !PICTOGRAPH.test(text)) {
        if (!shape || !MARKS.test(text)) return draw.apply(this, arguments);
        capture(ctx, draw, this, arguments, false);
        return;
      }
      var unit = factor * POINT;
      var origin = toDevice(graphics, shape, x, y);
      var along = toDevice(graphics, shape, x + unit, y);
      var em = Math.hypot(along.x - origin.x, along.y - origin.y);
      if (!(em > 0)) return draw.apply(this, arguments);
      queue.set(ctx, {
        text: text,
        x: origin.x,
        y: origin.y,
        angle: Math.atan2(along.y - origin.y, along.x - origin.x),
        em: em,
        pixels: em / unit,
        advance: widthOf(id) * factor * (em / unit),
        glyphs: capture(ctx, draw, this, arguments, !native(ctx, text)),
      });
      if (!scheduled) {
        scheduled = true;
        Promise.resolve().then(flushAll);
      }
    };
    return true;
  }

  if (install()) return;
  var appendToHead = document.head.appendChild;
  document.head.appendChild = function (node) {
    if (node && node.tagName === 'SCRIPT' && /\/sdk-all\.js(\?|$)/.test(node.src || '') && typeof node.onload === 'function') {
      var start = node.onload;
      node.onload = function () {
        try {
          install();
        } catch (e) {}
        return start.apply(this, arguments);
      };
    }
    return appendToHead.apply(this, arguments);
  };
})();
