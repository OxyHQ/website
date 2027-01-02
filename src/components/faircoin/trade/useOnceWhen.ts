import { useEffect, useRef } from 'react';

/**
 * Runs `run` once each time `condition` turns true. This is how a screen reacts to
 * something that happened elsewhere (a deposit was minted) by asking the wallet for
 * the next signature, without storing a copy of it in state.
 */
export function useOnceWhen(condition: boolean, run: () => void): void {
  const fired = useRef(false);
  useEffect(() => {
    if (!condition) {
      fired.current = false;
      return;
    }
    if (fired.current) return;
    fired.current = true;
    run();
  }, [condition, run]);
}
