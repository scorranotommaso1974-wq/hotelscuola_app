-- ============================================================================
-- Suite Didattica ITE — Tabella Podio Live Escape Room (stile Kahoot · GDPR)
-- Condivisa tra HotelScuola PMS (escape_key = 'hotel') e ContaScuola ('societa')
--
-- Esegui UNA SOLA VOLTA in Supabase -> SQL Editor -> Run.
-- 100% IDEMPOTENTE: non cancella né sovrascrive nessun dato esistente!
-- ============================================================================

create table if not exists contascuola_app.escape_leaderboard (
  id bigint primary key,
  escape_key text not null check (escape_key in ('hotel', 'societa')),
  codice_classe text not null,
  codice_studente text not null,
  tempo_reale_sec integer not null,
  penalita_sec integer not null default 0,
  tempo_effettivo_sec integer not null,
  errori integer not null default 0,
  indizi integer not null default 0,
  voto text not null default '6/10',
  created_at timestamptz not null default now()
);

create index if not exists idx_escape_lb_lookup
  on contascuola_app.escape_leaderboard (escape_key, codice_classe, tempo_effettivo_sec asc);

grant select, insert, update, delete on contascuola_app.escape_leaderboard to anon, authenticated;

alter table contascuola_app.escape_leaderboard enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'contascuola_app'
      and tablename = 'escape_leaderboard'
      and policyname = 'scuola_escape_leaderboard_all'
  ) then
    create policy "scuola_escape_leaderboard_all"
      on contascuola_app.escape_leaderboard for all using (true) with check (true);
  end if;
end $$;

notify pgrst, 'reload schema';
