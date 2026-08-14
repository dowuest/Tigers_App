# Tigers Ticket Tracker

Installierbare PWA, mit der Johnny, Domi und Ivana ihre gemeinsame SCL-Tigers-Saisonkarte
(National League, Saison 2026/27) untereinander aufteilen. First come, first served, mit
Live-Sync und Push-Erinnerungen am Matchtag.

## Tech-Stack

- **Frontend**: React 18 + Vite + TypeScript + Tailwind CSS, als installierbare PWA
  (`vite-plugin-pwa` / Workbox)
- **Backend**: Supabase (Postgres, Realtime, Edge Functions, pg_cron + pg_net)
- **Push**: Web Push mit VAPID (`web-push` in Deno Edge Functions, kein Firebase)
- **Hosting**: GitHub Pages via GitHub Actions

Für die Einrichtung von Grund auf siehe [SETUP.md](SETUP.md).

## Sicherheitsarchitektur

Der öffentliche Supabase-`anon`-Key steckt zwangsläufig im Frontend-Bundle -- das ist bei
Supabase so vorgesehen und kein Geheimnis. Row-Level-Security-Policies (siehe `supabase/migrations/0003_rls.sql` und
`0007_absences.sql`) sorgen dafür, dass dieser Key ausschliesslich lesend auf `users`,
`games`, `events`, `absences` und `game_availability` zugreifen kann; `devices` (enthält die
geheimen `device_token`)
und `subscriptions` (enthält Push-Schlüssel) sind für ihn komplett gesperrt. Jede
schreibende Aktion -- reservieren, freigeben, Geräte registrieren, Push-Subscriptions
speichern, Admin-Änderungen -- läuft ausschliesslich über Supabase Edge Functions, die mit
dem privaten `service_role`-Key arbeiten (umgeht RLS) und selbst prüfen, ob ein gültiges
`device_token` (bzw. beim Admin-Bereich zusätzlich der gemeinsame Zugangscode) mitgeschickt
wurde. Der Zugangscode selbst wird nie im Frontend verglichen, sondern ausschliesslich
serverseitig als Secret (`ACCESS_CODE`) in `register-device` bzw. `admin-action`.

## Projektstruktur

```
src/                    React-App (Screens, Komponenten, Hooks, lib/)
supabase/migrations/    SQL-Schema, RLS-Policies, Reservierungs-Funktionen, Cron-Job
supabase/functions/     Edge Functions (Deno)
scripts/                Seed-Skript, Icon-Generator
tests/                  Vitest-Tests für die kritische Logik
.github/workflows/      GitHub Pages Deploy + Reminder-Fallback-Cron
```

## Entwicklung

```bash
npm install
npm run dev      # lokaler Dev-Server
npm run build    # Typecheck + Produktions-Build
npm run test     # Vitest
npm run lint     # ESLint
```

Ohne echtes Supabase-Projekt (`.env`, siehe `.env.example`) startet die App zwar, aber alle
Datenabrufe schlagen erwartungsgemäss fehl -- siehe [SETUP.md](SETUP.md) für die vollständige
Einrichtung.
