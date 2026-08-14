-- Abwesenheit / "Ich kann nicht": Einzelspiel-Markierungen und Ferienzeiträume.
--
-- Kernregel (siehe README.md für die ausführliche Begründung): eine manuelle
-- Einzel-Markierung (source = 'manual') sticht immer eine aus einem Zeitraum
-- abgeleitete Markierung (source = 'absence'). Das steckt komplett in zwei
-- SQL-Operationen, keine Anwendungslogik nötig:
--   1. sync_absence_period() löscht/erneuert beim (Re-)Sync ausschliesslich Zeilen mit
--      source = 'absence' und passendem absence_id -- nie manuelle Zeilen.
--   2. Der ON CONFLICT ... WHERE game_availability.source <> 'manual' -Klausel im Insert
--      lässt eine bestehende manuelle Zeile beim Sync einfach unangetastet.
-- Fehlt für ein (game_id, user_id)-Paar jede Zeile, gilt der Default "verfügbar".

create extension if not exists btree_gist;

create table if not exists absences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  from_date date not null,
  to_date date not null,
  reason text,
  created_at timestamptz not null default now(),
  check (to_date >= from_date),
  -- Verhindert überlappende Zeiträume derselben Person -- ohne diese Schranke könnte ein
  -- zweiter, überlappender Zeitraum beim Sync stillschweigend Zeilen "übernehmen", die beim
  -- Löschen des ersten Zeitraums dann fälschlich mitverschwinden würden.
  exclude using gist (user_id with =, daterange(from_date, to_date, '[]') with &&)
);

create index if not exists absences_user_id_idx on absences(user_id);

