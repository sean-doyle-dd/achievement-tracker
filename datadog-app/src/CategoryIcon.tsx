import { BooksIcon } from '@datadog/druids/icons/Books';
import { CaseManagementIcon } from '@datadog/druids/icons/CaseManagement';
import { CertificateIcon } from '@datadog/druids/icons/Certificate';
import { NotebookIcon } from '@datadog/druids/icons/Notebook';
import { SmileIcon } from '@datadog/druids/icons/Smile';
import { StarFilledIcon } from '@datadog/druids/icons/StarFilled';
import { WrenchIcon } from '@datadog/druids/icons/Wrench';

import type { Category } from './lib/entry';

/** One DRUIDS icon per achievement type. */
export const CATEGORY_ICONS: Record<Category, typeof BooksIcon> = {
    bol: BooksIcon,
    learning: CertificateIcon,
    ticket: CaseManagementIcon,
    knowledge: NotebookIcon,
    project: WrenchIcon,
    kudos: StarFilledIcon,
    csat: SmileIcon,
};

/** The icon on a tile tinted with the type's colour (md), or bare (sm). */
export function CategoryIcon({ category, size = 'md' }: { category: Category; size?: 'sm' | 'md' }) {
    const Icon = CATEGORY_ICONS[category] ?? CertificateIcon;
    return (
        <span className={`at-icon is-${size} c-${category}`} aria-hidden="true">
            <Icon size={size === 'md' ? 'md' : 'sm'} title="" />
        </span>
    );
}
