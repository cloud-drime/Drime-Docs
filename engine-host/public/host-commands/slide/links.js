/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: links on slide
 * objects reported to the editor (the selected or hovered linked object and
 * where it is on screen), the pointer while Ctrl is held over one, and link
 * clicks forwarded so they open.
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
  var EMU_PER_MM = 36000;
  var POINTER_CLASS = 'docs-link-pointer';

  var selected = null;
  var hovered = null;
  var candidate = '';
  var pointer = null;
  var modifier = false;
  var pressing = false;
  var showing = false;
  var sentLink = 'null';
  var sentHover = 'null';
  var frame = 0;
  var links = Object.create(null);

  function builder() {
    try {
      return api.getJsApi ? api.getJsApi() : null;
    } catch (e) {
      return null;
    }
  }

  function currentSlide() {
    var deck = builder() && builder().GetPresentation();
    return deck ? deck.GetCurrentSlide() : null;
  }

  function drawings() {
    var slide = currentSlide();
    try {
      return slide ? slide.GetAllDrawings() || [] : [];
    } catch (e) {
      return [];
    }
  }

  function linkOf(drawing) {
    var id = drawing.GetInternalId();
    if (id in links) return links[id];
    var link = '';
    try {
      var match = /"hlinkClick":\{[^{}]*?"id":"((?:[^"\\]|\\.)*)"/.exec(drawing.ToJSON());
      link = match ? JSON.parse('"' + match[1] + '"') : '';
    } catch (e) {}
    links[id] = link;
    return link;
  }

  function forget() {
    links = Object.create(null);
  }

  function editingText() {
    var caret = document.getElementById('id_target_cursor');
    return !!caret && caret.style.display !== 'none' && caret.style.visibility !== 'hidden' && caret.offsetWidth > 0;
  }

  function slideBox() {
    var rect = commands.motionSlideRect && commands.motionSlideRect();
    if (!rect || !(rect.width > 0)) return null;
    return {left: rect.left, top: rect.top, scale: rect.width / (api.get_PresentationWidth() / EMU_PER_MM)};
  }

  function boxOf(drawing, slide) {
    var x = slide.left + (drawing.GetPosX() / EMU_PER_MM) * slide.scale;
    var y = slide.top + (drawing.GetPosY() / EMU_PER_MM) * slide.scale;
    var w = (drawing.GetWidth() / EMU_PER_MM) * slide.scale;
    var h = (drawing.GetHeight() / EMU_PER_MM) * slide.scale;
    var rot = ((drawing.GetRotation && drawing.GetRotation()) || 0) * (Math.PI / 180);
    var cx = x + w / 2;
    var cy = y + h / 2;
    var halfW = (Math.abs(Math.cos(rot)) * w + Math.abs(Math.sin(rot)) * h) / 2;
    var halfH = (Math.abs(Math.sin(rot)) * w + Math.abs(Math.cos(rot)) * h) / 2;
    return {left: cx - halfW, top: cy - halfH, right: cx + halfW, bottom: cy + halfH, x: x, y: y, w: w, h: h, rot: rot};
  }

  function inside(box, px, py) {
    var cx = box.x + box.w / 2;
    var cy = box.y + box.h / 2;
    var dx = px - cx;
    var dy = py - cy;
    var rx = dx * Math.cos(-box.rot) - dy * Math.sin(-box.rot);
    var ry = dx * Math.sin(-box.rot) + dy * Math.cos(-box.rot);
    return Math.abs(rx) <= box.w / 2 && Math.abs(ry) <= box.h / 2;
  }

  function round(box) {
    return {left: Math.round(box.left), top: Math.round(box.top), right: Math.round(box.right), bottom: Math.round(box.bottom)};
  }

  function viewClip() {
    var view = document.getElementById('id_main_view') || document.getElementById('id_viewer');
    if (!view) return null;
    var rect = view.getBoundingClientRect();
    return {left: Math.round(rect.left), top: Math.round(rect.top), right: Math.round(rect.right), bottom: Math.round(rect.bottom)};
  }

  function caretBox() {
    var caret = document.getElementById('id_target_cursor');
    if (!caret) return null;
    var rect = caret.getBoundingClientRect();
    return {left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom};
  }

  function findDrawing(id) {
    var list = drawings();
    for (var i = 0; i < list.length; i++) if (list[i].GetInternalId() === id) return list[i];
    return null;
  }

  function linkPayload() {
    if (!selected || showing || pressing) return null;
    var rect = null;
    if (selected.kind === 'object') {
      var slide = slideBox();
      var drawing = slide && findDrawing(selected.id);
      if (!drawing) return null;
      rect = boxOf(drawing, slide);
    } else {
      rect = caretBox();
    }
    if (!rect) return null;
    return {kind: selected.kind, url: selected.url, tooltip: selected.tooltip, rect: round(rect), clip: viewClip()};
  }

  function hoverPayload() {
    if (!hovered || showing || pressing) return null;
    if (hovered.kind === 'text') return {kind: 'text', url: hovered.url, rect: round(hovered.rect), clip: viewClip(), modifier: modifier};
    var slide = slideBox();
    var drawing = slide && findDrawing(hovered.id);
    if (!drawing) return null;
    return {kind: 'object', url: hovered.url, rect: round(boxOf(drawing, slide)), clip: viewClip(), modifier: modifier};
  }

  function pointerCursor() {
    document.documentElement.classList.toggle(POINTER_CLASS, !!hovered && modifier && !showing && !pressing);
  }

  function publish() {
    frame = 0;
    resolveHover();
    var link = JSON.stringify(linkPayload());
    if (link !== sentLink) {
      sentLink = link;
      host.emit('slide:link', JSON.parse(link));
    }
    var hover = JSON.stringify(hoverPayload());
    if (hover !== sentHover) {
      sentHover = hover;
      host.emit('slide:link-hover', JSON.parse(hover));
    }
    pointerCursor();
    if (selected || hovered) schedule();
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(publish);
  }

  function selectedDrawing() {
    try {
      var selection = builder() && builder().GetSelection();
      var shapes = selection ? selection.GetShapes() || [] : [];
      return shapes.length === 1 ? shapes[0] : null;
    } catch (e) {
      return null;
    }
  }

  function readSelection(objects) {
    var value = null;
    (objects || []).forEach(function (object) {
      try {
        if (object.get_ObjectType() !== Asc.c_oAscTypeSelectElement.Hyperlink) return;
        var link = object.get_ObjectValue();
        value = {url: String(link.get_Value() || (link.get_Anchor && link.get_Anchor() ? '#' + link.get_Anchor() : '')), tooltip: String(link.get_ToolTip() || '')};
      } catch (e) {}
    });
    if (!value || !value.url) return null;
    var drawing = selectedDrawing();
    if (!editingText()) {
      return drawing && linkOf(drawing) ? {kind: 'object', id: drawing.GetInternalId(), url: value.url, tooltip: value.tooltip} : null;
    }
    return api.can_AddHyperlink() === false && !(drawing && linkOf(drawing)) ? {kind: 'text', id: '', url: value.url, tooltip: value.tooltip} : null;
  }

  function topDrawingAt(px, py) {
    var slide = slideBox();
    if (!slide) return null;
    var list = drawings();
    for (var i = list.length - 1; i >= 0; i--) {
      var box = boxOf(list[i], slide);
      if (inside(box, px, py)) return list[i];
    }
    return null;
  }

  function stillOver() {
    if (!hovered || !pointer) return false;
    if (hovered.kind === 'text') return Math.abs(pointer.x - hovered.at.x) < 24 && Math.abs(pointer.y - hovered.at.y) < 12;
    var slide = slideBox();
    var drawing = slide && findDrawing(hovered.id);
    return !!drawing && inside(boxOf(drawing, slide), pointer.x, pointer.y);
  }

  api.asc_registerCallback('asc_onFocusObject', function (objects) {
    selected = readSelection(objects);
    schedule();
  });

  function resolveHover() {
    var url = candidate;
    candidate = '';
    if (!url || showing || pressing || !pointer) return;
    var drawing = topDrawingAt(pointer.x, pointer.y);
    if (drawing && linkOf(drawing)) {
      hovered = {kind: 'object', id: drawing.GetInternalId(), url: url};
    } else {
      hovered = {kind: 'text', url: url, at: {x: pointer.x, y: pointer.y}, rect: {left: pointer.x - 1, top: pointer.y - 1, right: pointer.x + 1, bottom: pointer.y + 1}};
    }
  }

  api.asc_registerCallback('asc_onMouseMove', function (data) {
    if (showing) return;
    try {
      if (data.get_Type() !== Asc.c_oAscMouseMoveDataTypes.Hyperlink) return;
      candidate = String(data.get_Hyperlink().get_Value() || '');
      if (candidate) schedule();
    } catch (e) {}
  });

  document.addEventListener(
    'mousemove',
    function (event) {
      pointer = {x: event.clientX, y: event.clientY};
      modifier = event.ctrlKey || event.metaKey;
      if (hovered && !stillOver()) hovered = null;
      if (hovered || selected) schedule();
      else pointerCursor();
    },
    {capture: true, passive: true},
  );

  document.addEventListener('mouseout', function (event) {
    if (event.relatedTarget) return;
    pointer = null;
    if (!hovered) return;
    hovered = null;
    schedule();
  }, true);

  ['keydown', 'keyup'].forEach(function (type) {
    window.addEventListener(type, function (event) {
      if (event.key !== 'Control' && event.key !== 'Meta') return;
      modifier = type === 'keydown';
      if (hovered) schedule();
    }, true);
  });

  document.addEventListener('pointerdown', function (event) {
    var view = document.getElementById('id_main_view');
    if (!view || !view.contains(event.target)) return;
    pressing = true;
    hovered = null;
    schedule();
  }, true);

  ['pointerup', 'pointercancel'].forEach(function (type) {
    document.addEventListener(type, function () {
      if (!pressing) return;
      pressing = false;
      schedule();
    }, true);
  });

  ['asc_onCanUndo', 'asc_onCanRedo', 'asc_onCountPages', 'asc_onDocumentContentReady'].forEach(function (name) {
    api.asc_registerCallback(name, function () {
      forget();
      schedule();
    });
  });

  ['asc_onZoomChange', 'asc_onCurrentPage'].forEach(function (name) {
    api.asc_registerCallback(name, schedule);
  });

  window.addEventListener('resize', schedule);

  api.asc_registerCallback('asc_onDemonstrationSlideChanged', function () {
    showing = true;
    hovered = null;
    schedule();
  });

  api.asc_registerCallback('asc_onEndDemonstration', function () {
    showing = false;
    schedule();
  });

  api.asc_registerCallback('asc_onHyperlinkClick', function (url) {
    if (!url) return;
    var safe = /^(https?:|mailto:)/i.test(String(url));
    host.emit('docs:hyperlink-click', {url: String(url), safe: safe, context: showing ? 'show' : 'edit'});
  });

  var style = document.createElement('style');
  style.textContent = 'html.' + POINTER_CLASS + ', html.' + POINTER_CLASS + ' *{cursor:pointer !important;}';
  document.head.appendChild(style);

  commands.slideLinkFollow = function (url) {
    if (!/^ppaction:\/\//i.test(String(url))) return false;
    api.sync_HyperlinkClickCallback(String(url));
    return true;
  };

  commands.slideLinkState = function () {
    return {link: linkPayload(), hover: hoverPayload(), pointer: document.documentElement.classList.contains(POINTER_CLASS)};
  };
})();
