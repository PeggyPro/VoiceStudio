import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock('@/components/app-shell/workspace-header', () => ({
  WorkspaceHeader: ({ children }: { children: React.ReactNode }) => <header>{children}</header>,
}));
vi.mock('@/components/external-link', () => ({
  ExternalLink: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));
vi.mock('./pro-state', () => ({ PRO_ACTIVE: true }));

import { ProPage } from './pro-page';

afterEach(cleanup);

it('shows the activated state instead of the purchase plans', () => {
  render(<ProPage />);
  expect(screen.getByRole('heading', { level: 2, name: 'proPage.active_title' })).toBeVisible();
  expect(screen.getByText('proPage.active_body')).toBeVisible();
  expect(screen.queryByText('proPage.hero_title')).not.toBeInTheDocument();
  expect(screen.queryByRole('link', { name: /proPage.choose_yearly/ })).not.toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 2, name: 'proPage.features_heading' })).toBeVisible();
});
