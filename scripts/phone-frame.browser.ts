import assert from 'node:assert/strict';
import type { Locator } from 'playwright';

/** Check untransformed layout so this also works during the rotated Wallet intro. */
export async function checkPhoneFrame(phone: Locator) {
  const layout = await phone.evaluate(async (root: HTMLElement) => {
    const frame = root.querySelector<HTMLImageElement>(':scope > .phone-bezel');
    const screen = root.querySelector<HTMLElement>(':scope > .phone-screen');
    const status = screen?.querySelector<HTMLElement>(':scope > .phone-status');
    if (!frame || !screen || !status) throw new Error('Missing phone frame, screen or status');
    await frame.decode();
    const x = frame.naturalWidth / root.offsetWidth;
    const y = frame.naturalHeight / root.offsetHeight;
    return {
      distortion: Math.abs(x / y - 1),
      left: screen.offsetLeft * x,
      top: screen.offsetTop * y,
      right: (screen.offsetLeft + screen.offsetWidth) * x,
      bottom: (screen.offsetTop + screen.offsetHeight) * y,
      contentTop: (screen.offsetTop + status.offsetHeight) * y,
    };
  });
  assert(layout.distortion < 0.015, 'bezel proportions match the source artwork');
  // Tolerate layout rounding even for the small QR preview.
  assert(
    Math.abs(layout.left - 26) < 5 && Math.abs(layout.right - 477) < 6,
    'display follows the side rails',
  );
  assert(
    Math.abs(layout.top - 22) < 5 && Math.abs(layout.bottom - 998) < 7,
    'display follows both end caps',
  );
  assert(layout.contentTop >= 80, 'camera must clear the app content');
}
