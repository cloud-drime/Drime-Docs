/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: review area commands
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
  var api = host.api;
  var commands = host.commands;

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

  var licensed = false;
  var isLight = false;

  on('asc_onGetEditorPermissions', function (params) {
    var license = params.asc_getLicenseType();
    licensed = license === Asc.c_oLicenseResult.Success || license === Asc.c_oLicenseResult.SuccessLimit;
    isLight = !!params.asc_getIsLight();
    emitState();
  });

  function capabilities() {
    var cfg = config();
    var permissions = cfg.document.permissions || {};
    var editor = cfg.editorConfig;
    var held = licensed && !state.rightsLost;
    var isEdit = held && permissions.edit !== false && editor.mode !== 'view';
    var canCoAuthoring = !isLight;
    return {
      isEdit: isEdit,
      canReview: isEdit && permissions.review === true,
      canComment: held && (permissions.comment === undefined ? isEdit : !!permissions.comment) && editor.mode !== 'view',
      canEditComments: !permissions.editCommentAuthorOnly,
      canDeleteComments: !permissions.deleteCommentAuthorOnly,
      canChat: licensed && canCoAuthoring && permissions.chat !== false,
      canCoAuthoring: canCoAuthoring,
      canProtect: isEdit && permissions.protect !== false,
      canFillForms: held && (isEdit || !!permissions.fillForms) && editor.mode !== 'view',
    };
  }

  var ready = false;
  var state = {
    mode: 'view',
    trackLocal: false,
    trackGlobal: false,
    displayMode: 0,
    protectionType: null,
    protectionPassword: false,
    protectionLocked: false,
    following: null,
    restrictions: 0,
    disconnected: false,
    rightsLost: false,
    hasRevisions: false,
  };

  function protection() {
    var type = state.protectionType === null ? Asc.c_oAscEDocProtect.None : state.protectionType;
    return {
      type: type,
      isReadOnly: type === Asc.c_oAscEDocProtect.ReadOnly,
      isCommentsOnly: type === Asc.c_oAscEDocProtect.Comments,
      isReviewOnly: type === Asc.c_oAscEDocProtect.TrackedChanges,
      isFormsOnly: type === Asc.c_oAscEDocProtect.Forms,
    };
  }

  function isPreviewDisplay() {
    return state.displayMode === Asc.c_oAscDisplayModeInReview.Final || state.displayMode === Asc.c_oAscDisplayModeInReview.Original;
  }

  function snapshot() {
    var caps = capabilities();
    var doc = protection();
    var track = state.trackLocal === null ? !!state.trackGlobal : !!state.trackLocal;
    var commentOnly = !caps.isEdit && caps.canComment;
    var viewMode = (state.mode === 'view' && !commentOnly) || isPreviewDisplay() || state.disconnected;
    return {
      ready: ready,
      me: me(),
      mode: state.mode,
      capabilities: caps,
      track: track || doc.isReviewOnly,
      trackGlobal: state.trackLocal === null,
      trackForEveryone: !!state.trackGlobal,
      displayMode: state.displayMode,
      protection: doc,
      protectionPassword: state.protectionPassword,
      protectionLocked: state.protectionLocked,
      following: state.following,
      restrictions: state.restrictions,
      disconnected: state.disconnected,
      rightsLost: state.rightsLost,
      hasRevisions: state.hasRevisions,
      canAcceptReject: caps.canReview && !viewMode && !doc.isReadOnly && !doc.isFormsOnly && !doc.isCommentsOnly && !doc.isReviewOnly,
      canUseComments: caps.canComment && !viewMode && !doc.isReadOnly && !doc.isFormsOnly,
    };
  }

  function emitState() {
    later('state', function () {
      emit('docs:review:state', snapshot());
    });
  }

  function refreshRevisions() {
    if (!ready) return;
    state.hasRevisions = !!api.asc_HaveRevisionsChanges(true);
  }

  function applyRestrictions() {
    var R = Asc.c_oAscRestrictionType;
    var caps = capabilities();
    if (!caps.isEdit) return;
    var doc = protection();
    var restriction = R.None;
    if (state.mode === 'view' || doc.isReadOnly) restriction = R.View;
    else if (doc.isCommentsOnly) restriction = caps.canComment ? R.OnlyComments : R.View;
    else if (doc.isFormsOnly) restriction = caps.canFillForms ? R.OnlyForms : R.View;
    api.asc_setRestriction(restriction, api.asc_getRestrictionSettings());
  }

  host.restrictionHooks = (host.restrictionHooks || []).concat(applyRestrictions);

  on('asc_onDocumentContentReady', function () {
    ready = true;
    var caps = capabilities();
    AscCommon.UserInfoParser.setCurrentName(me().name);
    api.asc_showComments(false);
    api.asc_SetDocumentPlaceChangedEnabled(true);
    readProtection();
    state.displayMode = api.asc_GetDisplayModeInReview();
    state.trackLocal = api.asc_GetLocalTrackRevisions();
    state.trackGlobal = api.asc_GetGlobalTrackRevisions();
    var tracking = state.trackLocal === null ? !!state.trackGlobal : !!state.trackLocal;
    state.mode = caps.isEdit ? (tracking ? 'review' : 'edit') : 'view';
    applyRestrictions();
    refreshRevisions();
    api.asc_coAuthoringGetUsers();
    if (caps.canChat) api.asc_coAuthoringChatGetMessages();
    emitState();
    pushAnchor();
  });

  on('asc_onCoAuthoringDisconnect', function () {
    state.disconnected = true;
    state.mode = 'view';
    emitState();
  });

  on('asc_onChangeRestrictions', function (value) {
    state.restrictions = value;
    emitState();
  });

  commands.reviewApplyMode = function (mode) {
    var caps = capabilities();
    if (mode !== 'view' && state.disconnected) return false;
    var allowed = mode === 'view' || (mode === 'edit' && caps.isEdit && !protection().isReviewOnly) || (mode === 'review' && caps.canReview);
    if (!allowed) return false;
    state.mode = mode;
    if (mode !== 'view' && !protection().isReviewOnly) {
      api.asc_SetLocalTrackRevisions(mode === 'review');
    }
    applyRestrictions();
    emitState();
    return true;
  };

  commands.reviewSetTrack = function (options) {
    if (!capabilities().canReview || protection().isReviewOnly) return false;
    if (options.global) {
      api.asc_SetLocalTrackRevisions(null);
      api.asc_SetGlobalTrackRevisions(!!options.state);
    } else {
      api.asc_SetLocalTrackRevisions(!!options.state);
    }
    return true;
  };

  on('asc_onOnTrackRevisionsChange', function (localFlag, globalFlag, userId) {
    state.trackLocal = localFlag;
    state.trackGlobal = !!globalFlag;
    var tracking = localFlag === null ? !!globalFlag : !!localFlag;
    if (state.mode !== 'view' && capabilities().isEdit) state.mode = tracking ? 'review' : 'edit';
    emitState();
    if (userId && userId !== me().id) emit('docs:review:notice', {kind: globalFlag ? 'track-on-everyone' : 'track-off-everyone', userId: userId});
  });

  on('asc_onChangeDisplayModeInReview', function (type) {
    state.displayMode = type;
    emitState();
  });

  commands.reviewSetDisplayMode = function (mode) {
    api.asc_SetDisplayModeInReview(mode);
    state.displayMode = api.asc_GetDisplayModeInReview();
    emitState();
    return true;
  };

  var comments = Object.create(null);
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
    var position = api.asc_GetCommentLogicPosition(id);
    return {
      id: id,
      guid: data.asc_getGuid(),
      userId: userId,
      userName: data.asc_getUserName(),
      time: readTime(data),
      quote: data.asc_getQuoteText(),
      text: data.asc_getText(),
      solved: !!data.asc_getSolved(),
      unattached: !!data.asc_getDocumentFlag(),
      userData: data.asc_getUserData(),
      replies: replies,
      position: position === undefined ? -1 : position,
      lockUserId: previous ? previous.lockUserId : null,
      editable: caps.canEditComments || ownedBy(userId),
      removable: caps.canDeleteComments || ownedBy(userId),
    };
  }

  function emitComments() {
    later('comments', function () {
      emit(
        'docs:review:comments',
        Object.keys(comments).map(function (id) {
          return comments[id];
        }),
      );
    });
  }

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
  on('asc_onChangeCommentLogicalPosition', function (positions) {
    Object.keys(positions).forEach(function (id) {
      if (comments[id]) comments[id].position = positions[id];
    });
    emitComments();
  });
  on('asc_onShowComment', function (ids, x, y, leftX, options, hint) {
    emit('docs:review:comment-focus', {ids: ids, x: x, y: y, leftX: leftX, hint: !!hint});
  });
  on('asc_onHideComment', function (hint) {
    emit('docs:review:comment-focus', {ids: [], hint: !!hint});
  });
  on('asc_onUpdateCommentPosition', function (ids, x, y, leftX) {
    emit('docs:review:comment-position', {ids: ids, x: x, y: y, leftX: leftX});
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
    var data = fillData(new Asc.asc_CCommentDataWord(null), record);
    data.asc_putQuoteText(record.quote);
    data.asc_putSolved(record.solved);
    data.asc_putGuid(record.guid);
    data.asc_putDocumentFlag(record.unattached);
    replies.forEach(function (reply) {
      data.asc_addReply(fillData(new Asc.asc_CCommentDataWord(null), reply));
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

  commands.reviewCommentAdd = function (options) {
    if (!snapshot().canUseComments) return null;
    var now = Date.now();
    var who = author();
    var data = fillData(new Asc.asc_CCommentDataWord(null), {text: options.text, time: now, userId: who.userId, userName: who.userName, userData: ''});
    data.asc_putSolved(false);
    data.asc_putDocumentFlag(!!options.documentFlag);
    var id = api.asc_addComment(data);
    if (id && !options.documentFlag) api.asc_showComment(id, true);
    return id;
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
    if (!snapshot().canUseComments) return null;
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

  commands.reviewCommentGoTo = function (options) {
    api.asc_selectComment(options.id);
    api.asc_showComment(options.id, false);
    return true;
  };

  var pageMm = [210, 297];
  var zoomValue = 100;

  on('asc_onDocSize', function (width, height) {
    pageMm = [width, height];
    pushAnchor();
  });
  on('asc_onZoomChange', function (zoom) {
    zoomValue = zoom;
    pushAnchor();
  });

  function marginOf(area, anchorRight) {
    var pageWidth = (pageMm[0] * zoomValue * 96) / (100 * 25.4);
    var marginX = Math.round(area / 2 + pageWidth / 2) - 44;
    return Math.max(anchorRight + 8, Math.min(marginX, area - 48));
  }

  function readAnchor() {
    var none = {canComment: false, visible: false};
    if (!ready || !snapshot().canUseComments || api.can_AddQuotedComment() === false) return none;
    var points = api.asc_GetSelectionBounds();
    if (!points || !points[0]) return none;
    var xs = points.map(function (p) { return p[0]; });
    var ys = points.map(function (p) { return p[1]; });
    var left = Math.min.apply(null, xs);
    var right = Math.max.apply(null, xs);
    var top = Math.min.apply(null, ys);
    var bottom = Math.max.apply(null, ys);
    if (right === 0 && bottom === 0) return none;
    var selection = !!api.can_CopyCut();
    var area = document.getElementById('editor_sdk').clientWidth;
    return {
      canComment: true,
      visible: selection,
      x: left,
      y: top,
      right: right,
      bottom: bottom,
      marginX: marginOf(area, right),
      quote: selection ? selectedQuote() : '',
    };
  }

  var quote = null;
  var lastAnchor = '';

  function selectedQuote() {
    if (quote === null) quote = String(api.asc_GetSelectedText() || '').slice(0, 200);
    return quote;
  }

  function pushAnchor(geometryOnly) {
    if (geometryOnly !== true) quote = null;
    later('anchor', function () {
      var anchor;
      try {
        anchor = readAnchor();
      } catch (error) {
        anchor = {canComment: false, visible: false};
      }
      var wire = JSON.stringify(anchor);
      if (wire === lastAnchor) return;
      lastAnchor = wire;
      emit('docs:review:anchor', anchor);
    });
  }

  function pushGeometry() {
    pushAnchor(true);
  }

  ['asc_onSelectionEnd', 'asc_onFocusObject', 'asc_onCountPages'].forEach(function (name) {
    on(name, function () {
      pushAnchor();
    });
  });
  on('asc_onUpdateScrolls', pushGeometry);
  on('asc_onDocumentPlaceChanged', pushGeometry);
  window.addEventListener('resize', pushGeometry);

  var lastChanges = [];
  var selectionLocked = true;

  function textParts(value) {
    var kinds = ['image', 'shape', 'chart', 'equation'];
    if (typeof value === 'string') return [{text: value}];
    if (value && typeof value === 'object') {
      return Object.keys(value).map(function (key) {
        var part = value[key];
        return typeof part === 'string' ? {text: part} : {object: kinds[part]};
      });
    }
    return [];
  }

  function textProps(value) {
    var props = [];
    function flag(code, state) {
      if (state !== undefined) props.push({code: code, on: !!state});
    }
    flag('bold', value.Get_Bold());
    flag('italic', value.Get_Italic());
    flag('underline', value.Get_Underline());
    flag('strikeout', value.Get_Strikeout());
    flag('doubleStrikeout', value.Get_DStrikeout());
    flag('caps', value.Get_Caps());
    flag('smallCaps', value.Get_SmallCaps());
    var vertAlign = value.Get_VertAlign();
    if (vertAlign !== undefined) props.push({code: vertAlign === Asc.vertalign_SuperScript ? 'superscript' : vertAlign === Asc.vertalign_SubScript ? 'subscript' : 'baseline'});
    if (value.Get_Color() !== undefined) props.push({code: 'color'});
    if (value.Get_Highlight() !== undefined) props.push({code: 'highlight'});
    if (value.Get_Shd() !== undefined) props.push({code: 'shading'});
    if (value.Get_FontFamily() !== undefined) props.push({code: 'font', value: value.Get_FontFamily()});
    if (value.Get_FontSize() !== undefined) props.push({code: 'size', value: value.Get_FontSize()});
    if (value.Get_Spacing() !== undefined) props.push({code: 'spacing', mm: value.Get_Spacing()});
    if (value.Get_Position() !== undefined) props.push({code: 'position', mm: value.Get_Position()});
    if (value.Get_Lang() !== undefined) props.push({code: 'language'});
    return props;
  }

  function paraProps(value) {
    var props = [];
    if (value.Get_ContextualSpacing()) props.push({code: 'contextual'});
    if (value.Get_IndLeft() !== undefined) props.push({code: 'indentLeft', mm: value.Get_IndLeft()});
    if (value.Get_IndRight() !== undefined) props.push({code: 'indentRight', mm: value.Get_IndRight()});
    if (value.Get_IndFirstLine() !== undefined) props.push({code: 'firstLine', mm: value.Get_IndFirstLine()});
    if (value.Get_Jc() !== undefined) props.push({code: ['alignRight', 'alignLeft', 'alignCenter', 'alignJustify'][value.Get_Jc()] || 'alignLeft'});
    if (value.Get_KeepLines() !== undefined) props.push({code: 'keepLines', on: !!value.Get_KeepLines()});
    if (value.Get_KeepNext()) props.push({code: 'keepNext', on: true});
    if (value.Get_PageBreakBefore()) props.push({code: 'pageBreakBefore', on: true});
    if (value.Get_SpacingLineRule() !== undefined && value.Get_SpacingLine() !== undefined) {
      var rule = value.Get_SpacingLineRule();
      var auto = rule === Asc.linerule_Auto;
      props.push({code: 'lineSpacing', rule: rule === Asc.linerule_AtLeast ? 'atLeast' : auto ? 'multiple' : 'exactly', value: auto ? value.Get_SpacingLine() : undefined, mm: auto ? undefined : value.Get_SpacingLine()});
    }
    if (value.Get_SpacingBeforeAutoSpacing()) props.push({code: 'spacingBeforeAuto'});
    else if (value.Get_SpacingBefore() !== undefined) props.push({code: 'spacingBefore', mm: value.Get_SpacingBefore()});
    if (value.Get_SpacingAfterAutoSpacing()) props.push({code: 'spacingAfterAuto'});
    else if (value.Get_SpacingAfter() !== undefined) props.push({code: 'spacingAfter', mm: value.Get_SpacingAfter()});
    if (value.Get_WidowControl()) props.push({code: 'widowControl'});
    if (value.Get_Tabs() !== undefined) props.push({code: 'tabs'});
    if (value.Get_NumPr() !== undefined) props.push({code: 'numbering'});
    if (value.Get_PStyle() !== undefined) props.push({code: 'style', value: api.asc_GetStyleNameById(value.Get_PStyle())});
    return props;
  }

  function changeSummary(change) {
    var T = Asc.c_oAscRevisionsChangeType;
    var M = Asc.c_oAscRevisionsMove;
    var value = change.get_Value();
    var moveType = change.get_MoveType();
    switch (change.get_Type()) {
      case T.TextAdd:
        return {kind: moveType === M.NoMove ? 'inserted' : 'movedTo', parts: textParts(value)};
      case T.TextRem:
        return {kind: moveType === M.NoMove ? 'deleted' : change.is_MovedDown() ? 'movedDown' : 'movedUp', parts: textParts(value)};
      case T.ParaAdd:
        return {kind: 'paragraphInserted'};
      case T.ParaRem:
        return {kind: 'paragraphDeleted'};
      case T.TextPr:
        return {kind: 'formatted', props: textProps(value)};
      case T.ParaPr:
        return {kind: 'paragraphFormatted', props: paraProps(value)};
      case T.TablePr:
        return {kind: 'tableChanged'};
      case T.RowsAdd:
        return {kind: 'rowsAdded'};
      case T.RowsRem:
        return {kind: 'rowsDeleted'};
      default:
        return {kind: 'changed'};
    }
  }

  function readChange(change, index) {
    var userId = change.get_UserId();
    var lockUserId = change.get_LockUserId();
    var moveType = change.get_MoveType();
    var reviewProtected = protection().isReviewOnly;
    return Object.assign(changeSummary(change), {
      index: index,
      userId: userId,
      userName: change.get_UserName(),
      date: change.get_DateTime() || Date.now(),
      lockUserId: lockUserId,
      locked: lockUserId !== null,
      goto: moveType === Asc.c_oAscRevisionsMove.MoveTo || moveType === Asc.c_oAscRevisionsMove.MoveFrom,
      editable: reviewProtected ? ownedBy(userId) : true,
    });
  }

  on('asc_onShowRevisionsChange', function (changes, isShow) {
    lastChanges = changes || [];
    var read = lastChanges.map(readChange);
    var locked = true;
    if (read.length) {
      locked = isShow
        ? read[0].locked || !read[0].editable
        : read.some(function (change) { return change.locked || !change.editable; });
    }
    selectionLocked = locked;
    refreshRevisions();
    emitState();
    emit('docs:review:changes', {changes: read, isShow: !!isShow, x: lastChanges[0] ? lastChanges[0].get_X() : 0, y: lastChanges[0] ? lastChanges[0].get_Y() : 0});
  });
  on('asc_onUpdateRevisionsChangesPosition', function (x, y) {
    emit('docs:review:changes-position', {x: x, y: y});
  });

  commands.reviewAcceptCurrent = function () {
    if (selectionLocked) api.asc_GetNextRevisionsChange();
    else api.asc_AcceptChangesBySelection(true);
    return true;
  };
  commands.reviewRejectCurrent = function () {
    if (selectionLocked) api.asc_GetNextRevisionsChange();
    else api.asc_RejectChangesBySelection(true);
    return true;
  };
  commands.reviewChangeAct = function (options) {
    var change = lastChanges[options.index];
    if (!change) return false;
    if (options.action === 'accept') api.asc_AcceptChanges(change);
    else if (options.action === 'reject') api.asc_RejectChanges(change);
    else if (options.action === 'goto') api.asc_FollowRevisionMove(change);
    return true;
  };

  var pendingAccept = null;

  function comparisonOptions(words) {
    var options = new AscCommonWord.ComparisonOptions();
    options.putWords(words !== false);
    return options;
  }

  on('asc_onAcceptChangesBeforeCompare', function (callback) {
    pendingAccept = callback;
    emit('docs:review:accept-before-compare', Date.now());
  });

  commands.reviewCompareAnswer = function (accepted) {
    var callback = pendingAccept;
    pendingAccept = null;
    if (callback) callback(!!accepted);
    return true;
  };

  commands.reviewCompare = function (options) {
    var method = options.kind === 'combine' ? 'asc_MergeDocumentUrl' : 'asc_CompareDocumentUrl';
    api[method](options.url, comparisonOptions(options.words), options.token);
    return true;
  };

  function readProtection() {
    var props = api.asc_getDocumentProtection();
    state.protectionType = props ? props.asc_getEditType() : Asc.c_oAscEDocProtect.None;
    state.protectionPassword = props ? !!props.asc_getIsPassword() : false;
  }

  on('asc_onChangeDocumentProtection', function () {
    var wasReview = protection().isReviewOnly;
    readProtection();
    var doc = protection();
    if (isPreviewDisplay()) api.asc_SetDisplayModeInReview(Asc.c_oAscDisplayModeInReview.Edit);
    applyRestrictions();
    if (doc.isReviewOnly) api.asc_SetLocalTrackRevisions(true);
    else if (wasReview) api.asc_SetLocalTrackRevisions(false);
    if (doc.isReviewOnly && state.mode === 'edit') state.mode = 'review';
    emitState();
  });

  on('asc_onLockDocumentProtection', function (locked) {
    state.protectionLocked = !!locked;
    emitState();
  });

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

  on('asc_onFollowUser', function (id) {
    state.following = id;
    emitState();
  });
  on('asc_onUnfollowUser', function (id) {
    if (state.following === id) state.following = null;
    emitState();
  });

  commands.reviewGoToUser = function (connectionId) {
    api.asc_scrollToUserCursor(connectionId);
    return true;
  };
  commands.reviewFollow = function (connectionId) {
    api.asc_followUser(connectionId || null);
    return true;
  };

  var cursorLabels = {};

  function mainViewOffset() {
    var view = document.getElementById('id_main_view');
    var box = view ? view.getBoundingClientRect() : null;
    return box ? {x: box.left, y: box.top} : {x: 0, y: 0};
  }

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
    var offset = mainViewOffset();
    cursorLabels[userId] = {id: String(userId), x: Math.round(x + offset.x), y: Math.round(y + offset.y), color: hexColor(color)};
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

  commands.reviewRightsLost = function () {
    state.rightsLost = true;
    state.mode = 'view';
    api.asc_coAuthoringDisconnect();
    emitState();
    return true;
  };

  var chatMessages = [];
  var CHAT_CHUNK = 2048;

  on('asc_onCoAuthoringChatReceiveMessage', function (messages, clear) {
    var read = (messages || []).map(function (message) {
      return {userId: message.useridoriginal, userName: message.username, text: message.message, time: message.time || Date.now()};
    });
    chatMessages = clear || !chatMessages.length ? read : chatMessages.concat(read);
    emit('docs:review:chat', chatMessages);
  });

  commands.reviewChatSend = function (text) {
    for (var start = 0; start < text.length; start += CHAT_CHUNK) {
      api.asc_coAuthoringChatSendMessage(text.slice(start, start + CHAT_CHUNK));
    }
    return true;
  };
})();
