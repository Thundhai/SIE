import { type FormEvent, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { createSite, type Site } from '../../services/api/administration';
import { ApiError, isPermissionDeniedError } from '../../services/api/errors';

function refusalText(error: unknown): string {
  if (error instanceof ApiError && error.isNetworkError) {
    return 'Could not reach SIE. Check your connection, then check the list before adding the site again.';
  }
  if (isPermissionDeniedError(error)) return 'You don’t have permission to add sites in this organization.';
  return error instanceof Error ? error.message : 'Could not add this site.';
}

/** Administration → Sites → Add a site. Only the name is required. */
export function AddSiteForm({ organizationId, onAdded }: { organizationId: string; onAdded: (site: Site) => void }) {
  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [country, setCountry] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [added, setAdded] = useState<string | null>(null);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (submitting || !name.trim()) return;
    setSubmitting(true);
    setError(null);
    setAdded(null);
    try {
      const site = await createSite(organizationId, {
        name: name.trim(),
        ...(location.trim() ? { location: location.trim() } : {}),
        ...(country.trim() ? { country: country.trim() } : {}),
      });
      setAdded(site.name);
      setName('');
      setLocation('');
      onAdded(site);
    } catch (caught) {
      setError(refusalText(caught));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mt-4 border-t border-border pt-4">
      <form
        onSubmit={onSubmit}
        className="grid gap-3 sm:grid-cols-[2fr_2fr_1fr_auto] sm:items-end"
        aria-label="Add a site"
      >
        <Input
          label="New site name"
          required
          value={name}
          maxLength={255}
          onChange={(e) => setName(e.target.value)}
          autoComplete="off"
          className="text-base sm:text-sm"
        />
        <Input
          label="Location (optional)"
          value={location}
          maxLength={255}
          onChange={(e) => setLocation(e.target.value)}
          autoComplete="off"
          className="text-base sm:text-sm"
        />
        <Input
          label="Country (optional)"
          value={country}
          maxLength={255}
          onChange={(e) => setCountry(e.target.value)}
          autoComplete="off"
          className="text-base sm:text-sm"
        />
        <Button type="submit" variant="primary" disabled={submitting || !name.trim()}>
          {submitting ? 'Adding…' : 'Add site'}
        </Button>
      </form>
      {error && (
        <p role="alert" className="mt-3 text-sm text-critical">
          {error}
        </p>
      )}
      {added && (
        <p role="status" className="mt-3 text-sm text-text-secondary">
          {added} was added. It can now be chosen on events, actions and other records.
        </p>
      )}
    </div>
  );
}
