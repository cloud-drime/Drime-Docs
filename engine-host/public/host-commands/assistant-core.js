/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: the assistant's tool
 * runner shared by the three editors.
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
  var own = Object.prototype.hasOwnProperty;
  var app = (/\/apps\/(\w+)\//.exec(location.pathname) || [])[1] || 'word';

  var LIMITS = {snapshot: 24000, pin: 12000, read: 12000, text: 20000, line: 160, depth: 8, items: 400};
  var HANDLE = /^[a-z]\d{1,6}$/;
  var PAUSE_LIMIT = 180000;

  function Failure(code, message) {
    this.code = code;
    this.message = message;
  }

  function fail(code, message) {
    throw new Failure(code, message);
  }

  function isPlain(value, depth) {
    if (value === null || typeof value === 'string' || typeof value === 'boolean') return true;
    if (typeof value === 'number') return isFinite(value);
    if (typeof value !== 'object' || depth > LIMITS.depth) return false;
    if (Array.isArray(value)) {
      return value.every(function (item) {
        return isPlain(item, depth + 1);
      });
    }
    var proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) return false;
    return Object.keys(value).every(function (key) {
      return key.indexOf('__') !== 0 && key !== 'constructor' && key !== 'prototype' && isPlain(value[key], depth + 1);
    });
  }

  function present(args, name) {
    return own.call(args, name) && args[name] !== undefined && args[name] !== null;
  }

  var read = {
    has: present,
    string: function (args, name, options) {
      options = options || {};
      if (!present(args, name)) {
        if (options.required) fail('invalid', name + ' is required');
        return options.fallback;
      }
      var value = args[name];
      if (typeof value !== 'string') fail('invalid', name + ' must be a string');
      if (options.trim !== false) value = value.replace(/^\s+|\s+$/g, '');
      if (options.required && !value && !options.empty) fail('invalid', name + ' must not be empty');
      var max = options.max || LIMITS.text;
      if (value.length > max) fail('invalid', name + ' is longer than ' + max + ' characters');
      return value;
    },
    number: function (args, name, options) {
      options = options || {};
      if (!present(args, name)) {
        if (options.required) fail('invalid', name + ' is required');
        return options.fallback;
      }
      var value = args[name];
      if (typeof value !== 'number' || !isFinite(value)) fail('invalid', name + ' must be a number');
      if (options.integer && Math.floor(value) !== value) fail('invalid', name + ' must be an integer');
      if (options.min !== undefined && value < options.min) fail('invalid', name + ' must be at least ' + options.min);
      if (options.max !== undefined && value > options.max) fail('invalid', name + ' must be at most ' + options.max);
      return value;
    },
    integer: function (args, name, options) {
      return read.number(args, name, Object.assign({integer: true}, options));
    },
    bool: function (args, name, fallback) {
      if (!present(args, name)) return fallback;
      if (typeof args[name] !== 'boolean') fail('invalid', name + ' must be true or false');
      return args[name];
    },
    choice: function (args, name, list, options) {
      options = options || {};
      if (!present(args, name)) {
        if (options.required) fail('invalid', name + ' is required: one of ' + list.join(', '));
        return options.fallback;
      }
      if (list.indexOf(args[name]) < 0) fail('invalid', name + ' must be one of ' + list.join(', '));
      return args[name];
    },
    list: function (args, name, options) {
      options = options || {};
      if (!present(args, name)) {
        if (options.required) fail('invalid', name + ' is required');
        return options.fallback;
      }
      var value = args[name];
      if (!Array.isArray(value)) fail('invalid', name + ' must be a list');
      if (options.required && !value.length) fail('invalid', name + ' must not be empty');
      if (value.length > (options.max || LIMITS.items)) fail('invalid', name + ' has more than ' + (options.max || LIMITS.items) + ' items');
      return value;
    },
    object: function (value, label) {
      if (!value || typeof value !== 'object' || Array.isArray(value)) fail('invalid', label + ' must be an object');
      return value;
    },
    colour: function (args, name) {
      if (!present(args, name)) return undefined;
      var match = typeof args[name] === 'string' && /^#?([0-9a-f]{6})$/i.exec(args[name].replace(/^\s+|\s+$/g, ''));
      if (!match) fail('invalid', name + ' must be a color like #2fbf66');
      var hex = match[1].toLowerCase();
      return {hex: hex, r: parseInt(hex.slice(0, 2), 16), g: parseInt(hex.slice(2, 4), 16), b: parseInt(hex.slice(4, 6), 16)};
    },
    handle: function (args, name, options) {
      options = options || {};
      if (!present(args, name)) {
        if (options.required) fail('invalid', name + ' is required');
        return options.fallback;
      }
      var value = args[name];
      if (typeof value !== 'string' || !(HANDLE.test(value) || value === 'sel' || (options.extra || []).indexOf(value) >= 0)) {
        fail('invalid', name + ' must be a handle from the outline' + (options.extra ? ' or one of ' + options.extra.join(', ') : ''));
      }
      return value;
    },
  };

  function hash(text) {
    var h = 5381;
    var value = String(text);
    for (var i = 0; i < value.length; i++) h = ((h << 5) + h + value.charCodeAt(i)) | 0;
    return value.length + ':' + (h >>> 0).toString(36);
  }

  function Book() {
    this.aliases = {};
    this.keys = {};
    this.next = {};
    this.prints = {};
  }

  Book.prototype.name = function (kind, key) {
    var id = kind + ':' + key;
    var alias = this.aliases[id];
    if (!alias) {
      this.next[kind] = (this.next[kind] || 0) + 1;
      alias = kind + this.next[kind];
      this.aliases[id] = alias;
      this.keys[alias] = key;
    }
    return alias;
  };

  Book.prototype.key = function (handle) {
    return own.call(this.keys, handle) ? this.keys[handle] : null;
  };

  Book.prototype.print = function (handle, content) {
    this.prints[handle] = hash(content);
  };

  Book.prototype.check = function (handle, content) {
    if (own.call(this.prints, handle) && this.prints[handle] !== hash(content)) {
      fail('stale', handle + ' changed since it was read: read it again before changing it');
    }
  };

  var book = new Book();

  function clip(text, max) {
    var value = String(text == null ? '' : text);
    return value.length > max ? value.slice(0, Math.max(0, max - 1)) + '…' : value;
  }

  function oneLine(text, max) {
    return clip(String(text == null ? '' : text).replace(/[\r\n\t\u000b ]+/g, ' ').replace(/\s{2,}/g, ' ').replace(/^\s+|\s+$/g, ''), max || LIMITS.line);
  }

  var session = {opened: false, disconnected: false, restriction: 0, paused: false, pauseTimer: 0};

  api.asc_registerCallback('asc_onDocumentContentReady', function () {
    session.opened = true;
  });
  api.asc_registerCallback('asc_onCoAuthoringDisconnect', function () {
    session.disconnected = true;
  });
  api.asc_registerCallback('asc_onChangeRestrictions', function (value) {
    if (typeof value === 'number') session.restriction = value;
  });
  var setRestriction = api.asc_setRestriction;
  if (typeof setRestriction === 'function') {
    api.asc_setRestriction = function (value) {
      if (typeof value === 'number') session.restriction = value;
      return setRestriction.apply(this, arguments);
    };
  }

  function access() {
    var docs = window.DocsSession || {};
    var R = Asc.c_oAscRestrictionType || {};
    if (session.disconnected) return 'view';
    if (docs.canEdit === false && !docs.commentOnly) return 'view';
    if (session.restriction & (R.View || 128)) return 'view';
    if (docs.commentOnly || session.restriction & (R.OnlyComments || 2)) return 'comment';
    if (session.restriction & (R.OnlyForms || 1)) return 'view';
    if (core.extraAccess) return core.extraAccess();
    return docs.canEdit ? 'edit' : 'view';
  }

  function gate(kind) {
    if (kind === 'read' || kind === 'plan') return;
    if (session.disconnected) fail('readonly', 'The editor lost its connection: nothing can be changed until it reconnects');
    var level = access();
    if (kind === 'comment' && (level === 'edit' || level === 'comment')) return;
    if (level !== 'edit') {
      fail('readonly', level === 'comment' ? 'This document is open for comments only: the assistant can only add comments' : 'This document is open read-only: the assistant cannot change it');
    }
  }

  function scriptFailure(error) {
    if (error instanceof Failure) return error;
    var code = error && error.code;
    if (code === 'rollback') return new Failure('locked', 'The editor rolled the change back: that part is being edited by another person or is protected. Nothing was written.');
    if (code === 'skipped') return new Failure('locked', 'The editor was busy and did not run the change. Nothing was written: try again.');
    if (code === 'timeout') return new Failure('failed', 'The editor did not answer in time.');
    return new Failure('failed', clip(String((error && error.message) || error), 300));
  }

  var BUSY_WAIT = 250;
  var BUSY_LIMIT = 10000;
  // In fast co-editing, a write sent before the previous write's lock is granted is rolled back.
  var ROLLBACK_WAIT = 150;
  var ROLLBACK_LIMIT = 2000;

  var quiet = {depth: 0, editing: false};

  function quietly(work) {
    var places = host.places;
    if (!places) return work();
    if (quiet.depth++ === 0) {
      quiet.editing = places.editing;
      places.editing = false;
    }
    function release() {
      if (--quiet.depth > 0) return;
      if (quiet.editing && commands.placesMode) commands.placesMode(true);
      else places.editing = quiet.editing;
    }
    return work().then(
      function (value) {
        release();
        return value;
      },
      function (error) {
        release();
        throw error;
      },
    );
  }

  // A command sent while the document opens never returns and blocks the editor's queue.
  function script(body, write) {
    if (!session.opened) return Promise.reject(new Failure('locked', 'The document is still opening: nothing was run. Try again in a moment.'));
    if (!write) {
      return quietly(function () {
        return attemptScript(body, false);
      });
    }
    return attemptScript(body, true);
  }

  function attemptScript(body, write) {
    var started = Date.now();
    function attempt() {
      // A write that is rolled back or undone must not leave prints of text that is gone.
      var prints = write ? Object.assign({}, book.prints) : null;
      var pin = core.pin;
      return host.inAction(function () {
        return body(api.getJsApi());
      }, !!write).catch(function (error) {
        if (prints) {
          book.prints = prints;
          core.pin = pin;
        }
        var code = error && error.code;
        if (code === 'skipped' && Date.now() - started < BUSY_LIMIT) return later(BUSY_WAIT);
        if (code === 'rollback' && write && Date.now() - started < ROLLBACK_LIMIT) return later(ROLLBACK_WAIT);
        throw scriptFailure(error);
      });
    }
    function later(wait) {
      return new Promise(function (resolve) {
        setTimeout(resolve, wait);
      }).then(attempt);
    }
    return attempt();
  }

  function partial(error) {
    var known = scriptFailure(error);
    known.partial = true;
    return known;
  }

  function transaction(run) {
    var done = host.historyGroup ? host.historyGroup() : null;
    return run().catch(function (error) {
      if (error && error.partial) {
        var group = done ? done() : null;
        var undone = !group || group.to <= group.from || (host.historyUndo && host.historyUndo(group));
        error.message += undone ? ' Nothing was kept.' : ' Part of the change may remain: check the document.';
      }
      throw error;
    });
  }

  var BATCH = 50;

  function batchItems(args, build, unique) {
    var list = read.list(args, 'items', {required: true, max: BATCH});
    var seen = {};
    return list.map(function (entry, index) {
      var name = 'items[' + index + ']';
      read.object(entry, name);
      var item = build(entry, function (key, reader, options) {
        var holder = {};
        holder[name + '.' + key] = entry[key];
        return reader(holder, name + '.' + key, options);
      });
      if (unique) {
        if (own.call(seen, item[unique])) fail('invalid', name + ' repeats ' + item[unique]);
        seen[item[unique]] = true;
      }
      return item;
    });
  }

  function prepareAll(items, tool, prepare) {
    var faults = [];
    var steps = [];
    items.forEach(function (item) {
      try {
        var step = prepare(item);
        step.item = item;
        steps.push(step);
      } catch (error) {
        if (!(error instanceof Failure)) throw error;
        faults.push(error);
      }
    });
    if (faults.length) {
      var reasons = faults.map(function (fault) {
        return fault.message.replace(/\.?$/, '.');
      });
      fail(faults[0].code, 'Nothing was written. ' + reasons.join(' ') + ' Then call ' + tool + ' again with all the items.');
    }
    return steps;
  }

  var tools = {};

  var core = {
    LIMITS: LIMITS,
    Failure: Failure,
    fail: fail,
    read: read,
    book: book,
    hash: hash,
    clip: clip,
    oneLine: oneLine,
    access: access,
    script: script,
    scriptFailure: scriptFailure,
    partial: partial,
    transaction: transaction,
    batch: {items: batchItems, prepare: prepareAll},
    pin: null,
    extraAccess: null,
    tools: function (table) {
      Object.keys(table).forEach(function (name) {
        tools[name] = table[name];
      });
    },
    snapshot: null,
    readPin: null,
    rects: null,
    review: null,
    reveal: null,
  };

  host.assistant = core;

  tools.propose_plan = {
    kind: 'plan',
    run: function (args) {
      read.string(args, 'title', {required: true, max: 200});
      var steps = read.list(args, 'steps', {required: true, max: 12});
      steps.forEach(function (step, index) {
        var item = read.object(step, 'steps[' + index + ']');
        read.string(item, 'text', {required: true, max: 500});
        read.string(item, 'why', {max: 500});
      });
      return {text: 'Plan shown to the user.', count: steps.length};
    },
  };

  tools.ask_user = {
    kind: 'plan',
    run: function (args) {
      read.string(args, 'question', {required: true, max: 500});
      var options = read.list(args, 'options', {max: 6, fallback: []});
      options.forEach(function (option, index) {
        if (typeof option !== 'string' || !option.replace(/^\s+|\s+$/g, '') || option.length > 200) fail('invalid', 'options[' + index + '] must be a short text');
      });
      return {text: 'Question shown to the user.', count: options.length};
    },
  };

  function author(options) {
    var given = options && options.author;
    var name = given && typeof given.name === 'string' && given.name.replace(/^\s+|\s+$/g, '') ? given.name.replace(/^\s+|\s+$/g, '').slice(0, 80) : 'Assistant';
    var id = given && typeof given.id === 'string' && given.id ? given.id.slice(0, 120) : 'uid-' + name;
    return {id: id, name: name};
  }

  function normalizeOptions(options) {
    if (options !== undefined && options !== null && !isPlain(options, 0)) fail('invalid', 'options must be plain data');
    options = options || {};
    var review = options.review === undefined ? 'apply' : options.review;
    if (review !== 'apply' && review !== 'suggest') fail('invalid', 'review must be suggest or apply');
    if (options.pin !== undefined && options.pin !== null && options.pin !== 'sel') fail('invalid', 'pin must be sel');
    return {review: app === 'word' ? review : 'apply', author: author(options), pin: options.pin === 'sel' ? 'sel' : null};
  }

  function success(result) {
    var out = {ok: true, text: String((result && result.text) || '')};
    if (result && typeof result.count === 'number') out.count = result.count;
    if (result && result.changed && result.changed.length) out.changed = result.changed.slice(0, 400);
    if (result && result.rects && result.rects.length) out.rects = result.rects;
    return out;
  }

  function failure(error) {
    var known = error instanceof Failure ? error : scriptFailure(error);
    var out = {ok: false, error: known.code, message: known.message};
    if (typeof known.index === 'number') out.index = known.index;
    return out;
  }

  commands.assistantRun = function (tool, args, options) {
    return Promise.resolve()
      .then(function () {
        if (typeof tool !== 'string' || !own.call(tools, tool)) fail('unknown', 'Unknown tool ' + clip(String(tool), 60));
        if (args === undefined || args === null) args = {};
        if (typeof args !== 'object' || Array.isArray(args) || !isPlain(args, 0)) fail('invalid', 'Arguments must be a plain JSON object');
        var spec = tools[tool];
        var context = normalizeOptions(options);
        gate(spec.kind);
        if (context.pin && !core.pin) fail('scope', 'There is no pinned selection any more: ask the user to select the text again');
        return spec.run(args, context);
      })
      .then(success, failure);
  };

  commands.assistantPin = function () {
    if (!core.readPin) return {pin: '', text: '', kind: 'none', label: ''};
    return Promise.resolve(core.readPin()).then(function (pin) {
      core.pin = pin && pin.kind !== 'none' ? pin : null;
      if (!core.pin) return {pin: '', text: '', kind: 'none', label: ''};
      var out = {pin: 'sel', text: clip(pin.text, LIMITS.pin), kind: pin.kind, label: pin.label};
      ['paragraphs', 'paragraph', 'chars', 'range', 'sheet', 'slide', 'object'].forEach(function (key) {
        if (pin[key] !== undefined) out[key] = pin[key];
      });
      return out;
    });
  };

  commands.assistantSnapshot = function (options) {
    if (!core.snapshot) return {text: '', chars: 0};
    var withPin = !!(options && options.pin === true && core.pin);
    var pinText = withPin ? '\n\n## Selection (sel)\n' + (core.pin.label ? core.pin.label + '\n' : '') + clip(core.pin.text, LIMITS.pin) : '';
    return Promise.resolve(core.snapshot(LIMITS.snapshot - pinText.length)).then(function (text) {
      var value = clip(clip(text, LIMITS.snapshot - pinText.length) + pinText, LIMITS.snapshot);
      return {text: value, chars: value.length};
    });
  };

  commands.assistantReveal = function (handle) {
    return Promise.resolve()
      .then(function () {
        var value = read.string({handle: handle}, 'handle', {required: true, max: 200});
        if (!core.reveal) fail('unknown', 'Nothing to reveal in this editor');
        if (value === 'sel' && !core.pin) fail('scope', 'There is no pinned selection');
        return core.reveal(value);
      })
      .then(function (result) {
        return Object.assign({ok: true}, result || {});
      }, failure);
  };

  commands.assistantReview = function (action, who) {
    if (['count', 'accept', 'reject'].indexOf(action) < 0) throw new Error('Unknown review action ' + action);
    if (action !== 'count') gate('write');
    return core.review ? core.review(action, author({author: who})) : {ok: true, count: 0};
  };

  commands.assistantRects = function (handles) {
    if (!Array.isArray(handles) || handles.length > LIMITS.items || !handles.every(function (handle) {
      return typeof handle === 'string' && (HANDLE.test(handle) || handle === 'sel');
    })) {
      throw new Error('handles must be a list of handles');
    }
    return core.rects ? core.rects(handles) : [];
  };

  var turns = {};
  var turnSerial = 0;
  core.turnEnding = [];

  commands.assistantTurn = function (action, token) {
    // begin stays synchronous: the caller sends the turn's first write right behind it.
    if (action === 'begin') {
      var id = 't' + Date.now().toString(36) + (++turnSerial).toString(36);
      turns[id] = {done: host.historyGroup ? host.historyGroup() : null, group: null, ended: false};
      var names = Object.keys(turns);
      if (names.length > 20) delete turns[names[0]];
      return {token: id};
    }
    var turn = typeof token === 'string' && own.call(turns, token) ? turns[token] : null;
    if (action === 'end') {
      if (!turn) return {ok: false, reason: 'unknown'};
      if (!turn.ended) {
        core.turnEnding.forEach(function (step) {
          try {
            step();
          } catch (error) {
          }
        });
        turn.ended = true;
        turn.group = turn.done ? turn.done() : null;
      }
      return {ok: true, points: turn.group ? turn.group.to - turn.group.from : 0};
    }
    if (action === 'undo' || action === 'check') {
      if (!turn) return {ok: false, reason: 'unknown'};
      if (!turn.ended) {
        turn.ended = true;
        turn.group = turn.done ? turn.done() : null;
      }
      if (!turn.group) return {ok: false, reason: 'empty'};
      if (action === 'check') return {ok: true, top: !!(host.historyTop && host.historyTop(turn.group))};
      if (!host.historyUndo || !host.historyUndo(turn.group)) return {ok: false, reason: 'moved'};
      delete turns[token];
      return {ok: true};
    }
    throw new Error('Unknown turn action ' + action);
  };

  var BLOCKED = ['keydown', 'keypress', 'beforeinput', 'input', 'paste', 'cut', 'drop', 'dragstart', 'mousedown', 'pointerdown', 'dblclick', 'contextmenu', 'touchstart'];

  function block(event) {
    if (!session.paused) return;
    if (event.type === 'keydown' && event.key === 'Escape') return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }

  BLOCKED.forEach(function (type) {
    window.addEventListener(type, block, {capture: true, passive: false});
  });

  commands.assistantPause = function (on) {
    session.paused = !!on;
    clearTimeout(session.pauseTimer);
    if (session.paused) {
      session.pauseTimer = setTimeout(function () {
        session.paused = false;
      }, PAUSE_LIMIT);
    }
    document.documentElement.toggleAttribute('data-assistant-paused', session.paused);
    return {paused: session.paused};
  };

  function editingCell() {
    return app === 'cell' && typeof api.asc_getCellEditMode === 'function' && !!api.asc_getCellEditMode();
  }

  window.addEventListener(
    'keydown',
    function (event) {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey || event.isComposing) return;
      if (event.code !== 'KeyJ' && String(event.key).toLowerCase() !== 'j') return;
      if (editingCell() || session.paused) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      host.post({type: 'shortcut', id: 'assistant.prompt'});
    },
    true,
  );
})();
