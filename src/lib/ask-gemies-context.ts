import { createContext, useContext } from 'react';

export interface AskGemiesContextValue {
  /**
   * Opens the Gemies chat sheet. Signed out, there is no session to call Gemies with, so this opens
   * the Oxy sign-in dialog instead.
   */
  open: () => void;
}

export const AskGemiesContext = createContext<AskGemiesContextValue | null>(null);

export function useAskGemies(): AskGemiesContextValue {
  const value = useContext(AskGemiesContext);
  if (!value) throw new Error('useAskGemies must be used within an AskGemiesProvider');
  return value;
}
