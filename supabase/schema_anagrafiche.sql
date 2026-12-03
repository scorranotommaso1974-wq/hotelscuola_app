-- ============================================================================
-- Suite Didattica ITE — Migrazione Anagrafiche & Partitari (GDPR Privacy-by-Design)
-- 1. ContaScuola App v6.1: Anagrafiche Clienti & Fornitori + Partitari / Partite Aperte
-- 2. HotelScuola PMS v6:   Anagrafica Ospiti, Aziende & Tour Operator (CRM)
--
-- Esegui UNA SOLA VOLTA in Supabase -> SQL Editor -> Run.
-- 100% IDEMPOTENTE: non cancella né sovrascrive nessun dato esistente!
-- ============================================================================

-- 1. CONTASCUOLA: TABELLA ANAGRAFICHE CLIENTI & FORNITORI
create table if not exists contascuola_app.anagrafiche (
  id bigint primary key,
  codice_classe text not null,
  codice_studente text not null,
  azienda_id bigint not null default 1,
  tipo text not null default 'cliente' check (tipo in ('cliente', 'fornitore', 'entrambi')),
  codice text not null default '',
  ragione_sociale text not null,
  piva_cf text default '',
  codice_sdi text default '0000000',
  regime text default 'Italia',
  pagamento text default 'Bonifico 30 gg',
  citta text default '',
  note text default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_anagrafiche_classe_stud
  on contascuola_app.anagrafiche (codice_classe, codice_studente, azienda_id);

-- Aggiunge il collegamento opzionale al soggetto sulle righe di Prima Nota (non distruttivo!)
alter table contascuola_app.operazioni
  add column if not exists anagrafica_id bigint,
  add column if not exists anagrafica_nome text default '';

grant select, insert, update, delete on contascuola_app.anagrafiche to anon, authenticated;

alter table contascuola_app.anagrafiche enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'contascuola_app'
      and tablename = 'anagrafiche'
      and policyname = 'scuola_anagrafiche_all'
  ) then
    create policy "scuola_anagrafiche_all"
      on contascuola_app.anagrafiche for all using (true) with check (true);
  end if;
end $$;

-- 2. HOTELSQUOLA PMS: TABELLA ANAGRAFICA OSPITI, AZIENDE & TOUR OPERATOR (CRM)
create table if not exists contascuola_app.pms_clienti (
  id bigint primary key,
  resort_id bigint not null,
  codice_classe text not null,
  tipo text not null default 'Privato',
  nominativo text not null,
  piva_cf text default '',
  cittadinanza text default 'Italia',
  tipo_documento text default 'Carta Identità',
  numero_documento text default '',
  email_simulata text default '',
  telefono_simulato text default '',
  preferenze_allergie text default '',
  note text default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_pms_clienti_resort
  on contascuola_app.pms_clienti (resort_id, codice_classe);

grant select, insert, update, delete on contascuola_app.pms_clienti to anon, authenticated;

alter table contascuola_app.pms_clienti enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'contascuola_app'
      and tablename = 'pms_clienti'
      and policyname = 'scuola_pms_clienti_all'
  ) then
    create policy "scuola_pms_clienti_all"
      on contascuola_app.pms_clienti for all using (true) with check (true);
  end if;
end $$;

notify pgrst, 'reload schema';
