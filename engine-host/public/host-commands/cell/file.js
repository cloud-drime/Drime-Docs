/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: spreadsheet save
 * state and saving, errors, export, print and page setup, document
 * properties, workbook settings, find and replace.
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

  function Asc() {
    return window.Asc;
  }

  function config() {
    return host.config() || {document: {}, editorConfig: {}};
  }

  function permissions() {
    return config().document.permissions || {};
  }

  function isoDate(value) {
    if (!value) return null;
    var date = value instanceof Date ? value : new Date(value);
    return isNaN(date.getTime()) ? null : date.toISOString();
  }

  function errorName(id) {
    var table = Asc().c_oAscError.ID;
    var names = Object.keys(table).filter(function (key) {
      return table[key] === id;
    });
    names.sort(function (a, b) {
      return b.length - a.length;
    });
    return names[0] || String(id);
  }

  host.errorName = errorName;

  api.asc_registerCallback('asc_onError', function (id, level, data) {
    var message = {
      type: 'file:error',
      id: id,
      name: typeof id === 'string' ? id : errorName(id),
      critical: level === Asc().c_oAscError.Level.Critical,
    };
    if (data && typeof data.asc_getErrorStyle === 'function') {
      message.validation = {title: data.asc_getErrorTitle() || '', text: data.asc_getError() || '', style: data.asc_getErrorStyle()};
    } else if (data && typeof data.asc_getDuplicateValues === 'function') {
      message.duplicates = data.asc_getDuplicateValues();
      message.unique = data.asc_getUniqueValues();
    } else if (data && typeof data.get_Value === 'function') {
      message.value = data.get_Value();
    } else if (typeof data === 'string' || typeof data === 'number') {
      message.value = data;
    }
    post(message);
  });

  var saving = 0;
  var disconnected = false;
  var everModified = false;
  var scheduled = false;

  function pushSaveState() {
    scheduled = false;
    var modified = !!(api.isDocumentModified && api.isDocumentModified());
    if (modified) everModified = true;
    post({
      type: 'file:save-state',
      modified: modified,
      canSave: !!(api.asc_isDocumentCanSave && api.asc_isDocumentCanSave()),
      saving: saving > 0,
      disconnected: disconnected,
    });
  }

  function scheduleSaveState() {
    if (scheduled) return;
    scheduled = true;
    setTimeout(pushSaveState, 0);
  }

  api.asc_registerCallback('asc_onDocumentModifiedChanged', scheduleSaveState);
  api.asc_registerCallback('asc_onDocumentCanSaveChanged', scheduleSaveState);
  api.asc_registerCallback('asc_onStartAction', function (type, id) {
    if (id === Asc().c_oAscAsyncAction.Save) {
      saving++;
      scheduleSaveState();
    }
  });
  api.asc_registerCallback('asc_onEndAction', function (type, id) {
    if (id === Asc().c_oAscAsyncAction.Save) {
      saving = Math.max(0, saving - 1);
      scheduleSaveState();
    }
  });
  api.asc_registerCallback('asc_onCoAuthoringDisconnect', function () {
    disconnected = true;
    scheduleSaveState();
  });

  var editors = 1;

  function countEditors(users) {
    var count = 0;
    Object.keys(users || {}).forEach(function (key) {
      if (!users[key].asc_getView()) count++;
    });
    editors = Math.max(1, count);
  }

  api.asc_registerCallback('asc_onAuthParticipantsChanged', countEditors);
  api.asc_registerCallback('asc_onParticipantsChanged', countEditors);

  commands.fileSession = function () {
    return {
      modified: !!api.isDocumentModified(),
      canSave: !!api.asc_isDocumentCanSave(),
      everModified: everModified,
      disconnected: disconnected,
      editors: editors,
      canPasswordProtect: false,
      isCompatibilityMode: false,
      canForcesave: !!(config().editorConfig.customization && config().editorConfig.customization.forcesave),
      permissions: permissions(),
      fileType: (config().document.fileType || '').toLowerCase(),
      title: config().document.title,
      mode: config().editorConfig.mode,
    };
  };

  function closeEditor() {
    if (api.asc_getCellEditMode && api.asc_getCellEditMode()) api.asc_closeCellEditor();
  }

  host.closeCellEditor = closeEditor;

  commands.fileSave = function (force) {
    closeEditor();
    if (!api.asc_isDocumentCanSave() && !force) return false;
    api.asc_Save();
    return true;
  };

  var continueTimer = 0;

  window.addEventListener('beforeunload', function (event) {
    if (!api.isDocumentModified || !api.isDocumentModified()) return undefined;
    api.asc_stopSaving();
    continueTimer = window.setTimeout(function () {
      api.asc_continueSaving();
    }, 500);
    event.preventDefault();
    event.returnValue = '';
    return '';
  });

  window.addEventListener('pagehide', function () {
    if (continueTimer) window.clearTimeout(continueTimer);
  });

  commands.fileDisconnect = function () {
    api.asc_coAuthoringDisconnect();
  };

  var pageChanges = [];
  var titleChanges = {};

  function adjustPrint(options) {
    var adjust = new (Asc().asc_CAdjustPrint)();
    var types = Asc().c_oAscPrintType;
    var type = options.range === 'workbook' ? types.EntireWorkbook : options.range === 'selection' ? types.Selection : types.ActiveSheets;
    adjust.asc_setPrintType(type);
    adjust.asc_setIgnorePrintArea(!!options.ignorePrintArea);
    if (type !== types.EntireWorkbook) adjust.asc_setActiveSheetsArray([api.asc_getActiveWorksheetIndex()]);
    if (pageChanges.length) adjust.asc_setPageOptionsMap(pageChanges);
    if (options.from > 0) adjust.asc_setStartPageIndex(options.from - 1);
    if (options.to > 0) adjust.asc_setEndPageIndex(options.to - 1);
    return adjust;
  }

  function textOptions(options) {
    var delimiters = (options.delimiters || [4]).filter(function (d) {
      return d >= 0;
    });
    var text = new (Asc().asc_CTextOptions)(options.codePage === undefined ? 46 : options.codePage, delimiters, options.delimiterChar || undefined);
    if (options.decimal) text.asc_setNumberDecimalSeparator(options.decimal);
    if (options.group) text.asc_setNumberGroupSeparator(options.group);
    text.asc_setTextQualifier(options.qualifier === undefined ? '"' : options.qualifier);
    return text;
  }

  host.textOptions = textOptions;

  commands.fileDownloadAs = function (options) {
    closeEditor();
    var type = Asc().c_oAscFileType[options.format];
    if (type === undefined) throw new Error('Unknown export format ' + options.format);
    var download = new (Asc().asc_CDownloadOptions)(type, true);
    if (options.format === 'CSV') download.asc_setAdvancedOptions(textOptions(options.csv || {}));
    else if (options.format === 'PDF' || options.format === 'PDFA') download.asc_setAdvancedOptions(adjustPrint(options.print || {}));
    api.asc_DownloadAs(download);
    return true;
  };

  commands.filePrint = function (options) {
    closeEditor();
    var download = new (Asc().asc_CDownloadOptions)(null, true);
    download.asc_setAdvancedOptions(adjustPrint(options || {}));
    api.asc_Print(download);
    return true;
  };

  commands.fileFetch = function (token, url) {
    var target = new URL(url, location.href);
    if (target.origin !== location.origin) throw new Error('Refused cross-origin download');
    fetch(target.href, {credentials: 'omit'})
      .then(function (response) {
        if (!response.ok) throw new Error('HTTP ' + response.status);
        var mime = response.headers.get('content-type') || 'application/octet-stream';
        return response.arrayBuffer().then(function (buffer) {
          post({type: 'file:blob', token: token, mime: mime, buffer: buffer});
        });
      })
      .catch(function (error) {
        post({type: 'file:blob', token: token, error: String((error && error.message) || error)});
      });
    return true;
  };

  commands.fileDocInfo = function () {
    var core = api.asc_getCoreProps();
    var app = api.asc_getAppProps();
    var custom = api.asc_getAllCustomProperties() || [];
    var kinds = window.AscCommon.c_oVariantTypes;
    return {
      core: core && {
        title: core.asc_getTitle() || '',
        subject: core.asc_getSubject() || '',
        keywords: core.asc_getKeywords() || '',
        description: core.asc_getDescription() || '',
        creator: core.asc_getCreator() || '',
        lastModifiedBy: core.asc_getLastModifiedBy() || '',
        created: isoDate(core.asc_getCreated()),
        modified: isoDate(core.asc_getModified()),
      },
      application: app ? ((app.asc_getApplication() || '') + ' ' + (app.asc_getAppVersion() || '')).trim() : '',
      custom: custom.map(function (property) {
        var type = property.asc_getType();
        var value = property.asc_getValue();
        var kind = type === kinds.vtBool ? 'boolean' : type === kinds.vtFiletime ? 'date' : type === kinds.vtLpwstr ? 'text' : 'number';
        return {name: property.asc_getName(), kind: kind, value: kind === 'date' ? isoDate(value) : value};
      }),
    };
  };

  commands.fileSetCoreProps = function (values) {
    var core = api.asc_getCoreProps();
    if (!core) return false;
    if (values.title !== undefined) core.asc_putTitle(values.title);
    if (values.subject !== undefined) core.asc_putSubject(values.subject);
    if (values.keywords !== undefined) core.asc_putKeywords(values.keywords);
    if (values.description !== undefined) core.asc_putDescription(values.description);
    if (values.creator !== undefined) core.asc_putCreator(values.creator);
    api.asc_setCoreProps(core);
    return true;
  };

  function variant(kind, value) {
    var kinds = window.AscCommon.c_oVariantTypes;
    if (kind === 'boolean') return {type: kinds.vtBool, value: !!value};
    if (kind === 'date') return {type: kinds.vtFiletime, value: new Date(value)};
    if (kind === 'text') return {type: kinds.vtLpwstr, value: String(value)};
    var number = Number(value);
    return {type: number % 1 === 0 ? kinds.vtI4 : kinds.vtR8, value: number};
  }

  commands.fileAddCustomProperty = function (name, kind, value) {
    var v = variant(kind, value);
    api.asc_addCustomProperty(name, v.type, v.value);
    return true;
  };

  commands.cellSettings = function () {
    var calc = api.asc_GetCalcSettings();
    return {
      date1904: !!api.asc_getDate1904(),
      iterative: !!calc.asc_getIterativeCalc(),
      maxIterations: calc.asc_getMaxIterations(),
      maxChange: calc.asc_getMaxChange(),
      locale: api.asc_getLocale(),
      decimalSeparator: api.asc_getDecimalSeparator(),
      groupSeparator: api.asc_getGroupSeparator(),
      horizontalScroll: !!api.asc_GetShowHorizontalScroll(),
      verticalScroll: !!api.asc_GetShowVerticalScroll(),
    };
  };

  commands.cellApplySettings = function (values) {
    if (values.date1904 !== undefined && !!values.date1904 !== !!api.asc_getDate1904()) api.asc_setDate1904(!!values.date1904);
    if (values.iterative !== undefined) {
      var calc = api.asc_GetCalcSettings();
      calc.asc_setIterativeCalc(!!values.iterative);
      if (values.maxIterations) calc.asc_setMaxIterations(values.maxIterations);
      if (values.maxChange !== undefined) calc.asc_setMaxChange(values.maxChange);
      api.asc_UpdateCalcSettings(calc);
    }
    if (values.locale) api.asc_setLocale(values.locale, values.decimalSeparator || undefined, values.groupSeparator || undefined);
    if (values.r1c1 !== undefined) api.asc_setR1C1Mode(!!values.r1c1);
    if (values.horizontalScroll !== undefined && !!values.horizontalScroll !== !!api.asc_GetShowHorizontalScroll()) api.asc_SetShowHorizontalScroll(!!values.horizontalScroll);
    if (values.verticalScroll !== undefined && !!values.verticalScroll !== !!api.asc_GetShowVerticalScroll()) api.asc_SetShowVerticalScroll(!!values.verticalScroll);
    return commands.cellSettings();
  };

  function round(value) {
    return Math.round(Number(value || 0) * 10) / 10;
  }

  function pageOptions(index) {
    if (!pageChanges[index]) pageChanges[index] = api.asc_getPageOptions(index, true, true);
    return pageChanges[index];
  }

  commands.cellPageSetup = function (index) {
    var sheet = index === undefined || index === null ? api.asc_getActiveWorksheetIndex() : index;
    var options = pageOptions(sheet);
    var setup = options.asc_getPageSetup();
    var margins = options.asc_getPageMargins();
    var types = Asc().c_oAscPrintTitlesRangeType;
    return {
      sheet: sheet,
      portrait: setup.asc_getOrientation() !== Asc().c_oAscPageOrientation.PageLandscape,
      width: round(setup.asc_getWidth()),
      height: round(setup.asc_getHeight()),
      fitToWidth: setup.asc_getFitToWidth() || 0,
      fitToHeight: setup.asc_getFitToHeight() || 0,
      scale: setup.asc_getScale() || 100,
      gridLines: !!options.asc_getGridLines(),
      headings: !!options.asc_getHeadings(),
      horizontalCentered: !!options.asc_getHorizontalCentered(),
      verticalCentered: !!options.asc_getVerticalCentered(),
      margins: {top: round(margins.asc_getTop()), bottom: round(margins.asc_getBottom()), left: round(margins.asc_getLeft()), right: round(margins.asc_getRight())},
      titlesTop: titleChanges[sheet] ? titleChanges[sheet].top : api.asc_getPrintTitlesRange(types.current, false, sheet) || '',
      titlesLeft: titleChanges[sheet] ? titleChanges[sheet].left : api.asc_getPrintTitlesRange(types.current, true, sheet) || '',
      frozenTop: api.asc_getPrintTitlesRange(types.frozen, false, sheet) || '',
      frozenLeft: api.asc_getPrintTitlesRange(types.frozen, true, sheet) || '',
      canAddPrintArea: !!api.asc_CanAddPrintArea(),
      locked: !!(api.asc_isLayoutLocked && api.asc_isLayoutLocked(sheet)),
      sheets: api.asc_getWorksheetsCount(),
    };
  };

  commands.cellSetPageSetup = function (index, values) {
    var options = pageOptions(index);
    var setup = options.asc_getPageSetup();
    if (values.portrait !== undefined) setup.asc_setOrientation(values.portrait ? Asc().c_oAscPageOrientation.PagePortrait : Asc().c_oAscPageOrientation.PageLandscape);
    if (values.width) setup.asc_setWidth(values.width);
    if (values.height) setup.asc_setHeight(values.height);
    if (values.fitToWidth !== undefined) setup.asc_setFitToWidth(values.fitToWidth);
    if (values.fitToHeight !== undefined) setup.asc_setFitToHeight(values.fitToHeight);
    if (values.scale !== undefined) setup.asc_setScale(values.scale);
    if (values.gridLines !== undefined) options.asc_setGridLines(!!values.gridLines);
    if (values.headings !== undefined) options.asc_setHeadings(!!values.headings);
    if (values.horizontalCentered !== undefined) options.asc_setHorizontalCentered(!!values.horizontalCentered);
    if (values.verticalCentered !== undefined) options.asc_setVerticalCentered(!!values.verticalCentered);
    if (values.margins) {
      var margins = options.asc_getPageMargins();
      margins.asc_setTop(values.margins.top);
      margins.asc_setBottom(values.margins.bottom);
      margins.asc_setLeft(values.margins.left);
      margins.asc_setRight(values.margins.right);
    }
    if (values.titlesTop !== undefined || values.titlesLeft !== undefined) {
      var current = commands.cellPageSetup(index);
      titleChanges[index] = {
        top: values.titlesTop !== undefined ? values.titlesTop : current.titlesTop,
        left: values.titlesLeft !== undefined ? values.titlesLeft : current.titlesLeft,
      };
    }
    return commands.cellPageSetup(index);
  };

  commands.cellSavePageSetup = function () {
    var changed = pageChanges;
    var titles = titleChanges;
    pageChanges = [];
    titleChanges = {};
    if (changed.length) api.asc_savePagePrintOptions(changed);
    Object.keys(titles).forEach(function (index) {
      api.asc_changePrintTitles(titles[index].left || null, titles[index].top || null, Number(index));
    });
    return true;
  };

  commands.cellDiscardPageSetup = function () {
    pageChanges = [];
    titleChanges = {};
    return true;
  };

  commands.cellPrintArea = function (action) {
    commands.cellSavePageSetup();
    api.asc_ChangePrintArea(Asc().c_oAscChangePrintAreaType[action]);
    return true;
  };

  commands.cellValidateRange = function (type, value, full, extra) {
    var types = Asc().c_oAscSelectionDialogType;
    var result = api.asc_checkDataRange(type ? types[type] : undefined, value, full !== false, extra);
    return result === Asc().c_oAscError.ID.No ? 'No' : errorName(result);
  };

  commands.cellActiveRange = function () {
    return api.asc_getActiveRangeStr(Asc().referenceType.A);
  };

  var hfEditor = null;
  var HF_IDS = ['docs-hf-hl', 'docs-hf-hc', 'docs-hf-hr', 'docs-hf-fl', 'docs-hf-fc', 'docs-hf-fr'];

  function hfHost() {
    if (document.getElementById('docs-hf')) return;
    var box = document.createElement('div');
    box.id = 'docs-hf';
    box.setAttribute('style', 'position:fixed;left:-10000px;top:0;width:640px;opacity:0;pointer-events:none');
    HF_IDS.forEach(function (id) {
      var section = document.createElement('div');
      section.id = id;
      section.setAttribute('style', 'width:205px;height:90px;position:relative');
      box.appendChild(section);
    });
    document.body.appendChild(box);
  }

  function setupFor(index) {
    return index === undefined || index === null ? undefined : pageOptions(index).asc_getPageSetup();
  }

  commands.cellHeaderFooterOpen = function (index) {
    hfHost();
    if (hfEditor) hfEditor.destroy(false);
    hfEditor = new (Asc().asc_CHeaderFooterEditor)(HF_IDS, 205, undefined, setupFor(index));
    return {
      presets: hfEditor.getTextPresetsArr() || [],
      differentFirst: !!hfEditor.getDifferentFirst(),
      differentOddEven: !!hfEditor.getDifferentOddEven(),
      scaleWithDoc: !!hfEditor.getScaleWithDoc(),
      alignWithMargins: !!hfEditor.getAlignWithMargins(),
    };
  };

  commands.cellHeaderFooterApply = function (values, index) {
    if (!hfEditor) return 'Closed';
    var types = Asc().c_oAscHeaderFooterType;
    var error = null;
    if (values.differentFirst !== undefined) error = error || hfEditor.setDifferentFirst(!!values.differentFirst);
    if (values.differentOddEven !== undefined) error = error || hfEditor.setDifferentOddEven(!!values.differentOddEven);
    if (values.scaleWithDoc !== undefined) hfEditor.setScaleWithDoc(!!values.scaleWithDoc);
    if (values.alignWithMargins !== undefined) hfEditor.setAlignWithMargins(!!values.alignWithMargins);
    (values.pages || []).forEach(function (page) {
      error = error || hfEditor.switchHeaderFooterType(types[page.type]);
      if (page.header >= 0) hfEditor.applyPreset(page.header, false);
      if (page.footer >= 0) hfEditor.applyPreset(page.footer, true);
    });
    error = error || hfEditor.destroy(true, setupFor(index));
    hfEditor = null;
    return error ? errorName(error) : 'No';
  };

  commands.cellHeaderFooterClose = function () {
    if (hfEditor) hfEditor.destroy(false);
    hfEditor = null;
    return true;
  };

  function findOptions(options) {
    var find = new (Asc().asc_CFindOptions)();
    find.asc_setFindWhat(options.text || '');
    find.asc_setScanForward(options.forward !== false);
    find.asc_setIsMatchCase(!!options.matchCase);
    find.asc_setIsWholeCell(!!options.wholeCell);
    find.asc_setScanOnOnlySheet(Asc().c_oAscSearchBy[options.scope || 'Sheet']);
    if (options.scope === 'Range' && options.range) find.asc_setSpecificRange(options.range);
    find.asc_setScanByRows(options.byRows !== false);
    find.asc_setLookIn(options.lookIn === 'formulas' ? Asc().c_oAscFindLookIn.Formulas : Asc().c_oAscFindLookIn.Value);
    if (options.recalc) find.asc_setNeedRecalc(true);
    if (!options.text) find.asc_setNotSearchEmptyCells(true);
    if (options.replace !== undefined) {
      find.asc_setReplaceWith(options.replace);
      find.asc_setIsReplaceAll(!!options.all);
    }
    return find;
  }

  commands.cellFind = function (options) {
    closeEditor();
    var count = api.asc_findText(findOptions(options)) || 0;
    if (count && options.around) api.asc_StartTextAroundSearch();
    return count;
  };

  commands.cellReplace = function (options) {
    closeEditor();
    api.asc_replaceText(findOptions(options));
    return true;
  };

  commands.cellFindHighlight = function (on) {
    api.asc_selectSearchingResults(!!on);
    if (!on && api.asc_endFindText) api.asc_endFindText();
    return true;
  };

  api.asc_registerCallback('asc_onRenameCellTextEnd', function (found, replaced) {
    emit('cell:replaced', {found: found, replaced: replaced});
  });
})();
