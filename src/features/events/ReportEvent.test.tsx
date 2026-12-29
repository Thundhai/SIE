import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../services/api/errors';
import { type EventDetailResponse, getEvent, listEvents, reportEvent } from '../../services/api/events';
import { listSites } from '../../services/api/sites';
import { AuthProviderStub } from '../../test/authTestUtils';
import { EventDetailPage } from './EventDetailPage';
import { EventsPage } from './EventsPage';

vi.mock('../../services/api/events', () => ({ listEvents: vi.fn(), getEvent: vi.fn(), reportEvent: vi.fn() }));
vi.mock('../../services/api/sites', () => ({ listSites: vi.fn() }));
vi.mock('../actions/RelatedActionSection', () => ({ RelatedActionSection: () => null }));

const STORED = {
  id: 'evt-9',
  organization_id: 'org-1',
  event_time: '2026-06-01T09:00:00Z',
  event_type: 'NEAR_MISS',
  event_subtype: null,
  site_id: null,
  site_name: null,
  status: 'OPEN',
  severity: null,
  potential_severity: 'HIGH',
  description: 'A pallet slipped.',
  location: 'Loading bay 2',
  provenance: { source_system: 'SIE', source_record_id: 'ref-9', ingestion_time: '2026-06-01T09:01:00Z' },
} as unknown as EventDetailResponse;

function site(id: string, name: string) {
  return { id, name } as Awaited<ReturnType<typeof listSites>>[number];
}

interface Setup {
  path?: string;
  permissions?: string[];
  signedIn?: boolean;
  organizationId?: string;
}

function renderEvents(setup: Setup = {}) {
  return render(tree(setup));
}

function tree({
  path = '/events',
  permissions = ['safety_data:read', 'safety_data:write'],
  signedIn = true,
  organizationId = 'org-1',
}: Setup) {
  return (
    <AuthProviderStub
      value={{
        isAuthenticated: signedIn,
        organization: signedIn ? { id: organizationId, name: 'Acme' } : null,
        hasPermission: (permission) => permissions.includes(permission),
      }}
    >
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="events" element={<EventsPage />} />
          <Route path="events/:eventId" element={<EventDetailPage />} />
        </Routes>
      </MemoryRouter>
    </AuthProviderStub>
  );
}

async function openAndFill(description = 'A pallet slipped.') {
  await userEvent.click(screen.getByRole('button', { name: 'Report an event' }));
  const dialog = within(screen.getByRole('dialog', { name: 'Report an event' }));
  await userEvent.click(dialog.getByRole('radio', { name: 'Near miss' }));
  await userEvent.type(dialog.getByLabelText('What happened?'), description);
  return dialog;
}

