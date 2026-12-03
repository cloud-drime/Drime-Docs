/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: context area commands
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
  var send = host.emit;
  var api = host.api;
  var post = host.post;

  var T = Asc.c_oAscTypeSelectElement;
  var Lock = Asc.c_oAscSdtLockType;
  var Spec = Asc.c_oAscContentControlSpecificType;
  var MoveData = Asc.c_oAscMouseMoveDataTypes;

  var state = {
    licensed: false,
    lang: null,
    crop: false,
    spell: null,
    math: null,
    hyper: {},
    followMove: {},
    dragging: false,
    typing: false,
    typingTimer: 0,
  };

  api.asc_registerCallback('asc_onGetEditorPermissions', function (params) {
    var type = params.asc_getLicenseType();
    state.licensed = type === Asc.c_oLicenseResult.Success || type === Asc.c_oLicenseResult.SuccessLimit;
  });
  api.asc_registerCallback('asc_onDocumentContentReady', function () {
    api.asc_setSpellCheck(true);
    if (api.asc_resetAllShortcutTypes) api.asc_resetAllShortcutTypes();
  });
  api.asc_registerCallback('asc_onTextLanguage', function (id) {
    state.lang = id;
  });
  api.asc_registerCallback('asc_ChangeCropState', function (on) {
    state.crop = !!on;
  });

  function mode() {
    var config = host.config() || {};
    var doc = config.document || {};
    var editor = config.editorConfig || {};
    var p = doc.permissions || {};
    var view = editor.mode === 'view';
    var isEdit = !!state.licensed && p.edit !== false && !view;
    var canComments = !!state.licensed && (p.comment === undefined ? isEdit : !!p.comment) && !view;
    var canFillForms = !!state.licensed && (isEdit ? true : !!p.fillForms) && !view;
    return {
      isEdit: isEdit,
      canComments: canComments,
      canCoAuthoring: true,
      canPrint: p.print !== false,
      canReview: p.review === true && isEdit,
      isReviewOnly: false,
      canEditStyles: isEdit,
      canEditContentControl: p.modifyContentControl !== false,
      canFillForms: canFillForms,
      isRestrictedEdit: !isEdit && (canComments || canFillForms),
      isPDFForm: !!window.isPDFForm,
      isSignatureSupport: false,
    };
  }

  function docProtection() {
    var props = api.asc_getDocumentProtection && api.asc_getDocumentProtection();
    var type = props ? props.asc_getEditType() : Asc.c_oAscEDocProtect.None;
    return {
      isReadOnly: type === Asc.c_oAscEDocProtect.ReadOnly,
      isCommentsOnly: type === Asc.c_oAscEDocProtect.Comments,
      isFormsOnly: type === Asc.c_oAscEDocProtect.Forms,
    };
  }

  function row(visible, disabled, checked) {
    return {v: !!visible, d: !!disabled, c: !!checked};
  }

  function selected() {
    var list = api.getSelectedElements();
    return Array.isArray(list) ? list : [];
  }

  function fillMenuProps(elements) {
    var props = {};
    var menu = 'text';
    var noobject = true;
    elements.forEach(function (element) {
      var type = element.get_ObjectType();
      var value = element.get_ObjectValue();
      if (type === T.Image) {
        menu = 'picture';
        if (props.img === undefined) props.img = {};
        var shape = value.get_ShapeProperties();
        var chart = value.get_ChartProperties();
        if (shape) {
          if (shape.get_FromChart()) props.img.isChart = true;
          else if (shape.get_FromImage()) props.img.isOnlyImg = true;
          else {
            if (shape.get_FromSmartArt()) props.img.isSmartArt = true;
            if (shape.get_FromSmartArtInternal()) props.img.isSmartArtInternal = true;
            props.img.isShape = true;
          }
        } else if (chart) props.img.isChart = true;
        else props.img.isImg = true;
        props.img.value = value;
        props.img.locked = value ? value.get_Locked() : false;
        props.img.isTable = api.asc_IsTable();
        noobject = false;
      } else if (type === T.Table) {
        menu = 'table';
        props.table = {value: value, locked: value ? value.get_Locked() : false};
        noobject = false;
      } else if (type === T.Paragraph) {
        props.para = {value: value, locked: value ? value.get_Locked() : false};
        if (props.img && (props.img.isChart || props.img.isShape) && props.table === undefined) menu = 'text';
        noobject = false;
      } else if (type === T.Hyperlink) {
        if (props.hyper) props.hyper.isSeveralLinks = true;
        else props.hyper = {};
        props.hyper.value = value;
      } else if (type === T.Header) {
        props.header = {locked: value ? value.get_Locked() : false};
      } else if (type === T.SpellCheck) {
        props.spell = {value: value};
        state.spell = value;
      } else if (type === T.Math) {
        props.math = {value: value};
        state.math = value;
      } else if (type === T.HorizontalLine) {
        menu = 'hl';
        props.horizontalRule = value;
        noobject = false;
      }
    });
    return noobject ? null : {menu: menu, props: props};
  }

  function fillViewMenuProps(elements) {
    var props = {};
    var menu = 'view';
    var noobject = true;
    elements.forEach(function (element) {
      var type = element.get_ObjectType();
      var value = element.get_ObjectValue();
      if (type === T.Image) {
        props.img = {value: value};
        noobject = false;
      } else if (type === T.Paragraph) {
        props.para = {value: value, locked: value ? value.get_Locked() : false};
        noobject = false;
      } else if (type === T.Text) {
        menu = 'viewPdf';
        noobject = false;
      }
    });
    return noobject ? null : {menu: menu, props: props};
  }

  function fillFormsMenuProps(elements) {
    var props = {};
    var noobject = true;
    elements.forEach(function (element) {
      var type = element.get_ObjectType();
      var value = element.get_ObjectValue();
      if (type === T.Image) {
        var controlProps = api.asc_IsContentControl() ? api.asc_GetContentControlProperties() : null;
        var lock = controlProps ? controlProps.get_Lock() : Lock.Unlocked;
        props.img = {value: value, locked: value ? value.get_Locked() : false, contentLocked: lock === Lock.SdtContentLocked || lock === Lock.ContentLocked};
        noobject = false;
      } else if (type === T.Paragraph) {
        props.para = {value: value, locked: value ? value.get_Locked() : false};
        noobject = false;
      } else if (type === T.Header) {
        props.header = {locked: value ? value.get_Locked() : false};
      } else if (type === T.ContentControl) {
        props.control = {formPr: value ? value.get_FormPr() : null};
      }
    });
    return noobject ? null : {menu: 'forms', props: props};
  }

  function controlLabel(controlProps) {
    var type = controlProps ? controlProps.get_SpecificType() : Spec.None;
    switch (type) {
      case Spec.CheckBox: {
        var check = controlProps.get_CheckBoxPr();
        return typeof check.get_GroupKey() !== 'string' ? 'textRemCheckBox' : 'textRemRadioBox';
      }
      case Spec.ComboBox:
        return 'textRemComboBox';
      case Spec.DropDownList:
        return 'textRemDropdown';
      case Spec.Picture:
      case Spec.Signature:
        return 'textRemPicture';
      default:
        return 'textRemField';
    }
  }

  function spellBlock(value, out, disabled) {
    var misspelled = value.spell !== undefined && value.spell.value.get_Checked() === false;
    out.spell = {misspelled: misspelled, variants: null, disabled: !!disabled, lang: state.lang};
    if (misspelled) {
      var variants = value.spell.value.get_Variants();
      out.spell.word = value.spell.value.get_Word();
      if (variants !== null && variants !== undefined) out.spell.variants = variants.slice();
    }
  }

  function equationRows(math, disabled) {
    if (!math) return [];
    var type = math.get_Type();
    var v = math;
    var I = Asc.c_oAscMathInterfaceType;
    var one = function (k, callback, value, dis) {
      return {k: k, d: !!(dis || disabled), eq: {type: type, callback: callback, value: value}};
    };
    var sub = function (k, items) {
      return {k: k, d: !!disabled, sub: items};
    };
    var flip = function (getter, setter, keyOff, keyOn) {
      return one(v[getter]() ? keyOn : keyOff, setter, !v[getter]());
    };
    var out = [];
    switch (type) {
      case I.Accent:
        out.push(one('txtRemoveAccentChar', 'remove_AccentCharacter'));
        break;
      case I.BorderBox:
        out.push(
          sub('txtBorderProps', [
            flip('get_HideTop', 'put_HideTop', 'txtHideTop', 'txtAddTop'),
            flip('get_HideBottom', 'put_HideBottom', 'txtHideBottom', 'txtAddBottom'),
            flip('get_HideLeft', 'put_HideLeft', 'txtHideLeft', 'txtAddLeft'),
            flip('get_HideRight', 'put_HideRight', 'txtHideRight', 'txtAddRight'),
            flip('get_HideHor', 'put_HideHor', 'txtHideHor', 'txtAddHor'),
            flip('get_HideVer', 'put_HideVer', 'txtHideVer', 'txtAddVer'),
            flip('get_HideTopLTR', 'put_HideTopLTR', 'txtHideLT', 'txtAddLT'),
            flip('get_HideTopRTL', 'put_HideTopRTL', 'txtHideLB', 'txtAddLB'),
          ]),
        );
        break;
      case I.Bar: {
        out.push(one('txtRemoveBar', 'remove_Bar'));
        var isTop = v.get_Pos() === Asc.c_oAscMathInterfaceBarPos.Top;
        out.push(one(isTop ? 'txtUnderbar' : 'txtOverbar', 'put_Pos', isTop ? Asc.c_oAscMathInterfaceBarPos.Bottom : Asc.c_oAscMathInterfaceBarPos.Top));
        break;
      }
      case I.Script: {
        var S = Asc.c_oAscMathInterfaceScript;
        var script = v.get_ScriptType();
        if (script === S.PreSubSup) {
          out.push(one('txtScriptsAfter', 'put_ScriptType', S.SubSup));
          out.push(one('txtRemScripts', 'put_ScriptType', S.None));
        }
        if (script === S.SubSup) out.push(one('txtScriptsBefore', 'put_ScriptType', S.PreSubSup));
        if (script === S.SubSup || script === S.Sub) out.push(one('txtRemSubscript', 'put_ScriptType', script === S.SubSup ? S.Sup : S.None));
        if (script === S.SubSup || script === S.Sup) out.push(one('txtRemSuperscript', 'put_ScriptType', script === S.SubSup ? S.Sub : S.None));
        break;
      }
      case I.Fraction: {
        var F = Asc.c_oAscMathInterfaceFraction;
        var f = v.get_FractionType();
        if (f === F.Skewed || f === F.Linear) out.push(one('txtFractionStacked', 'put_FractionType', F.Bar));
        if (f === F.Bar || f === F.Linear) out.push(one('txtFractionSkewed', 'put_FractionType', F.Skewed));
        if (f === F.Bar || f === F.Skewed) out.push(one('txtFractionLinear', 'put_FractionType', F.Linear));
        if (f === F.Bar || f === F.NoBar) out.push(one(f === F.Bar ? 'txtRemFractionBar' : 'txtAddFractionBar', 'put_FractionType', f === F.Bar ? F.NoBar : F.Bar));
        break;
      }
      case I.Limit: {
        var L = Asc.c_oAscMathInterfaceLimitPos;
        var top = v.get_Pos() === L.Top;
        out.push(one(top ? 'txtLimitUnder' : 'txtLimitOver', 'put_Pos', top ? L.Bottom : L.Top));
        out.push(one('txtRemLimit', 'put_Pos', L.None));
        break;
      }
      case I.Matrix: {
        var MA = Asc.c_oAscMathInterfaceMatrixMatrixAlign;
        var CA = Asc.c_oAscMathInterfaceMatrixColumnAlign;
        out.push(flip('get_HidePlaceholder', 'put_HidePlaceholder', 'txtHidePlaceholder', 'txtShowPlaceholder'));
        out.push(
          sub('insertText', [
            one('insertRowAboveText', 'insert_MatrixRow', true),
            one('insertRowBelowText', 'insert_MatrixRow', false),
            one('insertColumnLeftText', 'insert_MatrixColumn', true),
            one('insertColumnRightText', 'insert_MatrixColumn', false),
          ]),
        );
        out.push(sub('deleteText', [one('deleteRowText', 'delete_MatrixRow'), one('deleteColumnText', 'delete_MatrixColumn')]));
        out.push(sub('txtMatrixAlign', [one('txtTop', 'put_MatrixAlign', MA.Top), one('centerText', 'put_MatrixAlign', MA.Center), one('txtBottom', 'put_MatrixAlign', MA.Bottom)]));
        out.push(sub('txtColumnAlign', [one('leftText', 'put_ColumnAlign', CA.Left), one('centerText', 'put_ColumnAlign', CA.Center), one('rightText', 'put_ColumnAlign', CA.Right)]));
        break;
      }
      case I.EqArray: {
        var EA = Asc.c_oAscMathInterfaceEqArrayAlign;
        out.push(one('txtInsertEqBefore', 'insert_Equation', true));
        out.push(one('txtInsertEqAfter', 'insert_Equation', false));
        out.push(one('txtDeleteEq', 'delete_Equation'));
        out.push(sub('alignmentText', [one('txtTop', 'put_Align', EA.Top), one('centerText', 'put_Align', EA.Center), one('txtBottom', 'put_Align', EA.Bottom)]));
        break;
      }
      case I.LargeOperator: {
        var NL = Asc.c_oAscMathInterfaceNaryLimitLocation;
        out.push(one('txtLimitChange', 'put_LimitLocation', v.get_LimitLocation() === NL.UndOvr ? NL.SubSup : NL.UndOvr));
        if (v.get_HideUpper() !== undefined) out.push(flip('get_HideUpper', 'put_HideUpper', 'txtHideTopLimit', 'txtShowTopLimit'));
        if (v.get_HideLower() !== undefined) out.push(flip('get_HideLower', 'put_HideLower', 'txtHideBottomLimit', 'txtShowBottomLimit'));
        break;
      }
      case I.Delimiter: {
        out.push(one('txtInsertArgBefore', 'insert_DelimiterArgument', true));
        out.push(one('txtInsertArgAfter', 'insert_DelimiterArgument', false));
        if (v.can_DeleteArgument()) out.push(one('txtDeleteArg', 'delete_DelimiterArgument'));
        out.push(one(v.has_Separators() ? 'txtDeleteCharsAndSeparators' : 'txtDeleteChars', 'remove_DelimiterCharacters'));
        out.push(flip('get_HideOpeningBracket', 'put_HideOpeningBracket', 'txtHideOpenBracket', 'txtShowOpenBracket'));
        out.push(flip('get_HideClosingBracket', 'put_HideClosingBracket', 'txtHideCloseBracket', 'txtShowCloseBracket'));
        out.push(one('txtStretchBrackets', 'put_StretchBrackets', !v.get_StretchBrackets()));
        out.push(one('txtMatchBrackets', 'put_MatchBrackets', !v.get_MatchBrackets(), !v.get_StretchBrackets()));
        break;
      }
      case I.GroupChar: {
        var GC = Asc.c_oAscMathInterfaceGroupCharPos;
        if (v.can_ChangePos()) {
          var above = v.get_Pos() === GC.Top;
          out.push(one(above ? 'txtGroupCharUnder' : 'txtGroupCharOver', 'put_Pos', above ? GC.Bot : GC.Top));
          out.push(one('txtDeleteGroupChar', 'put_Pos', GC.None));
        }
        break;
      }
      case I.Radical:
        if (v.get_HideDegree() !== undefined) out.push(flip('get_HideDegree', 'put_HideDegree', 'txtHideDegree', 'txtShowDegree'));
        out.push(one('txtDeleteRadical', 'remove_Radical'));
        break;
    }
    if (v.can_IncreaseArgumentSize && v.can_IncreaseArgumentSize()) out.push(one('txtIncreaseArg', 'increase_ArgumentSize'));
    if (v.can_DecreaseArgumentSize && v.can_DecreaseArgumentSize()) out.push(one('txtDecreaseArg', 'decrease_ArgumentSize'));
    if (v.can_InsertManualBreak && v.can_InsertManualBreak()) out.push(one('txtInsertBreak', 'insert_ManualBreak'));
    if (v.can_DeleteManualBreak && v.can_DeleteManualBreak()) out.push(one('txtDeleteBreak', 'delete_ManualBreak'));
    if (v.can_AlignToCharacter && v.can_AlignToCharacter()) out.push(one('txtAlignToChar', 'align_ToCharacter'));
    return out;
  }

  function equationBlock(value, out, disabled) {
    var isEquation = !!(value.math && value.math.value);
    out.equation = {
      present: isEquation,
      rows: isEquation ? equationRows(state.math, disabled) : [],
      inputType: !isEquation ? null : api.asc_GetMathInputType() === Asc.c_oAscMathInputType.LaTeX ? 'LaTeX' : 'Unicode',
      isInline: isEquation ? api.asc_IsInlineMath() : false,
    };
    return isEquation;
  }

  function linkBlock(value, name, out, disabled) {
    var text = api.can_AddHyperlink();
    var hasLink = value.hyper !== undefined;
    var linkable = text !== false || (host.commands.refsCanLinkEach && host.commands.refsCanLinkEach());
    out.rows['menuAddHyperlink' + name] = row(!hasLink && linkable, disabled);
    out.rows['menuHyperlink' + name] = row(hasLink, disabled || (hasLink && value.hyper.isSeveralLinks === true));
    out.rows['menuCopyHyperlink' + name] = row(!!(value.hyper && value.hyper.value && value.hyper.value.get_Value()));
    out.rows['menuEditHyperlink' + name] = row(hasLink);
    out.rows['menuRemoveHyperlink' + name] = row(hasLink);
    state.hyper = value.hyper || {};
    out.hyperlink = hasLink ? host.toWire(value.hyper.value) : null;
    out.addHyperlinkText = text === false ? null : text;
  }

  function followMoveBlock() {
    var move = null;
    (api.asc_GetRevisionsChangesStack() || []).forEach(function (item) {
      var t = item.get_Type();
      if ((t === Asc.c_oAscRevisionsChangeType.TextAdd || t === Asc.c_oAscRevisionsChangeType.TextRem) && item.get_MoveType() !== Asc.c_oAscRevisionsMove.NoMove) {
        move = item;
      }
    });
    state.followMove = move;
    return !!move;
  }

  function numberingBlock(out, table, visible) {
    var listId = api.asc_GetCurrentNumberingId();
    var inList = listId !== null;
    var prefix = table ? 'menuTable' : 'menuPara';
    var numberingKey = table ? 'menuNumberingTable' : 'menuParaNumberingSeparator';
    out.rows[numberingKey] = row(inList && visible);
    if (table) {
      out.rows[prefix + 'StartNewList'] = row(inList);
      out.rows[prefix + 'StartNumberingFrom'] = row(inList);
      out.rows[prefix + 'ContinueNumbering'] = row(inList);
      out.rows[prefix + 'ListIndents'] = row(inList);
    } else {
      ['StartNewList', 'StartNumberingFrom', 'ContinueNumbering', 'ListIndents'].forEach(function (key) {
        out.rows[prefix + key] = row(inList);
      });
    }
    if (inList) {
      var level = api.asc_GetCurrentNumberingLvl();
      var lvl = api.asc_GetNumberingPr(listId).get_Lvl(level);
      var format = lvl.get_Format();
      var start = api.asc_GetCalculatedNumberingValue();
      var isBullet = format === Asc.c_oAscNumberingFormat.Bullet;
      out.rows[prefix + 'StartNewList'] = row(lvl.get_Start() !== start);
      out.rows[prefix + 'StartNumberingFrom'] = row(!isBullet);
      out.list = {start: lvl.get_Start(), calculated: start, format: format, level: level, listId: listId, bullet: isBullet};
    }
    return inList;
  }

  function pictureMenu(value, m) {
    var img = value.img;
    var v = img.value;
    var out = {menu: 'picture', rows: {}, advancedLabel: 'advancedText', wrapChecked: null};
    var r = out.rows;
    var W = Asc.c_oAscWrapStyle2;
    var notflow = !v.get_CanBeFlow();
    var wrapping = v.get_WrappingStyle();
    var wrapStyles = {wrapInline: W.Inline, wrapSquare: W.Square, wrapTight: W.Tight, wrapThrough: W.Through, wrapTopAndBottom: W.TopAndBottom, wrapInFront: W.InFront, wrapBehind: W.Behind};
    Object.keys(wrapStyles).forEach(function (name) {
      r[name] = row(true, notflow, !notflow && wrapping === wrapStyles[name]);
    });
    var onlyCommon = (img.isImg && img.isChart) || (img.isImg && img.isShape) || (img.isShape && img.isChart);
    if (!onlyCommon) out.advancedLabel = img.isImg ? 'imageText' : img.isChart ? 'chartText' : 'shapeText';
    var hasChartSettings = !!api.asc_getChartSettings(true);
    r.menuImageAdvanced = row(!img.isChart || hasChartSettings);
    r.menuChartEdit = row(v.get_ChartProperties() !== null && !onlyCommon && hasChartSettings);
    r.menuOriginalSize = row(img.isOnlyImg || (!img.isChart && !img.isShape));

    var inControl = api.asc_IsContentControl();
    var controlProps = inControl ? api.asc_GetContentControlProperties() : null;
    var lockType = controlProps ? controlProps.get_Lock() : Lock.Unlocked;
    var contentLocked = lockType === Lock.SdtContentLocked || lockType === Lock.ContentLocked;
    var isForm = !!(controlProps && controlProps.get_FormPr());

    r.menuImgStretchContentControl = row(isForm && !!img.isTable && (!lockType || lockType === Lock.Unlocked));
    r.menuImgRemoveControl = row(inControl, lockType === Lock.SdtContentLocked || lockType === Lock.SdtLocked);
    if (inControl && isForm) out.removeControlLabel = controlLabel(controlProps);
    r.menuImgControlSettings = row(inControl && m.canEditContentControl && !isForm);
    r.menuImgControlSeparator = row(inControl);

    var islocked = img.locked || (value.header !== undefined && value.header.locked) || contentLocked;
    var pluginGuid = v.asc_getPluginGuid();
    var noPlugin = pluginGuid === null || pluginGuid === undefined;
    r.menuImgReplace = row(img.isOnlyImg && noPlugin, islocked || pluginGuid === null);
    r.menuEditObject = row(!noPlugin, !api.asc_canEditTableOleObject() || islocked);
    r.menuEditObjectSeparator = row(!noPlugin);

    r.menuImgRotate = row(!img.isChart && noPlugin, islocked || img.isSmartArt);
    r.flipH = row(true, img.isSmartArtInternal);
    r.flipV = row(true, img.isSmartArtInternal);
    r.menuImgCrop = row(api.asc_canEditCrop(), islocked);
    r.cropToggle = row(true, false, state.crop);
    r.menuImgResetCrop = row(v.asc_getIsCrop(), islocked);
    if (r.menuChartEdit.v) r.menuChartEdit.d = islocked || v.get_SeveralCharts();
    r.menuOriginalSize.d = islocked || v.get_ImageUrl() === null || v.get_ImageUrl() === undefined;
    r.menuImageAdvanced.d = islocked;
    r.menuImageAlign = row(true, islocked || wrapping === W.Inline);
    if (!(islocked || wrapping === W.Inline)) {
      var count = api.asc_getSelectedDrawingObjectsCount();
      r.distributeHor = row(true, count === 2);
      r.distributeVert = row(true, count === 2);
    }
    var canMerge = !islocked && api.asc_canMergeSelectedShapes();
    r.menuShapesMerge = row(true, !canMerge);
    if (canMerge) {
      ['unite', 'exclude', 'divide', 'intersect', 'subtract'].forEach(function (kind) {
        r['merge_' + kind] = row(true, !api.asc_canMergeSelectedShapes(kind));
      });
    }
    r.menuImageArrange = row(true, (wrapping === W.Inline && !v.get_FromGroup()) || contentLocked || (!api.CanUnGroup() && !api.CanGroup() && img.isSmartArtInternal));
    ['arrangeFront', 'arrangeBack', 'arrangeForward', 'arrangeBackward'].forEach(function (name) {
      r[name] = row(true, img.isSmartArtInternal);
    });
    r.mnuUnGroup = row(true, islocked || !api.CanUnGroup());
    r.mnuGroup = row(true, islocked || !api.CanGroup());
    var polygonDisabled = islocked || !api.CanChangeWrapPolygon();
    r.menuWrapPolygon = row(true, polygonDisabled);
    r.menuImageWrap = row(true, islocked || v.get_FromGroup() || (notflow && polygonDisabled) || (!!controlProps && controlProps.get_SpecificType() === Spec.Picture && !controlProps.get_FormPr()));

    var cancopy = api.can_CopyCut();
    r.menuImgCopy = row(true, !cancopy);
    r.menuImgCut = row(true, islocked || !cancopy);
    r.menuImgPaste = row(true, islocked);
    r.menuImgPrint = row(m.canPrint, !cancopy);
    var review = m.canReview && !m.isReviewOnly;
    r.menuImgAccept = row(review);
    r.menuImgReject = row(review);
    r.menuImgReviewSeparator = row(review);
    r.menuSignatureEditSign = row(false);
    r.menuSignatureEditSetup = row(false);
    r.menuEditSignSeparator = row(false);
    var canPoints = api.asc_canEditGeometry();
    r.menuImgEditPoints = row(canPoints, islocked);
    var canConvert = api.asc_canConvertImageToShapes();
    r.menuImgConvertToShape = row(canConvert, islocked);

    linkBlock(value, 'Pic', out, islocked);
    r.menuHyperlinkPicSeparator = row((r.menuAddHyperlinkPic.v || r.menuHyperlinkPic.v) && (r.menuChartEdit.v || r.menuImageAdvanced.v));
    out.isChart = !!img.isChart;
    return out;
  }

  function hlMenu(value, m) {
    var cancopy = api.can_CopyCut();
    var out = {menu: 'hl', rows: {}};
    var r = out.rows;
    r.menuHLCut = row(true, !cancopy);
    r.menuHLCopy = row(true, !cancopy);
    r.menuHLPaste = row(true, false);
    r.menuHLPrint = row(m.canPrint, !cancopy);
    linkBlock(value, 'HL', out, false);
    r.menuHLHyperlinkSeparator = row(r.menuAddHyperlinkHL.v || r.menuHyperlinkHL.v);
    return out;
  }

  function tableMenu(value, m) {
    var out = {menu: 'table', rows: {}};
    var r = out.rows;
    var tableValue = value.table.value;
    var paraValue = value.para.value;
    var isEquation = !!(value.math && value.math.value);
    var align = tableValue.get_CellsVAlign();
    var halign = paraValue.get_Jc();
    var VA = Asc.c_oAscVertAlignJc;
    r.cellTop = row(!isEquation, false, align === VA.Top);
    r.cellCenter = row(!isEquation, false, align === VA.Center);
    r.cellBottom = row(!isEquation, false, align === VA.Bottom);
    r.cellLeft = row(!isEquation, false, halign === 1);
    r.cellHCenter = row(!isEquation, false, halign === 2);
    r.cellRight = row(!isEquation, false, halign === 0);
    r.cellJust = row(!isEquation, false, halign === 3);
    var dir = tableValue.get_CellsTextDirection();
    var D = Asc.c_oAscCellTextDirection;
    r.directH = row(!isEquation, false, dir === D.LRTB);
    r.direct90 = row(!isEquation, false, dir === D.TBRL);
    r.direct270 = row(!isEquation, false, dir === D.BTLR);

    var blockLock = paraValue ? !paraValue.can_EditBlockContentControl() : false;
    var disabled = value.table.locked || (value.header !== undefined && value.header.locked);
    var d = !isEquation;
    r.menuEquationSeparatorInTable = row(false);
    r.menuTableRefreshField = row(false);
    r.menuTableInsertText = row(d, disabled);
    r.menuTableDeleteText = row(d, disabled);
    r.menuTableSelectText = row(d);
    r.mnuTableMerge = row(d, disabled || !api.CheckBeforeMergeCells());
    r.mnuTableSplit = row(d, disabled || !api.CheckBeforeSplitCells());
    r.menuTableDistRows = row(d, disabled);
    r.menuTableDistCols = row(d, disabled);
    r.menuTableCellAlign = row(d, disabled);
    r.menuTableDirection = row(d, disabled);
    r.menuTableAdvanced = row(d, disabled);
    r.menuTableInsertCaption = row(d);
    r.tableSep1 = row(d);
    r.tableSep2 = row(d);
    r.tableSep3 = row(d);
    r.tableSep4 = row(d);
    r.tableSep5 = row(d);

    var cancopy = api.can_CopyCut();
    r.menuTableCopy = row(true, !cancopy);
    r.menuTableCut = row(true, disabled || !cancopy);
    r.menuTablePaste = row(true, disabled);
    r.menuTablePrint = row(m.canPrint, !cancopy);
    var review = m.canReview && !m.isReviewOnly;
    r.menuTableAccept = row(review);
    r.menuTableReject = row(review);
    r.menuTableReviewSeparator = row(review);

    var inList = numberingBlock(out, true, true);
    linkBlock(value, 'Table', out, value.para.locked || (value.header !== undefined && value.header.locked));
    var move = followMoveBlock();
    r.menuTableFollow = row(move);
    r.menuHyperlinkSeparator = row(r.menuAddHyperlinkTable.v || r.menuHyperlinkTable.v || inList || move);
    r.menuParagraphAdvancedInTable = row(value.para !== undefined);

    var paraDisabled = value.para.locked || (value.header !== undefined && value.header.locked);
    r.menuAddHyperlinkTable.d = paraDisabled;
    r.menuHyperlinkTable.d = paraDisabled || (value.hyper !== undefined && value.hyper.isSeveralLinks === true);
    r.menuParagraphAdvancedInTable.d = paraDisabled || blockLock;
    spellBlock(value, out, paraDisabled);
    r.menuSpellCheckTable = row(out.spell.misspelled);
    r.menuSpellcheckTableSeparator = row(out.spell.misspelled);

    var isInChart = !!(value.img && value.img.value && value.img.value.get_ChartProperties() !== null);
    r.menuStyleInTable = row(m.canEditStyles && !isInChart && !(value.img && value.img.isSmartArtInternal));

    equationBlock(value, out, paraDisabled);
    r.menuTableEquation = row(isEquation, paraDisabled);
    r.menuEquationSeparatorInTable = row(isEquation && out.equation.rows.length > 0);

    var controlLock = paraValue ? !paraValue.can_DeleteBlockContentControl() || !paraValue.can_EditBlockContentControl() || !paraValue.can_DeleteInlineContentControl() || !paraValue.can_EditInlineContentControl() : false;
    var inToc = api.asc_GetTableOfContentsPr(true);
    var inControl = !inToc && api.asc_IsContentControl();
    if (inControl) {
      var controlProps = api.asc_GetContentControlProperties();
      var lockType = controlProps ? controlProps.get_Lock() : Lock.Unlocked;
      var isForm = !!(controlProps && controlProps.get_FormPr());
      r.menuTableRemoveForm = row(isForm, lockType === Lock.SdtContentLocked || lockType === Lock.SdtLocked);
      if (isForm) out.removeFormLabel = controlLabel(controlProps);
      r.menuTableStretchContentControl = row(isForm && !controlLock);
      r.menuTableControl = row(!isForm);
      r.menuTableRemoveControl = row(true, lockType === Lock.SdtContentLocked || lockType === Lock.SdtLocked);
      r.menuTableControlSettings = row(m.canEditContentControl);
      var spec = controlProps ? controlProps.get_SpecificType() : Spec.None;
      controlLock = controlLock || spec === Spec.CheckBox || spec === Spec.Picture || spec === Spec.Signature || spec === Spec.ComboBox || spec === Spec.DropDownList || spec === Spec.DateTime;
    } else {
      r.menuTableControl = row(false);
      r.menuTableRemoveForm = row(false);
      r.menuTableStretchContentControl = row(false);
    }
    r.menuTableTOC = row(!!inToc);
    r.menuAddCommentTable = row(api.can_AddQuotedComment() !== false && m.canCoAuthoring && m.canComments && !controlLock, value.para !== undefined && value.para.locked === true);

    var inField = !!api.asc_HaveFields(true);
    r.menuTableRefreshField = row(inField, disabled);
    r.menuTableEditField = row(inField, disabled);
    r.menuTableFieldCodes = row(inField, disabled);
    r.menuTableFieldSeparator = row(inField);
    return out;
  }

  function textMenu(value, m) {
    var out = {menu: 'text', rows: {}};
    var r = out.rows;
    var paraValue = value.para.value;
    var imgValue = value.img && value.img.value;
    var isInShape = !!(imgValue && imgValue.get_ShapeProperties() !== null);
    var isInChart = !!(imgValue && imgValue.get_ChartProperties() !== null);
    var isEquation = !!(value.math && value.math.value);
    var inToc = api.asc_GetTableOfContentsPr(true);
    var inControl = !inToc && api.asc_IsContentControl();
    var controlProps = inControl ? api.asc_GetContentControlProperties() : null;
    var blockLock = value.para ? !paraValue.can_EditBlockContentControl() : false;
    var isForm = controlProps && controlProps.get_FormPr();
    var fixedForm = !!(isForm && controlProps.get_FormPr().get_Fixed());

    var shapeOnly = isInShape && !isInChart && !isEquation && !fixedForm;
    r.menuParagraphVAlign = row(shapeOnly);
    r.menuParagraphDirection = row(shapeOnly);
    if (isInShape || isInChart) {
      var align = imgValue.get_VerticalTextAlign();
      var halign = paraValue.get_Jc();
      var VA = Asc.c_oAscVAlign;
      r.paraTop = row(true, false, align === VA.Top);
      r.paraCenter = row(true, false, align === VA.Center);
      r.paraBottom = row(true, false, align === VA.Bottom);
      r.paraLeft = row(true, false, halign === 1);
      r.paraHCenter = row(true, false, halign === 2);
      r.paraRight = row(true, false, halign === 0);
      r.paraJust = row(true, false, halign === 3);
      var dir = imgValue.get_Vert();
      var D = Asc.c_oAscVertDrawingText;
      r.paraDirectH = row(true, false, dir === D.normal);
      r.paraDirect90 = row(true, false, dir === D.vert);
      r.paraDirect270 = row(true, false, dir === D.vert270);
    }

    var breakVisible = !isInShape && !isInChart && !isEquation;
    var disabled = value.para.locked || (value.header !== undefined && value.header.locked);
    linkBlock(value, 'Para', out, disabled);
    r.menuHyperlinkParaSeparator = row(r.menuAddHyperlinkPara.v || r.menuHyperlinkPara.v);
    var move = followMoveBlock();
    r.menuParaFollow = row(move);
    r.menuParaFollowSeparator = row(move);
    r.menuParagraphBreakBefore = row(breakVisible, disabled || blockLock || value.header !== undefined || value.img !== undefined, paraValue.get_PageBreakBefore());
    r.menuParagraphKeepLines = row(breakVisible, disabled || blockLock, paraValue.get_KeepLines());
    r.menuParagraphAdvanced = row(true, disabled || blockLock || fixedForm);
    r.menuParagraphVAlign.d = disabled;
    r.menuParagraphDirection.d = disabled;

    var cancopy = api.can_CopyCut();
    r.menuParaCopy = row(true, !cancopy);
    r.menuParaDelete = row(true, disabled || !cancopy);
    r.menuParaClearFormatting = row(true, disabled);
    r.menuParaReviewMode = row(m.canReview, false, api.asc_GetLocalTrackRevisions());
    r.menuParaCut = row(true, disabled || !cancopy);
    r.menuParaPaste = row(true, disabled);
    r.menuParaPrint = row(m.canPrint, !cancopy);
    var review = m.canReview && !m.isReviewOnly;
    r.menuParaAccept = row(review);
    r.menuParaReject = row(review);
    r.menuParaReviewSeparator = row(review);

    spellBlock(value, out, disabled);
    var spell = out.spell.misspelled;
    r.menuSpellcheckParaSeparator = row(spell);
    r.menuIgnoreSpellPara = row(spell);
    r.menuIgnoreAllSpellPara = row(spell);
    r.langParaMenu = row(spell, disabled);
    r.menuIgnoreSpellParaSeparator = row(spell);

    equationBlock(value, out, disabled);
    r.menuEquationSeparator = row(isEquation && out.equation.rows.length > 0);
    r.menuEquationInsertCaption = row(isEquation);
    r.menuEquationInsertCaptionSeparator = row(isEquation);
    r.menuParagraphEquation = row(isEquation, disabled);

    var framePr = paraValue.get_FramePr();
    r.menuFrameAdvanced = row(framePr !== undefined, disabled);
    r.menuDropCapAdvanced = row(framePr !== undefined, disabled);
    var editStyle = m.canEditStyles && !isInChart && !(value.img && value.img.isSmartArtInternal);
    r.menuStyleSeparator = row(editStyle);
    r.menuStyle = row(editStyle);

    var controlLock = !paraValue.can_DeleteBlockContentControl() || !paraValue.can_EditBlockContentControl() || !paraValue.can_DeleteInlineContentControl() || !paraValue.can_EditInlineContentControl();
    r.menuParaRemoveControl = row(inControl);
    r.menuParaControlSettings = row(inControl && m.canEditContentControl && !isForm);
    r.menuParaControlSeparator = row(inControl);
    if (inControl) {
      var lockType = controlProps ? controlProps.get_Lock() : Lock.Unlocked;
      r.menuParaRemoveControl.d = lockType === Lock.SdtContentLocked || lockType === Lock.SdtLocked;
      if (isForm) out.removeControlLabel = controlLabel(controlProps);
      var spec = controlProps ? controlProps.get_SpecificType() : Spec.None;
      controlLock = controlLock || spec === Spec.CheckBox || spec === Spec.Picture || spec === Spec.Signature || spec === Spec.ComboBox || spec === Spec.DropDownList || spec === Spec.DateTime;
    }
    r.menuParaTOCSettings = row(!!inToc);
    r.menuParaTOCRefresh = row(!!inToc);
    r.menuParaTOCSeparator = row(!!inToc);

    var canComment = !isInChart && api.can_AddQuotedComment() !== false && m.canCoAuthoring && m.canComments && !controlLock;
    r.menuAddCommentPara = row(canComment, value.para && value.para.locked === true);
    r.menuCommentSeparatorPara = row(canComment);

    var inField = !!api.asc_HaveFields(true);
    r.menuParaRefreshField = row(inField, disabled);
    r.menuParaEditField = row(inField, disabled);
    r.menuParaFieldCodes = row(inField, disabled);
    r.menuParaFieldSeparator = row(inField);

    numberingBlock(out, false, true);
    out.isInShape = isInShape;
    out.isSmartArtInternal = !!(value.img && value.img.isSmartArtInternal);
    out.isChart = !!(value.img && value.img.isChart);
    return out;
  }

  function viewMenu(value, m, editingDisabled) {
    var out = {menu: 'view', rows: {}};
    var r = out.rows;
    var imgValue = value.img && value.img.value;
    var isInChart = !!(imgValue && imgValue.get_ChartProperties() !== null);
    var paraValue = value.para && value.para.value;
    var controlLock = paraValue ? !paraValue.can_DeleteBlockContentControl() || !paraValue.can_EditBlockContentControl() || !paraValue.can_DeleteInlineContentControl() || !paraValue.can_EditInlineContentControl() : false;
    var canComment = !isInChart && api.can_AddQuotedComment() !== false && m.canCoAuthoring && m.canComments && !controlLock;
    var protection = docProtection();
    var fillFormMode = !m.isEdit && m.canFillForms;
    var canEditControl = false;
    if (api.asc_IsContentControl()) {
      var controlProps = api.asc_GetContentControlProperties();
      var spec = controlProps ? controlProps.get_SpecificType() : Spec.None;
      canComment = canComment && !(spec === Spec.CheckBox || spec === Spec.Picture || spec === Spec.Signature || spec === Spec.ComboBox || spec === Spec.DropDownList || spec === Spec.DateTime);
      canEditControl = spec !== undefined && (spec === Spec.None || spec === Spec.ComboBox || spec === Spec.Complex) && !controlLock;
    }
    r.menuViewUndo = row(m.canCoAuthoring && m.canComments && !editingDisabled, !api.asc_getCanUndo());
    r.menuViewCopySeparator = row(false);
    ['menuSignatureViewSign', 'menuSignatureDetails', 'menuSignatureViewSetup', 'menuSignatureRemove'].forEach(function (name) {
      r[name] = row(false);
    });
    r.menuViewSignSeparator = row(canComment);
    r.menuViewAddComment = row(canComment, (value.para && value.para.locked === true) || protection.isReadOnly || protection.isFormsOnly);
    var disabled = value.para && value.para.locked === true;
    var cancopy = api.can_CopyCut();
    r.menuViewCopy = row(true, !cancopy);
    r.menuViewCut = row(fillFormMode && canEditControl, disabled || !cancopy || protection.isReadOnly || protection.isCommentsOnly);
    r.menuViewPaste = row(fillFormMode && canEditControl, disabled || protection.isReadOnly || protection.isCommentsOnly);
    r.menuViewPrint = row(m.canPrint && !fillFormMode, !cancopy);
    return out;
  }

  function formsMenu(value) {
    var out = {menu: 'forms', rows: {}};
    var r = out.rows;
    var cancopy = api.can_CopyCut();
    var disabled = (value.para && value.para.locked) || (value.header && value.header.locked) || (value.img && (value.img.locked || value.img.contentLocked));
    var canFillRole = true;
    if (value.control && value.control.formPr) {
      var oform = api.asc_GetOForm();
      if (oform && !oform.asc_canFillRole(value.control.formPr.get_Role())) canFillRole = false;
    }
    var inControl = api.asc_IsContentControl();
    r.menuPDFFormsUndo = row(true, disabled || !api.asc_getCanUndo());
    r.menuPDFFormsRedo = row(true, disabled || !api.asc_getCanRedo());
    r.menuPDFFormsClear = row(true, disabled || !inControl || !canFillRole);
    r.menuPDFFormsCut = row(true, disabled || !cancopy || !canFillRole);
    r.menuPDFFormsCopy = row(true, !cancopy);
    r.menuPDFFormsPaste = row(true, disabled || !inControl || !canFillRole);
    return out;
  }

  function buildMenu(event) {
    var m = mode();
    var editor = document.getElementById('editor_sdk').getBoundingClientRect();
    var base = {x: event.get_X() + editor.left, y: event.get_Y() + editor.top};
    if (event.get_Type() !== Asc.c_oAscContextMenuTypes.Common) {
      return Object.assign(base, {menu: 'hdrftr', header: event.is_Header(), pageNum: event.get_PageNum(), rows: {}});
    }
    var protection = docProtection();
    var editingDisabled = protection.isReadOnly || protection.isFormsOnly || protection.isCommentsOnly;
    var elements = selected();
    var filled;
    if (m.isEdit && !editingDisabled) filled = fillMenuProps(elements);
    else if (m.isPDFForm && m.canFillForms && m.isRestrictedEdit && !editingDisabled) filled = fillFormsMenuProps(elements);
    else filled = fillViewMenuProps(elements);
    if (!filled) return null;
    var menu;
    switch (filled.menu) {
      case 'picture':
        menu = pictureMenu(filled.props, m);
        break;
      case 'table':
        menu = tableMenu(filled.props, m);
        break;
      case 'hl':
        menu = hlMenu(filled.props, m);
        break;
      case 'view':
        menu = viewMenu(filled.props, m, editingDisabled);
        break;
      case 'viewPdf':
        menu = {menu: 'viewPdf', rows: {menuPDFViewCopy: row(true, !api.can_CopyCut())}};
        break;
      case 'forms':
        menu = formsMenu(filled.props);
        break;
      default:
        menu = textMenu(filled.props, m);
    }
    return Object.assign(base, menu);
  }

  api.asc_registerCallback('asc_onContextMenu', function (event) {
    if (!event) {
      send('docs:context-menu', null);
      return;
    }
    setTimeout(function () {
      try {
        send('docs:context-menu', buildMenu(event));
      } catch (error) {
        console.error('Context menu build failed', error);
      }
    }, 10);
  });

  api.asc_registerCallback('asc_onSpellCheckVariantsFound', function () {
    var props = selected().filter(function (e) {
      return e.get_ObjectType() === T.SpellCheck;
    })[0];
    if (!props) return;
    var value = props.get_ObjectValue();
    state.spell = value;
    if (value.get_Checked() === false && value.get_Variants() !== null && value.get_Variants() !== undefined) {
      send('docs:spell-variants', {variants: value.get_Variants().slice(), lang: state.lang});
    }
  });

  function imgApply(fill) {
    var properties = new Asc.asc_CImgProperty();
    fill(properties);
    api.ImgApply(properties);
  }

  function tableApply(fill) {
    var properties = new Asc.CTableProp();
    fill(properties);
    api.tblApply(properties);
  }

  var actions = {
    cut: function () { return api.Cut(); },
    deleteSelection: function () { api.asc_Remove(); },
    toggleReviewMode: function () { api.asc_SetLocalTrackRevisions(!api.asc_GetLocalTrackRevisions()); },
    copy: function () { return api.Copy(); },
    paste: function () { return api.Paste(); },
    printSelection: function () {
      var option = new Asc.asc_CAdjustPrint();
      option.asc_setPrintType(Asc.c_oAscPrintType.Selection);
      var download = new Asc.asc_CDownloadOptions(null, true);
      download.asc_setAdvancedOptions(option);
      api.asc_Print(download);
    },
    copyHyperlink: function () {
      var url = state.hyper.value && state.hyper.value.get_Value();
      if (url) api.asc_CopyData(url);
    },
    removeHyperlink: function () { api.remove_Hyperlink(state.hyper.value); },
    accept: function () { api.asc_AcceptChangesBySelection(false); },
    reject: function () { api.asc_RejectChangesBySelection(false); },
    followMove: function () { if (state.followMove) api.asc_FollowRevisionMove(state.followMove); },
    undo: function () { api.Undo(); },
    redo: function () { api.Redo(); },
    clearControl: function () {
      var props = api.asc_IsContentControl() ? api.asc_GetContentControlProperties() : null;
      if (props) api.asc_ClearContentControl(props.get_InternalId());
    },
    removeControl: function () {
      var props = api.asc_GetContentControlProperties();
      if (!props) return;
      if (props.get_FormPr()) api.asc_RemoveContentControl(props.get_InternalId());
      else api.asc_RemoveContentControlWrapper(props.get_InternalId());
    },
    stretchControl: function () { if (api.asc_StretchFormToCell) api.asc_StretchFormToCell(api.asc_GetCurrentContentControl()); },
    refreshField: function () { api.asc_UpdateFields(true); },
    fieldCodes: function () { api.asc_ToggleComplexFieldCodes(); },
    breakBefore: function (on) { api.put_PageBreak(!!on); },
    keepLines: function (on) { api.put_KeepLines(!!on); },
    paraAlign: function (value) { api.put_PrAlign(value); },
    paraVAlign: function (name) { imgApply(function (p) { p.put_VerticalTextAlign(Asc.c_oAscVAlign[name]); }); },
    paraDirection: function (name) { imgApply(function (p) { p.put_Vert(Asc.c_oAscVertDrawingText[name]); }); },
    continueNumbering: function () { api.asc_ContinueNumbering(); },
    restartNumbering: function (start) { api.asc_RestartNumbering(start); },
    ignoreSpell: function (all) { if (state.spell) api.asc_ignoreMisspelledWord(state.spell, !!all); },
    replaceSpell: function (word) { if (state.spell) api.asc_replaceMisspelledWord(word, state.spell); },
    addToDictionary: function () { if (state.spell) api.asc_spellCheckAddToDictionary(state.spell); },
    setLanguage: function (id) { api.put_TextPrLang(id); },
    imgRotate: function (value) { imgApply(function (p) { p.asc_putRotAdd(((value === 1 ? 90 : 270) * Math.PI) / 180); }); },
    imgFlip: function (value) { imgApply(function (p) { if (value === 1) p.asc_putFlipHInvert(true); else p.asc_putFlipVInvert(true); }); },
    imgCrop: function (on) { if (on) api.asc_startEditCrop(); else api.asc_endEditCrop(); },
    imgCropFill: function () { api.asc_cropFill(); },
    imgCropFit: function () { api.asc_cropFit(); },
    imgResetCrop: function () { imgApply(function (p) { p.put_ResetCrop(true); }); },
    imgAlign: function (value) {
      var to = api.asc_getSelectedDrawingObjectsCount() < 2 ? Asc.c_oAscObjectsAlignType.Margin : Asc.c_oAscObjectsAlignType.Selected;
      if (typeof value === 'string') api.put_ShapesAlign(Asc.c_oAscAlignShapeType[value], to);
      else if (value === 6) api.DistributeHorizontally(to);
      else api.DistributeVertically(to);
    },
    imgMerge: function (kind) { api.asc_mergeSelectedShapes(kind); },
    imgArrange: function (name) { imgApply(function (p) { p.put_ChangeLevel(Asc.c_oAscChangeLevel[name]); }); },
    imgGroup: function (value) { imgApply(function (p) { p.put_Group(value); }); },
    imgWrapPolygon: function () { api.StartChangeWrapPolygon(); },
    imgWrap: function (name) {
      var type = Asc.c_oAscWrapStyle2[name];
      var original = selected().filter(function (e) { return e.get_ObjectType() === T.Image; })[0];
      var value = original && original.get_ObjectValue();
      imgApply(function (p) {
        p.put_WrappingStyle(type);
        if (value && value.get_WrappingStyle() === Asc.c_oAscWrapStyle2.Inline && type !== Asc.c_oAscWrapStyle2.Inline) {
          p.put_PositionH(new Asc.CImagePositionH());
          p.get_PositionH().put_UseAlign(false);
          p.get_PositionH().put_RelativeFrom(Asc.c_oAscRelativeFromH.Column);
          p.get_PositionH().put_Value(value.get_Value_X(Asc.c_oAscRelativeFromH.Column));
          p.put_PositionV(new Asc.CImagePositionV());
          p.get_PositionV().put_UseAlign(false);
          p.get_PositionV().put_RelativeFrom(Asc.c_oAscRelativeFromV.Paragraph);
          p.get_PositionV().put_Value(value.get_Value_Y(Asc.c_oAscRelativeFromV.Paragraph));
        }
      });
    },
    imgOriginalSize: function () {
      var size = api.asc_getCropOriginalImageSize();
      imgApply(function (p) {
        p.put_Width(size.get_ImageWidth());
        p.put_Height(size.get_ImageHeight());
        p.put_Rot(0);
      });
    },
    imgEditPoints: function () { api.asc_editPointsGeometry(); },
    imgConvert: function () { api.asc_convertImageToShapes(); },
    saveAsPicture: function () { api.asc_SaveDrawingAsPicture(); },
    tableSelect: function (value) { [api.selectRow, api.selectColumn, api.selectCell, api.selectTable][value].call(api); },
    tableInsert: function (value) { [api.addColumnLeft, api.addColumnRight, api.addRowAbove, api.addRowBelow][value].call(api); },
    tableDelete: function (value) { [api.remRow, api.remColumn, api.remTable][value].call(api); },
    tableMerge: function () { api.MergeCells(); },
    tableDistribute: function (cols) { api.asc_DistributeTableCells(!!cols); },
    tableCellVAlign: function (name) { tableApply(function (p) { p.put_CellsVAlign(Asc.c_oAscVertAlignJc[name]); }); },
    tableDirection: function (name) { tableApply(function (p) { p.put_CellsTextDirection(Asc.c_oAscCellTextDirection[name]); }); },
    gotoHeaderFooter: function (payload) {
      if (payload.header) api.GoToHeader(payload.pageNum);
      else api.GoToFooter(payload.pageNum);
    },
    equationInputType: function (name) { api.asc_SetMathInputType(Asc.c_oAscMathInputType[name]); },
    equationConvert: function (payload) { api.asc_ConvertMathView(payload.linear, payload.all); },
    equationDisplay: function (inline) { api.asc_ConvertMathDisplayMode(!!inline); },
    zoomIn: function () { api.zoomIn(); },
    zoomOut: function () { api.zoomOut(); },
    zoom100: function () { api.zoom(100); },
    save: function () { api.asc_Save(false); },
  };

  host.commands.contextAction = function (name, payload) {
    if (!Object.prototype.hasOwnProperty.call(actions, name)) throw new Error('Unknown context action ' + name);
    return actions[name](payload);
  };

  var MATH_CLASSES = {
    Accent: 'CMathMenuAccent', BorderBox: 'CMathMenuBorderBox', Box: 'CMathMenuBox', Bar: 'CMathMenuBar', Script: 'CMathMenuScript',
    Fraction: 'CMathMenuFraction', Limit: 'CMathMenuLimit', Matrix: 'CMathMenuMatrix', EqArray: 'CMathMenuEqArray', LargeOperator: 'CMathMenuNary',
    Delimiter: 'CMathMenuDelimiter', GroupChar: 'CMathMenuGroupCharacter', Radical: 'CMathMenuRadical', Common: 'CMathMenuBase',
  };

  var MATH_ACTION = /^(put|remove|insert|delete|increase|decrease|align)_[A-Za-z]+$/;

  host.commands.contextEquationMenu = function (equation) {
    var kind = Object.keys(Asc.c_oAscMathInterfaceType).filter(function (key) {
      return Asc.c_oAscMathInterfaceType[key] === equation.type;
    })[0];
    var Class = window[MATH_CLASSES[kind]];
    if (!Class) throw new Error('No math menu class for type ' + equation.type);
    var object = new Class();
    if (!MATH_ACTION.test(String(equation.callback)) || typeof object[equation.callback] !== 'function') {
      throw new Error('Unknown math menu action ' + equation.callback);
    }
    object[equation.callback](equation.value);
    api.asc_SetMathProps(object);
  };

  var languages = null;
  api.asc_registerCallback('asc_onSpellCheckInit', function (list) {
    languages = list;
  });
  host.commands.contextSpellLanguages = function () {
    var ids = (languages || []).map(Number);
    var byId = {};
    var map = Asc.g_oLcidNameToIdMap || {};
    Object.keys(map).forEach(function (name) {
      byId[map[name]] = name;
    });
    return ids.map(function (id) {
      return {id: id, tag: byId[id] || String(id)};
    });
  };

  function selectionSummary() {
    var elements = selected();
    var summary = {kind: 'none', locked: false, inField: false, inTable: false, link: null, canComment: api.can_AddQuotedComment() !== false, canCopy: api.can_CopyCut()};
    var image = false;
    var paragraph = null;
    elements.forEach(function (element) {
      var type = element.get_ObjectType();
      var value = element.get_ObjectValue();
      if (type === T.Image) image = value;
      else if (type === T.Paragraph) paragraph = value;
      else if (type === T.Table) summary.inTable = true;
      else if (type === T.Hyperlink && !summary.link) {
        summary.link = {value: value.get_Value(), tooltip: value.get_ToolTip(), text: value.get_Text()};
        state.hyper = {value: value};
      }
    });
    var drawingLink = image && host.commands.docsDrawingLink ? host.commands.docsDrawingLink() : null;
    if (drawingLink) summary.link = drawingLink;
    summary.locked = !!((image && image.get_Locked()) || (paragraph && paragraph.get_Locked()));
    if (image && !(image.get_ChartProperties() || image.get_ShapeProperties())) summary.kind = 'image';
    else if (image && image.get_ChartProperties()) summary.kind = 'chart';
    else if (image) summary.kind = 'shape';
    else if (api.can_CopyCut()) summary.kind = 'text';
    return summary;
  }

  var caretRect = null;
  var pointerAnchor = null;
  var DRAWING_KINDS = {image: true, shape: true, chart: true};
  var HANDLE_REACH = 6;
  var ROTATE_DISTANCE = 25;
  var SCROLL_SLACK = 1.5;
  var geometry = {logic: undefined, convert: undefined, extents: null};

  function logicDocument() {
    if (geometry.logic === undefined) {
      var match = /var [\w$]+=this\.([\w$]+)\(\)/.exec(String(api.asc_GetContentControlBoundingRect));
      geometry.logic = match ? match[1] : null;
    }
    return geometry.logic ? api[geometry.logic]() : null;
  }

  function converter() {
    if (geometry.convert === undefined) {
      var source = String(api.asc_GetContentControlBoundingRect);
      var match = /([\w$]+)\.([\w$]+)\(\)\.([\w$]+)\([\w$]+\+[\w$]+,[\w$]+\+[\w$]+,[\w$]+\.[\w$]+\);return\[[\w$]+\.([\w$]+),[\w$]+\.([\w$]+)/.exec(source);
      geometry.convert = match ? {drawing: match[2], convert: match[3], x: match[4], y: match[5]} : null;
    }
    return geometry.convert;
  }

  function graphicOf(drawing) {
    var found = null;
    Object.keys(drawing).some(function (key) {
      var value = drawing[key];
      if (value && typeof value === 'object' && value.transform && typeof value.transform === 'object' && value.parent) found = value;
      return found;
    });
    return found;
  }

  function extentKeys(drawing, graphic) {
    if (geometry.extents) return geometry.extents;
    var width = drawing.GetWidth() / 36000;
    var height = drawing.GetHeight() / 36000;
    var near = function (value, skip) {
      return Object.keys(graphic).filter(function (key) {
        return key !== 'x' && key !== 'y' && key !== skip && typeof graphic[key] === 'number' && Math.abs(graphic[key] - value) < 0.05;
      })[0];
    };
    var w = near(width);
    var h = w && near(height, w);
    if (w && h) geometry.extents = {w: w, h: h};
    return geometry.extents;
  }

  function pageOf(drawing, graphic) {
    var holder = graphic.parent;
    var keys = Object.keys(holder);
    var at = keys.findIndex(function (key) {
      return holder[key] === graphic;
    });
    var page = at >= 0 ? holder[keys[at + 9]] : undefined;
    if (Number.isInteger(page) && page >= 0 && page < api.getCountPages()) return function () {
      return holder[keys[at + 9]];
    };
    var start = drawing.GetParentParagraph().GetRange().GetStartPage();
    return function () {
      return start;
    };
  }

  function selectedDrawings(kind) {
    var list = [];
    try {
      api.getJsApi().GetDocument().GetSelectedDrawings().forEach(function (drawing) {
        var graphic = graphicOf(drawing);
        var extents = graphic && extentKeys(drawing, graphic);
        if (extents) list.push({graphic: graphic, page: pageOf(drawing, graphic), extents: extents, rotates: kind !== 'chart'});
      });
    } catch (error) {
      return [];
    }
    return list;
  }

  function union(a, b) {
    return a ? {left: Math.min(a.left, b.left), top: Math.min(a.top, b.top), right: Math.max(a.right, b.right), bottom: Math.max(a.bottom, b.bottom)} : b;
  }

  function drawingBounds(entries) {
    var conv = converter();
    var logic = logicDocument();
    if (!conv || !logic || !entries.length) return null;
    var drawing = logic[conv.drawing]();
    var editor = document.getElementById('editor_sdk').getBoundingClientRect();
    var box = null;
    var reach = null;
    entries.forEach(function (entry) {
      var matrix = entry.graphic.transform;
      var keys = Object.keys(matrix);
      var page = entry.page();
      var width = entry.graphic[entry.extents.w];
      var height = entry.graphic[entry.extents.h];
      var at = function (x, y) {
        var point = drawing[conv.convert](matrix[keys[0]] * x + matrix[keys[2]] * y + matrix[keys[4]], matrix[keys[1]] * x + matrix[keys[3]] * y + matrix[keys[5]], page);
        return [point[conv.x] + editor.left, point[conv.y] + editor.top];
      };
      var corners = [at(0, 0), at(width, 0), at(0, height), at(width, height)];
      var own = null;
      corners.forEach(function (point) {
        own = union(own, {left: point[0], top: point[1], right: point[0], bottom: point[1]});
      });
      var handles = {left: own.left - HANDLE_REACH, top: own.top - HANDLE_REACH, right: own.right + HANDLE_REACH, bottom: own.bottom + HANDLE_REACH};
      if (entry.rotates && height > 0) {
        var scale = Math.hypot(corners[2][0] - corners[0][0], corners[2][1] - corners[0][1]) / height;
        var handle = at(width / 2, -ROTATE_DISTANCE / scale);
        handles = union(handles, {left: handle[0] - HANDLE_REACH, top: handle[1] - HANDLE_REACH, right: handle[0] + HANDLE_REACH, bottom: handle[1] + HANDLE_REACH});
      }
      box = union(box, own);
      reach = union(reach, handles);
    });
    return {box: box, reach: reach};
  }

  function caretBox() {
    var caret = document.getElementById('id_target_cursor');
    if (caret && caret.style.display !== 'none') {
      var box = caret.getBoundingClientRect();
      if (box.width || box.height) caretRect = {left: box.left, top: box.top, right: box.right, bottom: box.bottom, collapsed: true};
    }
    return caretRect;
  }

  function textRect(summary) {
    var editor = (document.getElementById('id_main_view') || document.getElementById('editor_sdk')).getBoundingClientRect();
    var points = null;
    try {
      points = api.asc_GetSelectionBounds();
    } catch (error) {
    }
    var valid = points && points[0] && points.some(function (p) { return p[0] !== 0 || p[1] !== 0; });
    if (!valid) {
      if (summary && (summary.kind === 'image' || summary.kind === 'shape' || summary.kind === 'chart')) return pointerAnchor;
      return caretBox();
    }
    var xs = points.map(function (p) { return p[0]; });
    var ys = points.map(function (p) { return p[1]; });
    var left = Math.min.apply(null, xs) + editor.left;
    var right = Math.max.apply(null, xs) + editor.left;
    var top = Math.min.apply(null, ys) + editor.top;
    var bottom = Math.max.apply(null, ys) + editor.top;
    var collapsed = right - left < 1;
    var wash = !collapsed && window.DocsLook && window.DocsLook.selectionWash ? window.DocsLook.selectionWash() : null;
    if (wash && wash.left < right && wash.right > left && wash.top < bottom && wash.bottom > top) {
      top = Math.min(top, wash.top);
      bottom = Math.max(bottom, wash.bottom);
    }
    return {left: left, top: top, right: right, bottom: bottom, collapsed: collapsed};
  }

  var anchor = {summary: null, drawings: [], frame: 0, frameTime: 0, pending: false, sent: null};

  function anchorOf(summary) {
    var bounds = summary && DRAWING_KINDS[summary.kind] ? drawingBounds(anchor.drawings) : null;
    if (bounds) return bounds;
    var rect = textRect(summary);
    return rect && {box: rect, reach: rect};
  }

  function rectOf(found) {
    return found && {left: found.box.left, top: found.box.top, right: found.box.right, bottom: found.box.bottom, collapsed: !!found.box.collapsed};
  }

  function currentRect(summary) {
    return rectOf(anchorOf(summary));
  }

  function trackable(summary) {
    return !!summary && !!summary.rect && (!!DRAWING_KINDS[summary.kind] || summary.kind === 'text' || summary.inTable || !!summary.link);
  }

  function viewRect() {
    var view = (document.getElementById('id_main_view') || document.getElementById('editor_sdk')).getBoundingClientRect();
    return {left: view.left, top: view.top, right: view.right, bottom: view.bottom};
  }

  function sameBox(a, b) {
    return Math.abs(a.left - b.left) < 0.5 && Math.abs(a.top - b.top) < 0.5 && Math.abs(a.right - b.right) < 0.5 && Math.abs(a.bottom - b.bottom) < 0.5;
  }

  function scrollNow() {
    var engine = window.DocsLook && window.DocsLook.scrollEngine();
    return engine && engine.vertical ? engine.vertical[engine.current] : null;
  }

  function anchorPayload(found, view, at) {
    return {box: found.box, reach: found.reach, view: view, time: at, scroll: scrollNow()};
  }

  function shiftedBy(rect, dy) {
    return {left: rect.left, top: rect.top + dy, right: rect.right, bottom: rect.bottom + dy};
  }

  function nearBox(a, b) {
    return Math.abs(a.left - b.left) < SCROLL_SLACK && Math.abs(a.top - b.top) < SCROLL_SLACK && Math.abs(a.right - b.right) < SCROLL_SLACK && Math.abs(a.bottom - b.bottom) < SCROLL_SLACK;
  }

  function onlyScrolled(found, view, last, scroll) {
    if (!found || !last || last.scroll === null || scroll === null) return false;
    var dy = last.scroll - scroll;
    return nearBox(found.box, shiftedBy(last.box, dy)) && nearBox(found.reach, shiftedBy(last.reach, dy)) && sameBox(view, last.view);
  }

  function measureAnchor() {
    anchor.pending = false;
    if (state.typing || state.dragging) return;
    var found = trackable(anchor.summary) ? anchorOf(anchor.summary) : null;
    var last = anchor.sent;
    var view = viewRect();
    var moved = found ? !(last && sameBox(found.box, last.box) && sameBox(found.reach, last.reach) && sameBox(view, last.view)) : !!last;
    if (moved && !onlyScrolled(found, view, last, scrollNow())) {
      anchor.sent = found ? anchorPayload(found, view, performance.timeOrigin + anchor.frameTime) : null;
      send('docs:selection-anchor', anchor.sent);
    }
  }

  function trackAnchor(time) {
    anchor.frame = 0;
    anchor.frameTime = time;
    if (!anchor.summary) return;
    if (!anchor.pending) {
      anchor.pending = true;
      setTimeout(measureAnchor, 0);
    }
    anchor.frame = requestAnimationFrame(trackAnchor);
  }

  function wakeAnchor() {
    if (anchor.summary && !anchor.frame) anchor.frame = requestAnimationFrame(trackAnchor);
  }

  var selectionQueued = false;
  var selectionKey = null;
  function pushSelection() {
    if (selectionQueued) return;
    selectionQueued = true;
    requestAnimationFrame(function (time) {
      selectionQueued = false;
      try {
        var summary = selectionSummary();
        anchor.drawings = DRAWING_KINDS[summary.kind] ? selectedDrawings(summary.kind) : [];
        var found = anchorOf(summary);
        summary.rect = rectOf(found);
        summary.dragging = state.dragging;
        summary.typing = state.typing;
        anchor.summary = trackable(summary) ? summary : null;
        var key = JSON.stringify(Object.assign({}, summary, {rect: summary.rect && summary.rect.collapsed, anchor: !!anchor.summary}));
        if (key !== selectionKey) {
          selectionKey = key;
          summary.anchor = anchor.summary ? anchorPayload(found, viewRect(), performance.timeOrigin + time) : null;
          send('docs:selection', summary);
        }
        wakeAnchor();
      } catch (error) {
      }
    });
  }

  ['asc_onFocusObject', 'asc_onSelectionEnd', 'asc_onZoomChange', 'asc_onCountPages'].forEach(function (name) {
    api.asc_registerCallback(name, pushSelection);
  });
  window.addEventListener('resize', pushSelection);

  host.commands.contextSelectionRect = function () {
    var summary = selectionSummary();
    if (DRAWING_KINDS[summary.kind]) anchor.drawings = selectedDrawings(summary.kind);
    var found = anchorOf(summary);
    summary.rect = rectOf(found);
    summary.anchor = found ? anchorPayload(found, viewRect(), performance.timeOrigin + performance.now()) : null;
    return summary;
  };

  ['asc_onUpdateScrolls', 'asc_onZoomChange'].forEach(function (name) {
    api.asc_registerCallback(name, function () {
      pointerAnchor = null;
    });
  });

  window.addEventListener('pointerdown', function () {
    state.dragging = true;
    pushSelection();
  }, true);
  window.addEventListener('pointerup', function (event) {
    state.dragging = false;
    pointerAnchor = {left: event.clientX, top: event.clientY, right: event.clientX, bottom: event.clientY, collapsed: true};
    pushSelection();
  }, true);

  var screenTip = {};
  var participants = {};

  api.asc_registerCallback('asc_onAuthParticipantsChanged', function (users) {
    participants = {};
    Object.keys(users || {}).forEach(function (key) {
      var user = users[key];
      participants[user.asc_getIdOriginal ? user.asc_getIdOriginal() : user.asc_getId()] = user.asc_getUserName();
    });
  });

  function sendTip(tip) {
    var key = tip ? [tip.kind, tip.text, Math.round(tip.x), Math.round(tip.y)].join('|') : '';
    if (key === screenTip.key) return;
    screenTip.key = key;
    send('docs:screen-tip', tip);
  }

  function offsetTip(data) {
    var editor = document.getElementById('editor_sdk').getBoundingClientRect();
    return {x: data.get_X() + editor.left, y: data.get_Y() + editor.top};
  }

  var moved = null;
  api.asc_registerCallback('asc_onMouseMoveStart', function () {
    moved = [];
  });
  api.asc_registerCallback('asc_onMouseMove', function (data) {
    if (data) (moved = moved || []).push(data);
  });
  api.asc_registerCallback('asc_onMouseMoveEnd', function () {
    var tip = null;
    (moved || []).forEach(function (data) {
      var type = data.get_Type();
      var position = offsetTip(data);
      if (type === MoveData.Hyperlink) {
        var link = data.get_Hyperlink();
        if (link) {
          var text = link.get_ToolTip() || link.get_Value();
          tip = Object.assign(position, {kind: 'hyperlink', text: text.length > 256 ? text.slice(0, 256) + '...' : text, value: link.get_Value()});
        }
      } else if (type === MoveData.Footnote) {
        var note = data.get_FootnoteText();
        tip = Object.assign(position, {kind: 'footnote', text: note.length > 1000 ? note.slice(0, 1000) + '...' : note});
      } else if (type === MoveData.Form) {
        var help = data.get_FormHelpText();
        tip = Object.assign(position, {kind: 'form', text: help.length > 1000 ? help.slice(0, 1000) + '...' : help});
      } else if (type === MoveData.Placeholder) {
        tip = Object.assign(position, {kind: data.get_PlaceholderType() === AscCommon.PlaceholderButtonType.ImageUrl ? 'placeholder-url' : 'placeholder-image', text: ''});
      } else if (type === MoveData.LockedObject) {
        tip = Object.assign(position, {kind: 'locked', text: participants[data.get_UserId()] || data.get_UserId(), objectType: data.get_LockedObjectType()});
      }
    });
    moved = null;
    sendTip(tip);
  });

  api.asc_registerCallback('asc_onHyperlinkClick', function (url) {
    if (!url) return;
    var type = api.asc_getUrlType(url);
    send('docs:hyperlink-click', {url: url, safe: type === AscCommon.c_oAscUrlType.Http || type === AscCommon.c_oAscUrlType.Email});
  });

  var S = Asc.c_oAscDocumentShortcutType;
  var FORWARDED = {};
  FORWARDED[S.OpenCommentsPanel] = 'comments-panel';
  FORWARDED[S.OpenCommentField] = 'add-comment';
  FORWARDED[S.OpenChatPanel] = 'chat';
  FORWARDED[S.OpenHelpMenu] = 'help';
  FORWARDED[S.SaveAs] = 'save-as';

  var forwardTable = null;
  function shortcutMatches() {
    if (forwardTable) return forwardTable;
    forwardTable = [];
    Object.keys(FORWARDED).forEach(function (type) {
      (Asc.c_oAscDefaultShortcuts[type] || []).forEach(function (shortcut) {
        forwardTable.push({
          id: FORWARDED[type],
          keyCode: shortcut.asc_GetKeyCode(),
          ctrl: !!shortcut.asc_IsCtrl(),
          shift: !!shortcut.asc_IsShift(),
          alt: !!shortcut.asc_IsAlt(),
          cmd: !!shortcut.asc_IsCommand(),
        });
      });
    });
    return forwardTable;
  }

  function isEditorTarget(target) {
    return !target || target === document.body || target.id === 'area_id' || (target.closest && target.closest('#editor_sdk'));
  }

  window.addEventListener('keydown', function (event) {
    state.typing = event.key.length === 1 && !event.ctrlKey && !event.metaKey;
    if (state.typing) {
      window.clearTimeout(state.typingTimer);
      state.typingTimer = window.setTimeout(function () {
        state.typing = false;
        pushSelection();
      }, 800);
      pushSelection();
    }
    if (!isEditorTarget(event.target)) return;
    var hit = shortcutMatches().filter(function (entry) {
      return entry.keyCode === event.keyCode && entry.ctrl === event.ctrlKey && entry.shift === event.shiftKey && entry.alt === event.altKey && entry.cmd === event.metaKey;
    })[0];
    var id = hit && hit.id;
    if (!id && event.ctrlKey && event.altKey && !event.shiftKey && !event.metaKey && event.keyCode === 77) id = 'add-comment';
    if (!id && event.altKey && !event.ctrlKey && !event.metaKey && event.key === '/') id = 'search-menus';
    if (id) {
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      post({type: 'shortcut', id: id});
      return;
    }
    if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.keyCode === 68) event.preventDefault();
  }, true);

  api.asc_registerCallback('asc_onDialogAddHyperlink', function () {
    post({type: 'shortcut', id: 'hyperlink'});
  });
  api.asc_registerCallback('asc_onPrint', function () {
    post({type: 'shortcut', id: 'print'});
  });

  host.commands.contextOpenMenuAtCaret = function () {
    var rect = currentRect();
    var editor = document.getElementById('editor_sdk').getBoundingClientRect();
    var caretEvent = {
      get_X: function () { return rect ? rect.left - editor.left : editor.width / 2; },
      get_Y: function () { return rect ? rect.bottom - editor.top : editor.height / 2; },
      get_Type: function () { return Asc.c_oAscContextMenuTypes.Common; },
    };
    try {
      send('docs:context-menu', buildMenu(caretEvent));
    } catch (error) {
      console.error('Context menu build failed', error);
    }
  };
})();
