-- ============================================================================
-- HotelScuola PMS v1.0 — Schema Database Supabase (Privacy-by-Design)
-- Usa lo stesso schema GIA' ESPOSTO di ContaScuola: contascuola_app
-- Zero configurazioni extra su Supabase -> Esegui in SQL Editor (idempotente!)
-- ============================================================================

create schema if not exists contascuola_app;
grant usage on schema contascuola_app to anon, authenticated;

-- 1. RESORT / AZIENDE TURISTICHE DEGLI STUDENTI (con supporto team/gruppi e slug)
create table if not exists contascuola_app.pms_resorts (
  id bigint primary key,
  slug text not null unique,
  codice_classe text not null,
  owner_studente text not null,
  membri jsonb not null default '[]'::jsonb,
  codice_invito text not null,
  nome text not null,
  tipologia text not null default 'Eco-Resort',
  categoria text not null default '4★',
  descrizione text not null default '',
  comune text not null default 'Casarano (LE)',
  questura text not null default 'Questura di Lecce',
  regione_default text not null default 'Puglia',
  p_iva text not null default '01234567890',
  imposta_soggiorno numeric(8,2) not null default 2.00,
  trattamento_base text not null default 'B&B',
  logo_emoji text not null default '🌿',
  colore_primario text not null default '#0f766e',
  colore_accento text not null default '#d97706',
  contascuola_classe text,
  contascuola_studente text,
  pubblico_in_vetrina boolean not null default true,
  camere jsonb not null default '[]'::jsonb,
  servizi jsonb not null default '[]'::jsonb,
  menu_ristorante jsonb not null default '[]'::jsonb,
  catalogo_spa jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_pms_resorts_classe
  on contascuola_app.pms_resorts (codice_classe);
create index if not exists idx_pms_resorts_slug
  on contascuola_app.pms_resorts (slug);

-- 2. PRENOTAZIONI & FRONT DESK
create table if not exists contascuola_app.pms_prenotazioni (
  id bigint primary key,
  codice_prenotazione text not null,
  resort_id bigint not null references contascuola_app.pms_resorts(id) on delete cascade,
  codice_classe text not null,
  cliente text not null,
  id_camera text not null,
  numero_camera text not null,
  tipologia_camera text not null default '',
  check_in date not null,
  check_out date not null,
  notti integer not null default 1,
  numero_ospiti integer not null default 1,
  trattamento text not null default 'B&B',
  canale text not null default 'Diretto',
  totale_soggiorno numeric(12,2) not null default 0,
  extra_servizi numeric(12,2) not null default 0,
  totale_conto numeric(12,2) not null default 0,
  stato text not null default 'Check-In Eseguito',
  wallet_studente text,
  note text,
  operatore text,
  created_at timestamptz not null default now()
);

create index if not exists idx_pms_pren_resort
  on contascuola_app.pms_prenotazioni (resort_id, created_at desc);
create index if not exists idx_pms_pren_classe
  on contascuola_app.pms_prenotazioni (codice_classe);

-- 3. SCHEDINE ALLOGGIATI WEB (TULPS Art. 109)
create table if not exists contascuola_app.pms_alloggiati (
  id bigint primary key,
  codice_schedina text not null,
  resort_id bigint not null references contascuola_app.pms_resorts(id) on delete cascade,
  codice_classe text not null,
  prenotazione_id bigint,
  codice_prenotazione text,
  tipo_alloggiato text not null default '16 - Ospite Singolo',
  cognome text not null,
  nome text not null,
  sesso text not null default 'M',
  data_nascita date,
  comune_nascita text,
  cittadinanza text not null default 'Italiana',
  tipo_documento text,
  numero_documento text,
  luogo_rilascio text,
  data_arrivo date not null,
  giorni_permanenza integer not null default 1,
  stato_invio text not null default 'Da Inviare',
  protocollo_ps text,
  operatore text,
  created_at timestamptz not null default now()
);

create index if not exists idx_pms_alloggiati_resort
  on contascuola_app.pms_alloggiati (resort_id, created_at desc);

-- 4. MOVIMENTAZIONE ISTAT (MODELLO C/59)
create table if not exists contascuola_app.pms_istat (
  id bigint primary key,
  codice_movimento text not null,
  resort_id bigint not null references contascuola_app.pms_resorts(id) on delete cascade,
  codice_classe text not null,
  prenotazione_id bigint,
  codice_prenotazione text,
  data_registrazione timestamptz not null default now(),
  tipo_movimento text not null default 'Arrivo',
  paese_residenza text not null default 'Italia',
  regione_residenza text,
  mezzo_trasporto text not null default 'Auto',
  numero_ospiti integer not null default 1,
  notti_previste integer not null default 1,
  stato_invio text not null default 'Da Trasmettere',
  operatore text
);

create index if not exists idx_pms_istat_resort
  on contascuola_app.pms_istat (resort_id, data_registrazione desc);

-- 5. FATTURE & DOCUMENTI COMMERCIALI EMESSI
create table if not exists contascuola_app.pms_fatture (
  id bigint primary key,
  resort_id bigint not null references contascuola_app.pms_resorts(id) on delete cascade,
  codice_classe text not null,
  prenotazione_id bigint,
  tipo_documento text not null default 'Documento Commerciale',
  numero_documento text not null,
  data_emissione date not null,
  cliente text not null,
  piva_cf_cliente text,
  imponibile numeric(12,2) not null default 0,
  iva numeric(12,2) not null default 0,
  imposta_soggiorno numeric(12,2) not null default 0,
  totale_documento numeric(12,2) not null default 0,
  metodo_pagamento text not null default 'POS / Carta',
  inviata_contascuola boolean not null default false,
  dettaglio_voci jsonb not null default '[]'::jsonb,
  operatore text,
  created_at timestamptz not null default now()
);

create index if not exists idx_pms_fatture_resort
  on contascuola_app.pms_fatture (resort_id, created_at desc);

-- 6. ECONOMATO & RICHIESTE DI ACQUISTO (CICLO PASSIVO)
create table if not exists contascuola_app.pms_richieste_acquisto (
  id bigint primary key,
  codice_rda text not null,
  resort_id bigint not null references contascuola_app.pms_resorts(id) on delete cascade,
  codice_classe text not null,
  data_richiesta date not null,
  reparto text not null default 'Cucina & F&B',
  fornitore text not null,
  descrizione text not null,
  aliquota_iva numeric(5,2) not null default 10,
  imponibile numeric(12,2) not null default 0,
  iva numeric(12,2) not null default 0,
  totale numeric(12,2) not null default 0,
  stato text not null default 'In Attesa Invio',
  numero_fattura_passiva text,
  operatore text,
  created_at timestamptz not null default now()
);

create index if not exists idx_pms_rda_resort
  on contascuola_app.pms_richieste_acquisto (resort_id, created_at desc);

-- 7. LOG REPARTI OPERATIVI (HOUSEKEEPING, RISTORANTE, SPA)
create table if not exists contascuola_app.pms_reparti_log (
  id bigint primary key,
  resort_id bigint not null references contascuola_app.pms_resorts(id) on delete cascade,
  codice_classe text not null,
  reparto text not null,
  prenotazione_id bigint,
  camera text,
  cliente text,
  dettaglio text not null,
  importo numeric(12,2) not null default 0,
  stato text not null default 'Registrato',
  operatore text,
  created_at timestamptz not null default now()
);

create index if not exists idx_pms_log_resort
  on contascuola_app.pms_reparti_log (resort_id, created_at desc);

-- 8. PORTAFOGLIO VIRTUALE UNICO DI CLASSE (BOOKING MARKETPLACE)
create table if not exists contascuola_app.pms_wallet (
  id bigint primary key,
  codice_classe text not null,
  codice_studente text not null,
  saldo numeric(12,2) not null default 1500.00,
  speso_totale numeric(12,2) not null default 0,
  prenotazioni_fatte integer not null default 0,
  updated_at timestamptz not null default now(),
  unique (codice_classe, codice_studente)
);

create index if not exists idx_pms_wallet_classe
  on contascuola_app.pms_wallet (codice_classe);

-- 9. PONTE CONTASCUOLA (garantisce esistenza tabella pms_documenti)
create table if not exists contascuola_app.pms_documenti (
  id bigint primary key,
  codice_classe text not null,
  codice_studente text not null,
  nome_resort text,
  direzione text not null check (direzione in ('ATTIVO', 'PASSIVO')),
  reparto text not null default 'Front Desk',
  tipo_documento text not null default 'Fattura',
  numero_documento text not null,
  data_documento date not null,
  controparte text not null,
  descrizione text not null,
  aliquota_iva numeric(5,2) not null default 10,
  imponibile numeric(12,2) not null default 0,
  iva numeric(12,2) not null default 0,
  escluso_art15 numeric(12,2) not null default 0,
  totale_documento numeric(12,2) not null default 0,
  contabilizzato boolean not null default false,
  operazione_id bigint,
  created_at timestamptz not null default now()
);

-- PERMESSI E RLS PER TUTTE LE TABELLE PMS
do $$
declare
  tbl text;
  pol text;
begin
  foreach tbl in array array[
    'pms_resorts',
    'pms_prenotazioni',
    'pms_alloggiati',
    'pms_istat',
    'pms_fatture',
    'pms_richieste_acquisto',
    'pms_reparti_log',
    'pms_wallet',
    'pms_documenti'
  ]
  loop
    execute format('grant select, insert, update, delete on contascuola_app.%I to anon, authenticated;', tbl);
    execute format('alter table contascuola_app.%I enable row level security;', tbl);
    pol := 'scuola_' || tbl || '_all';
    if not exists (
      select 1 from pg_policies
      where schemaname = 'contascuola_app'
        and tablename = tbl
        and policyname = pol
    ) then
      execute format('create policy %I on contascuola_app.%I for all using (true) with check (true);', pol, tbl);
    end if;
  end loop;
end $$;

notify pgrst, 'reload schema';
