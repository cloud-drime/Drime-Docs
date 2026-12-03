/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: layout area commands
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

  var selection = [];
  var docPropsLocked = false;
  var headerFooterLocked = false;
  var scheduled = false;

  function readHeader(props) {
    return {
      type: props.get_Type(),
      position: props.get_Position(),
      differentFirst: props.get_DifferentFirst(),
      differentEvenOdd: props.get_DifferentEvenOdd(),
      linkToPrevious: props.get_LinkToPrevious(),
      locked: props.get_Locked(),
      startPageNumber: props.get_StartPageNumber(),
      numFormat: props.get_NumFormat(),
      headerMargin: props.get_HeaderMargin(),
      footerMargin: props.get_FooterMargin(),
    };
  }

  function readState() {
    var Type = Asc.c_oAscTypeSelectElement;
    var state = {
      inHeader: false,
      header: null,
      inPara: false,
      inImage: false,
      inEquation: false,
      inFootnote: false,
      inControl: false,
      paragraphLocked: false,
      headerLocked: false,
      richEditLock: false,
      plainEditLock: false,
      richDelLock: false,
      plainDelLock: false,
      controlPlain: false,
      cantPageBreak: false,
      suppressLineNumbers: false,
      docPropsLocked: docPropsLocked,
      headerFooterLocked: headerFooterLocked,
      autoHyphenation: api.asc_isAutoHyphenation(),
    };
    var paragraph = null;
    var equationCommon = false;

    selection.forEach(function (item) {
      var type = item.get_ObjectType();
      var value = item.get_ObjectValue();
      if (type === Type.Paragraph) {
        paragraph = value;
        state.inPara = true;
        state.paragraphLocked = !!value.get_Locked();
        state.suppressLineNumbers = !!value.get_SuppressLineNumbers();
      } else if (type === Type.Header) {
        state.inHeader = true;
        state.headerLocked = !!value.get_Locked();
        state.header = readHeader(value);
      } else if (type === Type.Image) {
        state.inImage = true;
      } else if (type === Type.Math) {
        state.inEquation = true;
        if (Asc.c_oAscMathInterfaceType.Common === value.get_Type()) equationCommon = true;
      }
    });

    if (paragraph) {
      state.richEditLock = !paragraph.can_EditBlockContentControl();
      state.plainEditLock = !paragraph.can_EditInlineContentControl();
      state.richDelLock = !paragraph.can_DeleteBlockContentControl();
      state.plainDelLock = !paragraph.can_DeleteInlineContentControl();
    }
    state.inFootnote = !!(api.asc_IsCursorInFootnote() || api.asc_IsCursorInEndnote());
    state.inControl = !!api.asc_IsContentControl();
    if (state.inControl) {
      var control = api.asc_GetContentControlProperties();
      state.controlPlain = !!control && control.get_ContentControlType() === Asc.c_oAscSdtLevelType.Inline;
    }
    state.cantPageBreak = state.inImage && !equationCommon;
    return state;
  }

  function publish() {
    scheduled = false;
    emit('docs:layout', readState());
  }

  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(publish);
  }

  function readColumns(props) {
    var cols = [];
    for (var i = 0, n = props.get_ColsCount(); i < n; i++) {
      var col = props.get_Col(i);
      cols.push({w: col.get_W(), space: col.get_Space()});
    }
    return {
      equal: props.get_EqualWidth(),
      num: props.get_Num(),
      total: props.get_TotalWidth(),
      space: props.get_Space(),
      sep: props.get_Sep(),
      cols: cols,
    };
  }

  api.asc_registerCallback('asc_onFocusObject', function (selected) {
    selection = selected || [];
    schedule();
  });
  api.asc_registerCallback('asc_onLockDocumentProps', function () {
    docPropsLocked = true;
    schedule();
  });
  api.asc_registerCallback('asc_onUnLockDocumentProps', function () {
    docPropsLocked = false;
    schedule();
  });
  api.asc_registerCallback('asc_onLockHeaderFooters', function () {
    headerFooterLocked = true;
    schedule();
  });
  api.asc_registerCallback('asc_onUnLockHeaderFooters', function () {
    headerFooterLocked = false;
    schedule();
  });
  api.asc_registerCallback('asc_onColumnsProps', function (props) {
    if (props) emit('docs:columns', readColumns(props));
  });

  function readSection(props) {
    return {
      W: props.get_W(),
      H: props.get_H(),
      Orientation: props.get_Orientation(),
      LeftMargin: props.get_LeftMargin(),
      TopMargin: props.get_TopMargin(),
      RightMargin: props.get_RightMargin(),
      BottomMargin: props.get_BottomMargin(),
      Gutter: props.get_Gutter(),
      GutterAtTop: props.get_GutterAtTop(),
      GutterRTL: props.get_GutterRTL(),
      MirrorMargins: props.get_MirrorMargins(),
    };
  }

  function readLineNumbers(props) {
    if (!props) return null;
    return {
      Restart: props.get_Restart(),
      Start: props.get_Start(),
      Distance: props.get_Distance(),
      CountBy: props.get_CountBy(),
    };
  }

  api.asc_registerCallback('asc_onSectionProps', function (props) {
    if (props) emit('docs:section', readSection(props));
  });
  api.asc_registerCallback('asc_onLineNumbersProps', function (props) {
    emit('docs:lineNumbers', readLineNumbers(props));
  });

  commands.layoutGetSection = function () {
    return readSection(api.asc_GetSectionProps());
  };

  commands.layoutGetLineNumbers = function () {
    return readLineNumbers(api.asc_GetLineNumbersProps());
  };

  commands.layoutReadState = readState;

  function chipPage(footer) {
    var shown = chip.sent;
    return shown && shown.kind === (footer ? 'footer' : 'header') ? shown.page : api.getCurrentPage();
  }

  commands.layoutEditHeaderFooter = function (footer) {
    var page = chipPage(footer);
    return footer ? api.GoToFooter(page) : api.GoToHeader(page);
  };

  commands.layoutRemoveHeaderFooter = function (footer) {
    var page = chipPage(footer);
    if (footer) api.asc_RemoveFooter(page);
    else api.asc_RemoveHeader(page);
    schedule();
  };

  commands.layoutGetColumns = function () {
    return readColumns(api.asc_GetColumnsProps());
  };

  commands.layoutSetColumnsPreset = function (preset) {
    var props = new Asc.CDocumentColumnsProps();
    var space = 12.5;
    props.put_EqualWidth(preset < 3);
    if (preset < 3) {
      props.put_Num(preset + 1);
      props.put_Space(space);
    } else {
      var total = api.asc_GetColumnsProps().get_TotalWidth();
      var left = (total - space * 2) / 3;
      var right = total - space - left;
      props.put_ColByValue(0, preset === 3 ? left : right, space);
      props.put_ColByValue(1, preset === 3 ? right : left, 0);
    }
    api.asc_SetColumnsProps(props);
  };

  commands.layoutSetColumns = function (settings) {
    var props = new Asc.CDocumentColumnsProps();
    props.put_Num(settings.num);
    props.put_Space(settings.cols[0].space);
    props.put_EqualWidth(settings.equal);
    props.put_Sep(settings.sep);
    if (!settings.equal) {
      settings.cols.forEach(function (col, index) {
        props.put_ColByValue(index, col.w, col.space);
      });
    }
    api.asc_SetColumnsProps(props);
  };

  commands.layoutSetLineNumberRestart = function (restart) {
    var props = new Asc.CSectionLnNumType();
    props.put_Restart(restart);
    if (api.asc_GetLineNumbersProps()) props.put_CountBy(undefined);
    api.asc_SetLineNumbersProps(Asc.c_oAscSectionApplyType.Current, props);
  };

  commands.layoutGetHyphenation = function () {
    var settings = api.asc_getAutoHyphenationSettings();
    return {
      auto: !!settings.isAutoHyphenation(),
      caps: !!settings.isHyphenateCaps(),
      zone: settings.getHyphenationZone(),
      limit: settings.getHyphenationLimit() || 0,
    };
  };

  commands.layoutSetAutoHyphenation = function (auto) {
    api.asc_setAutoHyphenation(auto);
    schedule();
  };

  commands.layoutSetHyphenation = function (values) {
    var settings = api.asc_getAutoHyphenationSettings();
    settings.setAutoHyphenation(values.auto);
    settings.setHyphenateCaps(values.caps);
    settings.setHyphenationZone(values.zone);
    settings.setHyphenationLimit(values.limit);
    api.asc_setAutoHyphenationSettings(settings);
    schedule();
  };

  commands.layoutSectionStartPage = function () {
    try {
      var paragraph = api.getJsApi().GetDocument().GetCurrentParagraph();
      var section = paragraph && paragraph.GetSection();
      return section ? section.GetStartPageNumber() : -1;
    } catch (e) {
      return -1;
    }
  };

  commands.layoutNumberFormats = function (lang) {
    return Asc.c_oAscAllNumberingTypes.map(function (format) {
      return {value: format, label: numberFormatLabel(format, lang)};
    });
  };

  commands.layoutNumberFormatLabel = function (format, lang) {
    return numberFormatLabel(format, lang);
  };

  function numberFormatLabel(format, lang) {
    return [1, 2, 3]
      .map(function (n) {
        return AscCommon.IntToNumberFormat(n, format, lang);
      })
      .join(', ') + ',...';
  }

  var watermark = null;
  var preview = null;

  function previewDiv() {
    if (!preview) {
      preview = document.createElement('div');
      preview.id = 'docs-watermark-preview';
      preview.style.cssText = 'position:fixed;left:-10000px;top:0;width:280px;height:280px;';
      document.body.appendChild(preview);
    }
    return preview;
  }

  function watermarkPreview() {
    if (!watermark || !watermark.get_ImageUrl()) return null;
    var div = previewDiv();
    watermark.put_DivId(div.id);
    var canvas = div.querySelector('canvas');
    try {
      return canvas ? canvas.toDataURL('image/png') : null;
    } catch (e) {
      return null;
    }
  }

  function readTextProps(textPr) {
    if (!textPr) return null;
    var color = textPr.get_Color();
    var family = textPr.get_FontFamily();
    return {
      lang: textPr.get_Lang(),
      fontName: family ? family.get_Name() : null,
      fontSize: textPr.get_FontSize(),
      bold: !!textPr.get_Bold(),
      italic: !!textPr.get_Italic(),
      underline: !!textPr.get_Underline(),
      strikeout: !!textPr.get_Strikeout(),
      color: color ? {auto: !!color.get_auto(), r: color.get_r(), g: color.get_g(), b: color.get_b()} : null,
    };
  }

  commands.layoutWatermarkOpen = function () {
    watermark = api.asc_GetWatermarkProps();
    watermark.put_Api(api);
    return {
      type: watermark.get_Type(),
      text: watermark.get_Text(),
      opacity: watermark.get_Opacity(),
      isDiagonal: watermark.get_IsDiagonal(),
      scale: watermark.get_Scale(),
      hasImage: !!watermark.get_ImageUrl(),
      preview: watermarkPreview(),
      textPr: readTextProps(watermark.get_TextPr()),
    };
  };

  commands.layoutWatermarkImage = function (url) {
    if (watermark) watermark.put_ImageUrl(url);
  };

  api.asc_registerCallback('asc_onWatermarkImageLoaded', function () {
    emit('docs:watermarkImage', {preview: watermarkPreview()});
  });

  commands.layoutWatermarkCancel = function () {
    watermark = null;
  };

  commands.layoutWatermarkApply = function (settings) {
    if (!watermark) return false;
    var props = watermark;
    watermark = null;
    props.put_Type(settings.type);
    if (settings.type === Asc.c_oAscWatermarkType.Image) {
      props.put_Scale(settings.scale < 0 ? settings.scale : settings.scale / 100);
    } else if (settings.type === Asc.c_oAscWatermarkType.Text) {
      props.put_Text(settings.text);
      props.put_IsDiagonal(settings.diagonal);
      props.put_Opacity(settings.transparent ? 128 : 255);

      var textPr = props.get_TextPr() || new Asc.CTextProp();
      textPr.put_FontSize(Math.min(settings.fontSize, 1638));
      var font = new AscCommon.asc_CTextFontFamily();
      font.put_Name(settings.fontName);
      font.put_Index(-1);
      textPr.put_FontFamily(font);
      textPr.put_Bold(settings.bold);
      textPr.put_Italic(settings.italic);
      textPr.put_Underline(settings.underline);
      textPr.put_Strikeout(settings.strikeout);
      textPr.put_Lang(settings.lang);

      var color = new Asc.asc_CColor();
      if (settings.color) {
        color.put_r(settings.color.r);
        color.put_g(settings.color.g);
        color.put_b(settings.color.b);
      } else {
        color.put_auto(true);
      }
      textPr.put_Color(color);
      props.put_TextPr(textPr);
    }
    api.asc_SetWatermarkProps(props);
    return true;
  };

  commands.layoutGetPageColor = function () {
    var color = api.asc_getPageColor();
    if (!color) return null;
    return [color.asc_getR(), color.asc_getG(), color.asc_getB()];
  };

  commands.layoutSetPageColor = function (rgb) {
    if (!rgb) {
      api.asc_putPageColor(null);
      return;
    }
    var color = new Asc.asc_CColor();
    color.asc_putType(Asc.c_oAscColor.COLOR_TYPE_SRGB);
    color.asc_putR(rgb[0]);
    color.asc_putG(rgb[1]);
    color.asc_putB(rgb[2]);
    api.asc_putPageColor(color);
  };

  var HDR_FTR_FOOTER = 2;
  var CHIP_SLACK = 1.5;
  var chip = {frame: 0, sent: null};
  var pageConverter;

  function converter() {
    if (pageConverter === undefined) {
      var source = String(api.asc_GetContentControlBoundingRect);
      var logic = /var [\w$]+=this\.([\w$]+)\(\)/.exec(source);
      var match = /([\w$]+)\.([\w$]+)\(\)\.([\w$]+)\([\w$]+\+[\w$]+,[\w$]+\+[\w$]+,[\w$]+\.[\w$]+\);return\[[\w$]+\.([\w$]+),[\w$]+\.([\w$]+)/.exec(source);
      pageConverter = logic && match ? {logic: logic[1], drawing: match[2], convert: match[3], x: match[4], y: match[5]} : null;
    }
    return pageConverter;
  }

  function editedKind() {
    var kind = null;
    selection.forEach(function (item) {
      if (item.get_ObjectType() === Asc.c_oAscTypeSelectElement.Header) kind = item.get_ObjectValue().get_Type() === HDR_FTR_FOOTER ? 'footer' : 'header';
    });
    return kind;
  }

  function scrollNow() {
    var engine = window.DocsLook && window.DocsLook.scrollEngine();
    return engine && engine.vertical ? engine.vertical[engine.current] : null;
  }

  function caretY() {
    var caret = document.getElementById('id_target_cursor');
    var parent = caret && caret.parentElement;
    if (!parent) return null;
    var top = parseFloat(caret.style.top);
    if (isNaN(top)) return null;
    return parent.getBoundingClientRect().top + top + (parseFloat(caret.style.height) || 0) / 2;
  }

  function lineOf(page, kind) {
    return window.DocsLook && window.DocsLook.editLine ? window.DocsLook.editLine(page, kind) : null;
  }

  function editedPage(kind, drawing, conv, editorTop, height) {
    var current = api.getCurrentPage();
    var y = caretY();
    if (y === null) return current;
    var found = [current, current - 1, current + 1, current - 2, current + 2].filter(function (page) {
      var line = page >= 0 ? lineOf(page, kind) : null;
      if (!line) return false;
      var edge = drawing[conv.convert](0, line.mm, page)[conv.y] + editorTop;
      var top = drawing[conv.convert](0, 0, page)[conv.y] + editorTop;
      var bottom = drawing[conv.convert](0, height, page)[conv.y] + editorTop;
      return kind === 'header' ? y >= top && y <= edge : y >= edge && y <= bottom;
    })[0];
    return found === undefined ? current : found;
  }

  function measureChip(kind, time) {
    var conv = converter();
    if (!conv) return null;
    var drawing = api[conv.logic]()[conv.drawing]();
    var editor = document.getElementById('editor_sdk').getBoundingClientRect();
    var section = api.asc_GetSectionProps();
    var page = editedPage(kind, drawing, conv, editor.top, section.get_H());
    var line = lineOf(page, kind);
    if (!line) return null;
    var view = (document.getElementById('id_main_view') || document.getElementById('editor_sdk')).getBoundingClientRect();
    var start = drawing[conv.convert](0, line.mm, page);
    var end = drawing[conv.convert](section.get_W(), line.mm, page);
    return {
      kind: kind,
      page: page,
      left: start[conv.x] + editor.left,
      right: end[conv.x] + editor.left,
      y: start[conv.y] + editor.top,
      view: {left: view.left, top: view.top, right: view.right, bottom: view.bottom},
      time: performance.timeOrigin + time,
      scroll: scrollNow(),
      first: line.first,
      even: line.even,
      section: line.section,
      repeated: line.repeated,
      locked: line.locked,
    };
  }

  function near(a, b) {
    return Math.abs(a - b) < CHIP_SLACK;
  }

  function onlyScrolled(last, next) {
    if (!last || !next) return last === next;
    var dy = last.scroll !== null && next.scroll !== null ? next.scroll - last.scroll : 0;
    var same = ['kind', 'page', 'first', 'even', 'section', 'repeated', 'locked'].every(function (key) {
      return last[key] === next[key];
    });
    var view = ['left', 'top', 'right', 'bottom'].every(function (key) {
      return near(last.view[key], next.view[key]);
    });
    return same && view && near(last.left, next.left) && near(last.right, next.right) && near(last.y - dy, next.y);
  }

  function trackChip(time) {
    chip.frame = 0;
    var kind = editedKind();
    var next = null;
    try {
      next = kind ? measureChip(kind, time) : null;
    } catch (e) {
      next = null;
    }
    if (!onlyScrolled(chip.sent, next)) {
      chip.sent = next;
      emit('docs:hf-chip', next);
    }
    if (kind) chip.frame = requestAnimationFrame(trackChip);
  }

  function wakeChip() {
    if (!chip.frame) chip.frame = requestAnimationFrame(trackChip);
  }

  api.asc_registerCallback('asc_onFocusObject', wakeChip);
})();
