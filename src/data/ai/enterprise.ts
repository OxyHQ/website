/**
 * Editorial copy for `/ai/enterprise` and the cross-Oxy `/enterprise` hub.
 *
 * The hard rule in this file: nothing here states a support-response time, a
 * service-level agreement, a certification or an uptime figure. Those are
 * contractual, and a marketing page that publishes them has made a commitment
 * nobody signed. What the page can say is what is negotiable, and who to ask.
 */
import type { Availability } from '../../lib/ai/availability';
import type { InquiryInterest } from '../../../server/contracts/salesInquiry';

export interface EnterpriseCapability {
  key: string;
  title: string;
  description: string;
}

export const enterpriseInferenceCapabilities: EnterpriseCapability[] = [
  {
    key: 'shared',
    title: 'Shared inference',
    description:
      'Discuss organization limits, usage reports and invoicing for requests routed through the API.',
  },
  {
    key: 'managed',
    title: 'Managed deployments',
    description: 'Ask which models Oxy can host directly and where they can run.',
  },
  {
    key: 'dedicated',
    title: 'Private endpoints',
    description: 'Identify workloads that need an endpoint for your organization alone.',
  },
  {
    key: 'reserved',
    title: 'Reserved capacity',
    description: 'Estimate how much capacity you need to reserve for periods of peak demand.',
  },
  {
    key: 'policy',
    title: 'Model, provider and region policy',
    description: 'List the models, providers and regions each application is allowed to use.',
  },
  {
    key: 'byok',
    title: 'Bring your own key',
    description: 'Ask whether you can use your existing provider agreement through the API.',
  },
  {
    key: 'invoicing',
    title: 'Invoicing and volume agreements',
    description:
      'Share your expected usage to discuss invoicing and volume terms for your organization.',
  },
  {
    key: 'permissions',
    title: 'Account, team and application permissions',
    description:
      'Decide who should be able to create applications, manage credentials and view usage in Oxy Console.',
  },
  {
    key: 'audit',
    title: 'Auditability and usage reporting',
    description:
      'Identify which reports your team needs to reconcile costs by application and credential.',
  },
  {
    key: 'onboarding',
    title: 'Technical onboarding and evaluation',
    description:
      'Choose the requests, regions and performance targets you want to test before rollout.',
  },
];

/**
 * Deliberately explicit about what is NOT published.
 *
 * A visitor who came looking for a certification badge should leave knowing why
 * there is not one, rather than assuming the page forgot.
 */
export const enterpriseUndefinedTerms = {
  heading: 'Support and compliance',
  body: 'Support levels, service agreements and compliance requirements vary by contract. Ask which terms and supporting documents apply to your deployment.',
};

export interface EnterpriseService {
  key: string;
  name: string;
  description: string;
  availability: Availability;
  href: string;
  external?: boolean;
  /** Sales-form option to preselect. Omitted where sales is not the next step. */
  salesInterest?: InquiryInterest;
}

/**
 * The `/enterprise` hub's service cards.
 *
 * `/transparency/business` is a different page about a different question — how Oxy
 * itself makes money. This one is what Oxy sells to organizations, and the hub
 * says so out loud so the two do not get merged again.
 */
export const enterpriseServices: EnterpriseService[] = [
  {
    key: 'ai',
    name: 'AI and inference',
    description:
      'Compare shared, managed and dedicated deployments for running models in your applications.',
    availability: 'private_preview',
    salesInterest: 'dedicated_inference',
    href: '/ai/enterprise',
  },
  {
    key: 'oxy-id',
    name: 'Oxy ID',
    description: 'Let people sign in to your app with the account they already use for Oxy.',
    availability: 'available',
    salesInterest: 'enterprise_platform',
    href: '/commons',
  },
  {
    key: 'platform',
    name: 'Platform and SDKs',
    description: 'Use the REST API or start with an SDK for TypeScript, React or React Native.',
    availability: 'available',
    salesInterest: 'enterprise_platform',
    href: '/developers',
  },
  {
    key: 'peable',
    name: 'Peable',
    description: 'Peable is developing payments for Oxy apps. Deposits are not open yet.',
    availability: 'coming_soon',
    href: '/peable',
  },
];

export const enterpriseHubIntro = {
  heading: 'Oxy for organizations',
  body: 'Use Oxy apps to plan a project with your team. Build your own tools with Oxy ID and the same SDKs our apps use.',
  businessLinkLabel: 'How our business works',
  businessLinkHref: '/transparency/business',
};
