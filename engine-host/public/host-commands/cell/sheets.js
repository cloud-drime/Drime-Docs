/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: worksheet list for
 * the sheet tabs.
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
  var ready = false;

  function channel(value, names) {
    for (var i = 0; i < names.length; i++) {
      if (typeof value[names[i]] === 'function') return value[names[i]]();
    }
    return undefined;
  }

  function hexColor(color) {
    if (!color) return null;
    var rgb = [channel(color, ['get_r', 'asc_getR', 'getR']), channel(color, ['get_g', 'asc_getG', 'getG']), channel(color, ['get_b', 'asc_getB', 'getB'])];
    if (!rgb.every(function (v) { return typeof v === 'number'; })) return null;
    return '#' + rgb.map(function (v) {
      return ('0' + v.toString(16)).slice(-2);
    }).join('');
  }

  function sheetList() {
    var count = api.asc_getWorksheetsCount();
    var sheets = [];
    for (var i = 0; i < count; i++) {
      sheets.push({
        index: i,
        name: api.asc_getWorksheetName(i),
        hidden: !!api.asc_isWorksheetHidden(i),
        color: hexColor(api.asc_getWorksheetTabColor(i)),
      });
    }
    return {active: api.asc_getActiveWorksheetIndex(), sheets: sheets, locked: !!(api.asc_isWorkbookLocked && api.asc_isWorkbookLocked())};
  }

  var scheduled = false;

  function publish() {
    scheduled = false;
    if (!ready) return;
    post({type: 'events', events: [{name: 'cell:sheets', args: [sheetList()]}]});
  }

  function schedule() {
    if (scheduled) return;
    scheduled = true;
    setTimeout(publish, 0);
  }

  ['asc_onSheetsChanged', 'asc_onActiveSheetChanged', 'asc_onUpdateTabColor', 'asc_onWorkbookLocked', 'asc_onWorksheetLocked'].forEach(function (name) {
    api.asc_registerCallback(name, schedule);
  });

  api.asc_registerCallback('asc_onDocumentContentReady', function () {
    ready = true;
    publish();
  });

  commands.cellSheets = sheetList;

  var GID_PREFIX = '_DrimeGid_';
  var LOCK_CREATE_NAME = Asc.c_oAscError.ID.LockCreateDefName;

  var shared = host.places;

  function gidLists() {
    return api
      .getJsApi()
      .GetSheets()
      .map(function (sheet) {
        return sheet
          .GetDefNames()
          .map(function (name) {
            return name.GetName();
          })
          .filter(function (name) {
            return name.indexOf(GID_PREFIX) === 0 && /^\d+$/.test(name.slice(GID_PREFIX.length));
          })
          .map(function (name) {
            return Number(name.slice(GID_PREFIX.length));
          });
      });
  }

  function readGids() {
    return new Promise(function (resolve) {
      resolve(gidLists());
    });
  }

  function freshGid() {
    var value = new Uint32Array(1);
    window.crypto.getRandomValues(value);
    return 100000000 + (value[0] % 1900000000);
  }

  shared.probe = function () {
    return {
      own: JSON.stringify(gidLists()),
      rest: sheetList()
        .sheets.map(function (sheet) {
          return sheet.name;
        })
        .join('\n'),
    };
  };

  function claim(lists) {
    var claimed = {};
    return lists.map(function (gids) {
      var free = gids
        .filter(function (gid) {
          return !claimed[gid];
        })
        .sort(function (a, b) {
          return a - b;
        });
      if (!free.length) return null;
      claimed[free[0]] = true;
      return free[0];
    });
  }

  function editingCell() {
    return typeof api.asc_getCellEditMode === 'function' && api.asc_getCellEditMode();
  }

  var idsTimer = 0;

  function publishIds() {
    clearTimeout(idsTimer);
    idsTimer = setTimeout(function () {
      if (!ready) return;
      if (editingCell()) return publishIds();
      commands.cellSheetIds().then(
        function (ids) {
          post({type: 'events', events: [{name: 'cell:sheet-ids', args: [ids]}]});
          if (shared.touched && shared.editing && Date.now() >= shared.restoringUntil && ids.indexOf(null) >= 0) commands.cellTagSheets();
        },
        function () {},
      );
    }, 300);
  }

  ['asc_onSheetsChanged', 'asc_onRefreshDefNameList', 'asc_onEditDefName', 'asc_onDefName'].forEach(function (name) {
    api.asc_registerCallback(name, publishIds);
  });
  api.asc_registerCallback('asc_onDocumentContentReady', publishIds);

  commands.cellSheetIds = function () {
    return readGids().then(claim);
  };

  commands.cellTagSheets = function () {
    return readGids().then(function (lists) {
      var ids = claim(lists);
      var untagged = [];
      ids.forEach(function (gid, index) {
        if (gid !== null) return;
        untagged.push({index: index, gid: freshGid(), drop: lists[index].map(function (taken) {
          return GID_PREFIX + taken;
        })});
      });
      if (!untagged.length || !shared.editing) return ids;
      host.quiet(LOCK_CREATE_NAME, 5000);
      return host
        .builder(
          function () {
            var sheets = Api.GetSheets();
            Asc.scope.untagged.forEach(function (item) {
              var sheet = sheets[item.index];
              if (!sheet) return;
              sheet.GetDefNames().forEach(function (name) {
                if (item.drop.indexOf(name.GetName()) >= 0) name.Delete();
              });
              sheet.AddDefName(Asc.scope.prefix + item.gid, "'" + sheet.GetName().replace(/'/g, "''") + "'!$A$1", true);
            });
            return true;
          },
          {untagged: untagged, prefix: GID_PREFIX},
        )
        .then(commands.cellSheetIds);
    });
  };

  shared.tagger = commands.cellTagSheets;

  function newSheetName(prefix) {
    var base = String(prefix || 'Sheet');
    var taken = lowerNames();
    var index = 0;
    var name;
    do {
      index++;
      name = base + index;
    } while (taken.indexOf(name.toLowerCase()) >= 0);
    return name;
  }

  commands.cellAddSheet = function (prefix) {
    var name = newSheetName(prefix);
    api.asc_addWorksheet(name);
    return name;
  };

  commands.cellShowSheet = function (index) {
    if (index === api.asc_getActiveWorksheetIndex()) return false;
    api.asc_showWorksheet(index);
    return true;
  };

  function lowerNames() {
    return sheetList().sheets.map(function (sheet) {
      return sheet.name.toLowerCase();
    });
  }

  function copyName(original) {
    var taken = lowerNames();
    var match = /^(.*)\((\d+)\)$/.exec(original);
    var stem = match ? match[1] : original + ' ';
    var index = 1;
    var name;
    do {
      index++;
      name = stem + '(' + index + ')';
    } while (taken.indexOf(name.toLowerCase()) >= 0);
    return name;
  }

  function edited(result) {
    api.asc_enableKeyEvents(true);
    schedule();
    return result !== false;
  }

  commands.cellSheetInsertAfter = function (index, prefix) {
    var name = newSheetName(prefix);
    api.asc_closeCellEditor();
    if (index !== api.asc_getActiveWorksheetIndex()) api.asc_showWorksheet(index);
    api.asc_addWorksheet(name);
    return name;
  };

  commands.cellSheetCopy = function (index) {
    var name = copyName(api.asc_getWorksheetName(index));
    return edited(api.asc_copyWorksheet(index + 1, [name], [index])) ? name : null;
  };

  commands.cellSheetDelete = function (index) {
    return edited(api.asc_deleteWorksheet([index]));
  };

  commands.cellSheetHide = function (index) {
    return edited(api.asc_hideWorksheet([index]));
  };

  commands.cellSheetUnhide = function (index) {
    api.asc_showWorksheet(index);
    return edited(true);
  };

  commands.cellSheetMove = function (index, to) {
    var count = api.asc_getWorksheetsCount();
    if (to < 0 || to >= count || to === index) return false;
    return edited(api.asc_moveWorksheet(to > index ? to + 1 : to, [index]));
  };

  commands.cellSheetNameProblem = function (index, name) {
    var value = String(name || '').trim();
    if (!value || value.length > 31 || /^'|'$/.test(value) || /[:\\/*?\[\]]/.test(value)) return 'invalid';
    var current = api.asc_getWorksheetName(index).toLowerCase();
    if (value.toLowerCase() !== current && lowerNames().indexOf(value.toLowerCase()) >= 0) return 'taken';
    return null;
  };

  commands.cellSheetRename = function (index, name) {
    var value = String(name || '').trim();
    if (commands.cellSheetNameProblem(index, value)) return false;
    if (value === api.asc_getWorksheetName(index)) return true;
    return edited(api.asc_renameWorksheet(value, api.asc_getWorksheetId(index)));
  };

  commands.cellSheetColor = function (index, hex) {
    var color = null;
    var match = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
    if (match) {
      var n = parseInt(match[1], 16);
      color = new Asc.asc_CColor((n >> 16) & 255, (n >> 8) & 255, n & 255);
    }
    return edited(api.asc_setWorksheetTabColor(color, [index]));
  };
})();
