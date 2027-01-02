import { useSyncExternalStore } from 'react';

const noopSubscribe = () => () => {};
const hasInjectedProvider = () =>
  typeof window !== 'undefined' && Boolean((window as { ethereum?: unknown }).ethereum);

/** Whether an EIP-1193 provider is injected into this page (false while prerendering). */
export function useHasInjectedWallet(): boolean {
  return useSyncExternalStore(noopSubscribe, hasInjectedProvider, () => false);
}
