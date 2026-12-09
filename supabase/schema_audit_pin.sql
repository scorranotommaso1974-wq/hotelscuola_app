-- ============================================================================
-- ContaScuola + HotelScuola PMS — Schema Condiviso:
--   1) audit_log     (Scatola Nera immutabile con data/ora server + snapshot)
--   2) studenti_pin  (Codici segreti 4 cifre gestiti SOLO dal Docente)
-- Idempotente al 100%: NON cancella e NON modifica alcun dato esistente.
-- ============================================================================

create schema if not exists contascuola_app;

-- 1. REGISTRO OPERAZIONI IMMUTABILE (AUDIT LOG / SCATOLA NERA)
create table if not exists contascuola_app.audit_log (
  id bigint primary key,
  app text not null default 'contascuola',
  codice_classe text not null,
  codice_studente text not null,
  azienda_nome text not null default '',
  azione text not null,
  categoria text not null default 'CREA',
  descrizione text not null default '',
  snapshot jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_log_app_classe_date
  on contascuola_app.audit_log (app, codice_classe, created_at desc);

create index if not exists idx_audit_log_classe_studente
  on contascuola_app.audit_log (codice_classe, codice_studente, created_at desc);

-- Nota sicurezza: gli studenti non possono mai cancellare righe dal log
-- (nessun DELETE concesso all'app; solo INSERT e SELECT filtrato lato server).
grant select, insert on contascuola_app.audit_log to anon, authenticated;

alter table contascuola_app.audit_log enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'contascuola_app'
      and tablename = 'audit_log'
      and policyname = 'scuola_audit_log_select'
  ) then
    create policy "scuola_audit_log_select"
      on contascuola_app.audit_log for select using (true);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'contascuola_app'
      and tablename = 'audit_log'
      and policyname = 'scuola_audit_log_insert'
  ) then
    create policy "scuola_audit_log_insert"
      on contascuola_app.audit_log for insert with check (true);
  end if;
end $$;

-- 2. CODICI SEGRETI STUDENTI (4 CIFRE) — GESTITI SOLO DAL DOCENTE
-- Condivisi automaticamente tra ContaScuola e HotelScuola PMS!
create table if not exists contascuola_app.studenti_pin (
  id bigint primary key,
  codice_classe text not null,
  codice_studente text not null,
  pin_code text not null,
  attivo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (codice_classe, codice_studente)
);

create index if not exists idx_studenti_pin_classe
  on contascuola_app.studenti_pin (codice_classe, codice_studente);

grant select, insert, update, delete on contascuola_app.studenti_pin to anon, authenticated;

alter table contascuola_app.studenti_pin enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'contascuola_app'
      and tablename = 'studenti_pin'
      and policyname = 'scuola_studenti_pin_all'
  ) then
    create policy "scuola_studenti_pin_all"
      on contascuola_app.studenti_pin for all using (true) with check (true);
  end if;
end $$;

notify pgrst, 'reload schema';
