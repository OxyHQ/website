import type { ContourShape } from '../brand/ContourArt';

const covers: Record<string, { theme: string; shape: ContourShape }> = {
  '/transparency/manifesto': { theme: 'manifesto-theme', shape: 'bloom' },
  '/transparency/charter': { theme: 'build-theme', shape: 'book' },
  '/transparency/influence': { theme: 'company-theme', shape: 'ripple' },
  '/transparency/business': { theme: 'partners-faq-theme', shape: 'diamond' },
  '/transparency/approach': { theme: 'legal-resources-theme', shape: 'spark' },
  '/transparency/legal': { theme: 'transparency-resources-theme', shape: 'shield' },
};

// The gallery and the destination must always resolve the same palette.
export function documentDesign(path: string) {
  return covers[path.replace(/\/$/, '')];
}
