/**
 * Reanimated and the animated pages schedule work on the next frame, some of it
 * as soon as their modules load. A server draws no frames, so the build imports
 * this before any of them.
 */
globalThis.requestAnimationFrame ??= () => 0;
globalThis.cancelAnimationFrame ??= () => undefined;
