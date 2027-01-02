import { expect, test } from 'bun:test';
import { ProviderNotFoundError } from '@wagmi/core';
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
