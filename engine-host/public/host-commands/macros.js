/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: document macros, kept in
 * the engine's own macro store and run through its builder.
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
  var MAX_MACROS = 200;
  var MAX_CODE = 200000;

  function canEdit() {
    return !!(window.DocsSession && window.DocsSession.canEdit);
  }

  function readStore() {
    var raw = typeof api.pluginMethod_GetMacros === 'function' ? api.pluginMethod_GetMacros() : '';
    var data = null;
    try {
      data = raw ? JSON.parse(raw) : null;
    } catch (error) {
      data = null;
    }
    var list = data && Array.isArray(data.macrosArray) ? data.macrosArray : [];
    return {
      raw: raw || '',
      current: data && typeof data.current === 'number' ? data.current : -1,
      macros: list
        .filter(function (item) {
          return item && typeof item.value === 'string';
        })
        .map(function (item) {
          return {guid: String(item.guid || ''), name: String(item.name || ''), autostart: item.autostart === true, value: item.value};
        }),
    };
  }

  function clean(input) {
    var list = input && Array.isArray(input.macros) ? input.macros.slice(0, MAX_MACROS) : [];
    return list.map(function (item) {
      return {
        guid: String(item.guid || ''),
        name: String(item.name || '').slice(0, 200),
        autostart: item.autostart === true,
        value: String(item.value || '').slice(0, MAX_CODE),
      };
    });
  }

  function source(code) {
    return {
      toString: function () {
        return 'function () {\n' + code + '\n}';
      },
    };
  }

  function run(code) {
    return host.builder(source(code), {}, true).then(
      function () {
        return {ok: true};
      },
      function (error) {
        return {ok: false, error: String((error && error.message) || error), code: (error && error.code) || 'error'};
      },
    );
  }

  commands.macrosList = function () {
    var store = readStore();
    return {canEdit: canEdit(), current: store.current, macros: store.macros};
  };

  commands.macrosSave = function (input) {
    if (!canEdit()) return {saved: false, reason: 'read-only'};
    var macros = clean(input);
    var current = input && typeof input.current === 'number' ? Math.min(input.current, macros.length - 1) : -1;
    var data = macros.length ? JSON.stringify({macrosArray: macros, current: current}) : '';
    if (data === readStore().raw) return {saved: true, changed: false};
    api.pluginMethod_SetMacros(data);
    return {saved: readStore().raw === data, changed: true};
  };

  commands.macrosRunCode = function (code) {
    if (!canEdit()) return {ok: false, code: 'read-only'};
    return run(String(code || ''));
  };

  commands.macrosRun = function (guid) {
    if (!canEdit()) return {ok: false, code: 'read-only'};
    var found = readStore().macros.filter(function (item) {
      return item.guid === guid;
    })[0];
    if (!found) return {ok: false, code: 'missing'};
    return run(found.value);
  };

  commands.macrosRunAutostart = function () {
    if (!canEdit()) return Promise.resolve({ok: false, code: 'read-only'});
    var queue = readStore().macros.filter(function (item) {
      return item.autostart;
    });
    var results = [];
    return queue
      .reduce(function (chain, item) {
        return chain.then(function () {
          return run(item.value).then(function (result) {
            results.push({guid: item.guid, ok: result.ok, error: result.error});
          });
        });
      }, Promise.resolve())
      .then(function () {
        return {ok: results.every(function (result) { return result.ok; }), results: results};
      });
  };
})();
