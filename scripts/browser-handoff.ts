import type { Page } from 'playwright';

/**
 * Wait until the mounted app has replaced the served view. Until then the
 * document holds the page twice — what the build rendered, and the app's still
 * hidden copy — so a gate about the app must not look before.
 */
export async function appMounted(page: Page): Promise<void> {
  await page.locator('[data-site-first-paint]').waitFor({ state: 'detached', timeout: 60_000 });
}
