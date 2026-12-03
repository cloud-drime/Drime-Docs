/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: references area
 * commands of the document editor.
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

  function asColor(rgb) {
    return new Asc.asc_CColor(rgb[0], rgb[1], rgb[2]);
  }

  function fromColor(color) {
    return color ? [color.get_r(), color.get_g(), color.get_b()] : null;
  }

  var offscreen;

  function paintTarget(id, width, height) {
    if (!offscreen) {
      offscreen = document.createElement('div');
      offscreen.style.cssText = 'position:fixed;left:-20000px;top:0;visibility:hidden;';
      document.body.appendChild(offscreen);
    }
    var el = document.getElementById(id);
    if (!el) {
      el = document.createElement('div');
      el.id = id;
      el.style.cssText = 'width:' + width + 'px;height:' + height + 'px;';
      offscreen.appendChild(el);
    }
    return el;
  }

  function canvasData(el) {
    var canvas = el.querySelector('canvas');
    if (!canvas) return null;
    return {url: canvas.toDataURL('image/png'), width: canvas.width, height: canvas.height};
  }

  function plainDatePr(pr) {
    return pr
      ? {format: pr.get_DateFormat(), lang: pr.get_LangId(), fullDate: toMs(pr.get_FullDate()), text: pr.get_String()}
      : null;
  }

  function toMs(value) {
    if (value == null || value === '') return null;
    var date = value instanceof Date ? value : new Date(value);
    return isNaN(date.getTime()) ? null : date.getTime();
  }

  function plainList(pr) {
    if (!pr) return null;
    var items = [];
    for (var i = 0; i < pr.get_ItemsCount(); i++) {
      items.push({name: pr.get_ItemDisplayText(i), value: pr.get_ItemValue(i)});
    }
    return items;
  }

  function plainControl(pr) {
    if (!pr) return null;
    var type = pr.get_SpecificType();
    var form = pr.get_FormPr && pr.get_FormPr();
    var text = pr.get_TextFormPr && pr.get_TextFormPr();
    var picture = pr.get_PictureFormPr && pr.get_PictureFormPr();
    var check = pr.get_CheckBoxPr && pr.get_CheckBoxPr();
    var C = Asc.c_oAscContentControlSpecificType;
    var lock = pr.get_Lock();
    var out = {
      id: pr.get_InternalId(),
      alias: pr.get_Alias() || '',
      tag: pr.get_Tag() || '',
      placeholder: pr.get_PlaceholderText() || '',
      appearance: pr.get_Appearance(),
      color: fromColor(pr.get_Color()),
      lock: lock === undefined ? Asc.c_oAscSdtLockType.Unlocked : lock,
      temporary: !!pr.get_Temporary(),
      specificType: type,
      levelType: pr.get_ContentControlType(),
      complex: !!pr.get_ComplexFormPr(),
      signature: !!(pr.is_Signature && pr.is_Signature()),
      newKey: pr.get_NewKey ? pr.get_NewKey() : '',
      list: type === C.ComboBox ? plainList(pr.get_ComboBoxPr()) : type === C.DropDownList ? plainList(pr.get_DropDownListPr()) : null,
      date: type === C.DateTime ? plainDatePr(pr.get_DateTimePr()) : null,
      checkbox: check
        ? {
            checked: !!check.get_Checked(),
            checkedSymbol: check.get_CheckedSymbol(),
            checkedFont: check.get_CheckedFont(),
            uncheckedSymbol: check.get_UncheckedSymbol(),
            uncheckedFont: check.get_UncheckedFont(),
            groupKey: check.get_GroupKey(),
            choiceName: check.get_ChoiceName ? check.get_ChoiceName() : undefined,
            label: check.get_Label ? check.get_Label() : undefined,
          }
        : null,
      form: null,
      text: null,
      picture: null,
    };
    if (form) {
      var border = form.get_Border && form.get_Border();
      var shd = form.get_Shd && form.get_Shd();
      out.form = {
        key: form.get_Key() || '',
        label: form.get_Label() || '',
        helpText: form.get_HelpText() || '',
        required: !!form.get_Required(),
        fixed: !!(form.get_Fixed && form.get_Fixed()),
        role: form.get_Role() || '',
        spellCheck: !!(form.get_SpellCheck && form.get_SpellCheck()),
        border: border ? fromColor(border.get_Color()) : null,
        shd: shd ? fromColor(shd.get_Color()) : null,
      };
      out.formKeys = api.asc_GetFormKeysByType(type) || [];
      if (type === C.CheckBox) out.groupKeys = api.asc_GetRadioButtonGroupKeys() || [];
      var countKey = check && typeof check.get_GroupKey() === 'string' ? check.get_GroupKey() : out.form.key;
      out.connected = countKey ? api.asc_GetFormsCountByKey(countKey) : 0;
      out.value = api.asc_GetFormValue(out.id);
    }
    if (text) {
      out.text = {
        maxChars: text.get_MaxCharacters(),
        comb: !!text.get_Comb(),
        width: text.get_Width(),
        widthRule: text.get_WidthRule ? text.get_WidthRule() : undefined,
        placeholderSymbol: text.get_PlaceHolderSymbol(),
        placeholderFont: text.get_PlaceHolderFont(),
        multiLine: !!text.get_MultiLine(),
        autoFit: !!text.get_AutoFit(),
        formatType: text.get_FormatType(),
        mask: text.get_MaskFormat() || '',
        regExp: text.get_RegExpFormat() || '',
        symbols: text.get_FormatSymbols() || '',
        autoWidth: api.asc_GetTextFormAutoWidth ? api.asc_GetTextFormAutoWidth() : undefined,
      };
    }
    if (picture) {
      out.picture = {
        scaleFlag: picture.get_ScaleFlag(),
        aspect: !!picture.get_ConstantProportions(),
        respectBorders: !!picture.get_RespectBorders(),
        shiftX: picture.get_ShiftX(),
        shiftY: picture.get_ShiftY(),
      };
    }
    return out;
  }

  function inOneAction(body) {
    host.pendingAction = body;
    try {
      return api.native_callCommand('function(){return DocsBridge.pendingAction();}', '{}');
    } finally {
      host.pendingAction = null;
    }
  }

  function builderDocument() {
    return api.getJsApi().GetDocument();
  }

  var canAddHyperlink = true;
  var protection = null;
  var lastObjects = null;
  var stateQueued = false;

  function pushState() {
    if (stateQueued) return;
    stateQueued = true;
    requestAnimationFrame(function () {
      stateQueued = false;
      if (lastObjects) emit('docs:refs:state', buildState(lastObjects));
    });
  }

  function buildState(objects) {
    var T = Asc.c_oAscTypeSelectElement;
    var s = {
      paragraphLocked: false,
      headerLocked: false,
      imageLocked: false,
      inHeader: false,
      inEquation: false,
      inImage: false,
      inImageInline: false,
      inTable: false,
      inPara: false,
      objectType: null,
      hyperlink: null,
      canAddHyperlink: canAddHyperlink || selectionSpansParagraphs(),
    };
    var para = null;
    (objects || []).forEach(function (object) {
      var type = object.get_ObjectType();
      var value = object.get_ObjectValue();
      if (type === T.Paragraph) {
        s.paragraphLocked = !!value.get_Locked();
        para = value;
        s.inPara = true;
      } else if (type === T.Header) {
        s.headerLocked = !!value.get_Locked();
        s.inHeader = true;
      } else if (type === T.Image) {
        s.inImage = true;
        s.inImageInline = value.get_WrappingStyle() === Asc.c_oAscWrapStyle2.Inline;
        s.imageLocked = !!value.get_Locked();
        s.objectType = type;
      } else if (type === T.Math) {
        s.inEquation = true;
        s.objectType = type;
      } else if (type === T.Table) {
        s.inTable = true;
        s.objectType = type;
      } else if (type === T.Hyperlink) {
        s.hyperlink = {value: value.get_Value() || '', bookmark: value.get_Bookmark() || '', tooltip: value.get_ToolTip() || '', text: value.get_Text()};
      }
    });
    s.richDelLock = para ? !para.can_DeleteBlockContentControl() : false;
    s.richEditLock = para ? !para.can_EditBlockContentControl() : false;
    s.plainDelLock = para ? !para.can_DeleteInlineContentControl() : false;
    s.plainEditLock = para ? !para.can_EditInlineContentControl() : false;

    var inControl = !!api.asc_IsContentControl();
    var control = inControl ? api.asc_GetContentControlProperties() : null;
    s.inControl = inControl;
    s.control = plainControl(control);
    s.controlPlain = !!control && control.get_ContentControlType() === Asc.c_oAscSdtLevelType.Inline;
    var lock = control ? control.get_Lock() : Asc.c_oAscSdtLockType.Unlocked;
    if (lock === undefined) lock = Asc.c_oAscSdtLockType.Unlocked;
    s.lockType = lock;
    s.contentLocked = lock === Asc.c_oAscSdtLockType.SdtContentLocked || lock === Asc.c_oAscSdtLockType.ContentLocked;
    s.isForm = !!(control && control.get_FormPr());
    s.simpleInsideComplex = !!api.asc_GetCurrentComplexForm() && !(control && control.get_ComplexFormPr());
    s.cantUpdateTOF = !api.asc_CanUpdateTablesOfFigures();
    s.inFootnote = !!api.asc_IsCursorInFootnote();
    s.inEndnote = !!api.asc_IsCursorInEndnote();
    s.tocPr = !!api.asc_GetTableOfContentsPr(false);
    s.protection = protection;
    return s;
  }

  function readProtection() {
    var pr = api.asc_getDocumentProtection();
    var E = Asc.c_oAscEDocProtect;
    var type = pr ? pr.asc_getEditType() : E.None;
    return type === E.None
      ? null
      : {
          readOnly: type === E.ReadOnly,
          forms: type === E.Forms,
          comments: type === E.Comments,
          review: type === E.TrackedChanges,
        };
  }

  function refreshProtection() {
    try {
      protection = readProtection();
    } catch (e) {
      protection = null;
    }
  }

  api.asc_registerCallback('asc_onFocusObject', function (objects) {
    lastObjects = objects;
    pushState();
  });
  api.asc_registerCallback('asc_onCanAddHyperlink', function (value) {
    canAddHyperlink = !!value;
    pushState();
  });
  api.asc_registerCallback('asc_onChangeDocumentProtection', function () {
    refreshProtection();
    pushState();
  });

  function sdtGlobal() {
    var show = api.asc_GetGlobalContentControlShowHighlight();
    var color = show ? api.asc_GetGlobalContentControlHighlightColor() : null;
    emit('docs:refs:sdt-global', {show: !!show, color: fromColor(color)});
  }
  api.asc_registerCallback('asc_onChangeSdtGlobalSettings', sdtGlobal);
  api.asc_registerCallback('asc_onUpdateOFormRoles', function (roles) {
    emit('docs:refs:roles', (roles || oform().asc_getAllRoles()).map(plainRole));
  });
  api.asc_registerCallback('asc_onDocumentContentReady', function () {
    refreshProtection();
    sdtGlobal();
    emit('docs:refs:roles', oform() ? oform().asc_getAllRoles().map(plainRole) : []);
  });

  var lastActionPr = null;

  api.asc_registerCallback('asc_onShowContentControlsActions', function (obj, x, y) {
    lastActionPr = obj && obj.pr && obj.pr.get_InternalId ? obj.pr : null;
    emit('docs:refs:control-action', {
      type: obj.type,
      button: obj.button,
      x: x,
      y: y,
      control: plainControl(lastActionPr),
    });
  });
  api.asc_registerCallback('asc_onHideContentControlsActions', function () {
    emit('docs:refs:control-action', null);
  });

  commands.refsUncheckControlButtons = function () {
    api.asc_UncheckContentControlButtons();
  };

  var linkOriginal = null;
  var linkAnchors = [];

  function selectionSpansParagraphs() {
    if (canAddHyperlink) return false;
    var text = api.pluginMethod_GetSelectedText({Numbering: false, Math: false, ParaSeparator: '\n', TableCellSeparator: '\n', TableRowSeparator: '\n'}) || '';
    return /\S/.test(text) && text.indexOf('\n') >= 0;
  }

  commands.refsCanLinkEach = selectionSpansParagraphs;

  function linkEachParagraph(props) {
    var range = builderDocument().GetRangeBySelect();
    if (!range) return 0;
    var parts = range
      .GetAllParagraphs()
      .map(function (paragraph) {
        return range.IntersectWith(paragraph.GetRange());
      })
      .filter(function (part) {
        return part && /\S/.test(part.GetText());
      });
    var linked = 0;
    parts.forEach(function (part) {
      part.Select();
      if (api.can_AddHyperlink() === false) return;
      api.add_Hyperlink(props);
      linked += 1;
    });
    range.Select();
    return linked;
  }

  function linkAnchorList() {
    var raw = api.asc_GetHyperlinkAnchors() || [];
    var AN = Asc.c_oAscHyperlinkAnchor;
    linkAnchors = raw;
    return raw.map(function (anchor, index) {
      var type = anchor.asc_GetType();
      return type === AN.Heading
        ? {index: index, type: 'heading', level: anchor.asc_GetHeadingLevel() + 1, name: anchor.asc_GetHeadingText()}
        : {index: index, type: 'bookmark', level: 1, name: anchor.asc_GetBookmarkName()};
    });
  }

  commands.refsLinkInfo = function () {
    var anchors = linkAnchorList();
    var text = api.can_AddHyperlink();
    var mode = 'add';
    var props = null;
    if (text === false) {
      props = selectedHyperlink();
      if (props) {
        mode = 'edit';
      } else if (selectionSpansParagraphs()) {
        mode = 'each';
        props = new Asc.CHyperlinkProperty();
        props.put_Text(null);
      } else {
        return null;
      }
    } else {
      props = new Asc.CHyperlinkProperty();
      props.put_Text(text);
    }
    linkOriginal = props;
    var heading = props.is_Heading() ? props.get_Heading() : null;
    var selected = -1;
    if (heading) {
      for (var i = 0; i < linkAnchors.length; i++) {
        if (linkAnchors[i].asc_GetHeadingParagraph && linkAnchors[i].asc_GetHeadingParagraph() === heading) selected = i;
      }
    }
    return {
      mode: mode,
      value: props.get_Value() || '',
      bookmark: props.get_Bookmark(),
      text: props.get_Text(),
      tooltip: props.get_ToolTip() || '',
      isTop: !!props.is_TopOfDocument(),
      isHeading: !!props.is_Heading(),
      selectedAnchor: selected,
      anchors: anchors,
      maxTooltip: Asc.c_oAscMaxTooltipLength,
    };
  };

  commands.refsLinkApply = function (input) {
    var props = new Asc.CHyperlinkProperty();
    var display = '';
    if (input.external) {
      var url = String(input.url || '').trim();
      var type = api.asc_getUrlType(url);
      var U = AscCommon.c_oAscUrlType;
      if (type !== U.Unsafe && !/(((^https?)|(^ftp)):\/\/)|(^mailto:)/i.test(url)) {
        url = (type === U.Email ? 'mailto:' : 'http://') + url;
      }
      url = url.replace(/%20/g, ' ');
      props.put_Value(url);
      props.put_Bookmark(null);
      display = url;
    } else {
      var name = input.topName || '';
      if (input.anchor === 'top') {
        props.put_Bookmark(name);
        props.put_TopOfDocument();
      } else {
        var anchor = linkAnchors[input.anchor];
        if (!anchor) return false;
        if (anchor.asc_GetType() === Asc.c_oAscHyperlinkAnchor.Heading) {
          name = anchor.asc_GetHeadingText();
          props.put_Bookmark(name);
          props.put_Heading(anchor.asc_GetHeadingParagraph());
        } else {
          name = anchor.asc_GetBookmarkName();
          props.put_Bookmark(name);
        }
      }
      display = name;
    }
    if (input.text === null) {
      props.put_Text(null);
    } else {
      props.put_Text(input.text === '' ? display : input.text);
    }
    props.put_ToolTip(input.tooltip || '');
    if (linkOriginal) props.put_InternalHyperlink(linkOriginal.get_InternalHyperlink());
    if (input.mode === 'each') {
      return (
        inOneAction(function () {
          return linkEachParagraph(props);
        }) > 0
      );
    }
    if (input.mode === 'edit') api.change_Hyperlink(props);
    else api.add_Hyperlink(props);
    return true;
  };

  function selectedHyperlink() {
    var props = null;
    (api.getSelectedElements() || []).forEach(function (element) {
      if (element.get_ObjectType() === Asc.c_oAscTypeSelectElement.Hyperlink) props = element.get_ObjectValue();
    });
    return props;
  }

  commands.refsLinkRemove = function () {
    var props = selectedHyperlink();
    if (props) api.remove_Hyperlink(props);
    return !!props;
  };

  function plainToc(pr) {
    if (!pr) return null;
    var styles = [];
    for (var i = 0; i < pr.get_StylesCount(); i++) styles.push({name: pr.get_StyleName(i), level: pr.get_StyleLevel(i)});
    return {
      hyperlink: pr.get_Hyperlink(),
      stylesType: pr.get_StylesType(),
      showPages: pr.get_ShowPageNumbers(),
      rightTab: pr.get_RightAlignTab(),
      leader: pr.get_TabLeader(),
      outlineStart: pr.get_OutlineStart(),
      outlineEnd: pr.get_OutlineEnd(),
      styles: styles,
      caption: pr.get_Caption ? pr.get_Caption() : undefined,
      includeLabel: pr.get_IncludeLabelAndNumber ? pr.get_IncludeLabelAndNumber() : undefined,
    };
  }

  var tocOriginal = null;

  function findToc(current) {
    if (current === false) return api.asc_GetTableOfContentsPr(false);
    return api.asc_GetTableOfContentsPr(true) || (current ? null : api.asc_GetTableOfContentsPr(false));
  }

  function tocProps(input) {
    var pr = tocOriginal || new Asc.CTableOfContentsPr();
    pr.put_Hyperlink(!!input.hyperlink);
    pr.put_ShowPageNumbers(!!input.showPages);
    if (input.showPages) {
      pr.put_RightAlignTab(!!input.rightTab);
      if (input.rightTab) pr.put_TabLeader(input.leader);
    }
    pr.put_StylesType(input.stylesType);
    pr.clear_Styles();
    if (input.kind === 'tof') {
      if (input.fromCaption) {
        pr.put_Caption(input.caption);
      } else {
        pr.put_Caption(null);
        if (input.style) pr.add_Style(input.style);
      }
      pr.put_IncludeLabelAndNumber(!!input.includeLabel);
    } else {
      (input.styles || []).forEach(function (style) {
        pr.add_Style(style.name, style.level);
      });
      pr.put_OutlineRange(input.outlineStart, input.outlineEnd);
    }
    return pr;
  }

  commands.refsTocSettings = function (kind, current) {
    var isFigures = kind === 'tof';
    var pr = isFigures ? api.asc_GetTableOfFiguresPr() : findToc(current);
    tocOriginal = pr || null;
    var styles = [];
    if (isFigures) {
      styles = (api.asc_getAllUsedParagraphStyles() || []).map(function (style) {
        return {name: style.get_Name(), displayName: style.get_TranslatedName ? style.get_TranslatedName() : style.get_Name()};
      });
    } else {
      (api.asc_GetStylesArray() || []).forEach(function (style) {
        var name = style.get_Name();
        var level = api.asc_GetHeadingLevel(name);
        if (style.get_QFormat() || level >= 0) {
          styles.push({
            name: name,
            displayName: style.get_TranslatedName ? style.get_TranslatedName() : name,
            headerLevel: level >= 0 ? level + 1 : -1,
          });
        }
      });
    }
    return {props: plainToc(pr), styles: styles};
  };

  commands.refsTocPreview = function (kind, input) {
    var id = kind === 'tof' ? 'docs-refs-tof-preview' : 'docs-refs-toc-preview';
    var el = paintTarget(id, 230, 182);
    var pr = tocProps(input);
    if (kind === 'tof') api.SetDrawImagePlaceTableOfFigures(id, pr);
    else api.SetDrawImagePlaceContents(id, pr);
    return canvasData(el);
  };

  commands.refsTocPreviewDispose = function (kind) {
    if (kind === 'tof') api.SetDrawImagePlaceTableOfFigures(null);
    else api.SetDrawImagePlaceContents(null);
    tocOriginal = null;
  };

  commands.refsTocApply = function (kind, input) {
    var hadProps = !!tocOriginal;
    var pr = tocProps(input);
    if (kind !== 'tof') withTitles(pr);
    if (kind === 'tof') {
      api.asc_AddTableOfFigures(pr);
    } else {
      rebuildToc(function () {
        if (hadProps) api.asc_SetTableOfContentsPr(pr);
        else api.asc_AddTableOfContents(null, pr);
      });
    }
    tocOriginal = null;
    return true;
  };

  function tocLeader(preset) {
    return preset === 'dots' ? Asc.c_oAscTabLeader.Dot : Asc.c_oAscTabLeader.None;
  }

  var TITLE_STYLES = [
    ['Title', 1],
    ['Subtitle', 2],
  ];

  function lacksTitles(pr) {
    return !!pr && !pr.get_StylesCount() && pr.get_Caption() === undefined;
  }

  function withTitles(pr) {
    if (lacksTitles(pr)) {
      TITLE_STYLES.forEach(function (style) {
        pr.add_Style(style[0], style[1]);
      });
    }
    return pr;
  }

  function styleToc(pr, preset) {
    var styles = Asc.c_oAscTOCStylesType;
    pr.put_Hyperlink(true);
    if (preset === 'links') {
      pr.put_ShowPageNumbers(false);
      pr.put_TabLeader(Asc.c_oAscTabLeader.None);
      pr.put_StylesType(styles.Web);
      return pr;
    }
    pr.put_ShowPageNumbers(true);
    pr.put_RightAlignTab(true);
    pr.put_TabLeader(tocLeader(preset));
    if (pr.get_StylesType() === styles.Web) pr.put_StylesType(styles.Simple);
    return pr;
  }

  function presetOf(pr) {
    if (!pr) return null;
    if (!pr.get_ShowPageNumbers()) return pr.get_Hyperlink() ? 'links' : null;
    if (!pr.get_RightAlignTab()) return null;
    var leader = pr.get_TabLeader();
    if (leader === Asc.c_oAscTabLeader.Dot) return 'dots';
    if (leader === Asc.c_oAscTabLeader.None) return 'numbers';
    return null;
  }

  var LEADER_RETRIES = 10;

  function keepLeader(preset, attempt) {
    if (preset === 'links') return;
    var made = api.asc_GetTableOfContentsPr(false);
    if (!made) {
      if (attempt < LEADER_RETRIES) setTimeout(keepLeader, 100, preset, attempt + 1);
      return;
    }
    if (made.get_TabLeader() === tocLeader(preset)) return;
    rebuildToc(function () {
      api.asc_SetTableOfContentsPr(styleToc(made, preset));
    });
  }

  var ENGINE_EMPTY_TOC = 'No table of contents entries found.';
  var TOC_TAIL_LINE = 20;
  var TOC_STYLE = /^(toc|contents)\b/i;
  var ENTRY_STYLE = /^(?:toc|contents)\s*(\d)$/i;
  var PLACEHOLDER_INK = [102, 125, 119];
  var CONTROL_TOC_LOOKUP = /^function\((\w),(\w)\)\{return!this\.([\w$]+)\(\)\|\|\1&&!this\.([\w$]+)\(\)\?this\.([\w$]+)\.([\w$]+)\(\2\):this\}$/;
  var placeholderPlain = null;
  var placeholderOutside = null;
  var emptyTocPreset = null;

  function patchControlTocLookup() {
    ['AscCommonWord', 'AscWord'].forEach(function (spaceName) {
      var space = window[spaceName] || {};
      Object.keys(space).forEach(function (key) {
        var proto = typeof space[key] === 'function' && space[key].prototype;
        if (!proto) return;
        Object.getOwnPropertyNames(proto).forEach(function (name) {
          var own = Object.getOwnPropertyDescriptor(proto, name);
          if (!own || typeof own.value !== 'function' || own.value.length !== 2) return;
          var match = CONTROL_TOC_LOOKUP.exec(Function.prototype.toString.call(own.value));
          if (!match || match[6] !== name) return;
          var builtIn = match[3];
          var unique = match[4];
          var content = match[5];
          proto[name] = function (isUnique, isCheckFields) {
            return this[builtIn]() && (!isUnique || this[unique]()) ? this : this[content][name](isUnique, isCheckFields);
          };
        });
      });
    });
  }

  try {
    patchControlTocLookup();
  } catch (e) {
  }
  api.asc_registerCallback('asc_onDocumentContentReady', function () {
    try {
      patchControlTocLookup();
    } catch (e) {
    }
  });

  commands.refsTocPlaceholder = function (text, outside) {
    placeholderPlain = String(text || '').replace(/<\/?b>/g, '').trim();
    placeholderOutside = String(outside || '').trim() || placeholderPlain;
  };

  function isPlaceholderText(text) {
    var value = (text || '').trim();
    return value === ENGINE_EMPTY_TOC || (!!placeholderPlain && (value === placeholderPlain || value === placeholderOutside));
  }

  function isTocControl(control) {
    if (control.GetClassType() !== 'blockLvlSdt') return false;
    var content = control.GetContent();
    for (var i = 0; i < Math.min(3, content.GetElementsCount()); i++) {
      var paragraph = content.GetElement(i);
      if (paragraph.GetClassType() !== 'paragraph') continue;
      if (isPlaceholderText(paragraph.GetText())) return true;
      var style = paragraph.GetStyle();
      if (style && TOC_STYLE.test(style.GetName())) return true;
    }
    return false;
  }

  function tocControls() {
    return builderDocument().GetAllContentControls().filter(isTocControl);
  }

  function placeholderRun(control) {
    var content = control.GetContent();
    for (var p = 0; p < content.GetElementsCount(); p++) {
      var paragraph = content.GetElement(p);
      if (paragraph.GetClassType() !== 'paragraph' || !isPlaceholderText(paragraph.GetText())) continue;
      for (var r = 0; r < paragraph.GetElementsCount(); r++) {
        var run = paragraph.GetElement(r);
        if (run.GetClassType() === 'run' && run.GetText().trim()) return {paragraph: paragraph, run: run, position: r};
      }
    }
    return null;
  }

  function bodyText() {
    var document = builderDocument();
    var normal = document.GetStyle('Normal');
    var own = normal ? normal.GetTextPr() : null;
    var defaults = document.GetDefaultTextPr();
    return {
      family: (own && own.GetFontFamily()) || defaults.GetFontFamily(),
      size: (own && own.GetFontSize()) || defaults.GetFontSize(),
    };
  }

  function writePlaceholder(found, outside) {
    if (!placeholderPlain || found.run.GetText().trim() !== ENGINE_EMPTY_TOC) return;
    var body = bodyText();
    found.run.ClearContent();
    found.run.AddText(outside ? placeholderOutside : placeholderPlain);
    found.run.SetBold(false);
    found.run.SetItalic(false);
    if (body.family) found.run.SetFontFamily(body.family);
    if (body.size) found.run.SetFontSize(body.size);
    found.run.SetColor(PLACEHOLDER_INK[0], PLACEHOLDER_INK[1], PLACEHOLDER_INK[2]);
  }

  function collapseFieldEnd(control) {
    var content = control.GetContent();
    var tail = content.GetElement(content.GetElementsCount() - 1);
    if (tail.GetClassType() !== 'paragraph' || tail.GetText().trim()) return;
    tail.SetSpacingBefore(0);
    tail.SetSpacingAfter(0);
    tail.SetSpacingLine(TOC_TAIL_LINE, 'exact');
  }

  var LINKED_ENTRY = /^(Title|Subtitle|Heading [1-9]) Char$/;

  function linkedEntryStyle(paragraph) {
    var own = paragraph.GetStyle();
    if (own && own.GetName() !== 'Normal') return null;
    var found = null;
    for (var i = 0; i < paragraph.GetElementsCount(); i++) {
      var run = paragraph.GetElement(i);
      if (!run || run.GetClassType() !== 'run' || !run.GetText().trim()) continue;
      var style = run.GetTextPr().GetStyle();
      var match = style && LINKED_ENTRY.exec(style.GetName());
      if (!match || (found && found !== match[1])) return null;
      found = match[1];
    }
    return found;
  }

  function promoteLinkedEntries() {
    var document = builderDocument();
    document.GetAllParagraphs().forEach(function (paragraph) {
      var name = linkedEntryStyle(paragraph);
      var style = name && document.GetStyle(name);
      if (!style) return;
      paragraph.SetStyle(style);
      for (var i = 0; i < paragraph.GetElementsCount(); i++) {
        var run = paragraph.GetElement(i);
        if (run && run.GetClassType() === 'run' && run.GetTextPr().GetStyle()) run.GetTextPr().SetStyle(null);
      }
      paragraph.GetParagraphMarkTextPr().SetStyle(null);
    });
  }

  function rebuildToc(change) {
    return inOneAction(function () {
      try {
        promoteLinkedEntries();
      } catch (e) {
      }
      change();
      sourcesCache = null;
      var empty = false;
      var pr = api.asc_GetTableOfContentsPr(true) || api.asc_GetTableOfContentsPr(false);
      tocControls().forEach(function (control) {
        collapseFieldEnd(control);
        var found = placeholderRun(control);
        if (!found) return;
        writePlaceholder(found, !!pr && outsideCount(pr) > 0);
        empty = true;
      });
      return empty;
    });
  }

  function enterEmptyToc() {
    var control = tocControls().filter(placeholderRun)[0];
    if (control) api.pluginMethod_MoveCursorToContentControl(control.GetInternalId(), true);
  }

  commands.refsTocPreset = function (preset, current) {
    var target = current === false ? null : api.asc_GetTableOfContentsPr(true);
    if (target) {
      rebuildToc(function () {
        api.asc_SetTableOfContentsPr(styleToc(target, preset));
      });
      return 'restyled';
    }
    if (current) return null;
    var pr = api.asc_GetTableOfContentsPr(false) || new Asc.CTableOfContentsPr();
    pr.put_OutlineRange(1, 9);
    withTitles(pr);
    var empty = rebuildToc(function () {
      api.asc_AddTableOfContents(null, styleToc(pr, preset));
    });
    if (empty) {
      emptyTocPreset = preset;
      enterEmptyToc();
    } else {
      keepLeader(preset, 0);
    }
    return 'inserted';
  };

  commands.refsTocRemove = function (current) {
    var pr = findToc(current);
    if (pr) api.asc_RemoveTableOfContents(pr.get_InternalClass());
  };

  commands.refsTocUpdate = function (pagesOnly, current) {
    var pr = findToc(current);
    var toc = pr ? pr.get_InternalClass() : undefined;
    if (pagesOnly) {
      api.asc_UpdateTableOfContents(true, toc);
      return;
    }
    var empty = rebuildToc(function () {
      if (lacksTitles(pr)) api.asc_SetTableOfContentsPr(withTitles(pr));
      else api.asc_UpdateTableOfContents(false, toc);
    });
    if (empty && current) enterEmptyToc();
    if (!empty && emptyTocPreset) {
      keepLeader(emptyTocPreset, 0);
      emptyTocPreset = null;
    }
  };

  commands.refsTocAllLevels = function () {
    var pr = api.asc_GetTableOfContentsPr(true);
    if (!pr) return false;
    pr.put_OutlineRange(1, 9);
    withTitles(pr);
    var empty = rebuildToc(function () {
      api.asc_SetTableOfContentsPr(pr);
    });
    if (empty) enterEmptyToc();
    return true;
  };

  function siblingParagraph(paragraph, forward) {
    var next = forward ? paragraph.GetNext() : paragraph.GetPrevious();
    return next && next.GetClassType && next.GetClassType() === 'paragraph' ? next : null;
  }

  var sourcesCache = null;

  api.asc_registerCallback('asc_onEndCalculate', function () {
    sourcesCache = null;
  });

  function tocSources(pr) {
    var custom = {};
    var names = [];
    for (var i = 0; i < pr.get_StylesCount(); i++) {
      custom[pr.get_StyleName(i).toLowerCase()] = pr.get_StyleLevel(i);
      names.push(pr.get_StyleName(i) + ':' + pr.get_StyleLevel(i));
    }
    var start = pr.get_OutlineStart();
    var end = pr.get_OutlineEnd() < 0 ? 9 : pr.get_OutlineEnd();
    var key = start + '-' + end + '|' + names.join(',');
    if (sourcesCache && sourcesCache.key === key) return sourcesCache.sources;
    var sources = [];
    builderDocument()
      .GetAllParagraphs()
      .forEach(function (paragraph) {
        var text = normalText(paragraph.GetText());
        var style = paragraph.GetStyle();
        var styled = style && custom[style.GetName().toLowerCase()];
        var outline = paragraph.GetOutlineLvl();
        var level = styled || outline;
        if (!text || !(level >= 1 && level <= 9)) return;
        sources.push({paragraph: paragraph, level: level, key: text, listed: !!styled || (start > 0 && outline >= start && outline <= end)});
      });
    sourcesCache = {key: key, sources: sources};
    return sources;
  }

  function outsideCount(pr) {
    return tocSources(pr).filter(function (source) {
      return !source.listed;
    }).length;
  }

  function hasSource(sources, text) {
    var key = normalText(text);
    return sources.some(function (source) {
      return source.key === key;
    });
  }

  function headingPlace(entry, sources) {
    var byKey = {};
    sources.forEach(function (source) {
      if (!byKey[source.key]) byKey[source.key] = source;
    });
    for (var next = siblingParagraph(entry, true); next && isEntry(next, null); next = siblingParagraph(next, true)) {
      if (byKey[normalText(next.GetText())]) return byKey[normalText(next.GetText())].paragraph;
    }
    for (var previous = siblingParagraph(entry, false); previous && isEntry(previous, null); previous = siblingParagraph(previous, false)) {
      var source = byKey[normalText(previous.GetText())];
      if (!source) continue;
      var after = sources.slice(sources.indexOf(source) + 1).filter(function (other) {
        return other.level <= source.level;
      })[0];
      return after ? after.paragraph : null;
    }
    return null;
  }

  function tocStyleFor(pr, level) {
    var document = builderDocument();
    var start = pr.get_OutlineStart();
    var end = pr.get_OutlineEnd();
    if (start > 0 && level >= start && (end < 0 || level <= end)) return document.GetStyle('Heading ' + level);
    for (var i = 0; i < pr.get_StylesCount(); i++) {
      if (pr.get_StyleLevel(i) === level) return document.GetStyle(pr.get_StyleName(i));
    }
    return document.GetStyle('Heading ' + level);
  }

  commands.refsTocAddHeading = function () {
    var document = builderDocument();
    var entry = document.GetCurrentParagraph();
    var pr = api.asc_GetTableOfContentsPr(true);
    if (!entry || !pr || !isEntry(entry, selectedHyperlink())) return false;
    var text = entry.GetText().split('\t')[0].trim();
    var sources = tocSources(pr);
    if (hasSource(sources, text)) return false;
    var level = entryLevel(entry);
    var place = headingPlace(entry, sources);
    var style = tocStyleFor(pr, level);
    var toc = pr.get_InternalClass();
    rebuildToc(function () {
      var heading = api.getJsApi().CreateParagraph();
      heading.AddText(text);
      if (style) heading.SetStyle(style);
      else heading.SetOutlineLvl(level);
      var last = document.GetElement(document.GetElementsCount() - 1);
      if (place) place.InsertParagraph(heading, 'before', true);
      else if (last && last.GetClassType() === 'paragraph' && !normalText(last.GetText())) last.InsertParagraph(heading, 'before', true);
      else document.Push(heading);
      api.asc_UpdateTableOfContents(false, toc);
    });
    return true;
  };

  function caretPoint() {
    var caret = document.getElementById('id_target_cursor');
    var view = caret && caret.parentElement;
    if (!view) return null;
    var left = parseFloat(caret.style.left);
    var top = parseFloat(caret.style.top);
    if (isNaN(left) || isNaN(top)) return null;
    var box = view.getBoundingClientRect();
    var height = parseFloat(caret.style.height) || 0;
    return {x: box.left + left, y: box.top + top + height / 2, top: box.top + top, bottom: box.top + top + height};
  }

  function controlBox(id, offset) {
    try {
      var corners = api.asc_GetContentControlBoundingRect(id);
      return corners && {left: corners[0] + offset.left, top: corners[1] + offset.top, right: corners[2] + offset.left, bottom: corners[3] + offset.top};
    } catch (e) {
      return null;
    }
  }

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

  function textColumn(point, offset) {
    var conv = converter();
    var section = api.asc_GetSectionProps ? api.asc_GetSectionProps() : null;
    if (!conv || !section) return null;
    var drawing = api[conv.logic]()[conv.drawing]();
    var found = null;
    (api.GetCurrentVisiblePages() || []).some(function (page) {
      var size = api.asc_getPageSize(page);
      if (!size) return false;
      var top = drawing[conv.convert](0, 0, page);
      var bottom = drawing[conv.convert](0, size.H, page);
      if (point.y < top[conv.y] + offset.top || point.y > bottom[conv.y] + offset.top) return false;
      found = {
        left: drawing[conv.convert](section.get_LeftMargin(), 0, page)[conv.x] + offset.left,
        right: drawing[conv.convert](size.W - section.get_RightMargin(), 0, page)[conv.x] + offset.left,
      };
      return true;
    });
    return found;
  }

  function tocBox(point) {
    var offset = document.getElementById('editor_sdk').getBoundingClientRect();
    var best = null;
    (api.pluginMethod_GetAllContentControls() || []).forEach(function (control) {
      var box = controlBox(control.InternalId, offset);
      if (!box || point.x < box.left - 1 || point.x > box.right + 1 || point.y < box.top - 1 || point.y > box.bottom + 1) return;
      if (!best || box.bottom - box.top < best.bottom - best.top) best = box;
    });
    if (best) return best;
    var column = textColumn(point, offset);
    return column && {left: column.left, top: point.top, right: column.right, bottom: point.bottom};
  }

  function normalText(text) {
    return String(text || '')
      .split('\t')[0]
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  function styledLevel(paragraph) {
    var style = paragraph.GetStyle();
    var match = style && ENTRY_STYLE.exec(style.GetName());
    return match ? Number(match[1]) : 0;
  }

  function looksLikeEntry(paragraph, link) {
    var text = paragraph.GetText();
    if (!normalText(text) || isPlaceholderText(text)) return false;
    return !!link || text.indexOf('\t') >= 0 || styledLevel(paragraph) > 0;
  }

  function previousParagraph(paragraph) {
    var previous = paragraph.GetPrevious();
    return previous && previous.GetClassType && previous.GetClassType() === 'paragraph' ? previous : null;
  }

  function isEntry(paragraph, link) {
    if (looksLikeEntry(paragraph, link)) return true;
    var previous = previousParagraph(paragraph);
    return !!normalText(paragraph.GetText()) && !!previous && looksLikeEntry(previous, null);
  }

  function entryLevel(paragraph) {
    var level = styledLevel(paragraph);
    var previous = level ? null : previousParagraph(paragraph);
    return level || (previous && styledLevel(previous)) || 1;
  }

  function hasLink(paragraph) {
    for (var i = 0; i < paragraph.GetElementsCount(); i++) {
      if (paragraph.GetElement(i).GetClassType() === 'hyperlink') return true;
    }
    return false;
  }

  function tocEntry(pr, box, paragraph, point) {
    var link = selectedHyperlink();
    if (!paragraph || !box || (link && link.get_Value()) || !isEntry(paragraph, link)) return null;
    var text = paragraph.GetText().split('\t')[0].trim();
    return {text: text, left: box.left, top: point.top, bottom: point.bottom, linked: !!link || hasLink(paragraph), level: entryLevel(paragraph), exists: hasSource(tocSources(pr), text)};
  }

  function tocCaret() {
    var pr = api.asc_GetTableOfContentsPr(true);
    var point = pr && caretPoint();
    if (!point) return null;
    var box = tocBox(point);
    return {
      preset: presetOf(pr),
      rect: box,
      empty: tocControls().some(placeholderRun),
      outside: outsideCount(pr),
      entry: tocEntry(pr, box, builderDocument().GetCurrentParagraph(), point),
    };
  }

  var tocSent;
  var tocQueued = false;

  function pushToc() {
    if (tocQueued) return;
    tocQueued = true;
    requestAnimationFrame(function () {
      tocQueued = false;
      var caret = null;
      try {
        caret = tocCaret();
      } catch (e) {
        caret = null;
      }
      var key = JSON.stringify(caret);
      if (key === tocSent) return;
      tocSent = key;
      emit('docs:refs:toc', caret);
    });
  }

  ['asc_onFocusObject', 'asc_onUpdateScrolls', 'asc_onDocumentPlaceChanged', 'asc_onZoomChange', 'asc_onCountPages', 'asc_onEndCalculate'].forEach(function (name) {
    api.asc_registerCallback(name, pushToc);
  });
  window.addEventListener('resize', pushToc);

  commands.refsTocCaret = function () {
    return tocCaret();
  };

  commands.refsTocLevels = function () {
    var pr = api.asc_GetTableOfContentsPr();
    var end = pr ? pr.get_OutlineEnd() : 3;
    if (end < 0) end = 9;
    return {end: end, current: api.asc_GetCurrentLevelTOC()};
  };

  function bookmarksList(showHidden) {
    var manager = api.asc_GetBookmarksManager();
    var out = [];
    for (var i = 0; i < manager.asc_GetCount(); i++) {
      var name = manager.asc_GetName(i);
      if (!manager.asc_IsInternalUseBookmark(name) && (showHidden || !manager.asc_IsHiddenBookmark(name))) {
        out.push({name: name, location: i});
      }
    }
    return out;
  }

  commands.refsBookmarks = function (showHidden) {
    return bookmarksList(showHidden);
  };

  commands.refsBookmarkCheck = function (name) {
    var manager = api.asc_GetBookmarksManager();
    return {valid: !!manager.asc_CheckNewBookmarkName(name), exists: !!manager.asc_HaveBookmark(name)};
  };

  commands.refsBookmarkAdd = function (name) {
    api.asc_GetBookmarksManager().asc_AddBookmark(name);
  };

  commands.refsBookmarkRemove = function (name) {
    api.asc_GetBookmarksManager().asc_RemoveBookmark(name);
  };

  commands.refsBookmarkGoto = function (name) {
    api.asc_GetBookmarksManager().asc_SelectBookmark(name);
  };

  api.asc_registerCallback('asc_onBookmarksUpdate', function () {
    emit('docs:refs:bookmarks', Date.now());
  });

  function captionProps(input) {
    var pr = new Asc.CAscCaptionProperties();
    pr.put_Before(!!input.before);
    pr.put_Label(input.label);
    pr.put_ExcludeLabel(!!input.exclude);
    pr.put_Format(input.format);
    pr.put_IncludeChapterNumber(!!input.chapter);
    pr.put_HeadingLvl(input.headingLevel);
    pr.put_Separator(input.separator);
    pr.updateName();
    return pr;
  }

  commands.refsCaptionName = function (input) {
    return captionProps(input).get_Name();
  };

  commands.refsCaptionInsert = function (input) {
    var pr = captionProps(input);
    pr.put_Additional(input.additional || '');
    api.asc_AddObjectCaption(pr);
  };

  var crossRefItems = [];

  commands.refsCrossRefList = function (kind, label) {
    var list = null;
    if (kind === 'bookmark') {
      return bookmarksList(false).map(function (item) {
        return item.name;
      });
    }
    if (kind === 'numbered') list = api.asc_GetAllNumberedParagraphs();
    else if (kind === 'heading') list = api.asc_GetAllHeadingParagraphs();
    else if (kind === 'footnote') list = api.asc_GetAllFootNoteParagraphs();
    else if (kind === 'endnote') list = api.asc_GetAllEndNoteParagraphs();
    else list = api.asc_GetAllCaptionParagraphs(label);
    crossRefItems = list || [];
    return crossRefItems.map(function (item) {
      return item.asc_getText();
    });
  };

  commands.refsCrossRefInsert = function (input) {
    var R = Asc.c_oAscDocumentRefenceToType;
    var para = crossRefItems[input.index];
    if (input.kind === 'bookmark') {
      api.asc_AddCrossRefToBookmark(input.name, input.refType, input.link, input.below, input.separator);
    } else if (input.kind === 'numbered' || input.kind === 'heading') {
      api.asc_AddCrossRefToParagraph(para, input.refType, input.link, input.below, input.separator);
    } else if (input.kind === 'footnote' || input.kind === 'endnote') {
      api.asc_AddCrossRefToNote(para, input.refType, input.link, input.below);
    } else {
      if (input.refType === R.OnlyCaptionText && para.asc_canAddRefToCaptionText(input.label) === false) return {empty: true};
      api.asc_AddCrossRefToCaption(input.label, para, input.refType, input.link, input.below);
    }
    return {empty: false};
  };

  api.asc_registerCallback('asc_onEndCalculate', function () {
    emit('docs:refs:end-calculate', Date.now());
  });

  commands.refsDateFormats = function (lang) {
    var pr = new Asc.CAscDateTime();
    pr.put_Lang(lang);
    return (pr.get_FormatsExamples() || []).map(function (format) {
      return {format: format, value: pr.get_String(format, undefined, lang)};
    });
  };

  commands.refsDateInsert = function (input) {
    var pr = new Asc.CAscDateTime();
    pr.put_Lang(input.lang);
    pr.put_Format(input.format);
    pr.put_Update(!!input.update);
    api.asc_addDateTime(pr);
  };

  commands.refsControlAdd = function (kind) {
    var L = Asc.c_oAscSdtLevelType;
    if (kind === 'plain') api.asc_AddContentControl(L.Inline);
    else if (kind === 'rich') api.asc_AddContentControl(L.Block);
    else if (kind === 'picture') api.asc_AddContentControlPicture();
    else if (kind === 'checkbox') api.asc_AddContentControlCheckBox();
    else if (kind === 'date') api.asc_AddContentControlDatePicker();
    else if (kind === 'combobox') api.asc_AddContentControlList(true);
    else if (kind === 'dropdown') api.asc_AddContentControlList(false);
    else throw new Error('Unknown control kind ' + kind);
  };

  var controlOriginal = null;

  commands.refsControlGet = function () {
    controlOriginal = api.asc_IsContentControl() ? api.asc_GetContentControlProperties() : null;
    var plain = plainControl(controlOriginal);
    if (plain && controlOriginal.get_DateTimePr()) {
      plain.dateFormats = (controlOriginal.get_DateTimePr().get_FormatsExamples() || []).slice();
    }
    return plain;
  };

  commands.refsControlDateFormats = function (lang) {
    var pr = controlOriginal && controlOriginal.get_DateTimePr();
    if (!pr) return [];
    return (pr.get_FormatsExamples() || []).map(function (format) {
      return {format: format, value: pr.get_String(format, undefined, lang)};
    });
  };

  function controlLock(deleteLocked, editLocked) {
    var S = Asc.c_oAscSdtLockType;
    if (deleteLocked && editLocked) return S.SdtContentLocked;
    if (deleteLocked) return S.SdtLocked;
    if (editLocked) return S.ContentLocked;
    return S.Unlocked;
  }

  commands.refsControlApply = function (input, id) {
    var props = new AscCommon.CContentControlPr();
    var C = Asc.c_oAscContentControlSpecificType;
    var original = controlOriginal;
    var type = input.specificType;
    props.put_Alias(input.alias);
    props.put_Tag(input.tag);
    props.put_PlaceholderText(input.placeholder || '    ');
    props.put_Appearance(input.appearance);
    if (input.color) props.put_Color(input.color[0], input.color[1], input.color[2]);
    else props.put_Color(null);
    props.put_Temporary(!!input.temporary);
    props.put_Lock(controlLock(input.lockDelete, input.lockEdit));

    if (type === C.ComboBox || type === C.DropDownList) {
      var list = type === C.ComboBox ? original.get_ComboBoxPr() : original.get_DropDownListPr();
      list.clear();
      (input.list || []).forEach(function (item) {
        list.add_Item(item.name, item.value);
      });
      if (type === C.ComboBox) props.put_ComboBoxPr(list);
      else props.put_DropDownListPr(list);
    }
    if (type === C.DateTime && input.date) {
      var date = original.get_DateTimePr();
      date.put_DateFormat(input.date.format);
      date.put_LangId(input.date.lang);
      props.put_DateTimePr(date);
    }
    if (type === C.CheckBox && input.checkbox && input.checkbox.changed) {
      var check = original.get_CheckBoxPr();
      if (input.checkbox.checkedSymbol) {
        check.put_CheckedSymbol(input.checkbox.checkedSymbol);
        check.put_CheckedFont(input.checkbox.checkedFont);
      }
      if (input.checkbox.uncheckedSymbol) {
        check.put_UncheckedSymbol(input.checkbox.uncheckedSymbol);
        check.put_UncheckedFont(input.checkbox.uncheckedFont);
      }
      props.put_CheckBoxPr(check);
    }
    if (input.form) {
      var form = new AscCommon.CSdtFormPr();
      form.put_Key(input.form.key);
      form.put_Label(input.form.label);
      form.put_Required(!!input.form.required);
      if (input.form.helpChanged) form.put_HelpText(input.form.helpText);
      if (type === C.CheckBox && input.checkbox && typeof input.checkbox.groupKey === 'string') {
        var groupPr = original.get_CheckBoxPr();
        if (groupPr) {
          groupPr.put_GroupKey(input.checkbox.groupKey);
          props.put_CheckBoxPr(groupPr);
        }
      }
      props.put_FormPr(form);
    }
    if (input.text) {
      var text = new AscCommon.CSdtTextFormPr();
      text.put_Width(input.text.width || 0);
      if (input.text.placeholderChanged) {
        text.put_PlaceHolderSymbol(input.text.placeholderSymbol);
        text.put_PlaceHolderFont(input.text.placeholderFont);
      }
      text.put_Comb(!!input.text.comb);
      var limited = !!input.text.limit || !!input.text.comb;
      text.put_MaxCharacters(limited ? input.text.maxChars || 10 : false);
      props.put_TextFormPr(text);
    }
    api.asc_SetContentControlProperties(props, id);
  };

  commands.refsControlApplyAll = function (appearance, color) {
    var props = new AscCommon.CContentControlPr();
    props.put_Appearance(appearance);
    if (color) props.put_Color(color[0], color[1], color[2]);
    else props.put_Color(null);
    api.asc_SetContentControlProperties(props, null, true);
  };

  commands.refsControlRemoveWrapper = function () {
    if (!api.asc_IsContentControl()) return;
    var props = api.asc_GetContentControlProperties();
    if (props) api.asc_RemoveContentControlWrapper(props.get_InternalId());
  };

  commands.refsControlSelectItem = function (value, id) {
    api.asc_SelectContentControlListItem(value, id);
  };

  commands.refsControlSelectDate = function (ms) {
    if (!lastActionPr) return;
    var pr = lastActionPr.get_DateTimePr();
    pr.put_FullDate(new Date(ms));
    api.asc_SetContentControlDatePickerDate(pr);
    api.asc_UncheckContentControlButtons();
  };

  commands.refsControlSetImage = function (url) {
    if (lastActionPr) api.AddImageUrl([url], undefined, undefined, lastActionPr);
  };

  commands.refsHighlight = function (show, rgb) {
    if (show) api.asc_SetGlobalContentControlShowHighlight(true, rgb[0], rgb[1], rgb[2]);
    else api.asc_SetGlobalContentControlShowHighlight(false);
  };

  commands.refsSdtGlobal = function () {
    var show = api.asc_GetGlobalContentControlShowHighlight();
    return {show: !!show, color: fromColor(show ? api.asc_GetGlobalContentControlHighlightColor() : null)};
  };

  var lastFormRole;

  function oform() {
    return api.asc_GetOForm();
  }

  function plainRole(role) {
    var settings = role.asc_getSettings();
    return {name: settings.asc_getName(), color: fromColor(settings.asc_getColor()), fields: settings.asc_getFieldCount() || 0};
  }

  commands.refsFormInsert = function (kind, options) {
    options = options || {};
    var form = new AscCommon.CSdtFormPr();
    var roles = oform() ? oform().asc_getAllRoles() : [];
    var last = roles.length ? roles[roles.length - 1].asc_getSettings().asc_getName() : undefined;
    form.put_Role(lastFormRole || last);
    var pr;
    if (kind === 'picture') {
      api.asc_AddContentControlPicture(form);
    } else if (kind === 'checkbox' || kind === 'radiobox') {
      pr = new AscCommon.CSdtCheckBoxPr();
      if (kind === 'radiobox') pr.put_GroupKey((options.group || 'Group') + ' 1');
      api.asc_AddContentControlCheckBox(pr, form);
    } else if (kind === 'combobox' || kind === 'dropdown') {
      api.asc_AddContentControlList(kind === 'combobox', pr, form);
    } else if (kind === 'datetime') {
      var props = new AscCommon.CContentControlPr();
      var date = new AscCommon.CSdtDatePickerPr();
      props.put_FormPr(form);
      props.put_DateTimePr(date);
      props.put_PlaceholderText(date.get_String());
      api.asc_AddContentControlDatePicker(props);
    } else if (kind === 'text') {
      var textProps = new AscCommon.CContentControlPr();
      pr = new AscCommon.CSdtTextFormPr();
      if (options.reg) pr.put_RegExpFormat(options.reg);
      else if (options.mask) pr.put_MaskFormat(options.mask);
      if (options.placeholder) textProps.put_PlaceholderText(options.placeholder);
      if (options.fixed !== undefined) form.put_Fixed(options.fixed);
      textProps.put_TextFormPr(pr);
      textProps.put_FormPr(form);
      api.asc_AddContentControlTextForm(textProps);
    } else if (kind === 'complex') {
      api.asc_AddComplexForm();
    } else if (kind === 'signature') {
      api.asc_AddContentControlSignature(form);
    } else {
      throw new Error('Unknown form kind ' + kind);
    }
  };

  commands.refsSetFormRole = function (role) {
    lastFormRole = role;
  };

  commands.refsRoles = function () {
    var manager = oform();
    return manager ? manager.asc_getAllRoles().map(plainRole) : [];
  };

  function roleSettings(input) {
    var role = new AscCommon.CRoleSettings();
    role.asc_putName(input.name);
    role.asc_putColor(input.color ? asColor(input.color) : null);
    return role;
  }

  commands.refsRoleSave = function (previousName, input) {
    var manager = oform();
    if (!manager) return;
    if (previousName !== null) manager.asc_editRole(previousName, roleSettings(input));
    else manager.asc_addRole(roleSettings(input));
  };

  commands.refsRoleRemove = function (name, toRole) {
    oform().asc_removeRole(name, toRole);
  };

  commands.refsRoleMove = function (name, up) {
    if (up) oform().asc_moveUpRole(name);
    else oform().asc_moveDownRole(name);
  };

  commands.refsRoleExists = function (name) {
    return !!oform().asc_haveRole(name);
  };

  commands.refsFormUpdate = function (id, patch) {
    var props = api.asc_GetContentControlProperties();
    if (!props || props.get_InternalId() !== id) return false;

    var has = function (key) {
      return Object.prototype.hasOwnProperty.call(patch, key);
    };

    if (has('placeholder')) props.put_PlaceholderText(patch.placeholder || '    ');
    if (has('tag')) props.put_Tag(patch.tag);
    if (has('lock')) props.put_Lock(patch.lock);

    var formKeys = ['key', 'helpText', 'required', 'spellCheck', 'role', 'shd', 'border', 'noBorder'];
    if (formKeys.some(has)) {
      var form = props.get_FormPr() || new AscCommon.CSdtFormPr();
      if (has('key')) form.put_Key(patch.key);
      if (has('helpText')) form.put_HelpText(patch.helpText);
      if (has('required')) form.put_Required(!!patch.required);
      if (has('spellCheck')) form.put_SpellCheck(!!patch.spellCheck);
      if (has('role')) form.put_Role(patch.role);
      if (has('shd')) {
        if (patch.shd) form.put_Shd(true, asColor(patch.shd));
        else form.put_Shd(false);
      }
      if (has('border')) {
        if (patch.border) {
          var border = form.get_Border() || new Asc.asc_CTextBorder();
          border.put_Value(1);
          border.put_Color(asColor(patch.border));
          form.put_Border(border);
        } else {
          form.put_Border();
        }
      }
      props.put_FormPr(form);
    }

    var textKeys = ['maxChars', 'comb', 'width', 'widthRule', 'multiLine', 'autoFit', 'format', 'symbols', 'placeholderChar'];
    if (textKeys.some(has)) {
      var text = props.get_TextFormPr() || new AscCommon.CSdtTextFormPr();
      if (has('maxChars')) text.put_MaxCharacters(patch.maxChars);
      if (has('comb')) text.put_Comb(!!patch.comb);
      if (has('width')) text.put_Width(patch.width);
      if (has('widthRule')) text.put_WidthRule(patch.widthRule);
      if (has('multiLine')) text.put_MultiLine(!!patch.multiLine);
      if (has('autoFit')) text.put_AutoFit(!!patch.autoFit);
      if (has('symbols')) text.put_FormatSymbols(patch.symbols);
      if (has('format')) {
        var format = patch.format;
        if (format.type === 'none') text.put_NoneFormat();
        else if (format.type === 'digit') text.put_DigitFormat();
        else if (format.type === 'letter') text.put_LetterFormat();
        else if (format.type === 'mask') text.put_MaskFormat(format.value || '');
        else if (format.type === 'reg') text.put_RegExpFormat(format.value || '');
      }
      props.put_TextFormPr(text);
    }

    var pictureKeys = ['aspect', 'scaleFlag', 'shiftX', 'shiftY', 'respectBorders'];
    if (pictureKeys.some(has)) {
      var picture = props.get_PictureFormPr() || new AscCommon.CSdtPictureFormPr();
      if (has('aspect')) picture.put_ConstantProportions(!!patch.aspect);
      if (has('scaleFlag')) picture.put_ScaleFlag(patch.scaleFlag);
      if (has('shiftX')) picture.put_ShiftX(patch.shiftX);
      if (has('shiftY')) picture.put_ShiftY(patch.shiftY);
      if (has('respectBorders')) picture.put_RespectBorders(!!patch.respectBorders);
      props.put_PictureFormPr(picture);
    }

    var checkKeys = ['groupKey', 'choiceName', 'checkLabel'];
    if (checkKeys.some(has)) {
      var check = props.get_CheckBoxPr() || new AscCommon.CSdtCheckBoxPr();
      if (has('groupKey')) check.put_GroupKey(patch.groupKey);
      if (has('choiceName')) check.put_ChoiceName(patch.choiceName);
      if (has('checkLabel')) check.put_Label(patch.checkLabel);
      props.put_CheckBoxPr(check);
    }

    if (has('list')) {
      var C = Asc.c_oAscContentControlSpecificType;
      var combo = props.get_SpecificType() === C.ComboBox;
      var list = combo ? props.get_ComboBoxPr() : props.get_DropDownListPr();
      list.clear();
      patch.list.forEach(function (item) {
        list.add_Item(item.name, item.value);
      });
      if (combo) props.put_ComboBoxPr(list);
      else props.put_DropDownListPr(list);
    }

    if (has('dateFormat') || has('dateLang')) {
      var date = props.get_DateTimePr() || new AscCommon.CSdtDatePickerPr();
      if (has('dateFormat')) date.put_DateFormat(patch.dateFormat);
      if (has('dateLang')) date.put_LangId(patch.dateLang);
      props.put_DateTimePr(date);
      props.put_PlaceholderText(date.get_String());
    }

    api.asc_SetContentControlProperties(props, id);
    return true;
  };

  commands.refsFormDefaultDate = function (id, ms) {
    var pr = new AscCommon.CSdtDatePickerPr();
    pr.put_FullDate(new Date(ms));
    api.asc_SetContentControlDatePickerPr(pr, id, true);
  };

  commands.refsFormDisconnect = function (id, isRadio) {
    var props = api.asc_GetContentControlProperties();
    if (!props) return;
    var key = props.get_NewKey();
    commands.refsFormUpdate(id, isRadio ? {groupKey: key} : {key: key});
  };

  commands.refsFormPreview = function (on, role) {
    var restriction = new AscCommon.CRestrictionSettings();
    restriction.put_OFormRole(role);
    var R = Asc.c_oAscRestrictionType;
    var hooks = host.restrictionHooks || [];
    if (on) api.asc_setRestriction(R.OnlyForms, restriction);
    else if (hooks.length) hooks.forEach(function (apply) { apply(); });
    else api.asc_setRestriction(window.DocsSession && window.DocsSession.commentOnly ? R.OnlyComments : R.None, restriction);
    api.asc_SetPerformContentControlActionByClick(!!on);
    api.asc_SetHighlightRequiredFields(!!on);
  };

  commands.refsFormSavePdf = function () {
    api.asc_DownloadAs(new Asc.asc_CDownloadOptions(Asc.c_oAscFileType.PDF));
  };
})();
