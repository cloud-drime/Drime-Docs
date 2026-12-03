/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: spreadsheet data
 * tools (sort, filter, validation, duplicates, text to columns, series,
 * solver, protection, pivot tables and slicers) as plain-data commands.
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

  function Asc() {
    return window.Asc;
  }

  function errorName(id) {
    return host.errorName ? host.errorName(id) : String(id);
  }

  function closeEditor() {
    if (host.closeCellEditor) host.closeCellEditor();
  }

  function hex(color) {
    if (!color || typeof color.get_r !== 'function') return null;
    return '#' + [color.get_r(), color.get_g(), color.get_b()].map(function (v) {
      return ('0' + v.toString(16)).slice(-2);
    }).join('');
  }

  function cellInfo() {
    return api.asc_getCellInfo();
  }

  function sortType(kind) {
    var options = Asc().c_oAscSortOptions;
    return {asc: options.Ascending, desc: options.Descending, fill: options.ByColorFill, font: options.ByColorFont}[kind];
  }

  function cellColor(kind) {
    var xfs = cellInfo().asc_getXfs();
    if (kind === 'fill') return xfs.asc_getFillColor();
    if (kind === 'font') return xfs.asc_getFontColor();
    return undefined;
  }

  commands.cellSortExpand = function () {
    closeEditor();
    var result = api.asc_sortCellsRangeExpand();
    var expand = Asc().c_oAscSelectionSortExpand;
    if (result === expand.showExpandMessage) return 'ask';
    if (result === expand.showLockMessage) return 'locked';
    if (result === expand.expandAndNotShowMessage) return 'expand';
    return 'selected';
  };

  commands.cellSort = function (kind, expand) {
    closeEditor();
    api.asc_sortColFilter(sortType(kind), '', undefined, cellColor(kind), !!expand);
    return true;
  };

  var sortProps = null;

  function sortColumns() {
    var list = sortProps.asc_getSortList() || [];
    var columns = [];
    list.forEach(function (name, index) {
      if (name !== undefined) columns.push({index: index, name: String(name)});
    });
    return columns;
  }

  function sortSnapshot() {
    var levels = (sortProps.asc_getLevels() || []).map(function (level) {
      return {index: level.asc_getIndex(), sortBy: level.asc_getSortBy(), descending: level.asc_getDescending() === Asc().c_oAscSortOptions.Descending, color: hex(level.asc_getColor())};
    });
    return {
      hasHeaders: !!sortProps.asc_getHasHeaders(),
      columnSort: sortProps.asc_getColumnSort() !== false,
      lockHeaders: !!sortProps.asc_getLockChangeHeaders(),
      lockOrientation: !!sortProps.asc_getLockChangeOrientation(),
      columns: sortColumns(),
      levels: levels,
      range: sortProps.asc_getRangeStr ? sortProps.asc_getRangeStr() : '',
    };
  }

  commands.cellSortOpen = function (expand) {
    closeEditor();
    sortProps = api.asc_getSortProps(!!expand);
    return sortProps ? sortSnapshot() : null;
  };

  var levelColors = {};

  commands.cellSortLevel = function (index) {
    var props = sortProps.asc_getLevelProps(index);
    if (!props) return {isText: false, fill: [], font: []};
    levelColors[index] = {fill: props.asc_getColorsFill() || [], font: props.asc_getColorsFont() || []};
    return {isText: !!props.asc_getIsTextData(), fill: levelColors[index].fill.map(hex), font: levelColors[index].font.map(hex)};
  };

  commands.cellSortOptions = function (hasHeaders, columnSort) {
    var keep = sortProps.asc_getColumnSort() !== false === columnSort;
    sortProps.asc_setHasHeaders(!!hasHeaders);
    sortProps.asc_setColumnSort(!!columnSort);
    sortProps.asc_updateSortList(keep);
    return sortColumns();
  };

  commands.cellSortAddRange = function (range, columnSort) {
    var check = api.asc_checkDataRange(Asc().c_oAscSelectionDialogType.CustomSort, range, true, !columnSort);
    if (check !== Asc().c_oAscError.ID.No) return {error: errorName(check)};
    var index = sortProps.asc_addBySortList(range);
    return {index: index, columns: sortColumns()};
  };

  commands.cellSortApply = function (settings) {
    var props = new (Asc().CSortProperties)();
    props.asc_setHasHeaders(!!settings.hasHeaders);
    props.asc_setColumnSort(!!settings.columnSort);
    var options = Asc().c_oAscSortOptions;
    props.asc_setLevels(settings.levels.map(function (row) {
      var level = new (Asc().CSortPropertiesLevel)();
      level.asc_setIndex(row.index);
      level.asc_setSortBy(row.sortBy);
      level.asc_setDescending(row.descending ? options.Descending : options.Ascending);
      if (row.sortBy !== options.ByValue) {
        var colors = (levelColors[row.index] || {fill: [], font: []})[row.sortBy === options.ByColorFill ? 'fill' : 'font'];
        level.asc_setColor(row.colorIndex >= 0 ? colors[row.colorIndex] || null : null);
      }
      return level;
    }));
    props.asc_setSelection(sortProps.asc_getSelection());
    api.asc_setSortProps(props, false);
    sortProps = null;
    levelColors = {};
    return true;
  };

  commands.cellSortCancel = function () {
    if (!sortProps) return false;
    var props = new (Asc().CSortProperties)();
    props.asc_setSelection(sortProps.asc_getSelection());
    api.asc_setSortProps(props, true);
    sortProps = null;
    levelColors = {};
    return true;
  };

  commands.cellFilterToggle = function () {
    closeEditor();
    var info = cellInfo();
    var filter = info.asc_getAutoFilterInfo();
    var table = info.asc_getFormatTableInfo();
    var tableName = table ? table.asc_getTableName() : undefined;
    var on = filter ? filter.asc_getIsAutoFilter() : null;
    if (on === null) return false;
    if (tableName || on) api.asc_changeAutoFilter(tableName, Asc().c_oAscChangeFilterOptions.filter, !on);
    else api.asc_addAutoFilter();
    return true;
  };

  commands.cellFilterClearAll = function () {
    api.asc_clearFilter();
    return true;
  };

  commands.cellFilterReapply = function () {
    var table = cellInfo().asc_getFormatTableInfo();
    api.asc_reapplyAutoFilter(table ? table.asc_getTableName() : null);
    return true;
  };

  commands.cellFilterByCell = function (kind) {
    closeEditor();
    var options = new (Asc().AutoFiltersOptions)();
    var object = new (Asc().AutoFilterObj)();
    var types = Asc().c_oAscAutoFilterTypes;
    if (kind === 'fill' || kind === 'font') {
      object.asc_setFilter(new (Asc().ColorFilter)());
      object.asc_setType(types.ColorFilter);
      var colorFilter = object.asc_getFilter();
      colorFilter.asc_setCellColor(kind === 'fill' ? null : false);
      colorFilter.asc_setCColor(cellColor(kind));
    } else {
      object.asc_setFilter(new (Asc().CustomFilters)());
      object.asc_setType(types.CustomFilters);
      var custom = object.asc_getFilter();
      custom.asc_setCustomFilters([new (Asc().CustomFilter)()]);
      custom.asc_setAnd(true);
      custom.asc_getCustomFilters()[0].asc_setOperator(Asc().c_oAscCustomAutoFilter.equals);
    }
    options.asc_setFilterObj(object);
    api.asc_applyAutoFilterByType(options);
    return true;
  };

  var afConfig = null;
  var afColors = {fill: [], font: []};

  function filterSnapshot(config) {
    var object = config.asc_getFilterObj();
    var type = object ? object.asc_getType() : Asc().c_oAscAutoFilterTypes.None;
    var types = Asc().c_oAscAutoFilterTypes;
    var filter = object ? object.asc_getFilter() : null;
    var rect = config.asc_getCellCoord();
    afColors = {fill: config.asc_getColorsFill() || [], font: config.asc_getColorsFont() || []};
    var sdk = document.getElementById('editor_sdk').getBoundingClientRect();
    var snapshot = {
      origin: {x: sdk.left, y: sdk.top},
      cellId: config.asc_getCellId(),
      displayName: config.asc_getDisplayName() || '',
      rect: rect ? {x: rect.asc_getX(), y: rect.asc_getY(), width: rect.asc_getWidth(), height: rect.asc_getHeight()} : null,
      isText: !!config.asc_getIsTextFilter(),
      isDate: !!(config.asc_getIsDateFilter && config.asc_getIsDateFilter()),
      isPivot: !!config.asc_getPivotObj(),
      timeFormat: !!(config.asc_getTimeFormat && config.asc_getTimeFormat()),
      sortState: config.asc_getSortState(),
      sortColor: hex(config.asc_getSortColor()),
      colorsFill: afColors.fill.map(hex),
      colorsFont: afColors.font.map(hex),
      columnName: config.asc_getColumnName ? config.asc_getColumnName() || '' : '',
      type: type,
      values: (config.asc_getValues() || []).map(function (value) {
        var row = {text: value.asc_getText(), visible: !!value.asc_getVisible(), repeats: value.asc_getRepeats ? value.asc_getRepeats() : 1};
        if (value.asc_getIsDateFormat && value.asc_getIsDateFormat()) {
          row.date = [value.asc_getYear(), value.asc_getMonth(), value.asc_getDay(), value.asc_getHour(), value.asc_getMinute(), value.asc_getSecond()];
        }
        return row;
      }),
    };
    if (filter && type === types.CustomFilters) {
      snapshot.custom = {
        and: !!filter.asc_getAnd(),
        conditions: (filter.asc_getCustomFilters() || []).map(function (item) {
          var val = item.asc_getVal();
          return {operator: item.asc_getOperator(), value: val === null || val === undefined ? '' : String(val)};
        }),
      };
    } else if (filter && type === types.Top10) {
      snapshot.top10 = {top: filter.asc_getTop() !== false, percent: !!filter.asc_getPercent(), value: filter.asc_getVal()};
    } else if (filter && type === types.DynamicFilter) {
      snapshot.dynamic = filter.asc_getType();
    } else if (filter && type === types.ColorFilter) {
      snapshot.color = {fill: filter.asc_getCellColor() === null, color: hex(filter.asc_getCColor())};
    }
    var pivotObj = config.asc_getPivotObj();
    if (pivotObj) {
      var dataFields = pivotObj.asc_getDataFields() || [];
      snapshot.pivot = {
        field: dataFields[0] || '',
        dataFields: dataFields.slice(1).map(function (name) {
          return name || '';
        }),
        dataField: pivotObj.asc_getDataFieldIndexFilter() || 0,
        top10Sum: !!pivotObj.asc_getIsTop10Sum(),
        pageFilter: !!pivotObj.asc_getIsPageFilter(),
      };
    }
    return snapshot;
  }

  function pivotDataField(dataField) {
    var pivotObj = afConfig.asc_getPivotObj();
    if (pivotObj) pivotObj.asc_setDataFieldIndexFilter(dataField > 0 ? dataField : 0);
    return pivotObj;
  }

  api.asc_registerCallback('asc_onSetAFDialog', function (config) {
    afConfig = config;
    api.asc_enableKeyEvents(false);
    emit('cell:filter', filterSnapshot(config));
  });

  function applyFilter() {
    var config = afConfig;
    afConfig = null;
    api.asc_enableKeyEvents(true);
    api.asc_applyAutoFilter(config);
    return true;
  }

  function filterObject(type, Class) {
    var object = afConfig.asc_getFilterObj();
    if (object.asc_getType() !== type || !object.asc_getFilter()) {
      object.asc_setFilter(new (Asc()[Class])());
      object.asc_setType(type);
    }
    return object.asc_getFilter();
  }

  var DATE_GROUPS = ['datetimegroupYear', 'datetimegroupMonth', 'datetimegroupDay', 'datetimegroupHour', 'datetimegroupMinute', 'datetimegroupSecond'];

  commands.cellFilterApplyValues = function (visible, grouping) {
    if (!afConfig) return false;
    var values = afConfig.asc_getValues();
    values.forEach(function (value, index) {
      value.asc_setVisible(!!visible[index]);
      if (grouping && grouping[index] !== undefined && grouping[index] !== null && value.asc_setDateTimeGrouping) {
        value.asc_setDateTimeGrouping(Asc().EDateTimeGroup[DATE_GROUPS[grouping[index]]]);
      }
    });
    var pivot = afConfig.asc_getPivotObj();
    if (pivot && pivot.asc_getIsPageFilter && pivot.asc_getIsPageFilter()) pivot.asc_setIsMultipleItemSelectionAllowed(true);
    afConfig.asc_getFilterObj().asc_setType(Asc().c_oAscAutoFilterTypes.Filters);
    return applyFilter();
  };

  commands.cellFilterApplyCustom = function (custom, dataField) {
    if (!afConfig) return false;
    pivotDataField(dataField);
    var object = afConfig.asc_getFilterObj();
    object.asc_setFilter(new (Asc().CustomFilters)());
    object.asc_setType(Asc().c_oAscAutoFilterTypes.CustomFilters);
    var filters = object.asc_getFilter();
    var conditions = custom.conditions.filter(function (condition) {
      return condition.operator > 0;
    });
    filters.asc_setCustomFilters(conditions.map(function () {
      return new (Asc().CustomFilter)();
    }));
    filters.asc_setAnd(!!custom.and);
    filters.asc_getCustomFilters().forEach(function (item, index) {
      item.asc_setOperator(conditions[index].operator);
      item.asc_setVal(String(conditions[index].value));
    });
    return applyFilter();
  };

  commands.cellFilterApplyTop10 = function (top10, dataField) {
    if (!afConfig) return false;
    var pivotObj = pivotDataField(dataField);
    if (pivotObj) pivotObj.asc_setIsTop10Sum(!!top10.sum);
    var object = afConfig.asc_getFilterObj();
    object.asc_setFilter(new (Asc().Top10)());
    object.asc_setType(Asc().c_oAscAutoFilterTypes.Top10);
    var filter = object.asc_getFilter();
    filter.asc_setTop(!!top10.top);
    filter.asc_setPercent(!!top10.percent);
    filter.asc_setVal(Number(top10.value));
    return applyFilter();
  };

  commands.cellFilterApplyDynamic = function (type) {
    if (!afConfig) return false;
    filterObject(Asc().c_oAscAutoFilterTypes.DynamicFilter, 'DynamicFilter').asc_setType(type);
    return applyFilter();
  };

  commands.cellFilterApplyColor = function (fill, index) {
    if (!afConfig) return false;
    var filter = filterObject(Asc().c_oAscAutoFilterTypes.ColorFilter, 'ColorFilter');
    filter.asc_setCellColor(fill ? null : false);
    filter.asc_setCColor(afColors[fill ? 'fill' : 'font'][index] || null);
    return applyFilter();
  };

  commands.cellFilterSort = function (kind, index) {
    if (!afConfig) return false;
    var config = afConfig;
    afConfig = null;
    api.asc_enableKeyEvents(true);
    var color = kind === 'fill' || kind === 'font' ? afColors[kind][index] || null : undefined;
    api.asc_sortColFilter(sortType(kind), config.asc_getCellId(), config.asc_getDisplayName(), color);
    return true;
  };

  commands.cellFilterClearColumn = function () {
    if (!afConfig) return false;
    var config = afConfig;
    afConfig = null;
    api.asc_enableKeyEvents(true);
    api.asc_clearFilterColumn(config.asc_getCellId(), config.asc_getDisplayName());
    return true;
  };

  commands.cellFilterClose = function () {
    afConfig = null;
    api.asc_enableKeyEvents(true);
    return true;
  };

  window.addEventListener(
    'keydown',
    function (event) {
      if (event.key !== 'Escape' || !afConfig) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      emit('cell:filter-escape', Date.now());
    },
    true,
  );

  var validation = null;

  function formulaValue(formula) {
    return formula && formula.asc_getValue ? formula.asc_getValue() || '' : '';
  }

  function validationSnapshot() {
    return {
      type: validation.asc_getType(),
      operator: validation.asc_getOperator(),
      allowBlank: !!validation.asc_getAllowBlank(),
      showDropDown: !validation.asc_getShowDropDown(),
      formula1: formulaValue(validation.asc_getFormula1()),
      formula2: formulaValue(validation.asc_getFormula2()),
      showInput: !!validation.asc_getShowInputMessage(),
      promptTitle: validation.asc_getPromptTitle() || '',
      prompt: validation.asc_getPrompt() || '',
      showError: !!validation.asc_getShowErrorMessage(),
      errorStyle: validation.asc_getErrorStyle() || 0,
      errorTitle: validation.asc_getErrorTitle() || '',
      error: validation.asc_getError() || '',
    };
  }

  commands.cellValidationOpen = function (extend) {
    closeEditor();
    var result = api.asc_getDataValidationProps(extend);
    if (typeof result !== 'object' || !result) {
      return {status: result === Asc().c_oAscError.ID.MoreOneTypeDataValidate ? 'mixed' : 'extend'};
    }
    validation = result;
    return {status: 'ok', props: validationSnapshot(), separator: api.asc_getFunctionArgumentSeparator ? api.asc_getFunctionArgumentSeparator() : ','};
  };

  function setFormula(getter, setter, value) {
    if (!value && !validation[getter]()) return;
    if (!validation[getter]()) validation[setter](new (Asc().CDataFormula)());
    validation[getter]().asc_setValue(value);
  }

  function writeValidation(values) {
    validation.asc_setType(values.type);
    validation.asc_setOperator(values.operator);
    validation.asc_setAllowBlank(!!values.allowBlank);
    validation.asc_setShowDropDown(!values.showDropDown);
    setFormula('asc_getFormula1', 'asc_setFormula1', values.formula1 || '');
    setFormula('asc_getFormula2', 'asc_setFormula2', values.formula2 || '');
    validation.asc_setShowInputMessage(!!values.showInput);
    validation.asc_setPromptTitle(values.promptTitle || '');
    validation.asc_setPrompt(values.prompt || '');
    validation.asc_setShowErrorMessage(!!values.showError);
    validation.asc_setErrorStyle(values.errorStyle || 0);
    validation.asc_setErrorTitle(values.errorTitle || '');
    validation.asc_setError(values.error || '');
  }

  commands.cellValidationCheck = function (values, twoFields) {
    if (!validation) return 'Closed';
    writeValidation(values);
    if (values.type === Asc().c_oAscEDataValidationType.None) return 'No';
    var type = Asc().c_oAscSelectionDialogType.DataValidation;
    var ids = Asc().c_oAscError.ID;
    var first = api.asc_checkDataRange(type, values.formula1 || null, true, undefined, values.type);
    if (first !== ids.No) return errorName(first) + ':1';
    if (twoFields) {
      var second = api.asc_checkDataRange(type, values.formula2 || null, true, undefined, values.type);
      if (second !== ids.No) return errorName(second) + ':2';
    }
    var valid = validation.asc_checkValid();
    return valid === ids.No || valid === undefined || valid === null ? 'No' : errorName(valid);
  };

  commands.cellValidationApply = function (values, applyToAll) {
    if (!validation) return false;
    writeValidation(values);
    if (applyToAll) api.asc_setDataValidation(validation, true);
    api.asc_setDataValidation(validation);
    validation = null;
    return true;
  };

  commands.cellValidationCancel = function () {
    validation = null;
    return true;
  };

  var duplicates = null;

  function duplicateColumns() {
    return (duplicates.asc_getColumnList() || []).map(function (column) {
      return {name: String(column.asc_getVal()), checked: !!column.asc_getVisible()};
    });
  }

  commands.cellDuplicatesOpen = function (expand) {
    closeEditor();
    duplicates = api.asc_getRemoveDuplicates(!!expand);
    if (!duplicates) return null;
    return {hasHeaders: !!duplicates.asc_getHasHeaders(), columns: duplicateColumns()};
  };

  commands.cellDuplicatesHeaders = function (hasHeaders) {
    duplicates.asc_setHasHeaders(!!hasHeaders);
    duplicates.asc_updateColumnList();
    return duplicateColumns();
  };

  commands.cellDuplicatesApply = function (checked) {
    if (!duplicates) return false;
    duplicates.asc_getColumnList().forEach(function (column, index) {
      column.asc_setVisible(!!checked[index]);
    });
    api.asc_setRemoveDuplicates(duplicates, false);
    duplicates = null;
    return true;
  };

  commands.cellDuplicatesCancel = function () {
    if (duplicates) api.asc_setRemoveDuplicates(duplicates, true);
    duplicates = null;
    return true;
  };

  var importText = null;

  commands.cellTextToColumnsStart = function () {
    closeEditor();
    importText = null;
    api.asc_TextImport(new (Asc().asc_CTextOptions)(0, [4], '').asc_getCodePage(), function (text) {
      importText = text || '';
      var detected = importText ? api.asc_getCSVDelimiter(importText) : null;
      emit('cell:text-import', {
        ready: !!importText,
        delimiter: detected ? detected.delimiter : 4,
        delimiterChar: detected ? detected.delimiterChar || '' : '',
        decimal: api.asc_getDecimalSeparator(),
        group: api.asc_getGroupSeparator(),
      });
    }, false);
    return true;
  };

  commands.cellTextToColumnsPreview = function (options) {
    if (!importText) return [];
    var rows = api.asc_parseText(importText, host.textOptions(options)) || [];
    return rows.slice(0, 12).map(function (row) {
      return (row || []).slice(0, 12).map(function (cell) {
        return cell === null || cell === undefined ? '' : String(cell);
      });
    });
  };

  commands.cellTextToColumnsApply = function (options) {
    if (importText === null) return false;
    api.asc_TextToColumns(host.textOptions(options));
    importText = null;
    return true;
  };

  var series = null;

  commands.cellSeriesOpen = function () {
    closeEditor();
    series = api.asc_GetSeriesSettings();
    if (!series) return null;
    var allowed = series.asc_getToolbarMenuAllowedProps ? series.asc_getToolbarMenuAllowedProps() : {};
    return {
      seriesIn: series.asc_getSeriesIn(),
      type: series.asc_getType(),
      dateUnit: series.asc_getDateUnit(),
      trend: !!series.asc_getTrend(),
      step: series.asc_getStepValue(),
      stop: series.asc_getStopValue(),
      allowed: allowed || {},
    };
  };

  commands.cellSeriesApply = function (values) {
    if (!series) return {error: 'Closed'};
    var ids = Asc().c_oAscError.ID;
    series.asc_setSeriesIn(values.seriesIn);
    series.asc_setType(values.type);
    series.asc_setDateUnit(values.dateUnit);
    series.asc_setTrend(!!values.trend);
    if (values.step !== undefined && values.step !== null && values.step !== '') {
      var step = series.asc_isValidStepValue(String(values.step));
      if (step[0] !== ids.No) return {error: 'step'};
      series.asc_setStepValue(step[1]);
    }
    if (values.stop !== undefined && values.stop !== null && values.stop !== '') {
      var stop = series.asc_isValidStopValue(String(values.stop));
      if (stop[0] !== ids.No) return {error: 'stop'};
      series.asc_setStopValue(stop[1]);
    }
    api.asc_FillCells(Asc().c_oAscFillType.series, series);
    series = null;
    return {error: null};
  };

  function fillAllowed() {
    var settings = api.asc_GetSeriesSettings();
    var allowed = settings && settings.asc_getToolbarMenuAllowedProps ? settings.asc_getToolbarMenuAllowedProps() : null;
    return allowed || {};
  }

  commands.cellFillCells = function (type) {
    closeEditor();
    var allowed = fillAllowed();
    var code = Asc().c_oAscFillType[type];
    if (allowed[code] === false) return false;
    api.asc_FillCells(code);
    return true;
  };

  var FILL_KEYS = {KeyD: 'fillDown', KeyR: 'fillRight'};

  window.addEventListener(
    'keydown',
    function (event) {
      var type = FILL_KEYS[event.code];
      if (!type || !(event.ctrlKey || event.metaKey) || event.shiftKey || event.altKey) return;
      if (api.asc_getCellEditMode && api.asc_getCellEditMode()) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      commands.cellFillCells(type);
    },
    true,
  );

  var solver = null;

  function constraintsOf(params) {
    var list = params.asc_getConstraints() || {};
    var rows = [];
    Object.keys(list).forEach(function (key) {
      var item = list[key];
      if (!item) return;
      rows.push({index: Number(key), cellRef: item.cellRef, operator: item.operator, constraint: item.constraint, isNotSupported: !!item.isNotSupported});
    });
    return rows;
  }

  function solverSnapshot() {
    var options = solver.asc_getOptions();
    return {
      objective: solver.asc_getObjectiveFunction() || '',
      optimizeTo: solver.asc_getOptimizeResultTo(),
      valueOf: solver.asc_getValueOf(),
      changing: solver.asc_getChangingCells() || '',
      constraints: constraintsOf(solver),
      nonNegative: !!solver.asc_getVariablesNonNegative(),
      method: solver.asc_getSolvingMethod(),
      options: {
        precision: options.asc_getConstraintPrecision(),
        autoScaling: !!options.asc_getAutomaticScaling(),
        maxTime: options.asc_getMaxTime(),
        iterations: options.asc_getIterations(),
      },
    };
  }

  commands.cellSolverOpen = function () {
    closeEditor();
    solver = api.asc_GetSolverParams();
    return solver ? solverSnapshot() : null;
  };

  commands.cellSolverConstraint = function (action, index, value) {
    if (action === 'add') solver.asc_addConstraint(index, value);
    else if (action === 'edit') solver.asc_editConstraint(index, value);
    else solver.asc_removeConstraint(index);
    return constraintsOf(solver);
  };

  commands.cellSolverReset = function () {
    solver.asc_resetAll();
    return solverSnapshot();
  };

  commands.cellSolverStart = function (values) {
    if (!solver) return false;
    solver.asc_setObjectiveFunction(values.objective);
    solver.asc_setOptimizeResultTo(values.optimizeTo);
    solver.asc_setValueOf(Number(values.valueOf) || 0);
    solver.asc_setChangingCells(values.changing);
    solver.asc_setVariablesNonNegative(!!values.nonNegative);
    solver.asc_setSolvingMethod(values.method);
    var options = solver.asc_getOptions();
    options.asc_setConstraintPrecision(values.options.precision);
    options.asc_setAutomaticScaling(!!values.options.autoScaling);
    options.asc_setMaxTime(values.options.maxTime);
    options.asc_setIterations(values.options.iterations);
    var params = solver;
    solver = null;
    api.asc_StartSolver(params);
    return true;
  };

  commands.cellSolverClose = function () {
    if (solver) api.asc_CloseSolver(false);
    solver = null;
    return true;
  };

  var SHEET_FLAGS = ['SelectLockedCells', 'SelectUnlockedCells', 'FormatCells', 'FormatColumns', 'FormatRows', 'InsertColumns', 'InsertRows', 'InsertHyperlinks', 'DeleteColumns', 'DeleteRows', 'Sort', 'AutoFilter', 'PivotTables', 'Objects', 'Scenarios'];

  commands.cellProtection = function () {
    var sheet = api.asc_getProtectedSheet();
    var workbook = api.asc_getProtectedWorkbook();
    var allowed = {};
    SHEET_FLAGS.forEach(function (flag) {
      allowed[flag] = sheet ? !sheet['asc_get' + flag]() : true;
    });
    var xfs = cellInfo().asc_getXfs();
    return {
      sheet: !!api.asc_isProtectedSheet(),
      sheetPassword: !!(sheet && api.asc_isProtectedSheet() && sheet.asc_isPassword()),
      workbook: !!api.asc_isProtectedWorkbook(),
      workbookPassword: !!(workbook && api.asc_isProtectedWorkbook() && workbook.asc_isPassword()),
      allowed: allowed,
      cellLocked: xfs ? xfs.asc_getLocked() !== false : true,
      formulaHidden: xfs ? !!xfs.asc_getHidden() : false,
    };
  };

  commands.cellProtectSheet = function (password, allowed) {
    var props = api.asc_getProtectedSheet();
    SHEET_FLAGS.forEach(function (flag) {
      if (allowed && allowed[flag] !== undefined) props['asc_set' + flag](!allowed[flag]);
    });
    props.asc_setSheet(password || undefined);
    api.asc_setProtectedSheet(props);
    return true;
  };

  commands.cellUnprotectSheet = function (password) {
    var props = api.asc_getProtectedSheet();
    if (props.asc_isPassword()) props.asc_setSheet(password || '');
    else props.asc_setSheet();
    api.asc_setProtectedSheet(props);
    return true;
  };

  commands.cellProtectWorkbook = function (password) {
    var props = api.asc_getProtectedWorkbook();
    props.asc_setLockStructure(password || undefined);
    api.asc_setProtectedWorkbook(props);
    return true;
  };

  commands.cellUnprotectWorkbook = function (password) {
    var props = api.asc_getProtectedWorkbook();
    if (props.asc_isPassword()) props.asc_setLockStructure(password || '');
    else props.asc_setLockStructure();
    api.asc_setProtectedWorkbook(props);
    return true;
  };

  var rangesCache = [];

  commands.cellProtectedRanges = function () {
    rangesCache = api.asc_getProtectedRanges() || [];
    return rangesCache.map(function (range, index) {
      return {key: index, name: range.asc_getName() || '', ref: range.asc_getSqref() || '', hasPassword: !!range.asc_isPassword(), locked: !!range.asc_getIsLock()};
    });
  };

  commands.cellCheckRangeName = function (name) {
    var reason = api.asc_checkProtectedRangeName(name);
    var reasons = Asc().c_oAscDefinedNameReason;
    return reason === reasons.OK ? 'OK' : reason === reasons.Existed ? 'Existed' : 'WrongName';
  };

  commands.cellSaveProtectedRanges = function (changes, removed) {
    var changed = changes.map(function (change) {
      var range = change.key === null || change.key === undefined ? new (Asc().CProtectedRange)() : rangesCache[change.key];
      range.asc_setName(change.name);
      range.asc_setSqref(change.ref);
      if (change.password) range.asc_setPassword(change.password);
      return range;
    });
    var deleted = removed.map(function (key) {
      return rangesCache[key];
    }).filter(Boolean);
    api.asc_setProtectedRanges(changed, deleted);
    return commands.cellProtectedRanges();
  };

  function pivotTable() {
    var info = cellInfo();
    return info ? info.asc_getPivotTableInfo() : null;
  }

  commands.cellPivotCreateOptions = function () {
    closeEditor();
    var options = api.asc_getAddPivotTableOptions();
    var names = [];
    for (var i = 0; i < api.asc_getWorksheetsCount(); i++) names.push(api.asc_getWorksheetName(i).toLowerCase());
    var index = 0;
    var name;
    do {
      index++;
      name = 'Sheet' + index;
    } while (names.indexOf(name.toLowerCase()) >= 0);
    return {range: options ? options.asc_getRange() || '' : '', sheetName: name};
  };

  commands.cellPivotInsert = function (source, newSheet, target) {
    if (newSheet) api.asc_insertPivotNewWorksheet(source, target);
    else api.asc_insertPivotExistingWorksheet(source, target);
    return true;
  };

  function fieldNames(pivot) {
    var cache = pivot.asc_getCacheFields() || [];
    var fields = pivot.asc_getPivotFields() || [];
    return fields.map(function (field, index) {
      return field.asc_getName() || (cache[index] ? cache[index].asc_getName() : '') || '';
    });
  }

  function areaItems(list, names) {
    return (list || [])
      .map(function (item, position) {
        var index = item.asc_getIndex();
        return {index: index, position: position, name: index === -2 ? null : names[index]};
      })
      .filter(function (item) {
        return item.index > -1 || item.index === -2;
      });
  }

  commands.cellPivotInfo = function () {
    var pivot = pivotTable();
    if (!pivot) return null;
    var names = fieldNames(pivot);
    var rows = areaItems(pivot.asc_getRowFields(), names);
    var columns = areaItems(pivot.asc_getColumnFields(), names);
    var filters = areaItems(pivot.asc_getPageFields(), names).filter(function (item) {
      return item.index > -1;
    });
    var values = (pivot.asc_getDataFields() || [])
      .map(function (field, position) {
        return {index: field.asc_getIndex(), position: position, name: field.asc_getName() || names[field.asc_getIndex()]};
      })
      .filter(function (item) {
        return item.index > -1;
      });
    var used = {};
    [rows, columns, filters, values].forEach(function (area) {
      area.forEach(function (item) {
        used[item.index] = true;
      });
    });
    var style = pivot.asc_getStyleInfo();
    return {
      name: pivot.asc_getName(),
      fields: names.map(function (name, index) {
        return {index: index, name: name, checked: !!used[index]};
      }),
      rows: rows,
      columns: columns,
      filters: filters,
      values: values,
      rowGrandTotals: pivot.asc_getRowGrandTotals() !== false,
      colGrandTotals: pivot.asc_getColGrandTotals() !== false,
      showHeaders: pivot.asc_getShowHeaders() !== false,
      autoFormatting: pivot.asc_getUseAutoFormatting() !== false,
      pageOverThenDown: !!pivot.asc_getPageOverThenDown(),
      pageWrap: pivot.asc_getPageWrap() || 0,
      dataRef: pivot.asc_getDataRef() || '',
      title: pivot.asc_getTitle() || '',
      description: pivot.asc_getDescription() || '',
      style: style
        ? {name: style.asc_getName() || '', rowHeaders: !!style.asc_getShowRowHeaders(), colHeaders: !!style.asc_getShowColHeaders(), rowStripes: !!style.asc_getShowRowStripes(), colStripes: !!style.asc_getShowColStripes()}
        : null,
      canExpand: !!pivot.asc_canExpandCollapseByActiveCell(api),
    };
  };

  var PIVOT_ACTIONS = {
    add: 'asc_addField',
    remove: 'asc_removeField',
    addRow: 'asc_addRowField',
    addCol: 'asc_addColField',
    addData: 'asc_addDataField',
    addPage: 'asc_addPageField',
    removeNoData: 'asc_removeNoDataField',
    removeData: 'asc_removeDataField',
    toRow: 'asc_moveToRowField',
    toCol: 'asc_moveToColField',
    toData: 'asc_moveToDataField',
    toPage: 'asc_moveToPageField',
    moveRow: 'asc_moveRowField',
    moveCol: 'asc_moveColField',
    moveData: 'asc_moveDataField',
    movePage: 'asc_movePageField',
  };

  commands.cellPivotAction = function (action) {
    var pivot = pivotTable();
    if (!pivot) return null;
    var args = [api].concat(Array.prototype.slice.call(arguments, 1));
    if (PIVOT_ACTIONS[action]) pivot[PIVOT_ACTIONS[action]].apply(pivot, args);
    else if (action === 'refresh') pivot.asc_refresh(api);
    else if (action === 'refreshAll') api.asc_refreshAllPivots();
    else if (action === 'select') pivot.asc_select(api);
    else if (action === 'expand') pivot.asc_setExpandCollapseByActiveCell(api, !!arguments[1], !!arguments[2]);
    else if (action === 'details') api.asc_pivotShowDetails(pivot);
    return true;
  };

  commands.cellPivotSet = function (values) {
    var pivot = pivotTable();
    if (!pivot) return false;
    var props = new (Asc().CT_pivotTableDefinition)();
    var setters = {
      name: 'asc_setName',
      compact: 'asc_setCompact',
      outline: 'asc_setOutline',
      fillDownLabels: 'asc_setFillDownLabelsDefault',
      insertBlankRow: 'asc_setInsertBlankRow',
      defaultSubtotal: 'asc_setDefaultSubtotal',
      subtotalTop: 'asc_setSubtotalTop',
      rowGrandTotals: 'asc_setRowGrandTotals',
      colGrandTotals: 'asc_setColGrandTotals',
      pageOverThenDown: 'asc_setPageOverThenDown',
      pageWrap: 'asc_setPageWrap',
      showHeaders: 'asc_setShowHeaders',
      autoFormatting: 'asc_setUseAutoFormatting',
      dataRef: 'asc_setDataRef',
      title: 'asc_setTitle',
      description: 'asc_setDescription',
    };
    Object.keys(values).forEach(function (key) {
      if (setters[key] && values[key] !== undefined) props[setters[key]](values[key]);
    });
    pivot.asc_set(api, props);
    return true;
  };

  commands.cellPivotStyle = function (option, value) {
    var pivot = pivotTable();
    if (!pivot) return false;
    var style = pivot.asc_getStyleInfo();
    var setters = {name: 'asc_setName', rowHeaders: 'asc_setShowRowHeaders', colHeaders: 'asc_setShowColHeaders', rowStripes: 'asc_setShowRowStripes', colStripes: 'asc_setShowColStripes'};
    style[setters[option]](api, pivot, value);
    return true;
  };

  commands.cellPivotStyles = function () {
    var pivot = pivotTable();
    if (!pivot) return [];
    return (api.asc_getTablePictures(pivot, true) || []).map(function (item) {
      return {name: item.asc_getName(), label: item.asc_getDisplayName(), custom: !!item.asc_getType(), image: item.asc_getImage()};
    });
  };

  var SUBTOTALS = ['Sum', 'CountA', 'Avg', 'Max', 'Min', 'Product', 'Count', 'StdDev', 'StdDevP', 'Var', 'VarP'];

  commands.cellPivotField = function (index) {
    var pivot = pivotTable();
    var field = pivot.asc_getPivotFields()[index];
    var types = Asc().c_oAscItemType;
    var subtotals = field.asc_getSubtotals ? field.asc_getSubtotals(true) || [] : [];
    return {
      sourceName: pivot.getCacheFieldName(index),
      name: pivot.getPivotFieldName(index),
      outline: !!field.asc_getOutline(),
      compact: !!(field.asc_getOutline() && field.asc_getCompact()),
      fillDownLabels: !!field.asc_getFillDownLabelsDefault(),
      insertBlankRow: !!field.asc_getInsertBlankRow(),
      defaultSubtotal: !!field.asc_getDefaultSubtotal(),
      subtotalTop: !!field.asc_getSubtotalTop(),
      showAll: !!field.asc_getShowAll(),
      subtotals: SUBTOTALS.filter(function (name) {
        return subtotals.indexOf(types[name]) >= 0;
      }),
    };
  };

  commands.cellPivotSetField = function (index, values) {
    var pivot = pivotTable();
    var field = pivot.asc_getPivotFields()[index];
    var next = new (Asc().CT_PivotField)();
    var types = Asc().c_oAscItemType;
    next.asc_setName(values.name);
    next.asc_setOutline(!!values.outline);
    next.asc_setCompact(!!values.outline && !!values.compact);
    next.asc_setFillDownLabelsDefault(!!values.fillDownLabels);
    next.asc_setInsertBlankRow(!!values.insertBlankRow);
    next.asc_setDefaultSubtotal(!!values.defaultSubtotal);
    next.asc_setSubtotalTop(!!values.subtotalTop);
    next.asc_setShowAll(!!values.showAll);
    if (values.defaultSubtotal) {
      next.asc_setSubtotals(values.subtotals.map(function (name) {
        return types[name];
      }));
    }
    field.asc_set(api, pivot, index, next);
    return true;
  };

  commands.cellPivotDataField = function (position) {
    var pivot = pivotTable();
    var field = pivot.asc_getDataFields()[position];
    var cache = pivot.asc_getCacheFields();
    var names = fieldNames(pivot);
    var base = field.asc_getBaseField();
    var baseItems = [];
    if (base !== undefined && base !== null && pivot.asc_getPivotFields()[base]) {
      baseItems = (pivot.asc_getPivotFields()[base].asc_getBaseItemObject(cache[base]) || []).map(function (item) {
        return {value: item.baseItem, name: String(item.name)};
      });
    }
    return {
      sourceName: cache[field.asc_getIndex()].asc_getName(),
      name: field.asc_getName(),
      subtotal: field.asc_getSubtotal(),
      showDataAs: field.asc_getShowDataAs(),
      baseField: base,
      baseItem: field.asc_getBaseItem(),
      fields: names,
      baseItems: baseItems,
    };
  };

  commands.cellPivotBaseItems = function (base) {
    var pivot = pivotTable();
    var cache = pivot.asc_getCacheFields();
    return (pivot.asc_getPivotFields()[base].asc_getBaseItemObject(cache[base]) || []).map(function (item) {
      return {value: item.baseItem, name: String(item.name)};
    });
  };

  commands.cellPivotSetDataField = function (position, values) {
    var pivot = pivotTable();
    var field = pivot.asc_getDataFields()[position];
    var next = new (Asc().CT_DataField)();
    next.asc_setName(values.name);
    next.asc_setSubtotal(values.subtotal);
    next.asc_setShowDataAs(values.showDataAs);
    if (values.baseField !== undefined && values.baseField !== null) next.asc_setBaseField(values.baseField);
    if (values.baseItem !== undefined && values.baseItem !== null) next.asc_setBaseItem(values.baseItem);
    if (values.numFormat) next.asc_setNumFormat(values.numFormat);
    field.asc_set(api, pivot, position, next);
    return true;
  };

  var lastMath = null;

  api.asc_registerCallback('asc_onSelectionMathChanged', function (info) {
    lastMath = info;
  });

  commands.cellColumnStats = function (column) {
    closeEditor();
    var saved = String(api.asc_getActiveRangeStr(Asc().referenceType.A) || 'A1').replace(/\$/g, '');
    var target = column || saved.split(':')[0].replace(/[0-9]/g, '').split('!').pop();
    lastMath = null;
    api.asc_findCell(target + ':' + target);
    var math = lastMath;
    api.asc_findCell(saved);
    if (!math) return {column: target, ready: false};
    return {
      column: target,
      ready: true,
      count: math.asc_getCount(),
      numbers: math.asc_getCountNumbers(),
      sum: math.asc_getSum(),
      average: math.asc_getAverage(),
      min: math.asc_getMin(),
      max: math.asc_getMax(),
    };
  };

  function pivotFilter(info) {
    return info.asc_getFilter() || info.asc_getFilterRow() || info.asc_getFilterCol() || null;
  }

  commands.cellPivotContext = function () {
    var pivot = pivotTable();
    var info = pivot ? api.asc_getPivotInfo() : null;
    if (!info) return null;
    var filter = pivotFilter(info);
    var object = filter && filter.asc_getFilterObj ? filter.asc_getFilterObj() : null;
    var dataIndex = info.asc_getDataFieldIndex();
    var pivotIndex = info.asc_getPivotFieldIndex();
    var names = fieldNames(pivot);
    var dataField = dataIndex > -1 ? pivot.asc_getDataFields()[dataIndex] : null;
    return {
      pivotIndex: pivotIndex,
      dataIndex: dataIndex,
      field: dataField ? dataField.asc_getName() : pivotIndex > -1 ? names[pivotIndex] : null,
      source: dataField ? pivot.asc_getCacheFields()[dataField.asc_getIndex()].asc_getName() : null,
      subtotal: dataField ? dataField.asc_getSubtotal() : null,
      showDataAs: dataField ? dataField.asc_getShowDataAs() : null,
      grandTotal: !!(info.asc_getRowGrandTotals() || info.asc_getColGrandTotals()),
      canGroup: !!info.asc_canGroup(),
      canExpand: !!info.asc_canExpandCollapse(),
      canShowDetails: !!info.asc_showDetails(),
      canSort: !!filter,
      filtered: !!(object && object.asc_getType() !== Asc().c_oAscAutoFilterTypes.None),
    };
  };

  commands.cellPivotContextAction = function (action, value) {
    var pivot = pivotTable();
    var info = pivot ? api.asc_getPivotInfo() : null;
    if (!info) return false;
    var dataIndex = info.asc_getDataFieldIndex();
    var pivotIndex = info.asc_getPivotFieldIndex();
    var filter = pivotFilter(info);
    if (action === 'expand') pivot.asc_setExpandCollapseByActiveCell(api, !!value.all, !!value.visible);
    else if (action === 'group') api.asc_groupPivot();
    else if (action === 'ungroup') api.asc_ungroupPivot();
    else if (action === 'details') api.asc_pivotShowDetails(pivot);
    else if (action === 'sort' && filter) api.asc_sortColFilter(sortType(value), filter.asc_getCellId(), filter.asc_getDisplayName());
    else if (action === 'clearFilter' && filter) api.asc_clearFilterColumn(filter.asc_getCellId(), filter.asc_getDisplayName());
    else if (action === 'remove') {
      if (dataIndex > -1 && (info.asc_getRowGrandTotals() || info.asc_getColGrandTotals())) {
        var props = new (Asc().CT_pivotTableDefinition)();
        props.asc_setRowGrandTotals(info.asc_getRowGrandTotals() ? false : pivot.asc_getRowGrandTotals());
        props.asc_setColGrandTotals(info.asc_getColGrandTotals() ? false : pivot.asc_getColGrandTotals());
        pivot.asc_set(api, props);
      } else if (dataIndex > -1) pivot.asc_removeDataField(api, pivot.asc_getDataFields()[dataIndex].asc_getIndex(), dataIndex);
      else if (pivotIndex > -1) pivot.asc_removeNoDataField(api, pivotIndex);
    } else if ((action === 'summarize' || action === 'showAs') && dataIndex > -1) {
      var field = pivot.asc_getDataFields()[dataIndex];
      var next = new (Asc().CT_DataField)();
      if (action === 'summarize') {
        next.asc_setSubtotal(value.subtotal);
        if (value.name) next.asc_setName(value.name);
      } else next.asc_setShowDataAs(value);
      field.asc_set(api, pivot, dataIndex, next);
    }
    return true;
  };

  var GROUP_UNITS = ['Seconds', 'Minutes', 'Hours', 'Days', 'Months', 'Quarters', 'Years'];
  var GROUP_NUMBER = /^\s*-?[0-9]+[,.]?[0-9]*\s*$/;
  var pivotGroup = null;

  function groupValue(rangePr, date, start) {
    var value = date ? (start ? rangePr.asc_getStartDateText() : rangePr.asc_getEndDateText()) : start ? rangePr.asc_getStartNum() : rangePr.asc_getEndNum();
    return value === null || value === undefined ? '' : String(value);
  }

  function groupUnitName(type) {
    var units = Asc().c_oAscGroupBy;
    for (var i = 0; i < GROUP_UNITS.length; i++) if (units[GROUP_UNITS[i]] === type) return GROUP_UNITS[i];
    return null;
  }

  api.asc_registerCallback('asc_onShowPivotGroupDialog', function (rangePr, dateTypes, defRangePr) {
    var date = !!dateTypes;
    var interval = rangePr.asc_getGroupInterval();
    pivotGroup = {rangePr: rangePr, date: date};
    emit('cell:pivot-group', {
      date: date,
      autoStart: !!rangePr.asc_getAutoStart(),
      autoEnd: !!rangePr.asc_getAutoEnd(),
      start: groupValue(rangePr, date, true),
      end: groupValue(rangePr, date, false),
      by: date || interval === null || interval === undefined ? '' : String(interval),
      days: date ? Number(interval) || 1 : 1,
      units: date ? dateTypes.map(groupUnitName).filter(Boolean) : [],
      defaults: defRangePr ? {start: groupValue(defRangePr, date, true), end: groupValue(defRangePr, date, false)} : null,
    });
  });

  function groupNumber(text) {
    return parseFloat(String(text).replace(',', '.'));
  }

  commands.cellPivotGroupApply = function (values) {
    if (!pivotGroup) return {error: 'closed'};
    var rangePr = pivotGroup.rangePr;
    var types;
    if (pivotGroup.date) {
      rangePr.asc_setStartDateText(String(values.start));
      var startDate = rangePr.asc_getStartDate();
      if (isNaN(startDate)) return {error: 'start'};
      rangePr.asc_setEndDateText(String(values.end));
      var endDate = rangePr.asc_getEndDate();
      if (isNaN(endDate)) return {error: 'end'};
      if (endDate < startDate) return {error: 'order'};
      var units = Asc().c_oAscGroupBy;
      types = (values.units || [])
        .map(function (name) {
          return units[name];
        })
        .filter(function (type) {
          return type !== undefined;
        });
      if (!types.length) return {error: 'units'};
      rangePr.asc_setGroupInterval(Math.max(1, Math.min(32767, Math.round(Number(values.days) || 1))));
    } else {
      if (!GROUP_NUMBER.test(String(values.start))) return {error: 'start'};
      if (!GROUP_NUMBER.test(String(values.end))) return {error: 'end'};
      if (groupNumber(values.end) < groupNumber(values.start)) return {error: 'order'};
      if (!GROUP_NUMBER.test(String(values.by))) return {error: 'by'};
      rangePr.asc_setStartNum(groupNumber(values.start));
      rangePr.asc_setEndNum(groupNumber(values.end));
      rangePr.asc_setGroupInterval(groupNumber(values.by));
    }
    rangePr.asc_setAutoStart(!!values.autoStart);
    rangePr.asc_setAutoEnd(!!values.autoEnd);
    pivotGroup = null;
    api.asc_groupPivot(rangePr, types);
    return {error: null};
  };

  commands.cellPivotGroupCancel = function () {
    pivotGroup = null;
    return true;
  };

  var CALC_ERRORS = ['PivotItemNameNotFound', 'CalculatedItemInPageField', 'NotUniqueFieldWithCalculated', 'WrongDataFieldSubtotalForCalculatedItems', 'PivotFieldCustomSubtotalsWithCalculatedItems'];
  var calc = null;

  function calcError(id) {
    var ids = Asc().c_oAscError.ID;
    if (!id || id === ids.No) return null;
    for (var i = 0; i < CALC_ERRORS.length; i++) if (ids[CALC_ERRORS[i]] === id) return CALC_ERRORS[i];
    return 'Default';
  }

  function calcItems() {
    return (calc.pivot.asc_getItemsObjectWithFormulas(calc.fld) || []).map(function (item) {
      var name = String(item.name);
      return {name: name, formula: item.formula ? String(item.formula) : null, ref: calc.pivot.asc_convertNameToFormula(name)};
    });
  }

  function calcSnapshot(error) {
    return {field: calc.pivot.asc_getCacheFields()[calc.fld].asc_getName(), error: error, items: calcItems()};
  }

  function calcUniqueName(name) {
    var names = calcItems().map(function (item) {
      return item.name;
    });
    if (names.indexOf(name) < 0) return name;
    var index = 1;
    while (names.indexOf(name + ' (' + index + ')') >= 0) index++;
    return name + ' (' + index + ')';
  }

  commands.cellPivotCalcState = function () {
    var pivot = pivotTable();
    return !!(pivot && pivot.asc_canChangeCalculatedItemByActiveCell());
  };

  commands.cellPivotCalcOpen = function () {
    closeEditor();
    calc = null;
    var pivot = pivotTable();
    if (!pivot) return null;
    var fld = pivot.asc_getFieldIndexByActiveCell();
    if (fld === null || fld === undefined || fld < 0 || !pivot.asc_canChangeCalculatedItemByActiveCell()) return {field: '', error: 'Default', items: []};
    calc = {pivot: pivot, fld: fld};
    return calcSnapshot(calcError(pivot.asc_hasTablesErrorForCalculatedItems(fld)));
  };

  commands.cellPivotCalcChange = function (action, name, formula) {
    if (!calc) return null;
    var pivot = calc.pivot;
    var converted = null;
    if (action !== 'remove') {
      var text = String(formula || '').trim();
      converted = text[0] !== '=' ? Asc().c_oAscError.ID.PivotItemNameNotFound : pivot.asc_convertCalculatedFormula(text.slice(1), calc.fld);
      if (typeof converted === 'number') return {formulaError: calcError(converted) || 'Default'};
    }
    var result = null;
    if (action === 'add') result = pivot.asc_addCalculatedItem(api, calc.fld, calcUniqueName(String(name)), String(converted));
    else if (action === 'modify') result = pivot.asc_modifyCalculatedItem(api, calc.fld, String(name), String(converted));
    else if (action === 'remove') pivot.asc_removeCalculatedItem(api, calc.fld, String(name));
    calc.pivot = pivotTable() || pivot;
    var error = calcError(result);
    if (!error) error = calc.pivot.asc_canChangeCalculatedItemByActiveCell() ? calcError(calc.pivot.asc_hasTablesErrorForCalculatedItems(calc.fld)) : 'Default';
    return calcSnapshot(error);
  };

  commands.cellPivotCalcClose = function () {
    calc = null;
    return true;
  };

  commands.cellTableAction = function (action, option) {
    var table = cellInfo().asc_getFormatTableInfo();
    if (!table) return false;
    var name = table.asc_getTableName();
    if (action === 'insert') api.asc_insertCellsInTable(name, Asc().c_oAscInsertOptions[option]);
    else if (action === 'delete') api.asc_deleteCellsInTable(name, Asc().c_oAscDeleteOptions[option]);
    else if (action === 'select') api.asc_changeSelectionFormatTable(name, Asc().c_oAscChangeSelectionFormatTable[option]);
    else if (action === 'convert') api.asc_convertTableToRange(name);
    return true;
  };

  var listValues = null;
  var LIST_REACH = 18;
  var relayed = typeof WeakSet === 'function' ? new WeakSet() : null;

  function sdkRect() {
    return document.getElementById('editor_sdk').getBoundingClientRect();
  }

  function activeCellRect() {
    var near = api.asc_getActiveCellCoord(false);
    var far = api.asc_getActiveCellCoord(true);
    return {x: near.asc_getX(), y: far.asc_getY(), width: far.asc_getX() + far.asc_getWidth() - near.asc_getX(), height: far.asc_getHeight()};
  }

  api.asc_registerCallback('asc_onValidationListMenu', function (texts, values) {
    if (!texts || !texts.length) return;
    listValues = values || texts;
    var sdk = sdkRect();
    var info = cellInfo();
    emit('cell:list-menu', {
      at: Date.now(),
      items: texts.map(function (text) {
        return text === null || text === undefined ? '' : String(text);
      }),
      current: info ? String(info.asc_getText() || '') : '',
      origin: {x: sdk.left, y: sdk.top},
      rect: activeCellRect(),
    });
  });

  commands.cellListPick = function (index) {
    if (!listValues || index < 0 || index >= listValues.length) return false;
    api.asc_insertInCell(listValues[index], Asc().c_oAscPopUpSelectorType.None, false);
    return true;
  };

  function openList() {
    closeEditor();
    var event = new KeyboardEvent('keydown', {key: 'ArrowDown', code: 'ArrowDown', altKey: true, bubbles: true, cancelable: true});
    Object.defineProperty(event, 'keyCode', {get: function () { return 40; }});
    Object.defineProperty(event, 'which', {get: function () { return 40; }});
    (document.activeElement || document).dispatchEvent(event);
  }

  var pendingList = null;

  function editing() {
    return !!(api.asc_getCellEditMode && api.asc_getCellEditMode());
  }

  function listChip() {
    if (editing()) return null;
    return window.DocsLook && window.DocsLook.listChip ? window.DocsLook.listChip() : null;
  }

  function chipAt(x, y) {
    if (editing() || !window.DocsLook) return null;
    var hit = window.DocsLook.listChipAt ? window.DocsLook.listChipAt(x, y) : null;
    if (hit) return hit;
    var chip = listChip();
    return chip && within(x, y, chip.target) ? {active: true} : null;
  }

  function onGrid(event) {
    var target = event.target;
    return !!target && target.tagName === 'CANVAS' && /^ws-canvas/.test(target.id || '') && document.getElementById('editor_sdk').contains(target);
  }

  function within(x, y, box) {
    return x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h;
  }

  function relay(event, clientX) {
    var copy = new PointerEvent(event.type, {
      bubbles: true,
      cancelable: true,
      composed: true,
      view: window,
      detail: event.detail,
      screenX: event.screenX + clientX - event.clientX,
      screenY: event.screenY,
      clientX: clientX,
      clientY: event.clientY,
      ctrlKey: event.ctrlKey,
      shiftKey: event.shiftKey,
      altKey: event.altKey,
      metaKey: event.metaKey,
      button: event.button,
      buttons: event.buttons,
      pointerId: event.pointerId,
      width: event.width,
      height: event.height,
      pressure: event.pressure,
      pointerType: event.pointerType,
      isPrimary: event.isPrimary,
    });
    relayed.add(copy);
    event.target.dispatchEvent(copy);
  }

  function onListPointer(event) {
    if (relayed && relayed.has(event)) return;
    if (!onGrid(event)) return;
    var sdk = sdkRect();
    var x = event.clientX - sdk.left;
    var y = event.clientY - sdk.top;
    var press = event.type === 'pointerdown' || event.type === 'mousedown';
    if (press && event.button === 0 && !event.shiftKey && !event.ctrlKey && !event.metaKey) {
      var hit = chipAt(x, y);
      if (hit && hit.active) {
        event.preventDefault();
        event.stopImmediatePropagation();
        if (event.type === 'pointerdown') openList();
        return;
      }
      if (event.type === 'pointerdown') pendingList = hit ? {row: hit.row, col: hit.col} : null;
    }
    var chip = listChip();
    if (!chip) return;
    if (!relayed || event.type === 'mousedown' || event.pointerType !== 'mouse' || (event.type === 'pointermove' && event.buttons)) return;
    var right = chip.cell.x + chip.cell.w;
    if (x < right || x > right + LIST_REACH || y < chip.cell.y || y > chip.cell.y + chip.cell.h) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    relay(event, sdk.left + right + LIST_REACH + 1);
  }

  window.addEventListener('pointerdown', onListPointer, true);
  window.addEventListener('mousedown', onListPointer, true);
  window.addEventListener('pointermove', onListPointer, true);

  window.addEventListener(
    'pointerup',
    function (event) {
      var wanted = pendingList;
      pendingList = null;
      if (!wanted || event.button !== 0) return;
      var sdk = sdkRect();
      var hit = chipAt(event.clientX - sdk.left, event.clientY - sdk.top);
      if (hit && hit.active && hit.row === wanted.row && hit.col === wanted.col) setTimeout(openList, 0);
    },
    true,
  );

  window.addEventListener('pointermove', function (event) {
    if (event.buttons || !onGrid(event)) return;
    var sdk = sdkRect();
    var outer = document.getElementById('ws-canvas-outer');
    if (outer && chipAt(event.clientX - sdk.left, event.clientY - sdk.top)) outer.style.cursor = 'pointer';
  });

  commands.cellSlicerFields = function () {
    return api.asc_beforeInsertSlicer() || [];
  };

  commands.cellInsertSlicers = function (names) {
    api.asc_insertSlicer(names);
    return true;
  };

  var EMU_PER_MM = 36000;

  function slicerImage() {
    var elements = api.asc_getGraphicObjectProps() || [];
    for (var i = elements.length - 1; i >= 0; i--) {
      if (elements[i].asc_getObjectType() !== Asc().c_oAscTypeSelectElement.Image) continue;
      var value = elements[i].asc_getObjectValue();
      if (value && value.asc_getSlicerProperties && value.asc_getSlicerProperties()) return value;
    }
    return null;
  }

  function flag(value) {
    return value === null || value === undefined ? null : !!value;
  }

  function slicerSnapshot(image) {
    var slicer = image.asc_getSlicerProperties();
    var position = image.get_Position ? image.get_Position() : null;
    var name = slicer.asc_getName();
    return {
      name: name === null || name === undefined ? null : String(name),
      caption: slicer.asc_getCaption() || '',
      showCaption: flag(slicer.asc_getShowCaption()),
      sourceName: slicer.asc_getSourceName() || '',
      nameInFormulas: slicer.asc_getNameInFormulas() || '',
      descending: slicer.asc_getSortOrder() === Asc().ST_tabularSlicerCacheSortOrder.Descending,
      hideNoData: flag(slicer.asc_getHideItemsWithNoData()),
      indicateNoData: flag(slicer.asc_getIndicateItemsWithNoData()),
      showNoDataLast: flag(slicer.asc_getShowItemsWithNoDataLast()),
      columns: slicer.asc_getColumnCount(),
      buttonWidth: (slicer.asc_getButtonWidth() || 0) / EMU_PER_MM,
      buttonHeight: (slicer.asc_getRowHeight() || 0) / EMU_PER_MM,
      style: slicer.asc_getStyle() || '',
      lockedPosition: !!slicer.asc_getLockedPosition(),
      width: image.asc_getWidth(),
      height: image.asc_getHeight(),
      lockAspect: !!image.asc_getLockAspect(),
      x: position ? position.get_X() : null,
      y: position ? position.get_Y() : null,
      anchor: image.asc_getAnchor(),
      title: image.asc_getTitle() || '',
      description: image.asc_getDescription() || '',
      locked: !!(image.asc_getLocked && image.asc_getLocked()),
    };
  }

  commands.cellSlicerProps = function () {
    var image = slicerImage();
    return image ? slicerSnapshot(image) : null;
  };

  commands.cellSlicerStyles = function () {
    var image = slicerImage();
    var list = image ? image.asc_getSlicerProperties().asc_getStylesPictures() || [] : [];
    return list.map(function (item) {
      return {name: item.asc_getName(), image: item.asc_getImage()};
    });
  };

  var SLICER_SETTERS = {
    caption: 'asc_setCaption',
    showCaption: 'asc_setShowCaption',
    name: 'asc_setName',
    columns: 'asc_setColumnCount',
    style: 'asc_setStyle',
    lockedPosition: 'asc_setLockedPosition',
    hideNoData: 'asc_setHideItemsWithNoData',
    indicateNoData: 'asc_setIndicateItemsWithNoData',
    showNoDataLast: 'asc_setShowItemsWithNoDataLast',
  };

  commands.cellSetSlicerProps = function (changes) {
    var current = slicerImage();
    if (!current) return null;
    var image = new (Asc().asc_CImgProperty)(current);
    var slicer = image.asc_getSlicerProperties();
    Object.keys(SLICER_SETTERS).forEach(function (key) {
      if (changes[key] !== undefined && changes[key] !== null) slicer[SLICER_SETTERS[key]](changes[key]);
    });
    if (changes.descending !== undefined) slicer.asc_setSortOrder(Asc().ST_tabularSlicerCacheSortOrder[changes.descending ? 'Descending' : 'Ascending']);
    if (changes.buttonWidth !== undefined) {
      slicer.asc_setButtonWidth(changes.buttonWidth * EMU_PER_MM);
      image.asc_putWidth(undefined);
      image.asc_putHeight(undefined);
    }
    if (changes.buttonHeight !== undefined) slicer.asc_setRowHeight(changes.buttonHeight * EMU_PER_MM);
    if (changes.width !== undefined) image.asc_putWidth(changes.width);
    if (changes.height !== undefined) image.asc_putHeight(changes.height);
    if (changes.lockAspect !== undefined) image.asc_putLockAspect(!!changes.lockAspect);
    if (changes.x !== undefined || changes.y !== undefined) {
      var placed = current.get_Position ? current.get_Position() : null;
      var x = changes.x !== undefined ? changes.x : placed ? placed.get_X() : null;
      var y = changes.y !== undefined ? changes.y : placed ? placed.get_Y() : null;
      var position = new (Asc().CPosition)();
      if (x !== null && x !== undefined) position.put_X(x);
      if (y !== null && y !== undefined) position.put_Y(y);
      image.put_Position(position);
    }
    if (changes.anchor !== undefined) image.asc_putAnchor(changes.anchor);
    if (changes.title !== undefined) image.asc_putTitle(changes.title);
    if (changes.description !== undefined) image.asc_putDescription(changes.description);
    api.asc_setGraphicObjectProps(image);
    var next = slicerImage();
    return next ? slicerSnapshot(next) : null;
  };
})();
