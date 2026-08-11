-- games + events zur Realtime-Publikation hinzufügen, damit Reservierungen/Freigaben
-- ohne Reload auf allen Geräten erscheinen (Frontend abonniert postgres_changes).
alter publication supabase_realtime add table games;
alter publication supabase_realtime add table events;
