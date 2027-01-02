import { afterAll, beforeAll, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { ProviderNotFoundError } from '@wagmi/core';
import { FAIRCOIN_WAGMI_CONFIG } from '../src/lib/wagmi-config';
import { walletStubs } from './wallet-dist-guard';
import {
  NO_BROWSER_WALLET_MESSAGE,
  describeConnectError,
} from '../src/components/faircoin/unwrap/connect-error';

test('a missing browser wallet never shows wagmi internals', () => {
  const error = new ProviderNotFoundError();
  expect(error.message).toContain('Version:');
  expect(describeConnectError(error)).toBe(NO_BROWSER_WALLET_MESSAGE);
  expect(describeConnectError(new Error('Provider not found.'))).toBe(NO_BROWSER_WALLET_MESSAGE);
});

test('a rejected connection reads as a cancellation', () => {
  expect(describeConnectError(new Error('User rejected the request.'))).toBe(
    'You cancelled the connection in your wallet.',
  );
});

test('other errors keep their first line and lose the library version', () => {
  expect(describeConnectError(new Error('Chain mismatch.\n\nVersion: viem@2.0.0'))).toBe(
    'Chain mismatch.',
  );
  expect(describeConnectError(new Error('Version: @wagmi/core@3.6.1'))).toBe(
    'Could not connect to your wallet. Try again or pick another wallet.',
  );
  expect(describeConnectError(new Error(''))).toBe(
    'Could not connect to your wallet. Try again or pick another wallet.',
  );
});

// `@wagmi/connectors` loads each wallet SDK with a dynamic import and lists the
// SDKs as *optional* peers, so a missing one installs and type-checks fine, and
// the production build replaces it with a chunk that throws when the wallet is
// picked ("Cannot destructure property 'createCoinbaseWalletSDK' ..."). Every
// SDK a configured connector loads must therefore be a direct dependency.
const SDK_OF_CONNECTOR: Readonly<Record<string, string>> = {
  coinbaseWalletSDK: '@coinbase/wallet-sdk',
  walletConnect: '@walletconnect/ethereum-provider',
  baseAccount: '@base-org/account',
  metaMaskSDK: '@metamask/connect-evm',
};

test('every wallet SDK a configured connector loads is a declared dependency', () => {
  const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  const declared = { ...manifest.dependencies, ...manifest.devDependencies };
  const needed = FAIRCOIN_WAGMI_CONFIG.connectors
    .map((connector) => SDK_OF_CONNECTOR[connector.id])
    .filter((name): name is string => Boolean(name));
  expect(needed).toContain('@coinbase/wallet-sdk');
  for (const name of needed) expect(declared[name]).toBeDefined();
});

// The Coinbase SDK writes to `localStorage` while it is created.
const storage = new Map<string, string>();
const hadStorage = 'localStorage' in globalThis;
beforeAll(() => {
  if (hadStorage) return;
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => void storage.set(key, value),
      removeItem: (key: string) => void storage.delete(key),
    },
  });
});
afterAll(() => {
  if (!hadStorage) Reflect.deleteProperty(globalThis, 'localStorage');
});

test('choosing Coinbase Wallet loads its SDK and yields an EIP-1193 provider', async () => {
  const connector = FAIRCOIN_WAGMI_CONFIG.connectors.find((c) => c.id === 'coinbaseWalletSDK');
  expect(connector).toBeDefined();
  const provider = (await connector?.getProvider()) as { request?: unknown };
  expect(typeof provider.request).toBe('function');
});

test('the build guard flags a wallet SDK stub and ignores other packages', () => {
  // The chunk production served while @coinbase/wallet-sdk was not installed.
  const coinbase =
    'var e={};throw Error(`Could not resolve "@coinbase/wallet-sdk" imported by "@wagmi/connectors". Is it installed?`);export{e as default};';
  expect(walletStubs(coinbase)).toEqual([['@coinbase/wallet-sdk', '@wagmi/connectors']]);
  const bloom =
    'Error(`Could not resolve "expo-video" imported by "@oxy.so/bloom". Is it installed?`)';
  expect(walletStubs(bloom)).toEqual([]);
});
