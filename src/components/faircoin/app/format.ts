export function shortIdentifier(value: string): string {
  if (value.length <= 14) return value;
  return `${value.slice(0, 8)}…${value.slice(-6)}`;
}

export function satsToFair(satsStr: string): string {
  try {
    const sats = BigInt(satsStr);
    const whole = sats / 100_000_000n;
    const frac = sats % 100_000_000n;
    if (frac === 0n) return whole.toString();
    const fracStr = frac.toString().padStart(8, '0').replace(/0+$/, '');
    return `${whole.toString()}.${fracStr}`;
  } catch {
    return satsStr;
  }
}
