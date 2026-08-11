-- Kernschema: Personen, Geräte, Push-Subscriptions, Spiele, Events (Historie).
-- Siehe README.md für die Sicherheitsarchitektur (anon = read-only, Writes nur via Edge Functions).

create extension if not exists pgcrypto;

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  color text not null,
  emoji text not null,
  created_at timestamptz not null default now()
);

create table if not exists devices (
  id uuid primary key default gen_random_uuid(),
  device_id uuid not null unique,
  device_token uuid not null unique default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  last_seen timestamptz not null default now()
);

create index if not exists devices_user_id_idx on devices(user_id);

create table if not exists subscriptions (
  id uuid primary key default gen_random_uuid(),
  device_id uuid not null references devices(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

create index if not exists subscriptions_device_id_idx on subscriptions(device_id);

-- game_no = offizielle Spielnummer aus games.json (Lücken durch Auswärtsspiele sind normal).
-- Playoff-Spiele, die der Admin manuell erfasst, haben keine offizielle Nummer -> null.
create table if not exists games (
  id uuid primary key default gen_random_uuid(),
  game_no int unique,
  starts_at timestamptz not null,
  opponent text not null,
  is_playoff boolean not null default false,
  holder_user_id uuid references users(id) on delete set null,
  holder_since timestamptz,
  reminder_sent boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists games_starts_at_idx on games(starts_at);
create index if not exists games_holder_user_id_idx on games(holder_user_id);

create table if not exists events (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references games(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  type text not null check (type in ('reserve', 'release')),
  created_at timestamptz not null default now()
);

create index if not exists events_game_id_idx on events(game_id);
create index if not exists events_user_id_idx on events(user_id);
