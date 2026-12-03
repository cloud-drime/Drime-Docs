/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: chart look and chart
 * model shared by the document and spreadsheet engines, applied from
 * outside the engine's files.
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

  var FALLBACK_PALETTE = ['#05AB58', '#A072E6', '#C83063', '#3656EE', '#DE6907', '#209FBC'];
  var GRID = '#E5E5E5';
  var SEPARATOR = '#FFFFFF';
  var EMU_PER_PT = 12700;
  var EMU_PER_MM = 36000;
  var TITLE_SIZE = 12;
  var LABEL_SIZE = 9;
  var SMALL_MM = 90;
  var NARROW_MM = 110;
  var MIN_HEIGHT_MM = 46;
  var MAX_HEIGHT_MM = 89;
  var GAP_WIDTH = 60;
  var OVERLAP = -12;
  var LINE_PT = 2.25;
  var GRID_PT = 0.75;
  var BORDER_PT = 0.75;
  var SLICE_PT = 1.5;
  var MARKER_RING_PT = 1.25;
  var AREA_LINE_PT = 1.5;
  var AREA_TRANSPARENCY = 0.45;
  var DEFAULT_TITLE = 'Chart title';
  var DEFAULT_GAPS = [150, 219];
  var DEFAULT_OVERLAPS = [-27, 100, 0];
  var SCATTER_GETTERS = {asc_getValues: 'asc_getYValues', asc_getCatValues: 'asc_getXValues'};

  var status = {look: 'pending', open: 'pending', title: 'pending'};
  var names = {};

  function warn(area, reason) {
    if (status[area] && status[area].indexOf('skipped') === 0) return;
    status[area] = 'skipped: ' + reason;
    if (window.console) console.warn('[docs-charts] ' + area + ': ' + reason);
  }

  function palette() {
    var chosen = window.DocsPalette && window.DocsPalette.chart;
    return Array.isArray(chosen) && chosen.length ? chosen : FALLBACK_PALETTE;
  }

  function ink() {
    var p = window.DocsPalette || {};
    var dark = rgb(p.dark2 || '#545454');
    var muted = rgb(p.muted || '#737373');
    return {
      title: toHex.apply(null, dark.map(function (v, i) {
        return Math.round(v + (muted[i] - v) * 0.6);
      })),
      label: p.muted || '#737373',
    };
  }

  function builder() {
    return api.getJsApi();
  }

  function rgb(hex) {
    var n = parseInt(String(hex).replace('#', ''), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function toHex(r, g, b) {
    return '#' + [r, g, b].map(function (v) {
      return ('0' + (v & 255).toString(16)).slice(-2);
    }).join('');
  }

  function solid(hex) {
    var B = builder();
    var c = rgb(hex);
    return B.CreateSolidFill(B.CreateRGBColor(c[0], c[1], c[2]));
  }

  function stroke(pt, hex, dash) {
    return builder().CreateStroke(Math.round(pt * EMU_PER_PT), solid(hex), dash);
  }

  function noStroke() {
    var B = builder();
    return B.CreateStroke(0, B.CreateNoFill());
  }

  function ascColor(hex) {
    var c = rgb(hex);
    var color = new Asc.asc_CColor();
    color.put_type(Asc.c_oAscColor.COLOR_TYPE_SRGB);
    color.put_r(c[0]);
    color.put_g(c[1]);
    color.put_b(c[2]);
    color.put_a(255);
    return color;
  }

  function ownValues(object) {
    return Object.keys(object).map(function (k) {
      return object[k];
    });
  }

  function inner(wrapper) {
    return ownValues(wrapper).find(function (v) {
      return v && typeof v === 'object';
    }) || null;
  }

  function classes() {
    if (!names.classes) names.classes = {fill: inner(solid('#000000')).constructor, line: inner(stroke(1, '#000000')).constructor};
    return names.classes;
  }

  function arraysOf(object) {
    return ownValues(object).filter(function (v) {
      return Array.isArray(v) && v.length && v[0] && typeof v[0] === 'object';
    });
  }

  function spaceOf(apiChart) {
    return ownValues(apiChart).find(function (v) {
      return v && typeof v === 'object' && v.selection && typeof v.selection === 'object';
    }) || null;
  }

  function chartOf(space) {
    return ownValues(space).find(function (v) {
      return v && typeof v === 'object' && v !== space.parent && 'title' in v && 'floor' in v;
    }) || null;
  }

  function plotOf(chart) {
    return ownValues(chart).find(function (v) {
      return v && typeof v === 'object' && v !== chart.parent && 'layout' in v && arraysOf(v).some(function (list) {
        return list[0].parent === v;
      });
    }) || null;
  }

  function isSeries(v) {
    return !!v && typeof v === 'object' && typeof v.order === 'number' && !!v.parent && typeof v.parent === 'object' && !('order' in v.parent);
  }

  function seriesOf(group) {
    return arraysOf(group).find(function (list) {
      return isSeries(list[0]);
    }) || [];
  }

  function groupsOf(plot) {
    return arraysOf(plot).find(function (list) {
      return list[0].parent === plot && seriesOf(list[0]).length;
    }) || [];
  }

  function axesOf(plot) {
    var isAxis = function (v) {
      return !!v && typeof v === 'object' && !Array.isArray(v) && 'scale' in v && 'title' in v;
    };
    var list = arraysOf(plot).find(function (one) {
      return isAxis(one[0]);
    });
    return list || ownValues(plot).filter(isAxis);
  }

  function legendOf(chart, plot) {
    return ownValues(chart).find(function (v) {
      return v && typeof v === 'object' && v !== chart.parent && v !== plot && v !== chart.title && 'layout' in v && 'align' in v;
    }) || null;
  }

  function manualLayout(layout) {
    return !!layout && ['x', 'y', 'w'].some(function (k) {
      return typeof layout[k] === 'number';
    });
  }

  function autoLayout(m) {
    [m.plot, legendOf(m.chart, m.plot), m.chart.title].forEach(function (part) {
      if (part && manualLayout(part.layout)) setField(part, 'layout', null);
    });
  }

  var textScale = 1;

  function sizes(apiChart) {
    var small = apiChart.GetWidth() / EMU_PER_MM < SMALL_MM;
    return {title: Math.round((small ? TITLE_SIZE - 1 : TITLE_SIZE) * textScale), label: Math.round((small ? LABEL_SIZE - 1 : LABEL_SIZE) * textScale)};
  }

  function learnSpPrKey(m) {
    if (names.spPr) return names.spPr;
    var c = classes();
    var paints = function (object) {
      return ownValues(object).some(function (v) {
        return v instanceof c.fill || v instanceof c.line;
      });
    };
    var shared = Object.keys(m.space).filter(function (k) {
      var a = m.space[k];
      var b = m.plot[k];
      return k !== 'parent' && a && b && typeof a === 'object' && a.constructor !== Object && a.constructor === b.constructor && !(a instanceof c.fill) && !(a instanceof c.line);
    });
    if (shared.length > 1) {
      shared = shared.filter(function (k) {
        return (paints(m.space[k]) || paints(m.plot[k])) && !!setterFor(m.space, k);
      });
    }
    if (shared.length === 1) {
      names.spPr = shared[0];
      names.spPrClass = m.space[shared[0]].constructor;
    } else {
      warn('look', 'no shape properties');
    }
    return names.spPr;
  }

  function learnExtents(apiChart, space) {
    if (names.extents) return names.extents;
    var width = apiChart.GetWidth() / EMU_PER_MM;
    var height = apiChart.GetHeight() / EMU_PER_MM;
    if (!(width > 0 && height > 0)) return null;
    var near = function (value) {
      return Object.keys(space).filter(function (k) {
        return typeof space[k] === 'number' && Math.abs(space[k] - value) < 0.05;
      });
    };
    var w = near(width).filter(function (k) {
      return k !== 'x' && k !== 'y';
    });
    var h = near(height).filter(function (k) {
      return k !== 'x' && k !== 'y' && w.indexOf(k) < 0;
    });
    var keys = Object.keys(space);
    var pick = function (list) {
      return list.sort(function (a, b) {
        return keys.indexOf(a) - keys.indexOf(b);
      })[0];
    };
    if (w.length && h.length) names.extents = {w: pick(w), h: pick(h)};
    return names.extents || null;
  }

  function model(apiChart) {
    var space = spaceOf(apiChart);
    var chart = space && chartOf(space);
    var plot = chart && plotOf(chart);
    if (!plot) return null;
    var m = {space: space, chart: chart, plot: plot, groups: groupsOf(plot), axes: axesOf(plot)};
    learnSpPrKey(m);
    learnExtents(apiChart, space);
    return m;
  }

  function extentOf(object) {
    var keys = names.extents;
    return keys ? {w: object[keys.w], h: object[keys.h]} : null;
  }

  function allSeries(m) {
    return m.groups.reduce(function (out, group) {
      return out.concat(seriesOf(group));
    }, []);
  }

  function setterFor(object, key) {
    var memo = 'set:' + key;
    var cache = names[memo] || (names[memo] = new Map());
    var proto = Object.getPrototypeOf(object);
    if (cache.has(proto)) return cache.get(proto);
    var pattern = new RegExp('^function\\s*[\\w$]*\\(([\\w$]+)\\)\\{[\\s\\S]*History[\\s\\S]*this\\.' + key.replace(/\$/g, '\\$') + '=\\1(?![\\w$.])');
    var found = null;
    for (var p = proto; p && p !== Object.prototype && !found; p = Object.getPrototypeOf(p)) {
      found = Object.getOwnPropertyNames(p).find(function (name) {
        var descriptor = Object.getOwnPropertyDescriptor(p, name);
        if (!descriptor || typeof descriptor.value !== 'function' || descriptor.value.length !== 1) return false;
        var source = Function.prototype.toString.call(descriptor.value);
        return source.length < 400 && pattern.test(source);
      }) || null;
    }
    cache.set(proto, found);
    return found;
  }

  var capture = null;

  function setField(object, key, value) {
    var setter = setterFor(object, key);
    if (!setter) return false;
    if (capture) capture.push({object: object, key: key, value: object[key]});
    object[setter](value);
    return true;
  }

  function historySwitch() {
    if (names.history !== undefined) return names.history;
    names.history = null;
    var history = AscCommon.History;
    var proto = Object.getPrototypeOf(history);
    var canAdd = Object.getOwnPropertyNames(proto).find(function (name) {
      return typeof proto[name] === 'function' && /^function\s*\(\)\{return 0===this\.[\w$]+&&0<=this\.[\w$]+\}$/.test(String(proto[name]));
    });
    var counter = canAdd && /return 0===this\.([\w$]+)/.exec(String(proto[canAdd]));
    if (counter && typeof history[counter[1]] === 'number') names.history = counter[1];
    else warn('open', 'no history switch');
    return names.history;
  }

  function withoutHistory(fn) {
    var counter = historySwitch();
    if (!counter) return false;
    var history = AscCommon.History;
    history[counter]++;
    try {
      fn();
    } finally {
      history[counter]--;
    }
    return true;
  }

  function guarded(fn, fallback) {
    var counter = historySwitch();
    var depth = counter ? AscCommon.History[counter] : 0;
    try {
      return fn();
    } catch (error) {
      if (counter) AscCommon.History[counter] = depth;
      return fallback;
    }
  }

  var beforeAction = [];

  function inAction(fn) {
    host.pendingChart = function () {
      beforeAction.forEach(function (hook) {
        guarded(hook);
      });
      return fn();
    };
    try {
      return api.native_callCommand('function(){return DocsBridge.pendingChart();}', '{}');
    } finally {
      host.pendingChart = null;
    }
  }

  function kindOf(type) {
    if (/^(pie|doughnut)/.test(type)) return 'round';
    if (/^(bar|horizontalBar)/.test(type)) return /3D/.test(type) ? 'bar3d' : 'bar';
    if (/^line/.test(type)) return 'line';
    if (/^scatter/.test(type)) return 'scatter';
    if (/^area/.test(type)) return 'area';
    if (/^radar/.test(type)) return 'radar';
    if (/^stock/.test(type)) return 'stock';
    return 'other';
  }

  function chartKind(apiChart) {
    return kindOf(apiChart.GetChartType());
  }

  function partKind(kind, series) {
    if (kind !== 'other') return kind;
    return series.parent && 'smooth' in series.parent ? 'line' : 'bar';
  }

  function isLineKind(kind) {
    return kind === 'line' || kind === 'scatter' || kind === 'radar';
  }

  function fillOf(object) {
    if (!object) return null;
    var Fill = classes().fill;
    return ownValues(object).find(function (v) {
      return v instanceof Fill;
    }) || null;
  }

  function lineOf(object) {
    if (!object) return null;
    var Line = classes().line;
    return ownValues(object).find(function (v) {
      return v instanceof Line;
    }) || null;
  }

  function spPrOf(object) {
    return names.spPr && object ? object[names.spPr] || null : null;
  }

  function colorOf(uni) {
    var color = uni && uni.fill && uni.fill.color && uni.fill.color.color;
    if (!color) return null;
    if (typeof color.id === 'number') return {scheme: color.id};
    var rgba = color.RGBA && ownValues(color.RGBA);
    return rgba && rgba.length >= 3 ? {hex: toHex(rgba[0], rgba[1], rgba[2])} : null;
  }

  function explicitColor(paint) {
    return paint && paint.hex ? paint.hex : null;
  }

  function idxOf(series, index) {
    return typeof series.asc_getIdx === 'function' ? series.asc_getIdx() : index;
  }

  function clearOutline(apiChart, space) {
    var probe = noStroke();
    var ln = inner(probe);
    if (!apiChart.SetOutLine(probe)) return false;
    if (!names.spPr) {
      names.spPr = Object.keys(space).find(function (k) {
        var v = space[k];
        return v && typeof v === 'object' && ownValues(v).indexOf(ln) >= 0;
      }) || null;
      if (names.spPr) names.spPrClass = space[names.spPr].constructor;
    }
    return !!names.spPr;
  }

  function pointsOf(series) {
    return arraysOf(series).find(function (list) {
      return list[0].parent === series && names.spPr in list[0] && !isSeries(list[0]);
    }) || [];
  }

  function isEngineDefault(m, kind) {
    var paints = allSeries(m).map(function (series) {
      var sp = spPrOf(series);
      return isLineKind(kind) ? colorOf(fillOf(lineOf(sp))) : colorOf(fillOf(sp));
    });
    if (!paints.length || paints.some(explicitColor)) return false;
    if (kind !== 'round') return true;
    return !pointsOf(allSeries(m)[0]).some(function (point) {
      return explicitColor(colorOf(fillOf(spPrOf(point))));
    });
  }

  function numericSetters(object, values) {
    return Object.keys(object).filter(function (k) {
      return typeof object[k] === 'number' && values.indexOf(object[k]) >= 0 && setterFor(object, k);
    });
  }

  function styleBars(m) {
    m.groups.forEach(function (group) {
      var gaps = numericSetters(group, DEFAULT_GAPS);
      var overlaps = numericSetters(group, DEFAULT_OVERLAPS).filter(function (k) {
        return gaps.indexOf(k) < 0;
      });
      if (gaps.length === 1) setField(group, gaps[0], GAP_WIDTH);
      if (overlaps.length === 1 && group[overlaps[0]] === -27) setField(group, overlaps[0], OVERLAP);
    });
  }

  function styleSmooth(m) {
    m.groups.concat(allSeries(m)).forEach(function (object) {
      if (object.smooth === false) setField(object, 'smooth', true);
    });
  }

  function hasGridlines(axis) {
    var SpPr = names.spPrClass;
    return !!SpPr && Object.keys(axis).some(function (k) {
      return k !== names.spPr && axis[k] instanceof SpPr;
    });
  }

  function dashGridlines(m) {
    var SpPr = names.spPrClass;
    var line = classes().line;
    if (!SpPr) return;
    m.axes.forEach(function (axis) {
      Object.keys(axis).forEach(function (k) {
        var grid = axis[k];
        if (k === names.spPr || !(grid instanceof SpPr)) return;
        var key = names.lnKey || (names.lnKey = Object.keys(grid).find(function (g) {
          return grid[g] instanceof line;
        }));
        if (key) setField(grid, key, inner(stroke(GRID_PT, GRID, 'dash')));
      });
    });
  }

  function styleAxes(apiChart, m, kind, recorded) {
    apiChart.SetHorAxisMajorTickMark('none');
    apiChart.SetHorAxisMinorTickMark('none');
    apiChart.SetVertAxisMajorTickMark('none');
    apiChart.SetVertAxisMinorTickMark('none');
    var grid = function () {
      return stroke(GRID_PT, GRID, 'dash');
    };
    var horizontal = kind === 'bar' && /^horizontalBar/.test(apiChart.GetChartType());
    if (recorded || m.axes.some(hasGridlines)) {
      if (horizontal) apiChart.SetMajorVerticalGridlines(grid());
      else apiChart.SetMajorHorizontalGridlines(grid());
      if (kind === 'scatter' && recorded) apiChart.SetMajorVerticalGridlines(grid());
    }
    dashGridlines(model(apiChart) || m);
    if (recorded) {
      apiChart.SetHorAxisLabelsFontSize(sizes(apiChart).label * 2);
      apiChart.SetVertAxisLabelsFontSize(sizes(apiChart).label * 2);
    }
  }

  function valueCount(series) {
    var values = read(series, 'asc_getValuesArr');
    return Array.isArray(values) ? values.length : pointsOf(series).length;
  }

  function styleSeries(apiChart, m, kind, recorded, chosen) {
    if (kind === 'stock') return;
    var fallback = palette();
    var series = allSeries(m);
    var keyed = !!chosen && !Array.isArray(chosen) && series.every(function (one, index) {
      return !!chosen.byIdx[idxOf(one, index)];
    });
    var ordered = chosen && (Array.isArray(chosen) ? chosen : chosen.order);
    var colors = ordered && ordered.length ? ordered : fallback;
    series.forEach(function (one, index) {
      var idx = idxOf(one, index);
      var color = (keyed ? chosen.byIdx[idx] : colors[index % colors.length]) || fallback[index % fallback.length];
      var part = partKind(kind, one);
      if (!recorded && !spPrOf(one)) return;
      if (isLineKind(part)) {
        var lineless = part === 'scatter' && !/Line|Smooth/.test(apiChart.GetChartType());
        apiChart.SetSeriesOutLine(lineless ? noStroke() : stroke(LINE_PT, color), idx, false);
        if (recorded) {
          apiChart.SetMarkerFill(solid(color), idx, 0, true);
          apiChart.SetMarkerOutLine(stroke(MARKER_RING_PT, SEPARATOR), idx, 0, true);
        }
      } else if (part === 'area') {
        var fill = solid(color);
        if (!/Stacked/.test(apiChart.GetChartType())) fill.SetTransparent(AREA_TRANSPARENCY);
        apiChart.SetSeriesFill(fill, idx, false);
        apiChart.SetSeriesOutLine(stroke(AREA_LINE_PT, color), idx, false);
      } else if (part !== 'round') {
        apiChart.SetSeriesFill(solid(color), idx, false);
        apiChart.SetSeriesOutLine(noStroke(), idx, false);
      }
    });
    if (kind !== 'round') return;
    series.forEach(function (one, index) {
      var points = pointsOf(one);
      var count = recorded ? valueCount(one) : points.length;
      for (var point = 0; point < count; point++) {
        if (!recorded && !spPrOf(points[point])) continue;
        apiChart.SetDataPointFill(solid(colors[point % colors.length] || fallback[point % fallback.length]), idxOf(one, index), point, false);
        apiChart.SetDataPointOutLine(stroke(SLICE_PT, SEPARATOR), idxOf(one, index), point, false);
      }
    });
  }

  function withTitleSelected(m, fn) {
    var selection = m.space.selection;
    var was = selection.title;
    selection.title = m.chart.title;
    try {
      return fn();
    } finally {
      selection.title = was;
    }
  }

  function dispatcher() {
    if (names.send === undefined) {
      var match = /this\.([\w$]+)\("asc_onBold"/.exec(String(api.sync_BoldCallBack));
      names.send = match ? match[1] : null;
      if (!names.send) warn('title', 'no event dispatcher');
    }
    return names.send;
  }

  function silently(fn) {
    var key = dispatcher();
    var heard = {};
    if (!key) return heard;
    var own = Object.prototype.hasOwnProperty.call(api, key);
    var send = api[key];
    api[key] = function (name) {
      heard[name] = Array.prototype.slice.call(arguments, 1);
    };
    try {
      fn();
    } finally {
      if (own) api[key] = send;
      else delete api[key];
    }
    return heard;
  }

  function editorTitleFormat(m) {
    if (!m.chart.title) return null;
    var heard = silently(function () {
      withTitleSelected(m, function () {
        api.UpdateInterfaceState();
      });
    });
    var arg = function (name) {
      return heard[name] ? heard[name][0] : undefined;
    };
    var family = arg('asc_onFontFamily');
    var color = arg('asc_onTextColor');
    return {
      font: family && family.get_Name ? family.get_Name() : null,
      size: typeof arg('asc_onFontSize') === 'number' ? arg('asc_onFontSize') : null,
      bold: !!arg('asc_onBold'),
      italic: !!arg('asc_onItalic'),
      underline: !!arg('asc_onUnderline'),
      color: color && typeof color.get_r === 'function' && !(color.get_auto && color.get_auto()) ? toHex(color.get_r(), color.get_g(), color.get_b()) : null,
    };
  }

  var editorText = {
    color: function (color) {
      api.put_TextColor(color);
    },
    size: function (size) {
      api.put_TextPrFontSize(size);
    },
    font: function (font) {
      api.put_TextPrFontName(font);
    },
    bold: function (on) {
      api.put_TextPrBold(on);
    },
    italic: function (on) {
      api.put_TextPrItalic(on);
    },
    underline: function (on) {
      api.put_TextPrUnderline(on);
    },
  };

  function read(series, getter) {
    var scatter = typeof series.asc_IsScatter === 'function' && series.asc_IsScatter();
    if (scatter && SCATTER_GETTERS[getter]) getter = SCATTER_GETTERS[getter];
    if (!scatter && /^asc_get[XY]Values$/.test(getter)) return null;
    if (typeof series[getter] !== 'function') return null;
    return guarded(function () {
      return series[getter]();
    }, null);
  }

  function reference(series, getters) {
    for (var i = 0; i < getters.length; i++) {
      var ref = read(series, getters[i]);
      if (typeof ref === 'string' && ref) return ref.replace(/^=/, '');
    }
    return null;
  }

  function swatchHost() {
    var swatch = document.getElementById('docs-chart-swatch');
    if (swatch) return swatch;
    swatch = document.createElement('div');
    swatch.id = 'docs-chart-swatch';
    swatch.style.cssText = 'position:fixed;left:-64px;top:0;width:12px;height:12px;pointer-events:none;';
    document.body.appendChild(swatch);
    return swatch;
  }

  function previewColor(series) {
    if (typeof series.asc_drawPreviewRect !== 'function') return null;
    var swatch = swatchHost();
    var drawn = guarded(function () {
      series.asc_drawPreviewRect(swatch.id);
      return true;
    }, false);
    var canvas = drawn && swatch.querySelector('canvas');
    if (!canvas || !canvas.width || !canvas.height) return null;
    var pixel = canvas.getContext('2d').getImageData(canvas.width >> 1, canvas.height >> 1, 1, 1).data;
    return pixel[3] ? toHex(pixel[0], pixel[1], pixel[2]) : null;
  }

  function seriesPaint(one, kind) {
    var sp = spPrOf(one);
    return explicitColor(isLineKind(partKind(kind, one)) ? colorOf(fillOf(lineOf(sp))) : colorOf(fillOf(sp)));
  }

  function seriesRows(m, kind, list) {
    var colors = palette();
    var series = list || allSeries(m);
    if (kind === 'round' && series.length) {
      var points = pointsOf(series[0]);
      var rows = [];
      for (var i = 0, count = valueCount(series[0]); i < count; i++) {
        rows.push({name: null, color: explicitColor(colorOf(fillOf(spPrOf(points[i])))) || colors[i % colors.length], range: null});
      }
      return rows;
    }
    return series.map(function (one) {
      var name = read(one, 'asc_getSeriesName');
      return {
        name: typeof name === 'string' ? name : null,
        color: seriesPaint(one, kind) || previewColor(one),
        range: reference(one, ['asc_getValues']),
      };
    });
  }

  function columnNumber(letters) {
    return letters.split('').reduce(function (n, c) {
      return n * 26 + c.charCodeAt(0) - 64;
    }, 0);
  }

  function columnLetters(n) {
    var out = '';
    for (; n > 0; n = Math.floor((n - 1) / 26)) out = String.fromCharCode(65 + ((n - 1) % 26)) + out;
    return out;
  }

  function dataRange(m) {
    var refs = [];
    allSeries(m).forEach(function (one) {
      ['asc_getName', 'asc_getValues', 'asc_getCatValues'].forEach(function (getter) {
        var ref = reference(one, [getter]);
        if (ref && /!/.test(ref)) refs.push(ref);
      });
    });
    var sheet = refs.length && /^=?(.+)!/.exec(refs[0]);
    var cells = refs.join(',').match(/\$?[A-Z]+\$?\d+/g) || [];
    if (!sheet || !cells.length) return null;
    var cols = cells.map(function (cell) {
      return columnNumber(cell.replace(/[$\d]/g, ''));
    });
    var rows = cells.map(function (cell) {
      return Number(cell.replace(/[^\d]/g, ''));
    });
    var corner = function (pick) {
      return columnLetters(pick.apply(null, cols)) + pick.apply(null, rows);
    };
    return sheet[1].replace(/^'|'$/g, '') + '!' + corner(Math.min) + ':' + corner(Math.max);
  }

  function titleText(apiChart) {
    var text = apiChart.GetTitle();
    return typeof text === 'string' ? text.replace(/[\r\n]+$/, '') : '';
  }

  function background(m) {
    return explicitColor(colorOf(fillOf(spPrOf(m.space))));
  }

  function border(m) {
    return explicitColor(colorOf(fillOf(lineOf(spPrOf(m.space)))));
  }

  function axisState(axes) {
    return (axes || []).map(function (axis) {
      return {show: !!axis.getShow(), title: axis.getLabel(), grid: axis.getGridlines(), type: axis.getAxisType()};
    });
  }

  function chartOptions(props, settings) {
    var view = settings && settings.getView3d && settings.getView3d();
    return {
      legend: props.getLegendPos(),
      title: props.getTitle(),
      labels: props.getDataLabelsPos(),
      showSeriesName: !!props.getShowSerName(),
      showCategoryName: !!props.getShowCatName(),
      showValue: !!props.getShowVal(),
      separator: props.getSeparator() || '',
      line: settings ? !!settings.getLine() : null,
      smooth: settings ? !!settings.getSmooth() : null,
      markers: settings ? !!settings.getShowMarker() : null,
      horizontal: axisState(props.getHorAxesProps && props.getHorAxesProps()),
      vertical: axisState(props.getVertAxesProps && props.getVertAxesProps()),
      trendline: props.getTrendlineType ? props.getTrendlineType() : null,
      forecast: props.getForecastForward ? props.getForecastForward() || 0 : 0,
      errorBars: props.getErrorBarsValueType ? props.getErrorBarsValueType() : null,
      table: props.getDataTable ? !!props.getDataTable() : null,
      style: props.getStyle(),
      view3d: view
        ? {rotX: view.asc_getRotX(), rotY: view.asc_getRotY(), rightAngle: !!view.asc_getRightAngleAxes(), perspective: view.asc_getPerspective(), depth: view.asc_getDepth(), height: view.asc_getHeight()}
        : null,
    };
  }

  function plain(value) {
    return value === null || value === undefined ? '' : String(value);
  }

  function readAxis(axis) {
    var fmt = axis.getNumFmt && axis.getNumFmt();
    var out = {
      show: !!axis.getShow(),
      majorTick: axis.getMajorTickMark(),
      minorTick: axis.getMinorTickMark(),
      labels: axis.getTickLabelsPos(),
      crossesRule: axis.getCrossesRule(),
      format: fmt ? {code: fmt.getFormatCode(), linked: !!fmt.getSourceLinked()} : null,
      radar: !!(axis.isRadarAxis && axis.isRadarAxis()),
    };
    if (axis.getAxisType() === Asc.c_oAscAxisType.val) {
      return Object.assign(out, {
        kind: 'value',
        minRule: axis.getMinValRule(),
        min: plain(axis.getMinVal()),
        maxRule: axis.getMaxValRule(),
        max: plain(axis.getMaxVal()),
        crosses: plain(axis.getCrossesVal()),
        units: axis.getDispUnitsRule(),
        majorUnitRule: axis.getMajorUnitRule ? axis.getMajorUnitRule() : null,
        majorUnit: axis.getMajorUnit ? axis.getMajorUnit() : null,
        minorUnitRule: axis.getMinorUnitRule ? axis.getMinorUnitRule() : null,
        minorUnit: axis.getMinorUnit ? axis.getMinorUnit() : null,
        reverse: !!axis.getInvertValOrder(),
        log: !!axis.getLogScale(),
        logBase: axis.getLogBase() || 10,
      });
    }
    return Object.assign(out, {
      kind: 'category',
      crosses: plain(axis.getCrosses()),
      position: axis.getLabelsPosition(),
      reverse: !!axis.getInvertCatOrder(),
      tickInterval: axis.getIntervalBetweenTick(),
      labelDistance: axis.getLabelsAxisDistance(),
      labelIntervalRule: axis.getIntervalBetweenLabelsRule(),
      labelInterval: axis.getIntervalBetweenLabels() || 1,
    });
  }

  function writeAxis(axis, c) {
    var has = function (key) {
      return Object.prototype.hasOwnProperty.call(c, key);
    };
    if (has('show')) axis.putShow(!!c.show);
    if (has('majorTick')) axis.putMajorTickMark(c.majorTick);
    if (has('minorTick')) axis.putMinorTickMark(c.minorTick);
    if (has('labels')) axis.putTickLabelsPos(c.labels);
    if (has('crossesRule')) axis.putCrossesRule(c.crossesRule);
    if (c.format) {
      var fmt = axis.getNumFmt();
      fmt.putSourceLinked(!!c.format.linked);
      fmt.putFormatCode(c.format.code || 'General');
    }
    if (axis.getAxisType() === Asc.c_oAscAxisType.val) {
      if (has('minRule')) axis.putMinValRule(c.minRule);
      if (c.minRule === Asc.c_oAscValAxisRule.fixed && axis.putMinVal(String(c.min)) === false) return 'min';
      if (has('maxRule')) axis.putMaxValRule(c.maxRule);
      if (c.maxRule === Asc.c_oAscValAxisRule.fixed && axis.putMaxVal(String(c.max)) === false) return 'max';
      if (c.crossesRule === Asc.c_oAscCrossesRule.value && axis.putCrossesVal(String(c.crosses)) === false) return 'crosses';
      if (has('units')) axis.putDispUnitsRule(c.units);
      if (has('majorUnitRule') && axis.putMajorUnitRule) {
        axis.putMajorUnitRule(c.majorUnitRule);
        if (c.majorUnitRule) axis.putMajorUnit(Number(c.majorUnit));
      }
      if (has('minorUnitRule') && axis.putMinorUnitRule) {
        axis.putMinorUnitRule(c.minorUnitRule);
        if (c.minorUnitRule) axis.putMinorUnit(Number(c.minorUnit));
      }
      if (has('reverse')) axis.putInvertValOrder(!!c.reverse);
      if (has('log')) axis.putLogScale(!!c.log);
      if (c.log && has('logBase')) axis.putLogBase(Number(c.logBase));
      return null;
    }
    if (c.crossesRule === Asc.c_oAscCrossesRule.value) axis.putCrosses(Number(c.crosses));
    if (has('position')) axis.putLabelsPosition(c.position);
    if (has('reverse')) axis.putInvertCatOrder(!!c.reverse);
    if (has('tickInterval')) axis.putIntervalBetweenTick(Number(c.tickInterval));
    if (has('labelDistance')) axis.putLabelsAxisDistance(Number(c.labelDistance));
    if (has('labelIntervalRule')) {
      axis.putIntervalBetweenLabelsRule(c.labelIntervalRule);
      if (c.labelIntervalRule === Asc.c_oAscBetweenLabelsRule.manual) axis.putIntervalBetweenLabels(Number(c.labelInterval));
    }
    return null;
  }

  function hasMajorGrid(axes) {
    return (axes || []).some(function (axis) {
      var grid = axis.getGridlines();
      return grid === Asc.c_oAscGridLinesSettings.major || grid === Asc.c_oAscGridLinesSettings.majorMinor;
    });
  }

  function create(profile) {
    var text = profile.text;
    if (profile.textScale) textScale = profile.textScale;

    function styleText(apiChart, m, labelsOnly) {
      var colors = ink();
      text.color(ascColor(colors.label));
      if (!m.chart.title || labelsOnly) return;
      withTitleSelected(m, function () {
        text.color(ascColor(colors.title));
        text.size(sizes(apiChart).title);
      });
    }

    function modernize(apiChart, options) {
      var recorded = !!options.recorded;
      var keep = !!options.keep;
      var m = model(apiChart);
      if (!m) return warn('look', 'no chart model');
      var kind = chartKind(apiChart);
      if (!keep && !clearOutline(apiChart, m.space) && !names.spPr) return warn('look', 'no outline');
      if (legendOf(m.chart, m.plot) || (recorded && !keep)) {
        apiChart.SetLegendPos('bottom');
        if (recorded) apiChart.SetLegendFontSize(sizes(apiChart).label * 2);
      }
      autoLayout(model(apiChart));
      if (kind !== 'round') styleAxes(apiChart, m, kind, recorded);
      if (kind === 'bar') styleBars(m);
      if (kind === 'line' || kind === 'scatter') styleSmooth(m);
      styleSeries(apiChart, m, kind, recorded, options.colors);
      if (recorded && profile.textInAction !== false) styleText(apiChart, m, keep);
      status.look = 'ok';
    }

    function applyFormat(m, format) {
      withTitleSelected(m, function () {
        if (format.font) text.font(format.font);
        if (typeof format.size === 'number') text.size(format.size);
        if ('bold' in format) text.bold(!!format.bold);
        if ('italic' in format) text.italic(!!format.italic);
        if ('underline' in format) text.underline(!!format.underline);
        if (format.color) text.color(ascColor(format.color));
      });
    }

    function setTitleText(apiChart, m, value, captured) {
      var clean = String(value || '').replace(/[\r\n]+/g, ' ').trim();
      if (!clean || !m.chart.title || clean === titleText(apiChart)) return false;
      var format = captured || {};
      var old = m.chart.title;
      var selection = m.space.selection;
      apiChart.SetTitle(clean, (format.size || sizes(apiChart).title) * 2, !!format.bold);
      Object.keys(selection).forEach(function (k) {
        if (selection[k] === old) selection[k] = null;
      });
      applyFormat(model(apiChart), {font: format.font, italic: format.italic, underline: format.underline, color: format.color || ink().title});
      return true;
    }

    function paintSeries(apiChart, m, kind, index, hex, list) {
      var series = list || allSeries(m);
      if (kind === 'round') {
        series.forEach(function (one, s) {
          apiChart.SetDataPointFill(solid(hex), idxOf(one, s), index, false);
        });
        return;
      }
      var one = series[index];
      if (!one) return;
      var idx = idxOf(one, index);
      var part = partKind(kind, one);
      if (part === 'stock') return;
      if (isLineKind(part)) {
        var current = lineOf(spPrOf(one));
        var lineless = part === 'scatter' && current && !colorOf(fillOf(current));
        if (!lineless) apiChart.SetSeriesOutLine(stroke(LINE_PT, hex), idx, false);
        apiChart.SetMarkerFill(solid(hex), idx, 0, true);
        apiChart.SetMarkerOutLine(stroke(MARKER_RING_PT, SEPARATOR), idx, 0, true);
        return;
      }
      var fill = solid(hex);
      if (part === 'area') {
        if (!/Stacked/.test(apiChart.GetChartType())) fill.SetTransparent(AREA_TRANSPARENCY);
        apiChart.SetSeriesOutLine(stroke(AREA_LINE_PT, hex), idx, false);
      }
      apiChart.SetSeriesFill(fill, idx, false);
    }

    function lookState(apiChart, m, list) {
      var kind = chartKind(apiChart);
      return {
        kind: kind,
        heading: !!m.chart.title,
        title: m.chart.title ? titleText(apiChart) : '',
        format: m.chart.title ? profile.titleFormat(m) : null,
        legend: !!legendOf(m.chart, m.plot),
        background: background(m),
        border: border(m),
        series: seriesRows(m, kind, list),
        slices: kind === 'round',
        range: dataRange(m),
      };
    }

    function fillMissing(apiChart) {
      var m = model(apiChart);
      if (!m) return;
      var kind = chartKind(apiChart);
      var colors = palette();
      var series = allSeries(m);
      if (kind === 'round') {
        series.forEach(function (one, s) {
          var points = pointsOf(one);
          for (var i = 0, count = valueCount(one); i < count; i++) {
            if (!explicitColor(colorOf(fillOf(spPrOf(points[i]))))) apiChart.SetDataPointFill(solid(colors[i % colors.length]), idxOf(one, s), i, false);
          }
        });
        return;
      }
      var used = series.map(function (one) {
        return seriesPaint(one, kind);
      });
      series.forEach(function (one, index) {
        if (used[index]) return;
        var free = colors.filter(function (color) {
          return used.indexOf(color.toLowerCase()) < 0;
        });
        var color = free[0] || colors[index % colors.length];
        used[index] = color.toLowerCase();
        paintSeries(apiChart, m, kind, index, color, series);
      });
    }

    function applyLook(apiChart, changes, captured, list) {
      var m = model(apiChart);
      if (!m) return;
      var kind = chartKind(apiChart);
      if (changes.heading === true && !m.chart.title) {
        apiChart.SetTitle(changes.title || DEFAULT_TITLE, sizes(apiChart).title * 2, false);
        m = model(apiChart);
        withTitleSelected(m, function () {
          text.color(ascColor(ink().title));
        });
      } else if (changes.heading === false && m.chart.title) {
        apiChart.SetTitle('');
      } else if (typeof changes.title === 'string') {
        setTitleText(apiChart, m, changes.title, captured);
      }
      if (changes.format && m.chart.title) applyFormat(m, changes.format);
      if (typeof changes.legend === 'boolean') {
        apiChart.SetLegendPos(changes.legend ? 'bottom' : 'none');
        if (changes.legend) apiChart.SetLegendFontSize(sizes(apiChart).label * 2);
      }
      if (typeof changes.legend === 'boolean' || typeof changes.heading === 'boolean') autoLayout(model(apiChart));
      if ('background' in changes) apiChart.SetFill(changes.background ? solid(changes.background) : builder().CreateNoFill());
      if ('border' in changes) apiChart.SetOutLine(changes.border ? stroke(BORDER_PT, changes.border) : noStroke());
      if (changes.seriesColor) paintSeries(apiChart, m, kind, changes.seriesColor.index, changes.seriesColor.color, list);
    }

    function snapshot(apiChart) {
      var was = model(apiChart);
      if (!was) return null;
      var kind = chartKind(apiChart);
      var colors = null;
      if (!isEngineDefault(was, kind)) {
        if (kind === 'round') {
          colors = seriesRows(was, kind).map(function (row) {
            return row.color;
          });
        } else {
          colors = {byIdx: {}, order: []};
          allSeries(was).forEach(function (one, index) {
            var color = seriesPaint(one, kind) || previewColor(one);
            colors.byIdx[idxOf(one, index)] = color;
            colors.order.push(color);
          });
        }
      }
      return {kind: kind, colors: colors, format: was.chart.title ? profile.titleFormat(was) : null};
    }

    function restyle(apiChart, before) {
      var m = apiChart && model(apiChart);
      if (!m || !before) return;
      var sameShape = (chartKind(apiChart) === 'round') === (before.kind === 'round');
      modernize(apiChart, {recorded: true, keep: true, colors: sameShape ? before.colors : null});
      if (before.format && m.chart.title) applyFormat(model(apiChart), before.format);
    }

    function removeSeries(apiChart, index) {
      var m = model(apiChart);
      var series = m ? allSeries(m) : [];
      if (!series[index] || series.length < 2) return false;
      apiChart.RemoveSeria(idxOf(series[index], index));
      return true;
    }

    function moveSeries(apiChart, from, to) {
      var m = model(apiChart);
      var series = m ? allSeries(m) : [];
      var one = series[from];
      if (!one || from === to || to < 0 || to >= series.length) return false;
      for (var step = from; step !== to; step += to > from ? 1 : -1) {
        if (to > from) one.asc_MoveDown();
        else one.asc_MoveUp();
      }
      return true;
    }

    function titleSelected(m) {
      var title = m.chart.title;
      var selection = m.space.selection;
      return !!title && selection.title === title && !Object.keys(selection).some(function (k) {
        return k !== 'title' && selection[k] === title;
      });
    }

    var square = {at: 0, value: false};

    function squareHandles() {
      var now = Date.now();
      if (now - square.at < 50) return square.value;
      square.at = now;
      square.value = guarded(function () {
        return !!profile.selectedChart();
      }, false);
      return square.value;
    }

    var opened = [];
    var unsaved = typeof WeakMap === 'function' ? new WeakMap() : null;

    function remembering(space, fn) {
      var list = unsaved && unsaved.get(space);
      capture = list || null;
      try {
        return fn();
      } finally {
        capture = null;
      }
    }

    function persist(apiChart) {
      var m = apiChart && model(apiChart);
      var changed = m && unsaved && unsaved.get(m.space);
      if (!changed) return;
      unsaved.delete(m.space);
      var before = snapshot(apiChart);
      withoutHistory(function () {
        changed.slice().reverse().forEach(function (entry) {
          setField(entry.object, entry.key, entry.value);
        });
        if (legendOf(m.chart, m.plot)) apiChart.SetLegendPos('top');
      });
      clearOutline(apiChart, model(apiChart).space);
      modernize(apiChart, {recorded: true, keep: true, colors: before && before.colors});
    }

    beforeAction.push(function () {
      persist(profile.selectedChart());
    });

    function modernizeAll(charts) {
      var count = 0;
      charts.forEach(function (apiChart) {
        var m = model(apiChart);
        if (!m || !isEngineDefault(m, chartKind(apiChart))) return;
        if (unsaved) unsaved.set(m.space, []);
        withoutHistory(function () {
          try {
            remembering(m.space, function () {
              modernize(apiChart, {recorded: false});
            });
            opened.push(apiChart);
            count++;
          } catch (error) {
            warn('open', String(error && error.message));
          }
        });
      });
      if (status.open.indexOf('skipped') !== 0) status.open = 'ok: ' + count;
      return count;
    }

    function finishOpen() {
      var count = 0;
      opened.splice(0).forEach(function (apiChart) {
        var m = model(apiChart);
        if (!m || !m.axes.length) return;
        withoutHistory(function () {
          guarded(function () {
            remembering(m.space, function () {
              apiChart.SetHorAxisMajorTickMark('none');
              apiChart.SetVertAxisMajorTickMark('none');
              apiChart.SetHorAxisMinorTickMark('none');
              apiChart.SetVertAxisMinorTickMark('none');
              dashGridlines(model(apiChart));
            });
            count++;
          });
        });
      });
      return count;
    }

    function fitInsert(apiChart) {
      var width = apiChart.GetWidth() / EMU_PER_MM;
      var height = apiChart.GetHeight() / EMU_PER_MM;
      if (!(width > 0) || width >= NARROW_MM || typeof apiChart.SetSize !== 'function') return;
      var wanted = Math.min(MAX_HEIGHT_MM, Math.max(MIN_HEIGHT_MM, width * 0.7));
      if (Math.abs(wanted - height) > 1) apiChart.SetSize(Math.round(width * EMU_PER_MM), Math.round(wanted * EMU_PER_MM));
    }

    function restyleGrid(apiChart, horizontal, vertical) {
      if (horizontal) apiChart.SetMajorHorizontalGridlines(stroke(GRID_PT, GRID, 'dash'));
      if (vertical) apiChart.SetMajorVerticalGridlines(stroke(GRID_PT, GRID, 'dash'));
    }

    function restoreText(apiChart, format) {
      var m = apiChart && model(apiChart);
      if (!m) return;
      var size = sizes(apiChart).label * 2;
      if (chartKind(apiChart) !== 'round') {
        apiChart.SetHorAxisLabelsFontSize(size);
        apiChart.SetVertAxisLabelsFontSize(size);
      }
      if (legendOf(m.chart, m.plot)) apiChart.SetLegendFontSize(size);
      if (format && m.chart.title) applyFormat(m, format);
    }

    function regrid(apiChart, props) {
      if (apiChart && props) restyleGrid(apiChart, hasMajorGrid(props.getVertAxesProps()), hasMajorGrid(props.getHorAxesProps()));
    }

    return {
      modernize: modernize,
      modernizeAll: modernizeAll,
      finishOpen: finishOpen,
      regrid: regrid,
      restoreText: restoreText,
      fitInsert: fitInsert,
      applyLook: applyLook,
      setTitleText: setTitleText,
      lookState: lookState,
      snapshot: snapshot,
      restyle: restyle,
      fillMissing: fillMissing,
      removeSeries: removeSeries,
      moveSeries: moveSeries,
      titleSelected: titleSelected,
      squareHandles: squareHandles,
    };
  }

  window.DocsChartCore = {
    create: create,
    status: status,
    warn: warn,
    emit: emit,
    palette: palette,
    builder: builder,
    ascColor: ascColor,
    toHex: toHex,
    model: model,
    extentOf: extentOf,
    allSeries: allSeries,
    chartKind: chartKind,
    isEngineDefault: isEngineDefault,
    titleText: titleText,
    withTitleSelected: withTitleSelected,
    editorTitleFormat: editorTitleFormat,
    editorText: editorText,
    chartOptions: chartOptions,
    readAxis: readAxis,
    writeAxis: writeAxis,
    withoutHistory: withoutHistory,
    guarded: guarded,
    inAction: inAction,
    read: read,
  };
})();
