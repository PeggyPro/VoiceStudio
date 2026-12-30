import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock('@tanstack/react-router', () => ({
  Link: (props: { to: string; 'aria-label'?: string; 'data-pro-active'?: string }) => (
    <a
      href={props.to}
      aria-label={props['aria-label']}
      data-pro-active={props['data-pro-active']}
    />
  ),
}));
vi.mock('@/components/ui/tooltip', () => ({
  Tooltip: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  TooltipTrigger: ({
    render: trigger,
    children,
  }: {
    render: React.ReactNode;
    children: React.ReactNode;
  }) => (
    <div>
      {trigger}
      {children}
    </div>
  ),
  TooltipContent: ({ children }: { children: React.ReactNode }) => <span>{children}</span>,
}));
vi.mock('./github-star', () => ({ GithubStar: () => null }));
vi.mock('@/features/pro/pro-state', () => ({ PRO_ACTIVE: true }));

import { SupportShortcut } from './support-shortcut';

afterEach(cleanup);

it('shows Pro as activated in the header shortcut', () => {
  render(<SupportShortcut />);
  const link = screen.getByRole('link', { name: 'proPage.active_title' });
  expect(link).toHaveAttribute('href', '/pro');
  expect(link).toHaveAttribute('data-pro-active', 'true');
  expect(screen.getAllByText('proPage.active_title')).toHaveLength(2);
  expect(screen.queryByText('supportPlans.get_pro')).not.toBeInTheDocument();
});
