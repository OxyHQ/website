/**
 * Editorial copy for `/ai/inference` — the service page a technical evaluator
 * reads before deciding whether to ask for access.
 *
 * Every capability below carries its own availability rather than the page
 * carrying one, because "supports vision" and "will support vision" are
 * different answers to the question the reader came with, and a section-level
 * badge cannot tell them apart.
 */
import type { Availability } from '../../lib/ai/availability';

export interface SurfaceCapability {
  key: string;
  title: string;
  description: string;
  availability: Availability;
}

/** Modalities and API features, each with the state the site can defend. */
export const inferenceCapabilities: SurfaceCapability[] = [
  {
    key: 'text',
    title: 'Text generation',
    description: 'Send a conversation or a text prompt and receive a completion.',
    availability: 'private_preview',
  },
  {
    key: 'streaming',
    title: 'Streaming and cancellation',
    description:
      'Read tokens as they arrive. If you cancel, you pay for the output generated up to that point.',
    availability: 'private_preview',
  },
  {
    key: 'tools',
    title: 'Tools and function calling',
    description: 'Define the tools your application can call using the OpenAI format.',
    availability: 'private_preview',
  },
  {
    key: 'structured',
    title: 'Structured output',
    description: 'Ask compatible models to return JSON that follows your schema.',
    availability: 'private_preview',
  },
  {
    key: 'vision',
    title: 'Vision',
    description: 'Send images alongside text to a model that can interpret both.',
    availability: 'coming_soon',
  },
  {
    key: 'audio',
    title: 'Audio',
    description: 'Audio input and output.',
    availability: 'coming_soon',
  },
  {
    key: 'images',
    title: 'Image generation',
    description: 'Image output models.',
    availability: 'coming_soon',
  },
  {
    key: 'embeddings',
    title: 'Embeddings and reranking',
    description: 'Vector embeddings and reranking endpoints.',
    availability: 'coming_soon',
  },
  {
    key: 'batch',
    title: 'Batches',
    description: 'Send a group of requests for asynchronous processing.',
    availability: 'coming_soon',
  },
];

export interface ConceptEntry {
  term: string;
  definition: string;
}

/**
 * The vocabulary the API and the catalogue share.
 *
 * These six distinctions are the ones that break integrations when they blur:
 * pinning a model instead of a revision, or treating a routing profile as a
 * model, changes behaviour without changing the request.
 */
export const inferenceConcepts: ConceptEntry[] = [
  {
    term: 'Model',
    definition:
      'Use publisher/model as the ID in a request. The ID stays the same across deployments.',
  },
  {
    term: 'Revision',
    definition:
      'A specific version of a model. Pin a revision to keep using the same version as new ones are released.',
  },
  {
    term: 'Serving provider',
    definition:
      'The organization that runs the model for your request. Several providers can serve the same model.',
  },
  {
    term: 'Deployment',
    definition:
      'One provider serving one model in one region under one policy. Regions, retention and price can all differ between deployments of the same model.',
  },
  {
    term: 'Routing profile',
    definition: 'A rule for choosing among models based on cost, response time or throughput.',
  },
  {
    term: 'Usage receipt',
    definition:
      'A record of the request ID, the model and deployment used, the units consumed and the cost.',
  },
];

export interface OperationalTopic {
  title: string;
  body: string;
}

export const operationalTopics: OperationalTopic[] = [
  {
    title: 'Errors, retries and rate limits',
    body: 'Check the error code and request ID before retrying. Each credential has its own rate limits, which you can see in the response.',
  },
  {
    title: 'Scopes and credential environments',
    body: 'A credential only works for the application and permissions you assign to it. Use separate credentials for development and production.',
  },
  {
    title: 'Same-model and cross-model fallback',
    body: 'Planned fallback options include retrying on another deployment of the same model. Switching to a different model would require permission from your application.',
  },
  {
    title: 'Bring your own key',
    body: 'We plan to support provider credentials for teams that already have a contract with a provider.',
  },
];

/** The account → application → credential → call path, as the reader walks it. */
export const gettingStartedSteps: ReadonlyArray<{ title: string; body: string }> = [
  {
    title: 'Sign in to Oxy',
    body: 'Open Oxy Console and choose the organization responsible for billing.',
  },
  {
    title: 'Create an application',
    body: 'Use a separate application for each integration to keep usage and limits distinct.',
  },
  {
    title: 'Issue a credential',
    body: 'Create a key for this application in Oxy Console. Store it in your environment.',
  },
  {
    title: 'Send a request',
    body: 'Set the base URL in your client and send the model ID with your first request.',
  },
];

export const modelIdParts = [
  {
    key: 'publisher',
    separator: '',
    color: 'var(--chart-5)',
    description: 'The publisher releases the model. A different provider can run it for you.',
  },
  {
    key: 'model',
    separator: '/',
    color: 'var(--primary)',
    description: 'Use the publisher and model name together as the model ID in your request.',
  },
  {
    key: 'revision',
    separator: '@',
    color: 'var(--chart-6)',
    description: 'Add a published revision to keep using a specific version of the model.',
  },
] as const;
