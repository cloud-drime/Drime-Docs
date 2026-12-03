/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: chart commands and
 * on-chart title editing for the document engine.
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
  var Core = window.DocsChartCore;
  if (!host || !Core) return;
  var api = host.api;
  var commands = host.commands;
  var status = Core.status;
  var warn = Core.warn;
  var names = {};
  var documentReady = false;

  function selectedChart() {
    var list = Core.builder().GetDocument().GetSelectedDrawings();
    return (
      list.find(function (drawing) {
        return drawing.GetClassType() === 'chart';
      }) || null
    );
  }

  function chartImage() {
    var elements = api.getSelectedElements() || [];
    for (var i = elements.length - 1; i >= 0; i--) {
      if (elements[i].get_ObjectType() !== Asc.c_oAscTypeSelectElement.Image) continue;
      var image = elements[i].get_ObjectValue();
      if (image && image.get_ChartProperties()) return image;
    }
    return null;
  }

  var titleFormat = Core.editorTitleFormat;

  var charts = Core.create({
    selectedChart: selectedChart,
    titleFormat: titleFormat,
    text: Core.editorText,
  });

  var addChart = api.asc_addChartDrawingObject;

  api.asc_addChartDrawingObject = function (type, placeholder, openEditor) {
    var self = this;
    var result;
    Core.inAction(function () {
      result = addChart.call(self, type, placeholder, false);
      var chart = selectedChart();
      if (chart) {
        try {
          charts.fitInsert(chart);
          charts.modernize(chart, {recorded: true});
        } catch (error) {
          warn('look', String(error && error.message));
        }
      }
      return true;
    });
    if (openEditor) api.asc_editChartInFrameEditor();
    return result;
  };

  function logicDocument() {
    if (names.logic === undefined) {
      var match = /var [\w$]+=this\.([\w$]+)\(\)/.exec(String(api.asc_GetContentControlBoundingRect));
      names.logic = match ? match[1] : null;
    }
    return names.logic ? api[names.logic]() : null;
  }

  function recalculateAll() {
    var logic = logicDocument();
    if (!logic) return warn('open', 'no logic document');
    if (names.recalc === undefined) {
      var proto = Object.getPrototypeOf(logic);
      var full = /\{[\w$]+:\{[\w$]+:0,[\w$]+:0\},[\w$]+:\[\],[\w$]+:\[\],[\w$]+:\{[\w$]+:!0,[\w$]+:\{\}\},[\w$]+:\[\]\}/;
      var found = Object.getOwnPropertyNames(proto).filter(function (name) {
        return typeof proto[name] === 'function' && full.test(String(proto[name]));
      });
      names.recalc = found.length === 1 ? found[0] : null;
    }
    if (!names.recalc) return warn('open', 'no full recalculation');
    logic[names.recalc](false);
  }

  api.asc_registerCallback('asc_onDocumentContentReady', function () {
    documentReady = true;
    try {
      var doc = Core.builder().GetDocument();
      if (charts.modernizeAll(typeof doc.GetAllCharts === 'function' ? doc.GetAllCharts() : [])) {
        recalculateAll();
        setTimeout(function () {
          if (Core.guarded(charts.finishOpen, 0)) recalculateAll();
        }, 0);
      }
    } catch (error) {
      warn('open', String(error && error.message));
    }
  });

  function chartState() {
    var apiChart = selectedChart();
    var image = chartImage();
    var m = apiChart && image && Core.model(apiChart);
    if (!m) return null;
    var state = charts.lookState(apiChart, m);
    state.type = image.get_ChartProperties().getType();
    state.locked = !!image.get_Locked();
    return state;
  }

  commands.chartsState = chartState;

  commands.chartsApply = function (changes) {
    var apiChart = selectedChart();
    var m = apiChart && Core.model(apiChart);
    if (!m) return null;
    var format = typeof changes.title === 'string' && m.chart.title ? titleFormat(m) : null;
    Core.inAction(function () {
      charts.applyLook(apiChart, changes, format);
      return true;
    });
    return chartState();
  };

  commands.chartsSetTitle = function (text) {
    var apiChart = selectedChart();
    var m = apiChart && Core.model(apiChart);
    if (!m || !m.chart.title) return false;
    var format = titleFormat(m);
    var done = false;
    Core.inAction(function () {
      done = charts.setTitleText(apiChart, m, text, format);
      return true;
    });
    pushFrame();
    return done;
  };

  commands.chartsChangeType = function (type) {
    var image = chartImage();
    var before = selectedChart();
    if (!image || !before) return 'none';
    var props = image.get_ChartProperties();
    var snapshot = charts.snapshot(before);
    var changed = true;
    Core.inAction(function () {
      changed = props.changeType(type) !== false;
      if (changed) charts.restyle(selectedChart(), snapshot);
      return true;
    });
    return changed ? 'ok' : 'refused';
  };

  commands.chartsRemoveSeries = function (index) {
    var apiChart = selectedChart();
    var done = false;
    if (!apiChart) return false;
    Core.inAction(function () {
      done = charts.removeSeries(apiChart, index);
      return true;
    });
    return done;
  };

  commands.chartsMoveSeries = function (from, to) {
    var apiChart = selectedChart();
    var done = false;
    if (!apiChart) return false;
    Core.inAction(function () {
      done = charts.moveSeries(apiChart, from, to);
      return true;
    });
    return done;
  };

  var framePage = new WeakMap();
  var frameSent = '';
  var frameQueued = false;

  function converter() {
    if (names.convert !== undefined) return names.convert;
    var source = String(api.asc_GetContentControlBoundingRect);
    var match = /([\w$]+)\.([\w$]+)\(\)\.([\w$]+)\([\w$]+\+[\w$]+,[\w$]+\+[\w$]+,[\w$]+\.[\w$]+\);return\[[\w$]+\.([\w$]+),[\w$]+\.([\w$]+)/.exec(source);
    names.convert = match ? {drawing: match[2], convert: match[3], x: match[4], y: match[5]} : null;
    if (!names.convert) warn('title', 'no coordinate conversion');
    return names.convert;
  }

  function pageOf(apiChart, space) {
    if (framePage.has(space)) return framePage.get(space);
    var page = Core.guarded(function () {
      return apiChart.GetParentParagraph().GetRange().GetStartPage();
    }, null);
    framePage.set(space, page);
    return page;
  }

  function screenBox(m, page, x, y, size) {
    var conv = converter();
    var logic = logicDocument();
    if (!conv || !logic || !size) return null;
    var drawing = logic[conv.drawing]();
    var matrix = m.space.transform;
    var keys = Object.keys(matrix);
    if (keys.length < 6) return null;
    var at = function (px, py) {
      var tx = matrix[keys[0]] * px + matrix[keys[2]] * py + matrix[keys[4]];
      var ty = matrix[keys[1]] * px + matrix[keys[3]] * py + matrix[keys[5]];
      var point = drawing[conv.convert](tx, ty, page);
      return [point[conv.x], point[conv.y]];
    };
    var a = at(x, y);
    var b = at(x + size.w, y + size.h);
    var view = document.getElementById('editor_sdk').getBoundingClientRect();
    return {left: a[0] + view.left, top: a[1] + view.top, right: b[0] + view.left, bottom: b[1] + view.top};
  }

  function frameState() {
    var apiChart = selectedChart();
    var m = apiChart && Core.model(apiChart);
    if (!m) return null;
    if (!charts.titleSelected(m)) return {titleSelected: false};
    var page = pageOf(apiChart, m.space);
    if (typeof page !== 'number') return {titleSelected: false};
    var title = m.chart.title;
    var box = screenBox(m, page, title.x, title.y, Core.extentOf(title));
    var chartBox = screenBox(m, page, 0, 0, Core.extentOf(m.space));
    if (!box || !chartBox) return {titleSelected: false};
    return {titleSelected: true, title: Core.titleText(apiChart), titleRect: box, chartRect: chartBox};
  }

  function pushFrame() {
    if (frameQueued || !documentReady) return;
    frameQueued = true;
    requestAnimationFrame(function () {
      frameQueued = false;
      var state = Core.guarded(frameState, null);
      if (!state || !state.titleSelected) framePage = new WeakMap();
      var key = JSON.stringify(state);
      if (key === frameSent) return;
      frameSent = key;
      Core.emit('docs:charts:frame', state);
    });
  }

  ['asc_onFocusObject', 'asc_onSelectionEnd', 'asc_onUpdateScrolls', 'asc_onZoomChange', 'asc_onCountPages'].forEach(function (name) {
    api.asc_registerCallback(name, pushFrame);
  });
  window.addEventListener('resize', pushFrame);

  commands.chartsFrame = frameState;

  window.DocsCharts = {
    squareHandles: function () {
      return documentReady && charts.squareHandles();
    },
    status: function () {
      return Object.assign({}, status);
    },
    selectedChart: selectedChart,
    model: Core.model,
    modernize: charts.modernize,
    isEngineDefault: function (apiChart) {
      var m = Core.model(apiChart);
      return !!m && Core.isEngineDefault(m, Core.chartKind(apiChart));
    },
  };
})();
