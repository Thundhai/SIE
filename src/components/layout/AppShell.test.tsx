import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AuthContext } from '../../auth/AuthContext';
import { OrganizationSwitchProvider } from '../../auth/OrganizationSwitchProvider';
import type { AuthContextValue } from '../../auth/types';
import { AppShell } from './AppShell';

const AUTHENTICATED_VALUE: AuthContextValue = {
  isAuthenticated: true,
  isDevIdentity: true,
  user: { id: 'u1', name: 'Frontend Dev', email: 'dev@example.com' },
  organization: { id: 'org1', name: 'SIE Test Organization' },
  memberships: [{ organizationId: 'org1', organizationName: 'SIE Test Organization', role: 'ORG_ADMIN' }],
  // SIE Milestone G3-2: Sidebar now hides a nav item whose permission
  // is missing -- this test's own purpose is "every item renders as a
  // real link for an authorized user", so this stub grants all of them,
  // mirroring an ORG_ADMIN (whose real ROLE_PERMISSIONS set is exactly
  // "every permission").
  permissions: [],
  hasPermission: () => true,
};

function renderShell(initialPath = '/') {
  return render(
    <AuthContext.Provider value={AUTHENTICATED_VALUE}>
      <OrganizationSwitchProvider>
        <MemoryRouter initialEntries={[initialPath]}>
          <Routes>
            <Route element={<AppShell />}>
              <Route index element={<h1>Home content</h1>} />
              <Route path="events" element={<h1>Events content</h1>} />
              <Route path="intelligence" element={<h1>Intelligence content</h1>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </OrganizationSwitchProvider>
    </AuthContext.Provider>,
  );
}

describe('AppShell', () => {
  it('renders Home, Events, Actions, Risk Assessments, Intelligence, Knowledge, Reports, and Administration as real navigable links', () => {
    renderShell();
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: 'Events' })).toHaveAttribute('href', '/events');
    expect(screen.getByRole('link', { name: 'Actions' })).toHaveAttribute('href', '/actions');
    expect(screen.getByRole('link', { name: 'Risk Assessments' })).toHaveAttribute('href', '/risk-assessments');
    expect(screen.getByRole('link', { name: 'Intelligence' })).toHaveAttribute('href', '/intelligence');
    expect(screen.getByRole('link', { name: 'Knowledge' })).toHaveAttribute('href', '/knowledge');
    expect(screen.getByRole('link', { name: 'Reports' })).toHaveAttribute('href', '/reports');
    expect(screen.getByRole('link', { name: 'Administration' })).toHaveAttribute('href', '/administration');
  });

  it('renders no disabled "Coming later" navigation items — every information-architecture item is a real route', () => {
    renderShell();
    expect(screen.queryByText('Coming later')).not.toBeInTheDocument();
  });

  it('gives the active Intelligence link the teal intelligence accent (SIE Milestone UI-DESIGN-01)', () => {
    renderShell('/intelligence');
    expect(screen.getByRole('link', { name: 'Intelligence' }).className).toMatch(/bg-teal-50/);
    expect(screen.getByRole('link', { name: 'Intelligence' }).className).not.toMatch(/bg-navy-50/);
  });

  it('gives other active links (e.g. Events) the navy structural accent, not teal — teal stays reserved for Intelligence (SIE Milestone UI-DESIGN-01)', () => {
    renderShell('/events');
    expect(screen.getByRole('link', { name: 'Events' }).className).toMatch(/bg-navy-50/);
    expect(screen.getByRole('link', { name: 'Events' }).className).not.toMatch(/bg-teal-50/);
  });

  it('navigating from Home to Events swaps the routed content without a full page reload', async () => {
    renderShell();
    expect(screen.getByText('Home content')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('link', { name: 'Events' }));
    expect(screen.getByText('Events content')).toBeInTheDocument();
  });

  it('opens the same navigation from the header menu button and closes it after a choice', async () => {
    renderShell();
    await userEvent.click(screen.getByRole('button', { name: 'Open menu' }));
    const menu = within(screen.getByRole('dialog', { name: 'Menu' }));
    expect(menu.getAllByRole('link')).toHaveLength(8);
    await userEvent.click(menu.getByRole('link', { name: 'Events' }));
    expect(screen.getByText('Events content')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('reads organization/user identity from AuthContext, never hardcoded', () => {
    renderShell();
    expect(screen.getByText('SIE Test Organization')).toBeInTheDocument();
    expect(screen.getByText('Frontend Dev')).toBeInTheDocument();
  });
});
