-- Sicherheitsmodell: anon/authenticated dürfen NUR lesen, und auch das nicht überall.
-- Alle Schreiboperationen laufen über Edge Functions mit dem service_role-Key, der RLS
-- grundsätzlich umgeht. Es gibt bewusst keine INSERT/UPDATE/DELETE-Policies für anon.

alter table users enable row level security;
alter table devices enable row level security;
alter table subscriptions enable row level security;
alter table games enable row level security;
alter table events enable row level security;

-- users, games, events: öffentlich lesbar (Namen/Farben/Spielplan/Historie sind
-- die Grundlage für Anzeige, Fairness-Balken und Badges im Frontend).
create policy "public read users" on users
  for select using (true);

create policy "public read games" on games
  for select using (true);

create policy "public read events" on events
  for select using (true);

-- devices und subscriptions enthalten device_token bzw. Push-Schlüssel und sind
-- absichtlich für anon/authenticated NICHT lesbar (keine Policy = kein Zugriff).
