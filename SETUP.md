# Setup-Anleitung: Tigers Ticket Tracker

Diese Anleitung führt dich Schritt für Schritt durch die komplette Einrichtung -- auch wenn
du noch nie ein Terminal benutzt hast. Kopiere die grauen Befehlszeilen einfach in dein
Terminal (auf dem Mac: „Terminal"-App, unter Windows: PowerShell oder Git Bash) und drücke
Enter.

Am Ende hast du: ein laufendes Supabase-Backend, eine installierte App auf allen drei
Handys, und funktionierende Push-Benachrichtigungen.

---

## 0. Voraussetzungen

- Ein [GitHub-Account](https://github.com) (kostenlos) -- Repo `dowuest/Tigers_App`
- Ein [Supabase-Account](https://supabase.com) (kostenlos, Free Tier reicht locker für 3 Personen)
- [Node.js](https://nodejs.org) (Version 20 oder neuer) auf deinem Computer installiert
- Das Projekt-Repo lokal ausgecheckt, `npm install` einmal ausgeführt

```bash
npm install
```

**Kosten-Hinweis:** Alles in dieser Anleitung läuft im kostenlosen Tarif von Supabase und
GitHub. Der einzige bekannte Haken: Supabase pausiert Projekte im Free Tier nach ca. 7 Tagen
ganz ohne API-Zugriffe automatisch. Der GitHub-Actions-Fallback-Cron (Schritt 8) pingt alle
15 Minuten eine Edge Function an und hält das Projekt damit nebenbei wach -- das reicht für
diesen Anwendungsfall.

---

## 1. Supabase-Projekt anlegen

1. Auf [supabase.com](https://supabase.com) einloggen, **„New Project"**.
2. Name z.B. `tigers-ticket-tracker`, ein Datenbank-Passwort setzen (irgendwo sicher notieren),
   Region **Frankfurt (eu-central-1)** wählen (am nächsten an der Schweiz).
3. Warten, bis das Projekt bereit ist (1-2 Minuten).
4. Unter **Project Settings → API** notierst du dir:
   - **Project URL** (sieht aus wie `https://abcdefgh.supabase.co`)
   - **anon public** Key (langer String, beginnt mit `eyJ...`)

---

## 2. Supabase CLI installieren und verbinden

```bash
npm install -g supabase
supabase login
```

Das öffnet einen Browser-Tab zum Einloggen. Danach im Projektverzeichnis:

```bash
supabase link --project-ref <dein-project-ref>
```

Der `<project-ref>` ist der Teil vor `.supabase.co` in deiner Project URL (z.B. `abcdefgh`).
Du wirst nach dem Datenbank-Passwort aus Schritt 1 gefragt.

**Erwartete Ausgabe:** `Finished supabase link.`

---

## 3. Migrationen anwenden

```bash
supabase db push
```

Das legt alle Tabellen, RLS-Policies, die Reservierungs-Funktionen und den Cron-Job an.

**Erwartete Ausgabe:** eine Liste der angewendeten Migrationen, endet mit `Finished
supabase db push`.

**Wenn's hakt:** Falls die Migration bei `create extension pg_cron` oder `pg_net` stoppt,
gehe im Supabase-Dashboard zu **Database → Extensions**, aktiviere `pg_cron` und `pg_net`
manuell per Klick, und führe `supabase db push` erneut aus.

---

## 4. VAPID-Schlüssel erzeugen

Für Web Push braucht es ein eigenes Schlüsselpaar (nicht das Datenbank-Passwort!):

```bash
npm run vapid
```

**Erwartete Ausgabe:**

```
=======================================

Public Key:
BN...

Private Key:
xY...

=======================================
```

Beide Werte irgendwo sicher zwischenspeichern -- du brauchst sie gleich zweimal (Supabase-
Secrets und GitHub-Secrets).

---

## 5. Secrets in Supabase setzen

```bash
supabase secrets set ACCESS_CODE="euer-gemeinsamer-code"
supabase secrets set CRON_SECRET="ein-zufaelliger-langer-string"
supabase secrets set VAPID_PUBLIC_KEY="<Public Key aus Schritt 4>"
supabase secrets set VAPID_PRIVATE_KEY="<Private Key aus Schritt 4>"
supabase secrets set VAPID_SUBJECT="mailto:deine-email@example.com"
```

- `ACCESS_CODE`: der Code, den ihr drei beim ersten App-Start eingebt. Frei wählbar.
- `CRON_SECRET`: beliebiger langer Zufallsstring, z.B. mit `openssl rand -hex 32` erzeugt.
  Schützt `send-reminders` davor, dass Fremde die Funktion aufrufen.

`SUPABASE_URL`, `SUPABASE_ANON_KEY` und `SUPABASE_SERVICE_ROLE_KEY` musst du **nicht**
setzen -- die injiziert Supabase automatisch in jede Edge Function.

**Erwartete Ausgabe** pro Befehl: `Finished supabase secrets set.`

---

## 6. Edge Functions deployen

Alle Functions ausser `send-reminders` normal deployen:

```bash
supabase functions deploy register-device
supabase functions deploy reserve-game
supabase functions deploy release-game
supabase functions deploy save-subscription
supabase functions deploy delete-subscription
supabase functions deploy send-push
supabase functions deploy admin-action
```

`send-reminders` wird von `pg_cron` und vom GitHub-Actions-Fallback aufgerufen -- beide
schicken kein Supabase-Login-Token mit, nur unser eigenes `CRON_SECRET`. Deshalb braucht
diese eine Function den Schalter `--no-verify-jwt`:

```bash
supabase functions deploy send-reminders --no-verify-jwt
```

**Erwartete Ausgabe** pro Deploy: `Deployed Function <name> on project <ref>`.

---

## 7. pg_cron mit der Edge-Function-URL verbinden

Im Supabase-Dashboard unter **SQL Editor** folgendes ausführen (Werte anpassen):

```sql
insert into app_settings (key, value) values
  ('edge_function_base_url', 'https://<project-ref>.functions.supabase.co'),
  ('cron_secret', '<gleicher Wert wie CRON_SECRET aus Schritt 5>')
on conflict (key) do update set value = excluded.value;
```

Damit weiss der `pg_cron`-Job (alle 10 Minuten), welche URL er anpingen und welches Secret
er mitschicken soll.

---

## 8. Spielplan einlesen

Lokale `.env`-Datei anlegen (Vorlage: `.env.example`):

```bash
cp .env.example .env
```

Trage darin ein:
- `VITE_SUPABASE_URL` = deine Project URL aus Schritt 1
- `VITE_SUPABASE_ANON_KEY` = dein anon Key aus Schritt 1
- `VITE_VAPID_PUBLIC_KEY` = der Public Key aus Schritt 4
- `SUPABASE_SERVICE_ROLE_KEY` = **Project Settings → API → service_role** Key (geheim, nie
  committen -- `.env` ist in `.gitignore`)

Dann:

```bash
npm run seed
```

**Erwartete Ausgabe:** `Lese 26 Spiele aus games.json... 26 Spiele eingefügt/aktualisiert.`

---

## 9. GitHub Pages einrichten

1. Repo auf GitHub anlegen (öffentlich, Name **muss** `Tigers_App` heissen -- sonst stimmt
   der `base`-Pfad in `vite.config.ts` nicht mehr) und den lokalen Code dorthin pushen.
2. Im Repo unter **Settings → Pages**: **Source** auf **GitHub Actions** stellen.
3. Unter **Settings → Secrets and variables → Actions → New repository secret** vier Secrets
   anlegen:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_VAPID_PUBLIC_KEY`
   - `SUPABASE_FUNCTIONS_URL` = `https://<project-ref>.functions.supabase.co`
   - `CRON_SECRET` (gleicher Wert wie in Schritt 5)
4. Bei jedem Push auf `main` baut und deployed `.github/workflows/deploy.yml` die App
   automatisch. Den Fortschritt siehst du unter dem **Actions**-Tab.

**Erwartete Ausgabe:** nach ein paar Minuten ist die App unter
`https://dowuest.github.io/Tigers_App/` erreichbar (grüner Haken im Actions-Tab).

Der Reminder-Fallback-Cron (`.github/workflows/reminder-cron.yml`) braucht keine weitere
Einrichtung -- er nutzt dieselben `SUPABASE_FUNCTIONS_URL`/`CRON_SECRET`-Secrets und läuft
automatisch alle 15 Minuten, sobald er im `main`-Branch liegt.

---

## 10. App auf dem Handy installieren

**Android (Chrome):** Seite öffnen → Drei-Punkte-Menü → **„App installieren"**.

**iPhone (Safari, ab iOS 16.4):** Seite öffnen → Teilen-Symbol (Quadrat mit Pfeil nach oben)
→ **„Zum Home-Bildschirm"**. Die App führt euch beim ersten Öffnen automatisch durch genau
diesen Schritt, falls sie erkennt, dass ihr noch im Safari-Tab seid.

Wichtig für iPhone: **Push funktioniert nur, wenn die App vom Home-Bildschirm aus geöffnet
wird**, nicht im Safari-Tab.

---

## 11. Push testen

1. App öffnen, Onboarding durchlaufen (Code aus Schritt 5, Person wählen, Push erlauben).
2. In den **Einstellungen** auf **„Testbenachrichtigung senden"** tippen -- sollte innert
   Sekunden als Benachrichtigung ankommen.
3. Für einen Test an alle drei Geräte gleichzeitig: `/admin` aufrufen (Code erneut eingeben),
   **„Testbenachrichtigung an alle senden"**.

### Wenn kein Push ankommt

- **iPhone:** Wurde die App wirklich vom Home-Bildschirm gestartet (nicht Safari-Tab)? iOS
  16.4 oder neuer? Push-Berechtigung in den iOS-Einstellungen unter der App selbst geprüft?
- **Alle Geräte:** In den Einstellungen prüfen, ob der Push-Toggle wirklich auf „Aktiviert"
  steht. Browser-Konsole (falls zugänglich) auf Fehler bei `save-subscription` prüfen.
- **Server-seitig:** Supabase-Dashboard → **Edge Functions → send-push → Logs** ansehen. Ein
  Fehler wie „VAPID_PUBLIC_KEY ... nicht konfiguriert" heisst, Schritt 5 wurde übersprungen
  oder falsch geschrieben.
- **Reminder kommt nicht:** Supabase-Dashboard → **Database → Cron Jobs** prüfen, ob
  `send-reminders-every-10-min` läuft. Fällt das aus, übernimmt automatisch der GitHub-
  Actions-Fallback (Tab **Actions** im Repo, Workflow „Reminder Fallback Cron") -- prüfen,
  ob der grün durchläuft. Beide teilen sich dasselbe `reminder_sent`-Flag, es kommt nie
  doppelt an.
- **Abgelaufene Subscription:** Browser/Betriebssystem können Push-Subscriptions von sich aus
  ungültig machen (Neuinstallation, Cache geleert). Die App erneuert sie beim nächsten
  Öffnen still im Hintergrund; hilft das nicht, in den Einstellungen einmal Push aus- und
  wieder anschalten.

---

## 12. Update: Abwesenheits-Feature nachrüsten

Läuft die App schon (Schritte 1-11 bereits erledigt), bringt dieser Abschnitt sie auf den
neuesten Stand -- neue Secrets sind dafür **nicht** nötig, alles läuft über die schon
gesetzten `ACCESS_CODE`/VAPID-Werte aus Schritt 5.

1. Neueste Migration anwenden (legt `absences`, `game_availability` und die zugehörigen
   SQL-Funktionen an -- bestehende Daten bleiben unangetastet):

   ```bash
   supabase db push
   ```

   **Erwartete Ausgabe:** `0007_absences.sql` wird als neue Migration aufgelistet und
   angewendet, endet mit `Finished supabase db push`.

2. Drei neue Edge Functions deployen, plus zwei bestehende neu deployen (sie rufen jetzt
   zusätzlich den Freie-Bahn-Check auf bzw. liefern die Push-Präferenzen mit zurück):

   ```bash
   supabase functions deploy set-absence
   supabase functions deploy absence-period
   supabase functions deploy update-notification-prefs
   supabase functions deploy release-game
   supabase functions deploy register-device
   ```

   **Erwartete Ausgabe** pro Deploy: `Deployed Function <name> on project <ref>`.

3. Fertig -- kein neuer `pg_cron`-Job nötig, der bestehende Reminder-Cron bleibt unverändert.
   In der App erscheinen jetzt: der **„Kann nicht"**-Button auf jeder Spielkarte, der Filter
   **„Für mich frei"**, der Button **„Abwesenheit eintragen"** im Spielplan und in den
   Einstellungen, die Matrix-Ansicht **„Wer kann wann"** übers Dashboard, sowie zwei neue
   Push-Toggles in den Einstellungen (**Freie Bahn**, **Ferienzeitraum**) -- beide sind
   standardmässig an.

**Wenn's hakt:** Ein 404 auf `set-absence`/`absence-period` im Frontend heisst meist, dass
Schritt 2 noch fehlt. Ein Fehler wie „relation game_availability does not exist" heisst,
Schritt 1 wurde übersprungen.

---

## Fertig

Ab jetzt läuft alles automatisch: Reservierungen synchronisieren sich live, Push-
Benachrichtigungen gehen raus, und der Cron-Job erinnert euch 2 Stunden vor jedem Heimspiel.
Playoff-Termine trägt ihr im Frühling über `/admin` nach. Wer nicht kann, trägt das direkt
im Spielplan oder als Ferienzeitraum in den Einstellungen ein -- die anderen sehen sofort,
wann die Karte garantiert ihnen gehört.
