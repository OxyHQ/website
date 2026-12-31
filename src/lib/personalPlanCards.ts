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
  offerId: string;
  audience: string;
  kind: string;
  price?: { interval: 'month' | 'year' };
  benefits: readonly { benefit: { kind: string; productId?: string; key?: string } }[];
}

/**
 * Which plan an entry sells: the tier its `oxy_one` capability grants ('free', 'go', 'pro',
 * 'max', 'ultra'), which every Oxy One offer carries and which its monthly and annual
 * versions share. It is structured data, so renaming a plan or translating its display name
 * cannot split one plan into two cards or merge two into one. An entry without it can't be
 * matched to another, so it stands on its own offer id rather than being guessed from its name.
 */
function planIdentity(plan: CatalogueEntry): string {
  const tier = plan.benefits.find(
    ({ benefit }) => benefit.kind === 'capability' && benefit.productId === 'oxy_one',
  )?.benefit.key;
  return JSON.stringify(
    tier === undefined
      ? [plan.kind, plan.audience, 'offer', plan.offerId]
      : [plan.kind, plan.audience, tier],
  );
}

const INTERVAL: Record<BillingPeriod, 'month' | 'year'> = { monthly: 'month', annual: 'year' };

/**
 * One entry per plan, in catalogue order: the offer that bills on the chosen period, or the
 * plan's only offer when it has no price (Free). A plan with no offer for the period is not
 * shown on it: a monthly-only plan is never offered as annual, nor an annual-only one as
 * monthly, so an amount is never printed under a period it doesn't bill on.
 */
export function personalPlanCards<T extends CatalogueEntry>(
  plans: readonly T[],
  billingPeriod: BillingPeriod,
): T[] {
  const wanted = INTERVAL[billingPeriod];
  const chosen = new Map<string, T>();
  for (const plan of plans) {
    if (plan.price && plan.price.interval !== wanted) continue;
    const key = planIdentity(plan);
    if (!chosen.has(key)) chosen.set(key, plan);
  }
  return [...chosen.values()];
}
