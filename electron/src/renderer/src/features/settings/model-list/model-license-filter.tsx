import { createContext, useContext, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
// @ts-expect-error Shared JSX component has no declaration file.
import SearchableSelect from '@shared/components/SearchableSelect';
import { buttonVariants } from '@/components/ui/button';
import type { CatalogueModel } from '../model-catalogue-query';
import { modelLicenseCategory } from '../model-license-contract';

type LicenseFilter = 'commercial' | 'noncommercial' | 'all';
const LicenceContext = createContext<LicenseFilter>('all');

export function useModelLicenseFilter() {
  const filter = useContext(LicenceContext);
  return (model: CatalogueModel) =>
    filter === 'all' || filter === modelLicenseCategory(model.license_info?.license_category);
}

export function ModelLicenseFilter({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const [filter, setFilter] = useState<LicenseFilter>('commercial');
  return (
    <LicenceContext.Provider value={filter}>
      <div className="flex justify-end">
        <SearchableSelect
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'commercial', label: t('modelSettings.commercialOnly') },
            { value: 'noncommercial', label: t('modelSettings.noncommercialOnly') },
            { value: 'all', label: t('modelSettings.allLicenses') },
          ]}
          ariaLabel={t('modelSettings.licenseFilter')}
          buttonClassName={buttonVariants({ variant: 'outline', size: 'sm' })}
          menuPortal
        />
      </div>
      {children}
    </LicenceContext.Provider>
  );
}
