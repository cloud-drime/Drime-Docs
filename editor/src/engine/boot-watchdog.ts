export const ENGINE_TIMEOUTS = {load: 60000, start: 10000, open: 180000};

interface BootWatchdog {
  frameLoaded(): void;
  loaded(): void;
  progress(): void;
  waitForPerson(): void;
  stop(): void;
}

export function bootWatchdog(fail: (detail: string) => void): BootWatchdog {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let loaded = false;
  let stopped = false;
  const expect = (ms: number, detail: string) => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      stopped = true;
      fail(detail);
    }, ms);
  };
  const opening = () => expect(ENGINE_TIMEOUTS.open, 'The engine did not open the document');
  expect(ENGINE_TIMEOUTS.load, 'The engine page did not load');
  return {
    frameLoaded() {
      if (!loaded && !stopped) expect(ENGINE_TIMEOUTS.start, 'The engine page loaded without its bridge');
    },
    loaded() {
      if (stopped) return;
      loaded = true;
      opening();
    },
    progress() {
      if (loaded && !stopped) opening();
    },
    waitForPerson() {
      clearTimeout(timer);
    },
    stop() {
      stopped = true;
      clearTimeout(timer);
    },
  };
}
