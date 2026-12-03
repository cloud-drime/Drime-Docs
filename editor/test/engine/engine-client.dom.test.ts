import {afterEach, describe, expect, it} from 'vitest';
import {EngineClient} from '../../src/engine/engine-client';

const ENGINE_ORIGIN = 'http://engine.test';

let clients: EngineClient[] = [];

function setup() {
  const posted: {method: string}[] = [];
  const target = {postMessage: (message: {method: string}) => posted.push(message)} as unknown as Window;
  const client = new EngineClient(ENGINE_ORIGIN);
  client.attach(target);
  client.connect();
  clients.push(client);
  const fromEngine = (data: object, origin = ENGINE_ORIGIN) =>
    window.dispatchEvent(new MessageEvent('message', {data: {protocol: 'drime-docs/1', ...data}, origin, source: target}));
  const methods = () => posted.map(message => message.method);
  return {client, fromEngine, methods};
}

const quietly = (call: Promise<unknown>) => void call.catch(() => {});

afterEach(() => {
  clients.forEach(client => client.disconnect());
  clients = [];
});

describe('engine client', () => {
  it('holds calls until the engine frame says it has loaded, then sends them in order after its own boot calls', () => {
    const {client, fromEngine, methods} = setup();
    client.onLifecycle(message => {
      if (message.type === 'loaded') quietly(client.host('subscribe'));
    });
    quietly(client.host('refsTocPlaceholder', 'text'));
    quietly(client.call('asc_getLocale'));
    expect(methods()).toEqual([]);
    fromEngine({type: 'loaded'});
    expect(methods()).toEqual(['subscribe', 'refsTocPlaceholder', 'asc_getLocale']);
  });

  it('ignores a handshake from another origin', () => {
    const {client, fromEngine, methods} = setup();
    quietly(client.host('look'));
    fromEngine({type: 'loaded'}, 'http://elsewhere.test');
    expect(methods()).toEqual([]);
  });

  it('opens on any first message of the engine and then posts directly', () => {
    const {client, fromEngine, methods} = setup();
    quietly(client.host('look'));
    fromEngine({type: 'events', events: []});
    expect(methods()).toEqual(['look']);
    quietly(client.host('applySkin'));
    expect(methods()).toEqual(['look', 'applySkin']);
  });
});
