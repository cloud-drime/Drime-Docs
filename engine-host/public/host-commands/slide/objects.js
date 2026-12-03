/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: shapes, lines,
 * pictures and other objects on a slide.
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
  var EMU_PER_MM = 36000;
  var V_ALIGN_CENTER = 1;
  var ALIGN_CENTER = 2;

  function ask(method, arg) {
    try {
      return !!(api[method] && api[method](arg));
    } catch (e) {
      return false;
    }
  }

  function selectedValues(type) {
    return (api.getSelectedElements() || [])
      .filter(function (element) {
        return element.get_ObjectType() === type;
      })
      .map(function (element) {
        return element.get_ObjectValue();
      });
  }

  function selectedShape() {
    return selectedValues(Asc.c_oAscTypeSelectElement.Shape).pop() || null;
  }

  function selectedImage() {
    return selectedValues(Asc.c_oAscTypeSelectElement.Image).pop() || null;
  }

  var cropping = false;
  var ready = false;
  var pending = false;
  var lastFacts = '';

  function facts() {
    var count = api.asc_getSelectedDrawingObjectsCount ? api.asc_getSelectedDrawingObjectsCount() : 0;
    return {
      canGroup: ask('canGroup'),
      canUngroup: ask('canUnGroup'),
      canCrop: ask('asc_canEditCrop'),
      canConvert: ask('asc_canConvertImageToShapes'),
      canEditOle: ask('asc_canEditTableOleObject'),
      canEditPoints: ask('asc_canEditGeometry'),
      canMerge: ask('asc_canMergeSelectedShapes'),
      cropping: cropping,
      count: count,
    };
  }

  function publish() {
    pending = false;
    if (!ready) return;
    var next = facts();
    var json = JSON.stringify(next);
    if (json === lastFacts) return;
    lastFacts = json;
    emit('docs:media:selection', next);
  }

  function schedule() {
    if (pending) return;
    pending = true;
    setTimeout(publish, 0);
  }

  api.asc_registerCallback('asc_onDocumentContentReady', function () {
    ready = true;
    schedule();
  });
  ['asc_onFocusObject', 'asc_onEndAddShape', 'asc_onCanUndo', 'asc_onCanRedo'].forEach(function (name) {
    api.asc_registerCallback(name, schedule);
  });
  api.asc_registerCallback('asc_ChangeCropState', function (state) {
    cropping = !!state;
    schedule();
  });

  commands.objectFacts = facts;

  function slideSize() {
    return {width: api.get_PresentationWidth() / EMU_PER_MM, height: api.get_PresentationHeight() / EMU_PER_MM};
  }

  var WIDE = /^(rightArrow|leftArrow|leftRightArrow|stripedRightArrow|notchedRightArrow|homePlate|chevron|ribbon2?|ellipseRibbon2?|wave|doubleWave|horizontalScroll|wedgeRectCallout|wedgeRoundRectCallout|wedgeEllipseCallout|cloudCallout|.*Callout\d|rightArrowCallout|leftArrowCallout|leftRightArrowCallout|flowChartTerminator|flowChartProcess|flowChartAlternateProcess|flowChartInputOutput|flowChartPredefinedProcess|flowChartDocument|flowChartMultidocument|flowChartPunchedTape|flowChartPreparation|flowChartManualInput|flowChartManualOperation|flowChartDisplay|parallelogram|trapezoid|roundRect|snip.*Rect|round.*Rect|plaque|bracketPair|bracePair|mathMinus|mathEqual|mathNotEqual)$/;
  var TALL = /^(upArrow|downArrow|upDownArrow|verticalScroll|upArrowCallout|downArrowCallout|can|flowChartMagneticDisk)$/;
  var NARROW = /^(leftBracket|rightBracket|leftBrace|rightBrace)$/;
  var LINES = /^(line|lineWithArrow|lineWithTwoArrows|straightConnector1|bentConnector[2-5].*|curvedConnector[2-5].*)$/;

  function niceSize(preset) {
    var slide = slideSize();
    var base = Math.round(slide.height * 0.3);
    if (LINES.test(preset)) return {width: Math.round(slide.width * 0.25), height: Math.round(slide.height * 0.15)};
    if (preset === 'textRect') return {width: Math.round(slide.width * 0.4), height: Math.round(base * 0.4)};
    if (NARROW.test(preset)) return {width: Math.round(base * 0.3), height: Math.round(base * 1.2)};
    if (TALL.test(preset)) return {width: Math.round(base * 0.75), height: Math.round(base * 1.3)};
    if (WIDE.test(preset)) return {width: Math.round(base * 1.6), height: base};
    return {width: base, height: base};
  }

  function place(center, size, preset) {
    var props = new Asc.asc_CShapeProperty();
    props.asc_putWidth(size.width);
    props.asc_putHeight(size.height);
    var position = new Asc.CPosition();
    position.put_X(center.x - size.width / 2);
    position.put_Y(center.y - size.height / 2);
    props.asc_putPosition(position);
    var text = preset !== 'textRect' && !LINES.test(preset);
    if (text) props.asc_putVerticalTextAlign(V_ALIGN_CENTER);
    api.ShapeApply(props);
    if (text) api.put_PrAlign(ALIGN_CENTER);
  }

  var cascade = {count: 0, at: 0};

  function centerSpot(size) {
    var slide = slideSize();
    var now = Date.now();
    cascade.count = now - cascade.at < 15000 ? (cascade.count + 1) % 6 : 0;
    cascade.at = now;
    var step = Math.round(slide.height * 0.04) * cascade.count;
    return {x: Math.min(slide.width - size.width / 2, slide.width / 2 + step), y: Math.min(slide.height - size.height / 2, slide.height / 2 + step)};
  }

  function dispatchClick(x, y) {
    var target = document.elementFromPoint(x, y);
    if (!target) return false;
    var base = {bubbles: true, cancelable: true, clientX: x, clientY: y, screenX: x, screenY: y, button: 0, view: window};
    var pointer = {pointerId: 1, pointerType: 'mouse', isPrimary: true};
    target.dispatchEvent(new PointerEvent('pointerdown', Object.assign({}, base, pointer, {buttons: 1})));
    target.dispatchEvent(new MouseEvent('mousedown', Object.assign({}, base, {buttons: 1})));
    target.dispatchEvent(new PointerEvent('pointerup', Object.assign({}, base, pointer, {buttons: 0})));
    target.dispatchEvent(new MouseEvent('mouseup', Object.assign({}, base, {buttons: 0})));
    return true;
  }

  commands.objectInsertShape = function (preset, at) {
    var size = niceSize(String(preset));
    if (at && typeof at.x === 'number') {
      api.StartAddShape(String(preset), true);
      if (!dispatchClick(at.x, at.y)) {
        api.StartAddShape('', false);
        return false;
      }
      var dropped = selectedShape();
      if (!dropped) return false;
      var corner = dropped.asc_getPosition();
      place({x: corner.get_X(), y: corner.get_Y()}, size, String(preset));
    } else {
      api.AddShapeOnCurrentPage(String(preset));
      if (!selectedShape()) return false;
      place(centerSpot(size), size, String(preset));
    }
    schedule();
    return true;
  };

  commands.objectAlign = function (type) {
    var count = api.asc_getSelectedDrawingObjectsCount();
    var to = count > 1 ? Asc.c_oAscObjectsAlignType.Selected : Asc.c_oAscObjectsAlignType.Slide;
    api.put_ShapesAlign(Number(type), to);
    return true;
  };

  commands.objectDistribute = function (axis) {
    var count = api.asc_getSelectedDrawingObjectsCount();
    var to = count > 2 ? Asc.c_oAscObjectsAlignType.Selected : Asc.c_oAscObjectsAlignType.Slide;
    if (axis === 'vertical') api.DistributeVertically(to);
    else api.DistributeHorizontally(to);
    return true;
  };

  commands.objectCenter = function (axis) {
    var align = Asc.c_oAscAlignShapeType;
    var to = Asc.c_oAscObjectsAlignType.Slide;
    if (axis !== 'vertical') api.put_ShapesAlign(align.ALIGN_CENTER, to);
    if (axis !== 'horizontal') api.put_ShapesAlign(align.ALIGN_MIDDLE, to);
    return true;
  };

  commands.objectArrange = function (level) {
    var methods = ['shapes_bringToFront', 'shapes_bringForward', 'shapes_bringToBack', 'shapes_bringBackward'];
    var method = methods[Number(level)];
    if (!method) return false;
    api[method]();
    return true;
  };

  commands.objectGroup = function (grouped) {
    if (grouped) api.groupShapes();
    else api.unGroupShapes();
    schedule();
    return true;
  };

  commands.objectTextArt = function (style) {
    api.AddTextArt(Number(style) || 0);
    return true;
  };

  commands.objectTable = function (columns, rows) {
    api.put_Table(Math.max(1, Number(columns) || 1), Math.max(1, Number(rows) || 1));
    return true;
  };

  commands.objectInText = function () {
    return (api.getSelectedElements() || []).some(function (element) {
      return element.get_ObjectType() === Asc.c_oAscTypeSelectElement.Paragraph;
    });
  };

  commands.objectSlideNumber = function () {
    api.asc_addSlideNumber();
    return true;
  };

  function hfProps() {
    var props = api.asc_getHeaderFooterProperties();
    var slide = props && props.get_Slide();
    return {props: props, slide: slide || new AscCommonSlide.CAscHFProps()};
  }

  commands.objectHeaderFooter = function () {
    var found = hfProps();
    var slide = found.slide;
    var date = slide.get_DateTime && slide.get_DateTime();
    return {
      slideNumber: !!slide.get_ShowSlideNum(),
      footer: !!slide.get_ShowFooter(),
      footerText: String(slide.get_Footer() || '').replace(/\s+$/, ''),
      date: !!slide.get_ShowDateTime(),
      fixedDate: date ? date.get_CustomDateTime() || '' : '',
      onTitle: slide.get_ShowOnTitleSlide() !== false,
    };
  };

  commands.objectHeaderFooterApply = function (values, all) {
    var found = hfProps();
    var props = found.props || new AscCommonSlide.CAscHeaderFooterSettings();
    var slide = found.slide;
    slide.put_ShowSlideNum(!!values.slideNumber);
    slide.put_ShowFooter(!!values.footer);
    slide.put_Footer(values.footerText || '');
    slide.put_ShowDateTime(!!values.date);
    if (values.date) {
      if (!slide.get_DateTime()) slide.put_DateTime(new AscCommonSlide.CAscDateTime());
      var date = slide.get_DateTime();
      date.put_Lang(api.asc_getDefaultLanguage ? api.asc_getDefaultLanguage() : 1033);
      if (values.fixedDate) {
        date.put_DateTime(null);
        date.put_CustomDateTime(values.fixedDate);
      } else {
        var examples = slide.get_DateTimeExamples ? slide.get_DateTimeExamples() : null;
        var formats = examples ? Object.keys(examples) : [];
        date.put_DateTime(formats[0] || 'MM/dd/yyyy');
      }
    }
    slide.put_ShowOnTitleSlide(values.onTitle !== false);
    props.put_Slide(slide);
    api.asc_setHeaderFooterProperties(props, !!all);
    return true;
  };

  commands.mediaOriginalSize = function () {
    var size = api.asc_getCropOriginalImageSize();
    if (!size) return null;
    var props = new Asc.asc_CImgProperty();
    props.asc_putWidth(size.asc_getImageWidth());
    props.asc_putHeight(size.asc_getImageHeight());
    props.asc_putRot(0);
    api.ImgApply(props);
    return {width: size.asc_getImageWidth(), height: size.asc_getImageHeight()};
  };

  commands.mediaReplaceImageUrl = function (url, token) {
    var props = new Asc.asc_CImgProperty();
    props.asc_putImageUrl(url, token);
    api.ImgApply(props);
    return true;
  };

  commands.mediaFillImageUrl = function (url, token, blipType) {
    var blip = new Asc.asc_CFillBlip();
    blip.asc_putType(blipType);
    blip.asc_putUrl(url, token);
    var fill = new Asc.asc_CShapeFill();
    fill.asc_putType(Asc.c_oAscFill.FILL_TYPE_BLIP);
    fill.asc_putFill(blip);
    var props = new Asc.asc_CShapeProperty();
    props.asc_putFill(fill);
    api.ShapeApply(props);
    return true;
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
    var paragraph = selectedValues(Asc.c_oAscTypeSelectElement.Paragraph).pop();
    try {
      var name = paragraph && paragraph.get_TextPr && paragraph.get_TextPr().get_FontFamily().get_Name();
      return name || null;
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
    var value = parseInt(String(hex).replace('#', ''), 16);
    var color = new Asc.asc_CColor();
    color.asc_putType(Asc.c_oAscColor.COLOR_TYPE_SRGB);
    color.asc_putR(value >> 16);
    color.asc_putG((value >> 8) & 0xff);
    color.asc_putB(value & 0xff);
    color.asc_putA(0xff);
    return color;
  }

  function currentShadow() {
    var shape = selectedShape();
    if (shape) return shape.asc_getShadow();
    var image = selectedImage();
    var inner = image && image.asc_getShapeProperties && image.asc_getShapeProperties();
    return inner ? inner.asc_getShadow() : null;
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
    var props = new Asc.asc_CShapeProperty();
    if (spec === null) {
      props.asc_putShadow(null);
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
      props.asc_putShadow(shadow);
    }
    api.ShapeApply(props);
    return true;
  };

  function currentLink() {
    return selectedValues(Asc.c_oAscTypeSelectElement.Hyperlink).pop() || null;
  }

  commands.objectLinkRead = function () {
    var text = api.can_AddHyperlink();
    var link = currentLink();
    return {
      adding: text !== false,
      text: typeof text === 'string' ? text : link && link.get_Text ? link.get_Text() || '' : '',
      value: link ? link.get_Value() || '' : '',
      tooltip: link ? link.get_ToolTip() || '' : '',
      count: api.getCountPages(),
    };
  };

  commands.objectLinkApply = function (spec) {
    var props = new Asc.CHyperlinkProperty();
    props.put_Value(String(spec.value));
    props.put_ToolTip(spec.tooltip || '');
    props.put_Text(spec.text === null || spec.text === undefined ? null : String(spec.text));
    if (api.can_AddHyperlink() !== false) api.add_Hyperlink(props);
    else api.change_Hyperlink(props);
    return true;
  };

  commands.objectLinkRemove = function () {
    api.remove_Hyperlink();
    return true;
  };
})();
