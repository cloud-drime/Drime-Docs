/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: cell comments,
 * hyperlinks and co-editing presence for the spreadsheet editor.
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
  var ready = false;
  var viewMode = false;
  var disconnected = false;
  var display = {marks: true, resolved: false};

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
    var view = viewMode || disconnected || !caps.isEdit;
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
      restrictions: 0,
      disconnected: disconnected,
      rightsLost: false,
      hasRevisions: false,
      canAcceptReject: false,
      canUseComments: ready && caps.canComment && !viewMode && !disconnected,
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

  ['asc_onSelectionChanged', 'asc_onActiveSheetChanged'].forEach(function (name) {
    on(name, emitState);
  });

  function emitDisplay() {
    emit('cell:comment-display', {marks: display.marks, resolved: display.resolved});
  }

  function announceSheets(index) {
    if (index >= api.asc_getWorksheetsCount()) return;
    if (index !== api.asc_getActiveWorksheetIndex()) {
      try {
        api.asc_getPrintTitlesRange(Asc.c_oAscPrintTitlesRangeType.first, false, index);
      } catch (e) {}
    }
    setTimeout(function () {
      announceSheets(index + 1);
    }, 0);
  }

  on('asc_onDocumentContentReady', function () {
    ready = true;
    emitState();
    emitComments();
    announceSheets(0);
  });
  on('asc_onDocumentContentReady', function () {
    AscCommon.UserInfoParser.setCurrentName(me().name);
    applyDisplay();
    emitDisplay();
  });
  on('asc_onDocumentContentReady', function () {
    api.asc_coAuthoringGetUsers();
  });

  on('asc_onCoAuthoringDisconnect', function () {
    disconnected = true;
    emitState();
  });

  function applyDisplay() {
    if (display.marks) api.asc_showComments(display.resolved);
    else api.asc_hideComments();
  }

  commands.cellCommentDisplay = function (options) {
    if (options && typeof options.marks === 'boolean') display.marks = options.marks;
    if (options && typeof options.resolved === 'boolean') display.resolved = options.resolved;
    applyDisplay();
    emitDisplay();
    return display;
  };

  function canvasOffset() {
    var view = document.getElementById('ws-canvas') || document.getElementById('editor_sdk');
    var box = view ? view.getBoundingClientRect() : null;
    return box ? {x: box.left, y: box.top} : {x: 0, y: 0};
  }

  function toFrame(x, y) {
    var offset = canvasOffset();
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

  function wsIdOf(id) {
    var value = String(id);
    var cut = value.lastIndexOf('_');
    return value.indexOf('sheet') === 0 && cut > 5 ? value.slice(5, cut) : null;
  }

  function readComment(id, data) {
    var userId = data.asc_getUserId();
    var caps = capabilities();
    var replies = [];
    for (var i = 0, count = data.asc_getRepliesCount(); i < count; ++i) {
      replies.push(readReply(data.asc_getReply(i), i));
    }
    var previous = comments[id];
    var unattached = !!data.asc_getDocumentFlag();
    return {
      id: id,
      guid: data.asc_getGuid(),
      userId: userId,
      userName: data.asc_getUserName(),
      time: readTime(data),
      quote: null,
      text: data.asc_getText(),
      solved: !!data.asc_getSolved(),
      unattached: unattached,
      userData: data.asc_getUserData(),
      replies: replies,
      position: -1,
      lockUserId: previous ? previous.lockUserId : null,
      editable: caps.canEditComments || ownedBy(userId),
      removable: caps.canDeleteComments || ownedBy(userId),
      wsId: unattached ? null : wsIdOf(id),
      row: unattached ? null : data.asc_getRow(),
      col: unattached ? null : data.asc_getCol(),
      cell: unattached ? '' : data.asc_getQuoteText() || '',
      sheet: null,
      sheetName: '',
      value: '',
    };
  }

  function sheetIndexes() {
    var map = {};
    for (var i = 0, count = api.asc_getWorksheetsCount(); i < count; i++) map[String(api.asc_getWorksheetId(i))] = i;
    return map;
  }

  function builder() {
    var cell = window.AscBuilder && window.AscBuilder.Cell;
    return cell && cell.Api && typeof cell.Api.GetSheet === 'function' ? cell.Api : null;
  }

  function cellText(index, row, col) {
    var builderApi = builder();
    if (!builderApi) return '';
    try {
      var sheet = builderApi.GetSheet(index);
      var text = sheet ? sheet.GetRangeByNumber(row, col).GetText() : '';
      return typeof text === 'string' ? text.slice(0, 120) : '';
    } catch (e) {
      return '';
    }
  }

  function placed() {
    var indexes = sheetIndexes();
    var list = [];
    Object.keys(comments).forEach(function (id) {
      var record = comments[id];
      if (record.unattached) {
        list.push(record);
        return;
      }
      var index = indexes[String(record.wsId)];
      if (index === undefined) return;
      record.sheet = index;
      record.sheetName = api.asc_getWorksheetName(index);
      record.position = index * 1e12 + record.row * 1e5 + record.col;
      record.value = cellText(index, record.row, record.col);
      list.push(record);
    });
    return list;
  }

  function counts(list) {
    var result = [];
    for (var i = 0, count = api.asc_getWorksheetsCount(); i < count; i++) result.push(0);
    list.forEach(function (record) {
      if (!record.unattached && !record.solved && record.sheet !== null) result[record.sheet]++;
    });
    return result;
  }

  function emitComments() {
    later('comments', function () {
      if (!ready) return;
      var list = placed();
      emit('docs:review:comments', list);
      emit('cell:comment-counts', counts(list));
    });
  }

  function addRecord(data) {
    if (!data) return;
    var id = data.asc_getId();
    comments[id] = readComment(id, data);
  }

  on('asc_onAddComments', function (list) {
    (list || []).forEach(addRecord);
    emitComments();
  });
  var pendingShow = null;

  function showLater(id) {
    setTimeout(function () {
      api.asc_showComment(id, false);
    }, 0);
  }

  on('asc_onAddComment', function (id, data) {
    comments[id] = readComment(id, data);
    if (id === pendingShow) {
      pendingShow = null;
      showLater(id);
    }
    emitComments();
  });
  on('asc_onRemoveComment', function (id) {
    delete comments[id];
    emitComments();
  });
  on('asc_onRemoveComments', function (ids) {
    (ids || []).forEach(function (id) {
      delete comments[id];
    });
    emitComments();
  });
  on('asc_onChangeCommentData', function (id, data) {
    if (comments[id]) comments[id] = readComment(id, data);
    emitComments();
  });
  on('asc_onChangeComments', function (list) {
    (list || []).forEach(function (entry) {
      var data = entry && entry.Comment;
      if (data && comments[data.asc_getId()]) addRecord(data);
    });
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
  ['asc_onSheetsChanged', 'asc_onActiveSheetChanged', 'asc_onWorksheetLocked'].forEach(function (name) {
    on(name, emitComments);
  });
  var editingCell = false;
  on('asc_onEditCell', function (state) {
    editingCell = state !== Asc.c_oAscCellEditorState.editEnd;
    if (!editingCell && Object.keys(comments).length) emitComments();
  });

  function focusPoint(x, y, leftX) {
    var point = toFrame(x, y);
    return {x: point.x, y: point.y, leftX: Math.round(leftX + canvasOffset().x)};
  }

  on('asc_onShowComment', function (ids, x, y, leftX) {
    var point = focusPoint(x, y, leftX);
    emit('docs:review:comment-focus', {ids: ids || [], x: point.x, y: point.y, leftX: point.leftX, hint: false});
  });
  on('asc_onHideComment', function () {
    emit('docs:review:comment-focus', {ids: [], hint: false});
  });
  on('asc_onUpdateCommentPosition', function (ids, x, y, leftX) {
    var visible = x >= 0 && y >= 0;
    var point = visible ? focusPoint(x, y, leftX) : {x: -1, y: -1, leftX: -1};
    emit('docs:review:comment-position', {ids: ids || [], x: point.x, y: point.y, leftX: point.leftX});
  });

  var hoverKey = '';
  var linkKey = '';

  function readLink(link) {
    var type = link.asc_getType();
    return {
      type: type === Asc.c_oAscHyperlinkType.RangeLink ? 'range' : 'web',
      url: link.asc_getHyperlinkUrl() || '',
      tooltip: link.asc_getTooltip() || '',
      location: (link.asc_getLocation && link.asc_getLocation()) || '',
      fromShape: !!(link.asc_getIsFromShape && link.asc_getIsFromShape()),
    };
  }

  on('asc_onMouseMove', function (list) {
    var comment = null;
    var link = null;
    (list || []).forEach(function (item) {
      var type = item.asc_getType();
      if (type === Asc.c_oAscMouseMoveType.Comment) {
        var point = focusPoint(item.asc_getX(), item.asc_getY(), item.asc_getReverseX());
        comment = {ids: item.asc_getCommentIndexes() || [], x: point.x, y: point.y, leftX: point.leftX};
      } else if (type === Asc.c_oAscMouseMoveType.Hyperlink && item.asc_getHyperlink()) {
        var at = toFrame(item.asc_getX(), item.asc_getY());
        link = Object.assign(readLink(item.asc_getHyperlink()), {x: at.x, y: at.y});
      }
    });
    var nextHover = comment ? comment.ids.join(',') + '@' + comment.x + ',' + comment.y : '';
    if (nextHover !== hoverKey) {
      hoverKey = nextHover;
      emit('cell:comment-hover', comment);
    }
    var nextLink = link ? link.url + '|' + link.location + '@' + link.x + ',' + link.y : '';
    if (nextLink !== linkKey) {
      linkKey = nextLink;
      emit('cell:link-hover', link);
    }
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
    var data = fillData(new Asc.asc_CCommentData(), record);
    data.asc_putSolved(record.solved);
    data.asc_putGuid(record.guid);
    data.asc_putDocumentFlag(record.unattached);
    if (!record.unattached) {
      data.asc_putCol(record.col);
      data.asc_putRow(record.row);
    }
    replies.forEach(function (reply) {
      data.asc_addReply(fillData(new Asc.asc_CCommentData(), reply));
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

  function activeComment() {
    var info = api.asc_getCellInfo();
    var list = info && info.asc_getComments();
    if (list === null) return {blocked: true, id: null};
    var found = list && list.length ? list[0] : null;
    return {blocked: false, id: found ? found.asc_getId() : null};
  }

  commands.cellCommentAnchor = function () {
    var rect = api.asc_getActiveCellCoord();
    var current = activeComment();
    var anchor = {
      canComment: snapshot().canUseComments && !current.blocked && !editingCell,
      existing: current.id,
      cell: api.asc_getActiveRangeStr(Asc.referenceType.R, true, true) || '',
      sheet: api.asc_getActiveWorksheetIndex(),
      sheetName: api.asc_getWorksheetName(api.asc_getActiveWorksheetIndex()),
    };
    if (!rect) return anchor;
    var topLeft = toFrame(rect.asc_getX(), rect.asc_getY());
    anchor.x = topLeft.x;
    anchor.y = topLeft.y;
    anchor.right = topLeft.x + Math.round(rect.asc_getWidth());
    anchor.bottom = topLeft.y + Math.round(rect.asc_getHeight());
    return anchor;
  };

  function publishActive() {
    later('active', function () {
      if (!ready) return;
      var anchor;
      try {
        anchor = commands.cellCommentAnchor();
        var info = api.asc_getCellInfo();
        var link = info && info.asc_getHyperlink();
        anchor.link = link ? {url: link.asc_getHyperlinkUrl() || '', tooltip: link.asc_getTooltip() || '', location: link.asc_getLocation() || '', internal: link.asc_getType() === Asc.c_oAscHyperlinkType.RangeLink} : null;
        anchor.editing = editingCell;
      } catch (e) {
        anchor = null;
      }
      emit('cell:active-cell', anchor);
    });
  }

  ['asc_onSelectionChanged', 'asc_onActiveSheetChanged', 'asc_onDocumentPlaceChanged', 'asc_onZoomChanged', 'asc_onEditCell'].forEach(function (name) {
    on(name, publishActive);
  });
  window.addEventListener('resize', publishActive);
  on('asc_onDocumentContentReady', function () {
    api.asc_SetDocumentPlaceChangedEnabled(true);
    publishActive();
  });

  commands.reviewCommentAdd = function (options) {
    if (!snapshot().canUseComments) return null;
    var now = Date.now();
    var who = author();
    var documentFlag = !!options.documentFlag;
    if (!documentFlag) {
      var current = activeComment();
      if (current.blocked) return null;
      if (current.id) {
        commands.reviewReplyAdd({id: current.id, text: options.text});
        return current.id;
      }
    }
    var data = fillData(new Asc.asc_CCommentData(), {text: options.text, time: now, userId: who.userId, userName: who.userName, userData: ''});
    data.asc_putSolved(false);
    data.asc_putDocumentFlag(documentFlag);
    api.asc_addComment(data);
    var id = data.asc_getId();
    if (id && !documentFlag && options.show !== false) {
      if (comments[id]) showLater(id);
      else pendingShow = id;
    }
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
    var record = requireComment(options.id);
    if (record.unattached) return false;
    var index = sheetIndexes()[String(record.wsId)];
    if (index === undefined) return false;
    if (index !== api.asc_getActiveWorksheetIndex()) api.asc_showWorksheet(index);
    api.asc_findCell(record.cell);
    api.asc_selectComment(options.id);
    if (options.show !== false) api.asc_showComment(options.id, false);
    return true;
  };

  commands.reviewCommentShow = function (options) {
    api.asc_showComment(options.id, false);
    return true;
  };

  function sheetsList() {
    var list = [];
    for (var i = 0, count = api.asc_getWorksheetsCount(); i < count; i++) list.push({name: api.asc_getWorksheetName(i), hidden: !!api.asc_isWorksheetHidden(i)});
    return list;
  }

  function definedNames(sheets) {
    var names = api.asc_getDefinedNames(Asc.c_oAscGetDefinedNamesList.All, true) || [];
    return names
      .filter(function (range) {
        return !range.asc_getIsHidden();
      })
      .map(function (range) {
        var scope = range.asc_getScope();
        return (range.asc_getIsXlnm() && sheets[scope] ? sheets[scope].name + '!' : '') + range.asc_getName();
      });
  }

  commands.cellLinkInfo = function () {
    var info = api.asc_getCellInfo();
    if (!info) return null;
    var type = info.asc_getSelectionType();
    var T = Asc.c_oAscSelectionType;
    var link = info.asc_getHyperlink();
    var sheets = sheetsList();
    return {
      link: link
        ? {
            internal: link.asc_getType() === Asc.c_oAscHyperlinkType.RangeLink,
            url: link.asc_getHyperlinkUrl() || '',
            sheet: link.asc_getSheet() || '',
            range: link.asc_getRange() || '',
            location: link.asc_getLocation() || '',
            text: link.asc_getText() || '',
            tooltip: link.asc_getTooltip() || '',
          }
        : null,
      text: info.asc_getText() || '',
      lockText: !!info.asc_getLockText(),
      allowInternal: type !== T.RangeChart && type !== T.RangeChartText && type !== T.RangeSlicer,
      sheets: sheets,
      names: definedNames(sheets),
      currentSheet: api.asc_getActiveWorksheetIndex(),
      maxTooltip: Asc.c_oAscMaxTooltipLength,
    };
  };

  commands.cellLinkCheckUrl = function (url) {
    var trimmed = String(url || '').trim();
    return {length: api.asc_getFullHyperlinkLength(trimmed), type: api.asc_getUrlType(trimmed)};
  };

  commands.cellLinkCheckRange = function (value) {
    return api.asc_checkDataRange(Asc.c_oAscSelectionDialogType.Chart, String(value || ''), false) === Asc.c_oAscError.ID.No;
  };

  commands.cellLinkApply = function (options) {
    var props = new Asc.asc_CHyperlink();
    var display = '';
    if (options.internal) {
      props.asc_setType(Asc.c_oAscHyperlinkType.RangeLink);
      if (options.name) {
        props.asc_setSheet(null);
        props.asc_setLocation(options.name);
        display = options.name;
      } else {
        props.asc_setSheet(options.sheet);
        props.asc_setRange(options.range);
        display = options.sheet + '!' + options.range;
      }
    } else {
      props.asc_setType(Asc.c_oAscHyperlinkType.WebLink);
      var url = String(options.url || '').trim();
      var urlType = api.asc_getUrlType(url);
      if (urlType !== AscCommon.c_oAscUrlType.Unsafe && !/(((^https?)|(^ftp)):\/\/)|(^mailto:)/i.test(url)) {
        url = (urlType === AscCommon.c_oAscUrlType.Email ? 'mailto:' : 'http://') + url;
      }
      url = url.replace(/%20/g, ' ');
      props.asc_setHyperlinkUrl(url);
      display = url;
    }
    if (options.text === null) props.asc_setText(null);
    else props.asc_setText(options.text || display);
    props.asc_setTooltip(options.tooltip || '');
    api.asc_insertHyperlink(props);
    return true;
  };

  commands.cellLinkRemove = function () {
    api.asc_removeHyperlink();
    return true;
  };

  commands.cellLinkFollow = function () {
    var info = api.asc_getCellInfo();
    var link = info && info.asc_getHyperlink();
    if (!link || link.asc_getType() !== Asc.c_oAscHyperlinkType.RangeLink) return false;
    var sheet = link.asc_getSheet();
    api.asc_findCell(sheet ? api.asc_getEscapeSheetName(sheet) + '!' + link.asc_getRange() : link.asc_getLocation());
    return true;
  };

  commands.cellLinkUrlType = function (url) {
    return api.asc_getUrlType(String(url || ''));
  };

  on('asc_onHyperlinkClick', function (url) {
    emit('cell:link-click', {url: url || '', type: url ? api.asc_getUrlType(url) : AscCommon.c_oAscUrlType.Invalid, at: Date.now()});
  });

  window.addEventListener(
    'keydown',
    function (event) {
      var mod = event.ctrlKey || event.metaKey;
      var id = null;
      if (mod && event.altKey && !event.shiftKey && event.keyCode === 77) id = 'review.add-comment';
      else if (mod && !event.altKey && !event.shiftKey && event.keyCode === 75) id = 'insert.link';
      if (!id) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      emit('cell:review-shortcut', {id: id, at: Date.now()});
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
