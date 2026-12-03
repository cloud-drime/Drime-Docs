/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: file area commands of
 * the document editor.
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
  var post = host.post;

  function config() {
    return host.config() || {document: {}, editorConfig: {}};
  }

  function permissions() {
    return config().document.permissions || {};
  }

  function enumName(table, value, names) {
    for (var i = 0; i < names.length; i++) {
      if (table[names[i]] === value) return names[i];
    }
    return undefined;
  }

  function isoDate(value) {
    if (!value) return null;
    var date = value instanceof Date ? value : new Date(value);
    return isNaN(date.getTime()) ? null : date.toISOString();
  }

  var ERROR_NAMES = [
    'Unknown', 'ConvertationTimeout', 'ConvertationOpenError', 'ConvertationSaveError', 'DownloadError', 'UplImageSize',
    'UplImageExt', 'UplImageFileCount', 'UplDocumentSize', 'UplDocumentExt', 'UplDocumentFileCount', 'SplitCellMaxRows',
    'SplitCellMaxCols', 'SplitCellRowsDivider', 'VKeyEncrypt', 'KeyExpire', 'UserCountExceed', 'CoAuthoringDisconnect',
    'ConvertationPassword', 'StockChartError', 'DataRangeError', 'Database', 'MailMergeLoadFile', 'MailMergeSaveFile',
    'Warning', 'SessionAbsolute', 'SessionIdle', 'SessionToken', 'AccessDeny', 'UplImageUrl', 'ForceSaveButton',
    'ForceSaveTimeout', 'DataEncrypted', 'EditingError', 'MailToClientMissing', 'ConvertationOpenLimitError', 'DirectUrl',
    'CannotCompareInCoEditing', 'ComboSeriesError', 'Password', 'Submit', 'LoadingFontError', 'LoadingScriptError',
    'CanNotPasteImage', 'DocumentAndChangeMismatch', 'UpdateVersion', 'UserDrop', 'ComplexFieldEmptyTOC', 'ComplexFieldNoTOC',
    'TextFormWrongFormat', 'PasswordIsNotCorrect', 'CannotSaveWatermark', 'EditProtectedRange', 'ConvertationOpenFormat',
    'CopyDisabled', 'FileNotAssembled', 'ForcedViewMode', 'NoCritical',
  ];

  api.asc_registerCallback('asc_onError', function (id, level, data) {
    var values = window.Asc.c_oAscError.ID;
    var name = typeof id === 'string' ? id : enumName(values, id, ERROR_NAMES);
    var value;
    if (data && typeof data.get_Value === 'function') {
      value = data.get_Value();
    } else if (typeof data === 'string') {
      value = data;
    }
    post({
      type: 'file:error',
      id: id,
      name: name || String(id),
      critical: level === window.Asc.c_oAscError.Level.Critical,
      value: value,
    });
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
    if (id === window.Asc.c_oAscAsyncAction.Save) {
      saving++;
      scheduleSaveState();
    }
  });
  api.asc_registerCallback('asc_onEndAction', function (type, id) {
    if (id === window.Asc.c_oAscAsyncAction.Save) {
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
      canPasswordProtect: !!api.asc_isProtectionSupport() && permissions().protect !== false,
      isCompatibilityMode: !!api.asc_isCompatibilityMode(),
      canForcesave: !!(config().editorConfig.customization && config().editorConfig.customization.forcesave),
      permissions: permissions(),
      fileType: (config().document.fileType || '').toLowerCase(),
      title: config().document.title,
      mode: config().editorConfig.mode,
    };
  };

  commands.fileSave = function (force) {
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

  commands.fileDownloadAs = function (options) {
    var type = window.Asc.c_oAscFileType[options.format];
    if (type === undefined) throw new Error('Unknown export format ' + options.format);
    var download = new window.Asc.asc_CDownloadOptions(type, true);
    if (options.textCodePage !== undefined) {
      download.asc_setAdvancedOptions(new window.Asc.asc_CTextOptions(options.textCodePage));
    }
    if (options.compatible !== undefined) download.asc_setCompatible(!!options.compatible);
    api.asc_DownloadAs(download);
    return true;
  };

  commands.filePrint = function () {
    api.asc_Print(new window.Asc.asc_CDownloadOptions(null, true));
    return true;
  };

  commands.fileEncodings = function () {
    var options = pendingText || api.asc_getAdvancedOptions();
    return options.asc_getCodePages().map(function (page) {
      return {codePage: page.asc_getCodePage(), name: page.asc_getCodePageName(), lcid: page.asc_getLcid()};
    });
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

  var ADVANCED_TXT = function () {
    return window.Asc.c_oAscAdvancedOptionsID.TXT;
  };

  var pendingText = null;

  api.asc_registerCallback('asc_onAdvancedOptions', function (type, options) {
    if (type !== ADVANCED_TXT()) return;
    pendingText = options;
    var recommended = options.asc_getRecommendedSettings();
    post({
      type: 'file:text-options',
      codePage: recommended ? recommended.asc_getCodePage() : -1,
      hasPreview: !!options.asc_getData(),
    });
  });

  commands.fileOpenWithEncoding = function (codePage) {
    api.asc_setAdvancedOptions(ADVANCED_TXT(), new window.Asc.asc_CTextOptions(codePage));
    return true;
  };

  commands.fileTextPreview = function (token, codePage) {
    if (!pendingText || !pendingText.asc_getData()) return false;
    api.asc_decodeBuffer(pendingText.asc_getData(), codePage, function (text) {
      post({type: 'file:text-preview', token: token, text: String(text).slice(0, 4000)});
    });
    return true;
  };

  commands.fileDocInfo = function () {
    var core = api.asc_getCoreProps();
    var app = api.asc_getAppProps();
    var custom = api.asc_getAllCustomProperties() || [];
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
        var kinds = window.AscCommon.c_oVariantTypes;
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

  var PROTECTION_MODES = ['None', 'ReadOnly', 'Comments', 'TrackedChanges', 'Forms'];

  function protectionState() {
    var current = api.asc_getDocumentProtection();
    var type = current ? current.asc_getEditType() : window.Asc.c_oAscEDocProtect.None;
    return {
      mode: enumName(window.Asc.c_oAscEDocProtect, type, PROTECTION_MODES) || 'None',
      hasPassword: !!(current && current.asc_getIsPassword()),
    };
  }

  function applyRestrictions() {
    var restrictions = window.Asc.c_oAscRestrictionType;
    var state = protectionState();
    var can = permissions();
    if (state.mode === 'ReadOnly') {
      api.asc_setRestriction(restrictions.View);
    } else if (state.mode === 'Comments') {
      api.asc_setRestriction(can.comment === false ? restrictions.View : restrictions.OnlyComments);
    } else if (state.mode === 'Forms') {
      api.asc_setRestriction(can.fillForms === false ? restrictions.View : restrictions.OnlyForms);
    } else {
      api.asc_setRestriction(window.DocsSession && window.DocsSession.commentOnly ? restrictions.OnlyComments : restrictions.None);
    }
    return state;
  }

  host.restrictionHooks = (host.restrictionHooks || []).concat(applyRestrictions);

  function pushProtection(fromOther) {
    var state = applyRestrictions();
    post({type: 'file:protection', mode: state.mode, hasPassword: state.hasPassword, fromOther: !!fromOther});
  }

  api.asc_registerCallback('asc_onChangeDocumentProtection', function (userId) {
    var self = (config().editorConfig.user || {}).id;
    pushProtection(!!userId && !!self && String(userId).indexOf(String(self)) !== 0);
  });

  api.asc_registerCallback('asc_onDocumentContentReady', function () {
    pushProtection(false);
  });

  commands.fileProtectionState = protectionState;

  commands.fileProtect = function (mode, password) {
    var current = api.asc_getDocumentProtection() || new window.AscCommonWord.CDocProtect();
    current.asc_setEditType(window.Asc.c_oAscEDocProtect[mode]);
    current.asc_setPassword(password || '');
    api.asc_setDocumentProtection(current);
    return true;
  };

  commands.fileUnprotect = function (password) {
    var current = api.asc_getDocumentProtection() || new window.AscCommonWord.CDocProtect();
    current.asc_setEditType(window.Asc.c_oAscEDocProtect.None);
    if (password) current.asc_setPassword(password);
    api.asc_setDocumentProtection(current);
    return true;
  };

  commands.fileSetPassword = function (password) {
    api.asc_setCurrentPassword(password);
    return true;
  };

  commands.fileRemovePassword = function () {
    api.asc_resetPassword();
    return true;
  };

  function applyAutoCorrect(values) {
    if (!values) return;
    api.asc_refreshOnStartAutoCorrectMathSymbols(values.mathRemoved || [], values.mathAdded || [], values.mathReplaceOnType !== false);
    api.asc_refreshOnStartAutoCorrectMathFunctions(values.functionsRemoved || [], values.functionsAdded || []);
    api.asc_SetAutomaticBulletedLists(values.bulleted !== false);
    api.asc_SetAutomaticNumberedLists(values.numbered !== false);
    api.asc_SetAutoCorrectSmartQuotes(values.smartQuotes !== false);
    api.asc_SetAutoCorrectHyphensWithDash(values.hyphens !== false);
    api.asc_SetAutoCorrectFirstLetterOfSentences(values.firstLetterSentences !== false);
    api.asc_SetAutoCorrectFirstLetterOfCells(values.firstLetterCells !== false);
    api.asc_SetAutoCorrectHyperlinks(values.hyperlinks !== false);
    api.asc_SetAutoCorrectDoubleSpaceWithPeriod(!!values.doubleSpacePeriod);
    var manager = api.asc_GetAutoCorrectSettings().get_FirstLetterExceptionManager();
    (manager.get_DefaultLangs() || []).forEach(function (language) {
      var added = (values.exceptionsAdded && values.exceptionsAdded[language]) || [];
      var removed = (values.exceptionsRemoved && values.exceptionsRemoved[language]) || [];
      var merged = manager.get_Exceptions(language).concat(added).filter(function (word, index, all) {
        return all.indexOf(word) === index && removed.indexOf(word) === -1;
      });
      manager.put_Exceptions(merged.sort(), language);
    });
  }

  var FONT_RENDER = {windows: 3, mac: 1, native: 2};

  commands.fileApplyPreferences = function (values) {
    var marks = window.Asc.c_oAscCollaborativeMarksShowType;
    var units = window.Asc.c_oAscDocumentUnits;
    var edit = config().editorConfig.mode !== 'view';

    api.asc_setDefaultBlitMode(values.fontCache !== false);
    if (FONT_RENDER[values.fontRender]) api.SetFontRenderingMode(FONT_RENDER[values.fontRender]);
    api.setSpeechEnabled(!!values.screenReader);
    api.put_ShowSnapLines(values.alignGuides !== false);
    api.asc_SetDocumentUnits(values.unit === 'in' ? units.Inch : values.unit === 'pt' ? units.Point : units.Millimeter);
    if (api.asc_setContentDarkMode) api.asc_setContentDarkMode(!!values.documentDark);
    api.asc_setNumeralType(window.Asc.c_oNumeralType[values.numeral] || window.Asc.c_oNumeralType.arabic);

    if (edit) {
      api.asc_SetFastCollaborative(values.coEditFast !== false);
      var show = values.showChanges;
      api.SetCollaborativeMarksShowType(
        show === 'all' ? marks.All : show === 'last' ? marks.LastChanges : show === 'none' ? marks.None : values.coEditFast === false ? marks.LastChanges : marks.None,
      );
      api.asc_setAutoSaveGap(values.coEditFast === false && values.autosave === false ? 0 : 1);
      api.asc_setSpellCheck(values.spellcheck !== false);
      var spelling = new window.AscCommon.CSpellCheckSettings();
      spelling.put_IgnoreWordsInUppercase(values.ignoreUppercase !== false);
      spelling.put_IgnoreWordsWithNumbers(values.ignoreNumbers !== false);
      api.asc_setSpellCheckSettings(spelling);
      api.asc_setVisiblePasteButton(!!values.pasteButton);
      api.asc_putSmartParagraphSelection(!!values.smartSelection);
      if (session.canForcesaveToggle) api.asc_setIsForceSaveOnUserSave(!!values.forcesave);
    }

    if (values.showComments === false) {
      api.asc_hideComments();
    } else {
      api.asc_showComments(values.showResolvedComments === true);
    }

    if (values.zoom === -1) api.zoomFitToPage();
    else if (values.zoom === -2) api.zoomFitToWidth();
    else if (values.zoom > 0) api.zoom(values.zoom);

    applyAutoCorrect(values.autoCorrect);
    return true;
  };

  var session = {canForcesaveToggle: false};

  commands.fileEnableForcesaveToggle = function (enabled) {
    session.canForcesaveToggle = !!enabled;
    return true;
  };

  var macros = {mode: null, pending: false};

  function offerAutostart() {
    if (!macros.pending || macros.mode === null) return;
    macros.pending = false;
    if (macros.mode === 'stop' || !(window.DocsSession && window.DocsSession.canEdit)) return;
    post({type: 'file:macros-request', mode: macros.mode});
  }

  commands.fileSetMacrosMode = function (mode) {
    macros.mode = mode === 'run' || mode === 'stop' ? mode : 'warn';
    offerAutostart();
    return true;
  };

  api.asc_registerCallback('asc_onRunAutostartMacroses', function () {
    macros.pending = true;
    offerAutostart();
  });

  commands.fileRunMacros = function () {
    if (typeof commands.macrosRunAutostart !== 'function') return false;
    return commands.macrosRunAutostart();
  };

  commands.fileAutoCorrectState = function () {
    var manager = api.asc_GetAutoCorrectSettings().get_FirstLetterExceptionManager();
    var exceptions = {};
    (manager.get_DefaultLangs() || []).forEach(function (language) {
      exceptions[language] = manager.get_Exceptions(language).slice();
    });
    return {
      symbols: api.asc_getAutoCorrectMathSymbols().map(function (entry) {
        var code = entry[1];
        return {
          replaced: entry[0],
          by: Array.isArray(code)
            ? String.fromCodePoint.apply(String, code)
            : typeof code === 'number'
              ? String.fromCodePoint(code)
              : String(code),
        };
      }),
      functions: api.asc_getAutoCorrectMathFunctions().slice(),
      exceptions: exceptions,
      languages: manager.get_DefaultLangs() || [],
    };
  };

  commands.fileAutoCorrectAction = function (action, a, b) {
    switch (action) {
      case 'symbol-add':
        api.asc_AddOrEditFromAutoCorrectMathSymbols(a, b);
        break;
      case 'symbol-remove':
        api.asc_deleteFromAutoCorrectMathSymbols(a);
        break;
      case 'symbols-reset':
        api.asc_resetToDefaultAutoCorrectMathSymbols();
        break;
      case 'symbols-replace-on-type':
        api.asc_updateFlagAutoCorrectMathSymbols(!!a);
        break;
      case 'function-add':
        api.asc_AddFromAutoCorrectMathFunctions(a);
        break;
      case 'function-remove':
        api.asc_deleteFromAutoCorrectMathFunctions(a);
        break;
      case 'functions-reset':
        api.asc_resetToDefaultAutoCorrectMathFunctions();
        break;
      case 'exception-add': {
        var exceptions = api.asc_GetAutoCorrectSettings().get_FirstLetterExceptionManager();
        var word = String(a).toLowerCase();
        var words = exceptions.get_Exceptions(b);
        if (words.indexOf(word) === -1) exceptions.put_Exceptions(words.concat(word).sort(), b);
        break;
      }
      case 'exception-remove':
        api.asc_GetAutoCorrectSettings().get_FirstLetterExceptionManager().remove_Exception(a, b);
        break;
      default:
        throw new Error('Unknown autocorrect action ' + action);
    }
    return true;
  };

  var LICENSE_NAMES = [
    'Error', 'Expired', 'Success', 'UnknownUser', 'Connections', 'ExpiredTrial', 'SuccessLimit', 'UsersCount', 'ConnectionsOS',
    'UsersCountOS', 'ExpiredLimited', 'ConnectionsLiveOS', 'ConnectionsLive', 'UsersViewCount', 'UsersViewCountOS', 'NotBefore',
    'NotEnoughResources',
  ];

  function pushLicense(params) {
    var value = params.asc_getLicenseType();
    if (value === undefined) return;
    post({type: 'file:license', name: enumName(window.Asc.c_oLicenseResult, value, LICENSE_NAMES)});
  }

  api.asc_registerCallback('asc_onGetEditorPermissions', pushLicense);
  api.asc_registerCallback('asc_onLicenseChanged', pushLicense);
})();
