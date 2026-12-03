/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: the speaker notes
 * bar, its prompt, its remembered height and its growth on focus.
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

  var PROMPT_KEY = 'Click to add notes';
  var HEIGHT_KEY = 'docs-slide-notes-height';
  var EXPANDED_MM = 28;
  var TEXT_OFFSET_DEVICE_PX = 10;
  var TEXT_INSET_PX = 12;
  var PROMPT_TOP = 11;
  var MIN_VISIBLE_PX = 12;

  var prompt = PROMPT_KEY;
  var ready = false;
  var readOnly = false;
  var focused = false;
  var element = null;
  var pane = null;
  var pressHeight = null;
  var frame = 0;
  var band = '';
  var watched = null;

  var boot = commands.boot;
  commands.boot = function (config) {
    if (config) {
      config.translate = config.translate || {};
      if (config.translate[PROMPT_KEY] && config.translate[PROMPT_KEY].trim()) prompt = String(config.translate[PROMPT_KEY]);
      config.translate[PROMPT_KEY] = ' ';
    }
    return boot.apply(this, arguments);
  };

  ['asc_addRestriction', 'asc_removeRestriction'].forEach(function (name) {
    var own = api[name];
    api[name] = function (type) {
      if (type === Asc.c_oAscRestrictionType.View) readOnly = name === 'asc_addRestriction';
      schedule();
      return own.apply(this, arguments);
    };
  });

  function sourceOf(fn) {
    return Function.prototype.toString.call(fn).replace(/\s*[\r\n]+\s*/g, function (gap, at, all) {
      return /[\w$]/.test(all.charAt(at - 1)) && /[\w$]/.test(all.charAt(at + gap.length)) ? ' ' : '';
    });
  }

  function escape(name) {
    return name.replace(/\$/g, '\\$');
  }

  function notesPane() {
    if (pane) return pane;
    var call = /this\.([\w$]+)\.([\w$]+)\(/.exec(sourceOf(api.asc_ShowNotes));
    var control = call && api[call[1]];
    if (!control || typeof control[call[2]] !== 'function') return null;
    var body = sourceOf(control[call[2]]);
    var split = /this\.([\w$]+)\[1\]\.setPosition\(/.exec(body);
    if (!split) return null;
    var key = escape(split[1]);
    var limits = new RegExp('this\\.' + key + '\\[1\\]\\.([\\w$]+)-this\\.' + key + '\\[2\\]\\.position<this\\.' + key + '\\[1\\]\\.([\\w$]+)\\?').exec(body);
    var resize = /!0\),this\.([\w$]+)\(\)/.exec(body);
    if (!limits || !resize || !Array.isArray(control[split[1]])) return null;
    pane = {control: control, splitters: split[1], min: limits[2], resize: resize[1]};
    return pane;
  }

  function notesHeight() {
    var found = notesPane();
    if (!found) return null;
    var splitters = found.control[found.splitters];
    return splitters[1].position - splitters[2].position;
  }

  function setNotesHeight(mm) {
    var found = notesPane();
    if (!found) return;
    var splitters = found.control[found.splitters];
    splitters[1].setPosition(splitters[2].position + mm, true);
    found.control[found.resize]();
  }

  function minimal() {
    var found = notesPane();
    var height = notesHeight();
    if (!found || height === null) return false;
    return height > 0 && height <= found.control[found.splitters][1][found.min] + 0.5;
  }

  function remembered() {
    try {
      var value = Number(window.localStorage.getItem(HEIGHT_KEY));
      return value > 0 ? value : null;
    } catch (e) {
      return null;
    }
  }

  function remember(mm) {
    try {
      window.localStorage.setItem(HEIGHT_KEY, String(Math.round(mm * 10) / 10));
    } catch (e) {}
  }

  function notesText() {
    try {
      var slide = api.getJsApi().GetPresentation().GetSlideByIndex(api.getCurrentPage());
      var page = slide && slide.GetNotesPage();
      return page ? String(page.GetBodyShapeText() || '') : '';
    } catch (e) {
      return '';
    }
  }

  function promptColour() {
    var dark = !!(window.DocsLook && window.DocsLook.status().dark);
    return dark ? 'rgba(255,255,255,0.6)' : 'rgba(0,38,29,0.6)';
  }

  function reportBand(panel) {
    if (watched !== panel && typeof ResizeObserver === 'function') {
      watched = panel;
      new ResizeObserver(schedule).observe(panel);
    }
    var box = panel.getBoundingClientRect();
    var shown = box.height > MIN_VISIBLE_PX && box.width > 0;
    var value = {left: shown ? Math.round(box.left) : 0, height: shown ? Math.round(window.innerHeight - box.top) : 0};
    var key = value.left + ':' + value.height;
    if (key === band) return;
    band = key;
    host.post({type: 'events', events: [{name: 'slide:notes-band', args: [value]}]});
  }

  function update() {
    frame = 0;
    var panel = document.getElementById('id_panel_notes');
    if (!panel) return;
    reportBand(panel);
    if (!element) {
      element = document.createElement('div');
      element.setAttribute('data-notes-prompt', '');
      element.style.cssText =
        'position:absolute;top:' + PROMPT_TOP + 'px;font:400 14px/20px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none;z-index:8;display:none;';
    }
    if (element.parentNode !== panel) panel.appendChild(element);
    var left = TEXT_OFFSET_DEVICE_PX / (window.devicePixelRatio || 1) + TEXT_INSET_PX;
    element.style.left = left + 'px';
    element.style.right = left + 'px';
    element.textContent = prompt;
    element.style.color = promptColour();
    var visible = panel.getBoundingClientRect().height > MIN_VISIBLE_PX;
    element.style.display = ready && !readOnly && !focused && visible && !notesText().trim() ? 'block' : 'none';
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(update);
  }

  function inNotes(target) {
    var panel = document.getElementById('id_panel_notes');
    return !!(panel && target && panel.contains(target));
  }

  window.addEventListener(
    'pointerdown',
    function (event) {
      pressHeight = notesHeight();
      focused = inNotes(event.target);
      if (focused && !readOnly && minimal()) {
        var target = Math.max(remembered() || 0, EXPANDED_MM);
        setTimeout(function () {
          setNotesHeight(target);
          schedule();
        }, 0);
      }
      schedule();
    },
    true,
  );

  window.addEventListener(
    'pointerup',
    function () {
      var before = pressHeight;
      pressHeight = null;
      setTimeout(function () {
        var height = notesHeight();
        if (height !== null && before !== null && Math.abs(height - before) > 0.5 && height > 0) remember(height);
        schedule();
      }, 0);
    },
    true,
  );

  window.addEventListener('keyup', schedule, true);
  window.addEventListener('resize', schedule);

  ['asc_onCurrentPage', 'asc_onNotesShow', 'asc_onFocusObject', 'asc_onDocumentModifiedChanged'].forEach(function (name) {
    api.asc_registerCallback(name, schedule);
  });

  function start() {
    if (ready) return;
    ready = true;
    var height = remembered();
    var current = notesHeight();
    if (height && current !== null && current > 0) setNotesHeight(height);
    schedule();
  }

  function opened() {
    try {
      return api.getCountPages() > 0;
    } catch (e) {
      return false;
    }
  }

  api.asc_registerCallback('asc_onDocumentContentReady', start);
  if (opened()) start();

  commands.slideNotesState = function () {
    return {height: notesHeight(), remembered: remembered(), prompt: element ? element.style.display !== 'none' : false, text: notesText()};
  };
})();
