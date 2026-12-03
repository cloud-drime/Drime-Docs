/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: a press inside an
 * unselected text shape selects and moves it instead of entering its text;
 * the marquee selects every object it touches, live.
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
  var showing = false;
  var status = 'pending';

  function sourceOf(fn) {
    return Function.prototype.toString.call(fn).replace(/\s*[\r\n]+\s*/g, function (gap, at, all) {
      return /[\w$]/.test(all.charAt(at - 1)) && /[\w$]/.test(all.charAt(at + gap.length)) ? ' ' : '';
    });
  }

  function escape(name) {
    return name.replace(/\$/g, '\\$');
  }

  function functionsOf(space) {
    return Object.keys(space).map(function (key) {
      try {
        return space[key];
      } catch (e) {
        return null;
      }
    }).filter(function (fn) {
      return typeof fn === 'function';
    });
  }

  function textHitTest() {
    var found = null;
    functionsOf(window.AscFormat).some(function (fn) {
      if (!fn.prototype) return false;
      return Object.getOwnPropertyNames(fn.prototype).some(function (name) {
        var own = Object.getOwnPropertyDescriptor(fn.prototype, name);
        if (!own || typeof own.value !== 'function' || own.value.length !== 2 || sourceOf(own.value).indexOf('"textNoShape"') < 0) return false;
        found = {proto: fn.prototype, text: name};
        return true;
      });
    });
    return found;
  }

  function innerHitTest(proto) {
    var names = Object.getOwnPropertyNames(proto).filter(function (name) {
      var own = Object.getOwnPropertyDescriptor(proto, name);
      if (!own || typeof own.value !== 'function' || own.value.length !== 2) return false;
      var source = sourceOf(own.value);
      return source.indexOf('.isVisible()') >= 0 && new RegExp('\\.' + escape(name) + '\\(this\\.').test(source);
    });
    return names.length === 1 ? names[0] : null;
  }

  function install() {
    var hit = textHitTest();
    if (!hit) return (status = 'skipped: no text hit test');
    var source = sourceOf(hit.proto[hit.text]);
    var controller = /var ([\w$]+)=this\.([\w$]+)&&this\.\2\(\)/.exec(source);
    var notes = /return this\.([\w$]+)&&this\.\1\(\)\?!0/.exec(source);
    var placeholder = /\(this\.([\w$]+)&&this\.\1\(\)\|\|this\.([\w$]+)&&this\.\2\(\)&&[\w$]+&&AscFormat\.([\w$]+)\([\w$]+\)===this\)/.exec(source);
    var inner = innerHitTest(hit.proto);
    if (!controller || !notes || !placeholder || !inner || typeof hit.proto[inner] !== 'function') return (status = 'skipped: unknown shape hit tests');
    var getController = controller[2];
    var isNotes = notes[1];
    var isEmptyPlaceholder = placeholder[1];
    var editedObject = placeholder[3];
    var text = hit.proto[hit.text];
    var area = hit.proto[inner];

    function stock(shape) {
      if (showing || shape.selected || shape.group) return true;
      if (shape[isNotes] && shape[isNotes]()) return true;
      if (shape[isEmptyPlaceholder] && shape[isEmptyPlaceholder]()) return true;
      var owner = shape[getController] && shape[getController]();
      return !owner || window.AscFormat[editedObject](owner) === shape;
    }

    hit.proto[hit.text] = function () {
      var inText = text.apply(this, arguments);
      if (!marquee.patched && !(this[isNotes] && this[isNotes]())) marquee.controller = this[getController] && this[getController]();
      return inText && !stock(this) ? false : inText;
    };
    hit.proto[inner] = function (x, y) {
      return area.apply(this, arguments) || (!stock(this) && text.call(this, x, y));
    };
    status = 'ok';

    var state = /AscFormat\.[\w$]+\(([\w$]+)\)!==this&&\1\.([\w$]+)\.[\w$]+!==this/.exec(source);
    marquee.stateKey = state && state[2];
    marquee.deselect = methodOf(hit.proto, function (body) {
      return body.indexOf('this.selected=!1') >= 0 && body.indexOf('.splice(') >= 0;
    });
    marquee.status = marquee.stateKey && marquee.deselect ? 'waiting' : 'skipped: unknown selection state';
  }

  function methodOf(proto, test) {
    for (var level = proto; level && level !== Object.prototype; level = Object.getPrototypeOf(level)) {
      var names = Object.getOwnPropertyNames(level);
      for (var i = 0; i < names.length; i++) {
        var own = Object.getOwnPropertyDescriptor(level, names[i]);
        if (own && typeof own.value === 'function' && test(sourceOf(own.value))) return names[i];
      }
    }
    return null;
  }

  var MARQUEE_MIN_PX = 4;
  var PX_TO_MM = 25.4 / 96;
  var marquee = {controller: null, stateKey: null, deselect: null, patched: false, seen: [], status: 'pending', zoom: 100, keep: null};

  function patchMarquee(proto) {
    var names = Object.getOwnPropertyNames(proto).filter(function (name) {
      var own = Object.getOwnPropertyDescriptor(proto, name);
      return own && typeof own.value === 'function';
    });
    var up = names.filter(function (name) {
      var body = sourceOf(proto[name]);
      return /Math\.min\([\s\S]*Math\.max\([\s\S]*Math\.min\([\s\S]*Math\.max\(/.test(body) && body.indexOf('(0,0)') >= 0;
    })[0];
    var move = names.filter(function (name) {
      return /=\{x:this\.[\w$]+\.[\w$]+,y:this\./.test(sourceOf(proto[name]));
    })[0];
    if (!up || !move) return false;
    var upBody = sourceOf(proto[up]);
    var rect = /this\.([\w$]+)\.([\w$]+)=\{x:this\.\1\.([\w$]+),y:this\.\1\.([\w$]+),/.exec(sourceOf(proto[move]));
    if (!rect) return false;
    var owner = escape(rect[1]);
    var tree = new RegExp('this\\.' + owner + '\\.([\\w$]+)&&this\\.' + owner + '\\.\\1\\.([\\w$]+)\\)var [\\w$]+=this\\.' + owner + '\\.\\1\\.\\2\\.([\\w$]+)').exec(upBody);
    var points = /\.([\w$]+)\(0,0\);var [\w$]+=[\w$]+\.([\w$]+)\(0,0\)/.exec(upBody);
    if (!tree || !points) return false;
    var extX = new RegExp('\\.' + escape(points[1]) + '\\(([\\w$]+)\\.([\\w$]+),0\\)').exec(upBody);
    var extY = new RegExp('\\.' + escape(points[1]) + '\\(0,([\\w$]+)\\.([\\w$]+)\\)').exec(upBody);
    var pick = new RegExp('this\\.' + owner + '\\.([\\w$]+)\\([\\w$]+,[\\w$]+\\)\\}\\}this\\.' + owner + '\\.' + escape(rect[2]) + '=null').exec(upBody);
    if (!extX || !extY || !pick) return false;
    var keys = {owner: rect[1], startX: rect[3], startY: rect[4], slide: tree[1], sheet: tree[2], shapes: tree[3], pointX: points[1], pointY: points[2], width: extX[2], height: extY[2], pick: pick[1]};
    var bases = new WeakMap();

    function bounds(shape) {
      var t = shape.transform;
      if (!t) return null;
      var w = shape[keys.width];
      var h = shape[keys.height];
      var xs = [t[keys.pointX](0, 0), t[keys.pointX](w, 0), t[keys.pointX](w, h), t[keys.pointX](0, h)];
      var ys = [t[keys.pointY](0, 0), t[keys.pointY](w, 0), t[keys.pointY](w, h), t[keys.pointY](0, h)];
      return {l: Math.min.apply(null, xs), r: Math.max.apply(null, xs), t: Math.min.apply(null, ys), b: Math.max.apply(null, ys)};
    }

    function sweep(state, x, y, page) {
      var owner = state[keys.owner];
      var slide = owner && owner[keys.slide];
      var shapes = slide && slide[keys.sheet] && slide[keys.sheet][keys.shapes];
      if (!shapes) return;
      var base = bases.get(state);
      if (!base) {
        base = (marquee.keep || []).filter(function (shape) {
          return shapes.indexOf(shape) >= 0;
        });
        bases.set(state, base);
      }
      var sx = owner[keys.startX];
      var sy = owner[keys.startY];
      var left = Math.min(sx, x);
      var right = Math.max(sx, x);
      var top = Math.min(sy, y);
      var bottom = Math.max(sy, y);
      var reach = (MARQUEE_MIN_PX * PX_TO_MM * 100) / marquee.zoom;
      var dragged = right - left >= reach || bottom - top >= reach;
      shapes.forEach(function (shape) {
        var box = dragged && bounds(shape);
        var touched = !!box && box.l <= right && box.r >= left && box.t <= bottom && box.b >= top;
        var wanted = touched || base.indexOf(shape) >= 0;
        if (wanted && !shape.selected) owner[keys.pick](shape, page);
        else if (!wanted && shape.selected) shape[marquee.deselect](owner);
      });
    }

    var ownMove = proto[move];
    var ownUp = proto[up];
    proto[move] = function (event, x, y, page) {
      try {
        sweep(this, x, y, page);
      } catch (e) {
        marquee.status = 'failed: ' + String(e);
      }
      return ownMove.apply(this, arguments);
    };
    proto[up] = function (event, x, y, page) {
      try {
        sweep(this, x, y, page);
      } catch (e) {
        marquee.status = 'failed: ' + String(e);
      }
      return ownUp.apply(this, arguments);
    };
    return true;
  }

  function selectedShapes() {
    return api
      .getJsApi()
      .GetSelection()
      .GetShapes()
      .map(function (drawing) {
        var inner = null;
        Object.keys(drawing).some(function (key) {
          var value = drawing[key];
          if (value && typeof value === 'object' && 'selected' in value && value.transform) inner = value;
          return !!inner;
        });
        return inner;
      })
      .filter(Boolean);
  }

  window.addEventListener(
    'pointerdown',
    function (event) {
      marquee.keep = null;
      if (!event.shiftKey || !marquee.patched) return;
      try {
        marquee.keep = selectedShapes();
      } catch (e) {
        marquee.keep = null;
      }
    },
    true,
  );

  window.addEventListener(
    'pointermove',
    function () {
      if (marquee.patched || !marquee.stateKey || !marquee.deselect || !marquee.controller) return;
      var state = marquee.controller[marquee.stateKey];
      var proto = state && Object.getPrototypeOf(state);
      if (!proto || marquee.seen.indexOf(proto) >= 0) return;
      marquee.seen.push(proto);
      if (patchMarquee(proto)) {
        marquee.patched = true;
        marquee.status = 'ok';
      }
    },
    true,
  );

  api.asc_registerCallback('asc_onZoomChange', function (percent) {
    if (percent > 0) marquee.zoom = percent;
  });

  ['StartDemonstration', 'EndDemonstration'].forEach(function (name) {
    var own = api[name];
    api[name] = function () {
      showing = name === 'StartDemonstration';
      return own.apply(this, arguments);
    };
  });
  api.asc_registerCallback('asc_onEndDemonstration', function () {
    showing = false;
  });

  api.asc_registerCallback('asc_onDocumentContentReady', function () {
    try {
      install();
    } catch (e) {
      status = 'skipped: ' + String(e);
    }
  });

  host.commands.slideDragStatus = function () {
    return status;
  };

  host.commands.slideMarqueeStatus = function () {
    return marquee.status;
  };
})();
