import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import type { AuthedUser } from '../lib/device';

// Die 3 Personen ändern sich praktisch nie -- einmaliges Laden ohne Realtime-Abo reicht
// (anders als games/events/game_availability, die sich laufend ändern).
export function useUsers() {
  const [users, setUsers] = useState<AuthedUser[]>([]);

  useEffect(() => {
    supabase
      .from('users')
      .select('id, name, color, emoji')
      .order('name')
      .then(({ data }) => setUsers(data ?? []));
  }, []);

  return { users };
}
