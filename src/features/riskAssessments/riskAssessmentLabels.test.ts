import { afterEach, describe, expect, it, vi } from 'vitest';
import { formatAssessmentDate } from './riskAssessmentLabels';

afterEach(() => vi.unstubAllEnvs());

describe('formatAssessmentDate', () => {
  it.each(['Pacific/Kiritimati', 'UTC', 'Etc/GMT+12'])('shows the chosen day in %s', (zone) => {
    vi.stubEnv('TZ', zone);
    expect(formatAssessmentDate('2026-12-30T12:00:00Z', 'short')).toMatch(/30/);
  });
});
