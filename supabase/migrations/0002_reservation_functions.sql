-- Atomare Reservieren/Freigeben-Funktionen. Werden ausschliesslich von Edge Functions
-- mit dem service_role-Client aufgerufen (RLS gilt für service_role ohnehin nicht,
-- SECURITY DEFINER hält die Funktionen trotzdem in sich geschlossen und einzeln testbar).
--
-- Die Atomarität kommt aus der UPDATE ... WHERE-Klausel: zwei gleichzeitige Aufrufe
-- serialisieren sich über den Zeilen-Lock von Postgres. Nur der zuerst committete Aufruf
-- sieht holder_user_id IS NULL und gewinnt; der zweite findet 0 Zeilen (FOUND = false)
-- und bekommt NULL zurück -> "Zu langsam"-Meldung im Frontend.

create or replace function reserve_game(p_game_id uuid, p_user_id uuid)
returns games
language plpgsql
security definer
set search_path = public
as $$
declare
  v_game games%rowtype;
begin
  update games
  set holder_user_id = p_user_id,
      holder_since = now()
  where id = p_game_id
    and holder_user_id is null
    and starts_at > now()
  returning * into v_game;

  if not found then
    return null;
  end if;

  insert into events (game_id, user_id, type) values (p_game_id, p_user_id, 'reserve');

  return v_game;
end;
$$;

create or replace function release_game(p_game_id uuid, p_user_id uuid)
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

  return v_game;
end;
$$;
