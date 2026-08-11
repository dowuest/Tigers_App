import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import type { Game } from '../lib/types';

const GAME_SELECT = 'id, game_no, starts_at, opponent, is_playoff, holder_user_id, holder_since, reminder_sent, holder:holder_user_id (id, name, color, emoji)';

export function useGames() {
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchGames = useCallback(async () => {
    const { data, error: fetchError } = await supabase
      .from('games')
      .select(GAME_SELECT)
      .order('starts_at', { ascending: true });

    if (fetchError) {
      setError('Spielplan konnte nicht geladen werden.');
    } else {
      setError(null);
      setGames((data ?? []) as unknown as Game[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchGames();

    // Reservationen/Freigaben müssen ohne Reload auf allen Geräten erscheinen --
    // bei jeder Änderung an games wird einfach neu geladen (26 Zeilen, vernachlässigbare Kosten).
    const channel = supabase
      .channel('games-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'games' }, () => {
        fetchGames();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchGames]);

  return { games, loading, error, refetch: fetchGames };
}
