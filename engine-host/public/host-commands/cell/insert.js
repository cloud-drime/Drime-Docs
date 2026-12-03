/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: spreadsheet images,
 * drawings and special characters.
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
  var parentOrigin = new URLSearchParams(location.search).get('parentOrigin') || '';
  var PROTOCOL = 'drime-docs/1';
  var ready = false;

  function ask(method, argument) {
    try {
      return typeof api[method] === 'function' ? !!api[method](argument) : false;
    } catch (e) {
      return false;
    }
  }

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
    host.post({type: 'media-upload-done', id: id, error: error});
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
    if (target.kind === 'replace-image') api.asc_changeImageFromFile();
    else if (target.kind === 'shape-fill') api.asc_changeShapeImageFromFile(target.textureType);
    else api.asc_addImage();
    if (pendingFiles) {
      pendingFiles = null;
      finishUpload(Asc.c_oAscError.ID.Unknown);
    }
  });

  function selectedDrawing() {
    if (!api.asc_getSelectedDrawingObjectsCount || !api.asc_getSelectedDrawingObjectsCount()) return null;
    var elements = api.asc_getGraphicObjectProps() || [];
    for (var i = elements.length - 1; i >= 0; i--) {
      if (elements[i].asc_getObjectType() === Asc.c_oAscTypeSelectElement.Image) return elements[i].asc_getObjectValue();
    }
    return null;
  }

  function applyProps(props) {
    api.asc_setGraphicObjectProps(props);
  }

  var lastDrawing = '';
  var lastFacts = '';
  var publishPending = false;

  function publish() {
    publishPending = false;
    if (!ready) return;
    var drawing = null;
    try {
      drawing = host.toWire(selectedDrawing());
    } catch (e) {
      drawing = null;
    }
    var json = JSON.stringify(drawing);
    if (json !== lastDrawing) {
      lastDrawing = json;
      emit('cell:drawing', drawing);
    }
    var facts = {
      canGroup: ask('asc_canGroupGraphicsObjects'),
      canUngroup: ask('asc_canUnGroupGraphicsObjects'),
      canCrop: ask('asc_canEditCrop'),
      canConvert: ask('asc_canConvertImageToShapes'),
      canEditOle: ask('asc_canEditTableOleObject'),
      canEditPoints: ask('asc_canEditGeometry'),
      canMerge: ask('asc_canMergeSelectedShapes'),
      count: api.asc_getSelectedDrawingObjectsCount ? api.asc_getSelectedDrawingObjectsCount() : 0,
    };
    var factsJson = JSON.stringify(facts);
    if (factsJson !== lastFacts) {
      lastFacts = factsJson;
      emit('docs:media:selection', facts);
    }
  }

  function schedule() {
    if (publishPending) return;
    publishPending = true;
    setTimeout(publish, 0);
  }

  ['asc_onSelectionChanged', 'asc_onEndAddShape', 'asc_onActiveSheetChanged', 'asc_ChangeCropState'].forEach(function (name) {
    api.asc_registerCallback(name, schedule);
  });

  api.asc_registerCallback('asc_onDocumentContentReady', function () {
    ready = true;
    schedule();
  });

  commands.cellStartShape = function (preset) {
    if (api.asc_getCellEditMode && api.asc_getCellEditMode()) api.asc_closeCellEditor();
    api.asc_startAddShape(String(preset));
    return true;
  };

  commands.cellEndShape = function () {
    api.asc_endAddShape();
    return true;
  };

  commands.cellAddTextArt = function (style) {
    if (api.asc_getCellEditMode && api.asc_getCellEditMode()) api.asc_closeCellEditor();
    return api.asc_addTextArt(Number(style) || 0) !== false;
  };

  commands.mediaOriginalSize = function () {
    var size = api.asc_getCropOriginalImageSize();
    if (!size) return null;
    var w = size.asc_getImageWidth();
    var h = size.asc_getImageHeight();
    var props = new Asc.asc_CImgProperty();
    props.asc_putWidth(w);
    props.asc_putHeight(h);
    props.asc_putRot(0);
    applyProps(props);
    return {width: w, height: h};
  };

  commands.mediaReplaceImageUrl = function (url, token) {
    var props = new Asc.asc_CImgProperty();
    props.asc_putImageUrl(url, token);
    applyProps(props);
  };

  commands.mediaFillImageUrl = function (url, token, blipType) {
    var blip = new Asc.asc_CFillBlip();
    blip.asc_putType(blipType);
    blip.asc_putUrl(url, token);
    var fill = new Asc.asc_CShapeFill();
    fill.asc_putType(Asc.c_oAscFill.FILL_TYPE_BLIP);
    fill.asc_putFill(blip);
    var shape = new Asc.asc_CShapeProperty();
    shape.asc_putFill(fill);
    var props = new Asc.asc_CImgProperty();
    props.asc_putShapeProperties(shape);
    applyProps(props);
  };

  var textures = [];

  api.asc_registerCallback('asc_onInitStandartTextures', function (items) {
    textures = (items || []).map(function (item) {
      return {id: item.asc_getId(), image: item.asc_getImage()};
    });
  });

  commands.mediaTextures = function () {
    return textures;
  };

  commands.mediaTextArtPreviews = function () {
    return api.asc_getTextArtPreviews() || [];
  };

  commands.mediaTextArtForms = function () {
    return (api.asc_getPropertyEditorTextArts() || []).map(function (item) {
      return {type: item.Type, image: item.Image};
    });
  };

  commands.mediaShapeGroups = function () {
    var data = api.asc_getPropertyEditorShapes();
    return data[1].map(function (group) {
      return group.map(function (shape) {
        return shape.Type;
      });
    });
  };

  commands.mediaFontList = function () {
    var seen = {};
    return (api.pluginMethod_GetFontList() || [])
      .map(function (font) {
        return {name: font.m_wsFontName, path: font.m_wsFontPath};
      })
      .filter(function (font) {
        if (!font.name || seen[font.name]) return false;
        seen[font.name] = true;
        return true;
      })
      .sort(function (a, b) {
        return a.name.localeCompare(b.name);
      });
  };

  commands.mediaCaretFont = function () {
    try {
      return api.asc_getCellInfo().asc_getXfs().asc_getFontName();
    } catch (e) {
      return null;
    }
  };

  function hexOf(color) {
    if (!color) return '#000000';
    var channel = function (v) {
      var s = (v || 0).toString(16);
      return s.length === 1 ? '0' + s : s;
    };
    return '#' + channel(color.asc_getR()) + channel(color.asc_getG()) + channel(color.asc_getB());
  }

  function rgbColor(hex) {
    var value = parseInt(hex.replace('#', ''), 16);
    var color = new Asc.asc_CColor();
    color.asc_putType(Asc.c_oAscColor.COLOR_TYPE_SRGB);
    color.asc_putR(value >> 16);
    color.asc_putG((value >> 8) & 0xff);
    color.asc_putB(value & 0xff);
    color.asc_putA(0xff);
    return color;
  }

  function currentShadow() {
    var drawing = selectedDrawing();
    var shape = drawing && drawing.asc_getShapeProperties();
    return shape ? shape.asc_getShadow() : null;
  }

  commands.mediaShadowRead = function () {
    var shadow = currentShadow();
    if (!shadow) return null;
    return {
      transparency: shadow.getTransparency(),
      size: shadow.getSize(),
      angle: shadow.getAngle(),
      distance: shadow.getDistance(),
      color: hexOf(shadow.getColor()),
    };
  };

  commands.mediaSetShadow = function (spec) {
    var shape = new Asc.asc_CShapeProperty();
    if (spec === null) {
      shape.asc_putShadow(null);
    } else {
      var shadow = currentShadow() || new Asc.asc_CShadowProperty();
      if (spec.preset) {
        shadow = new Asc.asc_CShadowProperty();
        shadow.putPreset(spec.preset);
      } else {
        shadow.putTransparency(spec.transparency);
        shadow.putSize(spec.size);
        shadow.putAngle(spec.angle);
        shadow.putDistance(spec.distance);
        shadow.putColor(rgbColor(spec.color));
      }
      shape.asc_putShadow(shadow);
    }
    var props = new Asc.asc_CImgProperty();
    props.asc_putShapeProperties(shape);
    applyProps(props);
  };
})();
