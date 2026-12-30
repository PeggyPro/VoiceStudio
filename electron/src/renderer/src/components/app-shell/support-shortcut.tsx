import { Link } from '@tanstack/react-router';
import { GemIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip';
import { PRO_ACTIVE } from '@/features/pro/pro-state';
import './support-shortcut.css';
import { GithubStar } from './github-star';

export function SupportShortcut() {
  const { t } = useTranslation();
  const label = t(PRO_ACTIVE ? 'proPage.active_title' : 'supportPlans.get_pro');
  return (
    <div className="flex shrink-0 items-center gap-0.5">
      <Tooltip>
        <TooltipTrigger
          render={
            <Link
              to="/pro"
              aria-label={label}
              data-pro-active={PRO_ACTIVE ? 'true' : undefined}
              className="support-shortcut app-no-drag flex items-center gap-1.5 px-2 focus-visible:outline-2 focus-visible:outline-ring"
            />
          }
        >
          <GemIcon aria-hidden="true" className="size-3.5" />
          <span className="hidden text-xs font-medium sm:inline">{label}</span>
        </TooltipTrigger>
        <TooltipContent surface="theme" side="bottom">
          {label}
        </TooltipContent>
      </Tooltip>
      <GithubStar />
    </div>
  );
}
