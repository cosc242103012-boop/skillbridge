import { useEffect, useState } from 'react';
import { publicStatsLoader, siteSettingsLoader } from './publicStats';

export function useShared<T>(loader: { load: () => Promise<T> }) {
  const [data, setData] = useState<T | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => { let on = true; loader.load().then((d) => on && setData(d)).catch(() => on && setFailed(true)); return () => { on = false; }; }, [loader]);
  return { data, failed, loading: !data && !failed };
}
export const usePublicStats = () => useShared(publicStatsLoader);
export const useSiteSettings = () => useShared(siteSettingsLoader);
