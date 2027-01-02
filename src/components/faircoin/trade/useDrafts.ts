import { useState } from 'react';
import type { PayCurrency } from '../../../lib/swap/config';

/** What the reader has typed, kept above the form so a failed attempt does not clear it. */
export function useBuyDraft() {
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<PayCurrency>('USDC');
  const [address, setAddress] = useState('');
  return { amount, setAmount, currency, setCurrency, address, setAddress };
}

export function useSellDraft() {
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<PayCurrency>('USDC');
  return { amount, setAmount, currency, setCurrency };
}
