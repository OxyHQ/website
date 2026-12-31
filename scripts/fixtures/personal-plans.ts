/**
 * `GET /billing/personal-plans` as the production API answered it: English
 * `displayName` values and English unit words included. It is a public price
 * catalogue, copied here unchanged so a test can show what /one does with the
 * words the API sends.
 */
export const PERSONAL_PLANS_RESPONSE = {
  schemaVersion: 1,
  state: 'configured',
  purchase: 'available',
  plans: [
    {
      offerId: 'oxy_one_personal_free',
      offerVersion: 1,
      displayName: 'Oxy One Free',
      audience: 'personal',
      kind: 'oxy_one',
      benefits: [
        {
          displayName: 'Oxy One Free',
          benefit: {
            kind: 'capability',
            productId: 'oxy_one',
            key: 'free',
          },
        },
        {
          displayName: '2 GB shared storage',
          benefit: {
            kind: 'quota',
            productId: 'oxy_one',
            key: 'storage_bytes',
            unit: 'byte',
            included: 2000000000,
            combination: 'maximum',
          },
        },
      ],
    },
    {
      offerId: 'oxy_one_personal_go_monthly',
      offerVersion: 2,
      displayName: 'Oxy One Go',
      audience: 'personal',
      kind: 'oxy_one',
      price: {
        currency: 'USD',
        amountMinorUnits: 1500,
        interval: 'month',
        trial: 'none',
        taxTreatment: 'inclusive',
        merchantTotal: 'final',
      },
      benefits: [
        {
          displayName: 'Oxy One Go',
          benefit: {
            kind: 'capability',
            productId: 'oxy_one',
            key: 'go',
          },
        },
        {
          displayName: '20 GB shared storage',
          benefit: {
            kind: 'quota',
            productId: 'oxy_one',
            key: 'storage_bytes',
            unit: 'byte',
            included: 20000000000,
            combination: 'maximum',
          },
        },
        {
          displayName: 'Mention Plus',
          benefit: {
            kind: 'capability',
            productId: 'mention',
            key: 'plus',
          },
        },
        {
          displayName: 'Alia Go',
          benefit: {
            kind: 'capability',
            productId: 'alia',
            key: 'go',
          },
        },
        {
          displayName: 'Homiio Plus',
          benefit: {
            kind: 'capability',
            productId: 'homiio',
            key: 'plus',
          },
        },
        {
          displayName: 'Noted+ shared storage',
          benefit: {
            kind: 'capability',
            productId: 'noted',
            key: 'plus_storage',
          },
        },
        {
          displayName: '4000 monthly credits',
          benefit: {
            kind: 'quota',
            productId: 'alia',
            key: 'monthly_credits',
            unit: 'alia_credit',
            included: 4000,
            combination: 'maximum',
          },
        },
        {
          displayName: '5% credit-pack discount',
          benefit: {
            kind: 'quota',
            productId: 'oxy_one',
            key: 'credit_pack_discount',
            unit: 'percent',
            included: 5,
            combination: 'maximum',
          },
        },
      ],
    },
    {
      offerId: 'oxy_one_personal_go_annual',
      offerVersion: 2,
      displayName: 'Oxy One Go',
      audience: 'personal',
      kind: 'oxy_one',
      price: {
        currency: 'USD',
        amountMinorUnits: 14400,
        interval: 'year',
        trial: 'none',
        taxTreatment: 'inclusive',
        merchantTotal: 'final',
      },
      benefits: [
        {
          displayName: 'Oxy One Go',
          benefit: {
            kind: 'capability',
            productId: 'oxy_one',
            key: 'go',
          },
        },
        {
          displayName: '20 GB shared storage',
          benefit: {
            kind: 'quota',
            productId: 'oxy_one',
            key: 'storage_bytes',
            unit: 'byte',
            included: 20000000000,
            combination: 'maximum',
          },
        },
        {
          displayName: 'Mention Plus',
          benefit: {
            kind: 'capability',
            productId: 'mention',
            key: 'plus',
          },
        },
        {
          displayName: 'Alia Go',
          benefit: {
            kind: 'capability',
            productId: 'alia',
            key: 'go',
          },
        },
        {
          displayName: 'Homiio Plus',
          benefit: {
            kind: 'capability',
            productId: 'homiio',
            key: 'plus',
          },
        },
        {
          displayName: 'Noted+ shared storage',
          benefit: {
            kind: 'capability',
            productId: 'noted',
            key: 'plus_storage',
          },
        },
        {
          displayName: '4000 monthly credits',
          benefit: {
            kind: 'quota',
            productId: 'alia',
            key: 'monthly_credits',
            unit: 'alia_credit',
            included: 4000,
            combination: 'maximum',
          },
        },
        {
          displayName: '5% credit-pack discount',
          benefit: {
            kind: 'quota',
            productId: 'oxy_one',
            key: 'credit_pack_discount',
            unit: 'percent',
            included: 5,
            combination: 'maximum',
          },
        },
      ],
    },
    {
      offerId: 'oxy_one_personal_pro_monthly',
      offerVersion: 2,
      displayName: 'Oxy One Pro',
      audience: 'personal',
      kind: 'oxy_one',
      price: {
        currency: 'USD',
        amountMinorUnits: 2999,
        interval: 'month',
        trial: 'none',
        taxTreatment: 'inclusive',
        merchantTotal: 'final',
      },
      benefits: [
        {
          displayName: 'Oxy One Pro',
          benefit: {
            kind: 'capability',
            productId: 'oxy_one',
            key: 'pro',
          },
        },
        {
          displayName: '100 GB shared storage',
          benefit: {
            kind: 'quota',
            productId: 'oxy_one',
            key: 'storage_bytes',
            unit: 'byte',
            included: 100000000000,
            combination: 'maximum',
          },
        },
        {
          displayName: 'Mention Plus',
          benefit: {
            kind: 'capability',
            productId: 'mention',
            key: 'plus',
          },
        },
        {
          displayName: 'Alia Pro',
          benefit: {
            kind: 'capability',
            productId: 'alia',
            key: 'pro',
          },
        },
        {
          displayName: 'Inbox Plus',
          benefit: {
            kind: 'capability',
            productId: 'inbox',
            key: 'plus',
          },
        },
        {
          displayName: 'Clarity Plus',
          benefit: {
            kind: 'capability',
            productId: 'clarity',
            key: 'plus',
          },
        },
        {
          displayName: 'Homiio Plus',
          benefit: {
            kind: 'capability',
            productId: 'homiio',
            key: 'plus',
          },
        },
        {
          displayName: 'Noted+ shared storage',
          benefit: {
            kind: 'capability',
            productId: 'noted',
            key: 'plus_storage',
          },
        },
        {
          displayName: '10000 monthly credits',
          benefit: {
            kind: 'quota',
            productId: 'alia',
            key: 'monthly_credits',
            unit: 'alia_credit',
            included: 10000,
            combination: 'maximum',
          },
        },
        {
          displayName: '10% credit-pack discount',
          benefit: {
            kind: 'quota',
            productId: 'oxy_one',
            key: 'credit_pack_discount',
            unit: 'percent',
            included: 10,
            combination: 'maximum',
          },
        },
      ],
    },
    {
      offerId: 'oxy_one_personal_pro_annual',
      offerVersion: 2,
      displayName: 'Oxy One Pro',
      audience: 'personal',
      kind: 'oxy_one',
      price: {
        currency: 'USD',
        amountMinorUnits: 28790,
        interval: 'year',
        trial: 'none',
        taxTreatment: 'inclusive',
        merchantTotal: 'final',
      },
      benefits: [
        {
          displayName: 'Oxy One Pro',
          benefit: {
            kind: 'capability',
            productId: 'oxy_one',
            key: 'pro',
          },
        },
        {
          displayName: '100 GB shared storage',
          benefit: {
            kind: 'quota',
            productId: 'oxy_one',
            key: 'storage_bytes',
            unit: 'byte',
            included: 100000000000,
            combination: 'maximum',
          },
        },
        {
          displayName: 'Mention Plus',
          benefit: {
            kind: 'capability',
            productId: 'mention',
            key: 'plus',
          },
        },
        {
          displayName: 'Alia Pro',
          benefit: {
            kind: 'capability',
            productId: 'alia',
            key: 'pro',
          },
        },
        {
          displayName: 'Inbox Plus',
          benefit: {
            kind: 'capability',
            productId: 'inbox',
            key: 'plus',
          },
        },
        {
          displayName: 'Clarity Plus',
          benefit: {
            kind: 'capability',
            productId: 'clarity',
            key: 'plus',
          },
        },
        {
          displayName: 'Homiio Plus',
          benefit: {
            kind: 'capability',
            productId: 'homiio',
            key: 'plus',
          },
        },
        {
          displayName: 'Noted+ shared storage',
          benefit: {
            kind: 'capability',
            productId: 'noted',
            key: 'plus_storage',
          },
        },
        {
          displayName: '10000 monthly credits',
          benefit: {
            kind: 'quota',
            productId: 'alia',
            key: 'monthly_credits',
            unit: 'alia_credit',
            included: 10000,
            combination: 'maximum',
          },
        },
        {
          displayName: '10% credit-pack discount',
          benefit: {
            kind: 'quota',
            productId: 'oxy_one',
            key: 'credit_pack_discount',
            unit: 'percent',
            included: 10,
            combination: 'maximum',
          },
        },
      ],
    },
    {
      offerId: 'oxy_one_personal_max_monthly',
      offerVersion: 2,
      displayName: 'Oxy One Max',
      audience: 'personal',
      kind: 'oxy_one',
      price: {
        currency: 'USD',
        amountMinorUnits: 9900,
        interval: 'month',
        trial: 'none',
        taxTreatment: 'inclusive',
        merchantTotal: 'final',
      },
      benefits: [
        {
          displayName: 'Oxy One Max',
          benefit: {
            kind: 'capability',
            productId: 'oxy_one',
            key: 'max',
          },
        },
        {
          displayName: '500 GB shared storage',
          benefit: {
            kind: 'quota',
            productId: 'oxy_one',
            key: 'storage_bytes',
            unit: 'byte',
            included: 500000000000,
            combination: 'maximum',
          },
        },
        {
          displayName: 'Mention Plus',
          benefit: {
            kind: 'capability',
            productId: 'mention',
            key: 'plus',
          },
        },
        {
          displayName: 'Alia Max',
          benefit: {
            kind: 'capability',
            productId: 'alia',
            key: 'max',
          },
        },
        {
          displayName: 'Inbox Plus',
          benefit: {
            kind: 'capability',
            productId: 'inbox',
            key: 'plus',
          },
        },
        {
          displayName: 'Clarity Plus',
          benefit: {
            kind: 'capability',
            productId: 'clarity',
            key: 'plus',
          },
        },
        {
          displayName: 'Homiio Plus',
          benefit: {
            kind: 'capability',
            productId: 'homiio',
            key: 'plus',
          },
        },
        {
          displayName: 'Noted+ shared storage',
          benefit: {
            kind: 'capability',
            productId: 'noted',
            key: 'plus_storage',
          },
        },
        {
          displayName: '50000 monthly credits',
          benefit: {
            kind: 'quota',
            productId: 'alia',
            key: 'monthly_credits',
            unit: 'alia_credit',
            included: 50000,
            combination: 'maximum',
          },
        },
        {
          displayName: '15% credit-pack discount',
          benefit: {
            kind: 'quota',
            productId: 'oxy_one',
            key: 'credit_pack_discount',
            unit: 'percent',
            included: 15,
            combination: 'maximum',
          },
        },
      ],
    },
    {
      offerId: 'oxy_one_personal_max_annual',
      offerVersion: 2,
      displayName: 'Oxy One Max',
      audience: 'personal',
      kind: 'oxy_one',
      price: {
        currency: 'USD',
        amountMinorUnits: 95040,
        interval: 'year',
        trial: 'none',
        taxTreatment: 'inclusive',
        merchantTotal: 'final',
      },
      benefits: [
        {
          displayName: 'Oxy One Max',
          benefit: {
            kind: 'capability',
            productId: 'oxy_one',
            key: 'max',
          },
        },
        {
          displayName: '500 GB shared storage',
          benefit: {
            kind: 'quota',
            productId: 'oxy_one',
            key: 'storage_bytes',
            unit: 'byte',
            included: 500000000000,
            combination: 'maximum',
          },
        },
        {
          displayName: 'Mention Plus',
          benefit: {
            kind: 'capability',
            productId: 'mention',
            key: 'plus',
          },
        },
        {
          displayName: 'Alia Max',
          benefit: {
            kind: 'capability',
            productId: 'alia',
            key: 'max',
          },
        },
        {
          displayName: 'Inbox Plus',
          benefit: {
            kind: 'capability',
            productId: 'inbox',
            key: 'plus',
          },
        },
        {
          displayName: 'Clarity Plus',
          benefit: {
            kind: 'capability',
            productId: 'clarity',
            key: 'plus',
          },
        },
        {
          displayName: 'Homiio Plus',
          benefit: {
            kind: 'capability',
            productId: 'homiio',
            key: 'plus',
          },
        },
        {
          displayName: 'Noted+ shared storage',
          benefit: {
            kind: 'capability',
            productId: 'noted',
            key: 'plus_storage',
          },
        },
        {
          displayName: '50000 monthly credits',
          benefit: {
            kind: 'quota',
            productId: 'alia',
            key: 'monthly_credits',
            unit: 'alia_credit',
            included: 50000,
            combination: 'maximum',
          },
        },
        {
          displayName: '15% credit-pack discount',
          benefit: {
            kind: 'quota',
            productId: 'oxy_one',
            key: 'credit_pack_discount',
            unit: 'percent',
            included: 15,
            combination: 'maximum',
          },
        },
      ],
    },
    {
      offerId: 'oxy_one_personal_ultra_monthly',
      offerVersion: 1,
      displayName: 'Oxy One Ultra',
      audience: 'personal',
      kind: 'oxy_one',
      price: {
        currency: 'USD',
        amountMinorUnits: 40000,
        interval: 'month',
        trial: 'none',
        taxTreatment: 'inclusive',
        merchantTotal: 'final',
      },
      benefits: [
        {
          displayName: 'Oxy One Ultra',
          benefit: {
            kind: 'capability',
            productId: 'oxy_one',
            key: 'ultra',
          },
        },
        {
          displayName: '2 TB shared storage',
          benefit: {
            kind: 'quota',
            productId: 'oxy_one',
            key: 'storage_bytes',
            unit: 'byte',
            included: 2000000000000,
            combination: 'maximum',
          },
        },
        {
          displayName: 'Mention Plus',
          benefit: {
            kind: 'capability',
            productId: 'mention',
            key: 'plus',
          },
        },
        {
          displayName: 'Alia Ultra',
          benefit: {
            kind: 'capability',
            productId: 'alia',
            key: 'ultra',
          },
        },
        {
          displayName: 'Inbox Plus',
          benefit: {
            kind: 'capability',
            productId: 'inbox',
            key: 'plus',
          },
        },
        {
          displayName: 'Clarity Plus',
          benefit: {
            kind: 'capability',
            productId: 'clarity',
            key: 'plus',
          },
        },
        {
          displayName: 'Homiio Plus',
          benefit: {
            kind: 'capability',
            productId: 'homiio',
            key: 'plus',
          },
        },
        {
          displayName: 'Noted+ shared storage',
          benefit: {
            kind: 'capability',
            productId: 'noted',
            key: 'plus_storage',
          },
        },
        {
          displayName: '200000 monthly credits',
          benefit: {
            kind: 'quota',
            productId: 'alia',
            key: 'monthly_credits',
            unit: 'alia_credit',
            included: 200000,
            combination: 'maximum',
          },
        },
        {
          displayName: '20% credit-pack discount',
          benefit: {
            kind: 'quota',
            productId: 'oxy_one',
            key: 'credit_pack_discount',
            unit: 'percent',
            included: 20,
            combination: 'maximum',
          },
        },
      ],
    },
    {
      offerId: 'oxy_one_personal_ultra_annual',
      offerVersion: 1,
      displayName: 'Oxy One Ultra',
      audience: 'personal',
      kind: 'oxy_one',
      price: {
        currency: 'USD',
        amountMinorUnits: 384000,
        interval: 'year',
        trial: 'none',
        taxTreatment: 'inclusive',
        merchantTotal: 'final',
      },
      benefits: [
        {
          displayName: 'Oxy One Ultra',
          benefit: {
            kind: 'capability',
            productId: 'oxy_one',
            key: 'ultra',
          },
        },
        {
          displayName: '2 TB shared storage',
          benefit: {
            kind: 'quota',
            productId: 'oxy_one',
            key: 'storage_bytes',
            unit: 'byte',
            included: 2000000000000,
            combination: 'maximum',
          },
        },
        {
          displayName: 'Mention Plus',
          benefit: {
            kind: 'capability',
            productId: 'mention',
            key: 'plus',
          },
        },
        {
          displayName: 'Alia Ultra',
          benefit: {
            kind: 'capability',
            productId: 'alia',
            key: 'ultra',
          },
        },
        {
          displayName: 'Inbox Plus',
          benefit: {
            kind: 'capability',
            productId: 'inbox',
            key: 'plus',
          },
        },
        {
          displayName: 'Clarity Plus',
          benefit: {
            kind: 'capability',
            productId: 'clarity',
            key: 'plus',
          },
        },
        {
          displayName: 'Homiio Plus',
          benefit: {
            kind: 'capability',
            productId: 'homiio',
            key: 'plus',
          },
        },
        {
          displayName: 'Noted+ shared storage',
          benefit: {
            kind: 'capability',
            productId: 'noted',
            key: 'plus_storage',
          },
        },
        {
          displayName: '200000 monthly credits',
          benefit: {
            kind: 'quota',
            productId: 'alia',
            key: 'monthly_credits',
            unit: 'alia_credit',
            included: 200000,
            combination: 'maximum',
          },
        },
        {
          displayName: '20% credit-pack discount',
          benefit: {
            kind: 'quota',
            productId: 'oxy_one',
            key: 'credit_pack_discount',
            unit: 'percent',
            included: 20,
            combination: 'maximum',
          },
        },
      ],
    },
  ],
} as const;
