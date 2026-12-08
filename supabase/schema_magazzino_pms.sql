-- ============================================================================
-- HotelScuola PMS v9 — Magazzino Reparti, Par Stock & Punto di Riordino (ROP)
-- Ispirato alla gestione reale di alta stagione (Ferragosto) nei Resort 4*/5*
--
-- 1. Crea contascuola_app.pms_catalogo_scorte_standard e lo popola con i
--    18 articoli più usati nei resort (Cucina/F&B, Bar/Colazioni, Housekeeping,
--    Spa & Benessere, Manutenzione Piscina/Camere) con aliquote IVA reali.
-- 2. Crea contascuola_app.pms_magazzino_scorte per le giacenze di ogni resort.
--
-- Esegui UNA SOLA VOLTA in Supabase -> SQL Editor -> Run.
-- 100% IDEMPOTENTE: non cancella né sovrascrive nessun dato esistente!
-- ============================================================================

-- 1. CATALOGO STANDARD DI RIFERIMENTO (18 ARTICOLI RESORT PREPOPOLATI)
create table if not exists contascuola_app.pms_catalogo_scorte_standard (
  codice text primary key,
  reparto text not null,
  nome text not null,
  unita text not null default 'pz',
  giacenza_iniziale numeric not null default 10,
  consumo_giornaliero numeric not null default 2,
  lead_time_gg integer not null default 2,
  scorta_sicurezza numeric not null default 4,
  par_stock numeric not null default 15,
  costo_unitario numeric not null default 10,
  aliquota_iva integer not null default 10,
  fornitore_abituale text not null default '',
  deperibile boolean not null default false
);

insert into contascuola_app.pms_catalogo_scorte_standard
  (codice, reparto, nome, unita, giacenza_iniziale, consumo_giornaliero, lead_time_gg, scorta_sicurezza, par_stock, costo_unitario, aliquota_iva, fornitore_abituale, deperibile)
