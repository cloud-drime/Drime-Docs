/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: charts and sparklines
 * for the spreadsheet engine.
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
  var picking = null;

  var MM_PER_INCH = 25.4;
  var CSS_PPI = 96;
  var EMU_PER_PX = 9525;
  var TOUCH = new URLSearchParams(window.location.search).get('mobile') === '1';
  var FIT_MARGIN = 8;
  var FIT_MIN = 160;

  function sheet() {
    return Core.builder().GetActiveSheet();
  }

  function selectedChart() {
    var list = sheet().GetSelectedDrawings() || [];
    return (
      list.find(function (drawing) {
        return drawing.GetClassType() === 'chart';
      }) || null
    );
  }

  function chartImage() {
    var props = api.asc_getGraphicObjectProps() || [];
    for (var i = props.length - 1; i >= 0; i--) {
      if (props[i].asc_getObjectType() !== Asc.c_oAscTypeSelectElement.Image) continue;
      var image = props[i].asc_getObjectValue();
      if (image && image.asc_getChartProperties()) return image;
    }
    return null;
  }

  function selectionInfoAccess() {
    if (names.info !== undefined) return names.info;
    names.info = null;
    var outer = /this\.([\w$]+)&&this\.\1\.([\w$]+)\(\)/.exec(String(api.asc_getCellInfo));
    var workbook = outer && api[outer[1]];
    var inner = workbook && /this\.([\w$]+)\|\|this\.([\w$]+)\(\);return this\.\1/.exec(String(workbook[outer[2]]));
    if (inner) names.info = {workbook: outer[1], cache: inner[1], update: inner[2]};
    else warn('title', 'no selection info');
    return names.info;
  }

  function freshInfo() {
    var access = selectionInfoAccess();
    if (!access) return null;
    var workbook = api[access.workbook];
    workbook[access.update]();
    return workbook[access.cache];
  }

  function hexOf(color) {
    if (!color || typeof color.asc_getR !== 'function') return null;
    return Core.toHex(color.asc_getR(), color.asc_getG(), color.asc_getB());
  }

  function titleFormat(m) {
    if (!m.chart.title) return null;
    var info = null;
    Core.withTitleSelected(m, function () {
      info = Core.guarded(freshInfo, null);
    });
    Core.guarded(freshInfo, null);
    var xfs = info && info.asc_getXfs && info.asc_getXfs();
    if (!xfs) return null;
    return {
      font: xfs.asc_getFontName() || null,
      size: xfs.asc_getFontSize() || null,
      bold: !!xfs.asc_getFontBold(),
      italic: !!xfs.asc_getFontItalic(),
      underline: !!xfs.asc_getFontUnderline(),
      color: hexOf(xfs.asc_getFontColor && xfs.asc_getFontColor()),
    };
  }

  var charts = Core.create({
    selectedChart: selectedChart,
    titleFormat: titleFormat,
    text: {
      color: function (color) {
        api.asc_setCellTextColor(color);
      },
      size: function (size) {
        api.asc_setCellFontSize(size);
      },
      font: function (font) {
        api.asc_setCellFontName(font);
      },
      bold: function (on) {
        api.asc_setCellBold(on);
      },
      italic: function (on) {
        api.asc_setCellItalic(on);
      },
      underline: function (on) {
        api.asc_setCellUnderline(on);
      },
    },
  });

  var ERRORS = {'-16': 'MaxDataPoints', '-17': 'StockChart', '-70': 'NoValues', '-71': 'NoSingleRowCol', '-72': 'InvalidReference', '-73': 'ErrorInFormula', '-75': 'DataRange', '-80': 'MaxDataSeries', '1001': 'SecondaryAxis', '1002': 'ComboSeries', '1021': 'LocationOrDataRange'};

  function errorName(code) {
    return ERRORS[String(code)] || (code === false ? 'DataRange' : 'Unknown');
  }

  function ok(code) {
    return code === true || code === 0 || code === Asc.c_oAscError.ID.No;
  }

  function look(apiChart) {
    try {
      charts.modernize(apiChart, {recorded: true});
    } catch (error) {
      warn('look', String(error && error.message));
    }
  }

  function fitToScreen(apiChart) {
    var canvas = document.getElementById('ws-canvas');
    var origin = api.asc_getActiveCellCoord();
    if (!canvas || !origin || !canvas.clientWidth) return;
    var width = apiChart.GetWidth();
    var shown = (width / EMU_PER_PX) * api.asc_getZoom();
    var room = canvas.clientWidth - origin.asc_getX() / drawingRatio() - FIT_MARGIN;
    if (shown <= room || room < FIT_MIN) return;
    var scale = room / shown;
    apiChart.SetSize(Math.round(width * scale), Math.round(apiChart.GetHeight() * scale));
  }

  commands.chartsInsert = function (type) {
    if (selectedChart()) return commands.chartsChangeType(type);
    var props = api.asc_getChartSettings(true);
    props.putType(type);
    var range = props.getRange();
    var check = range ? api.asc_checkDataRange(Asc.c_oAscSelectionDialogType.Chart, range, true, props.getInRows(), props.getType()) : Asc.c_oAscError.ID.No;
    if (!ok(check)) return {ok: false, error: errorName(check)};
    var added = false;
    Core.inAction(function () {
      added = api.asc_addChartDrawingObject(props) !== false;
      var chart = added && selectedChart();
      if (chart) look(chart);
      if (chart && TOUCH) fitToScreen(chart);
      return true;
    });
    pushState();
    return {ok: added, error: added ? null : 'ProtectedRange'};
  };

  function edit(fn) {
    var apiChart = selectedChart();
    if (!apiChart) return {ok: false, error: 'NoChart'};
    var settings = api.asc_getChartSettings();
    var result = {ok: true, error: null};
    Core.inAction(function () {
      settings.startEdit();
      try {
        var code = fn(settings);
        if (code !== undefined && !ok(code)) result = {ok: false, error: errorName(code)};
      } catch (error) {
        result = {ok: false, error: String(error && error.message)};
      }
      if (result.ok) {
        settings.endEdit();
        var chart = selectedChart();
        if (chart) restyleData(chart);
      } else {
        settings.cancelEdit();
      }
      return true;
    });
    api.asc_onCloseFrameEditor();
    pushState();
    return result;
  }

  function restyleData(apiChart) {
    var m = Core.model(apiChart);
    if (!m) return;
    if (Core.isEngineDefault(m, Core.chartKind(apiChart))) charts.modernize(apiChart, {recorded: true, keep: true});
    else charts.fillMissing(apiChart);
  }

  function seriesList(settings) {
    return (settings.getSeries() || []).slice().sort(function (a, b) {
      return a.asc_getOrder() - b.asc_getOrder();
    });
  }

  commands.chartsSetRange = function (range) {
    return edit(function (settings) {
      var check = settings.isValidRange(range);
      if (!ok(check)) return check;
      settings.setRange(range);
    });
  };

  commands.chartsSetSplit = function (split) {
    return edit(function (settings) {
      var rows = !!settings.getInRows();
      if (rows === (split === 'rows')) return;
      return settings.switchRowCol();
    });
  };

  commands.chartsRemoveSeries = function (index) {
    return edit(function (settings) {
      var list = seriesList(settings);
      if (!list[index] || list.length < 2) return Asc.c_oAscError.ID.MaxDataSeriesError;
      list[index].asc_Remove();
    });
  };

  commands.chartsMoveSeries = function (from, to) {
    return edit(function (settings) {
      var list = seriesList(settings);
      var one = list[from];
      if (!one || from === to || to < 0 || to >= list.length) return;
      for (var step = from; step !== to; step += to > from ? 1 : -1) {
        if (to > from) one.asc_MoveDown();
        else one.asc_MoveUp();
      }
    });
  };

  function validator(settings, target) {
    var series = typeof target.index === 'number' ? seriesList(settings)[target.index] : null;
    switch (target.field) {
      case 'range':
        return function (value) {
          return settings.isValidRange(value);
        };
      case 'labels':
        return function (value) {
          return value ? settings.isValidCatFormula(value) : true;
        };
      case 'name':
        return function (value) {
          return value ? series.asc_IsValidName(value) : true;
        };
      case 'x':
        return function (value) {
          return series.asc_IsValidXValues(value);
        };
      case 'y':
        return function (value) {
          return series.asc_IsValidYValues(value);
        };
      default:
        return function (value) {
          return series && series.asc_IsScatter() ? series.asc_IsValidYValues(value) : series.asc_IsValidValues(value);
        };
    }
  }

  function writer(settings, target) {
    var series = typeof target.index === 'number' ? seriesList(settings)[target.index] : null;
    switch (target.field) {
      case 'range':
        return function (value) {
          settings.setRange(value);
        };
      case 'labels':
        return function (value) {
          settings.setCatFormula(value);
        };
      case 'name':
        return function (value) {
          series.asc_setName(value);
        };
      case 'x':
        return function (value) {
          series.asc_setXValues(value);
        };
      case 'y':
        return function (value) {
          series.asc_setYValues(value);
        };
      default:
        return function (value) {
          if (series.asc_IsScatter()) series.asc_setYValues(value);
          else series.asc_setValues(value);
        };
    }
  }

  function currentValue(settings, target) {
    var series = typeof target.index === 'number' ? seriesList(settings)[target.index] : null;
    var strip = function (value) {
      return typeof value === 'string' ? value.replace(/^=/, '') : '';
    };
    switch (target.field) {
      case 'range':
        return strip(settings.getRange());
      case 'labels':
        return strip(settings.getCatFormula());
      case 'name':
        return strip(series && series.asc_getName());
      case 'x':
        return strip(series && series.asc_getXValues());
      case 'y':
        return strip(series && series.asc_getYValues());
      default:
        var values = strip(series && (series.asc_IsScatter() ? series.asc_getYValues() : series.asc_getValues()));
        return /^{/.test(values) ? '' : values;
    }
  }

  function onPickRange(name) {
    if (!picking) return;
    picking.value = String(name || '').replace(/^=/, '');
    Core.emit('cell:charts:pick', {target: picking.target, value: picking.value});
  }

  api.asc_registerCallback('asc_onSelectionRangeChanged', onPickRange);

  function endPicking() {
    api.asc_setSelectionDialogMode(Asc.c_oAscSelectionDialogType.None);
    var session = picking;
    picking = null;
    Core.emit('cell:charts:pick', null);
    return session;
  }

  commands.chartsPickStart = function (target) {
    if (picking) commands.chartsPickCancel();
    var apiChart = selectedChart();
    if (!apiChart) return {ok: false, error: 'NoChart'};
    var settings = api.asc_getChartSettings();
    settings.startEdit();
    if (target.field === 'new') {
      settings.startEditData();
      var added = settings.addSeries();
      target = {field: 'values', index: seriesList(settings).indexOf(added)};
      if (target.index < 0) target.index = seriesList(settings).length - 1;
    }
    var value = currentValue(settings, target);
    picking = {settings: settings, target: target, value: value, chart: apiChart};
    api.asc_setSelectionDialogMode(Asc.c_oAscSelectionDialogType.Chart, value);
    Core.emit('cell:charts:pick', {target: target, value: value});
    pushState();
    return {ok: true, target: target, value: value};
  };

  commands.chartsPickType = function (value) {
    if (!picking) return false;
    picking.value = String(value || '').replace(/^=/, '');
    if (ok(validator(picking.settings, picking.target)(picking.value))) Core.guarded(function () {
      api.asc_findCell(picking.value);
    });
    return true;
  };

  commands.chartsPickCommit = function (value) {
    if (!picking) return {ok: false, error: 'NotPicking'};
    var target = picking.target;
    var settings = picking.settings;
    var text = String(value === undefined ? picking.value : value).replace(/^=/, '');
    var check = validator(settings, target)(text);
    if (!ok(check)) return {ok: false, error: errorName(check)};
    var session = endPicking();
    var result = {ok: true, error: null};
    Core.inAction(function () {
      try {
        writer(settings, target)(text);
        if (target.field === 'values' && settings.endEditData) Core.guarded(function () {
          settings.endEditData();
        });
        settings.endEdit();
        var chart = selectedChart() || session.chart;
        if (chart) restyleData(chart);
      } catch (error) {
        settings.cancelEdit();
        result = {ok: false, error: String(error && error.message)};
      }
      return true;
    });
    api.asc_onCloseFrameEditor();
    pushState();
    return result;
  };

  commands.chartsPickCancel = function () {
    if (!picking) return false;
    var session = endPicking();
    Core.guarded(function () {
      session.settings.cancelEdit();
    });
    api.asc_onCloseFrameEditor();
    pushState();
    return true;
  };

  var lastImage = null;

  function chartState() {
    var apiChart = picking ? picking.chart : selectedChart();
    var image = picking ? lastImage : chartImage();
    var m = apiChart && image && Core.model(apiChart);
    if (!m) return null;
    lastImage = image;
    var props = picking ? picking.settings : image.asc_getChartProperties();
    var settings = picking ? picking.settings : api.asc_getChartSettings(true);
    var list = settings ? seriesList(settings) : [];
    var state = charts.lookState(apiChart, m, list.length ? list : null);
    state.type = props.getType();
    state.locked = !!(image.asc_getLocked && image.asc_getLocked());
    state.range = settings ? String(settings.getRange() || '').replace(/^=/, '') : state.range;
    state.split = settings ? (settings.getInRows() ? 'rows' : 'columns') : null;
    state.labels = settings ? String(settings.getCatFormula() || '').replace(/^=/, '') : '';
    state.scatter = !!(list[0] && list[0].asc_IsScatter());
    var strip = function (value) {
      return typeof value === 'string' && !/^=?\{/.test(value) ? value.replace(/^=/, '') : '';
    };
    state.dataSeries = list.map(function (one, index) {
      var row = !state.slices && state.series[index] ? state.series[index] : {};
      var scatter = one.asc_IsScatter();
      return {
        name: Core.read(one, 'asc_getSeriesName'),
        color: row.color || null,
        range: strip(Core.guarded(function () {
          return scatter ? one.asc_getYValues() : one.asc_getValues();
        }, '')),
        nameRange: strip(Core.guarded(function () {
          return one.asc_getName();
        }, '')),
        xRange: scatter ? strip(Core.guarded(function () {
          return one.asc_getXValues();
        }, '')) : null,
      };
    });
    state.options = Core.chartOptions(props, settings);
    state.size = {width: image.asc_getWidth(), height: image.asc_getHeight(), lockAspect: !!image.asc_getLockAspect()};
    state.anchor = image.asc_getAnchor ? image.asc_getAnchor() : null;
    state.alt = {title: image.asc_getTitle ? image.asc_getTitle() || '' : '', description: image.asc_getDescription ? image.asc_getDescription() || '' : ''};
    return state;
  }

  commands.chartsState = chartState;

  commands.chartsApply = function (changes) {
    var apiChart = selectedChart();
    var m = apiChart && Core.model(apiChart);
    if (!m) return null;
    var format = typeof changes.title === 'string' && m.chart.title ? titleFormat(m) : null;
    Core.inAction(function () {
      var settings = api.asc_getChartSettings(true);
      charts.applyLook(apiChart, changes, format, settings ? seriesList(settings) : null);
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
    var before = selectedChart();
    if (!before) return {ok: false, error: 'NoChart'};
    var snapshot = charts.snapshot(before);
    var settings = api.asc_getChartSettings(true);
    var changed = true;
    Core.inAction(function () {
      changed = settings.changeType(type) !== false;
      if (changed) charts.restyle(selectedChart(), snapshot);
      return true;
    });
    pushState();
    return changed ? {ok: true, error: null} : {ok: false, error: 'ChartType'};
  };

  function elements() {
    var image = chartImage();
    return image && image.asc_getChartProperties();
  }

  function dashGrid() {
    charts.regrid(selectedChart(), elements());
  }

  function applySettings(settings) {
    var chart = selectedChart();
    var m = chart && Core.model(chart);
    var format = m && m.chart.title ? titleFormat(m) : null;
    Core.inAction(function () {
      api.asc_applyChartSettings(settings);
      Core.guarded(dashGrid);
      Core.guarded(function () {
        charts.restoreText(selectedChart(), format);
      });
      return true;
    });
  }

  commands.chartsDisplay = function (what, args) {
    var props = elements();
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
    if (!props || !method || typeof props[method] !== 'function') return null;
    Core.inAction(function () {
      props[method].apply(props, args || []);
      if (what === 'gridlines') Core.guarded(dashGrid);
      return true;
    });
    return chartState();
  };

  commands.chartsSettings = function (changes) {
    var settings = api.asc_getChartSettings();
    if (!settings) return null;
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
    applySettings(settings);
    pushState();
    return chartState();
  };

  commands.chartsView3d = function (changes) {
    return edit(function (settings) {
      var view = settings.getView3d();
      if (!view) return;
      if ('rotX' in changes) view.asc_setRotX(changes.rotX);
      if ('rotY' in changes) view.asc_setRotY(changes.rotY);
      if ('perspective' in changes) view.asc_setPerspective(changes.perspective);
      if ('rightAngle' in changes) view.asc_setRightAngleAxes(!!changes.rightAngle);
      if ('depth' in changes) view.asc_setDepth(changes.depth);
      if ('height' in changes) view.asc_setHeight(changes.height);
      settings.setView3d(view);
    });
  };

  commands.chartsAxes = function () {
    var settings = selectedChart() && api.asc_getChartSettings();
    if (!settings) return null;
    return {vertical: (settings.getVertAxesProps() || []).map(Core.readAxis), horizontal: (settings.getHorAxesProps() || []).map(Core.readAxis)};
  };

  commands.chartsAxesApply = function (changes) {
    var settings = selectedChart() && api.asc_getChartSettings();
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
    applySettings(settings);
    pushState();
    return {ok: true, error: null};
  };

  var recommended = null;

  function chartWrapper() {
    if (names.wrapper) return names.wrapper;
    var existing = workbookCharts()[0];
    if (existing) return (names.wrapper = existing.constructor);
    Core.withoutHistory(function () {
      Core.guarded(function () {
        var made = Core.builder().CreateChart('bar', [[1, 2]], ['a'], ['x', 'y']);
        names.wrapper = made && made.constructor;
      });
    });
    return names.wrapper || null;
  }

  function previewImage(space, width, height) {
    var div = document.createElement('div');
    div.id = 'docs-chart-preview';
    div.style.cssText = 'position:fixed;left:-10000px;top:0;width:' + width + 'px;height:' + height + 'px';
    document.body.appendChild(div);
    try {
      space.updateView(div.id);
      var canvas = div.querySelector('canvas');
      return canvas ? canvas.toDataURL('image/png') : '';
    } finally {
      div.remove();
    }
  }

  commands.chartsRecommended = function () {
    var data = Core.guarded(function () {
      return api.asc_getRecommendedChartData();
    }, null);
    recommended = {};
    if (!data) return {replace: false, items: []};
    var Wrapper = chartWrapper();
    var list = [];
    Object.keys(data).forEach(function (key) {
      var space = Array.isArray(data[key]) ? data[key][0] : null;
      if (!space || isNaN(parseInt(key, 10))) return;
      var image = function () {
        return previewImage(space, 320, 200);
      };
      Core.guarded(image, '');
      if (Wrapper) Core.withoutHistory(function () {
        Core.guarded(function () {
          charts.modernize(new Wrapper(space), {recorded: true});
        });
      });
      recommended[key] = space;
      list.push({type: Number(key), image: Core.guarded(image, '')});
    });
    return {replace: !!selectedChart(), items: list};
  };

  commands.chartsRecommendedInsert = function (type) {
    var space = recommended && recommended[String(type)];
    if (!space) return {ok: false, error: 'NoChart'};
    recommended = null;
    Core.inAction(function () {
      api.asc_addChartSpace(space);
      var chart = selectedChart();
      if (chart) look(chart);
      return true;
    });
    pushState();
    return selectedChart() ? {ok: true, error: null} : {ok: false, error: 'ProtectedRange'};
  };

  var combo = null;

  function comboSeries(space) {
    return (space.asc_getSeries() || []).slice().sort(function (a, b) {
      return a.asc_getOrder() - b.asc_getOrder();
    });
  }

  function comboState() {
    if (!combo) return null;
    return {
      image: Core.guarded(function () {
        return previewImage(combo.space, 320, 200);
      }, ''),
      series: comboSeries(combo.space).map(function (one) {
        return {name: Core.read(one, 'asc_getSeriesName'), type: one.asc_getChartType(), secondary: !!one.asc_getIsSecondaryAxis(), canSecondary: !!one.asc_canChangeAxisType()};
      }),
    };
  }

  commands.chartsComboStart = function () {
    combo = null;
    var apiChart = selectedChart();
    var props = elements();
    if (!apiChart || !props) return null;
    var data = Core.guarded(function () {
      return api.asc_getChartData(props.getType());
    }, null);
    if (!Array.isArray(data) || !data[0]) return null;
    combo = {space: data[0], chart: apiChart, snapshot: charts.snapshot(apiChart)};
    return comboState();
  };

  commands.chartsComboSeries = function (index, change) {
    if (!combo) return {ok: false, error: 'NotEditing'};
    var one = comboSeries(combo.space)[index];
    if (!one) return {ok: false, error: 'NoSeries'};
    var code = false;
    var Wrapper = chartWrapper();
    Core.withoutHistory(function () {
      code = Core.guarded(function () {
        return 'type' in change ? one.asc_TryChangeChartType(change.type) : one.asc_TryChangeAxisType(!!change.secondary);
      }, false);
      if (ok(code) && Wrapper) Core.guarded(function () {
        charts.modernize(new Wrapper(combo.space), {recorded: true, keep: true, colors: combo.snapshot && combo.snapshot.colors});
      });
    });
    return {ok: ok(code), error: ok(code) ? null : errorName(code), state: comboState()};
  };

  commands.chartsComboEnd = function (apply) {
    var session = combo;
    combo = null;
    if (!session || !apply) return !!session;
    Core.inAction(function () {
      api.asc_addChartSpace(session.space);
      var chart = selectedChart() || session.chart;
      if (chart) charts.restyle(chart, session.snapshot);
      return true;
    });
    pushState();
    return true;
  };

  commands.chartsImage = function (changes) {
    var props = new Asc.asc_CImgProperty();
    if ('width' in changes) props.asc_putWidth(changes.width);
    if ('height' in changes) props.asc_putHeight(changes.height);
    if ('lockAspect' in changes) props.asc_putLockAspect(!!changes.lockAspect);
    if ('anchor' in changes) props.asc_putAnchor(changes.anchor);
    if ('altTitle' in changes) props.asc_putTitle(changes.altTitle);
    if ('altDescription' in changes) props.asc_putDescription(changes.altDescription);
    if ('style' in changes) {
      var chart = elements();
      if (chart) {
        chart.putStyle(changes.style);
        props.asc_putChartProperties(chart);
      }
    }
    api.asc_setGraphicObjectProps(props);
    pushState();
    return chartState();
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
    Core.emit('cell:charts:styles', (styles || []).map(function (item) {
      return {name: item.asc_getName(), image: item.asc_getImage()};
    }));
  });

  function sparklineInfo() {
    var info = api.asc_getCellInfo();
    return info && info.asc_getSparklineInfo ? info.asc_getSparklineInfo() : null;
  }

  function sparklineState(group) {
    if (!group) return null;
    var styles = group.asc_getStyles ? group.asc_getStyles() : [];
    var color = function (name) {
      return hexOf(group['asc_getColor' + name] && group['asc_getColor' + name]());
    };
    return {
      id: group.asc_getId(),
      type: group.asc_getType(),
      lineWeight: group.asc_getLineWeight(),
      high: !!group.asc_getHighPoint(),
      low: !!group.asc_getLowPoint(),
      first: !!group.asc_getFirstPoint(),
      last: !!group.asc_getLastPoint(),
      negative: !!group.asc_getNegativePoint(),
      markers: !!group.asc_getMarkersPoint(),
      colors: {series: color('Series'), high: color('High'), low: color('Low'), first: color('First'), last: color('Last'), negative: color('Negative'), markers: color('Markers')},
      empty: group.asc_getDisplayEmpty(),
      hidden: !!group.asc_getDisplayHidden(),
      axis: !!group.asc_getDisplayXAxis(),
      rightToLeft: !!group.asc_getRightToLeft(),
      minAxis: group.asc_getMinAxisType(),
      maxAxis: group.asc_getMaxAxisType(),
      manualMin: group.asc_getManualMin(),
      manualMax: group.asc_getManualMax(),
      styles: Array.isArray(styles) ? styles.slice(0, -1) : [],
      style: Array.isArray(styles) && styles.length ? styles[styles.length - 1] : -1,
    };
  }

  commands.sparklineState = function () {
    return sparklineState(sparklineInfo());
  };

  commands.sparklineDefaults = function () {
    var range = api.asc_getActiveRangeStr(Asc.referenceType.A) || '';
    return /:/.test(range) ? {source: range, destination: ''} : {source: '', destination: range};
  };

  commands.sparklineCheck = function (source, destination) {
    var a = source ? api.asc_checkDataRange(Asc.c_oAscSelectionDialogType.Chart, source, false) : Asc.c_oAscError.ID.DataRangeError;
    var b = destination ? api.asc_checkDataRange(Asc.c_oAscSelectionDialogType.FormatTable, destination, false) : Asc.c_oAscError.ID.DataRangeError;
    return {source: ok(a) ? null : errorName(a), destination: ok(b) ? null : errorName(b)};
  };

  commands.sparklineAdd = function (type, source, destination) {
    var check = commands.sparklineCheck(source, destination);
    if (check.source || check.destination) return {ok: false, error: check.source || check.destination};
    var failed = null;
    var listen = function (id) {
      failed = errorName(id);
    };
    api.asc_registerCallback('asc_onError', listen);
    try {
      Core.inAction(function () {
        api.asc_addSparklineGroup(type, source, destination);
        if (!failed) paintSparklines(destination);
        return true;
      });
    } finally {
      api.asc_unregisterCallback('asc_onError', listen);
    }
    return {ok: !failed, error: failed};
  };

  function paintSparklines(destination) {
    Core.guarded(function () {
      api.asc_findCell(String(destination).split(':')[0]);
      var group = sparklineInfo();
      if (!group) return;
      var colors = Core.palette();
      var props = new Asc.sparklineGroup();
      props.asc_setColorSeries(Core.ascColor(colors[0]));
      props.asc_setColorMarkers(Core.ascColor(colors[0]));
      props.asc_setColorNegative(Core.ascColor(colors[2 % colors.length]));
      props.asc_setColorHigh(Core.ascColor(colors[3 % colors.length]));
      props.asc_setColorLow(Core.ascColor(colors[4 % colors.length]));
      props.asc_setColorFirst(Core.ascColor(colors[1 % colors.length]));
      props.asc_setColorLast(Core.ascColor(colors[5 % colors.length]));
      api.asc_setSparklineGroup(group.asc_getId(), props);
    });
  }

  var SPARKLINE_SETTERS = {
    type: 'asc_setType',
    style: 'asc_setStyle',
    lineWeight: 'asc_setLineWeight',
    high: 'asc_setHighPoint',
    low: 'asc_setLowPoint',
    first: 'asc_setFirstPoint',
    last: 'asc_setLastPoint',
    negative: 'asc_setNegativePoint',
    markers: 'asc_setMarkersPoint',
    empty: 'asc_setDisplayEmpty',
    hidden: 'asc_setDisplayHidden',
    axis: 'asc_setDisplayXAxis',
    rightToLeft: 'asc_setRightToLeft',
    minAxis: 'asc_setMinAxisType',
    maxAxis: 'asc_setMaxAxisType',
    manualMin: 'asc_setManualMin',
    manualMax: 'asc_setManualMax',
  };

  var SPARKLINE_COLORS = {series: 'Series', high: 'High', low: 'Low', first: 'First', last: 'Last', negative: 'Negative', markers: 'Markers'};

  commands.sparklineApply = function (changes) {
    var group = sparklineInfo();
    if (!group) return null;
    var props = new Asc.sparklineGroup();
    Object.keys(changes).forEach(function (key) {
      if (SPARKLINE_SETTERS[key]) props[SPARKLINE_SETTERS[key]](changes[key]);
    });
    Object.keys(changes.colors || {}).forEach(function (key) {
      var hex = changes.colors[key];
      if (!SPARKLINE_COLORS[key] || !hex) return;
      if (key !== 'series' && SPARKLINE_SETTERS[key]) props[SPARKLINE_SETTERS[key]](true);
      props['asc_setColor' + SPARKLINE_COLORS[key]](Core.ascColor(hex));
    });
    api.asc_setSparklineGroup(group.asc_getId(), props);
    return sparklineState(sparklineInfo());
  };

  commands.sparklineClear = function () {
    api.asc_emptyCells(Asc.c_oAscCleanOptions.Sparklines | Asc.c_oAscCleanOptions.SparklineGroups, false);
    return true;
  };

  var TRACK = /^(#939393|rgb\(147,147,147\))$/i;
  var TRACK_COLOUR = 'rgb(86, 225, 108)';

  function tintTracks() {
    var canvas = document.getElementById('ws-canvas-graphic-overlay');
    if (!canvas || names.tinted === canvas) return;
    var stroke = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, 'strokeStyle');
    var context = canvas.getContext('2d');
    Object.defineProperty(context, 'strokeStyle', {
      configurable: true,
      get: function () {
        return stroke.get.call(this);
      },
      set: function (value) {
        stroke.set.call(this, value);
        var current = stroke.get.call(this);
        if (typeof current === 'string' && TRACK.test(current.replace(/\s+/g, ''))) stroke.set.call(this, TRACK_COLOUR);
      },
    });
    names.tinted = canvas;
  }

  function canvasBox() {
    var canvas = document.getElementById('ws-canvas');
    return canvas ? canvas.getBoundingClientRect() : null;
  }

  // A selected drawing's coordinates are in the canvas's device pixels.
  function drawingRatio() {
    var canvas = document.getElementById('ws-canvas');
    return (canvas && canvas.clientWidth && canvas.width / canvas.clientWidth) || 1;
  }

  function frameState() {
    var apiChart = selectedChart();
    var m = apiChart && Core.model(apiChart);
    if (!m) return null;
    if (!charts.titleSelected(m)) return {titleSelected: false};
    var origin = api.asc_getActiveCellCoord();
    var canvas = canvasBox();
    var size = Core.extentOf(m.space);
    var title = m.chart.title;
    var titleSize = Core.extentOf(title);
    if (!origin || !canvas || !size || !titleSize) return {titleSelected: false};
    var scale = (api.asc_getZoom() * CSS_PPI) / MM_PER_INCH;
    var ratio = drawingRatio();
    var left = canvas.left + origin.asc_getX() / ratio;
    var top = canvas.top + origin.asc_getY() / ratio;
    var box = function (x, y, w, h) {
      return {left: left + x * scale, top: top + y * scale, right: left + (x + w) * scale, bottom: top + (y + h) * scale};
    };
    return {titleSelected: true, title: Core.titleText(apiChart), titleRect: box(title.x, title.y, titleSize.w, titleSize.h), chartRect: box(0, 0, size.w, size.h)};
  }

  var frameSent = '';
  var stateSent = '';
  var queued = false;

  function selectionSummary() {
    if (picking) return {selected: true, picking: true};
    var image = chartImage();
    if (!image) return {selected: false, sparkline: !!sparklineInfo()};
    var chart = Core.guarded(selectedChart, null);
    return {selected: true, id: chart ? chart.GetInternalId() : null, locked: !!(image.asc_getLocked && image.asc_getLocked())};
  }

  function flush() {
    queued = false;
    if (!ready) return;
    tintTracks();
    var frame = picking ? null : Core.guarded(frameState, null);
    var key = JSON.stringify(frame);
    if (key !== frameSent) {
      frameSent = key;
      Core.emit('docs:charts:frame', frame);
    }
    var summary = Core.guarded(selectionSummary, {selected: false});
    var state = JSON.stringify(summary);
    if (state !== stateSent) {
      stateSent = state;
      Core.emit('cell:charts:selection', summary);
    }
  }

  function pushFrame() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(flush);
  }

  function pushState() {
    stateSent = '';
    pushFrame();
    Core.emit('cell:charts:changed', Date.now());
  }

  ['asc_onSelectionChanged', 'asc_onZoomChanged', 'asc_onActiveSheetChanged', 'asc_onSheetsChanged'].forEach(function (name) {
    api.asc_registerCallback(name, pushFrame);
  });
  window.addEventListener('wheel', pushFrame, {passive: true});
  window.addEventListener('resize', pushFrame);
  window.addEventListener('mouseup', pushFrame);

  commands.chartsFrame = frameState;

  function workbookCharts() {
    var B = Core.builder();
    var sheets = typeof B.GetSheets === 'function' ? B.GetSheets() : [sheet()];
    return sheets.reduce(function (list, one) {
      return list.concat(one.GetAllCharts ? one.GetAllCharts() : []);
    }, []);
  }

  function redrawCharts() {
    Core.inAction(function () {
      return true;
    });
  }

  api.asc_registerCallback('asc_onDocumentContentReady', function () {
    ready = true;
    tintTracks();
    try {
      if (charts.modernizeAll(workbookCharts())) {
        redrawCharts();
        setTimeout(function () {
          if (Core.guarded(charts.finishOpen, 0)) redrawCharts();
        }, 0);
      }
    } catch (error) {
      warn('open', String(error && error.message));
    }
    pushFrame();
  });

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
    isEngineDefault: function (apiChart) {
      var m = Core.model(apiChart);
      return !!m && Core.isEngineDefault(m, Core.chartKind(apiChart));
    },
    inAction: Core.inAction,
    workbookCharts: workbookCharts,
  };
})();
