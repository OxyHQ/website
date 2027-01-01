import { formatCurrency, formatPercent } from '@oxy.so/bloom/locale';
import InlineMarkup from '../components/ui/InlineMarkup';
import type { FaqGroup } from '../components/sections/FaqSection';
import type { TranslateFn } from '../lib/i18n';
import {
  OXY_ONE_ANNUAL_DISCOUNT,
  OXY_ONE_BUSINESS_PLANS,
  OXY_ONE_CREATOR_PLANS,
  OXY_ONE_FAMILY_MEMBERS,
  OXY_ONE_PERSONAL_PLANS,
  type OneAudience,
  type PersonalPlanMode,
} from './pricing';

/**
 * The questions under the Oxy One plans. Every question and answer is a
 * dictionary string (`oneFaq.*`, plus `pricingHub.faqVerification*`,
 * `pricingHub.faqAds*` and `pricingHub.faqGemiesPlans*`, which the pricing hub
 * shares), so each language reads its own and `scripts/one-i18n.test.ts` fails
 * when one does not.
 *
 * A link in an answer is `[label](key)`: the key is one of `FAQ_LINKS`, so a
 * translation can move the link inside its sentence but not change where it
 * goes. Figures (the discounts, the family size, the worked example) arrive as
 * `{variables}` formatted for the reader's locale, never typed into the text.
 */
export const FAQ_LINKS: Readonly<Record<string, string>> = {
  apps: '/apps/',
  one: '/one/',
  console: 'https://console.oxy.so/billing/plans',
  accounts: 'https://accounts.oxy.so/payments',
  aiPricing: '/ai/pricing/',
  help: '/help/',
  sales: '/contact/sales/?interest=dedicated_inference',
};

/** `Go 5%, Pro 10%, …` — the plan names are the catalogue's, the figures and separators the locale's. */
function discountList(
  plans: Readonly<Record<string, { creditDiscount: number }>>,
  locale: string,
): string {
  return new Intl.ListFormat(locale, { style: 'short', type: 'unit' }).format(
    Object.entries(plans).map(
      ([name, { creditDiscount }]) => `${name} ${formatPercent(creditDiscount / 100, locale)}`,
    ),
  );
}

type Vars = Record<string, string | number>;

/** What the FAQ needs from the page: the translator and the locale it speaks. */
export interface FaqContext {
  t: TranslateFn;
  locale: string;
}

function faqItem({ t }: FaqContext, id: string, vars?: Vars, prefix = 'oneFaq') {
  return {
    question: t(`${prefix}.${id}.q`),
    answer: <InlineMarkup text={t(`${prefix}.${id}.a`, vars)} links={FAQ_LINKS} />,
    // Keeps an open row stable across a language or audience change.
    value: `${prefix}.${id}`,
  };
}

/** The hub's shared questions, which carry no links and sit under `pricingHub`. */
function hubItem({ t }: FaqContext, question: string, answer: string) {
  return { question: t(question), answer: t(answer), value: question };
}

export function getFaqGroups(
  audience: OneAudience,
  mode: PersonalPlanMode,
  context: FaqContext,
): readonly FaqGroup[] {
  const { t, locale } = context;
  const item = (id: string, vars?: Vars) => faqItem(context, id, vars);
  const discount = formatPercent(OXY_ONE_ANNUAL_DISCOUNT / 100, locale);
  const ads = hubItem(context, 'pricingHub.faqAdsQuestion', 'pricingHub.faqAdsAnswer');
  const verification = hubItem(
    context,
    'pricingHub.faqVerificationQuestion',
    'pricingHub.faqVerificationAnswer',
  );
  const gemiesPlans = hubItem(
    context,
    'pricingHub.faqGemiesPlansQuestion',
    'pricingHub.faqGemiesPlansAnswer',
  );

  if (audience === 'personal') {
    return [
      ...(mode === 'family'
        ? [
            {
              title: t('oneFaq.groups.family'),
              items: [
                item('familySize', { count: OXY_ONE_FAMILY_MEMBERS }),
                item('familyAllowance'),
                item('familyPrivacy'),
                item('familyMultiple'),
                item('familyReady'),
              ],
            },
          ]
        : []),
      {
        title: t('oneFaq.groups.gettingStarted'),
        items: [item('canUseFree'), item('freeAccount'), item('whichFirst')],
      },
      {
        title: t('oneFaq.groups.oxyOne'),
        items: [
          item('whatIsOne'),
          item('whatIncludes'),
          item('cost', { discount }),
          item('includesCredits'),
        ],
      },
      {
        title: t('oneFaq.groups.creditsDiscounts'),
        items: [
          item('creditsUsedFor'),
          item('runOut'),
          item('appWithoutOne'),
          item('packPrices', {
            personal: discountList(OXY_ONE_PERSONAL_PLANS, locale),
            business: discountList(OXY_ONE_BUSINESS_PLANS, locale),
            creator: discountList(OXY_ONE_CREATOR_PLANS, locale),
          }),
          item('addCredits'),
        ],
      },
      {
        title: t('oneFaq.groups.purchasesAccount'),
        items: [item('whereToBuy'), ads, verification, item('cancel'), item('billingHelp')],
      },
      {
        title: t('oneFaq.groups.aiProducts'),
        items: [item('compareInference'), gemiesPlans],
      },
    ];
  }

  const creator = audience === 'creator';
  return [
    {
      title: t(creator ? 'oneFaq.groups.creators' : 'oneFaq.groups.businesses'),
      items: creator
        ? [item('creatorWho'), item('creatorBilling', { discount })]
        : [
            item('businessWho'),
            item('businessBilling', { discount }),
            item('businessApps'),
            item('businessSeats', {
              discount,
              example: formatCurrency(
                (OXY_ONE_BUSINESS_PLANS.Go.monthlyPrice +
                  5 * OXY_ONE_BUSINESS_PLANS.Go.monthlySeatPrice) /
                  100,
                'USD',
                locale,
                { minimum: 0, maximum: 2 },
              ),
            }),
          ],
    },
    {
      title: t('oneFaq.groups.creditsDiscounts'),
      items: [
        creator
          ? item('creatorDiscount', {
              discounts: discountList(OXY_ONE_CREATOR_PLANS, locale),
            })
          : item('businessDiscount', {
              discounts: discountList(OXY_ONE_BUSINESS_PLANS, locale),
            }),
        item('usageEverywhere'),
      ],
    },
    {
      title: t('oneFaq.groups.purchasesSupport'),
      items: [item('whereToBuy'), ads, verification, item('billingHelp')],
    },
    ...(!creator
      ? [{ title: t('oneFaq.groups.dedicated'), items: [item('dedicatedInference')] }]
      : []),
  ];
}