values
  -- Cucina & F&B
  ('FB-01', 'Cucina & F&B', 'Uova fresche cat. A (vassoio 30 pz)', 'vassoi', 14, 3, 2, 4, 24, 6.80, 10, 'Masseria Avicola Salento S.r.l.', true),
  ('FB-02', 'Cucina & F&B', 'Latte fresco Alta Qualità (brick 1 lt)', 'lt', 40, 10, 2, 12, 70, 1.45, 4, 'Caseificio del Sud S.r.l.', true),
  ('FB-03', 'Cucina & F&B', 'Olio EVO Salento DOP (latta 5 lt)', 'latte', 8, 1, 3, 3, 14, 44.00, 4, 'Frantoio Ulivi Antichi', false),
  ('FB-04', 'Cucina & F&B', 'Farina Tipo 00 & Semola (sacco 5 kg)', 'sacchi', 12, 2, 3, 4, 20, 6.20, 4, 'Molino Pugliese S.r.l.', false),
  ('FB-05', 'Cucina & F&B', 'Mozzarella & Latticini freschi (vasca 2 kg)', 'vasche', 9, 2, 2, 3, 16, 17.50, 4, 'Caseificio del Sud S.r.l.', true),
  ('FB-06', 'Cucina & F&B', 'Ortaggi & Frutta fresca Km 0 (cassetta 10 kg)', 'cassette', 9, 3, 1, 3, 18, 18.00, 4, 'Ortofrutta Ugento Bio', true),
  -- Bar & Colazioni
  ('BR-01', 'Bar & Colazioni', 'Caffè in grani Miscela Espresso (conf. 1 kg)', 'kg', 18, 3, 3, 5, 30, 18.50, 22, 'Torrefazione Adriatica S.r.l.', false),
  ('BR-02', 'Bar & Colazioni', 'Cornetti & Brioche colazione (cartone 50 pz)', 'cartoni', 13, 3, 2, 4, 22, 24.00, 10, 'Forno Salentino S.r.l.', true),
  ('BR-03', 'Bar & Colazioni', 'Acqua minerale vetro 0,75 lt (cassa 12 bott.)', 'casse', 34, 8, 2, 10, 65, 5.40, 22, 'Bevande Sud Distribuzione', false),
  ('BR-04', 'Bar & Colazioni', 'Succhi di frutta & Premute Bio (cartone 12 lt)', 'cartoni', 13, 3, 2, 4, 24, 16.80, 10, 'Bevande Sud Distribuzione', true),
  -- Housekeeping & Lavanderia
  ('HK-01', 'Housekeeping & Lavanderia', 'Carta igienica Ecolabel 3 veli (pacco 24 rotoli)', 'pacchi', 18, 4, 2, 5, 32, 11.20, 22, 'EcoHygiene Hotel S.r.l.', false),
  ('HK-02', 'Housekeeping & Lavanderia', 'Kit cortesia Eco-Bio camere (box 50 set)', 'box', 9, 2, 3, 3, 20, 38.00, 22, 'EcoHygiene Hotel S.r.l.', false),
  ('HK-03', 'Housekeeping & Lavanderia', 'Detergente igienizzante HACCP (tanica 5 lt)', 'taniche', 10, 2, 3, 3, 18, 14.50, 22, 'EcoHygiene Hotel S.r.l.', false),
  ('HK-04', 'Housekeeping & Lavanderia', 'Set biancheria spugna & lenzuola (noleggio)', 'set', 45, 14, 1, 15, 95, 9.50, 22, 'Lavanderia Industriale Salento', false),
  -- Spa & Benessere
  ('SP-01', 'Spa & Benessere', 'Olio massaggio Bio mandorle & agrumi (1 lt)', 'flaconi', 8, 1, 4, 3, 14, 26.00, 22, 'Botanica Mediterranea Spa', false),
  ('SP-02', 'Spa & Benessere', 'Ciabattine & Kit Spa ospiti (box 25 set)', 'box', 7, 2, 3, 3, 18, 42.00, 22, 'Botanica Mediterranea Spa', false),
  -- Manutenzione & Utenze
  ('MN-01', 'Manutenzione & Utenze', 'Cloro & Regolatore pH Piscina (fusto 25 kg)', 'fusti', 6, 1, 3, 2, 12, 58.00, 22, 'AcquaPool Service S.r.l.', false),
  ('MN-02', 'Manutenzione & Utenze', 'Lampade LED & Ricambi elettrici (box 20 pz)', 'box', 5, 0.5, 4, 2, 8, 34.00, 22, 'ElettroForniture Sud S.r.l.', false)
on conflict (codice) do nothing;

grant select on contascuola_app.pms_catalogo_scorte_standard to anon, authenticated;
alter table contascuola_app.pms_catalogo_scorte_standard enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'contascuola_app'
      and tablename = 'pms_catalogo_scorte_standard'
      and policyname = 'scuola_catalogo_scorte_read'
  ) then
    create policy "scuola_catalogo_scorte_read"
      on contascuola_app.pms_catalogo_scorte_standard for select using (true);
  end if;
end $$;

-- 2. MAGAZZINO GIACENZE PER SINGOLO RESORT
create table if not exists contascuola_app.pms_magazzino_scorte (
  id bigint primary key,
  resort_id bigint not null,
  codice_classe text not null,
  codice text not null default '',
  reparto text not null default 'Cucina & F&B',
  nome text not null,
  unita text not null default 'pz',
  giacenza numeric not null default 0,
  consumo_giornaliero numeric not null default 1,
  lead_time_gg integer not null default 2,
  scorta_sicurezza numeric not null default 2,
  par_stock numeric not null default 10,
  costo_unitario numeric not null default 0,
  aliquota_iva integer not null default 10,
  fornitore_abituale text default '',
  deperibile boolean not null default false,
  data_scadenza text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_pms_magazzino_resort
  on contascuola_app.pms_magazzino_scorte (resort_id, codice_classe, reparto);

grant select, insert, update, delete on contascuola_app.pms_magazzino_scorte to anon, authenticated;

alter table contascuola_app.pms_magazzino_scorte enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'contascuola_app'
      and tablename = 'pms_magazzino_scorte'
      and policyname = 'scuola_pms_magazzino_all'
  ) then
    create policy "scuola_pms_magazzino_all"
      on contascuola_app.pms_magazzino_scorte for all using (true) with check (true);
  end if;
end $$;

notify pgrst, 'reload schema';
