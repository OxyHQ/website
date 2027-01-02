import { supportErrorKind, type StaffMe, type SupportTenant } from './client';

/** What the section may show. Each refusal is a state of its own, with its own way out. */
export type SupportGate =
  | { state: 'checking' }
  | { state: 'signed-out' }
  | { state: 'not-staff'; permission: string }
  | { state: 'unavailable' }
  | { state: 'no-tenants' }
  | { state: 'staff'; me: StaffMe; tenants: [SupportTenant, ...SupportTenant[]] };

/**
 * Read Gemies' answer to "may this person answer customers?".
 *
 * "Not staff" is only ever what the API said (`isStaff: false` for somebody it
 * recognised). A failure of any kind but an ended session is `unavailable`:
 * during an outage nobody is told they lost a permission they still hold.
 */
export function supportGate(answer: {
  me: StaffMe | undefined;
  error: unknown;
  isPending: boolean;
}): SupportGate {
  const { me, error, isPending } = answer;
  if (me) {
    if (me.userId === null) return { state: 'signed-out' };
    if (!me.isStaff) return { state: 'not-staff', permission: me.permission };
    const [first, ...rest] = me.tenants;
    return first ? { state: 'staff', me, tenants: [first, ...rest] } : { state: 'no-tenants' };
  }
  if (isPending) return { state: 'checking' };
  return supportErrorKind(error) === 'signed_out'
    ? { state: 'signed-out' }
    : { state: 'unavailable' };
}
