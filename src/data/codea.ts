import { ctaIntentFor } from '../lib/ai/availability';
import { aiServices } from './ai/taxonomy';

const codea = aiServices.find((service) => service.key === 'codea');
export const canInstallCodea = codea && ctaIntentFor(codea.availability) === 'start_building';

// Product and installation references: OxyHQ/Codea, packages/vscode and packages/cli.
export const CODEA_SOURCE = 'https://github.com/OxyHQ/Codea';
export const CODEA_MARKETPLACE =
  'https://marketplace.visualstudio.com/items?itemName=oxy.alia-codea';

export const CODEA_SEO = {
  title: 'Codea, Alia’s coding assistant',
  description:
    'Ask Alia about your code, get inline suggestions in VS Code and work on changes from the terminal with Codea.',
  canonicalPath: '/codea',
};

export const CODEA_EXTENSION_SEO = {
  title: 'Codea for VS Code',
  description:
    'Use Codea to chat with Alia beside your files, get inline completions and draft commit messages in Visual Studio Code.',
  canonicalPath: '/codea/extension',
};
