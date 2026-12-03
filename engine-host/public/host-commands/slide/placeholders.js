/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: the insert buttons of
 * an empty placeholder, drawn as the editor's tiles over the engine's own
 * layout.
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
  var emit = host.emit;

  var api = host.api;
  var commands = host.commands;

  var KIND = {table: 'table', chart: 'chart', image: 'image', image_url: 'image'};
  var ORDER = ['table', 'chart', 'image', 'video'];
  var ENGINE_BUTTON = 42;
  var ENGINE_ICON = 28;
  var TILE = 76;
  var GAP = 8;
  var ACTIVE_FILL = '#7d858c';
  var ENGINE_FILLS = {'#f1f1f1': true, '#7d858c': true};
  var lastFill = null;

  var skin = null;
  var target = null;
  var canvas = null;
  var layer = null;
  var groups = [];
  var captured = null;
  var cleared = false;
  var scheduled = false;
  var lastTile = null;
  var openKind = null;
  var pressedKind = null;

  function iconName(source) {
    var match = /\/placeholders\/(image_url|image|table|chart|smartart|video|audio)[^/]*$/.exec((source && source.src) || '');
    return match ? match[1] : null;
  }

  function capture(name, x, y, size) {
    var button = (size * ENGINE_BUTTON) / ENGINE_ICON;
    var inset = (button - size) / 2;
    (captured = captured || []).push({name: name, x: x - inset, y: y - inset, size: button, active: lastFill === ACTIVE_FILL});
    lastFill = null;
    schedule();
  }

  function schedule() {
    if (scheduled) return;
    scheduled = true;
    Promise.resolve().then(sync);
  }

  function groupsOf(buttons) {
    var out = [];
    var current = null;
    buttons.forEach(function (button) {
      if (!current || current.names[button.name]) {
        current = {names: {}, buttons: []};
        out.push(current);
      }
      current.names[button.name] = true;
      current.buttons.push(button);
    });
    var seen = {};
    return out.filter(function (group) {
      var first = group.buttons[0];
      var key = Math.round(first.x) + ':' + Math.round(first.y) + ':' + group.buttons.length;
      if (seen[key]) return false;
      seen[key] = true;
      return true;
    });
  }

  function sync() {
    scheduled = false;
    if (captured) groups = groupsOf(captured);
    else if (cleared) groups = [];
    captured = null;
    cleared = false;
    render();
  }

  function ensureLayer() {
    if (layer) return layer;
    var style = document.createElement('style');
    style.textContent = [
      '#docs-placeholder-tiles{position:fixed;overflow:hidden;pointer-events:none;z-index:6}',
      '#docs-placeholder-tiles .tile{position:absolute;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;margin:0;padding:0;border:0;border-radius:14px;cursor:pointer;pointer-events:auto;outline:none;user-select:none;',
      'font-family:var(--tile-font);font-weight:500;color:rgb(var(--tile-fg) / var(--tile-muted));background-color:rgb(var(--tile-paper));',
      'box-shadow:inset 0 0 0 1px rgb(var(--tile-fg) / var(--tile-divider)),0 1px 2px rgb(0 0 0 / 0.04);',
      'transition:background-image var(--tile-quick) var(--tile-ease),color var(--tile-quick) var(--tile-ease)}',
      '#docs-placeholder-tiles .tile:hover,#docs-placeholder-tiles .tile:focus-visible{background-image:linear-gradient(rgb(var(--tile-fg) / var(--tile-hover)),rgb(var(--tile-fg) / var(--tile-hover)));color:rgb(var(--tile-fg) / var(--tile-main))}',
      '#docs-placeholder-tiles .tile:active,#docs-placeholder-tiles .tile[data-open]{background-image:linear-gradient(rgb(var(--tile-fg) / var(--tile-selected)),rgb(var(--tile-fg) / var(--tile-selected)));color:rgb(var(--tile-fg) / var(--tile-main))}',
      '#docs-placeholder-tiles .tile svg{flex-shrink:0}',
      '#docs-placeholder-tiles .tile span{max-width:100%;padding:0 4px;box-sizing:border-box;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;line-height:1.2}',
      '@media (prefers-reduced-motion:reduce){#docs-placeholder-tiles .tile{transition:none}}',
    ].join('');
    document.head.appendChild(style);
    layer = document.createElement('div');
    layer.id = 'docs-placeholder-tiles';
    document.body.appendChild(layer);
    return layer;
  }

  function applyTokens() {
    var tokens = skin.tokens || {};
    Object.keys(tokens).forEach(function (key) {
      layer.style.setProperty('--tile-' + key, tokens[key]);
    });
  }

  function engineButton(group, kind) {
    if (kind === 'video') return skin && skin.icons && skin.icons.video ? engineButton(group, 'image') : null;
    for (var i = 0; i < group.buttons.length; i++) if (KIND[group.buttons[i].name] === kind) return group.buttons[i];
    return null;
  }

  function press(group, kind, tile) {
    var button = engineButton(group, kind);
    if (!button || !canvas) return;
    var box = canvas.getBoundingClientRect();
    var ratio = canvas.width / (box.width || 1);
    var x = box.left + (button.x + button.size / 2) / ratio;
    var y = box.top + (button.y + button.size / 2) / ratio;
    pressedKind = kind;
    var rect = tile.getBoundingClientRect();
    lastTile = {x: Math.round(rect.left), y: Math.round(rect.top), width: Math.round(rect.width), height: Math.round(rect.height)};
    var base = {bubbles: true, cancelable: true, clientX: x, clientY: y, screenX: x, screenY: y, button: 0, view: window};
    var pointer = {pointerId: 1, pointerType: 'mouse', isPrimary: true};
    canvas.dispatchEvent(new PointerEvent('pointerdown', Object.assign({}, base, pointer, {buttons: 1})));
    canvas.dispatchEvent(new MouseEvent('mousedown', Object.assign({}, base, {buttons: 1})));
    canvas.dispatchEvent(new PointerEvent('pointerup', Object.assign({}, base, pointer, {buttons: 0})));
    canvas.dispatchEvent(new MouseEvent('mouseup', Object.assign({}, base, {buttons: 0})));
  }

  function iconOf(markup) {
    var template = document.createElement('template');
    template.innerHTML = typeof markup === 'string' ? markup : '';
    var svg = template.content.querySelector('svg');
    if (!svg) return null;
    Array.prototype.forEach.call(svg.querySelectorAll('script,foreignObject,style,a,set,animate,animateMotion,animateTransform'), function (node) {
      node.remove();
    });
    [svg].concat(Array.prototype.slice.call(svg.querySelectorAll('*'))).forEach(function (node) {
      Array.prototype.slice.call(node.attributes).forEach(function (attribute) {
        if (/^on|href$/i.test(attribute.name)) node.removeAttribute(attribute.name);
      });
    });
    return document.importNode(svg, true);
  }

  function makeTile(kind) {
    var tile = document.createElement('button');
    tile.type = 'button';
    tile.className = 'tile';
    tile.setAttribute('data-placeholder-tile', kind);
    tile.setAttribute('aria-label', skin.labels[kind] || kind);
    var icon = iconOf(skin.icons[kind]);
    if (icon) tile.appendChild(icon);
    tile.appendChild(document.createElement('span'));
    tile.lastChild.textContent = skin.labels[kind] || '';
    tile.addEventListener('pointerdown', function (event) {
      event.preventDefault();
      event.stopPropagation();
    });
    tile.addEventListener('mousedown', function (event) {
      event.preventDefault();
      event.stopPropagation();
    });
    tile.addEventListener('click', function (event) {
      event.preventDefault();
      event.stopPropagation();
      press(groups[Number(tile.getAttribute('data-group'))], kind, tile);
    });
    tile.addEventListener('contextmenu', function (event) {
      event.preventDefault();
    });
    tile.addEventListener(
      'wheel',
      function (event) {
        event.preventDefault();
        canvas.dispatchEvent(
          new WheelEvent('wheel', {
            bubbles: true,
            cancelable: true,
            clientX: event.clientX,
            clientY: event.clientY,
            deltaX: event.deltaX,
            deltaY: event.deltaY,
            deltaMode: event.deltaMode,
            ctrlKey: event.ctrlKey,
            metaKey: event.metaKey,
            shiftKey: event.shiftKey,
          }),
        );
      },
      {passive: false},
    );
    return tile;
  }

  function render() {
    if (!skin || !canvas) return;
    ensureLayer();
    var box = canvas.getBoundingClientRect();
    var ratio = canvas.width / (box.width || 1);
    layer.style.left = box.left + 'px';
    layer.style.top = box.top + 'px';
    layer.style.width = box.width + 'px';
    layer.style.height = box.height + 'px';
    var wanted = [];
    groups.forEach(function (group, index) {
      var kinds = ORDER.filter(function (kind) {
        return !!engineButton(group, kind);
      });
      if (!kinds.length) return;
      var left = Infinity;
      var top = Infinity;
      var right = -Infinity;
      var bottom = -Infinity;
      group.buttons.forEach(function (button) {
        left = Math.min(left, button.x);
        top = Math.min(top, button.y);
        right = Math.max(right, button.x + button.size);
        bottom = Math.max(bottom, button.y + button.size);
      });
      left /= ratio;
      top /= ratio;
      right /= ratio;
      bottom /= ratio;
      var scale = group.buttons[0].size / ratio / ENGINE_BUTTON;
      var gap = GAP * scale;
      var count = kinds.length;
      var width = Math.max(count * TILE * scale + (count - 1) * gap, right - left);
      var tileWidth = (width - (count - 1) * gap) / count;
      var tileHeight = Math.max(bottom - top, TILE * scale);
      var x = (left + right) / 2 - width / 2;
      var y = (top + bottom) / 2 - tileHeight / 2;
      kinds.forEach(function (kind, position) {
        var button = engineButton(group, kind);
        wanted.push({
          key: index + ':' + kind,
          group: index,
          kind: kind,
          open: !!(button && button.active) || openKind === kind,
          x: x + position * (tileWidth + gap),
          y: y,
          width: tileWidth,
          height: tileHeight,
          scale: scale,
        });
      });
    });
    var existing = {};
    Array.prototype.forEach.call(layer.children, function (tile) {
      existing[tile.getAttribute('data-key')] = tile;
    });
    wanted.forEach(function (spec) {
      var tile = existing[spec.key] || makeTile(spec.kind);
      delete existing[spec.key];
      tile.setAttribute('data-key', spec.key);
      tile.setAttribute('data-group', String(spec.group));
      if (spec.open) tile.setAttribute('data-open', '');
      else tile.removeAttribute('data-open');
      tile.style.left = spec.x + 'px';
      tile.style.top = spec.y + 'px';
      tile.style.width = spec.width + 'px';
      tile.style.height = spec.height + 'px';
      tile.style.borderRadius = Math.max(8, Math.round(14 * spec.scale)) + 'px';
      tile.style.fontSize = Math.max(10, Math.min(13, Math.round(12 * spec.scale))) + 'px';
      var icon = tile.firstChild;
      if (icon && icon.setAttribute) {
        var size = Math.max(16, Math.round(24 * spec.scale));
        icon.setAttribute('width', size);
        icon.setAttribute('height', size);
      }
      tile.lastChild.style.display = spec.width >= 56 && spec.height >= 56 ? '' : 'none';
      if (!tile.parentNode) layer.appendChild(tile);
    });
    Object.keys(existing).forEach(function (key) {
      existing[key].remove();
    });
  }

  function hook() {
    canvas = document.getElementById('id_viewer_overlay');
    if (!canvas) return false;
    var ctx = canvas.getContext('2d');
    var drawImage = ctx.drawImage;
    var fill = ctx.fill;
    var clearRect = ctx.clearRect;
    ctx.drawImage = function (source, x, y, w) {
      var name = skin ? iconName(source) : null;
      if (name) {
        capture(name, x, y, w);
        return undefined;
      }
      return drawImage.apply(this, arguments);
    };
    ctx.fill = function () {
      var colour = String(this.fillStyle).toLowerCase();
      if (skin && ENGINE_FILLS[colour]) {
        lastFill = colour;
        return undefined;
      }
      return fill.apply(this, arguments);
    };
    ctx.clearRect = function () {
      captured = null;
      cleared = true;
      schedule();
      return clearRect.apply(this, arguments);
    };
    window.addEventListener('resize', schedule);
    return true;
  }

  function open(kind, x, y) {
    var anchor = lastTile || {x: x, y: y - ENGINE_BUTTON, width: ENGINE_BUTTON, height: ENGINE_BUTTON};
    lastTile = null;
    openKind = kind;
    render();
    emit('slide:placeholder-action', {kind: kind, x: anchor.x, y: anchor.y, width: anchor.width, height: anchor.height, at: Date.now()});
  }

  function register() {
    var types = AscCommon.PlaceholderButtonType;
    [
      ['Table', 'table'],
      ['Chart', 'chart'],
      ['Image', 'image'],
      ['ImageUrl', 'image'],
      ['Video', 'video'],
    ].forEach(function (entry) {
      api.asc_registerPlaceholderCallback(types[entry[0]], function (placeholder, x, y) {
        target = placeholder;
        var kind = pressedKind === 'video' ? 'video' : entry[1];
        pressedKind = null;
        open(kind, x, y);
      });
    });
    ['SmartArt', 'Audio'].forEach(function (name) {
      api.asc_registerPlaceholderCallback(types[name], function () {
        api.asc_uncheckPlaceholders();
      });
    });
  }

  api.asc_registerCallback('asc_onDocumentContentReady', function () {
    register();
    hook();
    schedule();
  });

  host.placeholderTarget = function () {
    return target;
  };

  commands.placeholderSkin = function (value) {
    skin = value;
    host.skinTokens = value && value.tokens;
    if (layer) {
      layer.innerHTML = '';
      applyTokens();
    } else if (skin) {
      ensureLayer();
      applyTokens();
    }
    if (api.asc_uncheckPlaceholders) api.asc_uncheckPlaceholders();
    schedule();
    return true;
  };

  commands.placeholderTiles = function () {
    return Array.prototype.map.call(layer ? layer.children : [], function (tile) {
      var rect = tile.getBoundingClientRect();
      return {kind: tile.getAttribute('data-placeholder-tile'), x: rect.left, y: rect.top, width: rect.width, height: rect.height};
    });
  };

  commands.placeholderTable = function (columns, rows) {
    api.put_Table(Math.max(1, Number(columns) || 1), Math.max(1, Number(rows) || 1), target);
    target = null;
    return true;
  };

  commands.placeholderChart = function (type) {
    api.asc_addChartDrawingObject(Number(type) || 0, target);
    target = null;
    return true;
  };

  commands.placeholderImageUrls = function (urls, token) {
    api.AddImageUrl(urls, undefined, token || undefined, target);
    target = null;
    return true;
  };

  commands.placeholderDone = function () {
    openKind = null;
    if (api.asc_uncheckPlaceholders) api.asc_uncheckPlaceholders();
    render();
    return true;
  };
})();
