/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: slide transitions and
 * object animations driven by the editor's motion panel, with numbered
 * markers drawn over the slide.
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

  var SLIDE = 8;
  var ANIMATION = 13;
  var PX_PER_MM = 96 / 25.4;
  var EMU_PER_MM = 36000;
  var MARKS_ID = 'docs-motion-marks';

  var ready = false;
  var scheduled = false;
  var lastState = '';
  var zoom = 100;
  var zoomKnown = false;
  var previewing = false;
  var marks = {visible: false, colors: null, groups: null, elements: {}, box: '', frame: 0, timer: 0};
  var pageRect = null;

  function constants() {
    var format = window.AscFormat || {};
    var out = {format: {}, transitions: {}, options: {}};
    Object.keys(format).forEach(function (key) {
      if (/^(ENTRANCE|EMPHASIS|EXIT|MOTION|PRESET_CLASS|NODE_TYPE|ANIM_PRESET)_[A-Z0-9_]+$|^until(NextClick|NextSlide)$/.test(key) && typeof format[key] === 'number') out.format[key] = format[key];
    });
    var types = Asc.c_oAscSlideTransitionTypes || {};
    Object.keys(types).forEach(function (key) {
      if (/^[A-Z][A-Za-z]+$/.test(key) && typeof types[key] === 'number') out.transitions[key] = types[key];
    });
    var params = Asc.c_oAscSlideTransitionParams || {};
    Object.keys(params).forEach(function (key) {
      if (key.indexOf('_') > 0 && typeof params[key] === 'number') out.options[key] = params[key];
    });
    return out;
  }

  function deck() {
    var builder = api.getJsApi && api.getJsApi();
    return builder ? builder.GetPresentation() : null;
  }

  function currentSlide() {
    var presentation = deck();
    return presentation && presentation.GetCurrentSlide();
  }

  function drawingLabel(drawing) {
    try {
      if (drawing.GetClassType() === 'shape') {
        var content = drawing.GetDocContent && drawing.GetDocContent();
        var first = content && content.GetElement(0);
        var text = first && first.GetText ? first.GetText().trim() : '';
        if (text) return text.length > 40 ? text.slice(0, 40) + '…' : text;
      }
    } catch (e) {}
    return '';
  }

  function drawingsOf(slide) {
    var map = {};
    if (!slide) return map;
    slide.GetAllDrawings().forEach(function (drawing) {
      var id = drawing.GetInternalId();
      map[id] = {
        id: id,
        name: drawing.GetName() || '',
        text: drawingLabel(drawing),
        kind: drawing.GetClassType(),
        x: drawing.GetPosX() / EMU_PER_MM,
        y: drawing.GetPosY() / EMU_PER_MM,
        w: drawing.GetWidth() / EMU_PER_MM,
        h: drawing.GetHeight() / EMU_PER_MM,
        drawing: drawing,
      };
    });
    return map;
  }

  function isEffect(node) {
    if (typeof node.asc_getClass !== 'function' || typeof node.asc_getPresetClass !== 'function') return false;
    try {
      return typeof node.asc_getClass() === 'number';
    } catch (e) {
      return false;
    }
  }

  function effectNodes(slide) {
    var internal = slide && slide.Slide;
    var timing = internal && internal.timing;
    var found = [];
    if (!timing) return found;
    var seen = new Set([internal]);
    (function walk(node, depth) {
      if (!node || typeof node !== 'object' || seen.has(node) || depth > 80) return;
      seen.add(node);
      if (isEffect(node)) {
        found.push(node);
        return;
      }
      if (Array.isArray(node)) {
        for (var i = 0; i < node.length; i++) walk(node[i], depth + 1);
        return;
      }
      var keys = Object.keys(node);
      for (var k = 0; k < keys.length; k++) {
        var child = node[keys[k]];
        if (child && typeof child === 'object') walk(child, depth + 1);
      }
    })(timing, 0);
    return found;
  }

  function targetOf(node, drawings) {
    var seen = new Set([node.parent]);
    var hit = null;
    (function walk(value, depth) {
      if (hit || !value || typeof value !== 'object' || seen.has(value) || depth > 12) return;
      seen.add(value);
      var keys = Object.keys(value);
      for (var k = 0; k < keys.length && !hit; k++) {
        if (keys[k] === 'parent') continue;
        var child = value[keys[k]];
        if (typeof child === 'string' && drawings[child]) hit = child;
        else if (child && typeof child === 'object') walk(child, depth + 1);
      }
    })(node, 0);
    return hit;
  }

  function hexOf(color) {
    if (!color || typeof color.get_r !== 'function') return null;
    return '#' + [color.get_r(), color.get_g(), color.get_b()].map(function (v) {
      return ('0' + (v || 0).toString(16)).slice(-2);
    }).join('');
  }

  function read(node, method) {
    try {
      return typeof node[method] === 'function' ? node[method]() : null;
    } catch (e) {
      return null;
    }
  }

  function slideEffects() {
    var slide = currentSlide();
    var drawings = drawingsOf(slide);
    var click = (window.AscFormat || {}).NODE_TYPE_CLICKEFFECT;
    var counter = 0;
    var nodes = effectNodes(slide);
    var list = nodes.map(function (node) {
      var target = targetOf(node, drawings);
      var drawing = target ? drawings[target] : null;
      var start = read(node, 'asc_getStartType');
      var sequence = read(node, 'asc_getTriggerClickSequence') !== false;
      var index = null;
      if (sequence) {
        if (start === click) counter++;
        index = counter;
      }
      return {
        id: read(node, 'asc_getNodeId'),
        target: target,
        name: drawing ? drawing.name : '',
        text: drawing ? drawing.text : '',
        kind: drawing ? drawing.kind : null,
        presetClass: read(node, 'asc_getClass'),
        preset: read(node, 'asc_getType'),
        subtype: read(node, 'asc_getSubtype'),
        start: start,
        duration: read(node, 'asc_getDuration'),
        delay: read(node, 'asc_getDelay'),
        repeat: read(node, 'asc_getRepeatCount'),
        rewind: !!read(node, 'asc_getRewind'),
        trigger: sequence ? null : read(node, 'asc_getTriggerObjectClick'),
        color: hexOf(read(node, 'asc_getColor')),
        selected: node.selected === true,
        index: index,
      };
    });
    return {list: list, nodes: nodes, drawings: drawings};
  }

  function slideProps() {
    var elements = api.getSelectedElements() || [];
    for (var i = 0; i < elements.length; i++) {
      if (elements[i].get_ObjectType() === SLIDE) return elements[i].get_ObjectValue();
    }
    return null;
  }

  function transitionState(props) {
    var transition = props && props.get_transition && props.get_transition();
    if (!transition) return null;
    return {
      type: transition.get_TransitionType(),
      option: transition.get_TransitionOption(),
      duration: transition.get_TransitionDuration(),
      onClick: transition.get_SlideAdvanceOnMouseClick(),
      after: transition.get_SlideAdvanceAfter(),
      delay: transition.get_SlideAdvanceDuration(),
    };
  }

  function selectedObjects() {
    var elements = api.getSelectedElements() || [];
    return elements.some(function (element) {
      var type = element.get_ObjectType();
      return type === 6 || type === 2 || type === 9 || type === 1 || type === 10;
    });
  }

  function motionState(given) {
    var effects = given || slideEffects();
    var props = slideProps();
    var names = [];
    try {
      names = api.asc_getCurSlideObjectsNames() || [];
    } catch (e) {}
    var canPreview = false;
    try {
      canPreview = !!api.asc_canStartAnimationPreview();
    } catch (e) {}
    return {
      slide: Math.max(0, api.getCurrentPage()),
      transition: transitionState(props),
      locked: {
        transition: !!(props && props.get_LockTransition && props.get_LockTransition()),
        timing: !!(props && props.get_LockTiming && props.get_LockTiming()),
      },
      effects: effects.list,
      objects: names,
      hasSelection:
        selectedObjects() ||
        effects.list.some(function (effect) {
          return effect.selected;
        }),
      canPreview: canPreview,
    };
  }

  function pushState() {
    scheduled = false;
    if (!ready) return;
    var state;
    var effects;
    try {
      effects = slideEffects();
      state = motionState(effects);
    } catch (e) {
      return;
    }
    var key = JSON.stringify(state);
    if (key !== lastState) {
      lastState = key;
      emit('slide:motion', state);
    }
    if (marks.visible) drawMarks(effects);
  }

  function scheduleState() {
    if (scheduled) return;
    scheduled = true;
    setTimeout(pushState, 0);
  }

  function selectOnly(ids) {
    var nodes = effectNodes(currentSlide());
    if (ids) {
      var wanted = {};
      ids.forEach(function (id) {
        wanted[id] = true;
      });
      nodes.forEach(function (node) {
        node.selected = !!wanted[read(node, 'asc_getNodeId')];
      });
      api.getSelectedElements(true);
    }
    return nodes.filter(function (node) {
      return node.selected;
    });
  }

  function selectedIds() {
    return selectOnly(null).map(function (node) {
      return read(node, 'asc_getNodeId');
    });
  }

  function animationProps() {
    var stack = api.asc_getAnimatedObjectsStack() || [];
    for (var i = 0; i < stack.length; i++) {
      if (stack[i].get_ObjectType() === ANIMATION) return stack[i].get_ObjectValue();
    }
    return null;
  }

  function color(hex) {
    if (!hex) return null;
    var value = parseInt(String(hex).replace('#', ''), 16);
    var result = new Asc.asc_CColor();
    result.put_type(Asc.c_oAscColor.COLOR_TYPE_SRGB);
    result.put_r(value >> 16);
    result.put_g((value >> 8) & 0xff);
    result.put_b(value & 0xff);
    return result;
  }

  api.asc_registerCallback('asc_onDocumentContentReady', function () {
    ready = true;
    scheduleState();
  });
  ['asc_onFocusObject', 'asc_onCurrentPage', 'asc_onCountPages', 'asc_onCanUndo', 'asc_onCanRedo'].forEach(function (name) {
    api.asc_registerCallback(name, scheduleState);
  });
  api.asc_registerCallback('asc_onZoomChange', function (value) {
    zoom = value || zoom;
    zoomKnown = !!value;
    if (marks.visible) drawMarks();
  });
  api.asc_registerCallback('asc_onAnimPreviewStarted', function () {
    previewing = true;
    emit('slide:motion-preview', true);
    hideMarks(true);
  });
  api.asc_registerCallback('asc_onAnimPreviewFinished', function () {
    previewing = false;
    emit('slide:motion-preview', false);
    hideMarks(false);
    scheduleState();
  });

  commands.motionConstants = constants;

  commands.motionState = function () {
    return motionState();
  };

  commands.motionTransition = function (values) {
    var props = new Asc.CAscSlideProps();
    var transition = new Asc.CAscSlideTransition();
    if (values.type !== undefined) transition.put_TransitionType(values.type);
    if (values.option !== undefined) transition.put_TransitionOption(values.option);
    if (values.duration !== undefined) transition.put_TransitionDuration(values.duration);
    if (values.onClick !== undefined) transition.put_SlideAdvanceOnMouseClick(!!values.onClick);
    if (values.after !== undefined) transition.put_SlideAdvanceAfter(!!values.after);
    if (values.delay !== undefined) transition.put_SlideAdvanceDuration(values.delay);
    props.put_transition(transition);
    api.SetSlideProps(props);
    scheduleState();
    return true;
  };

  commands.motionTransitionAll = function () {
    api.SlideTransitionApplyToAll();
    scheduleState();
    return true;
  };

  commands.motionTransitionPlay = function () {
    api.SlideTransitionPlay();
    return true;
  };

  commands.motionAdd = function (values) {
    selectOnly(values.select || (values.replace || !selectedObjects() ? null : []));
    api.asc_AddAnimation(values.presetClass, values.preset, values.subtype || 0, color(values.color), !!values.replace, values.preview !== false);
    scheduleState();
    return selectedIds();
  };

  commands.motionSelect = function (ids, withObject) {
    if (withObject && ids && ids.length) {
      var effects = slideEffects();
      var effect = effects.list.filter(function (item) {
        return item.id === ids[0];
      })[0];
      var drawing = effect && effect.target && effects.drawings[effect.target];
      if (drawing) {
        try {
          drawing.drawing.Select(true);
        } catch (e) {}
      }
    }
    selectOnly(ids);
    scheduleState();
    return selectedIds();
  };

  commands.motionSet = function (ids, field, value) {
    if (!selectOnly(ids).length) return null;
    var props = animationProps();
    if (!props) return null;
    if (field === 'start') props.asc_putStartType(value);
    else if (field === 'duration') props.asc_putDuration(value);
    else if (field === 'delay') props.asc_putDelay(value);
    else if (field === 'repeat') props.asc_putRepeatCount(value);
    else if (field === 'rewind') props.asc_putRewind(!!value);
    else if (field === 'subtype') props.asc_putSubtype(value);
    else if (field === 'trigger') {
      props.asc_putTriggerClickSequence(!value);
      if (value) props.asc_putTriggerObjectClick(value);
    } else return null;
    api.asc_SetAnimationProperties(props, field === 'subtype');
    scheduleState();
    return selectedIds();
  };

  commands.motionMove = function (id, delta) {
    if (!delta || !selectOnly(id ? [id] : null).length) return null;
    var steps = Math.abs(delta);
    if (delta < 0 ? !api.asc_canMoveAnimationEarlier(steps) : !api.asc_canMoveAnimationLater(steps)) return null;
    if (delta < 0) api.asc_moveAnimationEarlier(steps);
    else api.asc_moveAnimationLater(steps);
    scheduleState();
    return selectedIds();
  };

  commands.motionRemove = function (ids) {
    if (!selectOnly(ids).length) return false;
    api.asc_RemoveSelectedAnimEffects();
    scheduleState();
    return true;
  };

  commands.motionPreviewing = function () {
    return previewing;
  };

  commands.motionPreview = function (ids) {
    if (previewing) {
      api.asc_StopAnimationPreview();
      return false;
    }
    selectOnly(ids || []);
    api.asc_StartAnimationPreview(!(ids && ids.length));
    return true;
  };

  commands.motionFocusObject = function (id) {
    var drawing = drawingsOf(currentSlide())[id];
    if (!drawing) return false;
    drawing.drawing.Select(true);
    scheduleState();
    return true;
  };

  function transitionOf(internal) {
    if (!internal) return null;
    var keys = Object.keys(internal);
    for (var k = 0; k < keys.length; k++) {
      var value = internal[keys[k]];
      if (value && typeof value === 'object' && typeof value.get_TransitionType === 'function') return value;
    }
    return null;
  }

  commands.motionSlideFlags = function () {
    var presentation = deck();
    var count = api.getCountPages() || 0;
    var none = (Asc.c_oAscSlideTransitionTypes || {}).None;
    var flags = [];
    for (var i = 0; i < count; i++) {
      var slide = presentation && presentation.GetSlideByIndex(i);
      var internal = slide && slide.Slide;
      var transition = transitionOf(internal);
      var type = transition ? transition.get_TransitionType() : null;
      var hasTransition = type !== null && type !== undefined && type !== none;
      var hasEffects = !!internal && effectNodes(slide).length > 0;
      flags.push({transition: !!hasTransition, effects: hasEffects});
    }
    return flags;
  };

  function ratioOf(rect) {
    var width = rect.right - rect.left;
    var height = rect.bottom - rect.top;
    return width > 0 && height > 0 ? width / height : 0;
  }

  function findPageRect(ratio, expected, view) {
    var seen = new Set();
    var queue = [api];
    var visited = 0;
    var best = null;
    var visible = function (rect) {
      return rect.right > 0 && rect.bottom > 0 && rect.left < view.width && rect.top < view.height;
    };
    var better = function (rect) {
      if (!best) return true;
      if (expected) return Math.abs(rect.right - rect.left - expected) < Math.abs(best.right - best.left - expected);
      return rect.right - rect.left > best.right - best.left;
    };
    while (queue.length && visited < 120000) {
      var node = queue.shift();
      if (!node || typeof node !== 'object' || seen.has(node)) continue;
      seen.add(node);
      visited++;
      if (typeof node.left === 'number' && typeof node.right === 'number' && typeof node.top === 'number' && typeof node.bottom === 'number' && !(node instanceof Node)) {
        if (Math.abs(ratioOf(node) - ratio) < 0.01 && visible(node) && better(node)) best = node;
      }
      if (node instanceof Node || node instanceof Window || ArrayBuffer.isView(node)) continue;
      var keys;
      try {
        keys = Object.keys(node);
      } catch (e) {
        continue;
      }
      if (keys.length > 2000) continue;
      for (var k = 0; k < keys.length; k++) {
        var child;
        try {
          child = node[keys[k]];
        } catch (e) {
          continue;
        }
        if (child && typeof child === 'object' && !seen.has(child)) queue.push(child);
      }
    }
    return best;
  }

  function slideFrame() {
    var view = document.getElementById('id_viewer') || document.getElementById('id_main_view');
    if (!view) return null;
    var box = view.getBoundingClientRect();
    var widthMm = api.get_PresentationWidth() / EMU_PER_MM;
    var heightMm = api.get_PresentationHeight() / EMU_PER_MM;
    var width = (widthMm * PX_PER_MM * zoom) / 100;
    var height = (heightMm * PX_PER_MM * zoom) / 100;
    var valid = function (rect) {
      return rect && Math.abs(ratioOf(rect) - widthMm / heightMm) < 0.01;
    };
    if (!valid(pageRect)) pageRect = findPageRect(widthMm / heightMm, zoomKnown ? width : null, box);
    if (valid(pageRect)) {
      return {view: box, left: box.left + pageRect.left, top: box.top + pageRect.top, scale: (pageRect.right - pageRect.left) / widthMm};
    }
    return {view: box, left: box.left + (box.width - width) / 2, top: box.top + (box.height - height) / 2, scale: width / widthMm};
  }

  commands.motionSlideRect = function () {
    var frame = slideFrame();
    if (!frame) return null;
    return {
      left: frame.left,
      top: frame.top,
      width: (api.get_PresentationWidth() / EMU_PER_MM) * frame.scale,
      height: (api.get_PresentationHeight() / EMU_PER_MM) * frame.scale,
      drawings: Object.values(drawingsOf(currentSlide())).map(function (drawing) {
        return {id: drawing.id, x: frame.left + drawing.x * frame.scale, y: frame.top + drawing.y * frame.scale, w: drawing.w * frame.scale, h: drawing.h * frame.scale};
      }),
    };
  };

  function marksLayer() {
    var layer = document.getElementById(MARKS_ID);
    if (layer) return layer;
    var style = document.createElement('style');
    style.textContent =
      '#' + MARKS_ID + '{position:fixed;overflow:hidden;pointer-events:none;z-index:5;}' +
      '#' + MARKS_ID + '.is-hidden{opacity:0;transition:opacity 120ms ease;}' +
      '#' + MARKS_ID + ' .mark{position:absolute;display:flex;align-items:center;justify-content:center;min-width:20px;height:20px;padding:0 6px;box-sizing:border-box;border-radius:7px;' +
      'font:600 11px/1 system-ui,-apple-system,"Segoe UI",sans-serif;font-variant-numeric:tabular-nums;color:var(--mark-ink);background:var(--mark-fill);' +
      'box-shadow:0 0 0 1px var(--mark-line),0 2px 6px rgba(0,0,0,.12);pointer-events:auto;cursor:pointer;user-select:none;' +
      'transform-origin:100% 50%;transition:transform 180ms cubic-bezier(.22,1,.36,1),background-color 150ms ease,color 150ms ease,box-shadow 150ms ease;animation:docs-mark-in 260ms cubic-bezier(.22,1,.36,1) backwards;}' +
      '#' + MARKS_ID + ' .mark:hover{transform:scale(1.08);}' +
      '#' + MARKS_ID + ' .mark.is-selected{color:#fff;background:var(--mark-accent);box-shadow:0 0 0 1px var(--mark-accent),0 4px 12px var(--mark-glow);}' +
      '#' + MARKS_ID + ' .mark i{display:block;width:6px;height:6px;margin-right:4px;border-radius:2px;background:var(--mark-dot);}' +
      '@keyframes docs-mark-in{from{opacity:0;transform:translateX(6px) scale(.6);}}' +
      '@media (prefers-reduced-motion:reduce){#' + MARKS_ID + ' .mark{animation:none;transition:none;}}';
    document.head.appendChild(style);
    layer = document.createElement('div');
    layer.id = MARKS_ID;
    document.body.appendChild(layer);
    layer.addEventListener('mousedown', function (event) {
      var mark = event.target.closest && event.target.closest('.mark');
      if (!mark) return;
      event.preventDefault();
      event.stopPropagation();
      var target = drawingsOf(currentSlide())[mark.getAttribute('data-target')];
      if (target) {
        try {
          target.drawing.Select(true);
        } catch (e) {}
      }
      selectOnly(mark.getAttribute('data-effects').split(','));
      emit('slide:motion-focus', mark.getAttribute('data-effects').split(',')[0]);
      scheduleState();
    });
    return layer;
  }

  var CLASS_DOT = {0: 'var(--mark-emphasis)', 1: 'var(--mark-entrance)', 2: 'var(--mark-exit)', 4: 'var(--mark-path)'};

  function markGroups(effects) {
    var groups = {};
    var order = [];
    var perTarget = {};
    effects.list.forEach(function (effect) {
      var drawing = effect.target && effects.drawings[effect.target];
      if (!drawing) return;
      var key = effect.target + ':' + (effect.index === null ? 't' : effect.index);
      if (!groups[key]) {
        var slot = perTarget[effect.target] || 0;
        perTarget[effect.target] = slot + 1;
        groups[key] = {key: key, target: effect.target, label: effect.index === null ? '⚡' : String(effect.index), ids: [], selected: false, presetClass: effect.presetClass, x: drawing.x, y: drawing.y, slot: slot};
        order.push(groups[key]);
      }
      groups[key].ids.push(effect.id);
      groups[key].selected = groups[key].selected || effect.selected;
    });
    return order;
  }

  function drawMarks(effects) {
    var layer = marksLayer();
    var frame = slideFrame();
    if (!frame) return;
    if (effects || !marks.groups) marks.groups = markGroups(effects || slideEffects());
    var colors = marks.colors || {};
    var box = [frame.view.left, frame.view.top, frame.view.width, frame.view.height].join(':');
    if (box !== marks.box) {
      marks.box = box;
      layer.style.cssText =
        'left:' + frame.view.left + 'px;top:' + frame.view.top + 'px;width:' + frame.view.width + 'px;height:' + frame.view.height + 'px;' +
        '--mark-fill:' + (colors.fill || '#ffffff') + ';--mark-ink:' + (colors.ink || '#1f2329') + ';--mark-line:' + (colors.line || 'rgba(0,0,0,.08)') + ';' +
        '--mark-accent:' + (colors.accent || '#0bbf6a') + ';--mark-glow:' + (colors.glow || 'rgba(11,191,106,.35)') + ';' +
        '--mark-entrance:' + (colors.entrance || '#0bbf6a') + ';--mark-emphasis:' + (colors.emphasis || '#f2a516') + ';--mark-exit:' + (colors.exit || '#ec5b7a') + ';--mark-path:' + (colors.path || '#3d8bfd') + ';';
    }
    var seen = {};
    marks.groups.forEach(function (group) {
      var element = marks.elements[group.key];
      if (!element) {
        element = document.createElement('div');
        element.className = 'mark';
        element.appendChild(document.createElement('i'));
        element.appendChild(document.createTextNode(''));
        layer.appendChild(element);
        marks.elements[group.key] = element;
      }
      seen[group.key] = true;
      var x = frame.left - frame.view.left + group.x * frame.scale - 6;
      var y = frame.top - frame.view.top + group.y * frame.scale + group.slot * 24;
      var state = [x, y, group.selected, group.label, group.ids.join(','), group.presetClass].join('|');
      if (element.__state === state) return;
      element.__state = state;
      element.classList.toggle('is-selected', group.selected);
      element.setAttribute('data-effects', group.ids.join(','));
      element.setAttribute('data-target', group.target);
      element.lastChild.nodeValue = group.label;
      element.style.cssText = 'right:' + (frame.view.width - x) + 'px;top:' + y + 'px;--mark-dot:' + (CLASS_DOT[group.presetClass] || 'var(--mark-path)');
    });
    Object.keys(marks.elements).forEach(function (key) {
      if (seen[key]) return;
      marks.elements[key].remove();
      delete marks.elements[key];
    });
  }

  function clearMarks() {
    Object.keys(marks.elements).forEach(function (key) {
      marks.elements[key].remove();
    });
    marks.elements = {};
    marks.groups = null;
    marks.box = '';
  }

  function hideMarks(hidden) {
    var layer = document.getElementById(MARKS_ID);
    if (layer) layer.classList.toggle('is-hidden', !!hidden);
  }

  function trackMarks() {
    if (!marks.visible) return;
    drawMarks();
    marks.frame = requestAnimationFrame(function () {
      marks.timer = setTimeout(trackMarks, 120);
    });
  }

  commands.motionMarks = function (visible, colors) {
    marks.visible = !!visible;
    if (colors) marks.colors = colors;
    cancelAnimationFrame(marks.frame);
    clearTimeout(marks.timer);
    clearMarks();
    if (marks.visible) {
      drawMarks(slideEffects());
      trackMarks();
    }
    return marks.visible;
  };

  var STAR = [[5.5, 0], [7, 4], [11, 4], [7.5, 6.5], [9, 11], [5.5, 8.5], [2, 11], [3.5, 6.5], [0, 4], [4, 4], [5.5, 0]];

  function starBox(points) {
    if (points.length !== STAR.length) return null;
    var minX = Infinity;
    var minY = Infinity;
    var maxX = -Infinity;
    var maxY = -Infinity;
    points.forEach(function (point) {
      minX = Math.min(minX, point[0]);
      minY = Math.min(minY, point[1]);
      maxX = Math.max(maxX, point[0]);
      maxY = Math.max(maxY, point[1]);
    });
    var unit = (maxX - minX) / 11;
    if (!(unit > 0) || Math.abs(maxY - minY - 11 * unit) > unit) return null;
    for (var i = 0; i < STAR.length; i++) {
      if (Math.abs((points[i][0] - minX) / unit - STAR[i][0]) > 0.8 || Math.abs((points[i][1] - minY) / unit - STAR[i][1]) > 0.8) return null;
    }
    return {x: minX, y: minY, unit: unit};
  }

  function wandGlyph() {
    return window.DocsGlyphs ? window.DocsGlyphs.shape('animation') : null;
  }

  function drawWand(ctx, box) {
    var shape = wandGlyph();
    var size = box.unit * 13;
    ctx.save();
    ctx.translate(box.x + box.unit * 5.5 - size / 2, box.y + box.unit * 5.5 - size / 2);
    ctx.scale(size / shape.size, size / shape.size);
    ctx.translate(-shape.x, -shape.y);
    ctx.strokeStyle = ctx.fillStyle;
    ctx.globalAlpha *= 0.72;
    ctx.lineWidth = 1.9;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    shape.items.forEach(function (item) {
      if (item.fill) ctx.fill(item.path, item.rule);
      if (item.stroke) ctx.stroke(item.path);
    });
    ctx.restore();
  }

  function patchFilmstrip(ctx) {
    var points = [];
    var trailing = 0;
    var beginPath = ctx.beginPath;
    var moveTo = ctx.moveTo;
    var lineTo = ctx.lineTo;
    var fill = ctx.fill;
    ctx.beginPath = function () {
      points = [];
      return beginPath.apply(this, arguments);
    };
    ctx.moveTo = function (x, y) {
      points.push([x, y]);
      return moveTo.apply(this, arguments);
    };
    ctx.lineTo = function (x, y) {
      points.push([x, y]);
      return lineTo.apply(this, arguments);
    };
    ctx.fill = function () {
      if (!arguments.length) {
        var box = wandGlyph() && starBox(points);
        if (box) {
          beginPath.call(this);
          points = [];
          trailing = 2;
          drawWand(this, box);
          return undefined;
        }
        if (trailing > 0 && points.length === 5) {
          trailing--;
          beginPath.call(this);
          points = [];
          return undefined;
        }
      }
      trailing = 0;
      return fill.apply(this, arguments);
    };
  }

  var filmstrip = new WeakSet();
  var getContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type) {
    var ctx = getContext.apply(this, arguments);
    if (ctx && type === '2d' && this.id === 'id_thumbnails' && !filmstrip.has(ctx)) {
      filmstrip.add(ctx);
      patchFilmstrip(ctx);
    }
    return ctx;
  };
})();
