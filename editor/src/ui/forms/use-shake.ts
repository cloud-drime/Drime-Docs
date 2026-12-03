import {useEffect, useRef, useState} from 'react';

const SHAKE_MS = 300;

export function useShake(invalid: boolean): boolean {
  const [shaking, setShaking] = useState(false);
  const previous = useRef(invalid);

  useEffect(() => {
    const started = invalid && !previous.current;
    previous.current = invalid;
    if (!started) return;
    setShaking(true);
    const timer = window.setTimeout(() => setShaking(false), SHAKE_MS);
    return () => window.clearTimeout(timer);
  }, [invalid]);

  return shaking;
}
