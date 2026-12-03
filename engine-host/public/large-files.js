/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: progress of long
 * opens, large edit sessions and transfer limits.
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
  var BEAT_MS = 15000;
  var ready = false;
  var connected = true;
  var lastBeat = 0;

  function progress() {
    if (ready) return;
    var at = Date.now();
    if (at - lastBeat < 1000) return;
    lastBeat = at;
    post({type: 'progress'});
  }

  var openRequest = XMLHttpRequest.prototype.open;
  function watchedOpen() {
    if (!ready) this.addEventListener('progress', progress);
    return openRequest.apply(this, arguments);
  }
  XMLHttpRequest.prototype.open = watchedOpen;

  var beat = setInterval(function () {
    if (connected) progress();
  }, BEAT_MS);

  ['asc_onStartAction', 'asc_onEndAction', 'asc_onOpenDocumentProgress'].forEach(function (name) {
    api.asc_registerCallback(name, progress);
  });

  api.asc_registerCallback('asc_onCoAuthoringDisconnect', function () {
    connected = false;
  });

  api.asc_registerCallback('asc_onDocumentContentReady', function () {
    ready = true;
    clearInterval(beat);
    if (XMLHttpRequest.prototype.open === watchedOpen) XMLHttpRequest.prototype.open = openRequest;
  });

  api.asc_registerCallback('asc_onConfirmAction', function (type, callback) {
    if (type !== window.Asc.c_oAscConfirm.ConfirmMaxChangesSize || typeof callback !== 'function') return;
    callback(true);
    post({type: 'file:error', id: 'MaxChangesSize', name: 'MaxChangesSize', critical: false});
  });

  commands.imageUploadLimit = function () {
    var limits = window.AscCommon && window.AscCommon.c_oAscImageUploadProp;
    if (!limits) return null;
    var size = Object.keys(limits)
      .map(function (key) {
        return limits[key];
      })
      .filter(function (value) {
        return typeof value === 'number' && value > 0;
      })[0];
    return size || null;
  };
})();
