/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: inserting text boxes,
 * shapes and images on a slide.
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
  var query = new URLSearchParams(location.search);
  var parentOrigin = query.get('parentOrigin') || '';
  var PROTOCOL = 'drime-docs/1';

  var pendingFiles = null;
  var nativeClick = HTMLInputElement.prototype.click;

  HTMLInputElement.prototype.click = function () {
    if (this.type === 'file' && pendingFiles) {
      var files = pendingFiles;
      pendingFiles = null;
      var transfer = new DataTransfer();
      files.forEach(function (file) {
        transfer.items.add(file);
      });
      this.files = transfer.files;
      this.dispatchEvent(new Event('click'));
      this.dispatchEvent(new Event('change'));
      return undefined;
    }
    return nativeClick.apply(this, arguments);
  };

  var uploadWaiter = null;

  function finishUpload(error) {
    if (!uploadWaiter) return;
    var id = uploadWaiter;
    uploadWaiter = null;
    post({type: 'media-upload-done', id: id, error: error});
  }

  api.asc_registerCallback('asc_onEndAction', function (type, action) {
    if (type === Asc.c_oAscAsyncActionType.BlockInteraction && action === Asc.c_oAscAsyncAction.UploadImage) finishUpload(undefined);
  });

  api.asc_registerCallback('asc_onError', function (id, level) {
    var codes = Asc.c_oAscError.ID;
    if (level === Asc.c_oAscError.Level.NoCritical && [codes.UplImageSize, codes.UplImageExt, codes.UplImageFileCount, codes.UplImageUrl, codes.Unknown].indexOf(id) !== -1) {
      finishUpload(id);
    }
  });

  window.addEventListener('message', function (event) {
    var message = event.data;
    if (event.source !== window.parent || event.origin !== parentOrigin) return;
    if (!message || message.protocol !== PROTOCOL || message.type !== 'media-upload' || !Array.isArray(message.files)) return;
    var files = message.files.map(function (part) {
      return new File([part.buffer], part.name, {type: part.type});
    });
    var target = message.target || {kind: 'insert'};
    uploadWaiter = message.id;
    pendingFiles = files;
    if (target.kind === 'replace-image') api.ChangeImageFromFile();
    else if (target.kind === 'shape-fill') api.ChangeShapeImageFromFile(target.textureType);
    else if (target.kind === 'slide-background') api.ChangeSlideImageFromFile(target.blipType);
    else if (target.kind === 'placeholder' && host.placeholderTarget) api.asc_addImage(host.placeholderTarget());
    else api.asc_addImage();
    if (pendingFiles) {
      pendingFiles = null;
      finishUpload(Asc.c_oAscError.ID.Unknown);
    }
  });

  commands.insertImageUrls = function (urls, token) {
    api.AddImageUrl(urls, undefined, token || undefined);
    return true;
  };

  commands.insertTextBox = function () {
    api.StartAddShape('textRect', true);
    return true;
  };

  commands.insertShape = function (preset) {
    api.StartAddShape(preset, true);
    return true;
  };

  commands.insertCancel = function () {
    api.StartAddShape('', false);
    return true;
  };
})();
