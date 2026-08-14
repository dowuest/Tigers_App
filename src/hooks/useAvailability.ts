import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import type { Availability } from '../lib/types';

export function useAvailability() {
  const [availability, setAvailability] = useState<Availability[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchAvailability = useCallback(async () => {
    const { data } = await supabase
      .from('game_availability')
      .select('id, game_id, user_id, status, source, reason, absence_id, created_at, updated_at');
    setAvailability(data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchAvailability();

    const channel = supabase
      .channel('game-availability-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'game_availability' }, () => {
        fetchAvailability();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchAvailability]);

  return { availability, loading, refetch: fetchAvailability };
}
