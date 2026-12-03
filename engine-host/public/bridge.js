/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: bridge between the
 * editor and the unmodified sdkjs engine.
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

  var PROTOCOL = 'drime-docs/1';
  var query = new URLSearchParams(location.search);
  var parentOrigin = query.get('parentOrigin') || '';
  var own = Object.prototype.hasOwnProperty;

  function embedderAllowed(origin) {
    var ancestors = location.ancestorOrigins;
    if (ancestors && ancestors.length && ancestors[0] !== origin) return false;
    return (window.DocsEngineEmbedders || []).some(function (allowed) {
      if (allowed === origin) return true;
      var anyPort = /^(https?:\/\/[^/:]+):\*$/.exec(allowed);
      return !!anyPort && (origin === anyPort[1] || (origin.indexOf(anyPort[1] + ':') === 0 && /^\d+$/.test(origin.slice(anyPort[1].length + 1))));
    });
  }

  if (window.parent === window || !parentOrigin || !embedderAllowed(parentOrigin)) {
    if (parentOrigin && window.parent !== window) console.error('Refused embedder ' + parentOrigin);
    document.body.textContent = 'This page only runs inside the document editor.';
    return;
  }

  function post(message) {
    message.protocol = PROTOCOL;
    window.parent.postMessage(message, parentOrigin);
  }

  var app = (/\/apps\/(\w+)\//.exec(location.pathname) || [])[1];
  var DEFAULT_FONTS = app === 'cell' ? ['Carlito', 'Liberation Sans'] : ['Liberation Sans', 'Carlito', 'Liberation Serif', 'OpenSymbol'];

  function defaultFontUrls() {
    var infos = window.__fonts_infos;
    var files = window.__fonts_files;
    if (!Array.isArray(infos) || !Array.isArray(files)) return [];
    var urls = new Set();
    infos.forEach(function (info) {
      if (DEFAULT_FONTS.indexOf(info[0]) < 0) return;
      [1, 3, 5, 7].forEach(function (slot) {
        if (info[slot] >= 0 && files[info[slot]]) urls.add(new URL('../../../../fonts/' + files[info[slot]], location.href).href);
      });
    });
    return Array.from(urls);
  }

  var defaultFonts = defaultFontUrls();
  var fontTable = {infos: window.__fonts_infos || [], files: window.__fonts_files || []};
  var fontPrefetchWaits = 2;

  function prefetchDefaultFonts() {
    if (--fontPrefetchWaits !== 0) return;
    defaultFonts.forEach(function (url) {
      var link = document.createElement('link');
      link.rel = 'prefetch';
      link.href = url;
      document.head.appendChild(link);
    });
  }

  var openRequest = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (method, url) {
    if (/\/Editor\.bin(?:[/?]|$)/.test(String(url))) {
      XMLHttpRequest.prototype.open = openRequest;
      var handler = this.onreadystatechange;
      if (typeof handler === 'function') {
        this.onreadystatechange = function () {
          if (this.readyState === 4) {
            this.onreadystatechange = handler;
            prefetchDefaultFonts();
          }
          return handler.apply(this, arguments);
        };
      } else {
        this.addEventListener('loadend', prefetchDefaultFonts, {once: true});
      }
    }
    return openRequest.apply(this, arguments);
  };

  var appendToHead = document.head.appendChild;
  document.head.appendChild = function (node) {
    if (node && node.tagName === 'SCRIPT' && /\/sdk-all\.js(\?|$)/.test(node.src || '') && typeof node.onload === 'function') {
      document.head.appendChild = appendToHead;
      var start = node.onload;
      node.onload = function () {
        prefetchDefaultFonts();
        return start.apply(this, arguments);
      };
    }
    return appendToHead.apply(this, arguments);
  };

  var LCIDS = {
    en: 0x0409, fr: 0x040c, de: 0x0407, es: 0x0c0a, it: 0x0410, nl: 0x0413, pl: 0x0415, pt: 0x0816, 'pt-br': 0x0416,
    ja: 0x0411, ko: 0x0412, zh: 0x0804, 'zh-cn': 0x0804, 'zh-tw': 0x0404, ru: 0x0419, uk: 0x0422, tr: 0x041f,
    sv: 0x041d, da: 0x0406, nb: 0x0414, fi: 0x040b, cs: 0x0405,
  };

  function lcidOf(lang) {
    var value = String(lang || '').replace('_', '-').toLowerCase();
    return LCIDS[value] || LCIDS[value.split('-')[0]] || 0x0409;
  }

  var listenerFailures = [];

  function guardListeners(api, keepSlot) {
    var register = api.asc_registerCallback;
    var unregister = api.asc_unregisterCallback;
    var listed = {};
    var guarded = new WeakMap();
    function guard(name, callback) {
      if (typeof callback !== 'function') return callback;
      var safe = guarded.get(callback);
      if (!safe) {
        safe = function () {
          try {
            return callback.apply(this, arguments);
          } catch (error) {
            console.error('Engine listener ' + name + ' failed', error);
            listenerFailures.push({name: name, error: String((error && error.stack) || error).slice(0, 600)});
            if (listenerFailures.length > 20) listenerFailures.shift();
          }
        };
        guarded.set(callback, safe);
      }
      return safe;
    }
    api.asc_registerCallback = function (name, callback, replace) {
      if (keepSlot && !replace && !listed[name]) {
        listed[name] = true;
        register.call(this, name, function () {});
      }
      return register.call(this, name, guard(name, callback), replace);
    };
    api.asc_unregisterCallback = function (name, callback) {
      return unregister.call(this, name, guarded.get(callback) || callback);
    };
  }

  var TEXT = {};
  var TOUCH = query.get('mobile') === '1';

  function settings(base) {
    if (TOUCH) base.mobile = true;
    return base;
  }

  var ENGINES = {
    word: {
      namespaces: ['Asc', 'AscCommon', 'AscCommonWord', 'AscFormat', 'AscWord'],
      create: function () {
        return new Asc.asc_docs_api(settings({'id-view': 'editor_sdk', translate: TEXT, isRtlInterface: false}));
      },
      prepare: function (api) {
        api.SetDrawingFreeze(true);
        api.asc_setDefaultBlitMode(true);
        api.SetFontRenderingMode(3);
        api.setSpeechEnabled(false);
      },
      locale: function (api, lang) {
        api.asc_setLocale(lang);
      },
      resize: function (api) {
        api.Resize && api.Resize();
      },
      ready: function (api) {
        api.SetDrawingFreeze(false);
        api.zoom(100);
        api.asc_SetFastCollaborative(true);
        api.SetCollaborativeMarksShowType(Asc.c_oAscCollaborativeMarksShowType.None);
        api.asc_setAutoSaveGap(1);
      },
    },
    cell: {
      namespaces: ['Asc', 'AscCommon', 'AscCommonExcel', 'AscFormat'],
      create: function () {
        return new Asc.spreadsheet_api(settings({'id-view': 'editor_sdk', 'id-input': 'ce-scroll-content', translate: TEXT, isRtlInterface: false}));
      },
      prepare: function (api) {
        guardListeners(api, true);
        api.asc_setDefaultBlitMode(true);
        api.asc_setFontRenderingMode(3);
        api.setSpeechEnabled(false);
      },
      locale: function (api, lang) {
        api.asc_setLocale(lcidOf(lang));
      },
      resize: function (api) {
        api.asc_Resize && api.asc_Resize();
      },
      ready: function (api) {
        api.asc_setZoom(1);
        api.asc_showComments(false);
        api.asc_SetFastCollaborative(true);
        api.asc_setAutoSaveGap(1);
        api.asc_SetSmoothScrolling && api.asc_SetSmoothScrolling(true);
        api.asc_setFrozenPaneBorderType && api.asc_setFrozenPaneBorderType(Asc.c_oAscFrozenPaneBorderType.line);
      },
    },
    slide: {
      namespaces: ['Asc', 'AscCommon', 'AscCommonSlide', 'AscFormat', 'AscWord', 'AscCommonWord'],
      create: function () {
        return new Asc.asc_docs_api(settings({'id-view': 'editor_sdk', translate: TEXT, isRtlInterface: false, 'thumbnails-position': 'left'}));
      },
      prepare: function (api) {
        guardListeners(api, false);
        api.SetDrawingFreeze(true);
        api.asc_setDefaultBlitMode(true);
        api.SetFontRenderingMode(3);
        api.setSpeechEnabled(false);
      },
      locale: function (api, lang) {
        api.asc_setLocale(lang);
      },
      resize: function (api) {
        api.Resize && api.Resize();
      },
      ready: function (api) {
        api.SetDrawingFreeze(false);
        api.zoomFitToPage();
        api.asc_SetFastCollaborative(true);
        api.asc_setAutoSaveGap(1);
        api.asc_setShowSmartGuides(true);
      },
    },
  };
  var engine = ENGINES[app] || ENGINES.word;

  var classNames = new Map();
  var lastClassScan = 0;

  function scanClasses() {
    lastClassScan = Date.now();
    engine.namespaces.forEach(function (ns) {
      var space = window[ns];
      if (!space) return;
      Object.keys(space).forEach(function (key) {
        var value;
        try {
          value = space[key];
        } catch (e) {
          return;
        }
        if (typeof value === 'function' && value.prototype && !classNames.has(value.prototype)) {
          classNames.set(value.prototype, ns + '.' + key);
        }
      });
    });
  }
  scanClasses();

  function classNameOf(proto) {
    var name = classNames.get(proto);
    if (!name && Date.now() - lastClassScan > 500) {
      scanClasses();
      name = classNames.get(proto);
    }
    return name;
  }

  function classByName(name) {
    var parts = String(name).split('.');
    if (parts.length !== 2 || engine.namespaces.indexOf(parts[0]) < 0) return undefined;
    var space = window[parts[0]];
    var Class = space && own.call(space, parts[1]) ? space[parts[1]] : undefined;
    return typeof Class === 'function' && Class.prototype ? Class : undefined;
  }

  var GETTER = /^(?:asc_get|get_|asc_Get|Get)([A-Z0-9_].*)$/;
  var ACCESSORS = new Map();

  function accessorsOf(proto) {
    var known = ACCESSORS.get(proto);
    if (known) return known;
    var getters = {};
    var setters = {};
    for (var p = proto; p && p !== Object.prototype; p = Object.getPrototypeOf(p)) {
      Object.getOwnPropertyNames(p).forEach(function (key) {
        var match = GETTER.exec(key);
        if (!match || getters[match[1]]) return;
        var fn;
        try {
          fn = p[key];
        } catch (e) {
          return;
        }
        if (typeof fn === 'function' && fn.length === 0) getters[match[1]] = key;
      });
      Object.getOwnPropertyNames(p).forEach(function (key) {
        var match = /^(?:asc_put|put_|asc_set|set_|asc_Put|Put|asc_Set|Set)([A-Z0-9_].*)$/.exec(key);
        if (match && !setters[match[1]]) setters[match[1]] = key;
      });
    }
    known = {getters: getters, setters: setters};
    ACCESSORS.set(proto, known);
    return known;
  }

  var handles = new Map();
  var handleIds = new WeakMap();
  var nextHandle = 1;
  var HANDLE_LIMIT = 4000;

  function handleFor(object) {
    var id = handleIds.get(object);
    if (!id) {
      id = nextHandle++;
      handleIds.set(object, id);
    }
    handles.set(id, object);
    if (handles.size > HANDLE_LIMIT) {
      handles.delete(handles.keys().next().value);
    }
    return id;
  }

  var MAX_DEPTH = 8;
  var MAX_NODES = 200000;
  var nodes = 0;

  function toWire(value, depth, seen) {
    depth = depth || 0;
    if (depth === 0) nodes = 0;
    if (value === null || value === undefined) return value;
    if (++nodes > MAX_NODES) return null;
    var type = typeof value;
    if (type === 'number' || type === 'string' || type === 'boolean') return value;
    if (type === 'function' || type === 'symbol' || type === 'bigint') return undefined;
    if (depth > MAX_DEPTH) return null;
    seen = seen || new Set();
    if (seen.has(value)) return null;
    if (value instanceof HTMLElement) return undefined;
    seen.add(value);
    var out;
    if (Array.isArray(value)) {
      out = value.map(function (item) {
        return toWire(item, depth + 1, seen);
      });
    } else {
      var proto = Object.getPrototypeOf(value);
      var name = proto && proto !== Object.prototype ? classNameOf(proto) : undefined;
      if (name) {
        var getters = accessorsOf(proto).getters;
        out = {__c: name, __h: handleFor(value)};
        Object.keys(getters).forEach(function (field) {
          try {
            var result = toWire(value[getters[field]](), depth + 1, seen);
            if (result !== undefined) out[field] = result;
          } catch (e) {
          }
        });
      } else if (proto === Object.prototype || proto === null) {
        out = {};
        Object.keys(value).forEach(function (key) {
          var result = toWire(value[key], depth + 1, seen);
          if (result !== undefined) out[key] = result;
        });
      } else {
        out = {__h: handleFor(value)};
      }
    }
    seen.delete(value);
    return out;
  }

  var WIRE_DEPTH = 32;
  var UNSAFE_KEYS = ['__proto__', 'constructor', 'prototype'];

  function fromWire(value, depth) {
    depth = depth || 0;
    if (value === null || typeof value !== 'object') return value;
    if (depth > WIRE_DEPTH) throw new Error('Argument nested too deeply');
    var inner = function (item) {
      return fromWire(item, depth + 1);
    };
    if (Array.isArray(value)) return value.map(inner);
    if (value.__h !== undefined && !Number.isSafeInteger(value.__h)) throw new Error('Malformed handle');
    if (value.__h && !value.__c && Object.keys(value).length === 1) {
      return handles.get(value.__h);
    }
    if (value.__c) {
      var Class = classByName(value.__c);
      if (!Class) throw new Error('Unknown engine class ' + value.__c);
      var instance = value.__new || !value.__h ? new Class() : handles.get(value.__h) || new Class();
      var setters = accessorsOf(Object.getPrototypeOf(instance)).setters;
      Object.keys(value).forEach(function (field) {
        if (field.indexOf('__') === 0) return;
        if (own.call(setters, field)) instance[setters[field]](inner(value[field]));
      });
      return instance;
    }
    var out = {};
    Object.keys(value).forEach(function (key) {
      if (UNSAFE_KEYS.indexOf(key) < 0) out[key] = inner(value[key]);
    });
    return out;
  }

  var pending = new Map();
  var flushing = false;

  function flush() {
    flushing = false;
    var batch = [];
    pending.forEach(function (args, name) {
      batch.push({name: name, args: args.map(function (a) { return toWire(a); })});
    });
    pending.clear();
    if (batch.length) post({type: 'events', events: batch});
  }

  function queueState(name, args) {
    pending.set(name, args);
    if (!flushing) {
      flushing = true;
      requestAnimationFrame(flush);
    }
  }

  function subscribe(name, coalesce) {
    api.asc_registerCallback(name, function () {
      var args = Array.prototype.slice.call(arguments);
      if (coalesce) {
        queueState(name, args);
      } else {
        flush();
        post({type: 'events', events: [{name: name, args: args.map(function (a) { return toWire(a); })}]});
      }
    });
  }

  window['flat_desine'] = true;

  var api = engine.create();
  window.__docsEngine = api;
  if (window.DocsLook) window.DocsLook.attach(api);

  engine.prepare(api);

  var commands = {
    boot: boot,
    resize: function () {
      engine.resize(api);
    },
    focus: function (mode) {
      if (mode === 'held' && !document.hasFocus()) return false;
      window.focus();
      api.asc_enableKeyEvents(true);
      return true;
    },
    look: function (tokens) {
      return window.DocsLook ? window.DocsLook.apply(tokens) : null;
    },
    viewer: function () {
      if (document.getElementById('docs-viewer-look')) return true;
      var style = document.createElement('style');
      style.id = 'docs-viewer-look';
      style.textContent = '#id_target_cursor{display:none!important}';
      document.head.appendChild(style);
      if (app === 'slide') return true;
      var pending = 0;
      var frame = 0;
      window.addEventListener(
        'wheel',
        function (event) {
          if (!event.ctrlKey) return;
          event.preventDefault();
          event.stopImmediatePropagation();
          pending += event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
          if (frame) return;
          frame = requestAnimationFrame(function () {
            frame = 0;
            var delta = pending;
            pending = 0;
            post({type: 'events', events: [{name: 'viewer:wheel', args: [delta]}]});
          });
        },
        {capture: true, passive: false},
      );
      return true;
    },
    subscribe: function (names) {
      if (!Array.isArray(names) || !names.every(function (entry) { return entry && typeof entry.name === 'string'; })) {
        throw new Error('Malformed subscription');
      }
      names.forEach(function (entry) {
        subscribe(entry.name, entry.coalesce);
      });
    },
    constant: function (path) {
      var name = /^Asc\.(c_oAsc\w+)$/.exec(String(path));
      if (!name) throw new Error('Unknown constant ' + path);
      return Asc[name[1]];
    },
    listenerFailures: function () {
      return listenerFailures.slice();
    },
  };

  var bootConfig = null;
  var builderQueue = Promise.resolve();
  var quietErrors = {};

  function builderFailure(code, message) {
    var error = new Error(message);
    error.code = code;
    return error;
  }

  function builder(fn, scope, recalculate, hooks) {
    var source = 'try { return {ran: true, value: (' + fn.toString() + ')()}; } catch (error) { return {builderError: String(error)}; }';
    function run() {
      return new Promise(function (resolve, reject) {
        var timer = setTimeout(function () {
          if (hooks) hooks.after();
          reject(builderFailure('timeout', 'Builder command timed out'));
        }, 20000);
        if (hooks) hooks.before();
        window.Asc.scope = scope || {};
        api.callCommand(new Function(source), recalculate === true, function (value) {
          clearTimeout(timer);
          if (hooks) hooks.after();
          if (value && value.builderError) reject(new Error(value.builderError));
          else if (value && value.onlyoffice_id_error_message) reject(builderFailure('rollback', String(value.onlyoffice_id_error_message)));
          else if (!value || value.ran !== true) reject(builderFailure('skipped', 'The editor was busy and did not run the command'));
          else resolve(value.value);
        });
      });
    }
    var next = builderQueue.then(run, run);
    builderQueue = next.catch(function () {});
    return next;
  }

  function inAction(change, recalculate) {
    var target = typeof api.getJsApi === 'function' ? api.getJsApi() : null;
    if (!target) return Promise.reject(new Error('No builder'));
    var outcome = {};
    return builder(
      function () {
        return Api.docsAction();
      },
      {},
      recalculate !== false,
      {
        before: function () {
          target.docsAction = function () {
            try {
              outcome.value = change();
            } catch (error) {
              outcome.error = error;
            }
            return true;
          };
        },
        after: function () {
          delete target.docsAction;
        },
      },
    ).then(function () {
      if (outcome.error) throw outcome.error;
      return outcome.value;
    });
  }

  function quiet(errorId, ms) {
    quietErrors[errorId] = Date.now() + ms;
  }

  var UNDO = app === 'cell' ? 'asc_Undo' : 'Undo';
  var REDO = app === 'cell' ? 'asc_Redo' : 'Redo';
  var engineUndo = api[UNDO];
  var engineRedo = api[REDO];
  var places = {editing: false, touched: false, tagger: null, probe: null, restoringUntil: 0, redoSteps: []};

  function flag(name) {
    return typeof api[name] === 'function' && !!api[name]();
  }

  function probe() {
    try {
      return places.probe ? places.probe() : null;
    } catch (error) {
      return null;
    }
  }

  api[UNDO] = function () {
    if (!flag('asc_getCanRedo')) places.redoSteps = [];
    if (!flag('asc_getCanUndo')) return;
    var before = probe();
    engineUndo.apply(api, arguments);
    var steps = 1;
    var after = before && flag('asc_getCanUndo') ? probe() : null;
    if (after && after.own !== before.own && after.rest === before.rest) {
      engineUndo.apply(api, arguments);
      steps = 2;
    }
    places.redoSteps.push(steps);
    places.restoringUntil = Date.now() + 600;
  };

  api[REDO] = function () {
    if (!flag('asc_getCanRedo')) {
      places.redoSteps = [];
      return;
    }
    var steps = places.redoSteps.pop() || 1;
    for (var i = 0; i < steps && flag('asc_getCanRedo'); i++) engineRedo.apply(api, arguments);
    places.restoringUntil = Date.now() + 600;
  };

  window.addEventListener(
    'keydown',
    function (event) {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.isComposing || event.defaultPrevented) return;
      var key = String(event.key).toLowerCase();
      var redo = key === 'y' || (key === 'z' && event.shiftKey);
      if (key !== 'z' && !redo) return;
      if (app === 'cell' && flag('asc_getCellEditMode')) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      api[redo ? REDO : UNDO]();
    },
    true,
  );

  function runTagger() {
    if (app === 'cell' && flag('asc_getCellEditMode')) {
      setTimeout(runTagger, 400);
      return;
    }
    if (places.tagger) Promise.resolve().then(places.tagger).catch(function () {});
  }

  function noticeChange() {
    if (places.touched || !places.editing || !flag('asc_getCanUndo')) return;
    places.touched = true;
    setTimeout(runTagger, 0);
  }

  ['asc_onCanUndo', 'asc_onCanUndoChanged', 'asc_onDocumentModifiedChanged'].forEach(function (name) {
    api.asc_registerCallback(name, noticeChange);
  });

  commands.placesMode = function (editing) {
    places.editing = !!editing;
    noticeChange();
    return places.touched;
  };

  window.DocsBridge = {
    api: api,
    commands: commands,
    builder: builder,
    inAction: inAction,
    places: places,
    quiet: quiet,
    post: post,
    emit: function (name, value) {
      post({type: 'events', events: [{name: name, args: [value]}]});
    },
    toWire: toWire,
    fromWire: fromWire,
    fontTable: fontTable,
    config: function () {
      return bootConfig;
    },
  };

  function boot(config) {
    bootConfig = config;
    var doc = config.document;
    var editor = config.editorConfig;

    Object.keys(config.translate || {}).forEach(function (key) {
      TEXT[key] = String(config.translate[key]);
    });
    if (editor.lang) engine.locale(api, editor.lang);

    var user = new Asc.asc_CUserInfo();
    user.put_Id(editor.user.id);
    user.put_FullName(editor.user.name);
    user.put_IsAnonymousUser(!!editor.user.anonymous);

    var info = new Asc.asc_CDocInfo();
    info.put_Id(doc.key);
    info.put_Url(doc.url);
    info.put_DirectUrl(doc.directUrl);
    info.put_Title(doc.title);
    info.put_Format(doc.fileType);
    info.put_VKey(doc.vkey);
    info.put_Options(doc.options || {});
    info.put_UserInfo(user);
    info.put_CallbackUrl(editor.callbackUrl);
    info.put_Token(config.token);
    info.put_Permissions(doc.permissions);
    info.put_Lang(editor.lang);
    info.put_Mode(editor.mode);
    info.asc_putIsEnabledMacroses(false);
    info.asc_putIsEnabledPlugins(false);
    info.put_CoEditingMode((editor.coEditing && editor.coEditing.mode) || 'fast');

    api.asc_registerCallback('asc_onGetEditorPermissions', onPermissions);
    api.asc_setDocInfo(info);
    api.asc_getEditorPermissions();
  }

  function onPermissions(params) {
    var permissions = bootConfig.document.permissions || {};
    var mode = bootConfig.editorConfig.mode;
    if (params.asc_getRights() !== Asc.c_oRights.Edit) {
      permissions.edit = permissions.review = false;
    }
    var licensed =
      params.asc_getLicenseType() === Asc.c_oLicenseResult.Success ||
      params.asc_getLicenseType() === Asc.c_oLicenseResult.SuccessLimit;
    var canEdit = permissions.edit !== false && mode !== 'view' && licensed;
    var commentOnly = !canEdit && permissions.comment === true && mode !== 'view' && licensed;
    window.DocsSession = {canEdit: canEdit, commentOnly: commentOnly};

    api.asc_setViewMode(!canEdit && !commentOnly);
    api.asc_setCanSendChanges(canEdit || commentOnly);

    post({
      type: 'permissions',
      license: params.asc_getLicenseType(),
      rights: params.asc_getRights(),
      buildVersion: params.asc_getBuildVersion(),
      canEdit: canEdit,
      canComment: canEdit || commentOnly,
    });
    api.asc_LoadDocument();
  }

  var PICTURES_WAIT_MS = 800;

  function slidePictures() {
    try {
      var slide = api.getJsApi().GetPresentation().GetSlideByIndex(api.getCurrentPage());
      return slide && typeof slide.GetAllImages === 'function' ? slide.GetAllImages().length : 0;
    } catch (e) {
      return 0;
    }
  }

  function whenPicturesDrawn(done) {
    var loader = window.DocsImageLoad;
    var wanted = app === 'slide' && loader && typeof loader.settled === 'function' ? Math.min(slidePictures(), loader.stats().images) : 0;
    if (!wanted || loader.settled(wanted)) return done();
    var finished = false;
    var finish = function () {
      if (finished) return;
      finished = true;
      clearTimeout(cap);
      done();
    };
    var cap = setTimeout(finish, PICTURES_WAIT_MS);
    (function check() {
      if (finished) return;
      if (!loader.settled(wanted)) return requestAnimationFrame(check);
      requestAnimationFrame(function () {
        requestAnimationFrame(finish);
      });
    })();
  }

  api.asc_registerCallback('asc_onDocumentContentReady', function () {
    if (window.DocsSession && window.DocsSession.commentOnly) api.asc_setRestriction(Asc.c_oAscRestrictionType.OnlyComments);
    engine.ready(api);
    whenPicturesDrawn(function () {
      post({type: 'ready'});
    });
  });

  api.asc_registerCallback('asc_onError', function (id, level, data) {
    if (quietErrors[id] > Date.now()) return;
    post({type: 'error', id: id, level: level, data: toWire(data)});
  });

  function requestReopen() {
    post({type: 'reopen'});
  }

  api.asc_registerCallback('asc_onRequestRefreshFile', requestReopen);
  api.asc_registerCallback('asc_onDocumentUpdateVersion', requestReopen);
  api.asc_registerCallback('asc_onExpiredToken', requestReopen);

  var engineMethods = new Set((window.DocsEngineMethods || {})[app] || []);
  var ARGUMENT_LIMIT = 32;

  function refusal(message) {
    if (typeof message.method !== 'string' || !/^[A-Za-z_$][\w$]*$/.test(message.method)) return 'malformed method';
    if (message.args !== undefined && !Array.isArray(message.args)) return 'malformed arguments for ' + message.method;
    if (message.args && message.args.length > ARGUMENT_LIMIT) return 'too many arguments for ' + message.method;
    if (message.scope === 'host') return own.call(commands, message.method) ? null : 'unknown host command ' + message.method;
    if (message.scope !== undefined && message.scope !== null) return 'unknown scope for ' + message.method;
    if (!engineMethods.has(message.method)) return 'engine method ' + message.method + ' is not allowed';
    return typeof api[message.method] === 'function' ? null : 'engine has no method ' + message.method;
  }

  window.addEventListener('message', function (event) {
    if (event.source !== window.parent || event.origin !== parentOrigin) return;
    var message = event.data;
    if (!message || typeof message !== 'object' || message.protocol !== PROTOCOL || message.type !== 'call') return;
    var id = Number.isSafeInteger(message.id) ? message.id : null;
    var refused = refusal(message);
    if (refused) {
      console.warn('Bridge refused ' + refused);
      post({type: 'refused', id: id, reason: refused});
      if (id !== null) post({type: 'result', id: id, error: 'Refused: ' + refused});
      return;
    }
    if (id === null) {
      post({type: 'refused', id: null, reason: 'call without an id: ' + message.method});
      return;
    }
    var response = {type: 'result', id: id};
    try {
      var args = (message.args || []).map(function (arg) {
        return fromWire(arg);
      });
      var value = message.scope === 'host' ? commands[message.method].apply(null, args) : api[message.method].apply(api, args);
      if (value && typeof value.then === 'function') {
        value.then(
          function (resolved) {
            response.value = toWire(resolved);
            post(response);
          },
          function (error) {
            response.error = String((error && error.stack) || error);
            post(response);
          },
        );
        return;
      }
      response.value = toWire(value);
    } catch (error) {
      response.error = String((error && error.stack) || error);
    }
    post(response);
  });

  window.addEventListener('pointerdown', function () {
    post({type: 'pointerdown'});
  }, true);

  window.addEventListener('resize', function () {
    engine.resize(api);
  });

  function announce() {
    post({type: 'loaded'});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', announce);
  else setTimeout(announce, 0);
})();
