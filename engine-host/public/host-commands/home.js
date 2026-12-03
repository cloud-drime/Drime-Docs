/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: home area commands of
 * the document editor.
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

  function attempt(fn, fallback) {
    try {
      return fn();
    } catch (error) {
      return fallback;
    }
  }

  function has(value) {
    return value !== null && value !== undefined;
  }

  function hex(color) {
    if (!color) return null;
    var toHex = function (v) {
      var s = (v || 0).toString(16);
      return s.length === 1 ? '0' + s : s;
    };
    return (toHex(color.get_r()) + toHex(color.get_g()) + toHex(color.get_b())).toUpperCase();
  }

  function colorFrom(spec) {
    if (spec === 'auto') {
      var auto = new Asc.asc_CColor();
      auto.put_auto(true);
      return auto;
    }
    var isTheme = typeof spec === 'object' && spec.effectId !== undefined;
    var value = parseInt(String(typeof spec === 'object' ? spec.color : spec).replace('#', ''), 16);
    var color = new Asc.asc_CColor();
    color.put_type(isTheme ? Asc.c_oAscColor.COLOR_TYPE_SCHEME : Asc.c_oAscColor.COLOR_TYPE_SRGB);
    color.put_r(value >> 16);
    color.put_g((value & 0xff00) >> 8);
    color.put_b(value & 0xff);
    color.put_a(0xff);
    if (isTheme) color.put_value(spec.effectId);
    return color;
  }

  function colorPlain(color) {
    if (!color) return null;
    if (color.get_auto()) return 'auto';
    var plain = {color: hex(color)};
    if (color.get_type() === Asc.c_oAscColor.COLOR_TYPE_SCHEME) plain.effectValue = color.get_value();
    return plain;
  }

  var stage = document.createElement('div');
  stage.style.cssText = 'position:fixed;left:-20000px;top:0;width:0;height:0;overflow:hidden;';

  function attachStage() {
    if (!stage.parentNode) document.body.appendChild(stage);
  }

  function makeSlots(width, height, count, prefix) {
    attachStage();
    var ids = [];
    for (var i = 0; i < count; i++) {
      var id = prefix + '-' + i + '-' + Date.now().toString(36);
      var slot = document.createElement('div');
      slot.id = id;
      slot.style.cssText = 'position:absolute;left:0;top:0;width:' + width + 'px;height:' + height + 'px;';
      stage.appendChild(slot);
      ids.push(id);
    }
    return ids;
  }

  function freeSlots(ids) {
    ids.forEach(function (id) {
      var slot = document.getElementById(id);
      if (slot) stage.removeChild(slot);
    });
  }

  function whenDrawn(ids, done) {
    var started = performance.now();
    (function check() {
      var ready = ids.every(function (id) {
        var slot = document.getElementById(id);
        return slot && slot.querySelector('canvas');
      });
      if (ready || performance.now() - started > 4000) {
        requestAnimationFrame(function () {
          requestAnimationFrame(done);
        });
        return;
      }
      requestAnimationFrame(check);
    })();
  }

  function collect(ids) {
    return ids.map(function (id) {
      var slot = document.getElementById(id);
      var canvas = slot && slot.querySelector('canvas');
      return canvas ? canvas.toDataURL() : null;
    });
  }

  function reply(requestId, images) {
    emit('docs:home:preview', {requestId: requestId, images: images});
  }

  api.asc_setParagraphStylesSizes(224, 48);

  var painter = null;

  function publishStyles() {
    if (!painter) return;
    emit(
      'docs:home:styles',
      (painter.get_MergedStyles() || []).map(function (style) {
        var name = style.get_Name();
        return {
          name: name,
          image: style.asc_getImage(),
          isDefault: api.asc_IsStyleDefault(name),
          changed: api.asc_IsStyleDefault(name) && api.asc_IsDefaultStyleChanged(name),
        };
      }),
    );
  }

  api.asc_registerCallback('asc_onInitEditorStyles', function (styles) {
    painter = styles;
    publishStyles();
  });

  function fromFormatting(title, withNext, next) {
    var style = api.asc_GetStyleFromFormatting();
    var character = style.get_Link();
    style.put_Name(title);
    character.put_Name(title + '_character');
    if (withNext) style.put_Next(next || null);
    api.asc_AddNewStyle(style);
  }

  commands.homeStyleCreate = function (title, next) {
    fromFormatting(title, true, next);
  };

  var LOOK_FLAGS = ['Bold', 'Italic', 'Underline', 'Strikeout', 'DoubleStrikeout', 'Caps', 'SmallCaps'];

  function selectionLook(document) {
    var range = document.GetRangeBySelect();
    return range ? range.GetTextPr() : null;
  }

  function matchLook(document, name, look) {
    var style = document.GetStyle(name);
    if (!style || !look) return;
    var target = style.GetTextPr();
    var family = look.GetFontFamily();
    if (family) target.SetFontFamily(family);
    var size = look.GetFontSize();
    if (size) target.SetFontSize(size);
    LOOK_FLAGS.forEach(function (flag) {
      var value = attempt(function () {
        return look['Get' + flag]();
      }, undefined);
      if (typeof value === 'boolean' && (value || target['Get' + flag]())) target['Set' + flag](value);
    });
    var color = attempt(function () {
      return look.GetColor();
    }, null);
    if (color) attempt(function () {
      target.SetColor(color);
    });
  }

  function paragraphStyleName(document, title) {
    var style = document.GetStyle(title);
    if (style && style.GetType() === 'paragraph') return title;
    var owner = String(title).replace(/( Char|_character)$/, '');
    var paragraph = owner !== title ? document.GetStyle(owner) : null;
    return paragraph && paragraph.GetType() === 'paragraph' ? owner : title;
  }

  commands.homeStyleUpdate = function (title) {
    return inOneAction(function () {
      var document = api.getJsApi().GetDocument();
      var name = attempt(function () {
        return paragraphStyleName(document, title);
      }, title);
      var look = attempt(function () {
        return selectionLook(document);
      }, null);
      var paragraphs = attempt(function () {
        var range = document.GetRangeBySelect();
        return (range && range.GetAllParagraphs()) || [document.GetCurrentParagraph()];
      }, []);
      fromFormatting(name, false);
      attempt(function () {
        matchLook(document, name, look);
      });
      paragraphs.forEach(function (paragraph) {
        attempt(function () {
          if (paragraph) clearLinkedRuns(document, paragraph);
        });
      });
    });
  };

  function inOneAction(body) {
    if (host.pendingAction) return body();
    host.pendingAction = body;
    try {
      return api.native_callCommand('function(){return DocsBridge.pendingAction();}', '{}');
    } finally {
      host.pendingAction = null;
    }
  }

  function linkedRunStyle(document, style) {
    if (!style || style.GetType() !== 'run') return false;
    var owner = document.GetStyle(style.GetName().replace(/( Char|_character)$/, ''));
    return !!owner && owner.GetType() === 'paragraph';
  }

  function clearLinkedRuns(document, paragraph) {
    for (var i = 0; i < paragraph.GetElementsCount(); i++) {
      var element = paragraph.GetElement(i);
      if (!element || element.GetClassType() !== 'run') continue;
      var text = element.GetTextPr();
      if (linkedRunStyle(document, text.GetStyle())) text.SetStyle(null);
    }
    var mark = paragraph.GetParagraphMarkTextPr();
    if (linkedRunStyle(document, mark.GetStyle())) mark.SetStyle(null);
  }

  commands.homeParagraphStyle = function (name) {
    return inOneAction(function () {
      var document = api.getJsApi().GetDocument();
      var range = attempt(function () {
        return document.GetRangeBySelect();
      }, null);
      var paragraphs = (range && attempt(function () {
        return range.GetAllParagraphs();
      }, null)) || [];
      var single = paragraphs.length === 1;
      if (single) document.RemoveSelection();
      api.put_Style(name);
      if (single) range.Select();
      if (!paragraphs.length) {
        var current = document.GetCurrentParagraph();
        if (current) paragraphs = [current];
      }
      paragraphs.forEach(function (paragraph) {
        attempt(function () {
          clearLinkedRuns(document, paragraph);
        });
      });
    });
  };

  function linkedLook(document, paragraph) {
    var own = paragraph.GetStyle();
    if (own && own.GetName() !== 'Normal') return null;
    var found = null;
    for (var i = 0; i < paragraph.GetElementsCount(); i++) {
      var run = paragraph.GetElement(i);
      if (!run || run.GetClassType() !== 'run' || !run.GetText().trim()) continue;
      var style = run.GetTextPr().GetStyle();
      if (!linkedRunStyle(document, style) || (found && found !== style.GetName())) return null;
      found = style.GetName();
    }
    return found;
  }

  var HEADING_KEYS = {Digit0: 'Normal', Digit1: 'Heading 1', Digit2: 'Heading 2', Digit3: 'Heading 3', Digit4: 'Heading 4', Digit5: 'Heading 5', Digit6: 'Heading 6'};

  function inEditor(target) {
    return !target || target === document.body || target.id === 'area_id' || (target.closest && !!target.closest('#editor_sdk'));
  }

  function headingShortcut(event) {
    if (!HEADING_KEYS[event.code] || event.shiftKey || !event.altKey) return null;
    if (event.getModifierState && event.getModifierState('AltGraph')) return null;
    var mac = /Mac/.test(navigator.platform);
    return (mac ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey) ? HEADING_KEYS[event.code] : null;
  }

  document.addEventListener('keydown', function (event) {
    if (!inEditor(event.target) || event.isComposing) return;
    var style = headingShortcut(event);
    if (style) {
      event.preventDefault();
      event.stopImmediatePropagation();
      commands.homeParagraphStyle(style);
      return;
    }
    if (event.key !== 'Enter' || event.shiftKey || event.ctrlKey || event.metaKey || event.altKey) return;
    var carried = attempt(function () {
      var document = api.getJsApi().GetDocument();
      var paragraph = document.GetCurrentParagraph();
      return !!paragraph && !!linkedLook(document, paragraph);
    }, false);
    if (!carried || typeof host.historyGroup !== 'function') return;
    var finish = host.historyGroup();
    setTimeout(function () {
      attempt(function () {
        inOneAction(function () {
          var document = api.getJsApi().GetDocument();
          var paragraph = document.GetCurrentParagraph();
          if (paragraph && !paragraph.GetText().trim()) clearLinkedRuns(document, paragraph);
        });
      });
      finish();
    }, 0);
  }, true);

  var SPACE_SIDES = {
    before: {have: 'asc_haveSpaceBeforeParagraph', add: 'asc_addSpaceBeforeParagraph', remove: 'asc_removeSpaceBeforeParagraph'},
    after: {have: 'asc_haveSpaceAfterParagraph', add: 'asc_addSpaceAfterParagraph', remove: 'asc_removeSpaceAfterParagraph'},
  };

  function selectedParagraphs(document) {
    var range = document.GetRangeBySelect();
    var paragraphs = range ? range.GetAllParagraphs() : null;
    if (paragraphs && paragraphs.length) return paragraphs;
    var current = document.GetCurrentParagraph();
    return current ? [current] : [];
  }

  function contextualIn(paragraph) {
    var own = paragraph.GetParaPr().GetContextualSpacing();
    if (typeof own === 'boolean') return own;
    var style = paragraph.GetStyle();
    return !!(style && style.GetParaPr().GetContextualSpacing());
  }

  function anyContextual() {
    return !!attempt(function () {
      return selectedParagraphs(api.getJsApi().GetDocument()).some(contextualIn);
    }, false);
  }

  commands.homeSpaceToggle = function (side) {
    var names = SPACE_SIDES[side];
    if (!names) return;
    var contextual = anyContextual();
    var have = !contextual && !!attempt(function () {
      return api[names.have]();
    }, false);
    return inOneAction(function () {
      if (have) {
        api[names.remove]();
        return;
      }
      if (!api[names.have]()) api[names.add]();
      if (contextual) api.put_AddSpaceBetweenPrg(false);
    });
  };

  commands.homeHorizontalLine = function () {
    var document = api.getJsApi().GetDocument();
    var range = attempt(function () {
      return document.GetRangeBySelect();
    }, null);
    if (range && range.GetText()) document.RemoveSelection();
    return api.asc_addHorizontalRule();
  };

  var KEEP_FLAGS = {keepNext: 'put_KeepNext', keepLines: 'put_KeepLines', widowControl: 'put_WidowControl'};

  commands.homeParagraphFlag = function (flag, value) {
    if (KEEP_FLAGS[flag]) api[KEEP_FLAGS[flag]](!!value);
  };

  var DEFAULT_STYLES = ['Normal', 'Title', 'Subtitle', 'Heading 1', 'Heading 2', 'Heading 3', 'Heading 4', 'Heading 5', 'Heading 6'];

  function plainJson(item) {
    var json = item.ToJSON();
    return typeof json === 'string' ? JSON.parse(json) : json;
  }

  function merged(base, own) {
    var out = {};
    [base, own].forEach(function (source) {
      Object.keys(source || {}).forEach(function (key) {
        var value = source[key];
        out[key] = value && typeof value === 'object' && !Array.isArray(value) && out[key] && typeof out[key] === 'object' ? merged(out[key], value) : value;
      });
    });
    return out;
  }

  function lookOf(text, para) {
    var spacing = para.spacing || {};
    var ind = para.ind || {};
    var fonts = text.rFonts || {};
    return {
      font: fonts.ascii || fonts.hAnsi || null,
      size: text.sz || null,
      bold: !!text.b,
      italic: !!text.i,
      underline: !!text.u && text.u !== 'none',
      strike: !!text.strike,
      caps: !!text.caps,
      smallCaps: !!text.smallCaps,
      tracking: typeof text.spacing === 'number' ? text.spacing : 0,
      color: text.color ? {auto: !!text.color.auto, r: text.color.r, g: text.color.g, b: text.color.b} : null,
      before: has(spacing.before) ? spacing.before : null,
      after: has(spacing.after) ? spacing.after : null,
      line: has(spacing.line) ? spacing.line : null,
      lineRule: spacing.lineRule || null,
      jc: para.jc || null,
      indLeft: has(ind.left) ? ind.left : null,
      indRight: has(ind.right) ? ind.right : null,
      indFirst: has(ind.firstLine) ? ind.firstLine : null,
      keepNext: !!para.keepNext,
      keepLines: !!para.keepLines,
      contextual: !!para.contextualSpacing,
    };
  }

  commands.homeStylesCapture = function () {
    var document = api.getJsApi().GetDocument();
    var baseText = plainJson(document.GetDefaultTextPr());
    var basePara = plainJson(document.GetDefaultParaPr());
    var normal = document.GetStyle('Normal');
    var normalJson = normal ? plainJson(normal) : {};
    var normalText = merged(baseText, normalJson.rPr);
    var normalPara = merged(basePara, normalJson.pPr);
    var out = {};
    DEFAULT_STYLES.forEach(function (name) {
      var style = document.GetStyle(name);
      if (!style) return;
      var json = name === 'Normal' ? {} : plainJson(style);
      out[name] = lookOf(merged(normalText, json.rPr), merged(normalPara, json.pPr));
    });
    return out;
  };

  var JC = {start: 'left', left: 'left', end: 'right', right: 'right', center: 'center', both: 'both', distribute: 'both'};
  var LINE_RULES = {auto: 'auto', exact: 'exact', atLeast: 'atLeast'};

  function applyLook(builder, style, look) {
    attempt(function () {
      style.SetTextPr(builder.CreateTextPr());
    });
    var text = style.GetTextPr();
    if (look.font) text.SetFontFamily(look.font);
    if (look.size) text.SetFontSize(look.size);
    text.SetBold(!!look.bold);
    text.SetItalic(!!look.italic);
    text.SetUnderline(!!look.underline);
    text.SetStrikeout(!!look.strike);
    text.SetCaps(!!look.caps);
    text.SetSmallCaps(!!look.smallCaps);
    if (has(look.tracking)) text.SetSpacing(look.tracking);
    if (look.color) attempt(function () {
      text.SetColor(look.color.auto ? builder.AutoColor() : builder.RGB(look.color.r, look.color.g, look.color.b));
    });
    var para = style.GetParaPr();
    if (has(look.before)) para.SetSpacingBefore(look.before);
    if (has(look.after)) para.SetSpacingAfter(look.after);
    if (has(look.line) && LINE_RULES[look.lineRule]) para.SetSpacingLine(look.line, LINE_RULES[look.lineRule]);
    if (JC[look.jc]) para.SetJc(JC[look.jc]);
    if (has(look.indLeft)) para.SetIndLeft(look.indLeft);
    if (has(look.indRight)) para.SetIndRight(look.indRight);
    if (has(look.indFirst)) para.SetIndFirstLine(look.indFirst);
    para.SetKeepNext(!!look.keepNext);
    para.SetKeepLines(!!look.keepLines);
    para.SetContextualSpacing(!!look.contextual);
  }

  commands.homeStylesApply = function (looks) {
    if (!looks || typeof looks !== 'object') return false;
    return inOneAction(function () {
      var builder = api.getJsApi();
      var document = builder.GetDocument();
      var applied = 0;
      DEFAULT_STYLES.forEach(function (name) {
        var style = document.GetStyle(name);
        if (!style || !looks[name]) return;
        attempt(function () {
          applyLook(builder, style, looks[name]);
          applied++;
        });
      });
      return applied;
    });
  };

  var WORD_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';

  function childOf(node, name) {
    for (var item = node ? node.firstElementChild : null; item; item = item.nextElementSibling) {
      if (item.localName === name) return item;
    }
    return null;
  }

  function attrOf(node, name) {
    if (!node) return null;
    var value = node.getAttributeNS(WORD_NS, name);
    return value === null || value === '' ? node.getAttribute('w:' + name) : value;
  }

  function isOn(node) {
    var value = attrOf(node, 'val');
    return !(value === '0' || value === 'false' || value === 'off');
  }

  function numberOf(node, name) {
    var value = attrOf(node, name);
    return value === null || value === '' ? undefined : Number(value);
  }

  function runOf(rPr) {
    var out = {};
    if (!rPr) return out;
    var fonts = childOf(rPr, 'rFonts');
    if (fonts && (attrOf(fonts, 'ascii') || attrOf(fonts, 'hAnsi'))) out.rFonts = {ascii: attrOf(fonts, 'ascii') || attrOf(fonts, 'hAnsi'), hAnsi: attrOf(fonts, 'hAnsi') || attrOf(fonts, 'ascii')};
    var size = childOf(rPr, 'sz');
    if (size) out.sz = numberOf(size, 'val');
    ['b', 'i', 'strike', 'caps', 'smallCaps'].forEach(function (name) {
      var node = childOf(rPr, name);
      if (node) out[name] = isOn(node);
    });
    var underline = childOf(rPr, 'u');
    if (underline) out.u = !!attrOf(underline, 'val') && attrOf(underline, 'val') !== 'none';
    var spacing = childOf(rPr, 'spacing');
    if (spacing) out.spacing = numberOf(spacing, 'val');
    var color = childOf(rPr, 'color');
    if (color) {
      var hex = attrOf(color, 'val');
      out.color = !hex || hex === 'auto' ? {auto: true} : {auto: false, r: parseInt(hex.slice(0, 2), 16), g: parseInt(hex.slice(2, 4), 16), b: parseInt(hex.slice(4, 6), 16)};
    }
    return out;
  }

  function paraOf(pPr) {
    var out = {};
    if (!pPr) return out;
    var spacing = childOf(pPr, 'spacing');
    if (spacing) {
      out.spacing = {};
      ['before', 'after', 'line'].forEach(function (name) {
        var value = numberOf(spacing, name);
        if (value !== undefined) out.spacing[name] = value;
      });
      if (out.spacing.line !== undefined) out.spacing.lineRule = attrOf(spacing, 'lineRule') || 'auto';
    }
    var jc = childOf(pPr, 'jc');
    if (jc) out.jc = attrOf(jc, 'val');
    var ind = childOf(pPr, 'ind');
    if (ind) {
      out.ind = {};
      var left = numberOf(ind, 'left');
      if (left === undefined) left = numberOf(ind, 'start');
      var right = numberOf(ind, 'right');
      if (right === undefined) right = numberOf(ind, 'end');
      var hanging = numberOf(ind, 'hanging');
      var first = hanging !== undefined ? -hanging : numberOf(ind, 'firstLine');
      if (left !== undefined) out.ind.left = left;
      if (right !== undefined) out.ind.right = right;
      if (first !== undefined) out.ind.firstLine = first;
    }
    ['keepNext', 'keepLines', 'contextualSpacing'].forEach(function (name) {
      var node = childOf(pPr, name);
      if (node) out[name] = isOn(node);
    });
    return out;
  }

  function looksFromXml(xml) {
    var root = new DOMParser().parseFromString(xml, 'application/xml').documentElement;
    if (!root || root.localName !== 'styles') return null;
    var defaults = childOf(root, 'docDefaults');
    var baseText = runOf(childOf(childOf(defaults, 'rPrDefault'), 'rPr'));
    var basePara = paraOf(childOf(childOf(defaults, 'pPrDefault'), 'pPr'));
    var byId = {};
    var byName = {};
    for (var node = root.firstElementChild; node; node = node.nextElementSibling) {
      if (node.localName !== 'style' || attrOf(node, 'type') !== 'paragraph') continue;
      var entry = {
        id: attrOf(node, 'styleId'),
        name: attrOf(childOf(node, 'name'), 'val') || '',
        basedOn: attrOf(childOf(node, 'basedOn'), 'val'),
        text: runOf(childOf(node, 'rPr')),
        para: paraOf(childOf(node, 'pPr')),
      };
      byId[entry.id] = entry;
      byName[entry.name.toLowerCase()] = entry;
    }
    function resolved(entry, depth) {
      var base = entry.basedOn && byId[entry.basedOn] && depth < 10 ? resolved(byId[entry.basedOn], depth + 1) : {text: baseText, para: basePara};
      return {text: merged(base.text, entry.text), para: merged(base.para, entry.para)};
    }
    var looks = {};
    DEFAULT_STYLES.forEach(function (name) {
      var entry = byName[name.toLowerCase()];
      var effective = entry ? resolved(entry, 0) : {text: baseText, para: basePara};
      var look = lookOf(effective.text, effective.para);
      if (!look.color) look.color = {auto: true};
      if (!look.jc) look.jc = 'left';
      ['before', 'after', 'indLeft', 'indRight', 'indFirst'].forEach(function (key) {
        if (!has(look[key])) look[key] = 0;
      });
      if (!has(look.line)) {
        look.line = 240;
        look.lineRule = 'auto';
      }
      looks[name] = look;
    });
    return looks;
  }

  commands.homeStylesReset = function (xml) {
    var looks = xml ? attempt(function () {
      return looksFromXml(xml);
    }, null) : null;
    if (!looks) return commands.homeStylesRestoreAll();
    return commands.homeStylesApply(looks);
  };

  commands.homeStylesRestoreAll = function () {
    (painter.get_MergedStyles() || []).forEach(function (style) {
      if (api.asc_IsStyleDefault(style.get_Name())) api.asc_RemoveStyle(style.get_Name());
    });
  };

  var selection = [];
  var lostConnect = false;
  var scheduled = false;

  function scheduleState() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(flushState);
  }

  function protection() {
    var props = attempt(function () {
      return api.asc_getDocumentProtection();
    }, null);
    var type = props ? props.asc_getEditType() : Asc.c_oAscEDocProtect.None;
    return {
      readOnly: type === Asc.c_oAscEDocProtect.ReadOnly,
      commentsOnly: type === Asc.c_oAscEDocProtect.Comments,
      reviewOnly: type === Asc.c_oAscEDocProtect.TrackedChanges,
      formsOnly: type === Asc.c_oAscEDocProtect.Forms,
    };
  }

  function computeState() {
    var protect = protection();
    var s = {
      ready: true,
      paragraphLocked: false,
      headerLocked: false,
      imageLocked: false,
      inHeader: false,
      inChart: false,
      inEquation: false,
      equationCommon: false,
      inImage: false,
      inPara: false,
      inTable: false,
      canAddTable: false,
      canAddImage: false,
      inSmartArt: false,
      inSmartArtInternal: false,
      docLockViewText: protect.readOnly,
      docLockViewPara: protect.readOnly,
      docLockViewIns: protect.readOnly,
      docLockCommentsText: protect.commentsOnly,
      docLockCommentsPara: protect.commentsOnly,
      docLockCommentsIns: protect.commentsOnly,
      docLockForms: protect.formsOnly,
      docLockReview: protect.reviewOnly,
    };
    var T = Asc.c_oAscTypeSelectElement;
    var framePr;
    var enableDropCap;

    selection.forEach(function (item) {
      var type = item.get_ObjectType();
      var pr = item.get_ObjectValue();
      if (type === T.Paragraph) {
        s.paragraphLocked = pr.get_Locked();
        s.canAddTable = pr.get_CanAddTable();
        s.canAddImage = pr.get_CanAddImage();
        framePr = pr;
        s.inPara = true;
      } else if (type === T.Header) {
        s.headerLocked = pr.get_Locked();
        s.inHeader = true;
      } else if (type === T.Image) {
        s.inImage = true;
        s.imageLocked = pr.get_Locked();
        if (pr.get_ChartProperties()) {
          s.inChart = !!attempt(function () {
            return api.asc_getChartSettings(true);
          }, false);
        }
        var shape = pr.get_ShapeProperties();
        if (shape) {
          s.inSmartArt = !!shape.asc_getFromSmartArt();
          s.inSmartArtInternal = !!shape.asc_getFromSmartArtInternal();
        }
      } else if (type === T.Math) {
        s.inEquation = true;
        if (Asc.c_oAscMathInterfaceType.Common === pr.get_Type()) s.equationCommon = true;
      } else if (type === T.UnProtectedRegion && (protect.readOnly || protect.commentsOnly)) {
        s.docLockViewText = protect.readOnly && !pr.get_canEditText();
        s.docLockViewPara = protect.readOnly && !pr.get_canEditPara();
        s.docLockViewIns = protect.readOnly && !pr.get_canInsObject();
        s.docLockCommentsText = protect.commentsOnly && !pr.get_canEditText();
        s.docLockCommentsPara = protect.commentsOnly && !pr.get_canEditPara();
        s.docLockCommentsIns = protect.commentsOnly && !pr.get_canInsObject();
      }
      if (type === T.Table || type === T.Header || type === T.Image) {
        enableDropCap = false;
        if (type === T.Table) s.inTable = true;
      }
      if (enableDropCap !== false && type === T.Paragraph) enableDropCap = true;
    });

    s.richDelLock = framePr ? !framePr.can_DeleteBlockContentControl() : false;
    s.richEditLock = framePr ? !framePr.can_EditBlockContentControl() : false;
    s.plainDelLock = framePr ? !framePr.can_DeleteInlineContentControl() : false;
    s.plainEditLock = framePr ? !framePr.can_EditInlineContentControl() : false;

    s.inControl = !!api.asc_IsContentControl();
    var control = s.inControl ? api.asc_GetContentControlProperties() : null;
    var lock = control ? control.get_Lock() : Asc.c_oAscSdtLockType.Unlocked;
    if (lock === undefined) lock = Asc.c_oAscSdtLockType.Unlocked;
    s.controlPlain = control ? control.get_ContentControlType() === Asc.c_oAscSdtLevelType.Inline : false;
    s.contentLocked = lock === Asc.c_oAscSdtLockType.SdtContentLocked || lock === Asc.c_oAscSdtLockType.ContentLocked;
    var form = control ? control.get_FormPr() : null;
    s.fixedForm = !!(form && form.get_Fixed());

    s.inFootnote = !!(api.asc_IsCursorInFootnote() || api.asc_IsCursorInEndnote());
    s.canAddQuotedComment = !!api.can_AddQuotedComment();
    s.lostConnect = lostConnect;
    s.previewReview = attempt(function () {
      var mode = api.asc_GetDisplayModeInReview();
      return mode === Asc.c_oAscDisplayModeInReview.Final || mode === Asc.c_oAscDisplayModeInReview.Original;
    }, false);

    var dropCap = {enabled: false, advancedDisabled: true, value: -1};
    if (enableDropCap && framePr) {
      var frame = framePr.get_FramePr();
      var dropValue = Asc.c_oAscDropCap.None;
      var enabled;
      if (frame !== undefined) {
        dropValue = frame.get_DropCap();
        enabled = dropValue === Asc.c_oAscDropCap.Drop || dropValue === Asc.c_oAscDropCap.Margin;
        dropCap.advancedDisabled = false;
      } else {
        enabled = framePr.get_CanAddDropCap();
      }
      dropCap.enabled = !!enabled;
      if (enabled) dropCap.value = dropValue;
    }
    s.dropCap = dropCap;

    var listId = api.asc_GetCurrentNumberingId();
    var level = api.asc_GetCurrentNumberingLvl();
    var format = listId !== null ? api.asc_GetNumberingPr(listId).get_Lvl(level).get_Format() : Asc.c_oAscNumberingFormat.None;
    var None = Asc.c_oAscNumberingFormat.None;
    var Bullet = Asc.c_oAscNumberingFormat.Bullet;
    s.listLevel = level;
    s.bulletsPressed = format === Bullet || (format === None && listId !== null);
    s.numbersPressed = format !== None && format !== Bullet;
    s.inList = listId !== null;

    var textProps = api.get_TextProps();
    var textPr = textProps && textProps.get_TextPr();
    var highlight;
    s.mixed = {bold: false, italic: false, underline: false, strikeout: false, size: false, font: false};
    if (textPr) {
      var family = textPr.get_FontFamily();
      s.mixed = {
        bold: textPr.get_Bold() === null || textPr.get_Bold() === undefined,
        italic: textPr.get_Italic() === null || textPr.get_Italic() === undefined,
        underline: textPr.get_Underline() === null || textPr.get_Underline() === undefined,
        strikeout: textPr.get_Strikeout() === null || textPr.get_Strikeout() === undefined,
        size: textPr.get_FontSize() === null || textPr.get_FontSize() === undefined,
        font: !family || !family.get_Name(),
      };
      var mark = textPr.get_HighLight();
      if (mark === -1) highlight = 'none';
      else if (mark === null || mark === undefined) highlight = null;
      else highlight = mark.get_hex().toUpperCase();
    }
    s.highlight = highlight === undefined ? null : highlight;

    var para = attempt(paragraphSelection, null);
    s.contextualSpacing = !!(para && para.get_ContextualSpacing());
    s.keepNext = !!(para && para.get_KeepNext());
    s.keepLines = !!(para && para.get_KeepLines());
    s.widowControl = !!(para && para.get_WidowControl());
    s.haveSpaceBefore = !s.contextualSpacing && !!attempt(function () {
      return api.asc_haveSpaceBeforeParagraph();
    }, false);
    s.haveSpaceAfter = !s.contextualSpacing && !!attempt(function () {
      return api.asc_haveSpaceAfterParagraph();
    }, false);
    s.rtl = !!api.asc_isRtlTextDirection();
    var config = host.config();
    s.canCopy = !config || (config.document.permissions || {}).copy !== false;
    return s;
  }

  function flushState() {
    scheduled = false;
    var state = attempt(computeState, null);
    if (state) emit('docs:home:state', state);
  }

  api.asc_registerCallback('asc_onFocusObject', function (selected) {
    selection = selected || [];
    scheduleState();
  });
  [
    'asc_onTextHighLight',
    'asc_onChangeDocumentProtection',
    'asc_onDocumentContentReady',
    'asc_onParaSpacingLine',
    'asc_onTextDirection',
    'asc_onBold',
    'asc_onItalic',
    'asc_onUnderline',
    'asc_onStrikeout',
    'asc_onFontSize',
    'asc_onFontFamily',
  ].forEach(function (name) {
    api.asc_registerCallback(name, scheduleState);
  });
  api.asc_registerCallback('asc_onCoAuthoringDisconnect', function () {
    lostConnect = true;
    scheduleState();
  });

  var SPECIAL_PASTE = [
    'paste',
    'sourceformatting',
    'keepTextOnly',
    'insertAsNestedTable',
    'overwriteCells',
    'sourceFormattingEmbedding',
    'destinationFormattingEmbedding',
    'sourceFormattingLink',
    'destinationFormattingLink',
    'picture',
    'uniteList',
    'doNotUniteList',
  ];

  api.asc_registerCallback('asc_onShowSpecialPasteOptions', function (props) {
    var options = props.asc_getOptions() || [];
    emit('docs:home:paste', {
      last: props.asc_getLastSelectedPasteProperty(),
      options: options.map(function (value) {
        var key = SPECIAL_PASTE.filter(function (name) {
          return Asc.c_oSpecialPasteProps[name] === value;
        })[0];
        return {value: value, key: key || String(value)};
      }),
    });
  });
  api.asc_registerCallback('asc_onHideSpecialPasteOptions', function () {
    emit('docs:home:paste', null);
  });

  function publishLibrary() {
    var lang = ((host.config() || {editorConfig: {}}).editorConfig.lang || 'en').replace('_', '-').toLowerCase();
    var read = function (name) {
      return fetch('/web-apps/apps/documenteditor/main/resources/numbering/' + name, {credentials: 'same-origin'})
        .then(function (response) {
          return response.ok ? response.json() : {};
        })
        .then(function (json) {
          var presets = json[lang] || json[lang.split('-')[0]] || null;
          return presets
            ? presets.map(function (item) {
                return JSON.stringify(item);
              })
            : null;
        })
        .catch(function () {
          return null;
        });
    };
    Promise.all([read('numbering-lists.json'), read('multilevel-lists.json')]).then(function (lists) {
      emit('docs:home:list-library', {numbers: lists[0], multi: lists[1]});
    });
  }

  api.asc_registerCallback('asc_onDocumentContentReady', publishLibrary);

  var PREVIEW_SIZE = {0: [40, 40], 1: [80, 80], 2: [80, 80]};

  commands.homeRenderListPreviews = function (requestId, type, infos) {
    var size = PREVIEW_SIZE[type];
    var ids = makeSlots(size[0], size[1], infos.length, 'docs-list');
    api.SetDrawImagePreviewBulletForMenu(
      infos.map(function (info, index) {
        return {numberingInfo: JSON.parse(info), divId: ids[index]};
      }),
      type,
    );
    whenDrawn(ids, function () {
      reply(requestId, collect(ids));
      freeSlots(ids);
    });
  };

  commands.homeRenderLevelPreviews = function (requestId) {
    var listId = api.asc_GetCurrentNumberingId();
    if (listId === null) {
      reply(requestId, []);
      return;
    }
    var ids = makeSlots(160, 22, 9, 'docs-level');
    api.SetDrawImagePreviewBulletChangeListLevel(ids, api.asc_GetNumberingPr(listId));
    whenDrawn(ids, function () {
      reply(requestId, collect(ids));
      freeSlots(ids);
    });
  };

  commands.homeListTypes = function () {
    var lang = attempt(function () {
      return api.asc_GetPossibleNumberingLanguage();
    }, null);
    return (Asc.c_oAscAllNumberingTypes || []).map(function (type) {
      return {
        value: type,
        label: [1, 2, 3]
          .map(function (n) {
            return AscCommon.IntToNumberFormat(n, type, lang);
          })
          .join(', ') + ',...',
      };
    });
  };

  var session = null;
  var F = function () {
    return Asc.c_oAscNumberingFormat;
  };

  function levelPlain(props) {
    var color = props.get_Color();
    return {
      format: props.get_Format(),
      text: (props.get_Text() || []).map(function (item) {
        return {type: item.get_Type(), value: item.get_Value()};
      }),
      align: props.get_Align(),
      fontFamily: props.get_FontFamily() || '',
      fontSize: props.get_FontSize() || -1,
      bold: props.get_Bold() === true,
      italic: props.get_Italic() === true,
      color: color === undefined ? 'text' : colorPlain(color),
      start: props.get_Start(),
      numberPosition: props.get_NumberPosition(),
      indentSize: props.get_IndentSize(),
      suff: props.get_Suff(),
      restart: props.get_Restart() === -1,
      stopTab: has(props.get_StopTab()) ? props.get_StopTab() : null,
    };
  }

  function formatString(levelProps) {
    var parts = {text: '', indexes: []};
    var level = session.level;
    if (levelProps.get_Format() === F().Bullet) {
      var symbol = (levelProps.get_Text() || [])[0];
      parts.text = symbol ? symbol.get_Value() : '';
      parts.isBullet = true;
      return parts;
    }
    var isLgl = session.props.get_Lvl(level).get_IsLgl();
    (levelProps.get_Text() || []).forEach(function (item, index) {
      if (item.get_Type() === Asc.c_oAscNumberingLvlTextType.Text) {
        parts.text += item.get_Value().toString();
      } else if (item.get_Type() === Asc.c_oAscNumberingLvlTextType.Num) {
        var num = item.get_Value();
        if (session.levels[num] === undefined) session.levels[num] = session.props.get_Lvl(num);
        var entry = {start: parts.text.length, index: index, level: num};
        var lvl = session.levels[num];
        var fmt = lvl.get_Format();
        if (isLgl && fmt !== F().Decimal && fmt !== F().DecimalZero) fmt = F().Decimal;
        parts.text += AscCommon.IntToNumberFormat(lvl.get_Start(), fmt, session.lang);
        entry.end = parts.text.length;
        parts.indexes.push(entry);
      }
    });
    return parts;
  }

  function sessionPayload() {
    var current = session.levels[session.level];
    var format = formatString(current);
    var includable = [];
    for (var lvl = 0; lvl < session.level; lvl++) {
      var f = session.props.get_Lvl(lvl).get_Format();
      if (f !== F().None && f !== F().Bullet) includable.push(lvl);
    }
    var startFormat = current.get_Format();
    return {
      type: session.type,
      isNew: session.isNew,
      level: session.level,
      props: levelPlain(current),
      format: format,
      includable: includable,
      minStart: AscCommon.IntToNumberFormat(0, startFormat) !== '' ? 0 : 1,
    };
  }

  function drawListPreview() {
    api.SetDrawImagePreviewBullet(session.slot, session.props, session.level, session.type === 2);
  }

  commands.homeListDialogOpen = function (type, seed) {
    var listId = api.asc_GetCurrentNumberingId();
    var level = api.asc_GetCurrentNumberingLvl();
    var levelProps = listId === null ? null : api.asc_GetNumberingPr(listId);
    var format = listId === null ? F().None : levelProps.get_Lvl(level).get_Format();
    var isNew =
      listId === null ||
      (type === 0 && !(format === F().Bullet || format === F().None)) ||
      (type === 1 && format === F().Bullet);
    var props = isNew ? new Asc.CAscNumbering() : levelProps;
    if (isNew && seed) props.put_FromJSON(seed);
    var seedHasHeadings = !!seed && seed.indexOf('"Headings"') !== -1;
    var height = type === 2 ? 235 : 208;
    var slot = makeSlots(type === 2 ? 340 : 288, height, 1, 'docs-list-preview')[0];
    session = {
      type: type,
      listId: listId,
      isNew: isNew,
      seedHasHeadings: seedHasHeadings,
      props: props,
      level: isNew ? 0 : level,
      levels: [],
      slot: slot,
      lang: attempt(function () {
        return api.asc_GetPossibleNumberingLanguage();
      }, null),
    };
    session.levels[session.level] = props.get_Lvl(session.level) || new Asc.CAscNumberingLvl(session.level);
    var current = session.levels[session.level];
    if (current.get_Start() === 0 && AscCommon.IntToNumberFormat(0, current.get_Format()) === '') current.put_Start(1);
    return sessionPayload();
  };

  commands.homeListDialogPreview = function (requestId) {
    if (!session) return;
    var canvas = document.querySelector('#' + session.slot + ' canvas');
    if (canvas) canvas.remove();
    drawListPreview();
    whenDrawn([session.slot], function () {
      reply(requestId, collect([session.slot]));
    });
  };

  commands.homeListDialogLevel = function (level) {
    session.level = level;
    if (session.levels[level] === undefined) session.levels[level] = session.props.get_Lvl(level);
    var current = session.levels[level];
    if (current.get_Start() === 0 && AscCommon.IntToNumberFormat(0, current.get_Format()) === '') current.put_Start(1);
    return sessionPayload();
  };

  commands.homeListDialogSet = function (patch) {
    var current = session.levels[session.level];
    Object.keys(patch).forEach(function (key) {
      var value = patch[key];
      switch (key) {
        case 'format': {
          var previous = current.get_Format();
          current.put_Format(value);
          if (value === F().Bullet) {
            current.put_FontFamily(patch.fontFamily);
            current.put_Text([new Asc.CAscNumberingLvlText()]);
            current.get_Text()[0].put_Value(patch.symbol);
          } else if (previous === F().Bullet) {
            current.put_FontFamily(undefined);
            current.put_Text([new Asc.CAscNumberingLvlText()]);
            current.get_Text()[0].put_Type(Asc.c_oAscNumberingLvlTextType.Num);
            current.get_Text()[0].put_Value(session.level);
          } else if (previous === F().None) {
            var text = current.get_Text() || [];
            var at = patch.insertAt === undefined ? text.length : patch.insertAt;
            text.splice(at, 0, new Asc.CAscNumberingLvlText(Asc.c_oAscNumberingLvlTextType.Num, session.level));
            current.put_Text(text);
          }
          break;
        }
        case 'symbol':
        case 'insertAt':
          break;
        case 'fontFamily':
          if (patch.format === undefined) current.put_FontFamily(value || undefined);
          break;
        case 'color':
          if (value === 'text') current.put_Color(undefined);
          else current.put_Color(colorFrom(value));
          break;
        case 'fontSize':
          current.put_FontSize(value > 0 ? value : undefined);
          break;
        case 'align':
          current.put_Align(value);
          break;
        case 'bold':
          current.put_Bold(value);
          break;
        case 'italic':
          current.put_Italic(value);
          break;
        case 'start':
          current.put_Start(value);
          break;
        case 'numberPosition':
          current.put_NumberPosition(value);
          break;
        case 'indentSize':
          current.put_IndentSize(value);
          break;
        case 'suff':
          current.put_Suff(value);
          break;
        case 'restart':
          current.put_Restart(value ? -1 : 0);
          break;
        case 'stopTab':
          current.put_StopTab(value);
          break;
      }
    });
    return sessionPayload();
  };

  function positionToIndex(position, indexes) {
    indexes.forEach(function (item) {
      if (item.end < position) position -= item.end - item.start - 1;
    });
    return position;
  }

  commands.homeListDialogFormatInput = function (value, start, end) {
    var current = session.levels[session.level];
    var before = formatString(current);
    var inserted = value.slice(start, value.length - (before.text.length - end));
    var startIndex = positionToIndex(start, before.indexes);
    var endIndex = positionToIndex(end, before.indexes);
    var text = current.get_Text() || [];
    var next = text.slice(0, startIndex);
    inserted.split('').forEach(function (char) {
      next.push(new Asc.CAscNumberingLvlText(Asc.c_oAscNumberingLvlTextType.Text, char));
    });
    next = next.concat(text.slice(endIndex, text.length));
    current.put_Text(next);
    var after = formatString(current);
    var hasOwnLevel = after.indexes.some(function (item) {
      return item.level === session.level;
    });
    if (!hasOwnLevel) current.put_Format(F().None);
    return sessionPayload();
  };

  commands.homeListDialogIncludeLevel = function (level, caret) {
    var current = session.levels[session.level];
    var text = current.get_Text() || [];
    var indexes = formatString(current).indexes;
    indexes.forEach(function (item) {
      if (item.level === level) {
        text.splice(item.index, 1);
        if (item.end < caret) caret -= item.end - item.start;
      } else if (item.end < caret) {
        caret -= item.end - item.start - 1;
      }
    });
    text.splice(caret, 0, new Asc.CAscNumberingLvlText(Asc.c_oAscNumberingLvlTextType.Num, level));
    current.put_Text(text);
    return sessionPayload();
  };

  commands.homeListDialogApply = function () {
    var info = session.props.get_JSONNumbering(session.type !== 2);
    if (session.isNew && !session.seedHasHeadings) delete info.Headings;
    if (session.isNew) {
      api.put_ListTypeCustom(info);
    } else {
      var props = [];
      var numbers = [];
      for (var i = 0; i < 9; i++) {
        if (session.levels[i] === undefined) continue;
        props.push(session.levels[i]);
        numbers.push(i);
      }
      api.asc_ChangeNumberingLvl(session.listId, props.length === 1 ? props[0] : props, numbers.length === 1 ? numbers[0] : numbers);
    }
    return JSON.stringify(info);
  };

  commands.homeListDialogClose = function () {
    if (session) freeSlots([session.slot]);
    session = null;
  };

  commands.homeListSelect = function (numberingInfo) {
    api.put_ListTypeCustom(JSON.parse(numberingInfo));
  };

  commands.homeListIsPreset = function (infos, single) {
    return infos.map(function (info) {
      return api.asc_IsCurrentNumberingPreset(info, single);
    });
  };

  function paragraphSelection() {
    var elements = api.getSelectedElements() || [];
    for (var i = elements.length - 1; i >= 0; i--) {
      if (elements[i].get_ObjectType() === Asc.c_oAscTypeSelectElement.Paragraph) return elements[i].get_ObjectValue();
    }
    return null;
  }

  function borderPlain(border) {
    if (!has(border)) return null;
    return {
      value: border.get_Value(),
      size: border.get_Size(),
      space: border.get_Space(),
      color: colorPlain(border.get_Color()),
    };
  }

  function bordersPlain(borders) {
    return borders
      ? {
          left: borderPlain(borders.get_Left()),
          top: borderPlain(borders.get_Top()),
          right: borderPlain(borders.get_Right()),
          bottom: borderPlain(borders.get_Bottom()),
          between: borderPlain(borders.get_Between()),
        }
      : null;
  }

  function shadePlain(shade) {
    if (!shade) return {color: null, none: true};
    if (shade.get_Value() === Asc.c_oAscShdClear && shade.get_Color()) return {color: colorPlain(shade.get_Color())};
    return {color: null, none: true};
  }

  function borderFrom(spec, keepSpace) {
    var border = new Asc.asc_CTextBorder();
    if (spec && spec.value === 1) {
      border.put_Value(1);
      border.put_Size(spec.size);
      if (spec.color) border.put_Color(colorFrom(spec.color));
      if (has(spec.space)) border.put_Space(spec.space);
      else if (keepSpace !== undefined) border.put_Space(keepSpace);
    } else {
      border.put_Color(new Asc.asc_CColor());
      border.put_Value(0);
      border.put_Space(0);
    }
    return border;
  }

  function bordersFrom(spec) {
    var borders = new Asc.asc_CParagraphBorders();
    var sides = {Left: 'left', Top: 'top', Right: 'right', Bottom: 'bottom', Between: 'between'};
    Object.keys(sides).forEach(function (side) {
      if (spec[sides[side]] !== undefined) borders['put_' + side](borderFrom(spec[sides[side]]));
    });
    return borders;
  }

  function shadeFrom(spec) {
    var shade = new Asc.asc_CParagraphShd();
    if (spec === null || spec === 'transparent') {
      shade.put_Value(Asc.c_oAscShdNil);
    } else {
      shade.put_Value(Asc.c_oAscShdClear);
      shade.put_Color(colorFrom(spec));
    }
    return shade;
  }

  commands.homeParagraphGet = function () {
    var pr = paragraphSelection();
    if (!pr) return null;
    var spacing = pr.get_Spacing();
    var ind = pr.get_Ind();
    var tabs = pr.get_Tabs();
    var list = [];
    if (tabs) {
      for (var i = 0; i < tabs.get_Count(); i++) {
        var tab = tabs.get_Tab(i);
        list.push({pos: tab.get_Pos(), align: tab.get_Value(), leader: tab.get_Leader()});
      }
    }
    var elements = api.getSelectedElements() || [];
    var inChart = false;
    var inSmartArt = false;
    elements.forEach(function (item) {
      if (item.get_ObjectType() === Asc.c_oAscTypeSelectElement.Image) {
        var value = item.get_ObjectValue();
        if (value.get_ChartProperties()) inChart = true;
        var shape = value.get_ShapeProperties();
        if (shape && shape.asc_getFromSmartArtInternal()) inSmartArt = true;
      }
    });
    return {
      ind: ind ? {left: ind.get_Left(), right: ind.get_Right(), firstLine: ind.get_FirstLine()} : null,
      spacing: spacing
        ? {line: spacing.get_Line(), lineRule: spacing.get_LineRule(), before: spacing.get_Before(), after: spacing.get_After()}
        : null,
      contextualSpacing: pr.get_ContextualSpacing(),
      jc: pr.get_Jc(),
      rtl: pr.asc_getRtlDirection(),
      keepLines: pr.get_KeepLines(),
      keepNext: pr.get_KeepNext(),
      pageBreakBefore: pr.get_PageBreakBefore(),
      widowControl: pr.get_WidowControl(),
      suppressLineNumbers: pr.get_SuppressLineNumbers(),
      outlineLvl: pr.get_OutlineLvl(),
      outlineLvlStyle: !!pr.get_OutlineLvlStyle(),
      ligatures: pr.get_Ligatures(),
      borders: bordersPlain(pr.get_Borders()),
      shade: shadePlain(pr.get_Shade()),
      strikeout: pr.get_Strikeout(),
      dStrikeout: pr.get_DStrikeout(),
      subscript: pr.get_Subscript(),
      superscript: pr.get_Superscript(),
      smallCaps: pr.get_SmallCaps(),
      allCaps: pr.get_AllCaps(),
      textSpacing: pr.get_TextSpacing(),
      position: pr.get_Position(),
      defaultTab: pr.get_DefaultTab(),
      tabs: list,
      hideTextOnly: inChart || inSmartArt,
    };
  };

  var PARAGRAPH_FLAGS = {
    contextualSpacing: 'asc_putContextualSpacing',
    keepLines: 'put_KeepLines',
    keepNext: 'put_KeepNext',
    pageBreakBefore: 'put_PageBreakBefore',
    widowControl: 'put_WidowControl',
    suppressLineNumbers: 'put_SuppressLineNumbers',
    strikeout: 'put_Strikeout',
    dStrikeout: 'put_DStrikeout',
    subscript: 'put_Subscript',
    superscript: 'put_Superscript',
    smallCaps: 'put_SmallCaps',
    allCaps: 'put_AllCaps',
    textSpacing: 'put_TextSpacing',
    position: 'put_Position',
    defaultTab: 'put_DefaultTab',
    ligatures: 'put_Ligatures',
  };

  function applyParagraphFlags(target, change) {
    Object.keys(PARAGRAPH_FLAGS).forEach(function (key) {
      if (change[key] !== undefined) target[PARAGRAPH_FLAGS[key]](change[key]);
    });
  }

  commands.homeParagraphApply = function (change, original) {
    var props = new Asc.asc_CParagraphProperty();
    applyParagraphFlags(props, change);
    if (change.jc !== undefined) props.asc_putJc(change.jc > -1 ? change.jc : null);
    if (change.outlineLvl !== undefined) props.put_OutlineLvl(change.outlineLvl > -1 ? change.outlineLvl : null);
    if (change.rtl !== undefined) props.asc_putRtlDirection(change.rtl);
    if (change.ind) {
      var ind = new Asc.asc_CParagraphInd();
      if (change.ind.right !== undefined) ind.put_Right(change.ind.right);
      var left = change.ind.left;
      var first = change.ind.firstLine;
      if (first !== undefined) ind.put_FirstLine(first);
      var originalLeft = original && original.ind ? original.ind.left : null;
      var originalFirst = original && original.ind ? original.ind.firstLine : null;
      if (originalFirst < 0 && originalLeft !== null) originalLeft = originalLeft + originalFirst;
      if ((left !== undefined || first !== undefined) && (first < 0 || originalFirst < 0)) {
        if (first < 0 || first === undefined || first === null) {
          if (first === undefined || first === null) first = originalFirst;
          if (left === undefined || left === null) left = originalLeft;
          if (left !== undefined && left !== null) ind.put_Left(left - first);
        } else {
          if (left === undefined || left === null) left = originalLeft;
          if (left !== undefined && left !== null) ind.put_Left(left);
        }
      } else if (left !== undefined) {
        ind.put_Left(left);
      }
      props.put_Ind(ind);
    }
    if (change.spacing) {
      var base = paragraphSelection();
      var spacing = new Asc.asc_CParagraphProperty(base).get_Spacing();
      if (change.spacing.before !== undefined) spacing.put_Before(change.spacing.before);
      if (change.spacing.after !== undefined) spacing.put_After(change.spacing.after);
      if (change.spacing.lineRule !== undefined) spacing.put_LineRule(change.spacing.lineRule);
      if (change.spacing.line !== undefined) spacing.put_Line(change.spacing.line);
      props.asc_putSpacing(spacing);
      if (change.contextualSpacing === undefined && (change.spacing.before || change.spacing.after) && anyContextual()) props.asc_putContextualSpacing(false);
    }
    if (change.borders) props.put_Borders(bordersFrom(change.borders));
    if (change.margins) {
      var originalBorders = original && original.borders;
      var target = props.get_Borders();
      if (!target) {
        props.put_Borders(new Asc.asc_CParagraphBorders());
        target = props.get_Borders();
      }
      var sides = {Left: 'left', Top: 'top', Right: 'right', Bottom: 'bottom'};
      Object.keys(sides).forEach(function (side) {
        var key = sides[side];
        if (change.margins[key] === undefined) return;
        if (!has(target['get_' + side]()) && originalBorders && originalBorders[key]) {
          target['put_' + side](borderFrom(originalBorders[key]));
        }
        var border = target['get_' + side]();
        if (border && border.get_Value() === 1) border.put_Space(change.margins[key]);
      });
      if (change.margins.bottom !== undefined) {
        if (!has(target.get_Between()) && originalBorders && originalBorders.between) {
          target.put_Between(borderFrom(originalBorders.between));
        }
        var between = target.get_Between();
        if (between && between.get_Value() === 1) between.put_Space(change.margins.bottom);
      }
    }
    if (change.shade !== undefined) props.put_Shade(shadeFrom(change.shade));
    if (change.tabs) {
      props.put_Tabs(new Asc.asc_CParagraphTabs());
      change.tabs.forEach(function (tab) {
        props.get_Tabs().add_Tab(new Asc.asc_CParagraphTab(tab.pos, tab.align, tab.leader));
      });
    }
    api.paraApply(props);
  };

  commands.homeParagraphPreview = function (requestId, change) {
    var base = paragraphSelection();
    var props = base ? new Asc.asc_CParagraphProperty(base) : new Asc.asc_CParagraphProperty();
    applyParagraphFlags(props, change);
    var ids = makeSlots(516, 84, 1, 'docs-para-preview');
    api.SetDrawImagePlaceParagraph(ids[0], props);
    whenDrawn(ids, function () {
      reply(requestId, collect(ids));
      var canvas = document.querySelector('#' + ids[0] + ' canvas');
      if (canvas) canvas.remove();
      freeSlots(ids);
    });
  };

  commands.homeDropCapSet = function (value) {
    if (value === Asc.c_oAscDropCap.None) {
      api.removeDropcap(true);
      return;
    }
    var pr = paragraphSelection();
    if (!pr) return;
    if (pr.get_FramePr() !== undefined) {
      var frame = new Asc.asc_CParagraphFrame();
      frame.put_FromDropCapMenu(true);
      frame.put_DropCap(value);
      api.put_FramePr(frame);
    } else {
      api.asc_addDropCap(value === Asc.c_oAscDropCap.Drop);
    }
  };

  commands.homeDropCapGet = function (isFrame) {
    var pr = paragraphSelection();
    if (!pr) return null;
    var frame = pr.get_FramePr();
    var font = frame ? frame.get_FontFamily() : null;
    return {
      isFrame: !!isFrame,
      exists: !!frame,
      dropCap: frame ? frame.get_DropCap() : Asc.c_oAscDropCap.None,
      lines: frame ? frame.get_Lines() : null,
      hSpace: frame ? frame.get_HSpace() : null,
      vSpace: frame ? frame.get_VSpace() : null,
      wrap: frame ? frame.get_Wrap() : undefined,
      w: frame ? frame.get_W() : undefined,
      h: frame ? frame.get_H() : undefined,
      hRule: frame ? frame.get_HRule() : undefined,
      x: frame ? frame.get_X() : undefined,
      y: frame ? frame.get_Y() : undefined,
      xAlign: frame ? frame.get_XAlign() : undefined,
      yAlign: frame ? frame.get_YAlign() : undefined,
      hAnchor: frame ? frame.get_HAnchor() : undefined,
      vAnchor: frame ? frame.get_VAnchor() : undefined,
      fontFamily: font ? font.get_Name() : '',
      borders: frame ? bordersPlain(frame.get_Borders()) : null,
      shade: frame ? shadePlain(frame.get_Shade()) : {none: true, color: null},
    };
  };

  var FRAME_FIELDS = {
    dropCap: 'put_DropCap',
    lines: 'put_Lines',
    hSpace: 'put_HSpace',
    vSpace: 'put_VSpace',
    wrap: 'put_Wrap',
    w: 'put_W',
    h: 'put_H',
    hRule: 'put_HRule',
    x: 'put_X',
    y: 'put_Y',
    xAlign: 'put_XAlign',
    yAlign: 'put_YAlign',
    hAnchor: 'put_HAnchor',
    vAnchor: 'put_VAnchor',
  };

  commands.homeDropCapApply = function (change, original, isFrame) {
    var frame = new Asc.asc_CParagraphFrame();
    if (isFrame && original && original.w !== undefined) frame.put_W(original.w);
    Object.keys(FRAME_FIELDS).forEach(function (key) {
      if (Object.prototype.hasOwnProperty.call(change, key)) frame[FRAME_FIELDS[key]](change[key] === null ? undefined : change[key]);
    });
    if (change.fontFamily) frame.put_FontFamily(change.fontFamily);
    if (change.borders) frame.put_Borders(bordersFrom(change.borders));
    if (change.margins) {
      var borders = frame.get_Borders();
      if (!borders) {
        frame.put_Borders(new Asc.asc_CParagraphBorders());
        borders = frame.get_Borders();
      }
      var sides = {Left: 'left', Top: 'top', Right: 'right', Bottom: 'bottom'};
      Object.keys(sides).forEach(function (side) {
        var key = sides[side];
        if (change.margins[key] === undefined) return;
        if (!has(borders['get_' + side]()) && original && original.borders && original.borders[key]) {
          borders['put_' + side](borderFrom(original.borders[key]));
        }
        var border = borders['get_' + side]();
        if (border) border.put_Space(change.margins[key]);
      });
    }
    if (change.shade !== undefined) frame.put_Shade(shadeFrom(change.shade));
    frame.put_FromDropCapMenu(!isFrame);
    var removing = isFrame ? change.wrap === 0 : change.dropCap === Asc.c_oAscDropCap.None;
    if (removing) api.removeDropcap(!isFrame);
    else api.put_FramePr(frame);
  };

  commands.homeSetTextColor = function (spec) {
    api.put_TextColor(colorFrom(spec));
  };

  var NAMED_HIGHLIGHTS = {
    '000000': 'black',
    '0000FF': 'blue',
    '00FFFF': 'cyan',
    '00008B': 'darkBlue',
    '008B8B': 'darkCyan',
    'A9A9A9': 'darkGray',
    '006400': 'darkGreen',
    '800080': 'darkMagenta',
    '8B0000': 'darkRed',
    '808000': 'darkYellow',
    '00FF00': 'green',
    'D3D3D3': 'lightGray',
    'FF00FF': 'magenta',
    'FF0000': 'red',
    'FFFFFF': 'white',
    'FFFF00': 'yellow',
  };

  function textSelected() {
    return !!attempt(function () {
      return api.asc_GetSelectedText(true);
    }, '');
  }

  function rangeShade(range) {
    var shade = range.GetTextPr().GetShd();
    var color = shade && shade.GetType() === 'clear' ? shade.GetColor() : null;
    return color && !color.IsAutoColor() ? color.GetHex().slice(1).toUpperCase() : null;
  }

  commands.homeHighlight = function (color) {
    var value = color === 'none' ? 'none' : String(color).replace('#', '').toUpperCase();
    var named = value === 'none' || !!NAMED_HIGHLIGHTS[value];
    if (named && !textSelected()) {
      var rgb = parseInt(value, 16);
      if (value === 'none') api.SetMarkerFormat(true, false);
      else api.SetMarkerFormat(true, true, rgb >> 16, (rgb >> 8) & 255, rgb & 255);
      return {marker: true};
    }
    return host.inAction(function () {
      var builder = api.getJsApi();
      var document = builder.GetDocument();
      if (!textSelected()) document.SelectCurrentWord();
      if (!textSelected()) return {applied: false};
      var range = document.GetRangeBySelect();
      var props = builder.CreateTextPr();
      if (named) {
        props.SetHighlight(value === 'none' ? 'none' : NAMED_HIGHLIGHTS[value]);
        if (value === 'none' || rangeShade(range)) props.SetShd('clear', builder.AutoColor());
      } else {
        var shade = parseInt(value, 16);
        props.SetHighlight('none');
        props.SetShd('clear', shade >> 16, (shade >> 8) & 255, shade & 255);
      }
      range.SetTextPr(props);
      return {applied: true};
    });
  };

  commands.homeHighlightState = function () {
    var textPr = attempt(function () {
      return api.get_TextProps().get_TextPr();
    }, null);
    var mark = textPr ? textPr.get_HighLight() : null;
    if (mark === null || mark === undefined) return null;
    if (mark !== -1) return mark.get_hex().toUpperCase();
    return (
      attempt(function () {
        var range = api.getJsApi().GetDocument().GetRangeBySelect();
        return range ? rangeShade(range) : null;
      }, null) || 'none'
    );
  };

  commands.homeClipboard = function (type) {
    var result = type === 'cut' ? api.Cut() : type === 'copy' ? api.Copy() : api.Paste();
    return !!result;
  };
})();
