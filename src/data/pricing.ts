export interface PricingPlan {
  _id?: string;
  name: string;
  price: { monthly: number; annual: number } | null; // null = custom
  description: string;
  cta: string;
  ctaHref: string;
  highlighted?: boolean;
  features: string[];
}

/** A subscription plan as `GET /billing/plans` on the Oxy API returns it. */
export interface BillingPlan {
  id: string;
  name: string;
  creditsPerMonth: number;
  /** Minor units (cents) per month. */
  price: number;
  currency: string;
  /** Empty until the plan is purchasable through Stripe. */
  stripePriceId: string;
}

/**
 * Oxy One plan terms are NOT written here. Their one definition is
 * `@oxy.so/contracts` (`products/one.ts`), which OxyHQ/oxy pins to Annex D of the
 * published Terms (oxy.so/transparency/legal/terms, D2). A second copy drifted
 * from it once (Personal monthly credits), so this module only re-exports: change
 * the Terms and the definition there, then bump the dependency.
 */
export {
  getOnePlans,
  onePlanQuote,
  OXY_ONE_ANNUAL_DISCOUNT,
  OXY_ONE_APP_SUBSCRIPTIONS,
  OXY_ONE_AUDIENCE_THEMES,
  OXY_ONE_BUSINESS_PLANS,
  OXY_ONE_CREATOR_PLANS,
  OXY_ONE_FAMILY_MEMBERS,
  OXY_ONE_FAMILY_PLANS,
  OXY_ONE_PERSONAL_PLANS,
  type OneAudience,
  type OnePlan,
  type PersonalPlanMode,
} from '@oxy.so/contracts/client';

/**
 * Credits a new Oxy account starts with. Mirrors `DEFAULT_FREE_CREDITS` in
 * OxyHQServices (`packages/api/src/db/schema/userCredits.ts`), which the API
 * does not expose publicly.
 */
export const FREE_PLAN_CREDITS = 1000;
