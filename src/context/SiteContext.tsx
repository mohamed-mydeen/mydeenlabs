import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { SelectOption } from '../components/MotionPrimitives';
import { DateRangeOption } from '../types/analytics';
import { supabase } from '../services/supabaseClient';
import { useAuth } from '../auth/AuthContext';

export type SiteId = string;

export interface UserSite {
  id: string;
  user_id: string;
  name: string;
  domain: string;
  api_key: string;
  created_at: string;
}

export const DEFAULT_SITE_OPTIONS: SelectOption<SiteId>[] = [
  { value: 'mohamedmydeen.dev', label: '1. mohamedmydeen.dev' },
  { value: 'blog.mohamedmydeen.dev', label: '2. blog.mohamedmydeen.dev' },
  { value: 'all', label: 'All Sites' },
];

export const SITE_OPTIONS = DEFAULT_SITE_OPTIONS;

interface SiteContextValue {
  site: SiteId;
  setSite: (site: SiteId) => void;
  range: DateRangeOption;
  setRange: (range: DateRangeOption) => void;
  siteUrl: string;
  siteLabel: string;
  userSites: UserSite[];
  siteOptions: SelectOption<SiteId>[];
  sitesLoading: boolean;
  addSite: (name: string, domain: string) => Promise<{ error: string | null; site?: UserSite }>;
  deleteSite: (id: string) => Promise<{ error: string | null }>;
  refreshSites: () => Promise<void>;
}

const SiteContext = createContext<SiteContextValue | undefined>(undefined);
const STORAGE_KEY = 'mydeen-analytics-site';

function normalizeDomainInput(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '')
    .replace(/^www\./, '');
}

export const SiteProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [userSites, setUserSites] = useState<UserSite[]>([]);
  const [sitesLoading, setSitesLoading] = useState<boolean>(false);

  const [site, setSiteState] = useState<SiteId>(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'mydeen.vercel.app') return 'mohamedmydeen.dev';
    if (saved === 'mydeenblog.vercel.app') return 'blog.mohamedmydeen.dev';
    return saved || 'mohamedmydeen.dev';
  });

  const [range, setRange] = useState<DateRangeOption>('7d');

  const refreshSites = useCallback(async () => {
    if (!supabase || !user) {
      setUserSites([]);
      return;
    }
    setSitesLoading(true);
    try {
      const { data, error } = await supabase
        .from('sites')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: true });

      if (!error && data) {
        const list = data as UserSite[];
        setUserSites(list);
        if (list.length > 0 && !list.some((s) => s.domain === site) && site !== 'all') {
          setSiteState(list[0].domain);
          localStorage.setItem(STORAGE_KEY, list[0].domain);
        }
      }
    } finally {
      setSitesLoading(false);
    }
  }, [user, site]);

  useEffect(() => {
    void refreshSites();
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const setSite = (next: SiteId) => {
    setSiteState(next);
    localStorage.setItem(STORAGE_KEY, next);
  };

  const addSite = useCallback(
    async (name: string, domainRaw: string) => {
      if (!supabase || !user) return { error: 'Please sign in first.' };
      const domain = normalizeDomainInput(domainRaw);
      if (domain.length < 3 || !domain.includes('.')) {
        return { error: 'Please enter a valid domain (e.g. example.dev).' };
      }
      const { data, error } = await supabase
        .from('sites')
        .insert({
          user_id: user.id,
          name: name.trim(),
          domain,
        })
        .select()
        .single();

      if (error) return { error: error.message };
      const created = data as UserSite;
      setUserSites((prev) => [...prev, created]);
      setSiteState(created.domain);
      localStorage.setItem(STORAGE_KEY, created.domain);
      return { error: null, site: created };
    },
    [user]
  );

  const deleteSite = useCallback(
    async (id: string) => {
      if (!supabase || !user) return { error: 'Please sign in first.' };
      const { error } = await supabase.from('sites').delete().eq('id', id).eq('user_id', user.id);
      if (error) return { error: error.message };
      setUserSites((prev) => prev.filter((s) => s.id !== id));
      return { error: null };
    },
    [user]
  );

  const isOwner =
    user?.email?.toLowerCase() === 'mohamedmydeen.sd@gmail.com' ||
    user?.email?.toLowerCase() === 'mmohamedukasha83@gmail.com';

  const siteOptions = useMemo<SelectOption<SiteId>[]>(() => {
    if (userSites.length > 0) {
      return [
        ...userSites.map((s, idx) => ({ value: s.domain, label: `${idx + 1}. ${s.domain}` })),
        { value: 'all', label: 'All My Sites' },
      ];
    }
    if (isOwner) {
      return DEFAULT_SITE_OPTIONS;
    }
    return [{ value: 'all', label: 'No Sites Added Yet' }];
  }, [userSites, isOwner]);

  const activeSite = userSites.find((s) => s.domain === site);
  const siteUrl = activeSite
    ? `https://${activeSite.domain}/`
    : isOwner
    ? site === 'blog.mohamedmydeen.dev'
      ? 'https://blog.mohamedmydeen.dev/'
      : 'https://mohamedmydeen.dev/'
    : '';

  const siteLabel =
    site === 'all'
      ? userSites.length > 0
        ? 'All Sites'
        : isOwner
        ? 'All Sites'
        : 'No Sites Added'
      : activeSite
      ? activeSite.domain
      : isOwner
      ? site || 'mohamedmydeen.dev'
      : 'No Sites Added';

  return (
    <SiteContext.Provider
      value={{
        site,
        setSite,
        range,
        setRange,
        siteUrl,
        siteLabel,
        userSites,
        siteOptions,
        sitesLoading,
        addSite,
        deleteSite,
        refreshSites,
      }}
    >
      {children}
    </SiteContext.Provider>
  );
};

export function useSite(): SiteContextValue {
  const ctx = useContext(SiteContext);
  if (!ctx) {
    throw new Error('useSite must be used within a SiteProvider');
  }
  return ctx;
}
