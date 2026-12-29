import { describe, expect, it } from 'vitest';
import { REPORT_CATEGORY_OPTIONS, emptyReport, severityQuestion, toLocalInputValue, toReportInput, validateReport } from './eventReport';

const NOW = new Date(2026, 5, 1, 9, 5);

function filled(patch = {}) {
  return { ...emptyReport(NOW), type: 'NEAR_MISS' as const, description: ' A pallet slipped. ', ...patch };
}

describe('eventReport', () => {
  it('starts with the current local time, in the shape a datetime-local input needs', () => {
    expect(emptyReport(NOW).when).toBe('2026-06-01T09:05');
  });

  it('asks for a type, a time and a description, and nothing else', () => {
    expect(Object.keys(validateReport({ ...emptyReport(NOW), when: '' }, NOW)).sort()).toEqual(['description', 'type', 'when']);
    expect(validateReport(filled(), NOW)).toEqual({});
  });

  it('refuses a time in the future', () => {
    expect(validateReport(filled({ when: toLocalInputValue(new Date(2026, 5, 2)) }), NOW).when).toMatch(/future/);
  });

  it('sends the local time as an absolute time, trims text and leaves out what was not answered', () => {
    expect(toReportInput(filled({ location: '  ' }))).toEqual({
      type: 'NEAR_MISS',
      occurredAt: NOW.toISOString(),
      description: 'A pallet slipped.',
    });
  });

  it('records what an incident did, but only what anything else could have done', () => {
    expect(toReportInput({ ...filled(), type: 'INCIDENT', severity: 'HIGH' })).toMatchObject({ severity: 'HIGH' });
    const nearMiss = toReportInput(filled({ severity: 'HIGH' }));
    expect(nearMiss.potentialSeverity).toBe('HIGH');
    expect(nearMiss.severity).toBeUndefined();
  });

  it('never asks how bad a good practice was, nor sends an earlier answer to that question', () => {
    expect(severityQuestion('OBSERVATION', 'POSITIVE_OBSERVATION')).toBeNull();
    const input = toReportInput({ ...filled(), type: 'OBSERVATION', category: 'POSITIVE_OBSERVATION', severity: 'HIGH' });
    expect(input.potentialSeverity).toBeUndefined();
  });

  // Mirrors backend/app/schemas/events.py::REPORT_CATEGORIES, which refuses anything else.
  it('offers exactly the categories the backend accepts', () => {
    const values = (type: keyof typeof REPORT_CATEGORY_OPTIONS) => REPORT_CATEGORY_OPTIONS[type].map((o) => o.value).sort();
    const shared = ['DROPPED_OBJECT', 'FALL_FROM_HEIGHT', 'FIRE', 'SLIP_TRIP_FALL', 'SPILL_OR_RELEASE'];
    expect(values('INCIDENT')).toEqual([...shared, 'INJURY', 'PROPERTY_DAMAGE', 'VEHICLE_INCIDENT'].sort());
    expect(values('NEAR_MISS')).toEqual([...shared, 'VEHICLE_NEAR_MISS'].sort());
    expect(values('OBSERVATION')).toEqual(['POSITIVE_OBSERVATION', 'UNSAFE_ACT', 'UNSAFE_CONDITION']);
  });
});
