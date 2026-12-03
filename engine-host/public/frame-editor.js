/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: the embedded
 * spreadsheet that edits the data of a chart or of a spreadsheet table in a
 * presentation.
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
  var state = null;
  var labels = {chart: 'Chart data', ole: 'Spreadsheet', close: 'Close'};

  var CSS =
    '#docs-sheet-frame{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);width:min(760px,calc(100vw - 32px));height:352px;' +
    'display:flex;flex-direction:column;background:#fff;border-radius:16px;box-shadow:0 12px 40px -12px rgba(0,0,0,.35);z-index:1000;overflow:hidden;font:13px system-ui,sans-serif;color:#1a1a1a}' +
    '#docs-sheet-frame header{flex:none;height:44px;display:flex;align-items:center;justify-content:space-between;padding:0 8px 0 16px;font-weight:600}' +
    '#docs-sheet-frame button{all:unset;width:30px;height:30px;display:flex;align-items:center;justify-content:center;border-radius:8px;cursor:pointer}' +
    '#docs-sheet-frame button:hover{background:rgba(0,0,0,.06)}' +
    '#docs-sheet-frame iframe{flex:auto;border:0;width:100%}';

  function emit(kind) {
    host.post({type: 'events', events: [{name: 'docs:frame-editor', args: [kind]}]});
  }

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
    return state && state.iframe.contentWindow && state.iframe.contentWindow.__frameApi;
  }

  window.__docsFrameMessage = function (data) {
    api.asc_getInformationBetweenFrameAndGeneralEditor(data);
  };

  function close() {
    if (!state) return;
    state.root.remove();
    state = null;
    api.asc_onCloseFrameEditor();
    api.asc_enableKeyEvents(true);
    emit(null);
  }

  function save() {
    var current = state;
    var frame = frameApi();
    if (!current || !frame) return close();
    try {
      frame.asc_closeCellEditor();
    } catch (e) {
    }
    var finish = function (data) {
      if (data && typeof data === 'object') {
        var plain = JSON.parse(JSON.stringify(data));
        if (current.kind === 'chart') api.asc_editChartDrawingObject(plain);
        else if (current.isEdit) api.asc_editTableOleObject(plain);
        else api.asc_addTableOleObject(plain);
      }
      close();
    };
    (current.kind === 'chart' ? frame.asc_getBinaryFromDiagramFrame() : frame.asc_getBinaryInfoOleObject()).then(finish, close);
  }

  function open(kind, payload, isEdit) {
    if (state) close();
    if (!document.getElementById('docs-sheet-css')) {
      var style = document.createElement('style');
      style.id = 'docs-sheet-css';
      style.textContent = CSS;
      document.head.appendChild(style);
    }
    var root = document.createElement('div');
    root.id = 'docs-sheet-frame';
    var header = document.createElement('header');
    var title = document.createElement('span');
    title.textContent = kind === 'chart' ? labels.chart : labels.ole;
    var button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', labels.close);
    var cross = window.DocsGlyphs && window.DocsGlyphs.element('close', 20);
    if (cross) button.appendChild(cross);
    else button.textContent = '×';
    button.addEventListener('click', save);
    header.appendChild(title);
    header.appendChild(button);
    var iframe = document.createElement('iframe');
    iframe.setAttribute('aria-label', labels.ole);
    root.appendChild(header);
    root.appendChild(iframe);
    document.body.appendChild(root);
    state = {kind: kind, isEdit: !!isEdit, iframe: iframe, root: root, payload: payload, ready: false};
    iframe.srcdoc = frameDocument(kind);
    api.asc_enableKeyEvents(false);
    emit(kind);
  }

  window.addEventListener('message', function (event) {
    if (!state || event.source !== state.iframe.contentWindow || !event.data || event.data.frameEditor !== 'ready') return;
    var frame = frameApi();
    if (!frame || state.ready) return;
    state.ready = true;
    frame.asc_enableKeyEvents(true);
    if (state.kind === 'chart') frame.asc_addChartDrawingObject(JSON.parse(JSON.stringify(state.payload)));
    else frame.asc_addTableOleObjectInOleEditor(state.payload ? JSON.parse(JSON.stringify(state.payload)) : undefined);
  });

  api.asc_registerCallback('asc_doubleClickOnChart', function (chart) {
    open('chart', chart, true);
  });

  api.asc_registerCallback('asc_doubleClickOnTableOleObject', function (binary) {
    open('ole', binary, true);
  });

  ['asc_sendFromGeneralToChartEditor', 'asc_sendFromGeneralToOleEditor'].forEach(function (name) {
    api.asc_registerCallback(name, function (data) {
      var frame = frameApi();
      if (frame) frame.asc_getInformationBetweenFrameAndGeneralEditor(data);
    });
  });

  commands.frameEditorLabels = function (next) {
    Object.keys(labels).forEach(function (key) {
      if (next && typeof next[key] === 'string' && next[key]) labels[key] = next[key];
    });
  };

  commands.frameEditorState = function () {
    return state ? {kind: state.kind, ready: !!frameApi() && !!state.iframe.contentWindow.__frameReady} : null;
  };

  commands.frameEditorClose = function (keep) {
    if (keep) save();
    else close();
  };
})();
