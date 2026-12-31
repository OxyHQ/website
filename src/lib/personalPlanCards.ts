/**
 * `GET /billing/personal-plans` publishes one entry per sellable offer, not one
 * per plan: Go, Pro, Max and Ultra each come twice, `oxy_one_personal_go_monthly`
 * (`interval: 'month'`) and `oxy_one_personal_go_annual` (`interval: 'year'`),
 * under the same display name. Free has one entry and no price. The API is right
 * to list both, since each is a separate thing a person can buy; the page has to
 * choose between them. Rendering one card per entry showed every paid plan twice
 * and labelled the annual amount "per month".
 */

/** The billing switch on /one. */
export type BillingPeriod = 'monthly' | 'annual';

/** What the card needs to know about an entry to pick between a plan's offers. */
interface CatalogueEntry {
  displayName: string;
  audience: string;
  kind: string;
  price?: { interval: 'month' | 'year' };
}

const INTERVAL: Record<BillingPeriod, 'month' | 'year'> = { monthly: 'month', annual: 'year' };

/**
 * One entry per plan, in catalogue order: the offer that bills on the chosen period,
 * or, when a plan has none for it, the offer it does have, which the card labels with
 * its own interval so the amount is never shown under the wrong period.
 */
export function personalPlanCards<T extends CatalogueEntry>(
  plans: readonly T[],
  billingPeriod: BillingPeriod,
): T[] {
  const wanted = INTERVAL[billingPeriod];
  const chosen = new Map<string, T>();
  for (const plan of plans) {
    // A plan is what a reader sees as one: its name within an audience and kind.
    const key = JSON.stringify([plan.kind, plan.audience, plan.displayName]);
    const current = chosen.get(key);
    if (!current || (current.price?.interval !== wanted && plan.price?.interval === wanted))
      chosen.set(key, plan);
  }
  return [...chosen.values()];
}