create table if not exists game_availability (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references games(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  status text not null check (status in ('unavailable', 'available')),
  source text not null check (source in ('manual', 'absence')),
  reason text,
  -- Herkunfts-Tracking für den Zeitraum-Sync (siehe Kommentar oben). Wird bei jeder
  -- manuellen Markierung auf null gesetzt -- eine manuelle Zeile "gehört" keinem Zeitraum.
  absence_id uuid references absences(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (game_id, user_id)
);

create index if not exists game_availability_game_id_idx on game_availability(game_id);
create index if not exists game_availability_user_id_idx on game_availability(user_id);
create index if not exists game_availability_absence_id_idx on game_availability(absence_id);

-- "Freie Bahn"-Idempotenz: welcher Person wurde für dieses Spiel zuletzt der Freie-Bahn-Push
-- geschickt. Gleiches Claim-Muster wie games.reminder_sent -- atomarer UPDATE...WHERE-Vergleich
-- statt separatem Lesen+Schreiben, siehe _shared/freeLane.ts.
alter table games add column if not exists free_lane_notified_user_id uuid references users(id) on delete set null;

-- Granulare Push-Toggles: es gibt keine settings-Tabelle, devices ist der bestehende
-- geräte-persistente Ort (überlebt Subscription-Renewals, anders als subscriptions selbst).
alter table devices add column if not exists notify_free_lane boolean not null default true;
alter table devices add column if not exists notify_absence_bundle boolean not null default true;

-- Basis fürs "Freie Bahn"-Badge: waren die anderen beiden zum Reservierungszeitpunkt
-- unavailable, unabhängig davon ob dafür überhaupt ein Push verschickt wurde (Push kann in
-- den Einstellungen deaktiviert sein). Wird von reserve_game() weiter unten gesetzt.
alter table events add column if not exists via_free_lane boolean not null default false;

alter table absences enable row level security;
alter table game_availability enable row level security;

-- Öffentlich lesbar wie users/games/events: Transparenz in der Dreiergruppe ist der Zweck
-- des Features. Schreiben ausschliesslich über Edge Functions mit service_role.
create policy "public read absences" on absences
  for select using (true);

create policy "public read game_availability" on game_availability
  for select using (true);

alter publication supabase_realtime add table absences;
alter publication supabase_realtime add table game_availability;

-- Zeitraum (neu) anlegen / (Datum, Grund) ändern: synct die abgeleiteten Zeilen für alle noch
-- nicht gestarteten Spiele im Bereich. Zeitzone bewusst Europe/Zurich, nicht UTC -- sonst
-- rutscht ein Spiel um 19:45 an einem Randtag auf die falsche Seite der Grenze.
create or replace function sync_absence_period(
  p_absence_id uuid,
  p_user_id uuid,
  p_from_date date,
  p_to_date date,
  p_reason text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from game_availability
  where absence_id = p_absence_id and source = 'absence';

  insert into game_availability (game_id, user_id, status, source, reason, absence_id)
  select g.id, p_user_id, 'unavailable', 'absence', p_reason, p_absence_id
  from games g
  where g.starts_at > now()
    and (g.starts_at at time zone 'Europe/Zurich')::date between p_from_date and p_to_date
  on conflict (game_id, user_id) do update
    set status = 'unavailable',
        source = 'absence',
        reason = excluded.reason,
        absence_id = excluded.absence_id,
        updated_at = now()
    where game_availability.source <> 'manual';
end;
$$;

-- Zeitraum löschen: entfernt nur die eigenen, nicht-manuell überschriebenen Ableitungen,
-- danach den Zeitraum selbst. Reservierte Spiele werden hier NICHT angefasst -- das
-- übernimmt die Edge Function separat und ausschliesslich für vom Client bestätigte IDs
-- (releaseGameIds), nie automatisch.
create or replace function delete_absence_period(p_absence_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from game_availability where absence_id = p_absence_id and source = 'absence';
  delete from absences where id = p_absence_id;
end;
$$;

-- Manuelles Toggle für ein Einzelspiel. Schreibt IMMER eine explizite Zeile -- auch beim
-- "Zurücksetzen auf verfügbar" -- weil nur eine explizite manuelle Zeile einen späteren
-- Zeitraum-Sync zuverlässig blockiert (sync_absence_period prüft source <> 'manual', nicht
-- "Zeile fehlt"). p_status wird vom Aufrufer validiert; der CHECK auf der Tabelle ist das
-- Sicherheitsnetz.
create or replace function set_manual_availability(
  p_game_id uuid,
  p_user_id uuid,
  p_status text,
  p_reason text
)
returns game_availability
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row game_availability%rowtype;
begin
  insert into game_availability (game_id, user_id, status, source, reason, absence_id)
  values (p_game_id, p_user_id, p_status, 'manual', p_reason, null)
  on conflict (game_id, user_id) do update
    set status = excluded.status,
        source = 'manual',
        reason = excluded.reason,
        absence_id = null,
        updated_at = now()
  returning * into v_row;

  return v_row;
end;
$$;

-- Transaktion "abwesend markieren trotz Reservation": Freigabe + Verfügbarkeits-Zeile in
-- einem Funktionsaufruf, kein Zwischenzustand sichtbar. Wiederverwendet die Freigabe-Semantik
-- aus release_game (0002_reservation_functions.sql).
create or replace function release_game_and_mark_absent(
  p_game_id uuid,
  p_user_id uuid,
  p_reason text
)
returns games
language plpgsql
security definer
set search_path = public
as $$
declare
  v_game games%rowtype;
begin
  update games
  set holder_user_id = null,
      holder_since = null
  where id = p_game_id
    and holder_user_id = p_user_id
    and starts_at > now()
  returning * into v_game;

  if not found then
    return null;
  end if;

  insert into events (game_id, user_id, type) values (p_game_id, p_user_id, 'release');

  insert into game_availability (game_id, user_id, status, source, reason, absence_id)
  values (p_game_id, p_user_id, 'unavailable', 'manual', p_reason, null)
  on conflict (game_id, user_id) do update
    set status = 'unavailable', source = 'manual', reason = excluded.reason, absence_id = null, updated_at = now();

  return v_game;
end;
$$;

-- reserve_game wird erweitert (gleiche Signatur, CREATE OR REPLACE):
--  - free_lane_notified_user_id wird zurückgesetzt, ein künftiger erneuter Freie-Bahn-Zustand
--    darf wieder neu pushen.
--  - via_free_lane am Event: waren die anderen beiden zum Reservierungszeitpunkt unavailable.
--  - die eigene Abwesenheits-Markierung für dieses Spiel wird automatisch auf "verfügbar"
--    (manuell) gesetzt -- nicht gelöscht, aus demselben Grund wie bei set_manual_availability.
create or replace function reserve_game(p_game_id uuid, p_user_id uuid)
returns games
language plpgsql
security definer
set search_path = public
as $$
declare
  v_game games%rowtype;
  v_others_unavailable boolean;
begin
  update games
  set holder_user_id = p_user_id,
      holder_since = now(),
      free_lane_notified_user_id = null
  where id = p_game_id
    and holder_user_id is null
    and starts_at > now()
  returning * into v_game;

  if not found then
    return null;
  end if;

  select not exists (
    select 1 from users u
    where u.id <> p_user_id
      and coalesce(
        (select ga.status from game_availability ga where ga.game_id = p_game_id and ga.user_id = u.id),
        'available'
      ) <> 'unavailable'
  ) into v_others_unavailable;

  insert into events (game_id, user_id, type, via_free_lane)
  values (p_game_id, p_user_id, 'reserve', coalesce(v_others_unavailable, false));

  insert into game_availability (game_id, user_id, status, source, reason, absence_id)
  values (p_game_id, p_user_id, 'available', 'manual', null, null)
  on conflict (game_id, user_id) do update
    set status = 'available', source = 'manual', reason = null, absence_id = null, updated_at = now();

  return v_game;
end;
$$;
