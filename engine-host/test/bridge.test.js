/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: tests of the bridge
 * between the editor and the unmodified sdkjs engine.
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
import {readFileSync} from 'node:fs';
import {createContext, runInContext} from 'node:vm';
import {describe, expect, it} from 'vitest';

const PROTOCOL = 'drime-docs/1';
const EMBEDDER = 'http://127.0.0.1:8110';
const SCRIPTS = ['embedders.js', 'engine-methods.js', 'bridge.js'].map(name => ({
  name,
  code: readFileSync(new URL(`../public/${name}`, import.meta.url), 'utf8'),
}));

class Props {
  constructor() {
    this.values = {};
  }
  put_Bold(value) {
    this.values.bold = value;
  }
  get_Bold() {
    return this.values.bold;
  }
}

class Api {
  constructor() {
    this.calls = [];
    this.callbacks = {};
  }
  SetDrawingFreeze() {}
  asc_setDefaultBlitMode() {}
  SetFontRenderingMode() {}
  setSpeechEnabled() {}
  asc_registerCallback(name, callback) {
    this.callbacks[name] = callback;
  }
  put_TextPrBold(value) {
    this.calls.push(['put_TextPrBold', value]);
    return 'bold';
  }
  asc_Save() {
    this.calls.push(['asc_Save']);
  }
  ImgApply(props) {
    this.calls.push(['ImgApply', props]);
    return props;
  }
}

function loadBridge({parentOrigin = EMBEDDER, ancestorOrigins = [parentOrigin], embedded = true} = {}) {
  const posts = [];
  const listeners = {};
  const parent = {postMessage: (message, targetOrigin) => posts.push({message, targetOrigin})};
  const body = {textContent: ''};
  const sandbox = {
    URL,
    URLSearchParams,
    console: {error() {}, warn() {}, log() {}},
    setTimeout,
    requestAnimationFrame: callback => setTimeout(callback, 0),
    HTMLElement: class {},
    XMLHttpRequest: class {
      open() {}
    },
    location: {
      search: `?parentOrigin=${encodeURIComponent(parentOrigin)}`,
      pathname: '/drime-engine/apps/word/main/index.html',
      href: 'http://127.0.0.1:8100/drime-engine/apps/word/main/index.html',
      ancestorOrigins,
    },
    document: {
      body,
      head: {appendChild: node => node},
      createElement: () => ({}),
      hasFocus: () => true,
    },
    addEventListener: (type, listener) => {
      listeners[type] = listener;
    },
    focus() {},
    Asc: {asc_docs_api: Api, Props, secret: {key: 'engine internals'}},
  };
  sandbox.window = sandbox;
  sandbox.parent = embedded ? parent : sandbox;
  const context = createContext(sandbox);
  runInContext('Asc.c_oAscSmartArtTypes = {Basic: 1};', context);
  for (const script of SCRIPTS) runInContext(script.code, context, {filename: script.name});
  const api = sandbox.__docsEngine;
  const send = (data, {origin = parentOrigin, source = parent} = {}) => listeners.message?.({data, origin, source});
  const call = (method, args = [], extra = {}) => send({protocol: PROTOCOL, type: 'call', id: 7, method, args, ...extra});
  const lastResult = () => posts.map(post => post.message).filter(message => message.type === 'result').pop();
  const refusals = () => posts.map(post => post.message).filter(message => message.type === 'refused');
  const evaluate = code => runInContext(code, context);
  return {sandbox, api, body, posts, send, call, lastResult, refusals, evaluate, started: !!listeners.message};
}

