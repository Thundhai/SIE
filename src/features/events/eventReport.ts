import type { SelectOption } from '../../components/ui/Select';
import type { ReportEventInput, ReportEventType, ReportSeverity } from '../../types/events';

/**
 * The choices the "Report an event" form offers. The values are the
 * backend's own (`backend/app/schemas/events.py::REPORT_CATEGORIES`); only
 * the wording is decided here.
 */

export const REPORT_TYPES: { value: ReportEventType; label: string; description: string }[] = [
  { value: 'INCIDENT', label: 'Incident', description: 'Someone was hurt, or something was damaged or released.' },
  { value: 'NEAR_MISS', label: 'Near miss', description: 'It could have caused harm, but this time it didn’t.' },
  { value: 'OBSERVATION', label: 'Observation', description: 'Something unsafe, or something done well.' },
];

const SHARED_CATEGORIES: SelectOption[] = [
  { value: 'DROPPED_OBJECT', label: 'Dropped or falling object' },
  { value: 'SLIP_TRIP_FALL', label: 'Slip, trip or fall' },
  { value: 'FALL_FROM_HEIGHT', label: 'Fall from height' },
  { value: 'FIRE', label: 'Fire or explosion' },
  { value: 'SPILL_OR_RELEASE', label: 'Spill, leak or release' },
];

export const REPORT_CATEGORY_OPTIONS: Record<ReportEventType, SelectOption[]> = {
  INCIDENT: [
    { value: 'INJURY', label: 'Injury or illness' },
    { value: 'VEHICLE_INCIDENT', label: 'Vehicle or mobile equipment' },
    { value: 'PROPERTY_DAMAGE', label: 'Property or equipment damage' },
    ...SHARED_CATEGORIES,
  ],
  NEAR_MISS: [{ value: 'VEHICLE_NEAR_MISS', label: 'Vehicle or mobile equipment' }, ...SHARED_CATEGORIES],
  OBSERVATION: [
    { value: 'UNSAFE_ACT', label: 'Unsafe behavior' },
    { value: 'UNSAFE_CONDITION', label: 'Unsafe condition' },
    { value: 'POSITIVE_OBSERVATION', label: 'Good practice' },
  ],
};

export const REPORT_SEVERITY_OPTIONS: { value: ReportSeverity; label: string }[] = [
  { value: 'LOW', label: 'Low — little or no harm' },
  { value: 'MEDIUM', label: 'Medium — first aid or minor damage' },
  { value: 'HIGH', label: 'High — serious injury or major damage' },
  { value: 'CRITICAL', label: 'Critical — life-changing injury or death' },
];

/** An incident has an outcome; anything else only has one it could have had. */
export function severityQuestion(type: ReportEventType, category: string): string | null {
  if (category === 'POSITIVE_OBSERVATION') return null;
  return type === 'INCIDENT' ? 'How serious was it?' : 'How serious could it have been?';
}

export interface ReportFormValues {
  type: ReportEventType | '';
  category: string;
  /** `<input type="datetime-local">` value, in the reporter's own time zone. */
  when: string;
  siteId: string;
  location: string;
  description: string;
  severity: ReportSeverity | '';
}

export type ReportFormErrors = Partial<Record<'type' | 'when' | 'description', string>>;

/** A `Date` as the `yyyy-MM-ddTHH:mm` a `datetime-local` input needs, in local time. */
export function toLocalInputValue(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function emptyReport(now = new Date()): ReportFormValues {
  return { type: '', category: '', when: toLocalInputValue(now), siteId: '', location: '', description: '', severity: '' };
}

export function validateReport(values: ReportFormValues, now = new Date()): ReportFormErrors {
  const errors: ReportFormErrors = {};
  if (!values.type) errors.type = 'Choose what you are reporting.';
  const when = new Date(values.when);
  if (Number.isNaN(when.getTime())) errors.when = 'Enter the date and time it happened.';
  else if (when > now) errors.when = 'This is in the future. Enter when it happened.';
  if (!values.description.trim()) errors.description = 'Say what happened, in a sentence or two.';
  return errors;
}

/** Call only with values that `validateReport` accepted. */
export function toReportInput(values: ReportFormValues): ReportEventInput {
  const type = values.type as ReportEventType;
  const severity = severityQuestion(type, values.category) && values.severity ? values.severity : undefined;
  return {
    type,
    category: values.category || undefined,
    occurredAt: new Date(values.when).toISOString(),
    siteId: values.siteId || undefined,
    location: values.location.trim() || undefined,
    description: values.description.trim(),
    severity: type === 'INCIDENT' ? severity : undefined,
    potentialSeverity: type === 'INCIDENT' ? undefined : severity,
  };
}
