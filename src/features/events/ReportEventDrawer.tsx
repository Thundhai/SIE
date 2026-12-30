import { type FormEvent, useEffect, useRef, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Drawer } from '../../components/ui/Drawer';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Textarea } from '../../components/ui/Textarea';
import { cn } from '../../lib/cn';
import { ApiError, isPermissionDeniedError } from '../../services/api/errors';
import type { ReportSeverity, SafetyEventDetail } from '../../types/events';
import {
  REPORT_CATEGORY_OPTIONS,
  REPORT_SEVERITY_OPTIONS,
  REPORT_TYPES,
  type ReportFormErrors,
  type ReportFormValues,
  emptyReport,
  severityQuestion,
  toLocalInputValue,
  toReportInput,
  validateReport,
} from './eventReport';
import type { SiteOption } from './eventRepository';
import { useEventRepository } from './useEventRepository';

export interface ReportEventDrawerProps {
  isOpen: boolean;
  /** Keep this stable (`useCallback`): the drawer takes focus again when it changes. */
  onClose: () => void;
  onReported: (event: SafetyEventDetail) => void;
}

/** 16px on a phone: iOS zooms the page when a smaller field takes focus. */
const FIELD_CLASS = 'text-base sm:text-sm';

function submitErrorText(error: unknown): string {
  if (error instanceof ApiError && error.isNetworkError) {
    return 'Could not reach SIE. Your report is still here — check your connection and send it again.';
  }
  if (isPermissionDeniedError(error)) return 'You don’t have permission to report events in this organization.';
  return error instanceof Error ? error.message : 'Could not send this report.';
}

/**
 * "Report an event" — for a person on site, often on a phone: three required
 * answers (what kind, when, what happened) with the time already filled in,
 * and everything else optional. What was typed survives closing the drawer
 * and a failed send; it is cleared only once the report is accepted.
 */
export function ReportEventDrawer({ isOpen, onClose, onReported }: ReportEventDrawerProps) {
  const repository = useEventRepository();
  const [values, setValues] = useState<ReportFormValues>(() => emptyReport());
  const [errors, setErrors] = useState<ReportFormErrors>({});
  const [siteOptions, setSiteOptions] = useState<SiteOption[]>([]);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const whenTouched = useRef(false);
  // One key per distinct report: sending the same one again after a dropped
  // connection cannot create a second event, and a corrected one is not
  // refused as a conflict with the first.
  const attempt = useRef<{ body: string; key: string } | null>(null);

  function update(patch: Partial<ReportFormValues>) {
    setValues((current) => ({ ...current, ...patch }));
    setErrors((current) => {
      const next = { ...current };
      for (const field of Object.keys(patch)) delete next[field as keyof ReportFormErrors];
      return next;
    });
  }

  useEffect(() => {
    if (!isOpen) return;
    if (!whenTouched.current) setValues((current) => ({ ...current, when: toLocalInputValue(new Date()) }));
    let cancelled = false;
    repository
      .listSiteOptions()
      .then((options) => {
        if (cancelled) return;
        setSiteOptions(options);
        // Nothing to choose between: save a tap.
        if (options.length === 1) setValues((current) => (current.siteId ? current : { ...current, siteId: options[0].value }));
      })
      // The site is optional, so failing to list sites must not stop a report.
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [isOpen, repository]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (submitting) return;
    setSubmitError(null);
    const found = validateReport(values);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    const input = toReportInput(values);
    const body = JSON.stringify(input);
    if (attempt.current?.body !== body) attempt.current = { body, key: crypto.randomUUID() };

    setSubmitting(true);
    try {
      const reported = await repository.report(input, attempt.current.key);
      attempt.current = null;
      whenTouched.current = false;
      setValues(emptyReport());
      onReported(reported);
    } catch (error) {
      setSubmitError(submitErrorText(error));
    } finally {
      setSubmitting(false);
    }
  }

  const question = values.type ? severityQuestion(values.type, values.category) : null;
  const hasErrors = Object.keys(errors).length > 0;

  return (
    <Drawer isOpen={isOpen} onClose={onClose} title="Report an event">
      <form className="flex flex-col gap-5" onSubmit={handleSubmit} noValidate>
        <fieldset aria-describedby={errors.type ? 'report-type-error' : undefined}>
          <legend className="text-xs font-medium text-text-secondary">What are you reporting?</legend>
          <div className="mt-1.5 flex flex-col gap-2">
            {REPORT_TYPES.map((type) => (
              <label
                key={type.value}
                className={cn(
                  'flex cursor-pointer items-start gap-3 rounded-md border px-3 py-3',
                  'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-teal-600',
                  values.type === type.value ? 'border-navy-800 bg-navy-50' : 'border-border-strong bg-surface hover:bg-surface-muted',
                )}
              >
                <input
                  type="radio"
                  name="report-type"
                  value={type.value}
                  checked={values.type === type.value}
                  onChange={() => update({ type: type.value, category: '' })}
                  className="mt-1 h-4 w-4 shrink-0 accent-navy-800 outline-none"
                  aria-label={type.label}
                  aria-describedby={`report-type-${type.value}`}
                />
                <span>
                  <span className="block text-sm font-medium text-text-primary">{type.label}</span>
                  <span id={`report-type-${type.value}`} className="block text-xs text-text-secondary">
                    {type.description}
                  </span>
                </span>
              </label>
            ))}
          </div>
          {errors.type && (
            <p id="report-type-error" className="mt-1 text-xs text-critical">
              {errors.type}
            </p>
          )}
        </fieldset>

        <Textarea
          label="What happened?"
          value={values.description}
          onChange={(event) => update({ description: event.target.value })}
          rows={5}
          maxLength={5000}
          helperText="Please leave out people’s names and medical details."
          errorText={errors.description}
          className={FIELD_CLASS}
        />

        <Input
          label="When did it happen?"
          type="datetime-local"
          value={values.when}
          max={toLocalInputValue(new Date())}
          onChange={(event) => {
            whenTouched.current = true;
            update({ when: event.target.value });
          }}
          errorText={errors.when}
          className={FIELD_CLASS}
        />

        {values.type && (
          <Select
            label="Category (optional)"
            value={values.category}
            onChange={(event) => update({ category: event.target.value })}
            options={[{ value: '', label: 'Something else, or not sure' }, ...REPORT_CATEGORY_OPTIONS[values.type]]}
            className={FIELD_CLASS}
          />
        )}

        {question && (
          <Select
            label={`${question} (optional)`}
            value={values.severity}
            onChange={(event) => update({ severity: event.target.value as ReportSeverity | '' })}
            options={[{ value: '', label: 'Not sure' }, ...REPORT_SEVERITY_OPTIONS]}
            className={FIELD_CLASS}
          />
        )}

        <Select
          label="Site (optional)"
          value={values.siteId}
          onChange={(event) => update({ siteId: event.target.value })}
          options={[{ value: '', label: 'Not at a listed site' }, ...siteOptions]}
          className={FIELD_CLASS}
        />

        <Input
          label="Where exactly? (optional)"
          value={values.location}
          onChange={(event) => update({ location: event.target.value })}
          maxLength={255}
          placeholder="For example: loading bay 2"
          className={FIELD_CLASS}
        />

        {(submitError || hasErrors) && (
          <p role="alert" className="text-sm text-critical">
            {submitError ?? 'Some answers are missing or need correcting. See above.'}
          </p>
        )}

        <div className="flex justify-end gap-2 border-t border-border pt-4">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? 'Sending…' : 'Send report'}
          </Button>
        </div>
      </form>
    </Drawer>
  );
}
