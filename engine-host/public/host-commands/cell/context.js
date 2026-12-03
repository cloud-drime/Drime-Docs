/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: right-click menu
 * state and the column header chevron of the spreadsheet editor.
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

  var ready = false;
  var editing = false;
  var viewMode = false;
  var leftDown = false;

  function kindOf(type) {
    var T = Asc.c_oAscSelectionType;
    switch (type) {
      case T.RangeRow:
        return 'row';
      case T.RangeCol:
        return 'column';
      case T.RangeMax:
        return 'all';
      case T.RangeImage:
      case T.RangeChart:
      case T.RangeShape:
      case T.RangeSlicer:
        return 'object';
      case T.RangeShapeText:
      case T.RangeChartText:
        return 'text';
      default:
        return 'cells';
    }
  }

  function frozen() {
    try {
      return !!api.asc_getSheetViewSettings().asc_getIsFreezePane();
    } catch (e) {
      return false;
    }
  }

  function snapshot(x, y) {
    var info = api.asc_getCellInfo();
    if (!info) return null;
    var filter = info.asc_getAutoFilterInfo();
    var hyperlink = info.asc_getHyperlink();
    var comments = info.asc_getComments();
    var kind = kindOf(info.asc_getSelectionType());
    return {
      x: Math.round(x),
      y: Math.round(y),
      kind: editing && kind !== 'object' && kind !== 'text' ? 'edit' : kind,
      slicer: info.asc_getSelectionType() === Asc.c_oAscSelectionType.RangeSlicer,
      view: viewMode,
      locked: !!info.asc_getLocked() || info.asc_getUserProtected() === true,
      tableLocked: info.asc_getLockedTable() === true,
      inTable: info.asc_getFormatTableInfo() !== null,
      inPivot: !!info.asc_getPivotTableInfo(),
      multi: !!info.asc_getMultiselect(),
      hyperlink: !!hyperlink,
      hyperlinkUrl: (hyperlink && hyperlink.asc_getHyperlinkUrl && hyperlink.asc_getHyperlinkUrl()) || null,
      comment: Array.isArray(comments) && comments.length > 0,
      filter: filter ? {exists: filter.asc_getIsAutoFilter() !== null, on: !!filter.asc_getIsAutoFilter(), applied: !!filter.asc_getIsApplyAutoFilter()} : null,
      frozen: frozen(),
      hide: commands.cellsHideShowInfo ? commands.cellsHideShowInfo() : null,
      sheetLocked: !!api.asc_isWorksheetLockedOrDeleted(api.asc_getActiveWorksheetIndex()),
    };
  }

  function canvasRect() {
    var canvas = document.getElementById('ws-canvas');
    return canvas ? canvas.getBoundingClientRect() : {left: 0, top: 0};
  }

  function activeCellPoint() {
    var coord = api.asc_getActiveCellCoord();
    var rect = canvasRect();
    if (!coord) return {x: rect.left + 40, y: rect.top + 40};
    return {x: rect.left + coord.asc_getX() + coord.asc_getWidth(), y: rect.top + Math.max(0, coord.asc_getY()) + coord.asc_getHeight()};
  }

  function open(x, y) {
    try {
      emit('cell:context-menu', snapshot(x, y));
    } catch (error) {
      console.error('Context menu', error);
    }
  }

  window.addEventListener('pointerdown', function (event) {
    if (event.button === 0) leftDown = true;
  }, true);
  window.addEventListener('pointerup', function (event) {
    if (event.button === 0) leftDown = false;
  }, true);

  api.asc_registerCallback('asc_onEditCell', function (state) {
    editing = state !== Asc.c_oAscCellEditorState.editEnd;
  });

  api.asc_registerCallback('asc_onContextMenu', function (event, type) {
    if (!event) {
      emit('cell:context-menu', null);
      return;
    }
    if (type === Asc.c_oAscContextMenuTypes.changeSeries) return;
    var pointer = typeof event.clientX === 'number' && event.button === 2;
    setTimeout(function () {
      if (leftDown) return;
      var point = pointer ? {x: event.clientX, y: event.clientY} : activeCellPoint();
      open(point.x, point.y);
    }, 10);
  });

  commands.contextMode = function (mode) {
    viewMode = mode === 'view';
    place();
    return true;
  };

  commands.contextOpenAtCell = function () {
    var point = activeCellPoint();
    open(point.x, point.y);
    return true;
  };

  var chevron = document.createElement('button');
  chevron.type = 'button';
  chevron.id = 'cell-header-chevron';
  chevron.tabIndex = -1;
  chevron.setAttribute('aria-hidden', 'true');
  function paintChevron() {
    var glyph = window.DocsGlyphs && window.DocsGlyphs.element('chevron', 12);
    chevron.textContent = glyph ? '' : '▾';
    if (glyph) chevron.appendChild(glyph);
  }
  paintChevron();
  if (window.DocsGlyphs) window.DocsGlyphs.onChange(paintChevron);

  var style = document.createElement('style');
  style.textContent = [
    '#cell-header-chevron{position:fixed;z-index:20;display:none;align-items:center;justify-content:center;width:16px;height:16px;padding:0;border:0;border-radius:5px;background:transparent;color:var(--chevron-ink,currentColor);cursor:pointer;transition:background-color 120ms ease-out;}',
    '#cell-header-chevron:hover,#cell-header-chevron[data-open]{background:var(--chevron-hover,rgba(0,0,0,.08));}',
    '@media (prefers-reduced-motion: reduce){#cell-header-chevron{transition:none;}}',
  ].join('\n');
  document.head.appendChild(style);
  document.body.appendChild(chevron);

  var wholeColumn = false;

  function headerHeight() {
    try {
      var settings = api.asc_getSheetViewSettings();
      if (!settings.asc_getShowRowColHeaders()) return 0;
    } catch (e) {
      return 0;
    }
    return window.DocsLook && window.DocsLook.headerHeight ? window.DocsLook.headerHeight() : 0;
  }

  function place() {
    if (!ready || viewMode || editing) {
      chevron.style.display = 'none';
      return;
    }
    var coord = api.asc_getActiveCellCoord();
    var height = headerHeight();
    var rect = canvasRect();
    var canvas = document.getElementById('ws-canvas');
    if (!coord || !height || !canvas) {
      chevron.style.display = 'none';
      return;
    }
    var left = coord.asc_getX();
    var right = left + coord.asc_getWidth();
    var rowHeader = window.DocsLook && window.DocsLook.rowHeaderWidth ? window.DocsLook.rowHeaderWidth() : 0;
    if (right - 20 < rowHeader || right > rect.width || coord.asc_getWidth() < 26) {
      chevron.style.display = 'none';
      return;
    }
    var info = api.asc_getCellInfo();
    wholeColumn = !!info && info.asc_getSelectionType() === Asc.c_oAscSelectionType.RangeCol;
    var look = window.DocsLook && window.DocsLook.chevronColours ? window.DocsLook.chevronColours(wholeColumn) : null;
    if (look) {
      chevron.style.setProperty('--chevron-ink', look.ink);
      chevron.style.setProperty('--chevron-hover', look.hover);
    }
    chevron.style.display = 'flex';
    chevron.style.left = Math.round(rect.left + right - 19) + 'px';
    chevron.style.top = Math.round(rect.top + (height - 16) / 2) + 'px';
  }

  var placing = false;
  function schedulePlace() {
    if (placing) return;
    placing = true;
    requestAnimationFrame(function () {
      placing = false;
      place();
    });
  }

  ['asc_onSelectionChanged', 'asc_onZoomChanged', 'asc_onActiveSheetChanged', 'asc_onUpdateSheetViewSettings', 'asc_onSheetsChanged'].forEach(function (name) {
    api.asc_registerCallback(name, schedulePlace);
  });
  api.asc_registerCallback('asc_onEditCell', schedulePlace);
  window.addEventListener('resize', schedulePlace);
  if (window.DocsLook && window.DocsLook.onOverlay) window.DocsLook.onOverlay(schedulePlace);

  chevron.addEventListener('pointerdown', function (event) {
    event.preventDefault();
    event.stopPropagation();
  });
  function pressHeader(x, y) {
    var target = document.elementFromPoint(x, y);
    if (!target) return;
    var init = {clientX: x, clientY: y, screenX: x, screenY: y, button: 0, buttons: 1, pointerId: 1, pointerType: 'mouse', isPrimary: true, bubbles: true, cancelable: true, view: window};
    target.dispatchEvent(new PointerEvent('pointerdown', init));
    init.buttons = 0;
    target.dispatchEvent(new PointerEvent('pointerup', init));
  }

  chevron.addEventListener('click', function (event) {
    event.preventDefault();
    event.stopPropagation();
    var coord = api.asc_getActiveCellCoord();
    if (!coord) return;
    var rect = canvasRect();
    if (!wholeColumn) pressHeader(rect.left + coord.asc_getX() + coord.asc_getWidth() / 2, rect.top + headerHeight() / 2);
    var bounds = chevron.getBoundingClientRect();
    chevron.setAttribute('data-open', '');
    setTimeout(function () {
      open(bounds.right - 16, bounds.bottom + 6);
    }, 30);
  });

  var resizing = false;
  api.asc_registerCallback('asc_onMouseMove', function (items) {
    var M = Asc.c_oAscMouseMoveType;
    var hit = null;
    (items || []).some(function (item) {
      var type = item && item.asc_getType();
      if (type === M.ResizeColumn || type === M.ResizeRow) hit = item;
      return !!hit;
    });
    if (!hit) {
      if (resizing) emit('cell:resize-tip', null);
      resizing = false;
      return;
    }
    resizing = true;
    var rect = canvasRect();
    emit('cell:resize-tip', {
      column: hit.asc_getType() === M.ResizeColumn,
      x: Math.round(rect.left + hit.asc_getX()),
      y: Math.round(rect.top + hit.asc_getY()),
      px: Math.round(hit.asc_getSizePx()),
      size: Math.round(hit.asc_getSizeCCOrPt() * 100) / 100,
    });
  });

  commands.contextClosed = function () {
    chevron.removeAttribute('data-open');
    return true;
  };

  api.asc_registerCallback('asc_onDocumentContentReady', function () {
    ready = true;
    schedulePlace();
  });
})();
