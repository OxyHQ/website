import { publicAppListing } from '../../data/publicAppListing';
import type { ProductRecord } from '../../api/hooks';
import { technologiesNavFallbackItems } from '../../data/content';
import { BRAND_MARKS } from '../../data/brand-assets';

const menuEntries = new Map(technologiesNavFallbackItems.map((item) => [item.title, item]));

// Two spellings of the same category are still in the public catalogue.
export function canonicalCategory(key: string): string {
  return key === 'infraestructure' ? 'infrastructure' : key;
}

export function categoryKey(product: ProductRecord): string {
  const key =
    (typeof product.category === 'object' && product.category?.slug) || product.section || 'other';
  return canonicalCategory(key);
}

export function categoryLabel(product: ProductRecord): string {
  const category = product.category;
  return typeof category === 'object' ? (category?.label ?? '') : '';
}

export function previewIcon(product: ProductRecord): string | undefined {
  if (product.productId === 'gemies') return '/images/apps/gemies.png';
  if (product.productId === 'oxy-ai') return '/images/apps/oxy-ai.svg';
  if (product.productId === 'codea' || product.productId === 'codex-extension')
    return '/images/apps/codea.png';
  const mark = menuEntries.get(product.name)?.image;
  return BRAND_MARKS[product.productId] || (typeof mark === 'string' ? mark : undefined);
}

export function subtitle(product: ProductRecord) {
  return (
    product.tagline ||
    menuEntries.get(product.name)?.description ||
    product.description ||
    categoryLabel(product)
  );
}

// Keep legacy detail URLs working without listing one app twice.
export function catalogueEntries(products: ProductRecord[]) {
  const available = new Set(products.map((item) => item.productId));
  return products
    .filter(
      ({ productId }) =>
        !(productId === 'm' && available.has('moovo')) &&
        !(productId === 'pay' && available.has('peable')),
    )
    .map(publicAppListing);
}
