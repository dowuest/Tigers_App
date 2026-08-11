// Lädt games.json in die `games`-Tabelle. Läuft mit dem service_role-Key (Server-Kontext,
// nie im Frontend), daher via `npm run seed` lokal ausführen. Idempotent: upsert auf game_no.
import 'dotenv/config';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

interface RawGame {
  id: number;
  date: string;
  opponent: string;
}

function loadGames(): RawGame[] {
  const file = path.join(__dirname, '..', 'games.json');
  const raw = readFileSync(file, 'utf-8');
  return JSON.parse(raw) as RawGame[];
}

async function main() {
  const url = process.env.VITE_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    console.error(
      'Fehlende Umgebungsvariablen: VITE_SUPABASE_URL und SUPABASE_SERVICE_ROLE_KEY müssen in .env gesetzt sein (siehe .env.example / SETUP.md).',
    );
    process.exit(1);
  }

  const supabase = createClient(url, serviceKey, {
    auth: { persistSession: false },
  });

  const games = loadGames();
  console.log(`Lese ${games.length} Spiele aus games.json...`);

  const rows = games.map((g) => ({
    game_no: g.id,
    starts_at: g.date,
    opponent: g.opponent,
    is_playoff: false,
  }));

  const { data, error } = await supabase
    .from('games')
    .upsert(rows, { onConflict: 'game_no' })
    .select('id, game_no, opponent, starts_at');

  if (error) {
    console.error('Seed fehlgeschlagen:', error.message);
    process.exit(1);
  }

  console.log(`${data?.length ?? 0} Spiele eingefügt/aktualisiert.`);
}

main();
