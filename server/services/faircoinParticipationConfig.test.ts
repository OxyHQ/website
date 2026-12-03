import { expect, test } from 'bun:test';
import { readFaircoinParticipationConfig } from './faircoinParticipationConfig.js';

test('the committed settings are a valid, approved configuration', () => {
  expect(readFaircoinParticipationConfig()).toMatchObject({ enabled: true });
});

test('intake stays closed unless explicitly enabled with review and privacy ownership', () => {
  const valid = {
    enabled: true,
    reviewer: 'Assigned reviewer',
    retentionDays: 90,
    privacyContact: 'privacy@example.test',
  };
  expect(readFaircoinParticipationConfig({ ...valid, enabled: false })).toEqual({ enabled: false });
  expect(readFaircoinParticipationConfig(valid)).toMatchObject({
    enabled: true,
    retentionDays: 90,
  });
  for (const value of [0, 366, 1.5, Number.NaN]) {
    expect(() => readFaircoinParticipationConfig({ ...valid, retentionDays: value })).toThrow();
  }
  for (const field of ['reviewer', 'privacyContact'] as const) {
    expect(() => readFaircoinParticipationConfig({ ...valid, [field]: '' })).toThrow();
  }
});
