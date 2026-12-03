/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: chart look, settings
 * and on-chart title editing for the presentation engine.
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
  var warn = Core.warn;
  var names = {};
  var ready = false;

  function selectedChart() {
    var list = Core.builder().GetSelection().GetShapes();
    return list.length === 1 && list[0].GetClassType() === 'chart' ? list[0] : null;
  }

  function chartElement() {
    var elements = api.getSelectedElements() || [];
    for (var i = elements.length - 1; i >= 0; i--) {
      if (elements[i].get_ObjectType() === Asc.c_oAscTypeSelectElement.Chart) return elements[i].get_ObjectValue();
    }
    return null;
  }

  function titleFormat(m) {
    if (!m.chart.title) return null;
    var props = Core.withTitleSelected(m, function () {
      return api.get_TextProps();
    });
    var pr = props && props.get_TextPr();
    if (!pr) return null;
    var family = pr.get_FontFamily();
    var size = pr.get_FontSize();
    return {
      font: family && family.get_Name ? family.get_Name() || null : null,
      size: typeof size === 'number' ? size : null,
      bold: !!pr.get_Bold(),
      italic: !!pr.get_Italic(),
      underline: !!pr.get_Underline(),
      color: null,
    };
  }

  function logicDocument() {
    if (names.logic === undefined) {
      var deck = Core.builder().GetPresentation();
      names.logic = Object.keys(deck).map(function (key) {
        return deck[key];
      }).find(function (value) {
        return value && typeof value === 'object';
      }) || null;
    }
    return names.logic;
  }

  function actionNames() {
    if (names.action === undefined) {
      var match = /this\.([\w$]+)\.([\w$]+)\.([\w$]+)\(AscDFH\.[\w$]+,[\w$]+\);[\s\S]*this\.\1\.\2\.([\w$]+)\(\)\}\}$/.exec(String(api.put_TextColor));
      var logic = logicDocument();
      names.action = match && logic ? {start: match[3], finish: match[4], point: null} : null;
      if (names.action) {
        var first = /^function\([\w$,]*\)\{this\.([\w$]+)\(/.exec(String(logic[names.action.start]));
        var point = first && /this\.([\w$]+)\.([\w$]+)\(/.exec(String(logic[first[1]]));
        if (point && logic[point[1]] === AscCommon.History) names.action.point = point[2];
      }
      if (!names.action || !names.action.point) warn('look', 'no action names');
    }
    return names.action;
  }

  function override(object, key, value) {
    var own = Object.prototype.hasOwnProperty.call(object, key);
    var was = object[key];
    object[key] = value;
    return function () {
      if (own) object[key] = was;
      else delete object[key];
    };
  }

  var quiet = 0;

  function quietly(fn) {
    var logic = logicDocument();
    var keys = actionNames();
    if (quiet || !logic || !keys) return fn();
    quiet++;
    var restore = [
      override(logic, keys.start, function () {}),
      override(logic, keys.finish, function () {
        return true;
      }),
    ];
    if (keys.point) restore.push(override(AscCommon.History, keys.point, function () {}));
    try {
      return fn();
    } finally {
      quiet--;
      restore.reverse().forEach(function (undo) {
        undo();
      });
    }
  }

  var text = {};
  Object.keys(Core.editorText).forEach(function (key) {
    text[key] = function (value) {
      quietly(function () {
        Core.editorText[key](value);
      });
    };
  });

  var charts = Core.create({
    selectedChart: selectedChart,
    titleFormat: titleFormat,
    text: text,
    textScale: 4 / 3,
  });

  function restyleData(apiChart) {
    var m = Core.model(apiChart);
    if (!m) return;
    if (Core.isEngineDefault(m, Core.chartKind(apiChart))) charts.modernize(apiChart, {recorded: true, keep: true});
    else charts.fillMissing(apiChart);
  }

  var addChart = api.asc_addChartDrawingObject;

  api.asc_addChartDrawingObject = function (type, placeholder, openEditor) {
    var self = this;
    var result;
    Core.inAction(function () {
      quietly(function () {
        result = addChart.call(self, type, placeholder, false);
        var chart = selectedChart();
        if (chart) {
          try {
            if (!placeholder) charts.fitInsert(chart);
            charts.modernize(chart, {recorded: true});
          } catch (error) {
            warn('look', String(error && error.message));
          }
        }
      });
      return true;
    });
    if (openEditor) api.asc_editChartInFrameEditor();
    return result;
  };

  var editChart = api.asc_editChartDrawingObject;

  api.asc_editChartDrawingObject = function (binary) {
    var self = this;
    Core.inAction(function () {
      quietly(function () {
        editChart.call(self, binary);
        var chart = selectedChart();
        if (chart) Core.guarded(function () {
          restyleData(chart);
        });
      });
      return true;
    });
    setTimeout(function () {
      var chart = selectedChart();
      if (chart) Core.guarded(function () {
        chart.Select(true);
      });
      pushState();
    }, 0);
  };

  function recalculateAll() {
    var logic = logicDocument();
    if (!logic) return warn('open', 'no presentation');
    if (names.recalc === undefined) {
      var proto = Object.getPrototypeOf(logic);
      var full = /this\.([\w$]+)\(\{([\w$]+):\{([\w$]+):!0,Map:\{\}\}\}\)/;
      names.recalc = null;
      Object.getOwnPropertyNames(proto).some(function (name) {
        var match = typeof proto[name] === 'function' && full.exec(String(proto[name]));
        if (match && typeof proto[match[1]] === 'function') names.recalc = match.slice(1, 4);
        return !!names.recalc;
      });
    }
    if (!names.recalc) return warn('open', 'no full recalculation');
    var data = {};
    data[names.recalc[1]] = {Map: {}};
    data[names.recalc[1]][names.recalc[2]] = true;
    logic[names.recalc[0]](data);
  }

  api.asc_registerCallback('asc_onDocumentContentReady', function () {
    ready = true;
    try {
      if (charts.modernizeAll(Core.builder().GetPresentation().GetAllCharts())) {
        recalculateAll();
        setTimeout(function () {
          if (Core.guarded(charts.finishOpen, 0)) recalculateAll();
        }, 0);
      }
    } catch (error) {
      warn('open', String(error && error.message));
    }
  });

  function view3d(chart) {
    var view = chart.getView3d();
    return view
      ? {rotX: view.asc_getRotX(), rotY: view.asc_getRotY(), rightAngle: !!view.asc_getRightAngleAxes(), perspective: view.asc_getPerspective(), depth: view.asc_getDepth(), height: view.asc_getHeight()}
      : null;
  }

  function chartState() {
    var apiChart = selectedChart();
    var element = chartElement();
    var m = apiChart && element && Core.model(apiChart);
    if (!m) return null;
    var props = element.get_ChartProperties();
    var settings = api.asc_getChartSettings(true);
    var state = charts.lookState(apiChart, m);
    state.type = props.getType();
    state.kind = Core.chartKind(apiChart);
    state.locked = !!element.get_Locked();
    state.options = Core.chartOptions(settings || props, settings);
    state.options.view3d = view3d(props);
    state.size = {width: element.get_Width(), height: element.get_Height(), lockAspect: !!element.asc_getLockAspect()};
    state.severalStyles = !!element.get_SeveralChartStyles();
    return state;
  }

  var stateSent = '';
  var stateQueued = false;

  function pushState() {
    if (stateQueued || !ready) return;
    stateQueued = true;
    requestAnimationFrame(function () {
      stateQueued = false;
      var state = Core.guarded(chartState, null);
      var key = JSON.stringify(state);
      if (key === stateSent) return;
      stateSent = key;
      Core.emit('docs:charts:state', state);
    });
  }

  function act(fn) {
    var done;
    Core.inAction(function () {
      done = quietly(fn);
      return true;
    });
    pushState();
    return done;
  }

  commands.chartsState = chartState;

  commands.chartsApply = function (changes) {
    var apiChart = selectedChart();
    var m = apiChart && Core.model(apiChart);
    if (!m) return null;
    var format = typeof changes.title === 'string' && m.chart.title ? titleFormat(m) : null;
    act(function () {
      charts.applyLook(apiChart, changes, format);
    });
    return chartState();
  };

  commands.chartsSetTitle = function (text) {
    var apiChart = selectedChart();
    var m = apiChart && Core.model(apiChart);
    if (!m || !m.chart.title) return false;
    var format = titleFormat(m);
    var done = act(function () {
      return charts.setTitleText(apiChart, m, text, format);
    });
    pushFrame();
    return done;
  };

  commands.chartsChangeType = function (type) {
    var element = chartElement();
    var before = selectedChart();
    if (!element || !before) return 'none';
    var props = element.get_ChartProperties();
    var snapshot = charts.snapshot(before);
    var changed = act(function () {
      var ok = props.changeType(type) !== false;
      if (ok) charts.restyle(selectedChart(), snapshot);
      return ok;
    });
    return changed ? 'ok' : 'refused';
  };

  commands.chartsRemoveSeries = function (index) {
    var apiChart = selectedChart();
    if (!apiChart) return false;
    return act(function () {
      return charts.removeSeries(apiChart, index);
    });
  };

  commands.chartsMoveSeries = function (from, to) {
    var apiChart = selectedChart();
    if (!apiChart) return false;
    return act(function () {
      return charts.moveSeries(apiChart, from, to);
    });
  };

  commands.chartsEditData = function () {
    if (!selectedChart()) return false;
    api.asc_editChartInFrameEditor();
    return true;
  };

  function applyProps(fill) {
    var element = chartElement();
    if (!element || element.get_Locked()) return null;
    var props = new Asc.CAscChartProp();
    fill(props, element);
    act(function () {
      api.ChartApply(props);
    });
    return chartState();
  }

  commands.chartsSize = function (changes) {
    return applyProps(function (props) {
      if (typeof changes.width === 'number' && typeof changes.height === 'number') {
        props.put_Width(changes.width);
        props.put_Height(changes.height);
      }
      if ('lockAspect' in changes) props.asc_putLockAspect(!!changes.lockAspect);
    });
  };

  commands.chartsSetStyle = function (style) {
    return applyProps(function (props, element) {
      var chart = element.get_ChartProperties();
      chart.putStyle(style);
      props.put_ChartProperties(chart);
    });
  };

  commands.chartsView3d = function (changes) {
    return applyProps(function (props, element) {
      var chart = element.get_ChartProperties();
      var view = chart.getView3d();
      if (!view) return;
      var has = function (value) {
        return typeof value === 'number' && isFinite(value);
      };
      if (has(changes.rotX)) view.asc_setRotX(changes.rotX);
      if (has(changes.rotY)) view.asc_setRotY(changes.rotY);
      if ('rightAngle' in changes) view.asc_setRightAngleAxes(!!changes.rightAngle);
      if (has(changes.perspective)) view.asc_setPerspective(changes.perspective);
      if (has(changes.depth)) view.asc_setDepth(changes.depth);
      if ('height' in changes) view.asc_setHeight(changes.height);
      chart.putView3d(view);
      props.put_ChartProperties(chart);
    });
  };

  commands.chartsStylePreviews = function (type) {
    return (api.asc_getChartPreviews(type, undefined, true) || []).map(function (item) {
      return {name: item.asc_getName(), image: item.asc_getImage()};
    });
  };

  commands.chartsGenerateStylePreviews = function (type, ids) {
    api.asc_generateChartPreviews(type, ids);
  };

  api.asc_registerCallback('asc_onAddChartStylesPreview', function (styles) {
    Core.emit(
      'docs:charts:styles',
      (styles || []).map(function (item) {
        return {name: item.asc_getName(), image: item.asc_getImage()};
      }),
    );
  });

  function settingsAction(fn) {
    var apiChart = selectedChart();
    var settings = apiChart && api.asc_getChartSettings(true);
    var m = settings && Core.model(apiChart);
    if (!m) return null;
    var format = m.chart.title ? titleFormat(m) : null;
    act(function () {
      fn(settings);
      var chart = selectedChart();
      charts.regrid(chart, api.asc_getChartSettings(true));
      charts.restoreText(chart, format);
    });
    return chartState();
  }

  commands.chartsDisplay = function (what, args) {
    var method = {
      legend: 'setDisplayLegend',
      title: 'setDisplayChartTitle',
      labels: 'setDisplayDataLabels',
      axes: 'setDisplayAxes',
      axisTitles: 'setDisplayAxisTitles',
      gridlines: 'setDisplayGridlines',
      table: 'setDisplayDataTable',
      errorBars: 'setDisplayErrorBars',
      trendlines: 'setDisplayTrendlines',
      upDownBars: 'setDisplayUpDownBars',
    }[what];
    if (!method) return null;
    return settingsAction(function (settings) {
      if (typeof settings[method] === 'function') settings[method].apply(settings, args || []);
    });
  };

  commands.chartsSettings = function (changes) {
    return settingsAction(function (settings) {
      if ('line' in changes) {
        settings.putLine(!!changes.line);
        if (changes.line) settings.putSmooth(!!changes.smooth);
      }
      if ('markers' in changes) settings.putShowMarker(!!changes.markers);
      if ('showSeriesName' in changes) settings.putShowSerName(!!changes.showSeriesName);
      if ('showCategoryName' in changes) settings.putShowCatName(!!changes.showCategoryName);
      if ('showValue' in changes) settings.putShowVal(!!changes.showValue);
      if ('separator' in changes) settings.putSeparator(changes.separator || ' ');
      if ('labels' in changes) settings.putDataLabelsPos(changes.labels);
      if ('legend' in changes) settings.putLegendPos(changes.legend);
      api.asc_applyChartSettings(settings);
    });
  };

  commands.chartsAxes = function () {
    var settings = selectedChart() && api.asc_getChartSettings(true);
    if (!settings) return null;
    return {vertical: (settings.getVertAxesProps() || []).map(Core.readAxis), horizontal: (settings.getHorAxesProps() || []).map(Core.readAxis)};
  };

  commands.chartsAxesApply = function (changes) {
    var settings = selectedChart() && api.asc_getChartSettings(true);
    if (!settings) return {ok: false, error: 'NoChart'};
    var failed = null;
    [
      ['vertical', settings.getVertAxesProps() || []],
      ['horizontal', settings.getHorAxesProps() || []],
    ].forEach(function (pair) {
      (changes[pair[0]] || []).forEach(function (change, index) {
        if (!failed && change && pair[1][index]) failed = Core.writeAxis(pair[1][index], change);
      });
    });
    if (failed) return {ok: false, error: 'AxisValue', field: failed};
    settingsAction(function () {
      api.asc_applyChartSettings(settings);
    });
    return {ok: true, error: null};
  };

  var frameSent = '';
  var frameQueued = false;
  var COMMENT_MARK = {x: 18, y: 5};

  function areaOffset() {
    var area = document.getElementById('id_main') || document.getElementById('editor_sdk');
    var box = area ? area.getBoundingClientRect() : null;
    return box ? {x: box.left - COMMENT_MARK.x, y: box.top - COMMENT_MARK.y} : {x: 0, y: 0};
  }

  function frameState() {
    var apiChart = selectedChart();
    var m = apiChart && Core.model(apiChart);
    if (!m) return null;
    if (!charts.titleSelected(m)) return {titleSelected: false};
    var anchor = api.asc_getAnchorPosition();
    var chartSize = Core.extentOf(m.space);
    var title = m.chart.title;
    var titleSize = Core.extentOf(title);
    if (!anchor || !chartSize || !(chartSize.w > 0) || !titleSize) return {titleSelected: false};
    var scale = anchor.asc_getWidth() / chartSize.w;
    var offset = areaOffset();
    var left = anchor.asc_getX() + offset.x;
    var top = anchor.asc_getY() + offset.y;
    var box = function (x, y, w, h) {
      return {left: left + x * scale, top: top + y * scale, right: left + (x + w) * scale, bottom: top + (y + h) * scale};
    };
    return {
      titleSelected: true,
      title: Core.titleText(apiChart),
      titleRect: box(title.x, title.y, titleSize.w, titleSize.h),
      chartRect: box(0, 0, chartSize.w, chartSize.h),
    };
  }

  function pushFrame() {
    if (frameQueued || !ready) return;
    frameQueued = true;
    requestAnimationFrame(function () {
      frameQueued = false;
      var state = Core.guarded(frameState, null);
      var key = JSON.stringify(state);
      if (key === frameSent) return;
      frameSent = key;
      Core.emit('docs:charts:frame', state);
    });
  }

  ['asc_onFocusObject', 'asc_onZoomChange', 'asc_onCurrentPage', 'asc_onUpdateScrolls'].forEach(function (name) {
    api.asc_registerCallback(name, pushFrame);
  });
  api.asc_registerCallback('asc_onFocusObject', pushState);
  window.addEventListener('resize', pushFrame);

  commands.chartsFrame = frameState;

  window.DocsCharts = {
    squareHandles: function () {
      return ready && charts.squareHandles();
    },
    status: function () {
      return Object.assign({}, Core.status);
    },
    selectedChart: selectedChart,
    model: Core.model,
    modernize: charts.modernize,
  };
})();
