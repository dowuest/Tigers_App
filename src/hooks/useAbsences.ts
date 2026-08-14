import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import type { Absence } from '../lib/types';

export function useAbsences() {
  const [absences, setAbsences] = useState<Absence[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchAbsences = useCallback(async () => {
    const { data } = await supabase
      .from('absences')
      .select('id, user_id, from_date, to_date, reason, created_at')
      .order('from_date', { ascending: true });
    setAbsences(data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchAbsences();

    const channel = supabase
      .channel('absences-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'absences' }, () => {
        fetchAbsences();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchAbsences]);

  return { absences, loading, refetch: fetchAbsences };
}