describe('engine host bridge', () => {
  it('runs an allowlisted engine method for the embedding window and answers it', () => {
    const bridge = loadBridge();
    bridge.call('put_TextPrBold', [true]);
    expect(bridge.api.calls).toEqual([['put_TextPrBold', true]]);
    expect(bridge.lastResult()).toMatchObject({id: 7, value: 'bold', protocol: PROTOCOL});
    expect(bridge.posts.every(post => post.targetOrigin === EMBEDDER)).toBe(true);
  });

  it('ignores calls from another origin', () => {
    const bridge = loadBridge();
    bridge.send({protocol: PROTOCOL, type: 'call', id: 1, method: 'put_TextPrBold', args: [true]}, {origin: 'http://127.0.0.1:9999'});
    expect(bridge.api.calls).toEqual([]);
    expect(bridge.posts).toEqual([]);
  });

  it('ignores calls from a window other than the embedding one', () => {
    const bridge = loadBridge();
    bridge.send({protocol: PROTOCOL, type: 'call', id: 1, method: 'put_TextPrBold', args: [true]}, {source: {postMessage() {}}});
    expect(bridge.api.calls).toEqual([]);
    expect(bridge.posts).toEqual([]);
  });

  it('refuses engine methods outside the allowlist and reports them', () => {
    const bridge = loadBridge();
    bridge.call('asc_Save');
    expect(bridge.api.calls).toEqual([]);
    expect(bridge.lastResult()).toMatchObject({id: 7, error: 'Refused: engine method asc_Save is not allowed'});
    expect(bridge.refusals()).toEqual([expect.objectContaining({id: 7, reason: 'engine method asc_Save is not allowed'})]);
  });

  it.each([
    ['constructor', undefined],
    ['__proto__', undefined],
    ['toString', undefined],
    ['constructor', 'host'],
    ['hasOwnProperty', 'host'],
    ['__defineGetter__', 'host'],
  ])('refuses the prototype member %s (scope %s)', (method, scope) => {
    const bridge = loadBridge();
    bridge.call(method, [], scope ? {scope} : {});
    expect(bridge.lastResult().error).toMatch(/^Refused: /);
    expect(bridge.refusals()).toHaveLength(1);
  });

  it.each([
    ['a method that is not a string', {method: 42}],
    ['a dotted method', {method: 'Asc.secret'}],
    ['arguments that are not a list', {args: {length: 1, 0: true}}],
    ['too many arguments', {args: Array.from({length: 33}, () => 1)}],
    ['an unknown scope', {scope: 'window'}],
  ])('refuses a call with %s', (label, patch) => {
    const bridge = loadBridge();
    bridge.send({protocol: PROTOCOL, type: 'call', id: 3, method: 'put_TextPrBold', args: [true], ...patch});
    expect(bridge.api.calls).toEqual([]);
    expect(bridge.lastResult()).toMatchObject({id: 3});
    expect(bridge.lastResult().error).toMatch(/^Refused: /);
  });

  it('refuses a call without an id and does not run it', () => {
    const bridge = loadBridge();
    bridge.send({protocol: PROTOCOL, type: 'call', method: 'put_TextPrBold', args: [true]});
    expect(bridge.api.calls).toEqual([]);
    expect(bridge.lastResult()).toBeUndefined();
    expect(bridge.refusals()).toEqual([expect.objectContaining({id: null})]);
  });

  it.each([null, 'call', 12, [], {protocol: 'other', type: 'call', id: 1, method: 'put_TextPrBold'}, {protocol: PROTOCOL, type: 'event', id: 1}])(
    'ignores a message that is not a bridge call: %j',
    data => {
      const bridge = loadBridge();
      bridge.send(data);
      expect(bridge.api.calls).toEqual([]);
      expect(bridge.posts).toEqual([]);
    },
  );

  it('builds engine classes from their namespace and sets only their setters', () => {
    const bridge = loadBridge();
    bridge.call('ImgApply', [{__c: 'Asc.Props', Bold: true, Missing: 1}]);
    const [, props] = bridge.api.calls[0];
    expect(props).toBeInstanceOf(bridge.sandbox.Asc.Props);
    expect(props.values).toEqual({bold: true});
  });

  it.each(['Function.prototype', 'window.Function', 'Asc.secret', 'Asc.constructor', 'Asc.Props.extra'])('refuses the class %s in arguments', name => {
    const bridge = loadBridge();
    bridge.call('ImgApply', [{__c: name}]);
    expect(bridge.api.calls).toEqual([]);
    expect(bridge.lastResult().error).toMatch(/Unknown engine class/);
  });

  it('refuses malformed handles and deeply nested arguments', () => {
    const bridge = loadBridge();
    bridge.call('ImgApply', [{__h: 'x'}]);
    expect(bridge.lastResult().error).toMatch(/Malformed handle/);
    let deep = 1;
    for (let i = 0; i < 40; i++) deep = [deep];
    bridge.call('ImgApply', [deep]);
    expect(bridge.lastResult().error).toMatch(/nested too deeply/);
    expect(bridge.api.calls).toEqual([]);
  });

  it('drops prototype keys from plain objects', () => {
    const bridge = loadBridge();
    const payload = JSON.parse('{"__proto__": {"polluted": true}, "constructor": 1, "kept": 2}');
    bridge.call('ImgApply', [payload]);
    const [, received] = bridge.api.calls[0];
    expect(Object.keys(received)).toEqual(['kept']);
    expect(Object.getPrototypeOf(received)).toBe(bridge.evaluate('Object.prototype'));
    expect(received.polluted).toBeUndefined();
  });

  it('reads only engine enumerations through the constant command', () => {
    const bridge = loadBridge();
    bridge.call('constant', ['Asc.c_oAscSmartArtTypes'], {scope: 'host'});
    expect(bridge.lastResult().value).toEqual({Basic: 1});
    for (const path of ['Asc.secret', 'document.body', 'Asc.c_oAscSmartArtTypes.Basic', 'location']) {
      bridge.call('constant', [path], {scope: 'host'});
      expect(bridge.lastResult().error).toMatch(/Unknown constant/);
    }
  });

  it('starts for loopback embedders on any port by default', () => {
    for (const origin of ['http://localhost:5173', 'http://127.0.0.1:8121', 'http://localhost']) {
      expect(loadBridge({parentOrigin: origin}).started).toBe(true);
    }
  });

  it.each(['https://attacker.example', 'http://localhost.attacker.example:8110', 'http://127.0.0.1.attacker.example', 'http://localhost:80x'])(
    'does not start for the embedder %s',
    origin => {
      const bridge = loadBridge({parentOrigin: origin});
      expect(bridge.started).toBe(false);
      expect(bridge.sandbox.DocsBridge).toBeUndefined();
      expect(bridge.body.textContent).toMatch(/only runs inside the document editor/);
    },
  );

  it('does not start when the claimed parent origin is not the real embedder', () => {
    const bridge = loadBridge({parentOrigin: EMBEDDER, ancestorOrigins: ['https://attacker.example']});
    expect(bridge.started).toBe(false);
  });

  it('does not start outside a frame', () => {
    expect(loadBridge({embedded: false}).started).toBe(false);
  });
});
