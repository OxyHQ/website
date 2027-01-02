#!/usr/bin/env bun
/**
 * A wallet SDK the wallet stack loads lazily must be in the build, not a stub.
 *
 * `@wagmi/connectors` lists every wallet SDK as an *optional* peer and loads it
 * with a dynamic `import()`. When the SDK is not installed nothing fails at
 * install, type-check or build time: the bundler swaps it for a chunk that
 * throws `Could not resolve "<sdk>" imported by "@wagmi/connectors"`, and the
 * wallet picker on /unwrap breaks only when someone chooses that wallet
 * ("Cannot destructure property 'createCoinbaseWalletSDK' ...").
 *
 * Bloom and framer-motion ship stubs of their own optional peers, which are
 * harmless, so this looks only at what the wallet stack (wagmi, viem and the
 * wallet SDKs) failed to resolve. A stub appears in `dist/` only when something
 * in the app reaches it, so any hit is a wallet that would break for a visitor.
 *
 * Runs in `postbuild`, against the directory about to be deployed.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const WALLET_STACK =
  /^(?:wagmi|viem|ox|abitype|@wagmi\/[^/]+|@coinbase\/[^/]+|@walletconnect\/[^/]+)$/;
const UNRESOLVED = /Could not resolve "([^"]+)" imported by "([^"]+)"/g;

/** The `[dependency, importer]` pairs a chunk's stubs stand in for, wallet stack only. */
export function walletStubs(source: string): Array<[string, string]> {
  const found: Array<[string, string]> = [];
  for (const [, dependency = '', importer = ''] of source.matchAll(UNRESOLVED)) {
    if (WALLET_STACK.test(importer)) found.push([dependency, importer]);
  }
  return found;
}

function* chunks(dir: string): Generator<string> {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* chunks(file);
    else if (entry.name.endsWith('.js')) yield file;
  }
}

if (import.meta.main) {
  const assets = path.resolve(import.meta.dir, '..', 'dist', 'assets');
  if (!existsSync(assets))
    throw new Error('wallet-dist-guard: dist/assets is missing; build first');
  const problems: string[] = [];
  for (const file of chunks(assets)) {
    const source = readFileSync(file, 'utf8');
    for (const [dependency, importer] of walletStubs(source)) {
      problems.push(
        `${path.relative(assets, file)}: "${dependency}" (imported by ${importer}) was not installed`,
      );
    }
  }
  if (problems.length > 0) {
    throw new Error(
      `A wallet SDK is missing from the build, so choosing that wallet would fail:\n${problems.join('\n')}\nAdd it to package.json dependencies.`,
    );
  }
  console.log('wallet-dist-guard: no wallet SDK is missing from dist/assets');
}
