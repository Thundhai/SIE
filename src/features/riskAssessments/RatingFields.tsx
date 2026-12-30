import { Select } from '../../components/ui/Select';
import { FIELD_CLASS } from './formErrors';
import { CONSEQUENCE_OPTIONS, LIKELIHOOD_OPTIONS } from './riskAssessmentLabels';

export interface Rating {
  likelihood: string;
  consequence: string;
}

/** Both or neither, as the backend requires. */
export function ratingError(rating: Rating): string | undefined {
  return Boolean(rating.likelihood) === Boolean(rating.consequence) ? undefined : 'Choose both, or leave both blank.';
}

export function RatingFields({
  value,
  onChange,
  blankLabel,
  errorText,
}: {
  value: Rating;
  onChange: (rating: Rating) => void;
  /** Omit when a rating is required or already recorded: it cannot be removed. */
  blankLabel?: string;
  errorText?: string;
}) {
  const blank = blankLabel || !value.likelihood || !value.consequence ? [{ value: '', label: blankLabel ?? 'Choose one' }] : [];
  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Select
          label="How likely is it?"
          value={value.likelihood}
          onChange={(event) => onChange({ ...value, likelihood: event.target.value })}
          options={[...blank, ...LIKELIHOOD_OPTIONS]}
          className={FIELD_CLASS}
        />
        <Select
          label="How bad could it be?"
          value={value.consequence}
          onChange={(event) => onChange({ ...value, consequence: event.target.value })}
          options={[...blank, ...CONSEQUENCE_OPTIONS]}
          className={FIELD_CLASS}
        />
      </div>
      {errorText && <p className="mt-1 text-xs text-critical">{errorText}</p>}
    </div>
  );
}
