import { createContext, useContext } from 'react';

export interface SupportContextValue {
  /**
   * Opens the chat with Oxana, with `draft` waiting in its composer: the person reads it there and
   * sends it. `false` means the chat did not open (the human path was offered instead), so the
   * caller keeps the draft.
   */
  open: (draft?: string) => Promise<boolean>;
}

export const SupportContext = createContext<SupportContextValue | null>(null);

export function useSupport(): SupportContextValue {
  const value = useContext(SupportContext);
  if (!value) throw new Error('useSupport must be used within SupportMessenger');
  return value;
}
