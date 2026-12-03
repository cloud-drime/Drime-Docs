import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {bootWatchdog, ENGINE_TIMEOUTS} from '../../src/engine/boot-watchdog';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('boot watchdog', () => {
  it('fails when the engine page never loads', () => {
    const fail = vi.fn();
    bootWatchdog(fail);
    vi.advanceTimersByTime(ENGINE_TIMEOUTS.load - 1);
    expect(fail).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(fail).toHaveBeenCalledWith('The engine page did not load');
  });

  it('fails soon when the frame loads a page without the bridge, as an unreachable engine does', () => {
    const fail = vi.fn();
    const watchdog = bootWatchdog(fail);
    vi.advanceTimersByTime(1000);
    watchdog.frameLoaded();
    vi.advanceTimersByTime(ENGINE_TIMEOUTS.start);
    expect(fail).toHaveBeenCalledWith('The engine page loaded without its bridge');
  });

  it('gives the document the open timeout once the bridge has loaded', () => {
    const fail = vi.fn();
    const watchdog = bootWatchdog(fail);
    watchdog.loaded();
    watchdog.frameLoaded();
    vi.advanceTimersByTime(ENGINE_TIMEOUTS.load);
    expect(fail).not.toHaveBeenCalled();
    vi.advanceTimersByTime(ENGINE_TIMEOUTS.open - ENGINE_TIMEOUTS.load);
    expect(fail).toHaveBeenCalledWith('The engine did not open the document');
  });

  it('waits as long as the engine reports progress on a large document', () => {
    const fail = vi.fn();
    const watchdog = bootWatchdog(fail);
    watchdog.loaded();
    for (let i = 0; i < 20; i++) {
      vi.advanceTimersByTime(ENGINE_TIMEOUTS.open - 1000);
      watchdog.progress();
    }
    expect(fail).not.toHaveBeenCalled();
    vi.advanceTimersByTime(ENGINE_TIMEOUTS.open);
    expect(fail).toHaveBeenCalledWith('The engine did not open the document');
  });

  it('takes no progress for the open before the bridge has loaded', () => {
    const fail = vi.fn();
    const watchdog = bootWatchdog(fail);
    vi.advanceTimersByTime(ENGINE_TIMEOUTS.load - 1000);
    watchdog.progress();
    vi.advanceTimersByTime(1000);
    expect(fail).toHaveBeenCalledWith('The engine page did not load');
  });

  it('stays quiet once stopped', () => {
    const fail = vi.fn();
    const watchdog = bootWatchdog(fail);
    watchdog.loaded();
    watchdog.stop();
    vi.advanceTimersByTime(ENGINE_TIMEOUTS.load + ENGINE_TIMEOUTS.open);
    expect(fail).not.toHaveBeenCalled();
  });

  it('fails once', () => {
    const fail = vi.fn();
    bootWatchdog(fail);
    vi.advanceTimersByTime(ENGINE_TIMEOUTS.load * 4);
    expect(fail).toHaveBeenCalledTimes(1);
  });
});
