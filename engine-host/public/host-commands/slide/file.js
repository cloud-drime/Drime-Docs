/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: presentation save
 * state and saving, errors, export, print and document properties.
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

  function isoDate(value) {
    if (!value) return null;
    var date = value instanceof Date ? value : new Date(value);
    return isNaN(date.getTime()) ? null : date.toISOString();
  }

  function errorName(id) {
    var table = window.Asc.c_oAscError.ID;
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
      critical: level === window.Asc.c_oAscError.Level.Critical,
    };
    if (data && typeof data.get_Value === 'function') message.value = data.get_Value();
    else if (typeof data === 'string' || typeof data === 'number') message.value = data;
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
      canPasswordProtect: false,
      isCompatibilityMode: false,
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
    api.asc_DownloadAs(new window.Asc.asc_CDownloadOptions(type, true));
    return true;
  };

  commands.filePrint = function () {
    api.asc_Print(new window.Asc.asc_CDownloadOptions(null, true));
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
    var app = api.asc_getAppProps && api.asc_getAppProps();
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
      slides: api.getCountPages(),
      custom: [],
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
})();
