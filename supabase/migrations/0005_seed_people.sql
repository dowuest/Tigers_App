-- Feste Personen für die Onboarding-Karten. Unique-Constraint auf name macht den
-- Seed idempotent (erneutes Anwenden der Migration überschreibt nichts).
alter table users add constraint users_name_unique unique (name);

insert into users (name, color, emoji) values
  ('Johnny', '#facc15', '🐯'),
  ('Domi', '#7dd3fc', '🥅'),
  ('Ivana', '#fb923c', '⭐')
on conflict (name) do nothing;