describe('Report an event', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(listEvents).mockResolvedValue({ items: [], total: 0, page: 1, page_size: 10 });
    vi.mocked(listSites).mockResolvedValue([site('site-1', 'North Yard'), site('site-2', 'South Yard')]);
    vi.mocked(getEvent).mockResolvedValue(STORED);
  });

  it('is offered only to people who may write safety data, and never over example data', async () => {
    const viewer = renderEvents({ path: '/events?report=1', permissions: ['safety_data:read'] });
    expect(screen.queryByRole('button', { name: 'Report an event' })).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    viewer.unmount();

    renderEvents({ signedIn: false });
    expect(screen.queryByRole('button', { name: 'Report an event' })).not.toBeInTheDocument();
  });

  it('opens straight from a link', async () => {
    renderEvents({ path: '/events?report=1' });
    expect(await screen.findByRole('dialog', { name: 'Report an event' })).toBeInTheDocument();
  });

  it('says what is missing next to each question and sends nothing', async () => {
    renderEvents({ path: '/events?report=1' });
    await userEvent.click(await screen.findByRole('button', { name: 'Send report' }));

    expect(screen.getByText('Choose what you are reporting.')).toBeInTheDocument();
    expect(screen.getByLabelText('What happened?')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(reportEvent).not.toHaveBeenCalled();
  });

  it('sends the answers, then shows the recorded event with a thank-you', async () => {
    vi.mocked(reportEvent).mockResolvedValue(STORED);
    renderEvents();
    const dialog = await openAndFill();
    await userEvent.selectOptions(dialog.getByLabelText(/Category/), 'DROPPED_OBJECT');
    await userEvent.selectOptions(dialog.getByLabelText(/How serious could it have been/), 'HIGH');
    await userEvent.selectOptions(await dialog.findByLabelText(/^Site/), 'site-2');
    await userEvent.type(dialog.getByLabelText(/Where exactly/), 'Loading bay 2');
    await userEvent.click(dialog.getByRole('button', { name: 'Send report' }));

    expect(await screen.findByText('Your report has been recorded. Thank you.')).toBeInTheDocument();
    expect(reportEvent).toHaveBeenCalledWith(
      'org-1',
      expect.objectContaining({
        event_type: 'NEAR_MISS',
        category: 'DROPPED_OBJECT',
        potential_severity: 'HIGH',
        severity: undefined,
        site_id: 'site-2',
        location: 'Loading bay 2',
        description: 'A pallet slipped.',
      }),
      expect.any(String),
    );
    expect(await screen.findByText('Potential severity')).toBeInTheDocument();
    expect(screen.getByText('SIE')).toBeInTheDocument();
    expect(screen.getByText(/Loading bay 2/)).toBeInTheDocument();
  });

  it('keeps the report after a lost connection, and reuses its key only while it is unchanged', async () => {
    vi.mocked(reportEvent).mockRejectedValue(new ApiError('Could not reach the SIE API', { status: 0 }));
    renderEvents();
    const dialog = await openAndFill();
    const send = () => userEvent.click(dialog.getByRole('button', { name: 'Send report' }));
    await send();
    expect(await dialog.findByRole('alert')).toHaveTextContent('Your report is still here');
    expect(dialog.getByLabelText('What happened?')).toHaveValue('A pallet slipped.');

    await send();
    await userEvent.type(dialog.getByLabelText('What happened?'), ' Nobody was hurt.');
    await send();
    await waitFor(() => expect(reportEvent).toHaveBeenCalledTimes(3));
    const keys = vi.mocked(reportEvent).mock.calls.map((call) => call[2]);
    expect(keys[1]).toBe(keys[0]);
    expect(keys[2]).not.toBe(keys[0]);
  });

  it('keeps a half-written report when the form is closed and opened again', async () => {
    renderEvents();
    await openAndFill('Half a sent');
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Report an event' }));
    expect(screen.getByLabelText('What happened?')).toHaveValue('Half a sent');
  });

  it('does not carry a half-written report into another organization', async () => {
    const view = renderEvents();
    await openAndFill('About Acme');
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    view.rerender(tree({ organizationId: 'org-2' }));
    await userEvent.click(screen.getByRole('button', { name: 'Report an event' }));
    expect(screen.getByLabelText('What happened?')).toHaveValue('');
  });

  it('fills in the site when there is only one, and still works when sites cannot be listed', async () => {
    vi.mocked(listSites).mockResolvedValue([site('site-1', 'North Yard')]);
    const only = renderEvents({ path: '/events?report=1' });
    await waitFor(() => expect(screen.getByLabelText('Site (optional)')).toHaveValue('site-1'));
    only.unmount();

    vi.mocked(listSites).mockResolvedValueOnce([]).mockRejectedValue(new ApiError('Nope', { status: 500 }));
    vi.mocked(reportEvent).mockResolvedValue(STORED);
    renderEvents();
    const dialog = await openAndFill();
    await userEvent.click(dialog.getByRole('button', { name: 'Send report' }));
    expect(await screen.findByText('Your report has been recorded. Thank you.')).toBeInTheDocument();
  });
});
