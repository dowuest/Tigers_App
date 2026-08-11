-- Schlüssel/Wert-Speicher für Werte, die pg_cron zur Laufzeit braucht (Edge-Function-URL,
-- gemeinsames Cron-Secret) -- so muss keine Migration mit dem echten Projekt-Ref committet
-- werden. Werte werden nach dem Deploy manuell per SQL gesetzt (siehe SETUP.md):
--
--   insert into app_settings (key, value) values
--     ('edge_function_base_url', 'https://<project-ref>.functions.supabase.co'),
--     ('cron_secret', '<gleicher Wert wie Secret CRON_SECRET>')
--   on conflict (key) do update set value = excluded.value;

create table if not exists app_settings (
  key text primary key,
  value text not null
);

alter table app_settings enable row level security;
-- Keine Policies: weder anon noch authenticated haben Zugriff, nur service_role/Dashboard.

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

-- Löst nur den HTTP-Call aus. Die eigentliche Fälligkeits-/Idempotenz-Logik (welches Spiel
-- ist dran, wer wurde schon benachrichtigt) steckt bewusst in der Edge Function send-reminders,
-- nicht hier -- siehe Abweichungen von der Vorgabe in der Projekt-README.
create or replace function trigger_send_reminders()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_base_url text;
  v_secret text;
begin
  select value into v_base_url from app_settings where key = 'edge_function_base_url';
  select value into v_secret from app_settings where key = 'cron_secret';

  if v_base_url is null or v_secret is null then
    raise notice 'app_settings.edge_function_base_url / cron_secret fehlen -- send-reminders wird übersprungen.';
    return;
  end if;

  perform net.http_post(
    url := v_base_url || '/send-reminders',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', v_secret),
    body := '{}'::jsonb
  );
end;
$$;

select cron.schedule('send-reminders-every-10-min', '*/10 * * * *', $$select trigger_send_reminders()$$);
