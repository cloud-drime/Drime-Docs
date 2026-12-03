/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: cell formatting,
 * number formats, conditional formatting, table and cell styles.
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
  var post = host.post;

  var SAMPLE_NUMBER = 1000.12;
  var SAMPLE_PERCENT = 0.1012;
  var SAMPLE_FRACTION = 1000.125;
  var SAMPLE_MOMENT = 44102.601377314814;
  var SAMPLE_NEGATIVE = -1234.12345678901234567890;
  var SAMPLE_DATE = 38822;
  var SAMPLE_TIME = 1.534;
  var GRAD_LINEAR = 0;
  var GRAD_PATH = 1;
  var HATCH = {
    DarkDown: 8,
    DarkHorizontal: 9,
    DarkUp: 10,
    DarkVertical: 11,
    LightDown: 20,
    LightHorizontal: 21,
    LightUp: 22,
    LightVertical: 23,
    Gray0625: 27,
    Gray125: 28,
    LightGray: 29,
    LightTrellis: 30,
    MediumGray: 33,
    DarkGray: 35,
    DarkGrid: 41,
    LightGrid: 43,
    DarkTrellis: 46,
  };

  function attempt(fn, fallback) {
    try {
      return fn();
    } catch (e) {
      return fallback;
    }
  }

  function colorOf(hex) {
    if (hex === 'auto') {
      var auto = new Asc.asc_CColor();
      auto.put_auto(true);
      return auto;
    }
    var value = parseInt(String(hex).replace('#', ''), 16);
    var color = new Asc.asc_CColor();
    color.put_type(Asc.c_oAscColor.COLOR_TYPE_SRGB);
    color.put_r((value >> 16) & 255);
    color.put_g((value >> 8) & 255);
    color.put_b(value & 255);
    color.put_a(255);
    return color;
  }

  function hexOf(color) {
    if (!color) return null;
    if (attempt(function () {
      return color.get_auto();
    }, false)) return null;
    var rgb = attempt(function () {
      return [color.get_r(), color.get_g(), color.get_b()];
    }, null);
    if (!rgb || rgb.some(function (v) {
      return typeof v !== 'number';
    })) return null;
    return '#' + rgb.map(function (v) {
      return ('0' + v.toString(16)).slice(-2);
    }).join('');
  }

  function locale() {
    return api.asc_getLocale() || 0x0409;
  }

  function formatInfo(type, fields) {
    var info = new Asc.asc_CFormatCellsInfo();
    info.asc_setType(type);
    fields = fields || {};
    if (fields.decimals !== undefined) info.asc_setDecimalPlaces(fields.decimals);
    if (fields.separator !== undefined) info.asc_setSeparator(!!fields.separator);
    if (typeof fields.symbol === 'string') info.asc_setCurrencySymbol(fields.symbol);
    else if (fields.symbol !== undefined) info.asc_setSymbol(fields.symbol);
    return info;
  }

  function formats(type, fields) {
    return attempt(function () {
      return api.asc_getFormatCells(formatInfo(type, fields)) || [];
    }, []);
  }

  function example(format, value) {
    return attempt(function () {
      return value === undefined ? api.asc_getLocaleExample(format) : api.asc_getLocaleExample(format, value);
    }, '');
  }

  var menuCache = {};

  commands.cellNumberFormats = function () {
    var lcid = locale();
    if (menuCache[lcid]) return menuCache[lcid];
    var T = Asc.c_oAscNumFormatType;
    var all = formats(T.None, {symbol: lcid});
    var date = formats(T.Date, {symbol: lcid});
    var time = formats(T.Time, {symbol: lcid});
    var shortDate = all[5] || date[0] || 'm/d/yyyy';
    var longDate = all[6] || date[1] || shortDate;
    var clock = all[7] || time[0] || 'h:mm:ss';
    var moment = shortDate + ' ' + clock.replace(/^\[\$-[0-9A-F]+\]/i, '');
    var list = [
      {id: 'general', type: T.General, format: 'General'},
      {id: 'text', type: T.Text, format: '@'},
      {id: 'number', type: T.Number, format: formats(T.Number, {decimals: 2, separator: true, symbol: false})[0] || '#,##0.00', sample: SAMPLE_NUMBER},
      {id: 'percent', type: T.Percent, format: formats(T.Percent, {decimals: 2})[0] || '0.00%', sample: SAMPLE_PERCENT},
      {id: 'scientific', type: T.Scientific, format: formats(T.Scientific, {decimals: 2})[0] || '0.00E+00', sample: SAMPLE_NUMBER},
      {id: 'fraction', type: T.Fraction, format: '# ?/?', sample: SAMPLE_FRACTION},
      {id: 'currency', type: T.Currency, format: formats(T.Currency, {decimals: 2, symbol: lcid})[0] || all[4], sample: SAMPLE_NUMBER},
      {id: 'accounting', type: T.Accounting, format: formats(T.Accounting, {decimals: 2, separator: false, symbol: lcid})[0] || all[3], sample: SAMPLE_NUMBER},
      {id: 'time', type: T.Time, format: clock, sample: SAMPLE_MOMENT},
      {id: 'short-date', type: T.Date, format: shortDate, sample: SAMPLE_MOMENT},
      {id: 'long-date', type: T.Date, format: longDate, sample: SAMPLE_MOMENT},
      {id: 'date-time', type: T.Date, format: moment, sample: SAMPLE_MOMENT},
    ];
    var complete = true;
    list.forEach(function (item) {
      item.example = item.sample === undefined ? '' : example(item.format, item.sample);
      if (item.sample !== undefined && !item.example) complete = false;
      delete item.sample;
    });
    if (complete) menuCache[lcid] = list;
    return list;
  };

  var CURRENCIES = [0x0409, 0x0407, 0x0809, 0x0419, 0x0411];

  commands.cellCurrencies = function () {
    return CURRENCIES.map(function (lcid) {
      var format = formats(Asc.c_oAscNumFormatType.Accounting, {decimals: 2, separator: false, symbol: lcid})[0];
      return {lcid: lcid, format: format, example: format ? example(format, SAMPLE_NUMBER) : ''};
    });
  };

  commands.cellApplyCurrency = function (lcid) {
    var format = formats(Asc.c_oAscNumFormatType.Accounting, {decimals: 2, separator: false, symbol: lcid})[0];
    if (format) api.asc_setCellFormat(format);
    return format || null;
  };

  commands.cellApplyFormat = function (format) {
    api.asc_setCellFormat(format);
  };

  var lcidTags = null;

  function tagOf(lcid) {
    if (!lcidTags) {
      lcidTags =
        Object.keys(window.Asc || {})
          .map(function (key) {
            return attempt(function () {
              return Asc[key];
            }, null);
          })
          .filter(function (value) {
            return value && typeof value === 'object' && !Array.isArray(value) && value[1033] === 'en-US';
          })[0] || {};
    }
    return lcidTags[lcid] || '';
  }

  function symbolList() {
    var out = [];
    var symbols = attempt(function () {
      return api.asc_getCurrencySymbols();
    }, {}) || {};
    Object.keys(symbols).forEach(function (code) {
      out.push({value: parseInt(code, 10), symbol: symbols[code], tag: tagOf(parseInt(code, 10))});
    });
    var extra = attempt(function () {
      return api.asc_getAdditionalCurrencySymbols();
    }, []) || [];
    extra.forEach(function (symbol) {
      out.push({value: symbol, symbol: symbol, tag: ''});
    });
    return out;
  }

  var REGIONS = [0x0401, 0x0C01, 0x042C, 0x0402, 0x0405, 0x0406, 0x0C07, 0x0407, 0x0807, 0x0408, 0x0C09, 0x3809, 0x0809, 0x0409, 0x0C0A, 0x080A,
    0x040B, 0x040C, 0x100C, 0x0421, 0x0410, 0x0810, 0x0411, 0x0412, 0x0426, 0x040E, 0x0413, 0x0415, 0x0416, 0x0816, 0x0419, 0x041B, 0x0424,
    0x281A, 0x241A, 0x081D, 0x041D, 0x041F, 0x0422, 0x042A, 0x0804, 0x0404];

  commands.cellFormatDialogInit = function () {
    var info = api.asc_getCellInfo();
    var xfs = info.asc_getXfs();
    var nfi = xfs.asc_getNumFormatInfo();
    var lcid = locale();
    return {
      format: xfs.asc_getNumFormat(),
      type: nfi ? nfi.asc_getType() : Asc.c_oAscNumFormatType.General,
      decimals: nfi ? nfi.asc_getDecimalPlaces() : 2,
      separator: nfi ? !!nfi.asc_getSeparator() : false,
      symbol: nfi ? nfi.asc_getSymbol() || nfi.asc_getCurrencySymbol() || null : null,
      locale: lcid,
      symbols: symbolList(),
      regions: REGIONS.map(function (value) {
        return {value: value, tag: tagOf(value)};
      }),
      types: Asc.c_oAscNumFormatType,
    };
  };

  commands.cellFormatOptions = function (spec) {
    var T = Asc.c_oAscNumFormatType;
    var type = spec.type;
    if (type === T.Custom) {
      var codes = formats(T.Custom, {symbol: spec.symbol === undefined || spec.symbol === null ? locale() : spec.symbol});
      if (spec.current && codes.indexOf(spec.current) < 0) codes.push(spec.current);
      return {
        formats: codes.map(function (format) {
          return {format: format, label: attempt(function () {
            return api.asc_convertNumFormat2NumFormatLocal(format);
          }, format)};
        }),
      };
    }
    var dateTime = type === T.Date || type === T.Time;
    var fields = {decimals: spec.decimals || 0, separator: !!spec.separator};
    if (type === T.Currency || type === T.Accounting) fields.symbol = spec.symbol === undefined ? locale() : spec.symbol;
    else if (dateTime) fields.symbol = spec.region || locale();
    else fields.symbol = false;
    var sample = type === T.Date ? SAMPLE_DATE : type === T.Time ? SAMPLE_TIME : SAMPLE_NEGATIVE;
    return {
      formats: formats(type, fields).map(function (format) {
        return {format: format, label: example(format, sample), negative: /;\[Red\]|;\[red\]/.test(format)};
      }),
    };
  };

  commands.cellFormatSample = function (format) {
    return example(format);
  };

  commands.cellFormatFromLocal = function (local) {
    return attempt(function () {
      return api.asc_convertNumFormatLocal2NumFormat(local);
    }, local);
  };

  commands.cellFormatToLocal = function (format) {
    return attempt(function () {
      return api.asc_convertNumFormat2NumFormatLocal(format);
    }, format);
  };

  function alignName(value) {
    switch (value) {
      case AscCommon.align_Left:
        return 'left';
      case AscCommon.align_Center:
        return 'center';
      case AscCommon.align_Right:
        return 'right';
      case AscCommon.align_Justify:
        return 'justify';
      default:
        return null;
    }
  }

  function valignName(value) {
    var V = Asc.c_oAscVAlign;
    if (value === V.Top) return 'top';
    if (value === V.Center) return 'middle';
    if (value === V.Bottom) return 'bottom';
    return null;
  }

  function tableState(info) {
    var table = info.asc_getFormatTableInfo();
    if (!table) return null;
    return {
      name: table.asc_getTableName(),
      style: table.asc_getTableStyleName(),
      header: !!table.asc_getFirstRow(),
      total: !!table.asc_getLastRow(),
      bandRows: !!table.asc_getBandHor(),
      firstColumn: !!table.asc_getFirstCol(),
      lastColumn: !!table.asc_getLastCol(),
      bandColumns: !!table.asc_getBandVer(),
      filterButton: !!table.asc_getFilterButton(),
    };
  }

  var editorFont = null;

  function selectionState() {
    var info = api.asc_getCellInfo();
    if (!info) return null;
    var xfs = info.asc_getXfs();
    var nfi = xfs.asc_getNumFormatInfo();
    var state = {
      numType: nfi ? nfi.asc_getType() : null,
      numFormat: xfs.asc_getNumFormat(),
      fontName: xfs.asc_getFontName(),
      fontSize: xfs.asc_getFontSize(),
      fontColor: hexOf(xfs.asc_getFontColor()),
      fill: hexOf(xfs.asc_getFillColor()),
      subscript: !!xfs.asc_getFontSubscript(),
      superscript: !!xfs.asc_getFontSuperscript(),
      align: alignName(xfs.asc_getHorAlign()),
      valign: valignName(xfs.asc_getVertAlign()),
      wrap: !!xfs.asc_getWrapText(),
      shrink: !!xfs.asc_getShrinkToFit(),
      angle: xfs.asc_getAngle() || 0,
      indent: xfs.asc_getIndent() || 0,
      merge: info.asc_getMerge(),
      style: info.asc_getStyleName(),
      table: tableState(info),
      selectionType: info.asc_getSelectionType(),
      multiselect: !!info.asc_getMultiselect(),
      locked: !!info.asc_getLocked(),
    };
    if (editorFont) {
      if (editorFont.name) state.fontName = editorFont.name;
      if (editorFont.size) state.fontSize = editorFont.size;
      if (editorFont.color !== undefined) state.fontColor = editorFont.color;
    }
    return state;
  }

  var scheduled = false;

  function publish() {
    scheduled = false;
    var state = attempt(selectionState, null);
    if (state) emit('cell:format', state);
  }

  function schedule() {
    if (scheduled) return;
    scheduled = true;
    setTimeout(publish, 0);
  }

  var editing = false;

  api.asc_registerCallback('asc_onSelectionChanged', schedule);
  api.asc_registerCallback('asc_onEditCell', function (state) {
    editing = state !== Asc.c_oAscCellEditorState.editEnd;
    if (!editing) editorFont = null;
    schedule();
  });
  api.asc_registerCallback('asc_onEditorSelectionChanged', function (font) {
    editorFont = attempt(function () {
      return {name: font.asc_getFontName(), size: font.asc_getFontSize(), color: hexOf(font.asc_getFontColor())};
    }, null);
    schedule();
  });
  api.asc_registerCallback('asc_onDocumentContentReady', schedule);
  api.asc_registerCallback('asc_onStopFormatPainter', function () {
    emit('cell:painter', 0);
  });

  commands.cellFormatState = function () {
    return selectionState();
  };

  var ALIGN_KEYS = {KeyL: 'left', KeyE: 'center', KeyR: 'right', KeyJ: 'justify'};

  window.addEventListener(
    'keydown',
    function (event) {
      var mod = event.ctrlKey || event.metaKey;
      if (!mod || event.altKey || editing || event.isComposing) return;
      var handled = true;
      if (event.shiftKey && ALIGN_KEYS[event.code]) {
        var name = ALIGN_KEYS[event.code];
        var state = attempt(selectionState, null);
        commands.cellAlign(state && state.align === name ? null : name);
      } else if (!event.shiftKey && event.code === 'Backslash') {
        commands.cellClear('Format');
      } else if (!event.shiftKey && (event.code === 'Digit1' || event.code === 'Numpad1')) {
        post({type: 'shortcut', id: 'format.number-dialog'});
      } else {
        handled = false;
      }
      if (handled) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    },
    true
  );

  commands.cellFontName = function (name) {
    api.asc_setCellFontName(name);
  };

  commands.cellFontSize = function (size) {
    api.asc_setCellFontSize(size);
  };

  commands.cellTextColor = function (hex) {
    api.asc_setCellTextColor(colorOf(hex || 'auto'));
  };

  commands.cellFillColor = function (hex) {
    api.asc_setCellBackgroundColor(hex ? colorOf(hex) : null);
  };

  commands.cellAlign = function (name) {
    var map = {left: AscCommon.align_Left, center: AscCommon.align_Center, right: AscCommon.align_Right, justify: AscCommon.align_Justify};
    api.asc_setCellAlign(name ? map[name] : null);
  };

  commands.cellVerticalAlign = function (name) {
    var V = Asc.c_oAscVAlign;
    api.asc_setCellVertAlign(name === 'top' ? V.Top : name === 'middle' ? V.Center : V.Bottom);
  };

  commands.cellWrapping = function (mode) {
    var state = selectionState();
    if (mode === 'wrap') {
      if (state.shrink) api.asc_setCellTextShrink(false);
      api.asc_setCellTextWrap(true);
      return;
    }
    if (state.wrap) api.asc_setCellTextWrap(false);
    if (mode === 'clip') api.asc_setCellTextShrink(true);
    else if (state.shrink) api.asc_setCellTextShrink(false);
  };

  commands.cellPainter = function (mode) {
    api.asc_formatPainter(mode);
    emit('cell:painter', mode);
  };

  commands.cellMerge = function (how, force) {
    var info = api.asc_getCellInfo();
    if (!force && info.asc_getMerge() !== Asc.c_oAscMergeOptions.Merge && api.asc_mergeCellsDataLost(how)) return 'confirm';
    api.asc_mergeCells(how);
    return 'done';
  };

  var BORDER = {
    top: ['Top'],
    bottom: ['Bottom'],
    left: ['Left'],
    right: ['Right'],
    'inner-h': ['InnerH'],
    'inner-v': ['InnerV'],
    inner: ['InnerV', 'InnerH'],
    outer: ['Left', 'Top', 'Right', 'Bottom'],
    all: ['InnerV', 'InnerH', 'Left', 'Top', 'Right', 'Bottom'],
    'diagonal-down': ['DiagD'],
    'diagonal-up': ['DiagU'],
    none: [],
  };

  function borderArray(preset, style, hex) {
    var out = [];
    var width = Asc.c_oAscBorderStyles[style] !== undefined ? Asc.c_oAscBorderStyles[style] : Asc.c_oAscBorderStyles.Thin;
    (BORDER[preset] || []).forEach(function (side) {
      out[Asc.c_oAscBorderOptions[side]] = new Asc.asc_CBorder(width, colorOf(hex || 'auto'));
    });
    return out;
  }

  commands.cellBorders = function (preset, style, hex) {
    api.asc_setCellBorders(borderArray(preset, style, hex));
  };

  commands.cellAngle = function (angle) {
    api.asc_setCellAngle(angle);
  };

  commands.cellIndent = function (value) {
    api.asc_setCellIndent(value);
  };

  commands.cellClear = function (what) {
    var C = Asc.c_oAscCleanOptions;
    api.asc_emptyCells(C[what] !== undefined ? C[what] : C.Format);
  };

  commands.cellFill = function (spec) {
    var xfs = api.asc_getCellInfo().asc_getXfs();
    var fill = xfs.asc_getFill();
    if (!fill) return;
    if (!spec || spec.kind === 'none') {
      fill.asc_setPatternFill(null);
      fill.asc_setGradientFill(null);
    } else if (spec.kind === 'gradient') {
      var gradient = new Asc.asc_CGradientFill();
      gradient.asc_setType(spec.path ? GRAD_PATH : GRAD_LINEAR);
      if (!spec.path) gradient.asc_setDegree(spec.angle || 0);
      gradient.asc_putGradientStops(spec.stops.map(function (stop) {
        var item = new Asc.asc_CGradientStop();
        item.asc_setColor(colorOf(stop.color));
        item.asc_setPosition(stop.position);
        return item;
      }));
      fill.asc_setPatternFill(null);
      fill.asc_setGradientFill(gradient);
    } else {
      var pattern = new Asc.asc_CPatternFill();
      pattern.asc_setType(spec.kind === 'pattern' && HATCH[spec.pattern] !== undefined ? HATCH[spec.pattern] : -1);
      pattern.asc_setFgColor(colorOf(spec.color));
      if (spec.kind === 'pattern') pattern.asc_setBgColor(colorOf(spec.background || '#ffffff'));
      fill.asc_setGradientFill(null);
      fill.asc_setPatternFill(pattern);
    }
    api.asc_setCellFill(fill);
  };

  commands.cellFillState = function () {
    var fill = api.asc_getCellInfo().asc_getXfs().asc_getFill();
    if (!fill) return {kind: 'none'};
    var gradient = fill.asc_getGradientFill();
    if (gradient) {
      return {
        kind: 'gradient',
        path: gradient.asc_getType() === GRAD_PATH,
        angle: gradient.asc_getDegree() || 0,
        stops: (gradient.asc_getGradientStops() || []).map(function (stop) {
          return {color: hexOf(stop.asc_getColor()) || '#000000', position: stop.asc_getPosition()};
        }),
      };
    }
    var pattern = fill.asc_getPatternFill();
    if (!pattern) return {kind: 'none'};
    var type = pattern.asc_getType();
    if (type === -1) return {kind: 'solid', color: hexOf(pattern.asc_getFgColor())};
    var name = Object.keys(HATCH).filter(function (key) {
      return HATCH[key] === type;
    })[0];
    if (!name) return {kind: 'none'};
    return {kind: 'pattern', pattern: name, color: hexOf(pattern.asc_getFgColor()) || '#000000', background: hexOf(pattern.asc_getBgColor()) || '#ffffff'};
  };

  function tablePictures(pivot) {
    var info = api.asc_getCellInfo();
    return attempt(function () {
      return api.asc_getTablePictures(info.asc_getFormatTableInfo(), pivot) || [];
    }, []);
  }

  commands.cellTableStyles = function () {
    var state = tableState(api.asc_getCellInfo());
    return {
      current: state ? state.style : null,
      table: state,
      fallback: api.asc_getDefaultTableStyle(),
      styles: tablePictures().map(function (item) {
        return {name: item.asc_getName(), label: item.asc_getDisplayName(), custom: item.asc_getType() !== 0, image: item.asc_getImage()};
      }),
    };
  };

  commands.cellTableRange = function () {
    var options = api.asc_getAddFormatTableOptions();
    return {range: options.asc_getRange(), header: !!options.asc_getIsTitle()};
  };

  function rangeError(type, range, full) {
    var E = Asc.c_oAscError.ID;
    var result = attempt(function () {
      return api.asc_checkDataRange(type, range, full);
    }, E.DataRangeError);
    var names = {};
    names[E.No] = null;
    names[E.LargeRangeWarning] = null;
    names[E.DataRangeError] = 'range';
    names[E.AutoFilterDataRangeError] = 'filter-range';
    names[E.FTChangeTableRangeError] = 'table-range';
    names[E.FTRangeIncludedOtherTables] = 'other-tables';
    names[E.MultiCellsInTablesFormulaArray] = 'array-formula';
    return result in names ? names[result] : 'range';
  }

  commands.cellCheckTableRange = function (range) {
    return rangeError(Asc.c_oAscSelectionDialogType.FormatTable, range, true);
  };

  commands.cellFormatAsTable = function (name, range, header) {
    var state = tableState(api.asc_getCellInfo());
    if (state) {
      api.asc_changeAutoFilter(state.name, Asc.c_oAscChangeFilterOptions.style, name);
      return 'restyled';
    }
    var options = api.asc_getAddFormatTableOptions(range);
    options.asc_setIsTitle(header !== false);
    api.asc_addAutoFilter(name, options);
    return 'created';
  };

  commands.cellTableOption = function (option, value) {
    var state = tableState(api.asc_getCellInfo());
    if (!state) return;
    api.asc_changeFormatTableInfo(state.name, Asc.c_oAscChangeTableStyleInfo[option], !!value);
  };

  commands.cellTableToRange = function () {
    var state = tableState(api.asc_getCellInfo());
    if (state) api.asc_convertTableToRange(state.name);
  };

  var cellStyles = [];

  api.asc_registerCallback('asc_onInitEditorStyles', function (styles) {
    cellStyles = (styles || []).map(function (style) {
      return {name: style.asc_getName(), custom: style.asc_getType() !== 0, image: style.asc_getImage()};
    });
    emit('cell:styles', cellStyles.length);
  });

  commands.cellStyles = function () {
    return {current: api.asc_getCellInfo().asc_getStyleName(), styles: cellStyles};
  };

  commands.cellApplyStyle = function (name) {
    api.asc_setCellStyle(name);
  };

  var CF_FORMAT_TYPES = ['containsText', 'notContainsText', 'beginsWith', 'endsWith', 'containsBlanks', 'notContainsBlanks', 'duplicateValues', 'uniqueValues',
    'containsErrors', 'notContainsErrors', 'timePeriod', 'aboveAverage', 'top10', 'cellIs', 'expression'];

  function cfType(name) {
    return Asc.c_oAscCFType[name];
  }

  function hasDxf(type) {
    return CF_FORMAT_TYPES.some(function (name) {
      return cfType(name) === type;
    });
  }

  function cfvoData(cfvo) {
    var value = cfvo.asc_getVal();
    return {type: cfvo.asc_getType(), value: value === null || value === undefined ? '' : String(value)};
  }

  function cfvoFrom(point, iconGte) {
    var cfvo = new Asc.asc_CConditionalFormatValueObject();
    cfvo.asc_setType(point.type);
    var C = Asc.c_oAscCfvoType;
    if (point.type !== C.Minimum && point.type !== C.Maximum && point.type !== C.AutoMin && point.type !== C.AutoMax) cfvo.asc_setVal(String(point.value));
    if (iconGte !== undefined) cfvo.asc_setGte(iconGte);
    return cfvo;
  }

  function dxfData(xfs) {
    if (!xfs) return null;
    return {
      bold: xfs.asc_getFontBold() === true,
      italic: xfs.asc_getFontItalic() === true,
      underline: xfs.asc_getFontUnderline() === true,
      strikeout: xfs.asc_getFontStrikeout() === true,
      fontColor: hexOf(xfs.asc_getFontColor()),
      fillColor: hexOf(xfs.asc_getFillColor()),
      numType: attempt(function () {
        return xfs.asc_getNumFormatInfo().asc_getType();
      }, null),
    };
  }

  function ruleData(rule) {
    var T = Asc.c_oAscCFType;
    var type = rule.asc_getType();
    var location = attempt(function () {
      return rule.asc_getLocation();
    }, [true, '']);
    var lock = rule.asc_getIsLock();
    var data = {
      id: rule.asc_getId(),
      type: type,
      priority: rule.asc_getPriority(),
      range: location[1],
      activeSheet: location[0] !== false,
      locked: lock !== null && lock !== undefined,
      format: hasDxf(type) ? dxfData(rule.asc_getDxf()) : null,
    };
    switch (type) {
      case T.containsText:
      case T.notContainsText:
      case T.beginsWith:
      case T.endsWith:
        data.text = rule.asc_getContainsText() || '';
        break;
      case T.timePeriod:
        data.period = rule.asc_getTimePeriod();
        break;
      case T.aboveAverage:
        data.above = !!rule.asc_getAboveAverage();
        data.equal = !!rule.asc_getEqualAverage();
        data.stdDev = rule.asc_getStdDev() || 0;
        break;
      case T.top10:
        data.bottom = !!rule.asc_getBottom();
        data.percent = !!rule.asc_getPercent();
        data.rank = rule.asc_getRank() || 10;
        break;
      case T.cellIs:
        data.operator = rule.asc_getOperator();
        data.value1 = rule.asc_getValue1() || '';
        data.value2 = rule.asc_getValue2() || '';
        break;
      case T.expression:
        data.value1 = rule.asc_getValue1() || '';
        break;
      case T.colorScale: {
        var scale = rule.asc_getColorScaleOrDataBarOrIconSetRule();
        var colors = scale.asc_getColors();
        data.scale = scale.asc_getCFVOs().map(function (cfvo, index) {
          var point = cfvoData(cfvo);
          point.color = hexOf(colors[index]) || '#000000';
          return point;
        });
        break;
      }
      case T.dataBar: {
        var bar = rule.asc_getColorScaleOrDataBarOrIconSetRule();
        var bars = bar.asc_getCFVOs();
        data.bar = {
          min: cfvoData(bars[0]),
          max: cfvoData(bars[1]),
          gradient: !!bar.asc_getGradient(),
          color: hexOf(bar.asc_getColor()) || palette('accent'),
          negativeColor: hexOf(bar.asc_getNegativeColor()) || hexOf(bar.asc_getColor()) || '#C83063',
          negativeSame: !!bar.asc_getNegativeBarColorSameAsPositive(),
          border: hexOf(bar.asc_getBorderColor()),
          negativeBorder: hexOf(bar.asc_getNegativeBorderColor()) || hexOf(bar.asc_getBorderColor()),
          negativeBorderSame: !!bar.asc_getNegativeBarBorderColorSameAsPositive(),
          direction: bar.asc_getDirection(),
          showValue: bar.asc_getShowValue() !== false,
          axis: bar.asc_getAxisPosition(),
          axisColor: hexOf(bar.asc_getAxisColor()) || '#000000',
        };
        break;
      }
      case T.iconSet: {
        var icons = rule.asc_getColorScaleOrDataBarOrIconSetRule();
        var custom = icons.asc_getIconSets() || [];
        data.icons = {
          set: icons.asc_getIconSet(),
          reverse: !!icons.asc_getReverse(),
          showValue: icons.asc_getShowValue() !== false,
          points: icons.asc_getCFVOs().map(function (cfvo) {
            var point = cfvoData(cfvo);
            point.gte = cfvo.asc_getGte() !== false;
            return point;
          }),
          custom: custom.length ? custom.map(function (icon) {
            return {set: icon.asc_getIconSet(), id: icon.asc_getIconId()};
          }) : null,
        };
        break;
      }
    }
    return data;
  }

  function palette(key) {
    var p = window.DocsPalette || {};
    if (key === 'accent') return (p.accents || ['#05AB58'])[0];
    return p[key];
  }

  function applyFormat(rule, format) {
    if (!format) return;
    if (format.clear) {
      rule.asc_setDxf(null);
      return;
    }
    var xfs = (!format.fresh && rule.asc_getDxf()) || new Asc.asc_CellXfs();
    if (format.bold !== undefined) xfs.asc_setFontBold(!!format.bold);
    if (format.italic !== undefined) xfs.asc_setFontItalic(!!format.italic);
    if (format.underline !== undefined) xfs.asc_setFontUnderline(!!format.underline);
    if (format.strikeout !== undefined) xfs.asc_setFontStrikeout(!!format.strikeout);
    if (format.fontColor !== undefined) xfs.asc_setFontColor(format.fontColor ? colorOf(format.fontColor) : colorOf('auto'));
    if (format.fillColor !== undefined) xfs.asc_setFillColor(format.fillColor ? colorOf(format.fillColor) : null);
    if (format.border !== undefined) xfs.asc_setBorder(format.border ? borderArray(format.border.preset, format.border.style, format.border.color) : []);
    if (format.numFormat !== undefined) {
      var info = formatInfo(format.numFormat.type, {decimals: format.numFormat.decimals, separator: format.numFormat.separator, symbol: locale()});
      xfs.asc_setNumFormatInfo(info);
    }
    rule.asc_setDxf(xfs);
  }

  function buildRule(data, rule) {
    var T = Asc.c_oAscCFType;
    rule = rule || new Asc.asc_CConditionalFormattingRule();
    var changed = rule.asc_getType() !== data.type;
    rule.asc_setType(data.type);
    if (hasDxf(data.type)) applyFormat(rule, data.format);
    switch (data.type) {
      case T.containsText:
      case T.notContainsText:
      case T.beginsWith:
      case T.endsWith:
        if (data.text) rule.asc_setContainsText(data.text);
        break;
      case T.timePeriod:
        rule.asc_setTimePeriod(data.period);
        break;
      case T.aboveAverage:
        rule.asc_setAboveAverage(!!data.above);
        rule.asc_setEqualAverage(!!data.equal);
        rule.asc_setStdDev(data.stdDev || 0);
        break;
      case T.top10:
        rule.asc_setBottom(!!data.bottom);
        rule.asc_setPercent(!!data.percent);
        if (data.rank !== '' && data.rank !== undefined) rule.asc_setRank(Number(data.rank));
        break;
      case T.cellIs:
        rule.asc_setOperator(data.operator);
        rule.asc_setValue1(String(data.value1 || ''));
        if (data.operator === Asc.c_oAscCFOperator.between || data.operator === Asc.c_oAscCFOperator.notBetween) rule.asc_setValue2(String(data.value2 || ''));
        break;
      case T.expression:
        rule.asc_setValue1(String(data.value1 || ''));
        break;
      case T.colorScale: {
        var scale = (!changed && rule.asc_getColorScaleOrDataBarOrIconSetRule()) || new Asc.asc_CColorScale();
        scale.asc_setColors(data.scale.map(function (point) {
          return colorOf(point.color);
        }));
        scale.asc_setCFVOs(data.scale.map(function (point) {
          return cfvoFrom(point);
        }));
        rule.asc_setColorScaleOrDataBarOrIconSetRule(scale);
        break;
      }
      case T.dataBar: {
        var b = data.bar;
        var bar = (!changed && rule.asc_getColorScaleOrDataBarOrIconSetRule()) || null;
        if (!bar) {
          bar = new Asc.asc_CDataBar();
          bar.asc_setInterfaceDefault();
        }
        bar.asc_setCFVOs([cfvoFrom(b.min), cfvoFrom(b.max)]);
        bar.asc_setGradient(!!b.gradient);
        bar.asc_setColor(colorOf(b.color));
        bar.asc_setNegativeColor(colorOf(b.negativeSame ? b.color : b.negativeColor));
        bar.asc_setNegativeBarColorSameAsPositive(!!b.negativeSame);
        if (b.border) {
          bar.asc_setBorderColor(colorOf(b.border));
          bar.asc_setNegativeBorderColor(colorOf(b.negativeBorderSame ? b.border : b.negativeBorder || b.border));
          bar.asc_setNegativeBarBorderColorSameAsPositive(!!b.negativeBorderSame);
        } else {
          bar.asc_setBorderColor(null);
          bar.asc_setNegativeBorderColor(null);
        }
        bar.asc_setDirection(b.direction);
        bar.asc_setShowValue(b.showValue !== false);
        bar.asc_setAxisPosition(b.axis);
        bar.asc_setAxisColor(b.axis === Asc.c_oAscDataBarAxisPosition.none ? null : colorOf(b.axisColor || '#000000'));
        rule.asc_setColorScaleOrDataBarOrIconSetRule(bar);
        break;
      }
      case T.iconSet: {
        var s = data.icons;
        var set = (!changed && rule.asc_getColorScaleOrDataBarOrIconSetRule()) || new Asc.asc_CIconSet();
        set.asc_setShowValue(s.showValue !== false);
        set.asc_setReverse(!!s.reverse);
        set.asc_setIconSet(s.set);
        set.asc_setCFVOs(s.points.map(function (point) {
          return cfvoFrom(point, point.gte !== false);
        }));
        set.asc_setIconSets(s.custom ? s.custom.map(function (icon) {
          var item = new Asc.asc_CConditionalFormatIconSet();
          item.asc_setIconSet(icon.set);
          item.asc_setIconId(icon.id);
          return item;
        }) : null);
        rule.asc_setColorScaleOrDataBarOrIconSetRule(set);
        break;
      }
    }
    if (data.range) rule.asc_setLocation(data.range);
    return rule;
  }

  var listed = {};

  function scopeOf(name) {
    var S = Asc.c_oAscSelectionForCFType;
    return S[name] !== undefined ? S[name] : S.selection;
  }

  commands.cellCfList = function (scope) {
    var sheet = api.asc_getActiveWorksheetIndex();
    var result = api.asc_getCF(Asc.c_oAscSelectionForCFType.worksheet, sheet);
    var rules = result[0] || [];
    var wanted = scopeOf(scope || 'selection');
    listed = {};
    var out = [];
    rules.forEach(function (rule) {
      listed[rule.asc_getId()] = rule;
      var visible = wanted === Asc.c_oAscSelectionForCFType.worksheet || attempt(function () {
        return rule.asc_checkScope(wanted);
      }, true);
      var data = ruleData(rule);
      data.visible = visible;
      data.preview = rulePreview(rule);
      out.push(data);
    });
    return {range: result[1], rules: out};
  };

  commands.cellCfApply = function (changes) {
    var sheet = api.asc_getActiveWorksheetIndex();
    var rules = (changes.rules || []).map(function (data) {
      var rule = data.id && listed[data.id] ? listed[data.id] : null;
      rule = buildRule(data, rule);
      if (data.priority !== undefined) rule.asc_setPriority(data.priority);
      return rule;
    });
    var sheets = [];
    if (rules.length) sheets[sheet] = rules;
    api.asc_setCF(sheets, changes.deleted || []);
    listed = {};
  };

  commands.cellCfAdd = function (data) {
    var rule = buildRule(data, null);
    api.asc_setCF([rule], []);
  };

  commands.cellCfPreset = function (kind, index) {
    var K = Asc.c_oAscCFRuleTypeSettings;
    api.asc_setCF([], [], [K[kind], index]);
  };

  commands.cellCfClear = function (scope) {
    api.asc_clearCF(scopeOf(scope));
  };

  var previewSlot = null;

  function drawPreview(draw) {
    if (!previewSlot) {
      previewSlot = document.createElement('div');
      previewSlot.style.cssText = 'position:fixed;left:-10000px;top:0;pointer-events:none;';
      document.body.appendChild(previewSlot);
    }
    var id = 'docs-cf-preview-' + Math.random().toString(36).slice(2);
    var slot = document.createElement('div');
    slot.id = id;
    slot.style.cssText = 'width:150px;height:24px;';
    previewSlot.appendChild(slot);
    try {
      draw(id);
      var canvas = slot.querySelector('canvas');
      return canvas ? canvas.toDataURL() : null;
    } catch (e) {
      return null;
    } finally {
      previewSlot.removeChild(slot);
    }
  }

  function rulePreview(rule) {
    var type = rule.asc_getType();
    if (type === cfType('iconSet')) return null;
    var text = hasDxf(type) ? (rule.asc_getDxf() ? 'AaBbCcYyZz' : '') : '';
    return drawPreview(function (id) {
      rule.asc_getPreview(id, text);
    });
  }

  commands.cellCfPreview = function (data) {
    var draft = {};
    Object.keys(data).forEach(function (key) {
      if (key !== 'id' && key !== 'range') draft[key] = data[key];
    });
    if (draft.format) draft.format = Object.assign({}, draft.format, {fresh: true});
    return rulePreview(buildRule(draft, null));
  };

  commands.cellCfIcons = function () {
    return {
      images: api.asc_getFullCFIcons(),
      sets: api.asc_getCFIconsByType(),
      presets: (api.asc_getCFPresets()[Asc.c_oAscCFRuleTypeSettings.icons] || []).map(function (preset) {
        return preset.map(function (point) {
          return {type: point[0], value: point[1] === null || point[1] === undefined ? '' : String(point[1])};
        });
      }),
    };
  };

  commands.cellCfFormatPresets = function () {
    return (api.asc_getCFPresets()[Asc.c_oAscCFRuleTypeSettings.format] || []).map(function (preset) {
      return {
        fontColor: preset[0] ? '#' + preset[0] : null,
        fillColor: preset[1] ? '#' + preset[1] : null,
        borderColor: preset[2] ? '#' + preset[2] : null,
      };
    });
  };

  commands.cellCfBarPresets = function () {
    var presets = api.asc_getCFPresets();
    var K = Asc.c_oAscCFRuleTypeSettings;
    function hex(value) {
      return typeof value === 'number' ? '#' + ('00000' + value.toString(16)).slice(-6) : null;
    }
    return {
      bars: (presets[K.dataBar] || []).map(function (preset) {
        return {color: hex(preset[2]), border: hex(preset[1]), gradient: !!preset[3]};
      }),
      scales: (presets[K.colorScale] || []).map(function (preset) {
        return preset.map(function (point) {
          return hex(point[2]);
        });
      }),
    };
  };

  var CF_ERRORS = {
    NotValidPercentile: 'percentile',
    NotValidPercentage: 'percentage',
    CannotAddConditionalFormatting: 'cannot-add',
    NotSingleReferenceCannotUsed: 'single-ref',
    CannotUseRelativeReference: 'relative-ref',
    IconDataRangesOverlap: 'icons-overlap',
    ValueMustBeGreaterThen: 'greater',
    ErrorTop10Between: 'top10-between',
    FrmlWrongCountParentheses: 'formula',
    FrmlWrongOperator: 'formula',
    FrmlWrongMaxArgument: 'formula',
    FrmlWrongCountArgument: 'formula',
    FrmlWrongFunctionName: 'formula',
    FrmlAnotherParsingError: 'formula',
    FrmlWrongArgumentRange: 'formula',
    FrmlOperandExpected: 'formula',
    FrmlWrongReferences: 'formula',
    FrmlMaxTextLength: 'formula',
    FrmlMaxReference: 'formula',
    FrmlMaxLength: 'formula',
  };

  commands.cellCfValidate = function (type, values) {
    var result = attempt(function () {
      return api.asc_isValidDataRefCf(type, values);
    }, null);
    if (!result || !result[0]) return null;
    var E = Asc.c_oAscError.ID;
    var key = Object.keys(CF_ERRORS).filter(function (name) {
      return E[name] === result[0];
    })[0];
    return {error: key ? CF_ERRORS[key] : 'invalid', index: result[1] || 0};
  };

  commands.cellCfCheckRange = function (range) {
    return rangeError(Asc.c_oAscSelectionDialogType.ConditionalFormattingRule, range, true);
  };
})();
