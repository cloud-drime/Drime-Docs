/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: the icons the engine
 * host draws, received from the editor's icon pack.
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

  var NAMES = ['comment', 'hidden', 'animation', 'close', 'chevron'];
  var SHAPES = 'path,circle,ellipse,rect,line,polyline,polygon';
  var markup = {};
  var shapes = {};
  var listeners = [];

  function number(node, name) {
    return parseFloat(node.getAttribute(name)) || 0;
  }

  function inherited(node, name, fallback) {
    for (var current = node; current && current.getAttribute; current = current.parentNode) {
      var value = current.getAttribute(name);
      if (value !== null) return value;
    }
    return fallback;
  }

  function transformOf(text) {
    var matrix = new DOMMatrix();
    String(text || '').replace(/(\w+)\(([^)]*)\)/g, function (all, kind, list) {
      var v = list.split(/[\s,]+/).filter(Boolean).map(Number);
      if (kind === 'translate') matrix = matrix.translate(v[0] || 0, v[1] || 0);
      else if (kind === 'scale') matrix = matrix.scale(v[0], v.length > 1 ? v[1] : v[0]);
      else if (kind === 'rotate') matrix = matrix.translate(v[1] || 0, v[2] || 0).rotate(v[0] || 0).translate(-(v[1] || 0), -(v[2] || 0));
      else if (kind === 'matrix' && v.length === 6) matrix = matrix.multiply(new DOMMatrix(v));
      return all;
    });
    return matrix;
  }

  function dataOf(node) {
    switch (node.localName) {
      case 'path':
        return node.getAttribute('d') || '';
      case 'circle':
      case 'ellipse': {
        var cx = number(node, 'cx');
        var cy = number(node, 'cy');
        var rx = node.localName === 'circle' ? number(node, 'r') : number(node, 'rx');
        var ry = node.localName === 'circle' ? rx : number(node, 'ry');
        return 'M' + (cx - rx) + ' ' + cy + 'a' + rx + ' ' + ry + ' 0 1 0 ' + 2 * rx + ' 0a' + rx + ' ' + ry + ' 0 1 0 ' + -2 * rx + ' 0Z';
      }
      case 'rect': {
        var x = number(node, 'x');
        var y = number(node, 'y');
        var w = number(node, 'width');
        var h = number(node, 'height');
        var r = Math.min(number(node, 'rx') || number(node, 'ry'), w / 2, h / 2);
        if (!r) return 'M' + x + ' ' + y + 'h' + w + 'v' + h + 'h' + -w + 'Z';
        return 'M' + (x + r) + ' ' + y + 'h' + (w - 2 * r) + 'a' + r + ' ' + r + ' 0 0 1 ' + r + ' ' + r + 'v' + (h - 2 * r) + 'a' + r + ' ' + r + ' 0 0 1 ' + -r + ' ' + r +
          'h' + (2 * r - w) + 'a' + r + ' ' + r + ' 0 0 1 ' + -r + ' ' + -r + 'v' + (2 * r - h) + 'a' + r + ' ' + r + ' 0 0 1 ' + r + ' ' + -r + 'Z';
      }
      case 'line':
        return 'M' + number(node, 'x1') + ' ' + number(node, 'y1') + 'L' + number(node, 'x2') + ' ' + number(node, 'y2');
      default:
        return 'M' + (node.getAttribute('points') || '').trim() + (node.localName === 'polygon' ? 'Z' : '');
    }
  }

  function subpaths(d) {
    var pieces = String(d).split(/(?=[Mm])/).filter(function (piece) {
      return piece.trim();
    });
    var start = [0, 0];
    return pieces.map(function (piece, index) {
      var numbers = piece.slice(1).match(/-?(\d*\.\d+|\d+)(e-?\d+)?/gi) || [];
      var x = parseFloat(numbers[0]) || 0;
      var y = parseFloat(numbers[1]) || 0;
      if (piece[0] === 'm' && index > 0) {
        x += start[0];
        y += start[1];
        var rest = piece.slice(1).replace(/^\s*,?\s*-?(\d*\.\d+|\d+)(e-?\d+)?\s*,?\s*-?(\d*\.\d+|\d+)(e-?\d+)?/i, '');
        piece = 'M' + x + ' ' + y + (/^\s*[-\d.]/.test(rest) ? 'l' : '') + rest;
      }
      start = [x, y];
      return piece;
    });
  }

  function parse(text) {
    var svg = new DOMParser().parseFromString(String(text), 'image/svg+xml').documentElement;
    if (!svg || svg.localName !== 'svg') return null;
    var box = (svg.getAttribute('viewBox') || '0 0 24 24').split(/[\s,]+/).map(Number);
    var items = [];
    Array.prototype.forEach.call(svg.querySelectorAll(SHAPES), function (node) {
      var matrix = new DOMMatrix();
      var chain = [];
      for (var current = node; current && current !== svg; current = current.parentNode) chain.unshift(current);
      chain.forEach(function (element) {
        matrix = matrix.multiply(transformOf(element.getAttribute('transform')));
      });
      var data = dataOf(node);
      var path = new Path2D();
      path.addPath(new Path2D(data), matrix);
      var parts = (node.localName === 'path' ? subpaths(data) : [data]).map(function (piece) {
        var part = new Path2D();
        part.addPath(new Path2D(piece), matrix);
        return part;
      });
      items.push({
        path: path,
        parts: parts,
        fill: inherited(node, 'fill', 'black') !== 'none',
        stroke: inherited(node, 'stroke', 'none') !== 'none',
        width: parseFloat(inherited(node, 'stroke-width', '1')) || 1,
        rule: inherited(node, 'fill-rule', 'nonzero') === 'evenodd' ? 'evenodd' : 'nonzero',
        cap: inherited(node, 'stroke-linecap', 'butt'),
        join: inherited(node, 'stroke-linejoin', 'miter'),
      });
    });
    if (!items.length) return null;
    var content = {x: box[0] || 0, y: box[1] || 0, width: box[2] || 24, height: box[3] || 24};
    if (document.body) {
      var probe = clean(document.importNode(svg, true));
      probe.setAttribute('style', 'position:absolute;left:-9999px;top:0;visibility:hidden');
      document.body.appendChild(probe);
      try {
        var bounds = probe.getBBox();
        if (bounds.width > 0 && bounds.height > 0) content = {x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height};
      } catch (e) {}
      document.body.removeChild(probe);
    }
    return {x: box[0] || 0, y: box[1] || 0, size: Math.max(box[2] || 24, box[3] || 24), content: content, items: items};
  }

  function clean(svg) {
    Array.prototype.forEach.call(svg.querySelectorAll('script,foreignObject,style,a,set,animate,animateMotion,animateTransform'), function (node) {
      node.parentNode.removeChild(node);
    });
    [svg].concat(Array.prototype.slice.call(svg.querySelectorAll('*'))).forEach(function (node) {
      Array.prototype.slice.call(node.attributes).forEach(function (attribute) {
        if (/^on|href$/i.test(attribute.name)) node.removeAttribute(attribute.name);
      });
    });
    return svg;
  }

  window.DocsGlyphs = {
    shape: function (name) {
      return shapes[name] || null;
    },
    element: function (name, size) {
      if (!markup[name]) return null;
      var svg = clean(document.importNode(new DOMParser().parseFromString(markup[name], 'image/svg+xml').documentElement, true));
      svg.setAttribute('width', size);
      svg.setAttribute('height', size);
      svg.setAttribute('aria-hidden', 'true');
      return svg;
    },
    onChange: function (listener) {
      listeners.push(listener);
    },
  };

  function receive(value) {
    if (!value || typeof value !== 'object') return false;
    NAMES.forEach(function (name) {
      if (typeof value[name] !== 'string' || value[name].length > 20000) return;
      var parsed = parse(value[name]);
      if (!parsed) return;
      markup[name] = value[name];
      shapes[name] = parsed;
    });
    listeners.forEach(function (listener) {
      try {
        listener();
      } catch (e) {}
    });
    return true;
  }

  function install() {
    if (window.DocsBridge) window.DocsBridge.commands.glyphs = receive;
  }

  if (window.DocsBridge) install();
  else document.addEventListener('DOMContentLoaded', install);
})();
