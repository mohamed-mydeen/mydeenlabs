import React, { createContext, useContext, useState } from 'react';
import { SelectOption } from '../components/MotionPrimitives';
import { DateRangeOption } from '../types/analytics';

export type SiteId = 'mohamedmydeen.dev' | 'blog.mohamedmydeen.dev' | 'all';

export const SITE_OPTIONS: SelectOption<SiteId>[] = [
  { value: 'mohamedmydeen.dev', label: '1. mohamedmydeen.dev' },
  { value: 'blog.mohamedmydeen.dev', label: '2. blog.mohamedmydeen.dev' },
  { value: 'all', label: 'All Sites' },
];

interface SiteContextValue {
  site: SiteId;
  setSite: (site: SiteId) => void;
  range: DateRangeOption;
  setRange: (range: DateRangeOption) => void;
  siteUrl: string;
  siteLabel: string;
}

const SiteContext = createContext<SiteContextValue | undefined>(undefined);

const STORAGE_KEY = 'mydeen-analytics-site';

export const SiteProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [site, setSiteState] = useState<SiteId>(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'mydeen.vercel.app') return 'mohamedmydeen.dev';
    if (saved === 'mydeenblog.vercel.app') return 'blog.mohamedmydeen.dev';
    if (
      saved === 'mohamedmydeen.dev' ||
      saved === 'blog.mohamedmydeen.dev' ||
      saved === 'all'
    ) {
      return saved;
    }
    return 'mohamedmydeen.dev';
  });

  const [range, setRange] = useState<DateRangeOption>('7d');

  const setSite = (next: SiteId) => {
    setSiteState(next);
    localStorage.setItem(STORAGE_KEY, next);
  };

  const siteUrl =
    site === 'blog.mohamedmydeen.dev'
      ? 'https://blog.mohamedmydeen.dev/'
      : 'https://mohamedmydeen.dev/';

  const siteLabel =
    site === 'all'
      ? 'All Sites'
      : site === 'blog.mohamedmydeen.dev'
      ? 'blog.mohamedmydeen.dev'
      : 'mohamedmydeen.dev';

  return (
    <SiteContext.Provider value={{ site, setSite, range, setRange, siteUrl, siteLabel }}>
      {children}
    </SiteContext.Provider>
  );
};

export function useSite(): SiteContextValue {
  const ctx = useContext(SiteContext);
  if (!ctx) {
    throw new Error('useSite must be used inside SiteProvider');
  }
  return ctx;
}
