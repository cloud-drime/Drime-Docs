/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: slide comments
 * (threads, replies, slide and object placement, counts per slide),
 * co-editing presence and cursor labels.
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

  var EMU_PER_MM = 36000;
  var OBJECT_REACH_EMU = 30 * EMU_PER_MM;
  var EDGE_REACH_EMU = 40 * EMU_PER_MM;
  var MARKER_SHIFT = 18;

  function on(name, handler) {
    api.asc_registerCallback(name, handler);
  }

  function emit(name) {
    host.post({type: 'events', events: [{name: name, args: Array.prototype.slice.call(arguments, 1)}]});
  }

  var timers = {};
  function later(key, run) {
    if (timers[key]) return;
    timers[key] = setTimeout(function () {
      timers[key] = null;
      run();
    }, 0);
  }

  function config() {
    return host.config() || {document: {}, editorConfig: {user: {}}};
  }

  function me() {
    var user = config().editorConfig.user || {};
    return {id: String(user.id == null ? '' : user.id), name: user.name || '', image: user.image || ''};
  }

  function presentation() {
    var builder = api.getJsApi && api.getJsApi();
    return builder ? builder.GetPresentation() : null;
  }

  var licensed = false;
  var isLight = false;
  var ready = false;
  var viewMode = false;
  var disconnected = false;

  on('asc_onGetEditorPermissions', function (params) {
    var license = params.asc_getLicenseType();
    licensed = license === Asc.c_oLicenseResult.Success || license === Asc.c_oLicenseResult.SuccessLimit;
    isLight = !!params.asc_getIsLight();
    emitState();
  });

  var setViewMode = api.asc_setViewMode;
  api.asc_setViewMode = function (value) {
    viewMode = !!value;
    emitState();
    return setViewMode.apply(this, arguments);
  };

  var restrictions = 0;
  on('asc_onChangeRestrictions', function (value) {
    restrictions = value || 0;
    emitState();
  });

  function viewing() {
    return viewMode || !!(restrictions & Asc.c_oAscRestrictionType.View);
  }

  function capabilities() {
    var cfg = config();
    var permissions = cfg.document.permissions || {};
    var editor = cfg.editorConfig;
    var isEdit = licensed && permissions.edit !== false && editor.mode !== 'view';
    return {
      isEdit: isEdit,
      canReview: false,
      canComment: licensed && (permissions.comment === undefined ? isEdit : !!permissions.comment) && editor.mode !== 'view',
      canEditComments: !permissions.editCommentAuthorOnly,
      canDeleteComments: !permissions.deleteCommentAuthorOnly,
      canChat: false,
      canCoAuthoring: !isLight,
      canProtect: false,
      canFillForms: false,
    };
  }

  function snapshot() {
    var caps = capabilities();
    var view = viewing() || disconnected || !caps.isEdit;
    return {
      ready: ready,
      me: me(),
      mode: view ? 'view' : 'edit',
      capabilities: caps,
      track: false,
      trackGlobal: false,
      trackForEveryone: false,
      displayMode: 0,
      protection: {type: 2, isReadOnly: false, isCommentsOnly: false, isReviewOnly: false, isFormsOnly: false},
      protectionPassword: false,
      protectionLocked: false,
      following: null,
      restrictions: restrictions,
      disconnected: disconnected,
      rightsLost: false,
      hasRevisions: false,
      canAcceptReject: false,
      canUseComments: ready && caps.canComment && !viewing() && !disconnected,
    };
  }

  var lastState = '';

  function emitState() {
    later('state', function () {
      var next = snapshot();
      var key = JSON.stringify(next);
      if (key === lastState) return;
      lastState = key;
      emit('docs:review:state', next);
    });
  }

  commands.reviewState = function () {
    return Object.assign(snapshot(), {licensed: licensed, viewMode: viewing()});
  };

  on('asc_onDocumentContentReady', function () {
    ready = true;
    emitState();
    emitComments();
  });
  on('asc_onDocumentContentReady', function () {
    AscCommon.UserInfoParser.setCurrentName(me().name);
    api.asc_coAuthoringGetUsers();
  });

  on('asc_onCoAuthoringDisconnect', function () {
    disconnected = true;
    emitState();
  });

  function areaOffset() {
    var area = document.getElementById('id_main') || document.getElementById('editor_sdk');
    var box = area ? area.getBoundingClientRect() : null;
    return box ? {x: box.left, y: box.top} : {x: 0, y: 0};
  }

  function toFrame(x, y) {
    var offset = areaOffset();
    return {x: Math.round(x + offset.x), y: Math.round(y + offset.y)};
  }

  var comments = {};
  var offsetMs = new Date().getTimezoneOffset() * 60000;

  function ownedBy(userId) {
    return String(userId) === me().id;
  }

  function readTime(data) {
    var ooTime = data.asc_getOnlyOfficeTime();
    if (ooTime) return parseInt(ooTime, 10);
    var utc = data.asc_getTime();
    return utc ? parseInt(utc, 10) + offsetMs : null;
  }

  function readReply(data, index) {
    var userId = data.asc_getUserId();
    var caps = capabilities();
    return {
      index: index,
      userId: userId,
      userName: data.asc_getUserName(),
      time: readTime(data),
      text: data.asc_getText(),
      userData: data.asc_getUserData(),
      editable: caps.canEditComments || ownedBy(userId),
      removable: caps.canDeleteComments || ownedBy(userId),
    };
  }

  function readComment(id, data) {
    var userId = data.asc_getUserId();
    var caps = capabilities();
    var replies = [];
    for (var i = 0, count = data.asc_getRepliesCount(); i < count; ++i) {
      replies.push(readReply(data.asc_getReply(i), i));
    }
    var previous = comments[id];
    return {
      id: id,
      guid: data.asc_getGuid(),
      userId: userId,
      userName: data.asc_getUserName(),
      time: readTime(data),
      quote: null,
      text: data.asc_getText(),
      solved: !!data.asc_getSolved(),
      unattached: !!data.asc_getDocumentFlag(),
      userData: data.asc_getUserData(),
      replies: replies,
      position: -1,
      lockUserId: previous ? previous.lockUserId : null,
      editable: caps.canEditComments || ownedBy(userId),
      removable: caps.canDeleteComments || ownedBy(userId),
      slide: null,
      object: null,
    };
  }

  var paths = {id: null, slide: null};

  function learnId(raw) {
    if (paths.id && typeof raw[paths.id] === 'string') return raw[paths.id];
    var found = Object.keys(raw).filter(function (key) {
      return typeof raw[key] === 'string' && comments[raw[key]];
    });
    if (found.length !== 1) return null;
    paths.id = found[0];
    return raw[paths.id];
  }

  function learnSlide(raw, slides) {
    var known = paths.slide;
    if (known && raw[known[0]] && slides.indexOf(raw[known[0]][known[1]]) >= 0) return slides.indexOf(raw[known[0]][known[1]]);
    var keys = Object.keys(raw);
    for (var i = 0; i < keys.length; i++) {
      var parent = raw[keys[i]];
      if (!parent || typeof parent !== 'object') continue;
      var inner = Object.keys(parent);
      for (var j = 0; j < inner.length; j++) {
        var value;
        try {
          value = parent[inner[j]];
        } catch (e) {
          continue;
        }
        if (value && slides.indexOf(value) >= 0) {
          paths.slide = [keys[i], inner[j]];
          return slides.indexOf(value);
        }
      }
    }
    return -1;
  }

  function firstLine(drawing) {
    try {
      var content = drawing.GetDocContent && drawing.GetDocContent();
      if (!content) return '';
      for (var i = 0, count = content.GetElementsCount(); i < count; i++) {
        var element = content.GetElement(i);
        var text = element && element.GetText ? String(element.GetText()).replace(/[\r\n]+/g, ' ').replace(/^[\s•▪●–—∙*-]+/, '').trim() : '';
        if (text) return text.slice(0, 80);
      }
    } catch (e) {}
    return '';
  }

  function kindOf(drawing) {
    var type = drawing.GetClassType ? drawing.GetClassType() : '';
    return ['shape', 'image', 'chart', 'table', 'group'].indexOf(type) >= 0 ? type : 'other';
  }

  function describe(drawing) {
    return {kind: kindOf(drawing), text: firstLine(drawing)};
  }

  function frameOf(drawing) {
    try {
      return {x: drawing.GetPosX(), y: drawing.GetPosY(), w: drawing.GetWidth(), h: drawing.GetHeight()};
    } catch (e) {
      return null;
    }
  }

  function besideCorner(box, x, y) {
    var dx = x - (box.x + box.w);
    var dy = y - box.y;
    if (box.x + box.w > api.get_PresentationWidth()) {
      var held = x >= api.get_PresentationWidth() - EDGE_REACH_EMU && x >= box.x && dy >= -EMU_PER_MM && dy <= OBJECT_REACH_EMU;
      return held ? {dx: 0, dy: dy} : null;
    }
    if (dx < -EMU_PER_MM || dy < -EMU_PER_MM || dx > OBJECT_REACH_EMU || Math.abs(dx - dy) > 1.5 * EMU_PER_MM) return null;
    return {dx: dx, dy: dy};
  }

  function objectAt(drawings, x, y) {
    var best = null;
    var bestDistance = Infinity;
    drawings.forEach(function (drawing) {
      var box = frameOf(drawing);
      if (!box) return;
      var near = besideCorner(box, x, y);
      if (near && near.dx + near.dy < bestDistance) {
        bestDistance = near.dx + near.dy;
        best = drawing;
      }
    });
    return best ? describe(best) : null;
  }

  var display = {resolved: false};
  var markerHooks = false;

  function markerHidden(raw) {
    var record = paths.id ? comments[raw[paths.id]] : null;
    return !!record && record.solved && !display.resolved;
  }

  function hookMarkers(raw) {
    if (markerHooks) return;
    markerHooks = true;
    var proto = Object.getPrototypeOf(raw);
    var found = {};
    Object.keys(proto).forEach(function (key) {
      var fn = proto[key];
      if (typeof fn !== 'function' || !/this\.selected&&\s*\(\w+\|=1\)/.test(Function.prototype.toString.call(fn))) return;
      found[fn.length] = found[fn.length] ? null : key;
    });
    if (!found[1] || !found[2]) {
      console.warn('Comment marker methods not found');
      return;
    }
    var draw = proto[found[1]];
    var hit = proto[found[2]];
    proto[found[1]] = function () {
      return markerHidden(this) ? undefined : draw.apply(this, arguments);
    };
    proto[found[2]] = function () {
      return markerHidden(this) ? false : hit.apply(this, arguments);
    };
    repaint();
  }

  var animTab = false;
  var showAnimTab = api.asc_onShowAnimTab;
  api.asc_onShowAnimTab = function (show) {
    animTab = !!show;
    return showAnimTab.apply(this, arguments);
  };

  function repaint() {
    showAnimTab.call(api, animTab);
  }

  commands.slideCommentDisplay = function (options) {
    if (options && typeof options.resolved === 'boolean') display.resolved = options.resolved;
    emit('slide:comment-display', {resolved: display.resolved});
    repaint();
    return {resolved: display.resolved};
  };

  function locate() {
    var deck = presentation();
    if (!deck) return {};
    var slides = [];
    var drawings = [];
    for (var i = 0, count = deck.GetSlidesCount(); i < count; i++) {
      var slide = deck.GetSlideByIndex(i);
      slides.push(slide ? slide.Slide : null);
      drawings.push(null);
    }
    var out = {};
    (deck.GetAllComments() || []).forEach(function (comment) {
      var raw = comment && comment.Comment;
      if (!raw) return;
      var id = learnId(raw);
      if (!id) return;
      hookMarkers(raw);
      var index = learnSlide(raw, slides);
      if (index < 0) {
        out[id] = {slide: null, object: null, x: 0, y: 0};
        return;
      }
      var at = comment.GetPosition();
      if (!drawings[index]) drawings[index] = deck.GetSlideByIndex(index).GetAllDrawings() || [];
      out[id] = {slide: index, x: at.x, y: at.y, object: objectAt(drawings[index], at.x, at.y)};
    });
    return out;
  }

  function placed() {
    var places = locate();
    var list = [];
    Object.keys(comments).forEach(function (id) {
      var record = comments[id];
      if (record.unattached) {
        list.push(record);
        return;
      }
      var place = places[id];
      if (!place || place.slide === null) return;
      record.slide = place.slide;
      record.object = place.object;
      record.position = place.slide * 1e12 + Math.round(place.y / EMU_PER_MM) * 1e5 + Math.round(place.x / EMU_PER_MM);
      list.push(record);
    });
    return list;
  }

  function counts(list) {
    var result = [];
    for (var i = 0, count = api.getCountPages() || 0; i < count; i++) result.push(0);
    list.forEach(function (record) {
      if (!record.unattached && !record.solved && record.slide !== null && record.slide < result.length) result[record.slide]++;
    });
    return result;
  }

  var lastComments = '';
  var lastCounts = '';
  var lastSolved = '';

  function emitComments() {
    later('comments', function () {
      if (!ready) return;
      var list = placed();
      var key = JSON.stringify(list);
      if (key !== lastComments) {
        lastComments = key;
        emit('docs:review:comments', list);
      }
      var solvedKey = list
        .filter(function (record) {
          return record.solved;
        })
        .map(function (record) {
          return record.id;
        })
        .join(',');
      if (solvedKey !== lastSolved) {
        lastSolved = solvedKey;
        repaint();
      }
      var perSlide = counts(list);
      var countKey = JSON.stringify(perSlide);
      if (countKey !== lastCounts) {
        lastCounts = countKey;
        emit('slide:comment-counts', perSlide);
        if (window.DocsLook && window.DocsLook.commentCounts) window.DocsLook.commentCounts(perSlide);
      }
    });
  }

  var hideNextShow = false;

  on('asc_onAddComment', function (id, data) {
    comments[id] = readComment(id, data);
    emitComments();
  });
  on('asc_onRemoveComment', function (id) {
    delete comments[id];
    emitComments();
  });
  on('asc_onChangeCommentData', function (id, data) {
    if (comments[id]) comments[id] = readComment(id, data);
    emitComments();
  });
  on('asc_onLockComment', function (id, userId) {
    if (comments[id]) comments[id].lockUserId = userId;
    emitComments();
  });
  on('asc_onUnLockComment', function (id) {
    if (comments[id]) comments[id].lockUserId = null;
    emitComments();
  });
  ['asc_onCountPages', 'asc_onCurrentPage', 'asc_onFocusObject'].forEach(function (name) {
    on(name, emitComments);
  });

  function markerWidth() {
    var size = window.DocsLook && window.DocsLook.commentMarker && window.DocsLook.commentMarker();
    return size ? size.width : 16;
  }

  function focusPoint(x, y) {
    var point = toFrame(x - MARKER_SHIFT, y);
    return {x: point.x + markerWidth(), y: point.y, leftX: point.x};
  }

  on('asc_onShowComment', function (ids, x, y) {
    if (hideNextShow) return;
    var point = focusPoint(x, y);
    emit('docs:review:comment-focus', {ids: ids || [], x: point.x, y: point.y, leftX: point.leftX, hint: false});
  });
  on('asc_onHideComment', function () {
    emit('docs:review:comment-focus', {ids: [], hint: false});
  });
  on('asc_onUpdateCommentPosition', function (ids, x, y) {
    var visible = x >= 0 && y >= 0;
    var point = visible ? focusPoint(x, y) : {x: -1, y: -1, leftX: -1};
    emit('docs:review:comment-position', {ids: ids || [], x: point.x, y: point.y, leftX: point.leftX});
  });

  function fillData(data, source) {
    data.asc_putText(source.text);
    data.asc_putTime(source.time ? String(source.time - offsetMs) : '');
    data.asc_putOnlyOfficeTime(source.time ? String(source.time) : '');
    data.asc_putUserId(source.userId);
    data.asc_putUserName(source.userName);
    data.asc_putUserData(source.userData);
    return data;
  }

  function buildComment(record, replies) {
    var data = fillData(new Asc.asc_CCommentDataSlide(), record);
    data.asc_putSolved(record.solved);
    data.asc_putGuid(record.guid);
    data.asc_putDocumentFlag(record.unattached);
    replies.forEach(function (reply) {
      data.asc_addReply(fillData(new Asc.asc_CCommentDataSlide(), reply));
    });
    return data;
  }

  function requireComment(id) {
    var record = comments[id];
    if (!record) throw new Error('Unknown comment ' + id);
    return record;
  }

  function author() {
    var user = me();
    return {userId: user.id, userName: user.name};
  }

  function isSelected(drawing) {
    return Object.keys(drawing).some(function (key) {
      var inner = drawing[key];
      return !!inner && typeof inner === 'object' && inner.selected === true;
    });
  }

  function selectedDrawing() {
    var deck = presentation();
    var slide = deck && deck.GetSlideByIndex(Math.max(0, api.getCurrentPage()));
    if (!slide) return null;
    var picked = null;
    (slide.GetAllDrawings() || []).forEach(function (drawing) {
      if (isSelected(drawing)) picked = drawing;
    });
    return picked;
  }

  var zoom = 100;
  on('asc_onZoomChange', function (percent) {
    if (percent > 0) zoom = percent;
  });

  function pxPerEmu() {
    return ((zoom / 100) * 96) / 25.4 / EMU_PER_MM;
  }

  function markerEmu() {
    return markerWidth() / pxPerEmu();
  }

  function overflowEmu(drawing) {
    var box = drawing && frameOf(drawing);
    var over = box ? box.x + box.w - (api.get_PresentationWidth() - markerEmu()) : 0;
    return over > 0 ? over : 0;
  }

  function keepOnSlide(id) {
    var deck = presentation();
    var found = null;
    (deck ? deck.GetAllComments() || [] : []).some(function (comment) {
      if (comment.Comment && learnId(comment.Comment) === id) found = comment;
      return !!found;
    });
    if (!found) return false;
    var at = found.GetPosition();
    var x = Math.max(0, Math.min(at.x, api.get_PresentationWidth() - markerEmu()));
    var y = Math.max(0, Math.min(at.y, api.get_PresentationHeight() - markerEmu()));
    if (x === at.x && y === at.y) return false;
    found.SetPosition(x, y);
    repaint();
    return true;
  }

  function canAdd() {
    try {
      return api.can_AddQuotedComment() !== false;
    } catch (e) {
      return false;
    }
  }

  commands.slideCommentAnchor = function () {
    var anchor = {
      canComment: snapshot().canUseComments && canAdd(),
      slide: Math.max(0, api.getCurrentPage()),
      object: null,
    };
    if (!anchor.canComment) return anchor;
    var picked = selectedDrawing();
    anchor.object = picked ? describe(picked) : null;
    var rect = api.asc_getAnchorPosition();
    if (rect) {
      var point = focusPoint(rect.asc_getX() + rect.asc_getWidth() - overflowEmu(picked) * pxPerEmu(), rect.asc_getY());
      anchor.x = point.x;
      anchor.y = point.y;
      anchor.leftX = point.leftX;
    }
    return anchor;
  };

  commands.reviewCommentAdd = function (options) {
    if (!snapshot().canUseComments) return null;
    var documentFlag = !!options.documentFlag;
    if (!documentFlag && typeof options.slide === 'number' && options.slide !== api.getCurrentPage()) api.goToPage(options.slide);
    if (!documentFlag && !canAdd()) return null;
    var who = author();
    var now = Date.now();
    var data = fillData(new Asc.asc_CCommentDataSlide(), {text: options.text, time: now, userId: who.userId, userName: who.userName, userData: ''});
    data.asc_putSolved(false);
    data.asc_putDocumentFlag(documentFlag);
    hideNextShow = options.show === false;
    var id;
    try {
      id = api.asc_addComment(data);
      if (id && !documentFlag && keepOnSlide(id) && !hideNextShow) api.asc_showComment(id);
    } finally {
      hideNextShow = false;
    }
    return id || null;
  };

  commands.reviewCommentEdit = function (options) {
    var record = requireComment(options.id);
    if (!record.editable) return false;
    var who = author();
    var next = Object.assign({}, record, {text: options.text, userId: who.userId, userName: who.userName});
    api.asc_changeComment(options.id, buildComment(next, record.replies));
    return true;
  };

  commands.reviewCommentResolve = function (options) {
    var record = requireComment(options.id);
    api.asc_changeComment(options.id, buildComment(Object.assign({}, record, {solved: !record.solved}), record.replies));
    return true;
  };

  commands.reviewCommentRemove = function (options) {
    if (!requireComment(options.id).removable) return false;
    api.asc_removeComment(options.id);
    return true;
  };

  commands.reviewReplyAdd = function (options) {
    var record = requireComment(options.id);
    var who = author();
    var reply = {text: options.text, time: Date.now(), userId: who.userId, userName: who.userName, userData: ''};
    api.asc_changeComment(options.id, buildComment(record, record.replies.concat([reply])));
    return true;
  };

  commands.reviewReplyEdit = function (options) {
    var record = requireComment(options.id);
    var target = record.replies[options.index];
    if (!target || !target.editable) return false;
    var who = author();
    var replies = record.replies.map(function (reply) {
      return reply === target ? Object.assign({}, reply, {text: options.text, userId: who.userId, userName: who.userName}) : reply;
    });
    api.asc_changeComment(options.id, buildComment(record, replies));
    return true;
  };

  commands.reviewReplyRemove = function (options) {
    var record = requireComment(options.id);
    var target = record.replies[options.index];
    if (!target || !target.removable) return false;
    api.asc_changeComment(options.id, buildComment(record, record.replies.filter(function (reply) { return reply !== target; })));
    return true;
  };

  commands.reviewCommentsRemoveAll = function (options) {
    api.asc_RemoveAllComments(options.scope === 'my' || !capabilities().canDeleteComments, options.scope === 'current');
    return true;
  };

  commands.reviewCommentsResolveAll = function (options) {
    api.asc_ResolveAllComments(options.scope === 'my', options.scope === 'current');
    return true;
  };

  ['reviewCommentEdit', 'reviewCommentResolve', 'reviewCommentRemove', 'reviewReplyAdd', 'reviewReplyEdit', 'reviewReplyRemove', 'reviewCommentsRemoveAll', 'reviewCommentsResolveAll'].forEach(function (name) {
    var run = commands[name];
    commands[name] = function () {
      return snapshot().canUseComments ? run.apply(this, arguments) : false;
    };
  });

  commands.reviewCommentGoTo = function (options) {
    if (requireComment(options.id).unattached) return false;
    api.asc_showComment(options.id);
    return true;
  };

  commands.reviewCommentShow = function (options) {
    api.asc_showComment(options.id);
    return true;
  };

  window.addEventListener(
    'pointerdown',
    function () {
      emit('slide:pointer-down', Date.now());
    },
    true,
  );

  window.addEventListener(
    'keydown',
    function (event) {
      var mod = event.ctrlKey || event.metaKey;
      if (!(mod && event.altKey && !event.shiftKey && event.keyCode === 77)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      emit('slide:review-shortcut', {id: 'review.add-comment', at: Date.now()});
    },
    true,
  );

  var participants = {};
  var ownConnection = null;

  function readUser(user) {
    return {
      id: user.asc_getId(),
      idOriginal: user.asc_getIdOriginal(),
      name: user.asc_getUserName(),
      color: user.asc_getColor(),
      view: !!user.asc_getView(),
    };
  }

  function emitUsers() {
    later('users', function () {
      emit(
        'docs:review:users',
        Object.keys(participants).map(function (id) {
          return participants[id];
        }),
        ownConnection,
      );
    });
  }

  function setUsers(users, connectionId) {
    participants = {};
    Object.keys(users || {}).forEach(function (key) {
      if (users[key]) {
        var read = readUser(users[key]);
        participants[read.id] = read;
      }
    });
    if (connectionId !== undefined) ownConnection = connectionId;
    emitUsers();
  }

  on('asc_onAuthParticipantsChanged', setUsers);
  on('asc_onParticipantsChanged', setUsers);
  on('asc_onConnectionStateChanged', function (change) {
    var user = readUser(change);
    if (change.asc_getState()) participants[user.id] = user;
    else delete participants[user.id];
    emitUsers();
  });

  var cursorLabels = {};

  function hexColor(color) {
    return '#' + [color.get_r(), color.get_g(), color.get_b()].map(function (value) {
      return ('0' + Number(value).toString(16)).slice(-2);
    }).join('');
  }

  function emitCursorLabels() {
    later('cursor-labels', function () {
      emit(
        'docs:review:cursor-labels',
        Object.keys(cursorLabels).map(function (id) {
          return cursorLabels[id];
        }),
      );
    });
  }

  on('asc_onShowForeignCursorLabel', function (userId, x, y, color) {
    var at = toFrame(x, y);
    cursorLabels[userId] = {id: String(userId), x: at.x, y: at.y, color: hexColor(color)};
    emitCursorLabels();
  });
  on('asc_onHideForeignCursorLabel', function (userId) {
    if (!cursorLabels[userId]) return;
    delete cursorLabels[userId];
    emitCursorLabels();
  });
  on('asc_onCoAuthoringDisconnect', function () {
    cursorLabels = {};
    emitCursorLabels();
  });
})();
