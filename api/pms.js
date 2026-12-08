// ============================================================================
// HotelScuola PMS v1.0 — Vercel Serverless Proxy: /api/pms
// Privacy-by-Design (Zero Google Login, Zero Chiavi nel Browser)
// Condivide lo schema `contascuola_app` su Supabase per ponte nativo ContaScuola
// ============================================================================

const SCHEMA = 'contascuola_app';

function getSbConfig() {
  const url = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const key = (process.env.SUPABASE_KEY || process.env.SUPABASE_ANON_KEY || '').trim();
  return { url, key, configured: Boolean(url && key) };
}

function getTeacherPin() {
  return String(process.env.DOCENTE_PIN || '2026').trim();
}

function buildHeaders(key) {
  const headers = {
    'Content-Type': 'application/json',
    'apikey': key,
    'Accept-Profile': SCHEMA,
    'Content-Profile': SCHEMA,
    'Prefer': 'return=representation'
  };
  if (key.startsWith('eyJ')) {
    headers['Authorization'] = 'Bearer ' + key;
  }
  return headers;
}

async function sbFetch(cfg, table, method = 'GET', query = '', body = null) {
  const endpoint = `${cfg.url}/rest/v1/${table}${query ? '?' + query : ''}`;
  const res = await fetch(endpoint, {
    method,
    headers: buildHeaders(cfg.key),
    body: body !== null ? JSON.stringify(body) : undefined
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Supabase ${res.status}: ${text.slice(0, 240)}`);
  }
  return text ? JSON.parse(text) : [];
}

function uid() {
  return Date.now() * 1000 + Math.floor(Math.random() * 999);
}

function cleanCode(v, fallback = '') {
  return String(v || fallback).trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32);
}

function cleanSlug(v) {
  return String(v || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 42);
}

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function daysBetween(checkIn, checkOut) {
  const d1 = new Date(checkIn);
  const d2 = new Date(checkOut);
  if (isNaN(d1.getTime()) || isNaN(d2.getTime())) return 0;
  return Math.round((d2 - d1) / (1000 * 60 * 60 * 24));
}

function isResortMember(resort, codiceStudente, teacherPin) {
  if (teacherPin && String(teacherPin).trim() === getTeacherPin()) return true;
  if (!resort || !codiceStudente) return false;
  if (cleanCode(resort.owner_studente) === codiceStudente) return true;
  const membri = Array.isArray(resort.membri) ? resort.membri : [];
  return membri.map((m) => cleanCode(m)).includes(codiceStudente);
}

function getStarterTemplate(tipologia) {
  const baseServizi = [
    { id: 'SRV-1', descrizione: 'Transfer Stazione / Aeroporto', prezzo: 35, tipoAddebito: 'Una tantum' },
    { id: 'SRV-2', descrizione: 'Noleggio E-Bike Escursione', prezzo: 25, tipoAddebito: 'Al giorno' },
    { id: 'SRV-3', descrizione: 'Late Check-out (fino alle 16:00)', prezzo: 40, tipoAddebito: 'Una tantum' },
    { id: 'SRV-4', descrizione: 'Culla / Letto Aggiuntivo', prezzo: 15, tipoAddebito: 'Al giorno' }
  ];

  const baseMenu = [
    {
      id: 'M-01', cat: 'Colazione & Buffet', nome: 'Colazione Tipica del Territorio',
      desc: 'Dolci artigianali, frutta di stagione e caffetteria', allergeni: 'Glutine, Latte, Uova', prezzo: 0,
      ingredienti: [
        { nome: 'Pasticciotto / Cornetto artigianale', qty: 1, unita: 'pz', costoUnitario: 0.95 },
        { nome: 'Caffetteria (caffè espresso e latte fresco)', qty: 1, unita: 'pz', costoUnitario: 0.45 },
        { nome: 'Frutta fresca di stagione km 0', qty: 150, unita: 'g', costoUnitario: 2.80 },
        { nome: 'Spremuta di agrumi / Succo bio', qty: 200, unita: 'ml', costoUnitario: 3.20 },
        { nome: 'Pane, burro e confetture del territorio', qty: 1, unita: 'pz', costoUnitario: 0.65 }
      ]
    },
    {
      id: 'M-02', cat: 'Primi Piatti', nome: 'Orecchiette alle Cime di Rapa & Briciole Croccanti',
      desc: 'Pasta fresca fatta a mano con olio EVO bio', allergeni: 'Glutine', prezzo: 16,
      ingredienti: [
        { nome: 'Orecchiette fresche artigianali', qty: 120, unita: 'g', costoUnitario: 7.50 },
        { nome: 'Cime di rapa fresche (peso lordo con scarto)', qty: 280, unita: 'g', costoUnitario: 3.80 },
        { nome: 'Filetti di alici sott\'olio', qty: 20, unita: 'g', costoUnitario: 32.00 },
        { nome: 'Olio EVO biologico del territorio', qty: 30, unita: 'ml', costoUnitario: 11.00 },
        { nome: 'Pane raffermo tostato, mandorle, aglio e peperoncino', qty: 50, unita: 'g', costoUnitario: 12.00 }
      ]
    },
    {
      id: 'M-03', cat: 'Primi Piatti', nome: 'Linguine allo Scoglio del Mediterraneo',
      desc: 'Pescato locale del giorno con pomodorini datterini', allergeni: 'Glutine, Crostacei, Molluschi', prezzo: 22,
      ingredienti: [
        { nome: 'Linguine di semola trafilate al bronzo', qty: 110, unita: 'g', costoUnitario: 3.80 },
        { nome: 'Vongole veraci fresche', qty: 100, unita: 'g', costoUnitario: 18.00 },
        { nome: 'Cozze locali fresche', qty: 120, unita: 'g', costoUnitario: 4.50 },
        { nome: 'Gamberi / Scampi freschi', qty: 80, unita: 'g', costoUnitario: 24.00 },
        { nome: 'Calamari puliti', qty: 60, unita: 'g', costoUnitario: 16.00 },
        { nome: 'Pomodorini datterini, vino bianco e olio EVO', qty: 80, unita: 'g', costoUnitario: 5.50 }
      ]
    },
    {
      id: 'M-04', cat: 'Secondi Piatti', nome: 'Filetto di Orata in Crosta di Erbe Aromatiche',
      desc: 'Con verdure grigliate a km 0', allergeni: 'Pesce', prezzo: 24,
      ingredienti: [
        { nome: 'Filetto di orata fresca del Mediterraneo', qty: 200, unita: 'g', costoUnitario: 22.00 },
        { nome: 'Verdure di stagione grigliate (zucchine, melanzane, peperoni)', qty: 180, unita: 'g', costoUnitario: 3.80 },
        { nome: 'Panure di erbe aromatiche e scorza di limone', qty: 35, unita: 'g', costoUnitario: 8.00 },
        { nome: 'Olio EVO biologico', qty: 25, unita: 'ml', costoUnitario: 11.00 },
        { nome: 'Patate al forno di contorno', qty: 150, unita: 'g', costoUnitario: 2.20 }
      ]
    },
    {
      id: 'M-05', cat: 'Cantina & Bar', nome: 'Bottiglia Vino DOC Locale (75 cl)',
      desc: 'Selezione sommelier del territorio', allergeni: 'Solfiti', prezzo: 20,
      ingredienti: [
        { nome: 'Bottiglia Vino DOC cantina del territorio (75 cl)', qty: 1, unita: 'pz', costoUnitario: 5.80 }
      ]
    },
    {
      id: 'M-06', cat: 'Cantina & Bar', nome: 'Cocktail Analcolico agli Agrumi Bio',
      desc: 'Servizio Lounge Bar & Piscina', allergeni: 'Nessuno', prezzo: 8,
      ingredienti: [
        { nome: 'Spremuta fresca di arance e limoni bio', qty: 120, unita: 'ml', costoUnitario: 4.50 },
        { nome: 'Acqua tonica / Ginger beer premium', qty: 1, unita: 'pz', costoUnitario: 0.95 },
        { nome: 'Sciroppo artigianale, menta fresca e ghiaccio', qty: 1, unita: 'pz', costoUnitario: 0.45 }
      ]
    }
  ];

  const baseSpa = [
    { id: 'S-01', cat: 'Percorsi', nome: 'Percorso Idroterapico & Bagno Turco', durata: '60 min', desc: 'Piscina riscaldata, sauna finlandese e tisaneria bio', prezzo: 0 },
    { id: 'S-02', cat: 'Massaggi', nome: 'Massaggio Rilassante Aromaterapico', durata: '45 min', desc: 'Trattamento corpo rigenerante con oli essenziali naturali', prezzo: 50 },
    { id: 'S-03', cat: 'Viso', nome: 'Rituale Viso Idratante all\'Aloe Vera', durata: '30 min', desc: 'Trattamento illuminante bio', prezzo: 35 },
    { id: 'S-04', cat: 'Coppia', nome: 'Private Spa Suite & Tisana Detox', durata: '50 min', desc: 'Percorso benessere riservato per 2 ospiti', prezzo: 75 }
  ];

  const t = String(tipologia || 'Eco-Resort');
  if (t === 'Masseria' || t === 'Agriturismo') {
    return {
      logo_emoji: '🫒',
      colore_primario: '#3f6212',
      colore_accento: '#ca8a04',
      descrizione: 'Antica dimora rurale immersa tra gli ulivi secolari con cucina a km 0, piscina panoramica ed esperienze enogastronomiche.',
      camere: [
        { id: 'C-101', numero: '101', tipologia: 'Classic Uliveto', posti: 2, tariffa: 110, stato: 'Disponibile', statoPulizia: 'Pulita', descrizione: 'Camera in pietra leccese con patio privato' },
        { id: 'C-102', numero: '102', tipologia: 'Superior Corte', posti: 2, tariffa: 135, stato: 'Disponibile', statoPulizia: 'Pulita', descrizione: 'Affaccio sulla corte interna storica' },
        { id: 'C-201', numero: '201', tipologia: 'Junior Suite Giardino', posti: 3, tariffa: 175, stato: 'Disponibile', statoPulizia: 'Pulita', descrizione: 'Ampia suite con volta a stella e giardino privato' },
        { id: 'C-202', numero: '202', tipologia: 'Family Trullo / Lamia', posti: 4, tariffa: 220, stato: 'Disponibile', statoPulizia: 'Pulita', descrizione: 'Soluzione ideale per famiglie con doppio ambiente' }
      ],
      servizi: baseServizi,
      menu_ristorante: baseMenu,
      catalogo_spa: baseSpa
    };
  }
  if (t === 'B&B') {
    return {
      logo_emoji: '🏡',
      colore_primario: '#0369a1',
      colore_accento: '#f59e0b',
      descrizione: 'B&B boutique accogliente nel cuore del centro storico, con colazione artigianale e accoglienza personalizzata.',
      camere: [
        { id: 'C-01', numero: '1', tipologia: 'Matrimoniale Standard', posti: 2, tariffa: 85, stato: 'Disponibile', statoPulizia: 'Pulita', descrizione: 'Luminosa con balconcino sul centro' },
        { id: 'C-02', numero: '2', tipologia: 'Matrimoniale Superior', posti: 2, tariffa: 105, stato: 'Disponibile', statoPulizia: 'Pulita', descrizione: 'Arredi artigianali e doccia emozionale' },
        { id: 'C-03', numero: '3', tipologia: 'Tripla Familiare', posti: 3, tariffa: 130, stato: 'Disponibile', statoPulizia: 'Pulita', descrizione: 'Spaziosa con angolo tisaneria' }
      ],
      servizi: baseServizi,
      menu_ristorante: baseMenu.slice(0, 2),
      catalogo_spa: baseSpa.slice(0, 1)
    };
  }
  if (t === 'Hotel') {
    return {
      logo_emoji: '🏨',
      colore_primario: '#1e3a8a',
      colore_accento: '#0ea5e9',
      descrizione: 'Hotel moderno per clientela business e leisure, con ristorante gourmet, sala congressi e area wellness.',
      camere: [
        { id: 'C-101', numero: '101', tipologia: 'Singola Business', posti: 1, tariffa: 95, stato: 'Disponibile', statoPulizia: 'Pulita', descrizione: 'Scrivania ergonomica e fibra ultra-veloce' },
        { id: 'C-102', numero: '102', tipologia: 'Doppia Classic', posti: 2, tariffa: 130, stato: 'Disponibile', statoPulizia: 'Pulita', descrizione: 'Comfort 4 stelle con vista città' },
        { id: 'C-201', numero: '201', tipologia: 'Executive Deluxe', posti: 2, tariffa: 170, stato: 'Disponibile', statoPulizia: 'Pulita', descrizione: 'Piano alto con accesso lounge incluso' },
        { id: 'C-301', numero: '301', tipologia: 'Suite Panoramica', posti: 4, tariffa: 250, stato: 'Disponibile', statoPulizia: 'Pulita', descrizione: 'Terrazza privata e area living' }
      ],
      servizi: baseServizi,
      menu_ristorante: baseMenu,
      catalogo_spa: baseSpa
    };
  }
  return {
    logo_emoji: '🌿',
    colore_primario: '#0f766e',
    colore_accento: '#d97706',
    descrizione: 'Eco-Resort sostenibile a basso impatto ambientale con camere bio-design, ristorante a filiera corta e centro benessere olistico.',
    camere: [
      { id: 'C-101', numero: '101', tipologia: 'Eco-Classic Giardino', posti: 2, tariffa: 120, stato: 'Disponibile', statoPulizia: 'Pulita', descrizione: 'Legno certificato e veranda sul parco' },
      { id: 'C-102', numero: '102', tipologia: 'Eco-Superior Vista Mare', posti: 2, tariffa: 155, stato: 'Disponibile', statoPulizia: 'Pulita', descrizione: 'Terrazza panoramica e domotica green' },
      { id: 'C-201', numero: '201', tipologia: 'Junior Suite Benessere', posti: 3, tariffa: 195, stato: 'Disponibile', statoPulizia: 'Pulita', descrizione: 'Accesso diretto Spa e vasca idromassaggio' },
      { id: 'C-202', numero: '202', tipologia: 'Family Lodge Bio', posti: 4, tariffa: 240, stato: 'Disponibile', statoPulizia: 'Pulita', descrizione: 'Due camere comunicanti per famiglie' },
      { id: 'C-301', numero: '301', tipologia: 'Prestige Suite Panoramica', posti: 2, tariffa: 290, stato: 'Disponibile', statoPulizia: 'Pulita', descrizione: 'Suite esclusiva con solarium riservato' }
    ],
    servizi: baseServizi,
    menu_ristorante: baseMenu,
    catalogo_spa: baseSpa
  };
}

async function ensureWallet(cfg, codiceClasse, codiceStudente) {
  const q = `codice_classe=eq.${encodeURIComponent(codiceClasse)}&codice_studente=eq.${encodeURIComponent(codiceStudente)}`;
  const existing = await sbFetch(cfg, 'pms_wallet', 'GET', q);
  if (existing && existing.length > 0) return existing[0];
  const created = await sbFetch(cfg, 'pms_wallet', 'POST', '', {
    id: uid(),
    codice_classe: codiceClasse,
    codice_studente: codiceStudente,
    saldo: 1500.00,
    speso_totale: 0,
    prenotazioni_fatte: 0
  });
  return Array.isArray(created) ? created[0] : created;
}

async function pushToContaScuola(cfg, resort, doc) {
  const csClasse = cleanCode(resort.contascuola_classe || resort.codice_classe);
  const csStudente = cleanCode(resort.contascuola_studente || resort.owner_studente);
  if (!csClasse || !csStudente) {
    return { inviato: false, motivo: 'Coordinate ContaScuola non configurate nel Resort.' };
  }
  try {
    const payload = {
      id: uid(),
      codice_classe: csClasse,
      codice_studente: csStudente,
      nome_resort: String(resort.nome || 'Resort Didattico').slice(0, 120),
      direzione: doc.direzione === 'PASSIVO' ? 'PASSIVO' : 'ATTIVO',
      reparto: String(doc.reparto || 'Front Desk').slice(0, 60),
      tipo_documento: String(doc.tipo_documento || 'Fattura').slice(0, 60),
      numero_documento: String(doc.numero_documento || '').slice(0, 60),
      data_documento: String(doc.data_documento || todayISO()).slice(0, 10),
      controparte: String(doc.controparte || 'Cliente').slice(0, 120),
      descrizione: String(doc.descrizione || '').slice(0, 300),
      aliquota_iva: Number(doc.aliquota_iva) || 10,
      imponibile: round2(doc.imponibile),
      iva: round2(doc.iva),
      escluso_art15: round2(doc.escluso_art15),
      totale_documento: round2(doc.totale_documento),
      contabilizzato: false
    };
    await sbFetch(cfg, 'pms_documenti', 'POST', '', payload);
    return { inviato: true, csClasse, csStudente };
  } catch (err) {
    return { inviato: false, motivo: err.message };
  }
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();

  const cfg = getSbConfig();

  if (req.method === 'GET') {
    if (!cfg.configured) {
      return res.status(200).json({ ok: true, configured: false, schema: SCHEMA });
    }
    try {
      await sbFetch(cfg, 'pms_resorts', 'GET', 'select=id&limit=1');
      return res.status(200).json({ ok: true, configured: true, connected: true, pms_ready: true, schema: SCHEMA });
    } catch (err) {
      return res.status(200).json({ ok: true, configured: true, connected: false, pms_ready: false, schema: SCHEMA, error: err.message });
    }
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Metodo non consentito' });
  }
  if (!cfg.configured) {
    return res.status(503).json({ error: 'Database Supabase non configurato su Vercel (imposta SUPABASE_URL e SUPABASE_KEY).' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const action = String(body.action || '');
    const codiceClasse = cleanCode(body.codice_classe);
    const codiceStudente = cleanCode(body.codice_studente);
    const teacherPin = body.teacher_pin ? String(body.teacher_pin).trim() : '';

    // ------------------------------------------------------------------------
    // 1. PUBLIC LOOKUP BY SLUG (per link diretto ?resort=slug o ?booking=slug)
    // ------------------------------------------------------------------------
    if (action === 'get_resort_by_slug') {
      const slug = cleanSlug(body.slug);
      if (!slug) return res.status(400).json({ error: 'Slug mancante' });
      const rows = await sbFetch(cfg, 'pms_resorts', 'GET', `slug=eq.${encodeURIComponent(slug)}&limit=1`);
      if (!rows.length) return res.status(404).json({ error: `Nessun resort trovato con indirizzo "${slug}".` });
      const r = rows[0];
      return res.status(200).json({
        ok: true,
        resort: {
          id: r.id,
          slug: r.slug,
          codice_classe: r.codice_classe,
          owner_studente: r.owner_studente,
          membri: r.membri,
          nome: r.nome,
          tipologia: r.tipologia,
          categoria: r.categoria,
          descrizione: r.descrizione,
          comune: r.comune,
          regione_default: r.regione_default,
          imposta_soggiorno: r.imposta_soggiorno,
          trattamento_base: r.trattamento_base,
          logo_emoji: r.logo_emoji,
          colore_primario: r.colore_primario,
          colore_accento: r.colore_accento,
          pubblico_in_vetrina: r.pubblico_in_vetrina,
          camere: r.camere || [],
          servizi: r.servizi || [],
          menu_ristorante: r.menu_ristorante || [],
          catalogo_spa: r.catalogo_spa || []
        }
      });
    }

    // ------------------------------------------------------------------------
    // 2. HUB DI CLASSE: MIEI RESORT + VETRINA CLASSE + WALLET STUDENTE
    // ------------------------------------------------------------------------
    if (action === 'list_hub') {
      if (!codiceClasse || !codiceStudente) {
        return res.status(400).json({ error: 'Codice Classe e Codice Studente sono obbligatori.' });
      }
      const [allResorts, wallet] = await Promise.all([
        sbFetch(cfg, 'pms_resorts', 'GET', `codice_classe=eq.${encodeURIComponent(codiceClasse)}&order=created_at.desc`),
        ensureWallet(cfg, codiceClasse, codiceStudente)
      ]);
      const myResorts = (allResorts || []).filter((r) => isResortMember(r, codiceStudente, ''));
      const vetrinaResorts = (allResorts || [])
        .filter((r) => r.pubblico_in_vetrina !== false)
        .map((r) => ({
          id: r.id,
          slug: r.slug,
          codice_classe: r.codice_classe,
          owner_studente: r.owner_studente,
          membri: r.membri || [],
          nome: r.nome,
          tipologia: r.tipologia,
          categoria: r.categoria,
          descrizione: r.descrizione,
          comune: r.comune,
          imposta_soggiorno: r.imposta_soggiorno,
          trattamento_base: r.trattamento_base,
          logo_emoji: r.logo_emoji,
          colore_primario: r.colore_primario,
          colore_accento: r.colore_accento,
          camere: r.camere || [],
          servizi: r.servizi || [],
          menu_ristorante: r.menu_ristorante || [],
          catalogo_spa: r.catalogo_spa || []
        }));
      return res.status(200).json({ ok: true, myResorts, vetrinaResorts, wallet });
    }

    // ------------------------------------------------------------------------
    // 3. CREA NUOVA AZIENDA TURISTICA (RESORT)
    // ------------------------------------------------------------------------
    if (action === 'create_resort') {
      if (!codiceClasse || !codiceStudente) {
        return res.status(400).json({ error: 'Accedi con Codice Classe e Codice Studente.' });
      }
      const d = body.resort || {};
      const nome = String(d.nome || '').trim().slice(0, 100);
      if (!nome) return res.status(400).json({ error: 'Inserisci il nome della tua struttura turistica.' });

      let slug = cleanSlug(d.slug || nome);
      if (!slug || slug.length < 3) slug = cleanSlug(nome + '-' + codiceStudente);

      // Verifica unicità slug
      const dup = await sbFetch(cfg, 'pms_resorts', 'GET', `slug=eq.${encodeURIComponent(slug)}&select=id`);
      if (dup && dup.length > 0) {
        slug = `${slug}-${Math.floor(100 + Math.random() * 899)}`;
      }

      const tpl = getStarterTemplate(d.tipologia || 'Eco-Resort');
      const invito = `${slug.slice(0, 4).toUpperCase().replace(/[^A-Z0-9]/g, 'R')}-${Math.floor(1000 + Math.random() * 8999)}`;

      const record = {
        id: uid(),
        slug,
        codice_classe: codiceClasse,
        owner_studente: codiceStudente,
        membri: [codiceStudente],
        codice_invito: invito,
        nome,
        tipologia: String(d.tipologia || 'Eco-Resort').slice(0, 40),
        categoria: String(d.categoria || '4★').slice(0, 24),
        descrizione: String(d.descrizione || tpl.descrizione).slice(0, 600),
        comune: String(d.comune || 'Casarano (LE)').slice(0, 80),
        questura: String(d.questura || 'Questura di Lecce').slice(0, 80),
        regione_default: String(d.regione_default || 'Puglia').slice(0, 60),
        p_iva: String(d.p_iva || '01234567890').slice(0, 24),
        imposta_soggiorno: round2(d.imposta_soggiorno !== undefined ? d.imposta_soggiorno : 2.00),
        trattamento_base: String(d.trattamento_base || 'B&B').slice(0, 40),
        logo_emoji: String(d.logo_emoji || tpl.logo_emoji).slice(0, 8),
        colore_primario: String(d.colore_primario || tpl.colore_primario).slice(0, 16),
        colore_accento: String(d.colore_accento || tpl.colore_accento).slice(0, 16),
        contascuola_classe: cleanCode(d.contascuola_classe || codiceClasse),
        contascuola_studente: cleanCode(d.contascuola_studente || codiceStudente),
        pubblico_in_vetrina: d.pubblico_in_vetrina !== false,
        camere: tpl.camere,
        servizi: tpl.servizi,
        menu_ristorante: tpl.menu_ristorante,
        catalogo_spa: tpl.catalogo_spa
      };

      const saved = await sbFetch(cfg, 'pms_resorts', 'POST', '', record);
      return res.status(200).json({ ok: true, resort: Array.isArray(saved) ? saved[0] : saved });
    }

    // ------------------------------------------------------------------------
    // 4. UNISCITI A UN RESORT DI GRUPPO VIA CODICE INVITO
    // ------------------------------------------------------------------------
    if (action === 'join_resort') {
      if (!codiceClasse || !codiceStudente) {
        return res.status(400).json({ error: 'Codice Classe e Codice Studente obbligatori.' });
      }
      const invito = String(body.codice_invito || '').trim().toUpperCase();
      if (!invito) return res.status(400).json({ error: 'Inserisci il Codice Invito del gruppo.' });

      const found = await sbFetch(
        cfg,
        'pms_resorts',
        'GET',
        `codice_classe=eq.${encodeURIComponent(codiceClasse)}&codice_invito=eq.${encodeURIComponent(invito)}&limit=1`
      );
      if (!found.length) {
        return res.status(404).json({ error: `Nessuna azienda trovata nella classe ${codiceClasse} con codice invito "${invito}".` });
      }
      const resort = found[0];
      const membri = Array.isArray(resort.membri) ? [...resort.membri] : [resort.owner_studente];
      if (!membri.map((m) => cleanCode(m)).includes(codiceStudente)) {
        membri.push(codiceStudente);
        await sbFetch(cfg, 'pms_resorts', 'PATCH', `id=eq.${resort.id}`, {
          membri,
          updated_at: new Date().toISOString()
        });
        resort.membri = membri;
      }
      return res.status(200).json({ ok: true, resort });
    }

    // ------------------------------------------------------------------------
    // 5. CARICA TUTTI I DATI OPERATIVI DI UN RESORT
    // ------------------------------------------------------------------------
    if (action === 'load_resort_full') {
      const resortId = Number(body.resort_id);
      if (!resortId) return res.status(400).json({ error: 'resort_id mancante' });
      const rows = await sbFetch(cfg, 'pms_resorts', 'GET', `id=eq.${resortId}&limit=1`);
      if (!rows.length) return res.status(404).json({ error: 'Resort non trovato.' });
      const resort = rows[0];
      if (!isResortMember(resort, codiceStudente, teacherPin)) {
        return res.status(403).json({ error: 'Non fai parte del team di questo resort. Chiedi il Codice Invito o usa la Vetrina Booking.' });
      }
      const [prenotazioni, alloggiati, istat, fatture, richieste_acquisto, reparti_log, class_wallets, clienti, scorte] = await Promise.all([
        sbFetch(cfg, 'pms_prenotazioni', 'GET', `resort_id=eq.${resortId}&order=created_at.desc`),
        sbFetch(cfg, 'pms_alloggiati', 'GET', `resort_id=eq.${resortId}&order=created_at.desc`),
        sbFetch(cfg, 'pms_istat', 'GET', `resort_id=eq.${resortId}&order=data_registrazione.desc`),
        sbFetch(cfg, 'pms_fatture', 'GET', `resort_id=eq.${resortId}&order=created_at.desc`),
        sbFetch(cfg, 'pms_richieste_acquisto', 'GET', `resort_id=eq.${resortId}&order=created_at.desc`),
        sbFetch(cfg, 'pms_reparti_log', 'GET', `resort_id=eq.${resortId}&order=created_at.desc&limit=100`),
        sbFetch(cfg, 'pms_wallet', 'GET', `codice_classe=eq.${encodeURIComponent(resort.codice_classe)}&order=codice_studente.asc`),
        sbFetch(cfg, 'pms_clienti', 'GET', `resort_id=eq.${resortId}&order=nominativo.asc`).catch(() => []),
        sbFetch(cfg, 'pms_magazzino_scorte', 'GET', `resort_id=eq.${resortId}&order=reparto.asc,codice.asc`).catch(() => [])
      ]);
      return res.status(200).json({
        ok: true,
        resort,
        prenotazioni,
        alloggiati,
        istat,
        fatture,
        richieste_acquisto,
        reparti_log,
        class_wallets,
        clienti,
        scorte
      });
    }

    // ------------------------------------------------------------------------
    // 6. AGGIORNA CONFIGURAZIONE / CAMERE / MENU / SPA / TEAM DEL RESORT
    // ------------------------------------------------------------------------
    if (action === 'update_resort_config') {
      const resortId = Number(body.resort_id);
      const patch = body.patch || {};
      if (!resortId) return res.status(400).json({ error: 'resort_id mancante' });
      const rows = await sbFetch(cfg, 'pms_resorts', 'GET', `id=eq.${resortId}&limit=1`);
      if (!rows.length) return res.status(404).json({ error: 'Resort non trovato.' });
      const resort = rows[0];
      if (!isResortMember(resort, codiceStudente, teacherPin)) {
        return res.status(403).json({ error: 'Non autorizzato a modificare questo resort.' });
      }

      const updateObj = { updated_at: new Date().toISOString() };
      if (patch.nome !== undefined) updateObj.nome = String(patch.nome).trim().slice(0, 100) || resort.nome;
      if (patch.slug !== undefined) {
        const newSlug = cleanSlug(patch.slug);
        if (newSlug && newSlug.length >= 3 && newSlug !== resort.slug) {
          const dup = await sbFetch(cfg, 'pms_resorts', 'GET', `slug=eq.${encodeURIComponent(newSlug)}&select=id`);
          if (dup && dup.length > 0 && Number(dup[0].id) !== resortId) {
            return res.status(409).json({ error: `Lo slug "${newSlug}" è già usato da un'altra azienda. Scegline un altro.` });
          }
          updateObj.slug = newSlug;
        }
      }
      if (patch.tipologia !== undefined) updateObj.tipologia = String(patch.tipologia).slice(0, 40);
      if (patch.categoria !== undefined) updateObj.categoria = String(patch.categoria).slice(0, 24);
      if (patch.descrizione !== undefined) updateObj.descrizione = String(patch.descrizione).slice(0, 600);
      if (patch.comune !== undefined) updateObj.comune = String(patch.comune).slice(0, 80);
      if (patch.questura !== undefined) updateObj.questura = String(patch.questura).slice(0, 80);
      if (patch.regione_default !== undefined) updateObj.regione_default = String(patch.regione_default).slice(0, 60);
      if (patch.p_iva !== undefined) updateObj.p_iva = String(patch.p_iva).slice(0, 24);
      if (patch.imposta_soggiorno !== undefined) updateObj.imposta_soggiorno = round2(patch.imposta_soggiorno);
      if (patch.trattamento_base !== undefined) updateObj.trattamento_base = String(patch.trattamento_base).slice(0, 40);
      if (patch.logo_emoji !== undefined) updateObj.logo_emoji = String(patch.logo_emoji).slice(0, 8);
      if (patch.colore_primario !== undefined) updateObj.colore_primario = String(patch.colore_primario).slice(0, 16);
      if (patch.colore_accento !== undefined) updateObj.colore_accento = String(patch.colore_accento).slice(0, 16);
      if (patch.contascuola_classe !== undefined) updateObj.contascuola_classe = cleanCode(patch.contascuola_classe);
      if (patch.contascuola_studente !== undefined) updateObj.contascuola_studente = cleanCode(patch.contascuola_studente);
      if (patch.pubblico_in_vetrina !== undefined) updateObj.pubblico_in_vetrina = Boolean(patch.pubblico_in_vetrina);
      if (Array.isArray(patch.camere)) updateObj.camere = patch.camere;
      if (Array.isArray(patch.servizi)) updateObj.servizi = patch.servizi;
      if (Array.isArray(patch.menu_ristorante)) updateObj.menu_ristorante = patch.menu_ristorante;
      if (Array.isArray(patch.catalogo_spa)) updateObj.catalogo_spa = patch.catalogo_spa;
      if (Array.isArray(patch.membri)) {
        const cleaned = Array.from(new Set([cleanCode(resort.owner_studente), ...patch.membri.map((m) => cleanCode(m)).filter(Boolean)]));
        updateObj.membri = cleaned;
      }

      const saved = await sbFetch(cfg, 'pms_resorts', 'PATCH', `id=eq.${resortId}`, updateObj);
      return res.status(200).json({ ok: true, resort: Array.isArray(saved) ? saved[0] : saved });
    }

    // ------------------------------------------------------------------------
    // 7. CHECK-IN DIRETTO AL FRONT DESK
    // ------------------------------------------------------------------------
    if (action === 'create_checkin') {
      const resortId = Number(body.resort_id);
      const p = body.payload || {};
      const rows = await sbFetch(cfg, 'pms_resorts', 'GET', `id=eq.${resortId}&limit=1`);
      if (!rows.length) return res.status(404).json({ error: 'Resort non trovato.' });
      const resort = rows[0];
      if (!isResortMember(resort, codiceStudente, teacherPin)) {
        return res.status(403).json({ error: 'Non autorizzato.' });
      }

      const notti = daysBetween(p.check_in, p.check_out);
      if (notti <= 0) return res.status(400).json({ error: 'Date non valide: il Check-out deve essere successivo al Check-in.' });
      const cliente = String(p.cliente || '').trim();
      if (!cliente) return res.status(400).json({ error: 'Inserisci nome e cognome (fittizi) dell\'ospite.' });

      const camere = Array.isArray(resort.camere) ? [...resort.camere] : [];
      const camIdx = camere.findIndex((c) => String(c.id) === String(p.id_camera));
      if (camIdx === -1) return res.status(400).json({ error: 'Camera non trovata.' });
      const cam = camere[camIdx];
      if (cam.stato === 'Occupata') return res.status(400).json({ error: `La camera ${cam.numero} è già occupata.` });

      const numeroOspiti = Math.max(1, parseInt(p.numero_ospiti, 10) || 1);
      const totaleSoggiorno = round2(notti * (Number(cam.tariffa) || 0));
      const extraIniziali = round2(p.extra_servizi || 0);
      const totaleConto = round2(totaleSoggiorno + extraIniziali);

      // Eventuale addebito su Wallet di Classe
      const walletStudente = cleanCode(p.wallet_studente);
      if (walletStudente) {
        const w = await ensureWallet(cfg, resort.codice_classe, walletStudente);
        if (Number(w.saldo) < totaleConto) {
          return res.status(400).json({ error: `Saldo Wallet insufficiente per ${walletStudente} (disponibili € ${Number(w.saldo).toFixed(2)}).` });
        }
        await sbFetch(cfg, 'pms_wallet', 'PATCH', `id=eq.${w.id}`, {
          saldo: round2(Number(w.saldo) - totaleConto),
          speso_totale: round2(Number(w.speso_totale) + totaleConto),
          prenotazioni_fatte: (Number(w.prenotazioni_fatte) || 0) + 1,
          updated_at: new Date().toISOString()
        });
      }

      // Numero progressivo prenotazione
      const existingPrens = await sbFetch(cfg, 'pms_prenotazioni', 'GET', `resort_id=eq.${resortId}&select=id`);
      const prog = String((existingPrens ? existingPrens.length : 0) + 1).padStart(4, '0');
      const prenId = uid();
      const codicePren = `PREN-${prog}`;

      const prenRec = {
        id: prenId,
        codice_prenotazione: codicePren,
        resort_id: resortId,
        codice_classe: resort.codice_classe,
        cliente: cliente.slice(0, 120),
        id_camera: String(cam.id),
        numero_camera: String(cam.numero),
        tipologia_camera: String(cam.tipologia || ''),
        check_in: String(p.check_in).slice(0, 10),
        check_out: String(p.check_out).slice(0, 10),
        notti,
        numero_ospiti: numeroOspiti,
        trattamento: String(p.trattamento || resort.trattamento_base || 'B&B').slice(0, 40),
        canale: String(p.canale || 'Diretto').slice(0, 40),
        totale_soggiorno: totaleSoggiorno,
        extra_servizi: extraIniziali,
        totale_conto: totaleConto,
        stato: 'Check-In Eseguito',
        wallet_studente: walletStudente || null,
        note: String(p.note || '').slice(0, 240),
        operatore: codiceStudente || 'DOCENTE'
      };

      await sbFetch(cfg, 'pms_prenotazioni', 'POST', '', prenRec);

      // Aggiorna stato camera -> Occupata
      camere[camIdx] = { ...cam, stato: 'Occupata' };
      await sbFetch(cfg, 'pms_resorts', 'PATCH', `id=eq.${resortId}`, { camere, updated_at: new Date().toISOString() });

      // Genera bozza Schedina Alloggiati Web (TULPS Art. 109) + ISTAT Arrivo
      const partiNome = cliente.split(/\s+/);
      const cognome = partiNome.length > 1 ? partiNome.slice(-1).join(' ') : cliente;
      const nomeOspite = partiNome.length > 1 ? partiNome.slice(0, -1).join(' ') : '-';
      const alloggiatiCount = await sbFetch(cfg, 'pms_alloggiati', 'GET', `resort_id=eq.${resortId}&select=id`);
      const schProg = String((alloggiatiCount ? alloggiatiCount.length : 0) + 1).padStart(4, '0');
      const istatCount = await sbFetch(cfg, 'pms_istat', 'GET', `resort_id=eq.${resortId}&select=id`);
      const istProg = String((istatCount ? istatCount.length : 0) + 1).padStart(4, '0');

      await Promise.all([
        sbFetch(cfg, 'pms_alloggiati', 'POST', '', {
          id: uid(),
          codice_schedina: `SCH-${schProg}`,
          resort_id: resortId,
          codice_classe: resort.codice_classe,
          prenotazione_id: prenId,
          codice_prenotazione: codicePren,
          tipo_alloggiato: numeroOspiti > 1 ? '17 - Capo Famiglia' : '16 - Ospite Singolo',
          cognome,
          nome: nomeOspite,
          sesso: 'M',
          cittadinanza: 'Italiana',
          tipo_documento: 'Carta Identità',
          numero_documento: '',
          luogo_rilascio: resort.comune || '',
          data_arrivo: prenRec.check_in,
          giorni_permanenza: notti,
          stato_invio: 'Da Inviare',
          operatore: codiceStudente || 'DOCENTE'
        }),
        sbFetch(cfg, 'pms_istat', 'POST', '', {
          id: uid(),
          codice_movimento: `IST-${istProg}`,
          resort_id: resortId,
          codice_classe: resort.codice_classe,
          prenotazione_id: prenId,
          codice_prenotazione: codicePren,
          tipo_movimento: 'Arrivo',
          paese_residenza: String(p.paese_residenza || 'Italia').slice(0, 60),
          regione_residenza: String(p.regione_residenza || resort.regione_default || 'Puglia').slice(0, 60),
          mezzo_trasporto: String(p.mezzo_trasporto || 'Auto').slice(0, 40),
          numero_ospiti: numeroOspiti,
          notti_previste: notti,
          stato_invio: 'Da Trasmettere',
          operatore: codiceStudente || 'DOCENTE'
        })
      ]);

      return res.status(200).json({ ok: true, prenotazione: prenRec });
    }

    // ------------------------------------------------------------------------
    // 8. BOOKING DI CLASSE (COMPAGNO PRENOTA DAL PROPRIO WALLET VIRTUALE)
    // ------------------------------------------------------------------------
    if (action === 'booking_classe_create') {
      if (!codiceClasse || !codiceStudente) {
        return res.status(400).json({ error: 'Accedi con Codice Classe e Codice Studente per prenotare col Wallet.' });
      }
      const resortId = Number(body.resort_id);
      const p = body.payload || {};
      const rows = await sbFetch(cfg, 'pms_resorts', 'GET', `id=eq.${resortId}&limit=1`);
      if (!rows.length) return res.status(404).json({ error: 'Struttura non trovata.' });
      const resort = rows[0];
      if (resort.codice_classe !== codiceClasse) {
        return res.status(403).json({ error: 'Puoi prenotare col Wallet solo nelle strutture della tua classe.' });
      }

      const notti = daysBetween(p.check_in, p.check_out);
      if (notti <= 0) return res.status(400).json({ error: 'Date soggiorno non valide.' });

      const camere = Array.isArray(resort.camere) ? resort.camere : [];
      const cam = camere.find((c) => String(c.id) === String(p.id_camera));
      if (!cam) return res.status(400).json({ error: 'Camera selezionata non valida.' });

      const numeroOspiti = Math.max(1, parseInt(p.numero_ospiti, 10) || 1);
      const totaleSoggiorno = round2(notti * (Number(cam.tariffa) || 0));
      const tassaStimata = round2(notti * numeroOspiti * (Number(resort.imposta_soggiorno) || 0));
      const totaleAddebitoWallet = round2(totaleSoggiorno);

      const wallet = await ensureWallet(cfg, codiceClasse, codiceStudente);
      if (Number(wallet.saldo) < totaleAddebitoWallet) {
        return res.status(400).json({
          error: `Saldo Wallet insufficiente! Soggiorno € ${totaleAddebitoWallet.toFixed(2)}, saldo disponibile € ${Number(wallet.saldo).toFixed(2)}.`
        });
      }

      const existingPrens = await sbFetch(cfg, 'pms_prenotazioni', 'GET', `resort_id=eq.${resortId}&select=id`);
      const prog = String((existingPrens ? existingPrens.length : 0) + 1).padStart(4, '0');
      const prenId = uid();
      const codicePren = `BKG-${prog}`;
      const nomeOspite = String(p.cliente || `Ospite ${codiceStudente}`).trim().slice(0, 120);

      const prenRec = {
        id: prenId,
        codice_prenotazione: codicePren,
        resort_id: resortId,
        codice_classe: resort.codice_classe,
        cliente: nomeOspite,
        id_camera: String(cam.id),
        numero_camera: String(cam.numero),
        tipologia_camera: String(cam.tipologia || ''),
        check_in: String(p.check_in).slice(0, 10),
        check_out: String(p.check_out).slice(0, 10),
        notti,
        numero_ospiti: numeroOspiti,
        trattamento: String(p.trattamento || resort.trattamento_base || 'B&B').slice(0, 40),
        canale: 'Booking Classe',
        totale_soggiorno: totaleSoggiorno,
        extra_servizi: 0,
        totale_conto: totaleSoggiorno,
        stato: 'Confermata Booking',
        wallet_studente: codiceStudente,
        note: String(p.note || `Prenotazione online dal portale classe (studente ${codiceStudente}). Imposta soggiorno stimata in loco: € ${tassaStimata.toFixed(2)}`).slice(0, 240),
        operatore: codiceStudente
      };

      await sbFetch(cfg, 'pms_prenotazioni', 'POST', '', prenRec);
      const updatedWalletArr = await sbFetch(cfg, 'pms_wallet', 'PATCH', `id=eq.${wallet.id}`, {
        saldo: round2(Number(wallet.saldo) - totaleAddebitoWallet),
        speso_totale: round2(Number(wallet.speso_totale) + totaleAddebitoWallet),
        prenotazioni_fatte: (Number(wallet.prenotazioni_fatte) || 0) + 1,
        updated_at: new Date().toISOString()
      });

      return res.status(200).json({
        ok: true,
        prenotazione: prenRec,
        tassa_stimata: tassaStimata,
        wallet: Array.isArray(updatedWalletArr) ? updatedWalletArr[0] : updatedWalletArr
      });
    }

    // ------------------------------------------------------------------------
    // 9. CONFERMA CHECK-IN DA PRENOTAZIONE BOOKING CLASSE
    // ------------------------------------------------------------------------
    if (action === 'confirm_booking_checkin') {
      const resortId = Number(body.resort_id);
      const prenId = Number(body.prenotazione_id);
      const rows = await sbFetch(cfg, 'pms_resorts', 'GET', `id=eq.${resortId}&limit=1`);
      if (!rows.length) return res.status(404).json({ error: 'Resort non trovato.' });
      const resort = rows[0];
      if (!isResortMember(resort, codiceStudente, teacherPin)) {
        return res.status(403).json({ error: 'Non autorizzato.' });
      }
      const prens = await sbFetch(cfg, 'pms_prenotazioni', 'GET', `id=eq.${prenId}&resort_id=eq.${resortId}&limit=1`);
      if (!prens.length) return res.status(404).json({ error: 'Prenotazione non trovata.' });
      const pren = prens[0];

      const camere = Array.isArray(resort.camere) ? [...resort.camere] : [];
      const camIdx = camere.findIndex((c) => String(c.id) === String(pren.id_camera));
      if (camIdx !== -1) {
        if (camere[camIdx].stato === 'Occupata') {
          return res.status(400).json({ error: `Camera ${camere[camIdx].numero} attualmente occupata. Effettua prima il check-out.` });
        }
        camere[camIdx] = { ...camere[camIdx], stato: 'Occupata' };
        await sbFetch(cfg, 'pms_resorts', 'PATCH', `id=eq.${resortId}`, { camere, updated_at: new Date().toISOString() });
      }

      await sbFetch(cfg, 'pms_prenotazioni', 'PATCH', `id=eq.${prenId}`, { stato: 'Check-In Eseguito' });

      // Crea bozza Alloggiati + ISTAT Arrivo
      const partiNome = String(pren.cliente || '').split(/\s+/);
      const cognome = partiNome.length > 1 ? partiNome.slice(-1).join(' ') : pren.cliente;
      const nomeOspite = partiNome.length > 1 ? partiNome.slice(0, -1).join(' ') : '-';
      const [alloggiatiCount, istatCount] = await Promise.all([
        sbFetch(cfg, 'pms_alloggiati', 'GET', `resort_id=eq.${resortId}&select=id`),
        sbFetch(cfg, 'pms_istat', 'GET', `resort_id=eq.${resortId}&select=id`)
      ]);

      await Promise.all([
        sbFetch(cfg, 'pms_alloggiati', 'POST', '', {
          id: uid(),
          codice_schedina: `SCH-${String((alloggiatiCount ? alloggiatiCount.length : 0) + 1).padStart(4, '0')}`,
          resort_id: resortId,
          codice_classe: resort.codice_classe,
          prenotazione_id: prenId,
          codice_prenotazione: pren.codice_prenotazione,
          tipo_alloggiato: Number(pren.numero_ospiti) > 1 ? '17 - Capo Famiglia' : '16 - Ospite Singolo',
          cognome,
          nome: nomeOspite,
          sesso: 'M',
          cittadinanza: 'Italiana',
          tipo_documento: 'Carta Identità',
          numero_documento: '',
          luogo_rilascio: resort.comune || '',
          data_arrivo: pren.check_in,
          giorni_permanenza: Number(pren.notti) || 1,
          stato_invio: 'Da Inviare',
          operatore: codiceStudente || 'DOCENTE'
        }),
        sbFetch(cfg, 'pms_istat', 'POST', '', {
          id: uid(),
          codice_movimento: `IST-${String((istatCount ? istatCount.length : 0) + 1).padStart(4, '0')}`,
          resort_id: resortId,
          codice_classe: resort.codice_classe,
          prenotazione_id: prenId,
          codice_prenotazione: pren.codice_prenotazione,
          tipo_movimento: 'Arrivo',
          paese_residenza: 'Italia',
          regione_residenza: resort.regione_default || 'Puglia',
          mezzo_trasporto: 'Auto',
          numero_ospiti: Number(pren.numero_ospiti) || 1,
          notti_previste: Number(pren.notti) || 1,
          stato_invio: 'Da Trasmettere',
          operatore: codiceStudente || 'DOCENTE'
        })
      ]);

      return res.status(200).json({ ok: true });
    }

    // ------------------------------------------------------------------------
    // 10. HOUSEKEEPING — AGGIORNA STATO PULIZIA CAMERA + LOG
    // ------------------------------------------------------------------------
    if (action === 'update_housekeeping') {
      const resortId = Number(body.resort_id);
      const idCamera = String(body.id_camera || '');
      const statoPulizia = String(body.stato_pulizia || 'Pulita');
      const note = String(body.note || '').slice(0, 200);
      const rows = await sbFetch(cfg, 'pms_resorts', 'GET', `id=eq.${resortId}&limit=1`);
      if (!rows.length) return res.status(404).json({ error: 'Resort non trovato.' });
      const resort = rows[0];
      if (!isResortMember(resort, codiceStudente, teacherPin)) return res.status(403).json({ error: 'Non autorizzato.' });

      const camere = Array.isArray(resort.camere) ? [...resort.camere] : [];
      const idx = camere.findIndex((c) => String(c.id) === idCamera);
      if (idx === -1) return res.status(404).json({ error: 'Camera non trovata.' });

      const nextStato = statoPulizia === 'Manutenzione'
        ? 'Manutenzione'
        : (camere[idx].stato === 'Manutenzione' ? 'Disponibile' : camere[idx].stato);

      camere[idx] = { ...camere[idx], statoPulizia, stato: nextStato };
      await Promise.all([
        sbFetch(cfg, 'pms_resorts', 'PATCH', `id=eq.${resortId}`, { camere, updated_at: new Date().toISOString() }),
        sbFetch(cfg, 'pms_reparti_log', 'POST', '', {
          id: uid(),
          resort_id: resortId,
          codice_classe: resort.codice_classe,
          reparto: 'Housekeeping',
          camera: camere[idx].numero,
          dettaglio: `Stato camera ${camere[idx].numero} -> ${statoPulizia}${note ? ' (' + note + ')' : ''}`,
          importo: 0,
          stato: statoPulizia,
          operatore: codiceStudente || 'DOCENTE'
        })
      ]);

      return res.status(200).json({ ok: true, camere });
    }

    // ------------------------------------------------------------------------
    // 11. ADDEBITO EXTRA IN CAMERA (RISTORANTE & BAR / SPA & BENESSERE)
    // ------------------------------------------------------------------------
    if (action === 'add_extra_charge') {
      const resortId = Number(body.resort_id);
      const prenId = Number(body.prenotazione_id);
      const reparto = String(body.reparto || 'Ristorante').slice(0, 40);
      const dettaglio = String(body.dettaglio || '').trim().slice(0, 300);
      const importo = round2(body.importo || 0);

      const rows = await sbFetch(cfg, 'pms_resorts', 'GET', `id=eq.${resortId}&limit=1`);
      if (!rows.length) return res.status(404).json({ error: 'Resort non trovato.' });
      const resort = rows[0];
      if (!isResortMember(resort, codiceStudente, teacherPin)) return res.status(403).json({ error: 'Non autorizzato.' });

      const prens = await sbFetch(cfg, 'pms_prenotazioni', 'GET', `id=eq.${prenId}&resort_id=eq.${resortId}&limit=1`);
      if (!prens.length) return res.status(404).json({ error: 'Prenotazione attiva non trovata.' });
      const pren = prens[0];

      const nuovoExtra = round2(Number(pren.extra_servizi || 0) + importo);
      const nuovoTotale = round2(Number(pren.totale_soggiorno || 0) + nuovoExtra);

      await Promise.all([
        sbFetch(cfg, 'pms_prenotazioni', 'PATCH', `id=eq.${prenId}`, {
          extra_servizi: nuovoExtra,
          totale_conto: nuovoTotale
        }),
        sbFetch(cfg, 'pms_reparti_log', 'POST', '', {
          id: uid(),
          resort_id: resortId,
          codice_classe: resort.codice_classe,
          reparto,
          prenotazione_id: prenId,
          camera: pren.numero_camera,
          cliente: pren.cliente,
          dettaglio: dettaglio || `${reparto} addebito in camera`,
          importo,
          stato: importo > 0 ? 'Addebitato in Camera' : 'Incluso nel Trattamento',
          operatore: codiceStudente || 'DOCENTE'
        })
      ]);

      return res.status(200).json({ ok: true, extra_servizi: nuovoExtra, totale_conto: nuovoTotale });
    }

    // ------------------------------------------------------------------------
    // 12. CHECK-OUT + EMISSIONE FATTURA/DOC. COMMERCIALE + PONTE CONTASCUOLA
    // ------------------------------------------------------------------------
    if (action === 'checkout_and_invoice') {
      const resortId = Number(body.resort_id);
      const prenId = Number(body.prenotazione_id);
      const tipoDoc = body.tipo_documento === 'Fattura' ? 'Fattura' : 'Documento Commerciale';
      const pivaCf = String(body.piva_cf_cliente || '').trim().slice(0, 40);
      const metodoPagamento = String(body.metodo_pagamento || 'POS / Carta').slice(0, 40);
      const inviaContaScuola = body.invia_contascuola !== false;

      const rows = await sbFetch(cfg, 'pms_resorts', 'GET', `id=eq.${resortId}&limit=1`);
      if (!rows.length) return res.status(404).json({ error: 'Resort non trovato.' });
      const resort = rows[0];
      if (!isResortMember(resort, codiceStudente, teacherPin)) return res.status(403).json({ error: 'Non autorizzato.' });

      const prens = await sbFetch(cfg, 'pms_prenotazioni', 'GET', `id=eq.${prenId}&resort_id=eq.${resortId}&limit=1`);
      if (!prens.length) return res.status(404).json({ error: 'Prenotazione non trovata.' });
      const pren = prens[0];

      const totaleServiziIvaInclusa = round2(Number(pren.totale_soggiorno || 0) + Number(pren.extra_servizi || 0));
      const imponibile = round2(totaleServiziIvaInclusa / 1.10);
      const iva = round2(totaleServiziIvaInclusa - imponibile);
      const impostaSoggiorno = round2((Number(pren.notti) || 1) * (Number(pren.numero_ospiti) || 1) * (Number(resort.imposta_soggiorno) || 0));
      const totaleDocumento = round2(totaleServiziIvaInclusa + impostaSoggiorno);

      // Numerazione progressiva separata FT-YYYY/0001 vs DOC-YYYY/0001
      const anno = new Date().getFullYear();
      const prefisso = tipoDoc === 'Fattura' ? `FT-${anno}/` : `DOC-${anno}/`;
      const existingFatt = await sbFetch(
        cfg,
        'pms_fatture',
        'GET',
        `resort_id=eq.${resortId}&tipo_documento=eq.${encodeURIComponent(tipoDoc)}&select=id`
      );
      const numProg = String((existingFatt ? existingFatt.length : 0) + 1).padStart(4, '0');
      const numeroDocumento = `${prefisso}${numProg}`;

      const dettaglioVoci = [
        {
          descrizione: `Soggiorno Camera ${pren.numero_camera} (${pren.tipologia_camera}) — ${pren.notti} notti (${pren.check_in} / ${pren.check_out}) — ${pren.trattamento}`,
          aliquota: '10%',
          importo: round2(pren.totale_soggiorno)
        }
      ];
      if (Number(pren.extra_servizi) > 0) {
        dettaglioVoci.push({
          descrizione: 'Servizi Extra Reparti (Ristorante, Bar, Spa & Servizi)',
          aliquota: '10%',
          importo: round2(pren.extra_servizi)
        });
      }
      if (impostaSoggiorno > 0) {
        dettaglioVoci.push({
          descrizione: `Imposta di soggiorno (${pren.numero_ospiti} ospiti × ${pren.notti} notti × € ${Number(resort.imposta_soggiorno).toFixed(2)}) — Esclusa Art. 15 DPR 633/72`,
          aliquota: 'Escl. Art. 15',
          importo: impostaSoggiorno
        });
      }

      let bridgeResult = { inviato: false };
      if (inviaContaScuola) {
        bridgeResult = await pushToContaScuola(cfg, resort, {
          direzione: 'ATTIVO',
          reparto: 'Front Desk',
          tipo_documento: tipoDoc,
          numero_documento: numeroDocumento,
          data_documento: todayISO(),
          controparte: pren.cliente,
          descrizione: `${tipoDoc} soggiorno Cam. ${pren.numero_camera} (${pren.notti} notti, ${pren.numero_ospiti} ospiti) - ${metodoPagamento}`,
          aliquota_iva: 10,
          imponibile,
          iva,
          escluso_art15: impostaSoggiorno,
          totale_documento: totaleDocumento
        });
      }

      const fatturaRec = {
        id: uid(),
        resort_id: resortId,
        codice_classe: resort.codice_classe,
        prenotazione_id: prenId,
        tipo_documento: tipoDoc,
        numero_documento: numeroDocumento,
        data_emissione: todayISO(),
        cliente: pren.cliente,
        piva_cf_cliente: pivaCf || null,
        imponibile,
        iva,
        imposta_soggiorno: impostaSoggiorno,
        totale_documento: totaleDocumento,
        metodo_pagamento: metodoPagamento,
        inviata_contascuola: Boolean(bridgeResult.inviato),
        dettaglio_voci: dettaglioVoci,
        operatore: codiceStudente || 'DOCENTE'
      };

      // Libera la camera e la imposta "Da Pulire"
      const camere = Array.isArray(resort.camere) ? [...resort.camere] : [];
      const camIdx = camere.findIndex((c) => String(c.id) === String(pren.id_camera));
      if (camIdx !== -1) {
        camere[camIdx] = { ...camere[camIdx], stato: 'Disponibile', statoPulizia: 'Da Pulire' };
      }

      const istatCount = await sbFetch(cfg, 'pms_istat', 'GET', `resort_id=eq.${resortId}&select=id`);
      const istProg = String((istatCount ? istatCount.length : 0) + 1).padStart(4, '0');

      await Promise.all([
        sbFetch(cfg, 'pms_fatture', 'POST', '', fatturaRec),
        sbFetch(cfg, 'pms_prenotazioni', 'PATCH', `id=eq.${prenId}`, {
          stato: 'Saldato (Check-Out)',
          totale_conto: totaleDocumento
        }),
        sbFetch(cfg, 'pms_resorts', 'PATCH', `id=eq.${resortId}`, { camere, updated_at: new Date().toISOString() }),
        sbFetch(cfg, 'pms_istat', 'POST', '', {
          id: uid(),
          codice_movimento: `IST-${istProg}`,
          resort_id: resortId,
          codice_classe: resort.codice_classe,
          prenotazione_id: prenId,
          codice_prenotazione: pren.codice_prenotazione,
          tipo_movimento: 'Partenza',
          paese_residenza: 'Italia',
          regione_residenza: resort.regione_default || 'Puglia',
          mezzo_trasporto: 'Auto',
          numero_ospiti: Number(pren.numero_ospiti) || 1,
          notti_previste: Number(pren.notti) || 1,
          stato_invio: 'Da Trasmettere',
          operatore: codiceStudente || 'DOCENTE'
        })
      ]);

      return res.status(200).json({ ok: true, fattura: fatturaRec, bridge: bridgeResult });
    }

    // ------------------------------------------------------------------------
    // 13. ALLOGGIATI WEB (TULPS Art. 109) — SALVA & INVIA A QUESTURA
    // ------------------------------------------------------------------------
    if (action === 'save_alloggiati') {
      const resortId = Number(body.resort_id);
      const s = body.schedina || {};
      const invia = Boolean(body.invia);
      const rows = await sbFetch(cfg, 'pms_resorts', 'GET', `id=eq.${resortId}&limit=1`);
      if (!rows.length) return res.status(404).json({ error: 'Resort non trovato.' });
      const resort = rows[0];
      if (!isResortMember(resort, codiceStudente, teacherPin)) return res.status(403).json({ error: 'Non autorizzato.' });

      const tipo = String(s.tipo_alloggiato || '16 - Ospite Singolo');
      const requiresDoc = /^(16|17|18)/.test(tipo);
      if (!String(s.cognome || '').trim() || !String(s.nome || '').trim()) {
        return res.status(400).json({ error: 'Cognome e Nome sono obbligatori per la schedina PS.' });
      }
      if (invia && requiresDoc && !String(s.numero_documento || '').trim()) {
        return res.status(400).json({
          error: `Per "${tipo}" il Numero Documento d'identità è obbligatorio ai sensi del TULPS Art. 109 (solo codici 19 e 20 ne sono esentati).`
        });
      }

      const protocollo = invia
        ? `PS-${todayISO().replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 8999)}`
        : (s.protocollo_ps || null);

      const payload = {
        tipo_alloggiato: tipo,
        cognome: String(s.cognome).trim().slice(0, 80),
        nome: String(s.nome).trim().slice(0, 80),
        sesso: s.sesso === 'F' ? 'F' : 'M',
        data_nascita: s.data_nascita ? String(s.data_nascita).slice(0, 10) : null,
        comune_nascita: String(s.comune_nascita || '').slice(0, 80),
        cittadinanza: String(s.cittadinanza || 'Italiana').slice(0, 60),
        tipo_documento: String(s.tipo_documento || 'Carta Identità').slice(0, 40),
        numero_documento: String(s.numero_documento || '').trim().slice(0, 40),
        luogo_rilascio: String(s.luogo_rilascio || '').slice(0, 80),
        data_arrivo: String(s.data_arrivo || todayISO()).slice(0, 10),
        giorni_permanenza: Math.max(1, parseInt(s.giorni_permanenza, 10) || 1),
        stato_invio: invia ? 'Inviata a Questura' : (s.stato_invio || 'Da Inviare'),
        protocollo_ps: protocollo,
        operatore: codiceStudente || 'DOCENTE'
      };

      if (s.id) {
        const saved = await sbFetch(cfg, 'pms_alloggiati', 'PATCH', `id=eq.${Number(s.id)}&resort_id=eq.${resortId}`, payload);
        return res.status(200).json({ ok: true, schedina: Array.isArray(saved) ? saved[0] : saved });
      }
      const existing = await sbFetch(cfg, 'pms_alloggiati', 'GET', `resort_id=eq.${resortId}&select=id`);
      const prog = String((existing ? existing.length : 0) + 1).padStart(4, '0');
      const saved = await sbFetch(cfg, 'pms_alloggiati', 'POST', '', {
        id: uid(),
        codice_schedina: `SCH-${prog}`,
        resort_id: resortId,
        codice_classe: resort.codice_classe,
        prenotazione_id: s.prenotazione_id ? Number(s.prenotazione_id) : null,
        codice_prenotazione: s.codice_prenotazione || '',
        ...payload
      });
      return res.status(200).json({ ok: true, schedina: Array.isArray(saved) ? saved[0] : saved });
    }

    // ------------------------------------------------------------------------
    // 14. ISTAT C/59 — REGISTRA & TRASMETTI
    // ------------------------------------------------------------------------
    if (action === 'save_istat') {
      const resortId = Number(body.resort_id);
      const m = body.movimento || {};
      const trasmetti = Boolean(body.trasmetti);
      const rows = await sbFetch(cfg, 'pms_resorts', 'GET', `id=eq.${resortId}&limit=1`);
      if (!rows.length) return res.status(404).json({ error: 'Resort non trovato.' });
      const resort = rows[0];
      if (!isResortMember(resort, codiceStudente, teacherPin)) return res.status(403).json({ error: 'Non autorizzato.' });

      if (m.id) {
        const saved = await sbFetch(cfg, 'pms_istat', 'PATCH', `id=eq.${Number(m.id)}&resort_id=eq.${resortId}`, {
          stato_invio: 'Trasmesso ISTAT',
          paese_residenza: m.paese_residenza || undefined,
          regione_residenza: m.regione_residenza || undefined,
          mezzo_trasporto: m.mezzo_trasporto || undefined
        });
        return res.status(200).json({ ok: true, movimento: Array.isArray(saved) ? saved[0] : saved });
      }

      const existing = await sbFetch(cfg, 'pms_istat', 'GET', `resort_id=eq.${resortId}&select=id`);
      const prog = String((existing ? existing.length : 0) + 1).padStart(4, '0');
      const saved = await sbFetch(cfg, 'pms_istat', 'POST', '', {
        id: uid(),
        codice_movimento: `IST-${prog}`,
        resort_id: resortId,
        codice_classe: resort.codice_classe,
        tipo_movimento: m.tipo_movimento === 'Partenza' ? 'Partenza' : 'Arrivo',
        paese_residenza: String(m.paese_residenza || 'Italia').slice(0, 60),
        regione_residenza: String(m.regione_residenza || resort.regione_default || 'Puglia').slice(0, 60),
        mezzo_trasporto: String(m.mezzo_trasporto || 'Auto').slice(0, 40),
        numero_ospiti: Math.max(1, parseInt(m.numero_ospiti, 10) || 1),
        notti_previste: Math.max(1, parseInt(m.notti_previste, 10) || 1),
        stato_invio: trasmetti ? 'Trasmesso ISTAT' : 'Da Trasmettere',
        operatore: codiceStudente || 'DOCENTE'
      });
      return res.status(200).json({ ok: true, movimento: Array.isArray(saved) ? saved[0] : saved });
    }

    // ------------------------------------------------------------------------
    // 15. ECONOMATO (CICLO PASSIVO) — CREA RDA & INVIA A CONTASCUOLA
    // ------------------------------------------------------------------------
    if (action === 'save_rda') {
      const resortId = Number(body.resort_id);
      const r = body.rda || {};
      const inviaSubito = Boolean(body.invia_subito);
      const rows = await sbFetch(cfg, 'pms_resorts', 'GET', `id=eq.${resortId}&limit=1`);
      if (!rows.length) return res.status(404).json({ error: 'Resort non trovato.' });
      const resort = rows[0];
      if (!isResortMember(resort, codiceStudente, teacherPin)) return res.status(403).json({ error: 'Non autorizzato.' });

      const fornitore = String(r.fornitore || '').trim();
      const descrizione = String(r.descrizione || '').trim();
      const imponibile = round2(r.imponibile);
      const aliquota = Number(r.aliquota_iva) || 10;
      if (!fornitore || !descrizione || imponibile <= 0) {
        return res.status(400).json({ error: 'Inserisci Fornitore, Descrizione e Imponibile (> 0).' });
      }
      const iva = round2(imponibile * (aliquota / 100));
      const totale = round2(imponibile + iva);

      const existing = await sbFetch(cfg, 'pms_richieste_acquisto', 'GET', `resort_id=eq.${resortId}&select=id`);
      const prog = String((existing ? existing.length : 0) + 1).padStart(4, '0');
      const anno = new Date().getFullYear();
      const numFattPassiva = inviaSubito ? `ACQ-${anno}/${prog}` : null;

      let bridge = { inviato: false };
      if (inviaSubito) {
        bridge = await pushToContaScuola(cfg, resort, {
          direzione: 'PASSIVO',
          reparto: String(r.reparto || 'Cucina & F&B').slice(0, 60),
          tipo_documento: 'Fattura d\'Acquisto',
          numero_documento: numFattPassiva,
          data_documento: String(r.data_richiesta || todayISO()).slice(0, 10),
          controparte: fornitore,
          descrizione: `[${r.reparto || 'Economato'}] ${descrizione}`,
          aliquota_iva: aliquota,
          imponibile,
          iva,
          escluso_art15: 0,
          totale_documento: totale
        });
      }

      const rec = {
        id: uid(),
        codice_rda: `RDA-${prog}`,
        resort_id: resortId,
        codice_classe: resort.codice_classe,
        data_richiesta: String(r.data_richiesta || todayISO()).slice(0, 10),
        reparto: String(r.reparto || 'Cucina & F&B').slice(0, 60),
        fornitore: fornitore.slice(0, 120),
        descrizione: descrizione.slice(0, 300),
        aliquota_iva: aliquota,
        imponibile,
        iva,
        totale,
        stato: bridge.inviato ? 'Inviata a ContaScuola' : 'In Attesa Invio',
        numero_fattura_passiva: bridge.inviato ? numFattPassiva : null,
        operatore: codiceStudente || 'DOCENTE'
      };
      const saved = await sbFetch(cfg, 'pms_richieste_acquisto', 'POST', '', rec);
      return res.status(200).json({ ok: true, rda: Array.isArray(saved) ? saved[0] : saved, bridge });
    }

    if (action === 'invia_rda_contascuola') {
      const resortId = Number(body.resort_id);
      const rdaId = Number(body.rda_id);
      const rows = await sbFetch(cfg, 'pms_resorts', 'GET', `id=eq.${resortId}&limit=1`);
      if (!rows.length) return res.status(404).json({ error: 'Resort non trovato.' });
      const resort = rows[0];
      if (!isResortMember(resort, codiceStudente, teacherPin)) return res.status(403).json({ error: 'Non autorizzato.' });

      const rdas = await sbFetch(cfg, 'pms_richieste_acquisto', 'GET', `id=eq.${rdaId}&resort_id=eq.${resortId}&limit=1`);
      if (!rdas.length) return res.status(404).json({ error: 'Richiesta di acquisto non trovata.' });
      const rda = rdas[0];
      const anno = new Date().getFullYear();
      const numPass = rda.numero_fattura_passiva || `ACQ-${anno}/${String(rda.codice_rda || '0001').replace(/\D/g, '').padStart(4, '0')}`;

      const bridge = await pushToContaScuola(cfg, resort, {
        direzione: 'PASSIVO',
        reparto: rda.reparto,
        tipo_documento: 'Fattura d\'Acquisto',
        numero_documento: numPass,
        data_documento: rda.data_richiesta || todayISO(),
        controparte: rda.fornitore,
        descrizione: `[${rda.reparto}] ${rda.descrizione}`,
        aliquota_iva: Number(rda.aliquota_iva) || 10,
        imponibile: Number(rda.imponibile) || 0,
        iva: Number(rda.iva) || 0,
        escluso_art15: 0,
        totale_documento: Number(rda.totale) || 0
      });

      if (!bridge.inviato) {
        return res.status(500).json({ error: 'Invio a ContaScuola non riuscito: ' + (bridge.motivo || 'errore sconosciuto') });
      }
      await sbFetch(cfg, 'pms_richieste_acquisto', 'PATCH', `id=eq.${rdaId}`, {
        stato: 'Inviata a ContaScuola',
        numero_fattura_passiva: numPass
      });
      return res.status(200).json({ ok: true, numero_fattura_passiva: numPass, bridge });
    }

    // ------------------------------------------------------------------------
    // 16. CONSOLE DOCENTE (PROTETTA DA PIN)
    // ------------------------------------------------------------------------
    if (action === 'teacher_overview') {
      if (teacherPin !== getTeacherPin()) {
        return res.status(401).json({ error: 'PIN Docente non valido.' });
      }
      if (!codiceClasse) return res.status(400).json({ error: 'Specifica il Codice Classe.' });

      const q = `codice_classe=eq.${encodeURIComponent(codiceClasse)}`;
      const [resorts, prenotazioni, fatture, alloggiati, istat, rdas, wallets] = await Promise.all([
        sbFetch(cfg, 'pms_resorts', 'GET', `${q}&order=created_at.desc`),
        sbFetch(cfg, 'pms_prenotazioni', 'GET', q),
        sbFetch(cfg, 'pms_fatture', 'GET', q),
        sbFetch(cfg, 'pms_alloggiati', 'GET', q),
        sbFetch(cfg, 'pms_istat', 'GET', q),
        sbFetch(cfg, 'pms_richieste_acquisto', 'GET', q),
        sbFetch(cfg, 'pms_wallet', 'GET', `${q}&order=codice_studente.asc`)
      ]);

      const report = (resorts || []).map((r) => {
        const cams = Array.isArray(r.camere) ? r.camere : [];
        const camTot = cams.length;
        const camOcc = cams.filter((c) => c.stato === 'Occupata').length;
        const occPct = camTot > 0 ? round2((camOcc / camTot) * 100) : 0;

        const rPrens = (prenotazioni || []).filter((p) => Number(p.resort_id) === Number(r.id));
        const rFatt = (fatture || []).filter((f) => Number(f.resort_id) === Number(r.id));
        const rAll = (alloggiati || []).filter((a) => Number(a.resort_id) === Number(r.id));
        const rIst = (istat || []).filter((i) => Number(i.resort_id) === Number(r.id));
        const rRda = (rdas || []).filter((x) => Number(x.resort_id) === Number(r.id));

        const fatturato = round2(rFatt.reduce((s, f) => s + Number(f.totale_documento || 0), 0));
        const ricavoCamereAttive = rPrens
          .filter((p) => p.stato !== 'Annullata')
          .reduce((s, p) => s + Number(p.totale_soggiorno || 0), 0);
        const nottiVendute = rPrens
          .filter((p) => p.stato !== 'Annullata')
          .reduce((s, p) => s + Number(p.notti || 0), 0);
        const adr = nottiVendute > 0 ? round2(ricavoCamereAttive / nottiVendute) : 0;
        const revpar = camTot > 0 ? round2((adr * occPct) / 100) : 0;

        return {
          id: r.id,
          slug: r.slug,
          nome: r.nome,
          tipologia: r.tipologia,
          categoria: r.categoria,
          logo_emoji: r.logo_emoji,
          colore_primario: r.colore_primario,
          owner_studente: r.owner_studente,
          membri: r.membri || [r.owner_studente],
          codice_invito: r.codice_invito,
          camere_totali: camTot,
          camere_occupate: camOcc,
          occupazione_pct: occPct,
          adr,
          revpar,
          fatturato,
          prenotazioni_count: rPrens.length,
          alloggiati_inviati: rAll.filter((a) => a.stato_invio === 'Inviata a Questura').length,
          alloggiati_pendenti: rAll.filter((a) => a.stato_invio !== 'Inviata a Questura').length,
          istat_trasmessi: rIst.filter((i) => i.stato_invio === 'Trasmesso ISTAT').length,
          rda_inviate: rRda.filter((x) => x.stato === 'Inviata a ContaScuola').length
        };
      });

      return res.status(200).json({ ok: true, report, wallets });
    }

    if (action === 'teacher_wallet_update') {
      if (teacherPin !== getTeacherPin()) return res.status(401).json({ error: 'PIN Docente non valido.' });
      const walletId = Number(body.wallet_id);
      const nuovoSaldo = round2(body.nuovo_saldo);
      if (!walletId) return res.status(400).json({ error: 'wallet_id mancante.' });
      const saved = await sbFetch(cfg, 'pms_wallet', 'PATCH', `id=eq.${walletId}`, {
        saldo: nuovoSaldo,
        updated_at: new Date().toISOString()
      });
      return res.status(200).json({ ok: true, wallet: Array.isArray(saved) ? saved[0] : saved });
    }

    if (action === 'teacher_delete_resort') {
      if (teacherPin !== getTeacherPin()) return res.status(401).json({ error: 'PIN Docente non valido.' });
      const resortId = Number(body.resort_id);
      if (!resortId) return res.status(400).json({ error: 'resort_id mancante.' });
      await sbFetch(cfg, 'pms_resorts', 'DELETE', `id=eq.${resortId}`);
      return res.status(200).json({ ok: true });
    }

    if (action === 'save_cliente') {
      const resortId = Number(body.resort_id);
      const c = body.cliente || {};
      if (!resortId) return res.status(400).json({ error: 'resort_id mancante.' });
      const rows = await sbFetch(cfg, 'pms_resorts', 'GET', `id=eq.${resortId}&limit=1`);
      if (!rows.length) return res.status(404).json({ error: 'Resort non trovato.' });
      const resort = rows[0];
      if (!isResortMember(resort, codiceStudente, teacherPin)) {
        return res.status(403).json({ error: 'Non autorizzato a gestire i clienti di questo resort.' });
      }
      const nominativo = String(c.nominativo || '').trim().slice(0, 140);
      if (!nominativo) return res.status(400).json({ error: 'Inserisci il nominativo / ragione sociale del cliente (fittizio).' });

      const rec = {
        tipo: String(c.tipo || 'Privato').slice(0, 40),
        nominativo,
        piva_cf: String(c.piva_cf || '').trim().slice(0, 32),
        cittadinanza: String(c.cittadinanza || 'Italia').trim().slice(0, 60),
        tipo_documento: String(c.tipo_documento || 'Carta Identità').trim().slice(0, 40),
        numero_documento: String(c.numero_documento || '').trim().slice(0, 40),
        preferenze_allergie: String(c.preferenze_allergie || '').trim().slice(0, 240),
        note: String(c.note || '').trim().slice(0, 300)
      };

      let saved;
      if (c.id) {
        saved = await sbFetch(cfg, 'pms_clienti', 'PATCH', `id=eq.${Number(c.id)}&resort_id=eq.${resortId}`, rec);
      } else {
        saved = await sbFetch(cfg, 'pms_clienti', 'POST', '', {
          id: uid(),
          resort_id: resortId,
          codice_classe: resort.codice_classe,
          ...rec
        });
      }
      return res.status(200).json({ ok: true, cliente: Array.isArray(saved) ? saved[0] : saved });
    }

    if (action === 'delete_cliente') {
      const resortId = Number(body.resort_id);
      const clienteId = Number(body.cliente_id);
      if (!resortId || !clienteId) return res.status(400).json({ error: 'resort_id o cliente_id mancante.' });
      const rows = await sbFetch(cfg, 'pms_resorts', 'GET', `id=eq.${resortId}&limit=1`);
      if (!rows.length) return res.status(404).json({ error: 'Resort non trovato.' });
      const resort = rows[0];
      if (!isResortMember(resort, codiceStudente, teacherPin)) {
        return res.status(403).json({ error: 'Non autorizzato.' });
      }
      await sbFetch(cfg, 'pms_clienti', 'DELETE', `id=eq.${clienteId}&resort_id=eq.${resortId}`);
      return res.status(200).json({ ok: true });
    }

    if (action === 'escape_submit') {
      const escKey = body.escape_key === 'societa' ? 'societa' : 'hotel';
      const cls = cleanCode(body.codice_classe || codiceClasse || 'CLASSE');
      const stud = String(body.codice_studente || codiceStudente || 'TEAM').trim().slice(0, 40).toUpperCase();
      const rec = {
        id: uid(),
        escape_key: escKey,
        codice_classe: cls,
        codice_studente: stud,
        tempo_reale_sec: Math.max(1, parseInt(body.tempo_reale_sec, 10) || 1),
        penalita_sec: Math.max(0, parseInt(body.penalita_sec, 10) || 0),
        tempo_effettivo_sec: Math.max(1, parseInt(body.tempo_effettivo_sec, 10) || 1),
        errori: Math.max(0, parseInt(body.errori, 10) || 0),
        indizi: Math.max(0, parseInt(body.indizi, 10) || 0),
        voto: String(body.voto || '6/10').slice(0, 12)
      };
      try {
        await sbFetch(cfg, 'escape_leaderboard', 'POST', '', rec);
        return res.status(200).json({ ok: true, saved: rec });
      } catch (err) {
        return res.status(200).json({ ok: false, migration_needed: true, error: err.message });
      }
    }

    if (action === 'escape_leaderboard') {
      const escKey = body.escape_key === 'societa' ? 'societa' : 'hotel';
      const cls = cleanCode(body.codice_classe || codiceClasse || 'CLASSE');
      try {
        const rows = await sbFetch(
          cfg,
          'escape_leaderboard',
          'GET',
          `escape_key=eq.${encodeURIComponent(escKey)}&codice_classe=eq.${encodeURIComponent(cls)}&order=tempo_effettivo_sec.asc,errori.asc,created_at.asc&limit=200`
        );
        const bestByStud = new Map();
        (rows || []).forEach((r) => {
          const k = String(r.codice_studente || '').toUpperCase();
          if (!bestByStud.has(k)) bestByStud.set(k, r);
        });
        return res.status(200).json({
          ok: true,
          codice_classe: cls,
          totale_tentativi: (rows || []).length,
          classifica: Array.from(bestByStud.values()).slice(0, 30)
        });
      } catch (err) {
        return res.status(200).json({ ok: false, migration_needed: true, classifica: [], totale_tentativi: 0, error: err.message });
      }
    }

    if (action === 'escape_reset_classe') {
      if (teacherPin !== getTeacherPin()) return res.status(401).json({ error: 'PIN Docente non valido (predefinito: 2026).' });
      const escKey = body.escape_key === 'societa' ? 'societa' : 'hotel';
      const cls = cleanCode(body.codice_classe || codiceClasse || 'CLASSE');
      await sbFetch(cfg, 'escape_leaderboard', 'DELETE', `escape_key=eq.${encodeURIComponent(escKey)}&codice_classe=eq.${encodeURIComponent(cls)}`);
      return res.status(200).json({ ok: true });
    }

    // ------------------------------------------------------------------------
    // 14. MAGAZZINO REPARTI, PAR STOCK & PUNTO DI RIORDINO (ALTA STAGIONE)
    // ------------------------------------------------------------------------
    if (action === 'scorte_seed_default') {
      const resortId = Number(body.resort_id);
      if (!resortId) return res.status(400).json({ error: 'resort_id mancante' });
      const rows = await sbFetch(cfg, 'pms_resorts', 'GET', `id=eq.${resortId}&limit=1`);
      if (!rows.length) return res.status(404).json({ error: 'Resort non trovato.' });
      const resort = rows[0];
      if (!isResortMember(resort, codiceStudente, teacherPin)) {
        return res.status(403).json({ error: 'Non autorizzato.' });
      }

      const FALLBACK_CATALOG = [
        { codice: 'FB-01', reparto: 'Cucina & F&B', nome: 'Uova fresche cat. A (vassoio 30 pz)', unita: 'vassoi', giacenza_iniziale: 14, consumo_giornaliero: 3, lead_time_gg: 2, scorta_sicurezza: 4, par_stock: 24, costo_unitario: 6.80, aliquota_iva: 10, fornitore_abituale: 'Masseria Avicola Salento S.r.l.', deperibile: true },
        { codice: 'FB-02', reparto: 'Cucina & F&B', nome: 'Latte fresco Alta Qualità (brick 1 lt)', unita: 'lt', giacenza_iniziale: 40, consumo_giornaliero: 10, lead_time_gg: 2, scorta_sicurezza: 12, par_stock: 70, costo_unitario: 1.45, aliquota_iva: 4, fornitore_abituale: 'Caseificio del Sud S.r.l.', deperibile: true },
        { codice: 'FB-03', reparto: 'Cucina & F&B', nome: 'Olio EVO Salento DOP (latta 5 lt)', unita: 'latte', giacenza_iniziale: 8, consumo_giornaliero: 1, lead_time_gg: 3, scorta_sicurezza: 3, par_stock: 14, costo_unitario: 44.00, aliquota_iva: 4, fornitore_abituale: 'Frantoio Ulivi Antichi', deperibile: false },
        { codice: 'FB-04', reparto: 'Cucina & F&B', nome: 'Farina Tipo 00 & Semola (sacco 5 kg)', unita: 'sacchi', giacenza_iniziale: 12, consumo_giornaliero: 2, lead_time_gg: 3, scorta_sicurezza: 4, par_stock: 20, costo_unitario: 6.20, aliquota_iva: 4, fornitore_abituale: 'Molino Pugliese S.r.l.', deperibile: false },
        { codice: 'FB-05', reparto: 'Cucina & F&B', nome: 'Mozzarella & Latticini freschi (vasca 2 kg)', unita: 'vasche', giacenza_iniziale: 9, consumo_giornaliero: 2, lead_time_gg: 2, scorta_sicurezza: 3, par_stock: 16, costo_unitario: 17.50, aliquota_iva: 4, fornitore_abituale: 'Caseificio del Sud S.r.l.', deperibile: true },
        { codice: 'FB-06', reparto: 'Cucina & F&B', nome: 'Ortaggi & Frutta fresca Km 0 (cassetta 10 kg)', unita: 'cassette', giacenza_iniziale: 9, consumo_giornaliero: 3, lead_time_gg: 1, scorta_sicurezza: 3, par_stock: 18, costo_unitario: 18.00, aliquota_iva: 4, fornitore_abituale: 'Ortofrutta Ugento Bio', deperibile: true },
        { codice: 'BR-01', reparto: 'Bar & Colazioni', nome: 'Caffè in grani Miscela Espresso (conf. 1 kg)', unita: 'kg', giacenza_iniziale: 18, consumo_giornaliero: 3, lead_time_gg: 3, scorta_sicurezza: 5, par_stock: 30, costo_unitario: 18.50, aliquota_iva: 22, fornitore_abituale: 'Torrefazione Adriatica S.r.l.', deperibile: false },
        { codice: 'BR-02', reparto: 'Bar & Colazioni', nome: 'Cornetti & Brioche colazione (cartone 50 pz)', unita: 'cartoni', giacenza_iniziale: 13, consumo_giornaliero: 3, lead_time_gg: 2, scorta_sicurezza: 4, par_stock: 22, costo_unitario: 24.00, aliquota_iva: 10, fornitore_abituale: 'Forno Salentino S.r.l.', deperibile: true },
        { codice: 'BR-03', reparto: 'Bar & Colazioni', nome: 'Acqua minerale vetro 0,75 lt (cassa 12 bott.)', unita: 'casse', giacenza_iniziale: 34, consumo_giornaliero: 8, lead_time_gg: 2, scorta_sicurezza: 10, par_stock: 65, costo_unitario: 5.40, aliquota_iva: 22, fornitore_abituale: 'Bevande Sud Distribuzione', deperibile: false },
        { codice: 'BR-04', reparto: 'Bar & Colazioni', nome: 'Succhi di frutta & Premute Bio (cartone 12 lt)', unita: 'cartoni', giacenza_iniziale: 13, consumo_giornaliero: 3, lead_time_gg: 2, scorta_sicurezza: 4, par_stock: 24, costo_unitario: 16.80, aliquota_iva: 10, fornitore_abituale: 'Bevande Sud Distribuzione', deperibile: true },
        { codice: 'HK-01', reparto: 'Housekeeping & Lavanderia', nome: 'Carta igienica Ecolabel 3 veli (pacco 24 rotoli)', unita: 'pacchi', giacenza_iniziale: 18, consumo_giornaliero: 4, lead_time_gg: 2, scorta_sicurezza: 5, par_stock: 32, costo_unitario: 11.20, aliquota_iva: 22, fornitore_abituale: 'EcoHygiene Hotel S.r.l.', deperibile: false },
        { codice: 'HK-02', reparto: 'Housekeeping & Lavanderia', nome: 'Kit cortesia Eco-Bio camere (box 50 set)', unita: 'box', giacenza_iniziale: 9, consumo_giornaliero: 2, lead_time_gg: 3, scorta_sicurezza: 3, par_stock: 20, costo_unitario: 38.00, aliquota_iva: 22, fornitore_abituale: 'EcoHygiene Hotel S.r.l.', deperibile: false },
        { codice: 'HK-03', reparto: 'Housekeeping & Lavanderia', nome: 'Detergente igienizzante HACCP (tanica 5 lt)', unita: 'taniche', giacenza_iniziale: 10, consumo_giornaliero: 2, lead_time_gg: 3, scorta_sicurezza: 3, par_stock: 18, costo_unitario: 14.50, aliquota_iva: 22, fornitore_abituale: 'EcoHygiene Hotel S.r.l.', deperibile: false },
        { codice: 'HK-04', reparto: 'Housekeeping & Lavanderia', nome: 'Set biancheria spugna & lenzuola (noleggio)', unita: 'set', giacenza_iniziale: 45, consumo_giornaliero: 14, lead_time_gg: 1, scorta_sicurezza: 15, par_stock: 95, costo_unitario: 9.50, aliquota_iva: 22, fornitore_abituale: 'Lavanderia Industriale Salento', deperibile: false },
        { codice: 'SP-01', reparto: 'Spa & Benessere', nome: 'Olio massaggio Bio mandorle & agrumi (1 lt)', unita: 'flaconi', giacenza_iniziale: 8, consumo_giornaliero: 1, lead_time_gg: 4, scorta_sicurezza: 3, par_stock: 14, costo_unitario: 26.00, aliquota_iva: 22, fornitore_abituale: 'Botanica Mediterranea Spa', deperibile: false },
        { codice: 'SP-02', reparto: 'Spa & Benessere', nome: 'Ciabattine & Kit Spa ospiti (box 25 set)', unita: 'box', giacenza_iniziale: 7, consumo_giornaliero: 2, lead_time_gg: 3, scorta_sicurezza: 3, par_stock: 18, costo_unitario: 42.00, aliquota_iva: 22, fornitore_abituale: 'Botanica Mediterranea Spa', deperibile: false },
        { codice: 'MN-01', reparto: 'Manutenzione & Utenze', nome: 'Cloro & Regolatore pH Piscina (fusto 25 kg)', unita: 'fusti', giacenza_iniziale: 6, consumo_giornaliero: 1, lead_time_gg: 3, scorta_sicurezza: 2, par_stock: 12, costo_unitario: 58.00, aliquota_iva: 22, fornitore_abituale: 'AcquaPool Service S.r.l.', deperibile: false },
        { codice: 'MN-02', reparto: 'Manutenzione & Utenze', nome: 'Lampade LED & Ricambi elettrici (box 20 pz)', unita: 'box', giacenza_iniziale: 5, consumo_giornaliero: 0.5, lead_time_gg: 4, scorta_sicurezza: 2, par_stock: 8, costo_unitario: 34.00, aliquota_iva: 22, fornitore_abituale: 'ElettroForniture Sud S.r.l.', deperibile: false }
      ];

      try {
        const existing = await sbFetch(cfg, 'pms_magazzino_scorte', 'GET', `resort_id=eq.${resortId}&select=codice`);
        const existingCodes = new Set((existing || []).map((r) => String(r.codice || '').toUpperCase()));

        let catalog = [];
        try {
          catalog = await sbFetch(cfg, 'pms_catalogo_scorte_standard', 'GET', 'order=codice.asc');
        } catch (_) {
          catalog = [];
        }
        if (!Array.isArray(catalog) || !catalog.length) catalog = FALLBACK_CATALOG;

        const addDaysISO = (days) => {
          const d = new Date(Date.now() + days * 86400000);
          return d.toISOString().slice(0, 10);
        };

        let inserted = 0;
        let seq = 0;
        const toInsert = [];
        for (const item of catalog) {
          const code = String(item.codice || '').toUpperCase();
          if (existingCodes.has(code)) continue;
          seq += 1;
          toInsert.push({
            id: uid() + seq,
            resort_id: resortId,
            codice_classe: resort.codice_classe,
            codice: code,
            reparto: item.reparto,
            nome: item.nome,
            unita: item.unita || 'pz',
            giacenza: Number(item.giacenza_iniziale ?? item.giacenza ?? 10),
            consumo_giornaliero: Number(item.consumo_giornaliero ?? 2),
            lead_time_gg: Math.max(1, parseInt(item.lead_time_gg, 10) || 2),
            scorta_sicurezza: Number(item.scorta_sicurezza ?? 3),
            par_stock: Number(item.par_stock ?? 15),
            costo_unitario: Number(item.costo_unitario ?? 10),
            aliquota_iva: [4, 10, 22].includes(Number(item.aliquota_iva)) ? Number(item.aliquota_iva) : 10,
            fornitore_abituale: item.fornitore_abituale || '',
            deperibile: Boolean(item.deperibile),
            data_scadenza: item.deperibile ? addDaysISO(code === 'FB-02' || code === 'FB-05' || code === 'FB-06' ? 4 : 8) : ''
          });
        }

        if (toInsert.length) {
          await sbFetch(cfg, 'pms_magazzino_scorte', 'POST', '', toInsert);
          inserted = toInsert.length;
        }
        const scorte = await sbFetch(cfg, 'pms_magazzino_scorte', 'GET', `resort_id=eq.${resortId}&order=reparto.asc,codice.asc`);
        return res.status(200).json({ ok: true, inserted, scorte });
      } catch (err) {
        return res.status(200).json({ ok: false, migration_needed: true, error: err.message });
      }
    }

    if (action === 'scorte_save') {
      const resortId = Number(body.resort_id);
      const item = body.item || {};
      if (!resortId || !String(item.nome || '').trim()) {
        return res.status(400).json({ error: 'Dati articolo incompleti (nome obbligatorio).' });
      }
      const rows = await sbFetch(cfg, 'pms_resorts', 'GET', `id=eq.${resortId}&limit=1`);
      if (!rows.length) return res.status(404).json({ error: 'Resort non trovato.' });
      const resort = rows[0];
      if (!isResortMember(resort, codiceStudente, teacherPin)) {
        return res.status(403).json({ error: 'Non autorizzato.' });
      }

      const rec = {
        codice: String(item.codice || '').trim().toUpperCase().slice(0, 16),
        reparto: String(item.reparto || 'Cucina & F&B').trim().slice(0, 60),
        nome: String(item.nome || '').trim().slice(0, 140),
        unita: String(item.unita || 'pz').trim().slice(0, 20),
        giacenza: Math.max(0, Number(item.giacenza) || 0),
        consumo_giornaliero: Math.max(0.1, Number(item.consumo_giornaliero) || 1),
        lead_time_gg: Math.max(1, parseInt(item.lead_time_gg, 10) || 2),
        scorta_sicurezza: Math.max(0, Number(item.scorta_sicurezza) || 0),
        par_stock: Math.max(1, Number(item.par_stock) || 10),
        costo_unitario: Math.max(0, Number(item.costo_unitario) || 0),
        aliquota_iva: [4, 10, 22].includes(Number(item.aliquota_iva)) ? Number(item.aliquota_iva) : 10,
        fornitore_abituale: String(item.fornitore_abituale || '').trim().slice(0, 120),
        deperibile: Boolean(item.deperibile),
        data_scadenza: String(item.data_scadenza || '').trim().slice(0, 10),
        updated_at: new Date().toISOString()
      };

      try {
        if (item.id) {
          await sbFetch(cfg, 'pms_magazzino_scorte', 'PATCH', `id=eq.${Number(item.id)}&resort_id=eq.${resortId}`, rec);
        } else {
          await sbFetch(cfg, 'pms_magazzino_scorte', 'POST', '', {
            id: uid(),
            resort_id: resortId,
            codice_classe: resort.codice_classe,
            ...rec
          });
        }
        const scorte = await sbFetch(cfg, 'pms_magazzino_scorte', 'GET', `resort_id=eq.${resortId}&order=reparto.asc,codice.asc`);
        return res.status(200).json({ ok: true, scorte });
      } catch (err) {
        return res.status(200).json({ ok: false, migration_needed: true, error: err.message });
      }
    }

    if (action === 'scorte_movimento') {
      const resortId = Number(body.resort_id);
      const itemId = Number(body.item_id);
      const delta = Number(body.delta) || 0;
      if (!resortId || !itemId || !delta) return res.status(400).json({ error: 'Parametri movimento non validi.' });
      const rows = await sbFetch(cfg, 'pms_resorts', 'GET', `id=eq.${resortId}&limit=1`);
      if (!rows.length) return res.status(404).json({ error: 'Resort non trovato.' });
      const resort = rows[0];
      if (!isResortMember(resort, codiceStudente, teacherPin)) {
        return res.status(403).json({ error: 'Non autorizzato.' });
      }
      const curr = await sbFetch(cfg, 'pms_magazzino_scorte', 'GET', `id=eq.${itemId}&resort_id=eq.${resortId}&limit=1`);
      if (!curr.length) return res.status(404).json({ error: 'Articolo non trovato.' });
      const nuovaGiacenza = Math.max(0, Math.round((Number(curr[0].giacenza || 0) + delta) * 100) / 100);
      const patch = { giacenza: nuovaGiacenza, updated_at: new Date().toISOString() };
      if (body.data_scadenza) patch.data_scadenza = String(body.data_scadenza).slice(0, 10);
      await sbFetch(cfg, 'pms_magazzino_scorte', 'PATCH', `id=eq.${itemId}&resort_id=eq.${resortId}`, patch);
      const scorte = await sbFetch(cfg, 'pms_magazzino_scorte', 'GET', `resort_id=eq.${resortId}&order=reparto.asc,codice.asc`);
      return res.status(200).json({ ok: true, nuova_giacenza: nuovaGiacenza, scorte });
    }

    if (action === 'scorte_simula_giorno') {
      const resortId = Number(body.resort_id);
      const mult = Math.max(0.5, Math.min(4, Number(body.moltiplicatore) || 1));
      if (!resortId) return res.status(400).json({ error: 'resort_id mancante' });
      const rows = await sbFetch(cfg, 'pms_resorts', 'GET', `id=eq.${resortId}&limit=1`);
      if (!rows.length) return res.status(404).json({ error: 'Resort non trovato.' });
      const resort = rows[0];
      if (!isResortMember(resort, codiceStudente, teacherPin)) {
        return res.status(403).json({ error: 'Non autorizzato.' });
      }
      const list = await sbFetch(cfg, 'pms_magazzino_scorte', 'GET', `resort_id=eq.${resortId}&order=reparto.asc,codice.asc`);
      const nowIso = new Date().toISOString();
      await Promise.all((list || []).map((item) => {
        const scarico = Math.round(Number(item.consumo_giornaliero || 1) * mult * 10) / 10;
        const nextQty = Math.max(0, Math.round((Number(item.giacenza || 0) - scarico) * 10) / 10);
        return sbFetch(cfg, 'pms_magazzino_scorte', 'PATCH', `id=eq.${item.id}&resort_id=eq.${resortId}`, {
          giacenza: nextQty,
          updated_at: nowIso
        });
      }));
      const scorte = await sbFetch(cfg, 'pms_magazzino_scorte', 'GET', `resort_id=eq.${resortId}&order=reparto.asc,codice.asc`);
      return res.status(200).json({ ok: true, scorte });
    }

    if (action === 'scorte_delete') {
      const resortId = Number(body.resort_id);
      const itemId = Number(body.item_id);
      if (!resortId || !itemId) return res.status(400).json({ error: 'Parametri mancanti' });
      const rows = await sbFetch(cfg, 'pms_resorts', 'GET', `id=eq.${resortId}&limit=1`);
      if (!rows.length) return res.status(404).json({ error: 'Resort non trovato.' });
      const resort = rows[0];
      if (!isResortMember(resort, codiceStudente, teacherPin)) {
        return res.status(403).json({ error: 'Non autorizzato.' });
      }
      await sbFetch(cfg, 'pms_magazzino_scorte', 'DELETE', `id=eq.${itemId}&resort_id=eq.${resortId}`);
      const scorte = await sbFetch(cfg, 'pms_magazzino_scorte', 'GET', `resort_id=eq.${resortId}&order=reparto.asc,codice.asc`);
      return res.status(200).json({ ok: true, scorte });
    }

    return res.status(400).json({ error: `Azione non riconosciuta: ${action}` });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Errore interno del server PMS' });
  }
};
