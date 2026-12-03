/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: media area commands
 * of the document editor.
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

  function has(value) {
    return value !== null && value !== undefined;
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
    if (target.kind === 'replace-image') api.ChangeImageFromFile();
    else if (target.kind === 'shape-fill') api.ChangeShapeImageFromFile(target.textureType);
    else api.asc_addImage();
    if (pendingFiles) {
      pendingFiles = null;
      finishUpload(Asc.c_oAscError.ID.Unknown);
    }
  });

  function selectedDrawing() {
    var elements = api.getSelectedElements();
    if (!elements) return null;
    for (var i = elements.length - 1; i >= 0; i--) {
      if (elements[i].get_ObjectType() === Asc.c_oAscTypeSelectElement.Image) return elements[i].get_ObjectValue();
    }
    return null;
  }

  var SHAPE_LOOK = {
    fill: [0x22, 0xc5, 0x5e],
    fillOpacity: 64,
    outline: [0x22, 0xc5, 0x5e],
    outlinePt: 1,
    ink: [0x11, 0x18, 0x27],
    line: [0x1f, 0x29, 0x37],
    linePt: 1.5,
  };
  var PT_TO_MM = 25.4 / 72;
  var armedShape = null;

  function srgb(rgb) {
    var color = new Asc.asc_CColor();
    color.put_type(Asc.c_oAscColor.COLOR_TYPE_SRGB);
    color.put_r(rgb[0]);
    color.put_g(rgb[1]);
    color.put_b(rgb[2]);
    color.put_a(0xff);
    return color;
  }

  function solidStroke(rgb, points) {
    var stroke = new Asc.asc_CStroke();
    stroke.put_type(Asc.c_oAscStrokeType.STROKE_COLOR);
    stroke.put_color(srgb(rgb));
    stroke.put_width(points * PT_TO_MM);
    return stroke;
  }

  function editableShape() {
    var drawing = selectedDrawing();
    if (!drawing || drawing.get_Locked() || drawing.get_ChartProperties()) return null;
    var shape = drawing.get_ShapeProperties();
    if (!shape || shape.get_FromChart() || shape.get_FromGroup()) return null;
    return shape;
  }

  function applyShapeLook() {
    var current = editableShape();
    if (!current) return null;
    var canFill = current.get_CanFill() !== false;
    var props = new Asc.asc_CImgProperty();
    var shape = new Asc.asc_CShapeProperty();
    if (canFill) {
      var fill = new Asc.asc_CShapeFill();
      fill.put_type(Asc.c_oAscFill.FILL_TYPE_SOLID);
      fill.put_fill(new Asc.asc_CFillSolid());
      fill.get_fill().put_color(srgb(SHAPE_LOOK.fill));
      fill.put_transparent(SHAPE_LOOK.fillOpacity);
      shape.put_fill(fill);
      shape.put_stroke(solidStroke(SHAPE_LOOK.outline, SHAPE_LOOK.outlinePt));
    } else {
      shape.put_stroke(solidStroke(SHAPE_LOOK.line, SHAPE_LOOK.linePt));
    }
    props.put_ShapeProperties(shape);

    if (canFill) api.put_TextColor(srgb(SHAPE_LOOK.ink));
    api.ImgApply(props);
    return {canFill: canFill};
  }

  commands.mediaArmShapeLook = function (preset) {
    armedShape = preset && String(preset).indexOf('textRect') !== 0 ? {preset: String(preset), drawn: false} : null;
  };

  api.asc_registerCallback('asc_onUserActionStart', function () {
    if (armedShape) armedShape.drawn = true;
  });

  api.asc_registerCallback('asc_onEndAddShape', function () {
    var armed = armedShape;
    armedShape = null;
    if (!armed || !armed.drawn) return;
    setTimeout(function () {
      if (api.asc_getSelectedDrawingObjectsCount() !== 1) return;
      applyShapeLook();
    }, 0);
  });

  commands.mediaOffsets = function (fromH, fromV) {
    var drawing = selectedDrawing();
    if (!drawing) return null;
    return {x: drawing.get_Value_X(fromH), y: drawing.get_Value_Y(fromV)};
  };

  commands.mediaSetWrap = function (style) {
    var drawing = selectedDrawing();
    if (!drawing) return false;
    var props = new Asc.asc_CImgProperty();
    props.put_WrappingStyle(style);
    if (drawing.get_WrappingStyle() === Asc.c_oAscWrapStyle2.Inline && style !== Asc.c_oAscWrapStyle2.Inline) {
      var h = new Asc.CImagePositionH();
      h.put_UseAlign(false);
      h.put_RelativeFrom(Asc.c_oAscRelativeFromH.Column);
      h.put_Value(drawing.get_Value_X(Asc.c_oAscRelativeFromH.Column));
      props.put_PositionH(h);
      var v = new Asc.CImagePositionV();
      v.put_UseAlign(false);
      v.put_RelativeFrom(Asc.c_oAscRelativeFromV.Paragraph);
      v.put_Value(drawing.get_Value_Y(Asc.c_oAscRelativeFromV.Paragraph));
      props.put_PositionV(v);
    }
    api.ImgApply(props);
    return true;
  };

  function sectionBox() {
    var section = api.asc_GetSectionProps();
    return {
      width: section.get_W(),
      height: section.get_H(),
      left: section.get_LeftMargin(),
      right: section.get_RightMargin(),
      top: section.get_TopMargin(),
      bottom: section.get_BottomMargin(),
      column: api.asc_GetCurrentColumnWidth ? api.asc_GetCurrentColumnWidth() : section.get_W() - section.get_LeftMargin() - section.get_RightMargin(),
    };
  }

  commands.mediaFitToMargins = function (width, height, wrap) {
    var box = sectionBox();
    var ratio = height > 0 ? width / height : 1;
    var pageHeight = box.height - box.top - box.bottom;
    var pageRatio = box.column / pageHeight;
    var w;
    var h;
    if (ratio > pageRatio) {
      w = box.column;
      h = w / ratio;
    } else if (ratio < pageRatio) {
      h = pageHeight;
      w = h * ratio;
    } else {
      w = box.column;
      h = pageHeight;
    }
    var props = new Asc.asc_CImgProperty();
    props.put_Width(w);
    props.put_Height(h);
    if (wrap !== Asc.c_oAscWrapStyle2.Inline) {
      if (ratio >= 1) {
        var position = new Asc.CImagePositionH();
        position.put_UseAlign(true);
        position.put_Percent(false);
        position.put_RelativeFrom(Asc.c_oAscRelativeFromH.Margin);
        position.put_Align(Asc.c_oAscAlignH.Left);
        props.put_PositionH(position);
      }
      if (ratio <= 1) {
        var vertical = new Asc.CImagePositionV();
        vertical.put_UseAlign(true);
        vertical.put_Percent(false);
        vertical.put_RelativeFrom(Asc.c_oAscRelativeFromV.Margin);
        vertical.put_Align(Asc.c_oAscAlignV.Top);
        props.put_PositionV(vertical);
      }
    }
    api.ImgApply(props);
    return {width: w, height: h};
  };

  commands.mediaOriginalSize = function () {
    var size = api.asc_getCropOriginalImageSize();
    if (!size) return null;
    var w = size.get_ImageWidth();
    var h = size.get_ImageHeight();
    var props = new Asc.asc_CImgProperty();
    props.put_Width(w);
    props.put_Height(h);
    props.put_Rot(0);
    api.ImgApply(props);
    return {width: w, height: h};
  };

  commands.mediaReplaceImageUrl = function (url, token) {
    var props = new Asc.asc_CImgProperty();
    props.put_ImageUrl(url, token);
    api.ImgApply(props);
  };

  commands.mediaFillImageUrl = function (url, token, blipType) {
    var blip = new Asc.asc_CFillBlip();
    blip.put_type(blipType);
    blip.put_url(url, token);
    var fill = new Asc.asc_CShapeFill();
    fill.put_type(Asc.c_oAscFill.FILL_TYPE_BLIP);
    fill.put_fill(blip);
    var shape = new Asc.asc_CShapeProperty();
    shape.put_fill(fill);
    var props = new Asc.asc_CImgProperty();
    props.put_ShapeProperties(shape);
    api.ImgApply(props);
  };

  commands.mediaAdvancedBase = function () {
    var size = null;
    try {
      size = api.asc_getCropOriginalImageSize();
    } catch (e) {
      size = null;
    }
    return {
      section: sectionBox(),
      original: size ? {width: size.get_ImageWidth(), height: size.get_ImageHeight()} : null,
    };
  };

  function chartProps() {
    var drawing = selectedDrawing();
    return drawing ? drawing.get_ChartProperties() : null;
  }

  function isCombo(type) {
    var set = Asc.c_oAscChartTypeSettings;
    return type === set.comboBarLine || type === set.comboBarLineSecondary || type === set.comboAreaBar || type === set.comboCustom;
  }

  commands.mediaChartState = function () {
    var drawing = selectedDrawing();
    var chart = drawing && drawing.get_ChartProperties();
    if (!chart) return null;
    var view = chart.getView3d();
    return {
      type: chart.getType(),
      style: chart.getStyle(),
      seriesCount: (chart.getSeries() || []).length,
      severalCharts: !!drawing.get_SeveralCharts(),
      severalTypes: !!drawing.get_SeveralChartTypes(),
      severalStyles: !!drawing.get_SeveralChartStyles(),
      width: drawing.get_Width(),
      height: drawing.get_Height(),
      wrap: drawing.get_WrappingStyle(),
      lockAspect: drawing.asc_getLockAspect(),
      canFlow: drawing.get_CanBeFlow(),
      fromGroup: drawing.get_FromGroup(),
      locked: drawing.get_Locked(),
      view3d: view
        ? {
            rotX: view.asc_getRotX(),
            rotY: view.asc_getRotY(),
            rightAngle: view.asc_getRightAngleAxes(),
            perspective: view.asc_getPerspective(),
            depth: view.asc_getDepth(),
            height: view.asc_getHeight(),
          }
        : null,
    };
  };

  commands.mediaChartChangeType = function (type) {
    var chart = chartProps();
    if (!chart) return 'none';
    if (isCombo(type) && chart.getSeries().length < 2) {
      api.sendEvent('asc_onError', Asc.c_oAscError.ID.ComboSeriesError, Asc.c_oAscError.Level.NoCritical);
      return 'series';
    }
    chart.changeType(type);
    return 'ok';
  };

  commands.mediaChartStylePreviews = function (type) {
    var previews = api.asc_getChartPreviews(type, undefined, true);
    return (previews || []).map(function (item) {
      return {name: item.asc_getName(), image: item.asc_getImage()};
    });
  };

  commands.mediaChartGeneratePreviews = function (type, ids) {
    api.asc_generateChartPreviews(type, ids);
  };

  api.asc_registerCallback('asc_onAddChartStylesPreview', function (styles) {
    emit('docs:media:chart-styles', (styles || []).map(function (item) {
      return {name: item.asc_getName(), image: item.asc_getImage()};
    }));
  });

  api.asc_registerCallback('asc_onUpdateChartStyles', function () {
    emit('docs:media:chart-styles-stale', Date.now());
  });

  function applyChart(chart) {
    var props = new Asc.asc_CImgProperty();
    props.put_ChartProperties(chart);
    api.ImgApply(props);
  }

  commands.mediaChartSetStyle = function (style) {
    var chart = chartProps();
    if (!chart) return;
    chart.putStyle(style);
    applyChart(chart);
  };

  commands.mediaChartSetView3d = function (changes) {
    var chart = chartProps();
    var view = chart && chart.getView3d();
    if (!view) return;
    if (has(changes.rotX)) view.asc_setRotX(changes.rotX);
    if (has(changes.rotY)) view.asc_setRotY(changes.rotY);
    if ('rightAngle' in changes) view.asc_setRightAngleAxes(!!changes.rightAngle);
    if (has(changes.perspective)) view.asc_setPerspective(changes.perspective);
    if (has(changes.depth)) view.asc_setDepth(changes.depth);
    if ('height' in changes) view.asc_setHeight(changes.height);
    chart.putView3d(view);
    applyChart(chart);
  };

  var AXIS_VALUE = ['Show', 'Gridlines', 'Label', 'MinValRule', 'MinVal', 'MaxValRule', 'MaxVal', 'CrossesRule', 'Crosses', 'DispUnitsRule', 'InvertValOrder', 'MajorTickMark', 'MinorTickMark', 'TickLabelsPos', 'LogScale', 'LogBase'];
  var AXIS_CATEGORY = ['Show', 'Gridlines', 'Label', 'CrossesRule', 'Crosses', 'LabelsPosition', 'InvertCatOrder', 'MajorTickMark', 'MinorTickMark', 'TickLabelsPos', 'IntervalBetweenLabelsRule', 'IntervalBetweenLabels', 'IntervalBetweenTick', 'LabelsAxisDistance'];

  function readAxis(axis) {
    var type = axis.getAxisType();
    var out = {axisType: type, radar: !!(axis.isRadarAxis && axis.isRadarAxis()), crossMin: null, crossMax: null};
    (type === Asc.c_oAscAxisType.val ? AXIS_VALUE : AXIS_CATEGORY).forEach(function (name) {
      out[name] = axis['get' + name]();
    });
    if (axis.getCrossMinVal) out.crossMin = axis.getCrossMinVal();
    if (axis.getCrossMaxVal) out.crossMax = axis.getCrossMaxVal();
    return out;
  }

  function writeAxis(axis, values) {
    Object.keys(values).forEach(function (name) {
      if (typeof axis['put' + name] === 'function') axis['put' + name](values[name]);
    });
  }

  var chartSettings = null;

  commands.mediaChartSettingsRead = function () {
    chartSettings = api.asc_getChartSettings();
    if (!chartSettings) return null;
    return {
      type: chartSettings.getType(),
      title: chartSettings.getTitle(),
      legendPos: chartSettings.getLegendPos(),
      dataLabelsPos: chartSettings.getDataLabelsPos(),
      showSerName: !!chartSettings.getShowSerName(),
      showCatName: !!chartSettings.getShowCatName(),
      showVal: !!chartSettings.getShowVal(),
      separator: chartSettings.getSeparator() || '',
      line: !!chartSettings.getLine(),
      smooth: !!chartSettings.getSmooth(),
      showMarker: !!chartSettings.getShowMarker(),
      vertAxes: (chartSettings.getVertAxesProps() || []).map(readAxis),
      horAxes: (chartSettings.getHorAxesProps() || []).map(readAxis),
    };
  };

  commands.mediaChartSettingsApply = function (values, imageProps) {
    if (!chartSettings) return false;
    chartSettings.putType(values.type);
    chartSettings.putTitle(values.title);
    chartSettings.putLegendPos(values.legendPos);
    chartSettings.putDataLabelsPos(values.dataLabelsPos);
    chartSettings.putShowSerName(!!values.showSerName);
    chartSettings.putShowCatName(!!values.showCatName);
    chartSettings.putShowVal(!!values.showVal);
    chartSettings.putSeparator(values.separator ? values.separator : ' ');
    if (values.line !== undefined) {
      chartSettings.putLine(!!values.line);
      if (values.line) chartSettings.putSmooth(!!values.smooth);
    }
    if (values.showMarker !== undefined) chartSettings.putShowMarker(!!values.showMarker);
    var vertical = chartSettings.getVertAxesProps() || [];
    var horizontal = chartSettings.getHorAxesProps() || [];
    (values.vertAxes || []).forEach(function (axis, index) {
      if (vertical[index]) writeAxis(vertical[index], axis);
    });
    (values.horAxes || []).forEach(function (axis, index) {
      if (horizontal[index]) writeAxis(horizontal[index], axis);
    });
    imageProps.put_ChartProperties(chartSettings);
    api.ImgApply(imageProps);
    chartSettings = null;
    return true;
  };

  var textures = [];

  api.asc_registerCallback('asc_onInitStandartTextures', function (items) {
    textures = (items || []).map(function (item) {
      return {id: item.get_id(), image: item.get_image()};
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

  var smartArtSection = null;

  api.asc_registerCallback('asc_onBeginSmartArtPreview', function (section) {
    smartArtSection = section;
  });

  api.asc_registerCallback('asc_onAddSmartArtPreview', function (previews) {
    emit('docs:media:smart-art', {
      section: smartArtSection,
      items: (previews || []).map(function (preview) {
        var image = preview.asc_getImage();
        return {type: image.asc_getName(), image: image.asc_getImage()};
      }),
    });
  });

  api.asc_registerCallback('asc_onEndSmartArtPreview', function () {
    emit('docs:media:smart-art-end', smartArtSection);
    smartArtSection = null;
  });

  commands.mediaSmartArtPreviews = function (section) {
    api.asc_generateSmartArtPreviews(section);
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
      return api.get_TextProps().get_TextPr().get_FontFamily().get_Name();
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
    return '#' + channel(color.get_r()) + channel(color.get_g()) + channel(color.get_b());
  }

  function rgbColor(hex) {
    var value = parseInt(hex.replace('#', ''), 16);
    var color = new Asc.asc_CColor();
    color.put_type(Asc.c_oAscColor.COLOR_TYPE_SRGB);
    color.put_r(value >> 16);
    color.put_g((value >> 8) & 0xff);
    color.put_b(value & 0xff);
    color.put_a(0xff);
    return color;
  }

  function currentShadow() {
    var drawing = selectedDrawing();
    var shape = drawing && drawing.get_ShapeProperties();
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
    props.put_ShapeProperties(shape);
    api.ImgApply(props);
  };

  var lastFacts = '';
  var factsPending = false;

  function ask(method, argument) {
    try {
      return typeof api[method] === 'function' ? !!api[method](argument) : false;
    } catch (e) {
      return false;
    }
  }

  function publishFacts() {
    factsPending = false;
    var facts = {
      canGroup: ask('CanGroup'),
      canUngroup: ask('CanUnGroup'),
      canCrop: ask('asc_canEditCrop'),
      canConvert: ask('asc_canConvertImageToShapes'),
      canEditOle: ask('asc_canEditTableOleObject'),
      canEditPoints: ask('asc_canEditGeometry'),
      canMerge: ask('asc_canMergeSelectedShapes'),
      count: api.asc_getSelectedDrawingObjectsCount ? api.asc_getSelectedDrawingObjectsCount() : 0,
    };
    var json = JSON.stringify(facts);
    if (json !== lastFacts) {
      lastFacts = json;
      emit('docs:media:selection', facts);
    }
  }

  api.asc_registerCallback('asc_onFocusObject', function () {
    if (!factsPending) {
      factsPending = true;
      requestAnimationFrame(publishFacts);
    }
  });

  var frameState = null;

  var FRAME_CSS =
    '#docs-sheet-frame{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);width:min(760px,calc(100vw - 32px));height:352px;' +
    'display:flex;flex-direction:column;background:#fff;border-radius:16px;box-shadow:0 12px 40px -12px rgba(0,0,0,.35);z-index:1000;overflow:hidden;font:13px system-ui,sans-serif;color:#1a1a1a}' +
    '#docs-sheet-frame header{flex:none;height:44px;display:flex;align-items:center;justify-content:space-between;padding:0 8px 0 16px;font-weight:600}' +
    '#docs-sheet-frame button{all:unset;width:30px;height:30px;display:flex;align-items:center;justify-content:center;border-radius:8px;cursor:pointer}' +
    '#docs-sheet-frame button:hover{background:rgba(0,0,0,.06)}' +
    '#docs-sheet-frame iframe{flex:auto;border:0;width:100%}';

  function frameDocument(kind) {
    var url = kind === 'ole' ? '_ole_' : '_chart_';
    return (
      '<!doctype html><html><head><meta charset="utf-8">' +
      '<base href="' + new URL('.', location.href).href + '">' +
      '<link rel="stylesheet" href="/sdkjs/cell/css/main.css">' +
      '<style>html,body{margin:0;height:100%;overflow:hidden}#editor_sdk{position:absolute;inset:0}#ce-cell-content{position:absolute;left:-9999px;top:-9999px}</style>' +
      '</head><body><div id="editor_sdk"></div><textarea id="ce-cell-content"></textarea>' +
      '<script src="/web-apps/vendor/jquery/jquery.min.js"><\/script>' +
      '<script src="/web-apps/vendor/xregexp/xregexp-all-min.js"><\/script>' +
      '<script src="/web-apps/vendor/socketio/socket.io.min.js"><\/script>' +
      '<script src="/sdkjs/common/AllFonts.js"><\/script>' +
      '<script src="/sdkjs/cell/sdk-all-min.js"><\/script>' +
      '<script>(' + bootFrame.toString() + ')(' + JSON.stringify(url) + ');<\/script>' +
      '</body></html>'
    );
  }

  function bootFrame(url) {
    window.flat_desine = true;
    var api = new Asc.spreadsheet_api({'id-view': 'editor_sdk', 'id-input': 'ce-cell-content', translate: {}, isRtlInterface: false});
    window.__frameApi = api;
    var user = new Asc.asc_CUserInfo();
    user.put_Id('uid-' + Date.now());
    user.put_FullName('');
    var info = new Asc.asc_CDocInfo();
    info.put_Id(String(Math.random()).slice(2));
    info.put_Url(url);
    info.put_DirectUrl('');
    info.put_Title('Data');
    info.put_Format('xlsx');
    info.put_VKey('');
    info.put_Options({});
    info.put_UserInfo(user);
    info.put_CallbackUrl('');
    info.put_Permissions({edit: true, download: false});
    info.put_Lang('en');
    info.put_Mode(url === '_ole_' ? 'editole' : 'editdiagram');
    api.asc_registerCallback('asc_onGetEditorPermissions', function () {
      api.asc_setViewMode(false);
      api.asc_LoadDocument();
    });
    api.asc_registerCallback('asc_onDocumentContentReady', function () {
      window.__frameReady = true;
      window.parent.postMessage({frameEditor: 'ready'}, '*');
    });
    api.asc_registerCallback('asc_sendFromFrameToGeneralEditor', function (data) {
      window.parent.__docsFrameMessage && window.parent.__docsFrameMessage(data);
    });
    api.asc_setDocInfo(info);
    api.asc_getEditorPermissions();
  }

  function frameApi() {
    return frameState && frameState.iframe.contentWindow && frameState.iframe.contentWindow.__frameApi;
  }

  window.__docsFrameMessage = function (data) {
    api.asc_getInformationBetweenFrameAndGeneralEditor(data);
  };

  function closeFrame() {
    if (!frameState) return;
    frameState.root.remove();
    frameState = null;
    api.asc_onCloseFrameEditor();
    api.asc_enableKeyEvents(true);
    emit('docs:media:frame-editor', null);
  }

  function saveFrame() {
    var state = frameState;
    var frame = frameApi();
    if (!state || !frame) {
      closeFrame();
      return;
    }
    try {
      frame.asc_closeCellEditor();
    } catch (e) {
    }
    var finish = function (data) {
      if (data && typeof data === 'object') {
        var plain = JSON.parse(JSON.stringify(data));
        if (state.kind === 'chart') api.asc_editChartDrawingObject(plain);
        else if (state.isEdit) api.asc_editTableOleObject(plain);
        else api.asc_addTableOleObject(plain);
      }
      closeFrame();
    };
    (state.kind === 'chart' ? frame.asc_getBinaryFromDiagramFrame() : frame.asc_getBinaryInfoOleObject()).then(finish, function () {
      closeFrame();
    });
  }

  function openFrame(kind, payload, isEdit) {
    if (frameState) closeFrame();
    if (!document.getElementById('docs-sheet-css')) {
      var style = document.createElement('style');
      style.id = 'docs-sheet-css';
      style.textContent = FRAME_CSS;
      document.head.appendChild(style);
    }
    var root = document.createElement('div');
    root.id = 'docs-sheet-frame';
    var header = document.createElement('header');
    var title = document.createElement('span');
    title.textContent = kind === 'chart' ? 'Chart data' : 'Spreadsheet';
    var close = document.createElement('button');
    close.type = 'button';
    close.setAttribute('aria-label', 'Close');
    var cross = window.DocsGlyphs && window.DocsGlyphs.element('close', 20);
    if (cross) close.appendChild(cross);
    else close.textContent = '×';
    close.addEventListener('click', saveFrame);
    header.appendChild(title);
    header.appendChild(close);
    var iframe = document.createElement('iframe');
    iframe.setAttribute('aria-label', 'Spreadsheet');
    root.appendChild(header);
    root.appendChild(iframe);
    document.body.appendChild(root);
    frameState = {kind: kind, isEdit: !!isEdit, iframe: iframe, root: root, payload: payload, ready: false};
    iframe.srcdoc = frameDocument(kind);
    api.asc_enableKeyEvents(false);
    emit('docs:media:frame-editor', kind);
  }

  window.addEventListener('message', function (event) {
    if (!frameState || event.source !== frameState.iframe.contentWindow || !event.data || event.data.frameEditor !== 'ready') return;
    var frame = frameApi();
    if (!frame || frameState.ready) return;
    frameState.ready = true;
    frame.asc_enableKeyEvents(true);
    if (frameState.kind === 'chart') frame.asc_addChartDrawingObject(JSON.parse(JSON.stringify(frameState.payload)));
    else frame.asc_addTableOleObjectInOleEditor(frameState.payload ? JSON.parse(JSON.stringify(frameState.payload)) : undefined);
  });

  api.asc_registerCallback('asc_doubleClickOnChart', function (chart) {
    openFrame('chart', chart, true);
  });

  api.asc_registerCallback('asc_doubleClickOnTableOleObject', function (binary) {
    openFrame('ole', binary, true);
  });

  api.asc_registerCallback('asc_sendFromGeneralToChartEditor', function (data) {
    var frame = frameApi();
    if (frame) frame.asc_getInformationBetweenFrameAndGeneralEditor(data);
  });

  api.asc_registerCallback('asc_sendFromGeneralToOleEditor', function (data) {
    var frame = frameApi();
    if (frame) frame.asc_getInformationBetweenFrameAndGeneralEditor(data);
  });

  commands.mediaOpenFrameEditor = function (kind) {
    openFrame(kind, null, false);
  };

  commands.mediaCloseFrameEditor = function (save) {
    if (save) saveFrame();
    else closeFrame();
  };
})();
