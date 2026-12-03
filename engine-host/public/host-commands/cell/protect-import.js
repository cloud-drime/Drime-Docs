/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: spreadsheet ranges
 * protected per person, range passwords, links to other workbooks and data
 * import (text, web address, XML) as plain-data commands.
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

  function self() {
    var config = host.config() || {};
    var user = (config.editorConfig && config.editorConfig.user) || {};
    return {id: user.id === undefined || user.id === null ? '' : String(user.id), name: user.name || '', anonymous: !!user.anonymous};
  }

  var rangesLocked = false;
  var rangesVersion = 0;

  function userRangeInfo(range, me) {
    var users = (range.asc_getUsers() || []).map(function (user) {
      return {id: user.asc_getId() === null || user.asc_getId() === undefined ? '' : String(user.asc_getId()), name: user.asc_getName() || '', type: user.asc_getType()};
    });
    var own = users.filter(function (user) {
      return user.id === me;
    })[0];
    var lock = range.asc_getIsLock();
    return {
      id: String(range.asc_getId()),
      name: range.asc_getName() || '',
      ref: range.asc_getRef() || '',
      type: range.asc_getType(),
      users: users,
      access: own ? own.type : range.asc_getType(),
      lockedBy: lock === null || lock === undefined ? null : String(lock),
    };
  }

  function allUserRanges() {
    return api.asc_getUserProtectedRanges() || [];
  }

  function findUserRange(id) {
    return (
      allUserRanges().filter(function (range) {
        return String(range.asc_getId()) === String(id);
      })[0] || null
    );
  }

  commands.cellUserRanges = function (sheetName) {
    var me = self();
    var list = api.asc_getUserProtectedRanges(sheetName || undefined) || [];
    return {
      self: me,
      locked: rangesLocked,
      ranges: list.map(function (range) {
        return userRangeInfo(range, me.id);
      }),
    };
  };

  commands.cellUserRangeDefaults = function () {
    var range = new (Asc().CUserProtectedRange)();
    range.asc_setRef(api.asc_getActiveRangeStr(Asc().referenceType.A));
    return {ref: range.asc_getRef() || '', type: range.asc_getType()};
  };

  commands.cellUserRangeCheck = function (name, ref) {
    var errors = {};
    if (!name || api.asc_checkUserProtectedRangeName(name) !== Asc().c_oAscDefinedNameReason.OK) errors.name = 'WrongName';
    if (!ref || api.asc_checkDataRange(Asc().c_oAscSelectionDialogType.Chart, ref, true) === Asc().c_oAscError.ID.DataRangeError) errors.ref = 'DataRangeError';
    return errors;
  };

  function buildUserRange(values) {
    var range = new (Asc().CUserProtectedRange)();
    range.asc_setName(String(values.name || ''));
    range.asc_setRef(String(values.ref || ''));
    range.asc_setType(values.type);
    range.asc_setUsers(
      (values.users || []).map(function (item) {
        var user = new (Asc().CUserProtectedRangeUserInfo)();
        user.asc_setId(String(item.id));
        user.asc_setName(item.name || '');
        user.asc_setType(item.type);
        return user;
      }),
    );
    return range;
  }

  commands.cellUserRangeSave = function (id, values) {
    closeEditor();
    var next = buildUserRange(values);
    if (id) {
      var current = findUserRange(id);
      if (!current) return null;
      api.asc_changeUserProtectedRange(current, next);
    } else {
      api.asc_addUserProtectedRange(next);
    }
    return String(next.asc_getId());
  };

  commands.cellUserRangeDelete = function (ids) {
    closeEditor();
    var list = (ids || []).map(findUserRange).filter(Boolean);
    if (list.length) api.asc_deleteUserProtectedRange(list);
    return list.length;
  };

  function rangesChanged() {
    emit('cell:user-ranges', {version: ++rangesVersion, locked: rangesLocked});
  }

  api.asc_registerCallback('asc_onRefreshUserProtectedRangesList', rangesChanged);
  api.asc_registerCallback('asc_onLockUserProtectedManager', function (lock) {
    rangesLocked = !!lock;
    rangesChanged();
  });

  var rangePassword = null;

  api.asc_registerCallback('asc_onConfirmAction', function (type, callback, data) {
    if (type !== Asc().c_oAscConfirm.ConfirmChangeProtectRange) return;
    var asking = !!rangePassword;
    if (asking) rangePassword.callback(false, true);
    rangePassword = {callback: callback, data: data};
    if (!asking) emit('cell:range-password', {});
  });

  commands.cellRangePassword = function (password) {
    var pending = rangePassword;
    rangePassword = null;
    if (!pending) return false;
    if (password === null || password === undefined) {
      pending.callback(false, true);
      return true;
    }
    api.asc_checkProtectedRangesPassword(String(password), pending.data, function (result) {
      pending.callback(result, false);
    });
    return true;
  };

  var linkStatus = {};
  var linkRequest = null;
  var linksUpdating = false;

  function links() {
    return api.asc_getExternalReferences() || [];
  }

  function linkInfo(link) {
    var id = String(link.asc_getId() || '');
    var data = link.asc_getData();
    var reference = link.asc_getType() === Asc().c_oAscExternalReferenceType.referenceData && data && typeof data === 'object' ? data : null;
    return {
      id: id,
      source: String(link.asc_getSource() || id).replace(/%20/g, ' '),
      path: String(link.asc_getPath() || ''),
      fileKey: reference && reference.fileKey ? String(reference.fileKey) : '',
      status: linkStatus[id] || null,
    };
  }

  function linksById(ids) {
    var list = links();
    if (!ids) return list;
    return list.filter(function (link) {
      return ids.indexOf(String(link.asc_getId())) >= 0;
    });
  }

  function linksChanged() {
    emit('cell:external-links', {updating: linksUpdating, at: Date.now()});
  }

  commands.cellExternalLinks = function () {
    return {links: links().map(linkInfo), updating: linksUpdating, auto: !!api.asc_getUpdateLinks()};
  };

  commands.cellExternalUpdate = function (ids) {
    closeEditor();
    var list = linksById(ids);
    if (!list.length) return false;
    api.asc_updateExternalReferences(list);
    return true;
  };

  commands.cellExternalRemove = function (ids) {
    closeEditor();
    var list = linksById(ids);
    if (list.length) api.asc_removeExternalReferences(list);
    return commands.cellExternalLinks();
  };

  commands.cellExternalChange = function (id, source) {
    closeEditor();
    var link = linksById([id])[0];
    if (!link) return false;
    api.asc_changeExternalReference(link, source);
    delete linkStatus[id];
    return true;
  };

  commands.cellExternalAuto = function (on, firstStart) {
    api.asc_setUpdateLinks(!!on, !!firstStart);
    return !!api.asc_getUpdateLinks();
  };

  var ANSWER_FIELDS = ['url', 'directUrl', 'fileType', 'token', 'key', 'path', 'referenceData'];

  commands.cellExternalAnswer = function (responses) {
    var request = linkRequest;
    linkRequest = null;
    if (!request) return false;
    var data = request.ids.map(function (id, index) {
      var response = (responses || [])[index];
      if (!response || response.error || !response.url) {
        linkStatus[id] = response && response.error ? String(response.error) : 'missing';
        return {error: linkStatus[id]};
      }
      linkStatus[id] = 'pending';
      var out = {};
      ANSWER_FIELDS.forEach(function (field) {
        if (response[field] !== undefined && response[field] !== null) out[field] = response[field];
      });
      return out;
    });
    request.callback(data);
    linksChanged();
    return true;
  };

  api.asc_registerCallback('asc_onUpdateExternalReference', function (items, callback) {
    if (linkRequest) linkRequest.callback([]);
    var list = items || [];
    linkRequest = {
      callback: callback,
      ids: list.map(function (item) {
        return String(item.asc_getId());
      }),
    };
    emit('cell:external-request', {items: list.map(linkInfo)});
  });

  api.asc_registerCallback('asc_onStartUpdateExternalReference', function (status) {
    linksUpdating = !!status;
    if (!status) {
      Object.keys(linkStatus).forEach(function (id) {
        if (linkStatus[id] === 'pending') linkStatus[id] = 'ok';
      });
    }
    linksChanged();
  });

  api.asc_registerCallback('asc_onErrorUpdateExternalReference', function (id) {
    linkStatus[String(id)] = 'error';
    linksChanged();
  });

  api.asc_registerCallback('asc_onUpdateExternalReferenceList', linksChanged);

  api.asc_registerCallback('asc_onNeedUpdateExternalReferenceOnOpen', function () {
    emit('cell:external-open', {auto: !!api.asc_getUpdateLinks()});
  });

  api.asc_registerCallback('asc_onNeedUpdateExternalReference', function () {
    emit('cell:external-added', {at: Date.now()});
  });

  var importText = '';
  var PREVIEW_CHARS = 65536;

  function sample(text) {
    if (text.length <= PREVIEW_CHARS) return text;
    var cut = text.lastIndexOf('\n', PREVIEW_CHARS);
    return text.slice(0, cut > 0 ? cut : PREVIEW_CHARS);
  }

  function activeDestination() {
    return api.asc_getActiveRangeStr(Asc().referenceType.A, true) || '';
  }

  commands.cellImportLoad = function (text) {
    closeEditor();
    var source = String(text || '');
    var detected = source ? api.asc_getCSVDelimiter(source, PREVIEW_CHARS) : null;
    importText = detected && typeof detected.text === 'string' ? detected.text : source;
    var delimiter = detected && detected.delimiter ? detected.delimiter : detected && detected.delimiterChar ? -1 : 4;
    return {
      delimiter: delimiter,
      delimiterChar: delimiter === -1 ? detected.delimiterChar : '',
      decimal: api.asc_getDecimalSeparator(),
      group: api.asc_getGroupSeparator(),
      destination: activeDestination(),
    };
  };

  commands.cellImportPreview = function (options) {
    if (!importText) return {rows: [], columns: 0};
    var rows = api.asc_parseText(sample(importText), host.textOptions(options)) || [];
    var columns = 0;
    var shown = rows.slice(0, 50).map(function (row) {
      columns = Math.max(columns, (row || []).length);
      return (row || []).slice(0, 30).map(function (cell) {
        return cell === null || cell === undefined ? '' : String(cell);
      });
    });
    return {rows: shown, columns: columns};
  };

  commands.cellImportCheck = function (destination) {
    if (!destination) return 'Empty';
    var result = api.asc_checkDataRange(Asc().c_oAscSelectionDialogType.Chart, destination);
    return result === Asc().c_oAscError.ID.No ? 'No' : errorName(result);
  };

  commands.cellImportApply = function (options, destination) {
    closeEditor();
    var check = commands.cellImportCheck(destination);
    if (check !== 'No') return check;
    var textOptions = host.textOptions(options);
    var rows = api.asc_parseText(importText, textOptions) || [];
    api.asc_TextToColumns(textOptions, rows, destination);
    importText = '';
    return 'No';
  };

  commands.cellImportClose = function () {
    importText = '';
    return true;
  };

  commands.cellImportDestination = activeDestination;

  var urlRequest = 0;
  var URL_ERRORS = ['DirectUrl', 'ConvertationOpenError', 'ConvertationTimeout', 'DownloadError', 'Unknown'];

  api.asc_registerCallback('asc_onError', function (id) {
    if (!urlRequest) return;
    var name = errorName(id);
    if (URL_ERRORS.indexOf(name) < 0) return;
    emit('cell:import-url', {token: urlRequest, ok: false, error: name});
    urlRequest = 0;
  });

  function webAddress(value) {
    try {
      var url = new URL(String(value));
      return url.protocol === 'http:' || url.protocol === 'https:';
    } catch (error) {
      return false;
    }
  }

  commands.cellImportUrl = function (url) {
    closeEditor();
    var token = Date.now();
    if (!webAddress(url)) {
      emit('cell:import-url', {token: token, ok: false, error: 'DirectUrl'});
      return token;
    }
    urlRequest = token;
    api.asc_TextFromFileOrUrl(
      host.textOptions({}),
      function (advanced) {
        if (urlRequest !== token) return;
        urlRequest = 0;
        var data = advanced && advanced.asc_getData ? advanced.asc_getData() : null;
        emit('cell:import-url', {token: token, ok: !!data, bytes: data ? new Uint8Array(data) : null});
      },
      String(url),
    );
    return token;
  };

  function freeSheetName() {
    var names = [];
    for (var i = 0; i < api.asc_getWorksheetsCount(); i++) names.push(api.asc_getWorksheetName(i).toLowerCase());
    var index = 0;
    var name;
    do {
      index++;
      name = 'Sheet' + index;
    } while (names.indexOf(name.toLowerCase()) >= 0);
    return name;
  }

  commands.cellImportRows = function (rows, destination) {
    closeEditor();
    var target = destination;
    var sheet = null;
    if (!target) {
      sheet = freeSheetName();
      api.asc_addWorksheet(sheet);
      target = quoteSheet(sheet) + '!$A$1';
    } else {
      var check = commands.cellImportCheck(target);
      if (check !== 'No') return {error: check};
    }
    var textOptions = host.textOptions({decimal: '.'});
    api.asc_TextToColumns(textOptions, (rows || []).map(function (row) {
      return (row || []).map(function (cell) {
        return cell === null || cell === undefined ? '' : String(cell);
      });
    }), target);
    return {error: null, sheet: sheet};
  };

  function quoteSheet(name) {
    return /^[A-Za-z_][A-Za-z0-9_.]*$/.test(name) ? name : "'" + name.replace(/'/g, "''") + "'";
  }
})();
