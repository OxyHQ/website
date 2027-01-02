/** Which steps a delivery shows, and how far along each one is. */
import type { PayCurrency } from './config';

export type StepId = 'approve' | 'swap' | 'send' | 'arrive';
export type StepState = 'done' | 'active' | 'todo';

export function stepIds(kind: 'buy' | 'return', currency: PayCurrency | null): StepId[] {
  if (kind === 'return') return ['send', 'arrive'];
  return currency === 'USDC' ? ['approve', 'swap', 'send', 'arrive'] : ['swap', 'send', 'arrive'];
}

/** `phase` is the step in progress, or `done` once the FAIR has been sent. */
export function stepStates(
  ids: readonly StepId[],
  phase: StepId | 'done',
): { id: StepId; state: StepState }[] {
  const current = phase === 'done' ? ids.length : ids.indexOf(phase);
  return ids.map((id, index) => ({
    id,
    state: index < current ? 'done' : index === current ? 'active' : 'todo',
  }));
}
