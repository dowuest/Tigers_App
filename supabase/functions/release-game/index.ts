// Gibt ein Spiel frei -- nur möglich für die Person, die es aktuell hält (release_game
// prüft das per WHERE holder_user_id = p_user_id, atomar wie beim Reservieren).
import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { supabaseAdmin } from '../_shared/supabaseAdmin.ts';
import { AuthError, requireDevice } from '../_shared/auth.ts';

interface ReleaseBody {
  deviceToken?: string;
  gameId?: string;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const body = (await req.json()) as ReleaseBody;
    const { userId } = await requireDevice(body.deviceToken);

    if (typeof body.gameId !== 'string') {
      return jsonResponse({ error: 'gameId ist erforderlich.' }, 400);
    }

    const supabase = supabaseAdmin();
    const { data: game, error } = await supabase
      .rpc('release_game', { p_game_id: body.gameId, p_user_id: userId })
      .maybeSingle();

    if (error) throw error;

    if (!game) {
      return jsonResponse(
        { error: 'Freigeben nicht möglich (Spiel gehört dir nicht mehr oder liegt in der Vergangenheit).' },
        409,
      );
    }

    return jsonResponse({ game });
  } catch (err) {
    if (err instanceof AuthError) {
      return jsonResponse({ error: err.message }, 401);
    }
    console.error(err);
    return jsonResponse({ error: err instanceof Error ? err.message : 'Unbekannter Fehler' }, 500);
  }
});
