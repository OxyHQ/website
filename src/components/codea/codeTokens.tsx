import { useMemo, type ReactNode } from 'react';
import { tokenizeCode } from '@oxy.so/bloom/code';

/** Keep Bloom token kinds, but resolve colours in CSS so the prerender respects the current theme. */
export function useHighlightedLines(source: string): ReactNode[] {
  return useMemo(
    () =>
      tokenizeCode(source, 'tsx').map((line) =>
        line.map((token, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: tokens are fixed within a static source line.
          <span key={i} data-token={token.kind}>
            {token.text}
          </span>
        )),
      ),
    [source],
  );
}
