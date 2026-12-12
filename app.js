/* ============================================================================
 * HotelScuola PMS v1.0 — Frontend Controller (Vanilla JS, Privacy-by-Design)
 * ============================================================================ */
(function () {
  'use strict';

  const API_URL = '/api/pms';
  const STORAGE_KEY = 'hotelscuola_session_v1';

  const state = {
    codiceClasse: '',
    codiceStudente: '',
    studentPin: '',
    teacherPin: '',
    wallet: null,
    myResorts: [],
    vetrinaResorts: [],
    activeResort: null,
    resortData: {
      prenotazioni: [],
      alloggiati: [],
      istat: [],
      fatture: [],
      richieste_acquisto: [],
      reparti_log: [],
      class_wallets: [],
      clienti: []
    },
    activeTab: 'frontdesk',
    planningOffsetDays: 0,
    fbCatFilter: 'TUTTI',
    fbCart: [],
    bookingTargetResort: null,
    docenteData: { report: [], wallets: [], audit_log: [], pins: [], migration_ready: true },
    routeIntent: { mode: null, slug: null }
  };

  // ---- HELPERS ----
  const $ = (id) => document.getElementById(id);

  function esc(str) {
    return String(str === null || str === undefined ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function eur(n) {
    return '€ ' + (Number(n) || 0).toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function todayISO(offsetDays = 0) {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    return d.toISOString().slice(0, 10);
  }

  const DEFAULT_RECIPES = {
    'M-01': [
      { nome: 'Pasticciotto / Cornetto artigianale', qty: 1, unita: 'pz', costoUnitario: 0.95 },
      { nome: 'Caffetteria (caffè espresso e latte fresco)', qty: 1, unita: 'pz', costoUnitario: 0.45 },
      { nome: 'Frutta fresca di stagione km 0', qty: 150, unita: 'g', costoUnitario: 2.80 },
      { nome: 'Spremuta di agrumi / Succo bio', qty: 200, unita: 'ml', costoUnitario: 3.20 },
      { nome: 'Pane, burro e confetture del territorio', qty: 1, unita: 'pz', costoUnitario: 0.65 }
    ],
    'M-02': [
      { nome: 'Orecchiette fresche artigianali', qty: 120, unita: 'g', costoUnitario: 7.50 },
      { nome: 'Cime di rapa fresche (peso lordo con scarto)', qty: 280, unita: 'g', costoUnitario: 3.80 },
      { nome: 'Filetti di alici sott\'olio', qty: 20, unita: 'g', costoUnitario: 32.00 },
      { nome: 'Olio EVO biologico del territorio', qty: 30, unita: 'ml', costoUnitario: 11.00 },
      { nome: 'Pane raffermo tostato, mandorle, aglio e peperoncino', qty: 50, unita: 'g', costoUnitario: 12.00 }
    ],
    'M-03': [
      { nome: 'Linguine di semola trafilate al bronzo', qty: 110, unita: 'g', costoUnitario: 3.80 },
      { nome: 'Vongole veraci fresche', qty: 100, unita: 'g', costoUnitario: 18.00 },
      { nome: 'Cozze locali fresche', qty: 120, unita: 'g', costoUnitario: 4.50 },
      { nome: 'Gamberi / Scampi freschi', qty: 80, unita: 'g', costoUnitario: 24.00 },
      { nome: 'Calamari puliti', qty: 60, unita: 'g', costoUnitario: 16.00 },
      { nome: 'Pomodorini datterini, vino bianco e olio EVO', qty: 80, unita: 'g', costoUnitario: 5.50 }
    ],
    'M-04': [
      { nome: 'Filetto di orata fresca del Mediterraneo', qty: 200, unita: 'g', costoUnitario: 22.00 },
      { nome: 'Verdure di stagione grigliate (zucchine, melanzane, peperoni)', qty: 180, unita: 'g', costoUnitario: 3.80 },
      { nome: 'Panure di erbe aromatiche e scorza di limone', qty: 35, unita: 'g', costoUnitario: 8.00 },
      { nome: 'Olio EVO biologico', qty: 25, unita: 'ml', costoUnitario: 11.00 },
      { nome: 'Patate al forno di contorno', qty: 150, unita: 'g', costoUnitario: 2.20 }
    ],
    'M-05': [
      { nome: 'Bottiglia Vino DOC cantina del territorio (75 cl)', qty: 1, unita: 'pz', costoUnitario: 5.80 }
    ],
    'M-06': [
      { nome: 'Spremuta fresca di arance e limoni bio', qty: 120, unita: 'ml', costoUnitario: 4.50 },
      { nome: 'Acqua tonica / Ginger beer premium', qty: 1, unita: 'pz', costoUnitario: 0.95 },
      { nome: 'Sciroppo artigianale, menta fresca e ghiaccio', qty: 1, unita: 'pz', costoUnitario: 0.45 }
    ]
  };

  function getEffectiveIngredients(dish) {
    if (Array.isArray(dish && dish.ingredienti) && dish.ingredienti.length) {
      return dish.ingredienti.map((x) => ({ ...x }));
    }
    const preset = dish && dish.id ? DEFAULT_RECIPES[dish.id] : null;
    return preset ? preset.map((x) => ({ ...x })) : [];
  }

  function calcIngredientCost(ing) {
    const q = Number(ing.qty) || 0;
    const c = Number(ing.costoUnitario) || 0;
    const u = String(ing.unita || 'g');
    if (u === 'g' || u === 'ml') return (q / 1000) * c;
    return q * c;
  }

  function calcDishFoodCost(dish) {
    const ings = getEffectiveIngredients(dish);
    const foodCost = ings.reduce((s, ing) => s + calcIngredientCost(ing), 0);
    const prezzoLordo = Number(dish && dish.prezzo) || 0;
    const prezzoNetto = prezzoLordo / 1.10;
    const fcPct = prezzoNetto > 0 && foodCost > 0 ? (foodCost / prezzoNetto) * 100 : 0;
    const margine = prezzoNetto > 0 ? prezzoNetto - foodCost : 0;
    return {
      hasIngredients: ings.length > 0,
      foodCost: Math.round(foodCost * 100) / 100,
      prezzoLordo,
      prezzoNetto: Math.round(prezzoNetto * 100) / 100,
      fcPct: Math.round(fcPct * 10) / 10,
      margine: Math.round(margine * 100) / 100
    };
  }

  function getRealServizi(resort) {
    return (Array.isArray(resort && resort.servizi) ? resort.servizi : []).filter((s) => s && !s.__meta);
  }

  function getPromoVideoUrl(resort) {
    const arr = Array.isArray(resort && resort.servizi) ? resort.servizi : [];
    const meta = arr.find((s) => s && s.__meta === 'promo_video');
    return meta && meta.url ? String(meta.url).trim() : '';
  }

  function buildServiziWithPromo(realServizi, promoUrl) {
    const clean = (Array.isArray(realServizi) ? realServizi : []).filter((s) => s && !s.__meta);
    const u = String(promoUrl || '').trim();
    if (u) clean.push({ __meta: 'promo_video', url: u });
    return clean;
  }

  function renderPromoVideoEmbed(url, title = 'Video Promozionale') {
    const raw = String(url || '').trim();
    if (!raw) return '';
    // YouTube / Shorts
    const ytMatch = raw.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
    if (ytMatch) {
      return `<div style="position:relative;padding-bottom:56.25%;height:0;overflow:hidden;border-radius:12px;background:#0f172a;">
        <iframe src="https://www.youtube.com/embed/${encodeURIComponent(ytMatch[1])}" title="${esc(title)}" style="position:absolute;top:0;left:0;width:100%;height:100%;border:0;" allow="accelerometer;autoplay;clipboard-write;encrypted-media;gyroscope;picture-in-picture" allowfullscreen></iframe>
      </div>`;
    }
    // Google Drive file preview
    const gdMatch = raw.match(/drive\.google\.com\/file\/d\/([A-Za-z0-9_-]+)/);
    if (gdMatch) {
      return `<div style="position:relative;padding-bottom:56.25%;height:0;overflow:hidden;border-radius:12px;background:#0f172a;">
        <iframe src="https://drive.google.com/file/d/${encodeURIComponent(gdMatch[1])}/preview" title="${esc(title)}" style="position:absolute;top:0;left:0;width:100%;height:100%;border:0;" allow="autoplay" allowfullscreen></iframe>
      </div>`;
    }
    // Vimeo
    const vmMatch = raw.match(/vimeo\.com\/(\d+)/);
    if (vmMatch) {
      return `<div style="position:relative;padding-bottom:56.25%;height:0;overflow:hidden;border-radius:12px;background:#0f172a;">
        <iframe src="https://player.vimeo.com/video/${encodeURIComponent(vmMatch[1])}" title="${esc(title)}" style="position:absolute;top:0;left:0;width:100%;height:100%;border:0;" allowfullscreen></iframe>
      </div>`;
    }
    // Direct video file (.mp4 / .webm)
    if (/\.(mp4|webm|ogg)(\?|$)/i.test(raw)) {
      return `<video controls playsinline style="width:100%;max-height:420px;border-radius:12px;background:#0f172a;" src="${esc(raw)}"></video>`;
    }
    // Generic external link fallback
    if (/^https?:\/\//i.test(raw)) {
      return `<div class="info-banner" style="margin:0;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
        <span>🎬 <strong>${esc(title)}</strong> disponibile su link esterno.</span>
        <a href="${esc(raw)}" target="_blank" rel="noopener" class="btn btn-primary btn-sm">▶️ Guarda Video ↗</a>
      </div>`;
    }
    return '';
  }

  function downloadCsvFile(filename, headers, rows) {
    const cleanCell = (v) => {
      if (typeof v === 'number' && !isNaN(v)) return v.toFixed(2).replace('.', ',');
      return `"${String(v ?? '').replace(/"/g, '""')}"`;
    };
    const lines = [headers.map((h) => `"${String(h).replace(/"/g, '""')}"`).join(';'), ...rows.map((r) => r.map(cleanCell).join(';'))];
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function formatDateTime(iso) {
    if (!iso) return '-';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso);
    return d.toLocaleString('it-IT', { dateStyle: 'short', timeStyle: 'short' });
  }

  function toast(msg, type = 'ok') {
    const box = $('toast-container');
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(() => el.remove(), 4200);
  }

  async function api(action, extra = {}) {
    const payload = {
      action,
      codice_classe: extra.codice_classe || state.codiceClasse,
      codice_studente: extra.codice_studente || state.codiceStudente,
      student_pin: extra.student_pin !== undefined ? extra.student_pin : state.studentPin,
      teacher_pin: extra.teacher_pin !== undefined ? extra.teacher_pin : state.teacherPin,
      ...extra
    };
    const res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.error) {
      throw new Error(data.error || `Errore server (${res.status})`);
    }
    return data;
  }

  function applyTheme(primary = '#0f766e', accent = '#d97706') {
    document.documentElement.style.setProperty('--brand', primary || '#0f766e');
    document.documentElement.style.setProperty('--accent', accent || '#d97706');
  }

  function buildShareUrl(slug, type = 'booking') {
    const origin = window.location.origin;
    if (type === 'booking') return `${origin}/booking/${encodeURIComponent(slug)}`;
    return `${origin}/r/${encodeURIComponent(slug)}`;
  }

  function copyText(txt, label = 'Link copiato!') {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(() => toast(label, 'ok')).catch(() => prompt('Copia il link:', txt));
    } else {
      prompt('Copia il link:', txt);
    }
  }

  function openModal(html) {
    $('modal-content').innerHTML = html;
    $('modal-backdrop').classList.remove('hidden');
  }

  function closeModal() {
    $('modal-backdrop').classList.add('hidden');
    $('modal-content').innerHTML = '';
  }

  function printDocument(html) {
    const area = $('areaStampaAttiva');
    area.innerHTML = html;
    setTimeout(() => window.print(), 120);
  }

  function showView(viewId) {
    ['view-auth', 'view-hub', 'view-pms', 'view-booking', 'view-docente'].forEach((id) => {
      $(id).classList.toggle('hidden', id !== viewId);
    });
    const loggedIn = Boolean(state.codiceClasse && state.codiceStudente);
    $('top-user-pill').classList.toggle('hidden', !loggedIn);
    $('top-wallet-pill').classList.toggle('hidden', !loggedIn || !state.wallet);
    $('btn-nav-hub').classList.toggle('hidden', !loggedIn);
    $('btn-nav-booking').classList.toggle('hidden', !loggedIn);
    $('btn-logout').classList.toggle('hidden', !loggedIn);

    if (loggedIn) {
      $('top-user-pill').textContent = `👤 ${state.codiceStudente} · ${state.codiceClasse}`;
      if (state.wallet) {
        $('top-wallet-pill').textContent = `💳 Wallet: ${eur(state.wallet.saldo)}`;
      }
    }

    if (viewId !== 'view-pms') {
      applyTheme('#0f766e', '#d97706');
      $('top-logo').textContent = '🏨';
      $('top-title').textContent = 'HotelScuola PMS';
      $('top-sub').textContent = 'Laboratorio Alberghiero Privacy-by-Design';
    }
  }

  // ---- URL & SUBDOMAIN ROUTER ----
  function detectRouteIntent() {
    const url = new URL(window.location.href);
    const qBooking = url.searchParams.get('booking');
    const qResort = url.searchParams.get('resort');
    const path = url.pathname.replace(/\/+$/, '');

    if (qBooking) return { mode: 'booking', slug: qBooking.toLowerCase() };
    if (qResort) return { mode: 'resort', slug: qResort.toLowerCase() };

    const mBooking = path.match(/^\/booking\/([a-z0-9-]+)$/i);
    if (mBooking) return { mode: 'booking', slug: mBooking[1].toLowerCase() };
    if (path === '/booking') return { mode: 'booking_dir', slug: null };

    const mResort = path.match(/^\/r\/([a-z0-9-]+)$/i);
    if (mResort) return { mode: 'resort', slug: mResort[1].toLowerCase() };

    // Predisposizione automatica per sottodomini personalizzati (es. masseria-ulivi.miodominio.it)
    const host = url.hostname.toLowerCase();
    const parts = host.split('.');
    const isStandardHost = host === 'localhost' || host === '127.0.0.1' || host.endsWith('.vercel.app') || /^\d+\.\d+\.\d+\.\d+$/.test(host);
    if (!isStandardHost && parts.length >= 3) {
      const sub = parts[0];
      if (!['www', 'pms', 'app', 'hotelscuola'].includes(sub)) {
        return { mode: 'booking', slug: sub };
      }
    }
    return { mode: null, slug: null };
  }

  // ---- SESSION & HEALTH CHECK ----
  async function checkBackendHealth() {
    try {
      const res = await fetch(API_URL);
      const data = await res.json();
      const banner = $('db-status-banner');
      if (!data.configured) {
        banner.innerHTML = '⚠️ <strong>Database Supabase non configurato su Vercel:</strong> imposta le variabili <code>SUPABASE_URL</code> e <code>SUPABASE_KEY</code> (le stesse di ContaScuola) nelle impostazioni del progetto Vercel.';
        banner.classList.remove('hidden');
      } else if (!data.pms_ready) {
        banner.innerHTML = `⚠️ <strong>Schema PMS non ancora creato su Supabase:</strong> esegui il file <code>supabase/schema_hotelscuola.sql</code> nel tuo Supabase SQL Editor. (${esc(data.error || '')})`;
        banner.classList.remove('hidden');
      } else {
        banner.classList.add('hidden');
      }
    } catch (_) {
      // ignore offline
    }
  }

  function saveSession() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        codiceClasse: state.codiceClasse,
        codiceStudente: state.codiceStudente
      }));
      if (state.studentPin) sessionStorage.setItem(STORAGE_KEY + '_pin', state.studentPin);
      else sessionStorage.removeItem(STORAGE_KEY + '_pin');
    } catch (_) {}
  }

  function loadSession() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      const s = JSON.parse(raw);
      if (s && s.codiceClasse && s.codiceStudente) {
        state.codiceClasse = s.codiceClasse;
        state.codiceStudente = s.codiceStudente;
        state.studentPin = sessionStorage.getItem(STORAGE_KEY + '_pin') || '';
        return true;
      }
    } catch (_) {}
    return false;
  }

  // ---- HUB DI CLASSE ----
  async function loadHub(skipRoute = false) {
    try {
      const data = await api('list_hub');
      state.myResorts = data.myResorts || [];
      state.vetrinaResorts = data.vetrinaResorts || [];
      state.wallet = data.wallet || { saldo: 1500, speso_totale: 0, prenotazioni_fatte: 0 };

      if (!skipRoute && state.routeIntent.slug) {
        const intent = { ...state.routeIntent };
        state.routeIntent = { mode: null, slug: null };
        if (intent.mode === 'resort') {
          const mine = state.myResorts.find((r) => r.slug === intent.slug);
          if (mine) {
            await openResortPms(mine.id);
            return;
          }
        }
        const target = state.vetrinaResorts.find((r) => r.slug === intent.slug);
        if (target) {
          openBookingDetail(target);
          return;
        }
        try {
          const pub = await api('get_resort_by_slug', { slug: intent.slug });
          if (pub.resort) {
            openBookingDetail(pub.resort);
            return;
          }
        } catch (_) {}
      }

      renderHub();
      showView('view-hub');
    } catch (err) {
      toast(err.message, 'err');
      showView('view-auth');
    }
  }

  function renderHub() {
    const myBox = $('hub-my-resorts');
    if (!state.myResorts.length) {
      myBox.innerHTML = `
        <div class="info-banner" style="grid-column:1/-1;margin:0;">
          👋 Non hai ancora un'azienda turistica nella classe <strong>${esc(state.codiceClasse)}</strong>.<br/>
          Clicca <strong>➕ Crea Nuova Azienda</strong> per fondare il tuo Hotel/Eco-Resort/Masseria, oppure <strong>🤝 Unisciti a un Gruppo</strong> se lavori in team con un compagno!
        </div>`;
    } else {
      myBox.innerHTML = state.myResorts.map((r) => {
        const cams = Array.isArray(r.camere) ? r.camere : [];
        const occ = cams.filter((c) => c.stato === 'Occupata').length;
        const membri = Array.isArray(r.membri) ? r.membri : [r.owner_studente];
        return `
          <div class="resort-card">
            <div class="resort-card-banner" style="background:linear-gradient(135deg, ${esc(r.colore_primario || '#0f766e')}, #0f172a);">
              <div>
                <div style="font-size:1.5rem;">${esc(r.logo_emoji || '🏨')}</div>
                <div style="font-weight:800;font-size:1.05rem;">${esc(r.nome)}</div>
                <div style="font-size:0.78rem;opacity:0.88;">${esc(r.tipologia)} · ${esc(r.categoria)} · ${esc(r.comune)}</div>
              </div>
              <span class="badge" style="background:rgba(255,255,255,0.2);color:#fff;">/${esc(r.slug)}</span>
            </div>
            <div class="resort-card-body">
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <span class="badge badge-info">🛏️ ${cams.length} camere (${occ} occ.)</span>
                <span class="badge badge-neutral">🤝 Team: ${esc(membri.join(', '))}</span>
                <span class="badge badge-ok">Invito: ${esc(r.codice_invito)}</span>
              </div>
              <div style="font-size:0.82rem;color:var(--muted);">${esc((r.descrizione || '').slice(0, 120))}</div>
            </div>
            <div class="resort-card-footer">
              <button class="btn btn-primary btn-sm" data-open-pms="${r.id}">🖥️ Apri PMS</button>
              <button class="btn btn-outline btn-sm" data-open-vetrina-slug="${esc(r.slug)}">🌐 Vetrina</button>
              <button class="btn btn-outline btn-sm" data-copy-slug="${esc(r.slug)}">🔗 Copia Link</button>
            </div>
          </div>`;
      }).join('');
    }

    $('hub-vetrina-count').textContent = `${state.vetrinaResorts.length} strutture attive`;
    const vetBox = $('hub-vetrina-preview');
    if (!state.vetrinaResorts.length) {
      vetBox.innerHTML = '<div style="color:var(--muted);font-size:0.88rem;">Nessuna struttura pubblicata ancora in classe.</div>';
    } else {
      vetBox.innerHTML = state.vetrinaResorts.map((r) => renderVetrinaCard(r)).join('');
    }
  }

  function renderVetrinaCard(r) {
    const cams = Array.isArray(r.camere) ? r.camere : [];
    const minPrice = cams.length ? Math.min(...cams.map((c) => Number(c.tariffa) || 0)) : 0;
    return `
      <div class="resort-card">
        <div class="resort-card-banner" style="background:linear-gradient(135deg, ${esc(r.colore_primario || '#0f766e')}, ${esc(r.colore_accento || '#d97706')});">
          <div>
            <div style="font-size:1.4rem;">${esc(r.logo_emoji || '🏨')}</div>
            <div style="font-weight:800;font-size:1.02rem;">${esc(r.nome)}</div>
            <div style="font-size:0.78rem;opacity:0.9;">${esc(r.tipologia)} ${esc(r.categoria)} · ${esc(r.comune)}</div>
          </div>
          <div style="text-align:right;">
            <div style="font-size:0.7rem;opacity:0.85;">DA</div>
            <div style="font-weight:800;font-size:1.05rem;">${eur(minPrice)}</div>
            <div style="font-size:0.68rem;opacity:0.85;">/notte</div>
          </div>
        </div>
        <div class="resort-card-body">
          <div style="font-size:0.83rem;color:#334155;">${esc((r.descrizione || 'Struttura turistica didattica.').slice(0, 140))}</div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:auto;">
            <span class="badge badge-neutral">🛏️ ${cams.length} camere</span>
            <span class="badge badge-info">${esc(r.trattamento_base || 'B&B')}</span>
            <span class="badge badge-ok">Gestita da ${esc((r.membri || [r.owner_studente]).join(', '))}</span>
          </div>
        </div>
        <div class="resort-card-footer">
          <button class="btn btn-accent btn-sm" style="flex:1;" data-open-vetrina-slug="${esc(r.slug)}">🌐 Visita & Prenota col Wallet</button>
        </div>
      </div>`;
  }

  // ---- MODALI CREA & UNISCITI RESORT ----
  function openCreateResortModal() {
    openModal(`
      <div class="modal-header">
        <h3>➕ Crea la Tua Azienda Turistica</h3>
        <button class="btn btn-outline btn-sm" id="m-close">✕</button>
      </div>
      <form id="m-form-create-resort">
        <div class="form-grid">
          <div class="field">
            <label>Nome della Struttura *</label>
            <input name="nome" required placeholder="Es. Masseria Ulivi del Salento" />
          </div>
          <div class="field">
            <label>Indirizzo Personalizzato (slug)</label>
            <input name="slug" placeholder="Es. masseria-ulivi (opzionale)" />
            <small>Diventerà il link della tua azienda sul portale!</small>
          </div>
          <div class="field">
            <label>Tipologia Struttura</label>
            <select name="tipologia">
              <option value="Eco-Resort">🌿 Eco-Resort</option>
              <option value="Hotel">🏨 Hotel</option>
              <option value="Masseria">🫒 Masseria / Dimora Storica</option>
              <option value="B&B">🏡 B&B Boutique</option>
              <option value="Villaggio Turistico">🏖️ Villaggio Turistico</option>
              <option value="Agriturismo">🍇 Agriturismo</option>
            </select>
          </div>
          <div class="field">
            <label>Categoria / Stelle</label>
            <input name="categoria" value="4★" />
          </div>
          <div class="field">
            <label>Comune</label>
            <input name="comune" value="Casarano (LE)" />
          </div>
          <div class="field">
            <label>Questura (TULPS)</label>
            <input name="questura" value="Questura di Lecce" />
          </div>
          <div class="field">
            <label>Imposta di Soggiorno (€/ospite/notte)</label>
            <input name="imposta_soggiorno" type="number" step="0.50" min="0" value="2.00" />
          </div>
          <div class="field">
            <label>Trattamento Base</label>
            <select name="trattamento_base">
              <option value="B&B">B&B</option>
              <option value="Mezza Pensione">Mezza Pensione</option>
              <option value="Pensione Completa">Pensione Completa</option>
              <option value="All-Inclusive">All-Inclusive</option>
              <option value="Solo Pernottamento">Solo Pernottamento</option>
            </select>
          </div>
        </div>
        <div class="info-banner" style="margin-top:8px;">
          ✨ La struttura verrà creata subito con camere, menù ristorante (con allergeni) e catalogo Spa pronti da personalizzare nella scheda <strong>⚙️ Il Mio Resort</strong>!
        </div>
        <button type="submit" class="btn btn-primary" style="width:100%;">🚀 Crea Azienda & Apri PMS</button>
      </form>
    `);
    $('m-close').onclick = closeModal;
    $('m-form-create-resort').onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const resort = Object.fromEntries(fd.entries());
      try {
        const res = await api('create_resort', { resort });
        closeModal();
        toast(`Struttura "${res.resort.nome}" creata! Codice invito team: ${res.resort.codice_invito}`, 'ok');
        await loadHub(true);
        await openResortPms(res.resort.id);
      } catch (err) {
        toast(err.message, 'err');
      }
    };
  }

  function openJoinResortModal() {
    openModal(`
      <div class="modal-header">
        <h3>🤝 Unisciti a un Resort di Gruppo</h3>
        <button class="btn btn-outline btn-sm" id="m-close">✕</button>
      </div>
      <form id="m-form-join">
        <div class="field">
          <label>Codice Invito del Gruppo</label>
          <input name="codice_invito" required placeholder="Es. MASS-4821" style="text-transform:uppercase;" />
          <small>Chiedi il Codice Invito al compagno che ha creato il resort (si trova nella scheda ⚙️ Il Mio Resort).</small>
        </div>
        <button type="submit" class="btn btn-primary" style="width:100%;">🤝 Entra nel Team</button>
      </form>
    `);
    $('m-close').onclick = closeModal;
    $('m-form-join').onsubmit = async (e) => {
      e.preventDefault();
      const code = new FormData(e.target).get('codice_invito');
      try {
        const res = await api('join_resort', { codice_invito: code });
        closeModal();
        toast(`Ora fai parte del team di "${res.resort.nome}"!`, 'ok');
        await loadHub(true);
        await openResortPms(res.resort.id);
      } catch (err) {
        toast(err.message, 'err');
      }
    };
  }

  // ---- APERTURA & RENDERING PMS DEL RESORT ----
  async function openResortPms(resortId) {
    try {
      const data = await api('load_resort_full', { resort_id: resortId });
      state.activeResort = data.resort;
      state.resortData = {
        prenotazioni: data.prenotazioni || [],
        alloggiati: data.alloggiati || [],
        istat: data.istat || [],
        fatture: data.fatture || [],
        richieste_acquisto: data.richieste_acquisto || [],
        reparti_log: data.reparti_log || [],
        class_wallets: data.class_wallets || [],
        clienti: data.clienti || []
      };
      state.fbCart = [];
      renderPmsAll();
      showView('view-pms');
    } catch (err) {
      toast(err.message, 'err');
    }
  }

  function renderPmsAll() {
    const r = state.activeResort;
    if (!r) return;
    applyTheme(r.colore_primario || '#0f766e', r.colore_accento || '#d97706');
    $('top-logo').textContent = r.logo_emoji || '🏨';
    $('top-title').textContent = r.nome;
    $('top-sub').textContent = `${r.tipologia} ${r.categoria} · /${r.slug}`;

    $('pms-hdr-emoji').textContent = r.logo_emoji || '🏨';
    $('pms-hdr-nome').textContent = r.nome;
    $('pms-hdr-cat').textContent = `${r.tipologia} ${r.categoria}`;
    const csActive = Boolean(r.contascuola_classe && r.contascuola_studente);
    $('pms-hdr-cs-badge').textContent = csActive
      ? `🔗 ContaScuola: ${r.contascuola_classe} / ${r.contascuola_studente}`
      : '⚠️ Ponte ContaScuola non impostato';
    $('pms-hdr-cs-badge').className = csActive ? 'badge badge-ok' : 'badge badge-warn';
    $('pms-hdr-meta').textContent = `${r.comune} · ${r.questura} · Imp. Sogg. ${eur(r.imposta_soggiorno)}/osp/notte · Team: ${(r.membri || [r.owner_studente]).join(', ')}`;

    renderFrontDesk();
    renderHousekeeping();
    renderRistorante();
    renderSpa();
    renderTulpsIstat();
    renderEconomato();
    renderClientiCrm();
    renderConfigTab();
  }

  function switchPmsTab(tabName) {
    state.activeTab = tabName;
    document.querySelectorAll('#pms-tabs .tab-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.tab === tabName);
    });
    document.querySelectorAll('#view-pms .tab-panel').forEach((p) => {
      p.classList.toggle('hidden', p.id !== `tab-${tabName}`);
    });
  }

  // ---- TAB 1: FRONT DESK ----
  function renderFrontDesk() {
    const r = state.activeResort;
    const cams = Array.isArray(r.camere) ? r.camere : [];
    const prens = state.resortData.prenotazioni;
    const fatts = state.resortData.fatture;

    const camTot = cams.length;
    const camOcc = cams.filter((c) => c.stato === 'Occupata').length;
    const occPct = camTot > 0 ? Math.round((camOcc / camTot) * 100) : 0;
    const fatturato = fatts.reduce((s, f) => s + Number(f.totale_documento || 0), 0);
    const activePrens = prens.filter((p) => p.stato !== 'Annullata');
    const roomRev = activePrens.reduce((s, p) => s + Number(p.totale_soggiorno || 0), 0);
    const nightsSold = activePrens.reduce((s, p) => s + Number(p.notti || 0), 0);
    const adr = nightsSold > 0 ? roomRev / nightsSold : 0;
    const revpar = camTot > 0 ? (adr * occPct) / 100 : 0;
    const pendingBooking = prens.filter((p) => p.stato === 'Confermata Booking');

    $('fd-kpis').innerHTML = `
      <div class="kpi-card">
        <div class="kpi-label">Occupazione (Occ)</div>
        <div class="kpi-value">${occPct}%</div>
        <div class="kpi-sub">${camOcc} occupate su ${camTot} camere</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">ADR (Tariffa Media)</div>
        <div class="kpi-value">${eur(adr)}</div>
        <div class="kpi-sub">${nightsSold} notti vendute</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">RevPAR</div>
        <div class="kpi-value">${eur(revpar)}</div>
        <div class="kpi-sub">Ricavo per camera disp.</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Fatturato Emesso</div>
        <div class="kpi-value">${eur(fatturato)}</div>
        <div class="kpi-sub">${fatts.length} documenti fiscali</div>
      </div>
    `;

    // Arrivi da Booking di Classe
    const arrCard = $('fd-booking-arrivals-card');
    if (pendingBooking.length > 0) {
      arrCard.classList.remove('hidden');
      $('fd-booking-arrivals-list').innerHTML = pendingBooking.map((p) => `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:10px 0;border-bottom:1px solid var(--border);">
          <div>
            <strong>${esc(p.codice_prenotazione)}</strong> · ${esc(p.cliente)}
            <span class="badge badge-info">Cam. ${esc(p.numero_camera)} (${esc(p.tipologia_camera)})</span>
            <span class="badge badge-warn">Wallet ${esc(p.wallet_studente || '')}</span>
            <div style="font-size:0.8rem;color:var(--muted);">${esc(p.check_in)} → ${esc(p.check_out)} (${p.notti} notti, ${p.numero_ospiti} ospiti) · Soggiorno ${eur(p.totale_soggiorno)}</div>
          </div>
          <button class="btn btn-primary btn-sm" data-confirm-booking="${p.id}">✅ Effettua Check-in</button>
        </div>
      `).join('');
    } else {
      arrCard.classList.add('hidden');
    }

    // Quadro Camere
    $('fd-rooms-grid').innerHTML = cams.map((c) => {
      const cls = c.stato === 'Occupata' ? 'occ' : (c.stato === 'Manutenzione' ? 'maint' : 'disp');
      const pulBadge = c.statoPulizia === 'Pulita'
        ? 'badge-ok'
        : (c.statoPulizia === 'Manutenzione' ? 'badge-danger' : 'badge-warn');
      const ospite = prens.find((p) => String(p.id_camera) === String(c.id) && p.stato === 'Check-In Eseguito');
      return `
        <div class="room-tile ${cls}">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong style="font-size:1.05rem;">Cam. ${esc(c.numero)}</strong>
            <span class="badge ${c.stato === 'Occupata' ? 'badge-danger' : 'badge-ok'}">${esc(c.stato)}</span>
          </div>
          <div style="font-size:0.82rem;color:#334155;">${esc(c.tipologia)} · Max ${c.posti || 2} pax</div>
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <span style="font-weight:800;">${eur(c.tariffa)}<small style="font-weight:400;">/notte</small></span>
            <span class="badge ${pulBadge}">🧹 ${esc(c.statoPulizia || 'Pulita')}</span>
          </div>
          ${ospite
            ? `<div style="font-size:0.78rem;background:rgba(255,255,255,0.75);padding:6px 8px;border-radius:8px;margin-top:4px;">
                 👤 <strong>${esc(ospite.cliente)}</strong><br/>Out: ${esc(ospite.check_out)} · Conto: ${eur(ospite.totale_conto)}
               </div>`
            : `<button class="btn btn-outline btn-sm" style="margin-top:4px;" data-quick-checkin="${esc(c.id)}">➕ Check-in qui</button>`}
        </div>`;
    }).join('');

    // Tabella Prenotazioni
    const pBody = $('fd-prenotazioni-body');
    if (!prens.length) {
      pBody.innerHTML = '<tr><td colspan="10" style="text-align:center;color:var(--muted);padding:18px;">Nessuna prenotazione registrata. Clicca "+ Nuovo Check-in" per iniziare.</td></tr>';
    } else {
      pBody.innerHTML = prens.map((p) => {
        const badgeCls = p.stato === 'Saldato (Check-Out)' ? 'badge-ok' : (p.stato === 'Confermata Booking' ? 'badge-warn' : 'badge-info');
        let actionBtn = '<span style="color:var(--muted);font-size:0.78rem;">Chiuso</span>';
        if (p.stato === 'Confermata Booking') {
          actionBtn = `<button class="btn btn-primary btn-sm" data-confirm-booking="${p.id}">✅ Check-in</button>`;
        } else if (p.stato === 'Check-In Eseguito') {
          actionBtn = `<button class="btn btn-accent btn-sm" data-open-checkout="${p.id}">🧾 Check-out</button>`;
        }
        return `
          <tr>
            <td><strong>${esc(p.codice_prenotazione)}</strong></td>
            <td>${esc(p.cliente)}<div style="font-size:0.74rem;color:var(--muted);">${p.numero_ospiti} ospiti · ${esc(p.trattamento)}</div></td>
            <td>Cam. ${esc(p.numero_camera)}</td>
            <td>${esc(p.check_in)} → ${esc(p.check_out)} (${p.notti}n)</td>
            <td><span class="badge badge-neutral">${esc(p.canale)}</span></td>
            <td>${eur(p.totale_soggiorno)}</td>
            <td>${eur(p.extra_servizi)}</td>
            <td><strong>${eur(p.totale_conto)}</strong></td>
            <td><span class="badge ${badgeCls}">${esc(p.stato)}</span></td>
            <td>${actionBtn}</td>
          </tr>`;
      }).join('');
    }

    // Planning Calendario 14 giorni (Tableau)
    renderPlanningTableau();

    // Maincourante Camere (Conto per Reparto + CSV per Singola Camera)
    renderMaincourante();

    // Tabella Fatture
    const fBody = $('fd-fatture-body');
    if (!fatts.length) {
      fBody.innerHTML = '<tr><td colspan="10" style="text-align:center;color:var(--muted);padding:16px;">Nessun documento fiscale ancora emesso.</td></tr>';
    } else {
      fBody.innerHTML = fatts.map((f) => `
        <tr>
          <td><strong>${esc(f.numero_documento)}</strong></td>
          <td>${esc(f.tipo_documento)}</td>
          <td>${esc(f.data_emissione)}</td>
          <td>${esc(f.cliente)}</td>
          <td>${eur(f.imponibile)}</td>
          <td>${eur(f.iva)}</td>
          <td>${eur(f.imposta_soggiorno)}</td>
          <td><strong>${eur(f.totale_documento)}</strong></td>
          <td>${f.inviata_contascuola ? '<span class="badge badge-ok">✅ Inviata</span>' : '<span class="badge badge-neutral">Locale</span>'}</td>
          <td><button class="btn btn-outline btn-sm" data-print-fattura="${f.id}">🖨️</button></td>
        </tr>
      `).join('');
    }
  }

  function buildMaincouranteEntries(filterMode = 'attivi') {
    const r = state.activeResort;
    if (!r) return [];
    const prens = state.resortData.prenotazioni || [];
    const logs = state.resortData.reparti_log || [];
    const impUnit = Number(r.imposta_soggiorno) || 0;
    const list = filterMode === 'tutti'
      ? prens
      : prens.filter((p) => p.stato === 'Check-In Eseguito');

    return list.map((p) => {
      const pLogs = logs.filter((l) => Number(l.prenotazione_id) === Number(p.id) && Number(l.importo || 0) > 0);
      let rist = 0, spa = 0, extra = 0;
      pLogs.forEach((l) => {
        const val = Number(l.importo) || 0;
        const rep = String(l.reparto || '').toLowerCase();
        if (rep.includes('ristorante') || rep.includes('bar') || rep.includes('f&b')) rist += val;
        else if (rep.includes('spa') || rep.includes('benessere')) spa += val;
        else extra += val;
      });
      const loggedSum = Math.round((rist + spa + extra) * 100) / 100;
      const declaredExtra = Math.round((Number(p.extra_servizi) || 0) * 100) / 100;
      if (declaredExtra > loggedSum + 0.01) {
        extra = Math.round((extra + (declaredExtra - loggedSum)) * 100) / 100;
      }
      const alloggio = Math.round((Number(p.totale_soggiorno) || 0) * 100) / 100;
      const impostaSogg = Math.round((Number(p.numero_ospiti || 1) * Number(p.notti || 1) * impUnit) * 100) / 100;
      const totaleImponibileIvato = Math.round((alloggio + rist + spa + extra) * 100) / 100;
      const totaleSaldo = Math.round((totaleImponibileIvato + impostaSogg) * 100) / 100;
      return {
        pren: p,
        logs: pLogs,
        alloggio,
        rist: Math.round(rist * 100) / 100,
        spa: Math.round(spa * 100) / 100,
        extra: Math.round(extra * 100) / 100,
        impostaSogg,
        totaleImponibileIvato,
        totaleSaldo
      };
    });
  }

  function renderMaincourante() {
    const body = $('fd-maincourante-body');
    const foot = $('fd-maincourante-foot');
    if (!body || !foot) return;
    const mode = $('mc-filter-stato') ? $('mc-filter-stato').value : 'attivi';
    const entries = buildMaincouranteEntries(mode);

    if (!entries.length) {
      body.innerHTML = '<tr><td colspan="9" style="text-align:center;color:var(--muted);padding:16px;">Nessuna camera in casa al momento. Esegui un Check-in o seleziona "Tutti i Soggiorni".</td></tr>';
      foot.innerHTML = '';
      return;
    }

    body.innerHTML = entries.map((e) => `
      <tr>
        <td><strong>Cam. ${esc(e.pren.numero_camera)}</strong> — ${esc(e.pren.cliente)}<div style="font-size:0.73rem;color:var(--muted);">${esc(e.pren.codice_prenotazione)} · ${e.pren.numero_ospiti} osp. · ${esc(e.pren.trattamento)}</div></td>
        <td style="font-size:0.79rem;">${esc(e.pren.check_in)} → ${esc(e.pren.check_out)} (${e.pren.notti}n)</td>
        <td style="text-align:right;">${eur(e.alloggio)}</td>
        <td style="text-align:right;">${eur(e.rist)}</td>
        <td style="text-align:right;">${eur(e.spa)}</td>
        <td style="text-align:right;">${eur(e.extra)}</td>
        <td style="text-align:right;">${eur(e.impostaSogg)}</td>
        <td style="text-align:right;"><strong>${eur(e.totaleSaldo)}</strong></td>
        <td style="white-space:nowrap;">
          <button type="button" class="btn btn-outline btn-sm" data-mc-csv="${e.pren.id}" title="Scarica la Maincourante di questa camera in CSV">📥 CSV Cam. ${esc(e.pren.numero_camera)}</button>
        </td>
      </tr>`).join('');

    const sum = (k) => entries.reduce((s, x) => s + x[k], 0);
    foot.innerHTML = `
      <tr style="background:#f1f5f9;font-weight:800;">
        <td colspan="2">TOTALE MAINCOURANTE (${entries.length} camere)</td>
        <td style="text-align:right;">${eur(sum('alloggio'))}</td>
        <td style="text-align:right;">${eur(sum('rist'))}</td>
        <td style="text-align:right;">${eur(sum('spa'))}</td>
        <td style="text-align:right;">${eur(sum('extra'))}</td>
        <td style="text-align:right;">${eur(sum('impostaSogg'))}</td>
        <td style="text-align:right;">${eur(sum('totaleSaldo'))}</td>
        <td></td>
      </tr>`;
  }

  function exportMaincouranteRoomCsv(prenId) {
    const r = state.activeResort;
    const all = buildMaincouranteEntries('tutti');
    const e = all.find((x) => Number(x.pren.id) === Number(prenId));
    if (!e) return toast('Camera non trovata nella Maincourante.', 'warn');
    const p = e.pren;
    const headers = ['Struttura', 'Camera', 'Cod. Prenotazione', 'Ospite', 'Data', 'Reparto', 'Descrizione Voce', 'Imponibile (EUR)', 'IVA 10% (EUR)', 'Art. 15 Escluso (EUR)', 'Totale Riga (EUR)'];
    const rows = [];
    const pushIvato = (dataStr, reparto, desc, lordo) => {
      const imp = Math.round((lordo / 1.10) * 100) / 100;
      const iva = Math.round((lordo - imp) * 100) / 100;
      rows.push([r.nome, p.numero_camera, p.codice_prenotazione, p.cliente, dataStr, reparto, desc, imp, iva, 0, lordo]);
    };
    pushIvato(p.check_in, 'Alloggio', `Soggiorno Cam. ${p.numero_camera} (${p.notti} notti, ${p.trattamento}, ${p.numero_ospiti} ospiti)`, e.alloggio);
    e.logs.slice().reverse().forEach((l) => {
      const dt = l.created_at ? String(l.created_at).slice(0, 10) : p.check_in;
      pushIvato(dt, l.reparto || 'Extra', l.dettaglio || 'Addebito extra', Number(l.importo) || 0);
    });
    const loggedSum = e.logs.reduce((s, l) => s + (Number(l.importo) || 0), 0);
    const residuo = Math.round(((Number(p.extra_servizi) || 0) - loggedSum) * 100) / 100;
    if (residuo > 0.01) {
      pushIvato(p.check_in, 'Servizi Extra', 'Altri extra addebitati in camera', residuo);
    }
    if (e.impostaSogg > 0) {
      rows.push([r.nome, p.numero_camera, p.codice_prenotazione, p.cliente, p.check_out, 'Imposta Soggiorno', `Imposta di soggiorno (${p.numero_ospiti} osp. x ${p.notti} notti) - Esclusa Art. 15 DPR 633/72`, 0, 0, e.impostaSogg, e.impostaSogg]);
    }
    const totImp = Math.round((e.totaleImponibileIvato / 1.10) * 100) / 100;
    const totIva = Math.round((e.totaleImponibileIvato - totImp) * 100) / 100;
    rows.push([r.nome, p.numero_camera, p.codice_prenotazione, p.cliente, todayISO(), 'TOTALE CAMERA', `Saldo Conto Camera ${p.numero_camera} (${p.stato})`, totImp, totIva, e.impostaSogg, e.totaleSaldo]);

    const safeGuest = String(p.cliente || 'Ospite').replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 24);
    downloadCsvFile(`Maincourante_Cam${p.numero_camera}_${safeGuest}_${todayISO()}.csv`, headers, rows);
    toast(`Maincourante Camera ${p.numero_camera} scaricata in CSV!`, 'ok');
  }

  function exportMaincouranteAllCsv() {
    const r = state.activeResort;
    const mode = $('mc-filter-stato') ? $('mc-filter-stato').value : 'attivi';
    const entries = buildMaincouranteEntries(mode);
    if (!entries.length) return toast('Nessuna camera da esportare nella Maincourante.', 'warn');
    const headers = ['Struttura', 'Camera', 'Cod. Prenotazione', 'Ospite', 'Check-in', 'Check-out', 'Notti', 'Ospiti', 'Stato', 'Alloggio (EUR)', 'Ristorante (EUR)', 'Spa (EUR)', 'Servizi Extra (EUR)', 'Imposta Soggiorno Art.15 (EUR)', 'Totale Saldo (EUR)'];
    const rows = entries.map((e) => [
      r.nome, e.pren.numero_camera, e.pren.codice_prenotazione, e.pren.cliente,
      e.pren.check_in, e.pren.check_out, Number(e.pren.notti), Number(e.pren.numero_ospiti), e.pren.stato,
      e.alloggio, e.rist, e.spa, e.extra, e.impostaSogg, e.totaleSaldo
    ]);
    const sum = (k) => Math.round(entries.reduce((s, x) => s + x[k], 0) * 100) / 100;
    rows.push([r.nome, 'TOTALE', '', `${entries.length} camere`, '', '', '', '', '', sum('alloggio'), sum('rist'), sum('spa'), sum('extra'), sum('impostaSogg'), sum('totaleSaldo')]);
    downloadCsvFile(`Maincourante_Completa_${r.slug || 'hotel'}_${todayISO()}.csv`, headers, rows);
    toast('Maincourante completa scaricata in CSV!', 'ok');
  }

  function printMaincourante() {
    const r = state.activeResort;
    const mode = $('mc-filter-stato') ? $('mc-filter-stato').value : 'attivi';
    const entries = buildMaincouranteEntries(mode);
    const sum = (k) => entries.reduce((s, x) => s + x[k], 0);
    printDocument(`
      <h2>${esc(r.logo_emoji)} ${esc(r.nome)} — MAINCOURANTE (QUADRO CONTI CAMERE)</h2>
      <p><strong>Data elaborazione:</strong> ${todayISO()} · <strong>Filtro:</strong> ${mode === 'tutti' ? 'Tutti i soggiorni' : 'Solo camere in casa'}</p>
      <table>
        <thead><tr><th>Camera</th><th>Ospite</th><th>Periodo</th><th>Alloggio</th><th>Rist.</th><th>Spa</th><th>Extra</th><th>Art. 15</th><th>Totale</th></tr></thead>
        <tbody>
          ${entries.map((e) => `<tr><td>${esc(e.pren.numero_camera)}</td><td>${esc(e.pren.cliente)}</td><td>${esc(e.pren.check_in)} → ${esc(e.pren.check_out)}</td><td>${eur(e.alloggio)}</td><td>${eur(e.rist)}</td><td>${eur(e.spa)}</td><td>${eur(e.extra)}</td><td>${eur(e.impostaSogg)}</td><td><strong>${eur(e.totaleSaldo)}</strong></td></tr>`).join('')}
          <tr><td colspan="3"><strong>TOTALE MAINCOURANTE</strong></td><td><strong>${eur(sum('alloggio'))}</strong></td><td><strong>${eur(sum('rist'))}</strong></td><td><strong>${eur(sum('spa'))}</strong></td><td><strong>${eur(sum('extra'))}</strong></td><td><strong>${eur(sum('impostaSogg'))}</strong></td><td><strong>${eur(sum('totaleSaldo'))}</strong></td></tr>
        </tbody>
      </table>
    `);
  }

  function renderPlanningTableau() {
    const r = state.activeResort;
    const wrap = $('fd-planning-wrap');
    if (!r || !wrap) return;
    const cams = Array.isArray(r.camere) ? r.camere : [];
    const activePrens = (state.resortData.prenotazioni || []).filter(
      (p) => p.stato === 'Check-In Eseguito' || p.stato === 'Confermata Booking'
    );
    const todayStr = todayISO(0);
    const days = [];
    for (let i = 0; i < 14; i++) {
      const iso = todayISO(state.planningOffsetDays + i);
      const d = new Date(iso + 'T12:00:00');
      const wd = d.toLocaleDateString('it-IT', { weekday: 'short' });
      const ddmm = d.toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit' });
      days.push({ iso, wd, ddmm, isToday: iso === todayStr });
    }

    const headCols = days.map((d) =>
      `<th class="${d.isToday ? 'tableau-today' : ''}"><div>${esc(d.wd)}</div><div>${esc(d.ddmm)}</div></th>`
    ).join('');

    const bodyRows = cams.map((c) => {
      const cells = days.map((d) => {
        const match = activePrens.find(
          (p) => String(p.id_camera) === String(c.id) && p.check_in <= d.iso && d.iso < p.check_out
        );
        if (match) {
          const cls = match.stato === 'Confermata Booking' ? 'tableau-cell-bkg' : 'tableau-cell-occ';
          const shortName = String(match.cliente || 'Ospite').split(/\s+/)[0].slice(0, 9);
          return `<td class="${cls}" title="${esc(match.cliente)} (${esc(match.check_in)} → ${esc(match.check_out)}) · ${esc(match.stato)}">${esc(shortName)}</td>`;
        }
        return `<td class="tableau-cell-free" data-plan-cell="${esc(c.id)}" data-plan-date="${d.iso}" title="Cam. ${esc(c.numero)} libera il ${d.ddmm} — clicca per Check-in">·</td>`;
      }).join('');
      return `<tr><td class="tableau-room-col">Cam. ${esc(c.numero)}<div style="font-size:0.68rem;font-weight:400;color:var(--muted);">${esc(c.tipologia)}</div></td>${cells}</tr>`;
    }).join('');

    wrap.innerHTML = `<table class="tableau-table"><thead><tr><th class="tableau-room-col">Camera</th>${headCols}</tr></thead><tbody>${bodyRows}</tbody></table>`;
  }

  function openChargeServizioModal() {
    const r = state.activeResort;
    const activePrens = (state.resortData.prenotazioni || []).filter((p) => p.stato === 'Check-In Eseguito');
    if (!activePrens.length) {
      toast('Nessuna camera attualmente occupata per addebitare un servizio.', 'warn');
      return;
    }
    const servizi = getRealServizi(r);
    if (!servizi.length) {
      toast('Nessun servizio configurato. Aggiungili nella scheda ⚙️ Il Mio Resort!', 'warn');
      return;
    }
    openModal(`
      <div class="modal-header">
        <h3>🎯 Addebita Servizio Extra / Esperienza in Camera</h3>
        <button class="btn btn-outline btn-sm" id="m-close">✕</button>
      </div>
      <form id="m-form-srv-charge">
        <div class="field">
          <label>Camera / Ospite in Casa *</label>
          <select name="prenotazione_id" required>
            ${activePrens.map((p) => `<option value="${p.id}">Cam. ${esc(p.numero_camera)} — ${esc(p.cliente)}</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label>Servizio / Esperienza *</label>
          <select name="servizio_id" required>
            ${servizi.map((s) => `<option value="${esc(s.id)}">${esc(s.descrizione)} — ${eur(s.prezzo)} (${esc(s.tipoAddebito || 'Una tantum')})</option>`).join('')}
          </select>
        </div>
        <div class="form-grid">
          <div class="field">
            <label>Quantità (giorni / persone / unità)</label>
            <input name="qty" type="number" min="1" max="30" value="1" required />
          </div>
          <div class="field">
            <label>Note (opzionale)</label>
            <input name="note" placeholder="Es. Degustazione ore 18:00" />
          </div>
        </div>
        <button type="submit" class="btn btn-accent" style="width:100%;margin-top:6px;">✅ Addebita sul Conto Camera</button>
      </form>
    `);
    $('m-close').onclick = closeModal;
    $('m-form-srv-charge').onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const srv = servizi.find((s) => String(s.id) === String(fd.get('servizio_id')));
      if (!srv) return;
      const qty = Math.max(1, parseInt(fd.get('qty'), 10) || 1);
      const note = String(fd.get('note') || '').trim();
      const importo = Math.round((Number(srv.prezzo) || 0) * qty * 100) / 100;
      try {
        await api('add_extra_charge', {
          resort_id: r.id,
          prenotazione_id: Number(fd.get('prenotazione_id')),
          reparto: 'Servizi Extra',
          dettaglio: `${qty}× ${srv.descrizione}${note ? ' (' + note + ')' : ''}`,
          importo
        });
        closeModal();
        toast(`Servizio "${srv.descrizione}" (${eur(importo)}) addebitato in camera!`, 'ok');
        await openResortPms(r.id);
      } catch (err) {
        toast(err.message, 'err');
      }
    };
  }

  function findCrmClienteByName(name) {
    const target = String(name || '').trim().toLowerCase();
    if (!target) return null;
    return (state.resortData.clienti || []).find((c) => String(c.nominativo || '').trim().toLowerCase() === target) || null;
  }

  function openCheckinModal(preselectedCamId = '', preselectedDate = '', preselectedClienteId = '') {
    const r = state.activeResort;
    const freeCams = (r.camere || []).filter((c) => c.stato !== 'Occupata' && c.stato !== 'Manutenzione');
    if (!freeCams.length) {
      toast('Nessuna camera disponibile al momento! Effettua prima un check-out.', 'warn');
      return;
    }
    const wallets = state.resortData.class_wallets || [];
    const clienti = state.resortData.clienti || [];
    const preCli = preselectedClienteId
      ? clienti.find((c) => String(c.id) === String(preselectedClienteId))
      : null;
    const inVal = preselectedDate || todayISO(0);
    const outDateObj = new Date(inVal + 'T12:00:00');
    outDateObj.setDate(outDateObj.getDate() + 2);
    const outVal = outDateObj.toISOString().slice(0, 10);

    openModal(`
      <div class="modal-header">
        <h3>➕ Nuovo Check-in Diretto (Front Desk)</h3>
        <button class="btn btn-outline btn-sm" id="m-close">✕</button>
      </div>
      <form id="m-form-checkin">
        ${clienti.length ? `
          <div class="field" style="background:#f0fdfa;border:1px solid #99f6e4;padding:10px;border-radius:10px;margin-bottom:10px;">
            <label for="m-ci-pick-cliente">👥 Richiama Ospite / Azienda dall'Anagrafica CRM (opzionale)</label>
            <select id="m-ci-pick-cliente">
              <option value="">-- Nuovo ospite (inserimento manuale) --</option>
              ${clienti.map((c) => `<option value="${c.id}" ${preCli && Number(preCli.id) === Number(c.id) ? 'selected' : ''}>[${esc(c.tipo)}] ${esc(c.nominativo)}${c.piva_cf ? ' · ' + esc(c.piva_cf) : ''}</option>`).join('')}
            </select>
            <small id="m-ci-crm-hint" style="color:#0f766e;">${preCli && preCli.preferenze_allergie ? '⚠️ Preferenze/Allergie: ' + esc(preCli.preferenze_allergie) : 'Selezionando un profilo CRM si precompilano nominativo, cittadinanza, canale e note.'}</small>
          </div>` : ''}
        <div class="form-grid">
          <div class="field">
            <label>Camera Disponibile *</label>
            <select name="id_camera" required>
              ${freeCams.map((c) => `<option value="${esc(c.id)}" ${String(c.id) === String(preselectedCamId) ? 'selected' : ''}>Cam. ${esc(c.numero)} — ${esc(c.tipologia)} (${eur(c.tariffa)}/notte)</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label>Nominativo Ospite (fittizio) *</label>
            <input name="cliente" id="m-ci-cliente" required placeholder="Es. Mario Rossi" value="${esc(preCli ? preCli.nominativo : '')}" />
          </div>
          <div class="field">
            <label>Check-in *</label>
            <input name="check_in" type="date" value="${esc(inVal)}" required />
          </div>
          <div class="field">
            <label>Check-out *</label>
            <input name="check_out" type="date" value="${esc(outVal)}" required />
          </div>
          <div class="field">
            <label>Numero Ospiti</label>
            <input name="numero_ospiti" type="number" min="1" max="8" value="2" required />
          </div>
          <div class="field">
            <label>Trattamento</label>
            <input name="trattamento" value="${esc(r.trattamento_base || 'B&B')}" />
          </div>
          <div class="field">
            <label>Canale Prenotazione</label>
            <select name="canale" id="m-ci-canale">
              <option value="Diretto" ${!preCli || preCli.tipo === 'Privato' ? 'selected' : ''}>Diretto / Walk-in</option>
              <option value="OTA">OTA (Booking / Expedia)</option>
              <option value="Agenzia" ${preCli && preCli.tipo === 'Tour Operator' ? 'selected' : ''}>Agenzia di Viaggio / Tour Operator</option>
              <option value="Gruppo" ${preCli && preCli.tipo === 'Azienda' ? 'selected' : ''}>Azienda / Gruppo Turistico</option>
            </select>
          </div>
          <div class="field">
            <label>Addebita Wallet Compagno (Opzionale)</label>
            <select name="wallet_studente">
              <option value="">-- Nessun Wallet (ospite simulato) --</option>
              ${wallets.map((w) => `<option value="${esc(w.codice_studente)}">${esc(w.codice_studente)} (Saldo: ${eur(w.saldo)})</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label>Paese Residenza (ISTAT)</label>
            <input name="paese_residenza" id="m-ci-paese" value="${esc(preCli ? (preCli.cittadinanza || 'Italia') : 'Italia')}" />
          </div>
          <div class="field">
            <label>Regione / Mezzo (ISTAT)</label>
            <input name="regione_residenza" value="${esc(r.regione_default || 'Puglia')}" />
          </div>
        </div>
        <div class="field">
          <label>Note / Allergie / Preferenze Camera</label>
          <input name="note" id="m-ci-note" placeholder="Es. Celiaco, cuscino anallergico, vista giardino..." value="${esc(preCli ? (preCli.preferenze_allergie || preCli.note || '') : '')}" />
        </div>
        <label style="display:flex;align-items:center;gap:8px;font-weight:600;font-size:0.83rem;margin:6px 0 12px;">
          <input type="checkbox" name="save_crm" checked />
          💾 Salva automaticamente l'ospite nell'Anagrafica Clienti (CRM) se non già presente
        </label>
        <button type="submit" class="btn btn-primary" style="width:100%;margin-top:4px;">✅ Conferma Check-in + Genera Bozza TULPS & ISTAT</button>
      </form>
    `);
    $('m-close').onclick = closeModal;
    const pickEl = $('m-ci-pick-cliente');
    if (pickEl) {
      pickEl.onchange = () => {
        const cli = clienti.find((c) => String(c.id) === String(pickEl.value));
        const hintEl = $('m-ci-crm-hint');
        if (!cli) {
          if (hintEl) hintEl.textContent = 'Selezionando un profilo CRM si precompilano nominativo, cittadinanza, canale e note.';
          return;
        }
        $('m-ci-cliente').value = cli.nominativo || '';
        $('m-ci-paese').value = cli.cittadinanza || 'Italia';
        $('m-ci-note').value = cli.preferenze_allergie || cli.note || '';
        if (cli.tipo === 'Tour Operator') $('m-ci-canale').value = 'Agenzia';
        else if (cli.tipo === 'Azienda') $('m-ci-canale').value = 'Gruppo';
        else $('m-ci-canale').value = 'Diretto';
        if (hintEl) {
          hintEl.textContent = cli.preferenze_allergie
            ? `⚠️ Preferenze/Allergie: ${cli.preferenze_allergie}`
            : `✅ Profilo ${cli.tipo} caricato${cli.piva_cf ? ' (P.IVA/CF: ' + cli.piva_cf + ')' : ''}.`;
        }
      };
    }
    $('m-form-checkin').onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const saveCrm = fd.get('save_crm') === 'on';
      const payload = Object.fromEntries(fd.entries());
      delete payload.save_crm;
      try {
        await api('create_checkin', { resort_id: r.id, payload });
        if (saveCrm && payload.cliente && !findCrmClienteByName(payload.cliente)) {
          await api('save_cliente', {
            resort_id: r.id,
            cliente: {
              tipo: payload.canale === 'Agenzia' ? 'Tour Operator' : (payload.canale === 'Gruppo' ? 'Azienda' : 'Privato'),
              nominativo: payload.cliente,
              cittadinanza: payload.paese_residenza || 'Italia',
              preferenze_allergie: payload.note || ''
            }
          }).catch(() => {});
        }
        closeModal();
        toast('Check-in registrato! Generata automaticamente bozza Alloggiati Web e ISTAT C/59.', 'ok');
        await openResortPms(r.id);
      } catch (err) {
        toast(err.message, 'err');
      }
    };
  }

  function openCheckoutModal(prenId) {
    const r = state.activeResort;
    const p = state.resortData.prenotazioni.find((x) => Number(x.id) === Number(prenId));
    if (!p) return;
    const crmMatch = findCrmClienteByName(p.cliente);
    const isB2B = crmMatch && (crmMatch.tipo === 'Azienda' || crmMatch.tipo === 'Tour Operator');
    const totServ = Number(p.totale_soggiorno || 0) + Number(p.extra_servizi || 0);
    const imp = totServ / 1.10;
    const iva = totServ - imp;
    const tassa = (Number(p.notti) || 1) * (Number(p.numero_ospiti) || 1) * (Number(r.imposta_soggiorno) || 0);
    const totDoc = totServ + tassa;

    openModal(`
      <div class="modal-header">
        <h3>🧾 Check-out & Emissione Documento Fiscale</h3>
        <button class="btn btn-outline btn-sm" id="m-close">✕</button>
      </div>
      <div class="info-banner">
        <strong>${esc(p.cliente)}</strong> · Camera ${esc(p.numero_camera)} (${p.notti} notti, ${p.numero_ospiti} ospiti)
        ${crmMatch ? `<span class="badge badge-info" style="margin-left:6px;">👥 CRM: ${esc(crmMatch.tipo)}</span>` : ''}<br/>
        Soggiorno: <strong>${eur(p.totale_soggiorno)}</strong> + Extra: <strong>${eur(p.extra_servizi)}</strong> = <strong>${eur(totServ)}</strong> (Imponibile ${eur(imp)} + IVA 10% ${eur(iva)})<br/>
        Imposta di soggiorno (<em>Esclusa Art. 15 DPR 633/72</em>): <strong>${eur(tassa)}</strong><br/>
        <span style="font-size:1.05rem;">Totale Documento: <strong>${eur(totDoc)}</strong></span>
      </div>
      <form id="m-form-checkout">
        <div class="form-grid">
          <div class="field">
            <label>Tipo Documento</label>
            <select name="tipo_documento">
              <option value="Documento Commerciale" ${!isB2B ? 'selected' : ''}>Documento Commerciale (Privato)</option>
              <option value="Fattura" ${isB2B ? 'selected' : ''}>Fattura (Azienda / P.IVA)</option>
            </select>
          </div>
          <div class="field">
            <label>Metodo di Pagamento</label>
            <select name="metodo_pagamento">
              <option value="POS / Carta" ${!isB2B ? 'selected' : ''}>POS / Carta di Credito</option>
              <option value="Bonifico Bancario" ${isB2B ? 'selected' : ''}>Bonifico Bancario</option>
              <option value="Contanti">Contanti</option>
              <option value="Wallet Classe">Wallet Virtuale Classe</option>
            </select>
          </div>
        </div>
        <div class="field">
          <label>Codice Fiscale / P.IVA Cliente ${crmMatch && crmMatch.piva_cf ? '(precompilata da CRM ✅)' : '(opzionale)'}</label>
          <input name="piva_cf_cliente" placeholder="Es. 01234567890" value="${esc(crmMatch ? (crmMatch.piva_cf || '') : '')}" />
        </div>
        <label style="display:flex;align-items:center;gap:8px;font-weight:700;font-size:0.86rem;margin:10px 0 14px;">
          <input type="checkbox" name="invia_contascuola" checked />
          🔗 Invia automaticamente a ContaScuola (${esc(r.contascuola_classe || r.codice_classe)} / ${esc(r.contascuola_studente || r.owner_studente)})
        </label>
        <button type="submit" class="btn btn-accent" style="width:100%;">✅ Completa Check-out & Emetti Documento</button>
      </form>
    `);
    $('m-close').onclick = closeModal;
    $('m-form-checkout').onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        const res = await api('checkout_and_invoice', {
          resort_id: r.id,
          prenotazione_id: p.id,
          tipo_documento: fd.get('tipo_documento'),
          metodo_pagamento: fd.get('metodo_pagamento'),
          piva_cf_cliente: fd.get('piva_cf_cliente'),
          invia_contascuola: fd.get('invia_contascuola') === 'on'
        });
        closeModal();
        const csMsg = res.bridge && res.bridge.inviato
          ? ' + inviata in Prima Nota ContaScuola!'
          : '';
        toast(`Emesso ${res.fattura.numero_documento}${csMsg}`, 'ok');
        await openResortPms(r.id);
        printFattura(res.fattura);
      } catch (err) {
        toast(err.message, 'err');
      }
    };
  }

  // ---- TAB 7: ANAGRAFICA CLIENTI, AZIENDE & TOUR OPERATOR (CRM) ----
  function getClienteStayStats(nominativo) {
    const target = String(nominativo || '').trim().toLowerCase();
    const prens = (state.resortData.prenotazioni || []).filter(
      (p) => p.stato !== 'Annullata' && String(p.cliente || '').trim().toLowerCase() === target
    );
    const soggiorni = prens.length;
    const notti = prens.reduce((s, p) => s + (Number(p.notti) || 0), 0);
    const spesa = prens.reduce((s, p) => s + Number(p.totale_soggiorno || 0) + Number(p.extra_servizi || 0), 0);
    return { soggiorni, notti, spesa };
  }

  function renderClientiCrm() {
    const tbody = $('crm-clienti-body');
    const kpiBox = $('crm-kpis');
    if (!tbody || !kpiBox) return;

    const list = state.resortData.clienti || [];
    const tipoFilter = $('crm-filter-tipo') ? $('crm-filter-tipo').value : 'TUTTI';
    const q = ($('crm-search') ? $('crm-search').value : '').trim().toLowerCase();

    const statsList = list.map((c) => ({ c, st: getClienteStayStats(c.nominativo) }));
    const aziendeCount = list.filter((c) => c.tipo === 'Azienda' || c.tipo === 'Tour Operator').length;
    const repeaters = statsList.filter((x) => x.st.soggiorni >= 2).length;
    const totSpesaCrm = statsList.reduce((s, x) => s + x.st.spesa, 0);

    kpiBox.innerHTML = `
      <div class="kpi-card"><div class="kpi-label">Clienti in Rubrica</div><div class="kpi-value">${list.length}</div><div class="kpi-sub">Ospiti, Aziende e Tour Op.</div></div>
      <div class="kpi-card"><div class="kpi-label">Aziende &amp; Tour Op.</div><div class="kpi-value">${aziendeCount}</div><div class="kpi-sub">Clientela B2B / Fattura</div></div>
      <div class="kpi-card"><div class="kpi-label">Ospiti Fidelizzati</div><div class="kpi-value">${repeaters}</div><div class="kpi-sub">≥ 2 soggiorni nel resort</div></div>
      <div class="kpi-card"><div class="kpi-label">Valore Soggiorni CRM</div><div class="kpi-value">${eur(totSpesaCrm)}</div><div class="kpi-sub">Alloggio + extra reparti</div></div>
    `;

    const filtered = statsList.filter(({ c }) => {
      if (tipoFilter !== 'TUTTI' && c.tipo !== tipoFilter) return false;
      if (q) {
        const hay = `${c.nominativo} ${c.tipo} ${c.piva_cf} ${c.cittadinanza} ${c.preferenze_allergie} ${c.note}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (!filtered.length) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--muted);padding:18px;">Nessun cliente trovato. Clicca <strong>✨ Carica 5 Clienti Simulati</strong> oppure <strong>➕ Nuovo Cliente</strong>!</td></tr>';
      return;
    }

    tbody.innerHTML = filtered.map(({ c, st }) => {
      const badgeCls = c.tipo === 'Tour Operator' ? 'badge-warn' : (c.tipo === 'Azienda' ? 'badge-info' : 'badge-ok');
      return `
        <tr>
          <td><span class="badge ${badgeCls}">${esc(c.tipo)}</span></td>
          <td>
            <strong>${esc(c.nominativo)}</strong>
            <div style="font-size:0.74rem;color:var(--muted);">${esc(c.cittadinanza || 'Italia')}</div>
          </td>
          <td style="font-size:0.8rem;">
            ${c.piva_cf ? `<div><strong>P.IVA/CF:</strong> ${esc(c.piva_cf)}</div>` : ''}
            <div style="color:var(--muted);">${esc(c.tipo_documento || 'Doc.')}: ${esc(c.numero_documento || '—')}</div>
          </td>
          <td style="font-size:0.8rem;">
            ${c.preferenze_allergie ? `<span class="badge badge-warn" style="white-space:normal;">⚠️ ${esc(c.preferenze_allergie)}</span>` : '<span style="color:var(--muted);">Nessuna</span>'}
            ${c.note ? `<div style="font-size:0.74rem;color:var(--muted);margin-top:2px;">${esc(c.note)}</div>` : ''}
          </td>
          <td style="font-size:0.8rem;">
            <strong>${st.soggiorni}</strong> sogg. (${st.notti} notti)<br/>
            <span style="color:var(--primary);font-weight:700;">${eur(st.spesa)}</span>
          </td>
          <td style="display:flex;gap:5px;flex-wrap:wrap;">
            <button class="btn btn-primary btn-sm" data-crm-checkin="${c.id}" title="Nuovo Check-in precompilato">🛏️ Check-in</button>
            <button class="btn btn-outline btn-sm" data-crm-edit="${c.id}" title="Modifica">✏️</button>
            <button class="btn btn-danger btn-sm" data-crm-del="${c.id}" data-crm-del-name="${esc(c.nominativo)}" title="Elimina">🗑️</button>
          </td>
        </tr>`;
    }).join('');
  }

  function openClienteEditorModal(editId = null) {
    const r = state.activeResort;
    const existing = editId ? (state.resortData.clienti || []).find((x) => Number(x.id) === Number(editId)) : null;
    openModal(`
      <div class="modal-header">
        <h3>${existing ? '✏️ Modifica Cliente CRM' : '➕ Nuovo Cliente / Azienda / Tour Operator'}</h3>
        <button class="btn btn-outline btn-sm" id="m-close">✕</button>
      </div>
      <div class="privacy-banner" style="margin-bottom:10px;font-size:0.78rem;">
        🛡️ Inserisci solo dati <strong>di fantasia</strong> a scopo didattico (nessun dato personale, telefono o email reale).
      </div>
      <form id="m-form-cliente">
        <div class="form-grid">
          <div class="field">
            <label>Tipologia Cliente *</label>
            <select name="tipo">
              <option value="Privato" ${!existing || existing.tipo === 'Privato' ? 'selected' : ''}>Privato / Ospite</option>
              <option value="Azienda" ${existing && existing.tipo === 'Azienda' ? 'selected' : ''}>Azienda / Corporate</option>
              <option value="Tour Operator" ${existing && existing.tipo === 'Tour Operator' ? 'selected' : ''}>Tour Operator / Agenzia</option>
            </select>
          </div>
          <div class="field">
            <label>Nominativo / Ragione Sociale *</label>
            <input name="nominativo" required placeholder="Es. Famiglia Bianchi / Salento Tours S.r.l." value="${esc(existing ? existing.nominativo : '')}" />
          </div>
          <div class="field">
            <label>P.IVA / Codice Fiscale (simulato)</label>
            <input name="piva_cf" placeholder="Es. 01234560751" value="${esc(existing ? existing.piva_cf : '')}" />
          </div>
          <div class="field">
            <label>Cittadinanza / Paese</label>
            <input name="cittadinanza" value="${esc(existing ? existing.cittadinanza : 'Italia')}" />
          </div>
          <div class="field">
            <label>Tipo Documento (TULPS)</label>
            <select name="tipo_documento">
              <option value="Carta Identità" ${!existing || existing.tipo_documento === 'Carta Identità' ? 'selected' : ''}>Carta d'Identità</option>
              <option value="Passaporto" ${existing && existing.tipo_documento === 'Passaporto' ? 'selected' : ''}>Passaporto</option>
              <option value="Patente" ${existing && existing.tipo_documento === 'Patente' ? 'selected' : ''}>Patente di Guida</option>
              <option value="Contratto B2B" ${existing && existing.tipo_documento === 'Contratto B2B' ? 'selected' : ''}>Convenzione / Contratto B2B</option>
            </select>
          </div>
          <div class="field">
            <label>Numero Documento (fittizio)</label>
            <input name="numero_documento" placeholder="Es. CA12345AB" value="${esc(existing ? existing.numero_documento : '')}" />
          </div>
        </div>
        <div class="field">
          <label>Preferenze Camera &amp; Allergie Alimentari</label>
          <input name="preferenze_allergie" placeholder="Es. Celiaco, camera silenziosa, cuscino anallergico" value="${esc(existing ? existing.preferenze_allergie : '')}" />
        </div>
        <div class="field">
          <label>Note CRM / Convenzioni</label>
          <input name="note" placeholder="Es. Cliente abituale estate, sconto convenzione 10%" value="${esc(existing ? existing.note : '')}" />
        </div>
        <button type="submit" class="btn btn-primary" style="width:100%;">💾 Salva in Anagrafica CRM</button>
      </form>
    `);
    $('m-close').onclick = closeModal;
    $('m-form-cliente').onsubmit = async (e) => {
      e.preventDefault();
      const cliente = Object.fromEntries(new FormData(e.target).entries());
      if (existing) cliente.id = existing.id;
      try {
        await api('save_cliente', { resort_id: r.id, cliente });
        closeModal();
        toast(existing ? 'Scheda cliente aggiornata!' : 'Nuovo cliente salvato in Anagrafica CRM!', 'ok');
        await openResortPms(r.id);
      } catch (err) {
        toast(err.message, 'err');
      }
    };
  }

  async function seedSampleClienti() {
    const r = state.activeResort;
    if (!r) return;
    const existing = new Set((state.resortData.clienti || []).map((c) => String(c.nominativo || '').toLowerCase()));
    const samples = [
      { tipo: 'Privato', nominativo: 'Famiglia Bianchi (Simulata)', piva_cf: 'BNCMRA80A01E506X', cittadinanza: 'Italia', tipo_documento: 'Carta Identità', numero_documento: 'CA10293LE', preferenze_allergie: 'Intolleranza al lattosio · Culla richiesta', note: 'Ospite repeater estivo (simulato)' },
      { tipo: 'Privato', nominativo: 'Elena Weber (Ospite UE)', piva_cf: '', cittadinanza: 'Germania', tipo_documento: 'Passaporto', numero_documento: 'DE99887766', preferenze_allergie: 'Menu vegetariano · Camera vista mare', note: 'Prenota spesso pacchetti Spa' },
      { tipo: 'Azienda', nominativo: 'Salento Tech Consulting S.r.l.', piva_cf: '01234560751', cittadinanza: 'Italia', tipo_documento: 'Contratto B2B', numero_documento: 'CONV-2026-01', preferenze_allergie: 'Check-in serale · Wi-Fi business', note: 'Richiede sempre Fattura con P.IVA e pagamento Bonifico' },
      { tipo: 'Tour Operator', nominativo: 'Adriatico Incoming Tours S.p.A.', piva_cf: '02345670722', cittadinanza: 'Italia', tipo_documento: 'Contratto B2B', numero_documento: 'TO-2026-08', preferenze_allergie: 'Gruppi min. 4 camere · Mezza Pensione', note: 'Allotment estivo con commissione 15% (simulato)' },
      { tipo: 'Tour Operator', nominativo: 'Nordic Sun Travel AB', piva_cf: 'SE556012345601', cittadinanza: 'Svezia', tipo_documento: 'Contratto B2B', numero_documento: 'TO-EU-2026', preferenze_allergie: 'Transfer aeroporto + Degustazioni km 0', note: 'Tour Operator scandinavo eco-turismo (simulato)' }
    ];
    let added = 0;
    try {
      for (const s of samples) {
        if (existing.has(s.nominativo.toLowerCase())) continue;
        await api('save_cliente', { resort_id: r.id, cliente: s });
        added++;
      }
      if (added) {
        toast(`Caricati ${added} clienti simulati nella rubrica CRM!`, 'ok');
        await openResortPms(r.id);
      } else {
        toast('I 5 clienti simulati di esempio sono già presenti.', 'info');
      }
    } catch (err) {
      toast(err.message + ' (Hai eseguito schema_anagrafiche.sql in Supabase?)', 'err');
    }
  }

  function exportClientiCsv() {
    const r = state.activeResort;
    const list = state.resortData.clienti || [];
    if (!list.length) return toast('Nessun cliente in anagrafica da esportare.', 'warn');
    const headers = ['Tipo', 'Nominativo', 'P.IVA / CF', 'Cittadinanza', 'Documento', 'Num. Documento', 'Preferenze / Allergie', 'Note', 'Soggiorni', 'Notti', 'Spesa Totale (EUR)'];
    const rows = list.map((c) => {
      const st = getClienteStayStats(c.nominativo);
      return [
        c.tipo, c.nominativo, c.piva_cf || '', c.cittadinanza || 'Italia',
        c.tipo_documento || '', c.numero_documento || '',
        c.preferenze_allergie || '', c.note || '', st.soggiorni, st.notti, Math.round(st.spesa * 100) / 100
      ];
    });
    downloadCsvFile(`Anagrafica_Clienti_${r.slug || 'resort'}_${todayISO()}.csv`, headers, rows);
    toast('Anagrafica Clienti CRM esportata in CSV!', 'ok');
  }

  // ---- TAB 2: HOUSEKEEPING ----
  function renderHousekeeping() {
    const r = state.activeResort;
    const cams = Array.isArray(r.camere) ? r.camere : [];
    $('hk-rooms-grid').innerHTML = cams.map((c) => {
      const st = c.statoPulizia || 'Pulita';
      const cls = st === 'Pulita' ? 'disp' : (st === 'Manutenzione' ? 'maint' : 'occ');
      return `
        <div class="room-tile ${cls}">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong>Cam. ${esc(c.numero)}</strong>
            <span class="badge badge-neutral">${esc(c.stato)}</span>
          </div>
          <div style="font-size:0.8rem;color:var(--muted);">${esc(c.tipologia)}</div>
          <div style="font-weight:700;font-size:0.84rem;">Stato: ${esc(st)}</div>
          <div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:6px;">
            <button class="btn btn-outline btn-sm" data-hk-cam="${esc(c.id)}" data-hk-st="Pulita">✅ Pulita</button>
            <button class="btn btn-outline btn-sm" data-hk-cam="${esc(c.id)}" data-hk-st="Da Pulire">🧹 Da Pulire</button>
            <button class="btn btn-outline btn-sm" data-hk-cam="${esc(c.id)}" data-hk-st="In Corso">⏳ In Corso</button>
            <button class="btn btn-outline btn-sm" data-hk-cam="${esc(c.id)}" data-hk-st="Manutenzione">🔧 Guasto</button>
          </div>
        </div>`;
    }).join('');

    const logs = (state.resortData.reparti_log || []).filter((l) => l.reparto === 'Housekeeping');
    $('hk-log-body').innerHTML = logs.length
      ? logs.map((l) => `<tr><td>${esc(formatDateTime(l.created_at))}</td><td>Cam. ${esc(l.camera)}</td><td>${esc(l.dettaglio)}</td><td><span class="badge badge-info">${esc(l.stato)}</span></td><td>${esc(l.operatore)}</td></tr>`).join('')
      : '<tr><td colspan="5" style="text-align:center;color:var(--muted);padding:14px;">Nessun intervento registrato.</td></tr>';
  }

  // ---- TAB 3: RISTORANTE & BAR ----
  function renderRistorante() {
    const r = state.activeResort;
    const menu = Array.isArray(r.menu_ristorante) ? r.menu_ristorante : [];
    const cats = ['TUTTI', ...Array.from(new Set(menu.map((m) => String(m.cat || 'Portate'))))];
    if (!cats.includes(state.fbCatFilter)) state.fbCatFilter = 'TUTTI';

    const filtersBox = $('fb-cat-filters');
    if (filtersBox) {
      filtersBox.innerHTML = cats.map((cat) => `
        <button type="button" class="pill-btn ${state.fbCatFilter === cat ? 'active' : ''}" data-fb-cat="${esc(cat)}">
          ${cat === 'TUTTI' ? 'Tutte le categorie' : esc(cat)}
        </button>
      `).join('');
    }

    const filtered = state.fbCatFilter === 'TUTTI'
      ? menu.map((item, idx) => ({ item, idx }))
      : menu.map((item, idx) => ({ item, idx })).filter(({ item }) => String(item.cat || 'Portate') === state.fbCatFilter);

    $('fb-menu-grid').innerHTML = filtered.length ? filtered.map(({ item, idx }) => {
      const fc = calcDishFoodCost(item);
      const fcBadge = fc.hasIngredients && fc.prezzoLordo > 0
        ? `<span class="badge ${fc.fcPct <= 30 ? 'badge-ok' : (fc.fcPct <= 38 ? 'badge-warn' : 'badge-danger')}" title="Costo porzione ${eur(fc.foodCost)} · Margine netto ${eur(fc.margine)}">🥗 FC ${fc.fcPct}%</span>`
        : '';
      return `
      <div class="catalog-item">
        <div>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
            <span class="badge badge-neutral">${esc(item.cat || 'Portata')}</span>
            ${fcBadge}
          </div>
          <div style="font-weight:800;margin-top:5px;">${esc(item.nome)}</div>
          <div style="font-size:0.78rem;color:var(--muted);margin-top:2px;">${esc(item.desc || '')}</div>
          ${item.allergeni ? `<div style="margin-top:6px;"><span class="badge badge-allergen">⚠️ Allergeni: ${esc(item.allergeni)}</span></div>` : ''}
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-top:8px;">
          <strong>${Number(item.prezzo) > 0 ? eur(item.prezzo) : 'Incluso'}</strong>
          <div style="display:flex;gap:5px;">
            <button type="button" class="btn btn-outline btn-sm" data-fc-menu="${idx}" title="Calcola Food Cost & Distinta Base">🥗</button>
            <button type="button" class="btn btn-outline btn-sm" data-edit-menu="${idx}" title="Modifica Piatto, Prezzo o Allergeni">✏️</button>
            <button type="button" class="btn btn-primary btn-sm" data-fb-add="${esc(item.id)}">➕ Aggiungi</button>
          </div>
        </div>
      </div>`;
    }).join('') : '<div style="color:var(--muted);font-size:0.86rem;">Nessun piatto in questa categoria.</div>';

    const activePrens = state.resortData.prenotazioni.filter((p) => p.stato === 'Check-In Eseguito');
    $('fb-select-pren').innerHTML = activePrens.length
      ? activePrens.map((p) => `<option value="${p.id}">Cam. ${esc(p.numero_camera)} — ${esc(p.cliente)}</option>`).join('')
      : '<option value="">-- Nessuna camera occupata --</option>';

    renderFbCart();

    const logs = (state.resortData.reparti_log || []).filter((l) => l.reparto === 'Ristorante');
    $('fb-log-list').innerHTML = logs.length
      ? logs.slice(0, 8).map((l) => `<div style="font-size:0.8rem;padding:7px 0;border-bottom:1px solid var(--border);"><strong>Cam. ${esc(l.camera)}</strong> (${esc(l.cliente)}) · ${esc(l.dettaglio)} · <strong>${eur(l.importo)}</strong></div>`).join('')
      : '<div style="font-size:0.8rem;color:var(--muted);">Nessuna comanda ancora inviata.</div>';
  }

  function renderFbCart() {
    const box = $('fb-cart-list');
    if (!state.fbCart.length) {
      box.innerHTML = '<div style="color:var(--muted);font-size:0.82rem;">Seleziona i piatti dal menù a sinistra per comporre la comanda.</div>';
      $('fb-cart-total').textContent = eur(0);
      return;
    }
    const tot = state.fbCart.reduce((s, x) => s + Number(x.prezzo || 0) * x.qty, 0);
    box.innerHTML = state.fbCart.map((x, idx) => `
      <div style="display:flex;justify-content:space-between;align-items:center;padding:6px 0;border-bottom:1px solid var(--border);font-size:0.84rem;">
        <div><strong>${x.qty}×</strong> ${esc(x.nome)}</div>
        <div style="display:flex;align-items:center;gap:8px;">
          <span>${eur(Number(x.prezzo || 0) * x.qty)}</span>
          <button class="btn btn-outline btn-sm" data-fb-rem="${idx}">✕</button>
        </div>
      </div>
    `).join('');
    $('fb-cart-total').textContent = eur(tot);
  }

  // ---- TAB 4: SPA & BENESSERE ----
  function renderSpa() {
    const r = state.activeResort;
    const spa = Array.isArray(r.catalogo_spa) ? r.catalogo_spa : [];
    $('spa-catalog-grid').innerHTML = spa.map((item) => `
      <div class="catalog-item">
        <div>
          <span class="badge badge-info">${esc(item.cat || 'Benessere')} ${item.durata ? '· ' + esc(item.durata) : ''}</span>
          <div style="font-weight:800;margin-top:5px;">${esc(item.nome)}</div>
          <div style="font-size:0.78rem;color:var(--muted);margin-top:2px;">${esc(item.desc || '')}</div>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;">
          <strong>${Number(item.prezzo) > 0 ? eur(item.prezzo) : 'Incluso'}</strong>
          <button class="btn btn-outline btn-sm" data-spa-pick="${esc(item.id)}">Seleziona</button>
        </div>
      </div>
    `).join('');

    const activePrens = state.resortData.prenotazioni.filter((p) => p.stato === 'Check-In Eseguito');
    $('spa-select-pren').innerHTML = activePrens.length
      ? activePrens.map((p) => `<option value="${p.id}">Cam. ${esc(p.numero_camera)} — ${esc(p.cliente)}</option>`).join('')
      : '<option value="">-- Nessuna camera occupata --</option>';

    $('spa-select-tratt').innerHTML = spa.map((s) => `<option value="${esc(s.id)}">${esc(s.nome)} (${Number(s.prezzo) > 0 ? eur(s.prezzo) : 'Incluso'})</option>`).join('');

    const logs = (state.resortData.reparti_log || []).filter((l) => l.reparto === 'Spa');
    $('spa-log-list').innerHTML = logs.length
      ? logs.slice(0, 8).map((l) => `<div style="font-size:0.8rem;padding:7px 0;border-bottom:1px solid var(--border);"><strong>Cam. ${esc(l.camera)}</strong> (${esc(l.cliente)}) · ${esc(l.dettaglio)} · <strong>${eur(l.importo)}</strong></div>`).join('')
      : '<div style="font-size:0.8rem;color:var(--muted);">Nessun trattamento Spa prenotato.</div>';
  }

  // ---- TAB 5: ALLOGGIATI WEB (TULPS) & ISTAT ----
  function renderTulpsIstat() {
    const all = state.resortData.alloggiati || [];
    $('tulps-table-body').innerHTML = all.length
      ? all.map((s) => {
          const sent = s.stato_invio === 'Inviata a Questura';
          return `
            <tr>
              <td><strong>${esc(s.codice_schedina)}</strong></td>
              <td>${esc(s.tipo_alloggiato)}</td>
              <td><strong>${esc(s.cognome)} ${esc(s.nome)}</strong><div style="font-size:0.74rem;color:var(--muted);">${esc(s.cittadinanza)} · ${esc(s.sesso)}</div></td>
              <td>${esc(s.tipo_documento || '-')} ${esc(s.numero_documento || '(mancante)')}</td>
              <td>${esc(s.data_arrivo)} (${s.giorni_permanenza} gg)</td>
              <td><span class="badge ${sent ? 'badge-ok' : 'badge-warn'}">${esc(s.stato_invio)}</span>${s.protocollo_ps ? `<div style="font-size:0.72rem;color:var(--muted);">${esc(s.protocollo_ps)}</div>` : ''}</td>
              <td style="display:flex;gap:5px;flex-wrap:wrap;">
                <button class="btn btn-primary btn-sm" data-edit-schedina="${s.id}">${sent ? '✏️ Vedi' : '📤 Compila & Invia'}</button>
                ${sent ? `<button class="btn btn-outline btn-sm" data-print-schedina="${s.id}">🖨️</button>` : ''}
              </td>
            </tr>`;
        }).join('')
      : '<tr><td colspan="7" style="text-align:center;color:var(--muted);padding:14px;">Nessuna schedina PS. Le bozze si generano in automatico ad ogni Check-in!</td></tr>';

    const ist = state.resortData.istat || [];
    $('istat-table-body').innerHTML = ist.length
      ? ist.map((m) => {
          const sent = m.stato_invio === 'Trasmesso ISTAT';
          return `
            <tr>
              <td><strong>${esc(m.codice_movimento)}</strong></td>
              <td><span class="badge ${m.tipo_movimento === 'Arrivo' ? 'badge-info' : 'badge-neutral'}">${esc(m.tipo_movimento)}</span></td>
              <td>${esc(m.paese_residenza)} ${m.regione_residenza ? '(' + esc(m.regione_residenza) + ')' : ''}</td>
              <td>${esc(m.mezzo_trasporto)}</td>
              <td>${m.numero_ospiti}</td>
              <td>${m.notti_previste}</td>
              <td><span class="badge ${sent ? 'badge-ok' : 'badge-warn'}">${esc(m.stato_invio)}</span></td>
              <td>${sent ? '✅' : `<button class="btn btn-primary btn-sm" data-send-istat="${m.id}">📤 Trasmetti</button>`}</td>
            </tr>`;
        }).join('')
      : '<tr><td colspan="8" style="text-align:center;color:var(--muted);padding:14px;">Nessuna movimentazione ISTAT registrata.</td></tr>';
  }

  function openSchedinaModal(schedina = null) {
    const r = state.activeResort;
    const s = schedina || {
      tipo_alloggiato: '16 - Ospite Singolo',
      cognome: '',
      nome: '',
      sesso: 'M',
      data_nascita: '1990-05-15',
      comune_nascita: r.comune || '',
      cittadinanza: 'Italiana',
      tipo_documento: 'Carta Identità',
      numero_documento: '',
      luogo_rilascio: r.comune || '',
      data_arrivo: todayISO(0),
      giorni_permanenza: 2
    };
    const tipi = [
      '16 - Ospite Singolo',
      '17 - Capo Famiglia',
      '18 - Capo Gruppo',
      '19 - Familiare (doc. non richiesto)',
      '20 - Membro Gruppo (doc. non richiesto)'
    ];
    openModal(`
      <div class="modal-header">
        <h3>🛂 Schedina Alloggiati Web (TULPS Art. 109)</h3>
        <button class="btn btn-outline btn-sm" id="m-close">✕</button>
      </div>
      <form id="m-form-schedina">
        <div class="form-grid">
          <div class="field">
            <label>Tipo Alloggiato *</label>
            <select name="tipo_alloggiato">
              ${tipi.map((t) => `<option value="${esc(t)}" ${s.tipo_alloggiato === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label>Sesso</label>
            <select name="sesso">
              <option value="M" ${s.sesso === 'M' ? 'selected' : ''}>M</option>
              <option value="F" ${s.sesso === 'F' ? 'selected' : ''}>F</option>
            </select>
          </div>
          <div class="field"><label>Cognome *</label><input name="cognome" required value="${esc(s.cognome)}" /></div>
          <div class="field"><label>Nome *</label><input name="nome" required value="${esc(s.nome)}" /></div>
          <div class="field"><label>Data di Nascita</label><input name="data_nascita" type="date" value="${esc(s.data_nascita || '')}" /></div>
          <div class="field"><label>Comune / Stato Nascita</label><input name="comune_nascita" value="${esc(s.comune_nascita || '')}" /></div>
          <div class="field"><label>Cittadinanza</label><input name="cittadinanza" value="${esc(s.cittadinanza || 'Italiana')}" /></div>
          <div class="field">
            <label>Tipo Documento</label>
            <select name="tipo_documento">
              <option value="Carta Identità" ${s.tipo_documento === 'Carta Identità' ? 'selected' : ''}>Carta d'Identità (IDENT)</option>
              <option value="Passaporto" ${s.tipo_documento === 'Passaporto' ? 'selected' : ''}>Passaporto (PASOR)</option>
              <option value="Patente" ${s.tipo_documento === 'Patente' ? 'selected' : ''}>Patente (PATEN)</option>
            </select>
          </div>
          <div class="field"><label>Numero Documento (obbl. 16/17/18)</label><input name="numero_documento" value="${esc(s.numero_documento || '')}" placeholder="Es. CA12345AB" /></div>
          <div class="field"><label>Luogo Rilascio</label><input name="luogo_rilascio" value="${esc(s.luogo_rilascio || '')}" /></div>
          <div class="field"><label>Data Arrivo</label><input name="data_arrivo" type="date" value="${esc(s.data_arrivo || todayISO(0))}" /></div>
          <div class="field"><label>Giorni Permanenza</label><input name="giorni_permanenza" type="number" min="1" value="${s.giorni_permanenza || 1}" /></div>
        </div>
        <div style="display:flex;gap:8px;margin-top:10px;">
          <button type="submit" class="btn btn-primary" style="flex:1;">📤 Trasmetti alla Questura (${esc(r.questura)})</button>
          <button type="button" id="m-btn-save-draft" class="btn btn-outline">💾 Salva Bozza</button>
        </div>
      </form>
    `);
    $('m-close').onclick = closeModal;
    const submitSchedina = async (invia) => {
      const fd = new FormData($('m-form-schedina'));
      const schedinaObj = Object.fromEntries(fd.entries());
      if (s.id) schedinaObj.id = s.id;
      try {
        const res = await api('save_alloggiati', { resort_id: r.id, schedina: schedinaObj, invia });
        closeModal();
        toast(invia ? `Schedina inviata! Protocollo ${res.schedina.protocollo_ps}` : 'Bozza schedina salvata.', 'ok');
        await openResortPms(r.id);
      } catch (err) {
        toast(err.message, 'err');
      }
    };
    $('m-form-schedina').onsubmit = (e) => { e.preventDefault(); submitSchedina(true); };
    $('m-btn-save-draft').onclick = () => submitSchedina(false);
  }

  // ---- TAB 6: ECONOMATO & MAGAZZINO SCORTE / PUNTO DI RIORDINO ----
  function getSeasonConfig() {
    const val = $('scorte-stagione') ? $('scorte-stagione').value : 'bassa';
    if (val === 'ferragosto') return { key: 'ferragosto', label: 'Ferragosto / Picco', mult: 2.5, extraLead: 1 };
    if (val === 'media') return { key: 'media', label: 'Media Stagione', mult: 1.5, extraLead: 0 };
    return { key: 'bassa', label: 'Bassa Stagione', mult: 1, extraLead: 0 };
  }

  function calcScortaMetrics(item, sCfg) {
    const giac = Math.max(0, Number(item.giacenza) || 0);
    const consBase = Math.max(0.1, Number(item.consumo_giornaliero) || 1);
    const leadBase = Math.max(1, parseInt(item.lead_time_gg, 10) || 2);
    const sicBase = Math.max(0, Number(item.scorta_sicurezza) || 0);
    const parBase = Math.max(1, Number(item.par_stock) || 10);

    const consStag = Math.round(consBase * sCfg.mult * 10) / 10;
    const leadStag = leadBase + sCfg.extraLead;
    const sicStag = Math.ceil(sicBase * (sCfg.mult > 1 ? Math.min(2, sCfg.mult * 0.8) : 1));
    const rop = Math.ceil(consStag * leadStag + sicStag);
    const parStag = Math.max(rop + Math.ceil(consStag * 2), Math.ceil(parBase * (sCfg.mult > 1 ? Math.min(2, sCfg.mult * 0.85) : 1)));
    const qtaRiordino = Math.max(1, Math.ceil(parStag - giac));
    const autonomiaGg = consStag > 0 ? Math.round((giac / consStag) * 10) / 10 : 99;

    let stato = 'OK';
    if (giac <= rop) stato = 'CRITICO';
    else if (giac <= Math.ceil(rop * 1.25)) stato = 'ATTENZIONE';

    return { giac, consStag, leadStag, sicStag, rop, parStag, qtaRiordino, autonomiaGg, stato };
  }

  function getScortaFiliera(fornitore) {
    const f = String(fornitore || '');
    if (/^\[PROPRIA\]|produzione propria|tenuta mezzana/i.test(f)) return 'PROPRIA';
    if (/^\[CE\]|bollo ce|certificat.*asl|macelleria/i.test(f)) return 'CE';
    return 'STD';
  }

  function cleanFornitoreLabel(fornitore) {
    return String(fornitore || '').replace(/^\[(PROPRIA|CE)\]\s*/i, '').trim();
  }

  function renderMagazzinoScorte() {
    const all = (state.resortData && state.resortData.scorte) || [];
    const sCfg = getSeasonConfig();
    const repFilter = $('scorte-filter-reparto') ? $('scorte-filter-reparto').value : 'TUTTI';
    const statoFilter = $('scorte-filter-stato') ? $('scorte-filter-stato').value : 'TUTTI';
    const q = ($('scorte-search') ? $('scorte-search').value : '').trim().toLowerCase();

    const enriched = all.map((item) => ({ item, m: calcScortaMetrics(item, sCfg), filiera: getScortaFiliera(item.fornitore_abituale) }));
    const criticiCount = enriched.filter((x) => x.m.stato === 'CRITICO').length;
    const fefoCount = enriched.filter((x) => x.item.deperibile).length;
    const valoreTot = enriched.reduce((sum, x) => sum + x.m.giac * (Number(x.item.costo_unitario) || 0), 0);

    // Calcolo KPI % Filiera Propria Agriturismo (L. 96/2006) sui reparti Food & Beverage
    const fbItems = enriched.filter((x) => x.item.reparto === 'Cucina & F&B' || x.item.reparto === 'Bar & Colazioni');
    const propriaCount = fbItems.filter((x) => x.filiera === 'PROPRIA').length;
    const propriaPct = fbItems.length ? Math.round((propriaCount / fbItems.length) * 100) : 0;

    if ($('scorte-kpis')) {
      const agriKpiHtml = propriaCount > 0
        ? `<div class="kpi" style="border-color:#84cc16;background:#f7fee7;"><div class="kpi-label">🌾 Filiera Propria (Km 0)</div><div class="kpi-val" style="color:#365314;">${propriaPct}%</div><div class="kpi-sub">${propriaCount}/${fbItems.length} materie prime F&amp;B proprie (L. 96/2006)</div></div>`
        : '';
      $('scorte-kpis').innerHTML = `
        <div class="kpi"><div class="kpi-label">Articoli in Magazzino</div><div class="kpi-val">${all.length}</div><div class="kpi-sub">${esc(sCfg.label)} (${sCfg.mult}×)</div></div>
        ${agriKpiHtml}
        <div class="kpi" style="${criticiCount > 0 ? 'border-color:#ef4444;background:#fef2f2;' : ''}"><div class="kpi-label">🔴 Sotto Punto di Riordino</div><div class="kpi-val" style="color:${criticiCount > 0 ? '#b91c1c' : '#15803d'};">${criticiCount}</div><div class="kpi-sub">${criticiCount > 0 ? 'Rischio rottura di stock!' : 'Scorte in sicurezza'}</div></div>
        <div class="kpi"><div class="kpi-label">🥛 Freschi / FEFO (HACCP)</div><div class="kpi-val">${fefoCount}</div><div class="kpi-sub">Controllo scadenze attivo</div></div>
        <div class="kpi"><div class="kpi-label">Valore Stimato Scorte</div><div class="kpi-val">${eur(valoreTot)}</div><div class="kpi-sub">Costo imponibile in giacenza</div></div>
      `;
    }

    const filtered = enriched.filter(({ item, m }) => {
      if (repFilter !== 'TUTTI' && item.reparto !== repFilter) return false;
      if (statoFilter === 'CRITICO' && m.stato !== 'CRITICO') return false;
      if (statoFilter === 'FEFO' && !item.deperibile) return false;
      if (q) {
        const hay = `${item.codice} ${item.nome} ${item.reparto} ${item.fornitore_abituale}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    // Ordina mettendo prima gli articoli critici sotto ROP!
    const rank = { CRITICO: 0, ATTENZIONE: 1, OK: 2 };
    filtered.sort((a, b) => (rank[a.m.stato] - rank[b.m.stato]) || String(a.item.reparto).localeCompare(String(b.item.reparto)) || String(a.item.codice).localeCompare(String(b.item.codice)));

    const tbody = $('scorte-table-body');
    if (!tbody) return;
    if (!all.length) {
      tbody.innerHTML = `
        <tr>
          <td colspan="7" style="text-align:center;padding:22px;color:var(--muted);">
            <div style="font-size:0.95rem;margin-bottom:8px;">📦 Nessun articolo ancora caricato nel magazzino di questa struttura.</div>
            <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
              <button type="button" class="btn btn-primary btn-sm" onclick="document.getElementById('btn-scorte-seed').click()">⚡ Carica 18 Articoli Hotel/Resort</button>
              <button type="button" class="btn btn-sm" style="background:#365314;color:#ecfccb;border:1px solid #84cc16;font-weight:700;" onclick="document.getElementById('btn-scorte-seed-agri').click()">🌾 Carica Dispensa Agriturismo (Tenuta Mezzana)</button>
            </div>
          </td>
        </tr>`;
      return;
    }

    if (!filtered.length) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;color:var(--muted);padding:16px;">Nessun articolo corrisponde ai filtri selezionati.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered.map(({ item, m, filiera }) => {
      const badgeCls = m.stato === 'CRITICO' ? 'badge-danger' : (m.stato === 'ATTENZIONE' ? 'badge-warn' : 'badge-ok');
      const statoLbl = m.stato === 'CRITICO' ? '🔴 RIORDINA' : (m.stato === 'ATTENZIONE' ? '🟡 ATTENZIONE' : '🟢 OK');
      const fefoTag = item.deperibile
        ? `<span class="badge badge-info" style="font-size:0.68rem;margin-left:4px;">🥛 FEFO${item.data_scadenza ? ' ' + esc(item.data_scadenza) : ''}</span>`
        : '';
      const filieraTag = filiera === 'PROPRIA'
        ? `<span class="badge" style="font-size:0.68rem;margin-left:4px;background:#ecfccb;color:#365314;border:1px solid #84cc16;">🌾 Produzione Propria Km 0</span>`
        : (filiera === 'CE'
          ? `<span class="badge" style="font-size:0.68rem;margin-left:4px;background:#e0f2fe;color:#0369a1;border:1px solid #38bdf8;">🥩 Esterno Certificato CE/ASL</span>`
          : '');
      const cleanForn = cleanFornitoreLabel(item.fornitore_abituale) || 'Fornitore generico';
      return `
        <tr style="${m.stato === 'CRITICO' ? 'background:#fff5f5;' : ''}">
          <td>
            <strong>${esc(item.codice || '---')}</strong> · ${esc(item.nome)} ${filieraTag}${fefoTag}
            <div style="font-size:0.74rem;color:var(--muted);">${esc(cleanForn)} · ${eur(item.costo_unitario)} / ${esc(item.unita)} (IVA ${item.aliquota_iva}%)</div>
          </td>
          <td><span style="font-size:0.78rem;font-weight:600;">${esc(item.reparto)}</span></td>
          <td>
            <div style="display:flex;align-items:center;gap:4px;">
              <button type="button" class="btn btn-outline btn-sm" style="padding:2px 7px;" data-scorta-mov="${item.id}" data-delta="-1" title="Scarico 1 unità al reparto">−</button>
              <strong style="min-width:52px;text-align:center;">${m.giac} ${esc(item.unita)}</strong>
              <button type="button" class="btn btn-outline btn-sm" style="padding:2px 7px;" data-scorta-mov="${item.id}" data-delta="5" title="${filiera === 'PROPRIA' ? 'Conferimento interno +5 unità dai campi/orto (senza fattura)' : 'Carico rapido +5 unità'}">+5</button>
            </div>
            <div style="font-size:0.72rem;color:var(--muted);margin-top:2px;">Autonomia: <strong>${m.autonomiaGg} gg</strong></div>
          </td>
          <td style="font-size:0.8rem;">
            <strong>${m.consStag}</strong> ${esc(item.unita)}/gg
            <div style="font-size:0.72rem;color:var(--muted);">Consegna: ${m.leadStag} gg · Sic.: ${m.sicStag}</div>
          </td>
          <td style="font-size:0.8rem;">
            ROP: <strong style="color:${m.stato === 'CRITICO' ? '#b91c1c' : 'var(--primary)'};">${m.rop} ${esc(item.unita)}</strong>
            <div style="font-size:0.72rem;color:var(--muted);">Par Stock: ${m.parStag} ${esc(item.unita)}</div>
          </td>
          <td><span class="badge ${badgeCls}">${statoLbl}</span></td>
          <td>
            <div style="display:flex;gap:4px;flex-wrap:wrap;">
              <button type="button" class="btn ${m.stato === 'CRITICO' ? 'btn-primary' : 'btn-outline'} btn-sm" data-scorta-order="${item.id}" title="${filiera === 'PROPRIA' ? 'Conferimento interno o ordine straordinario' : 'Precompila ordine Economato fino al Par Stock'}">${filiera === 'PROPRIA' ? '🌾' : '🛒'} +${m.qtaRiordino}</button>
              <button type="button" class="btn btn-outline btn-sm" data-scorta-edit="${item.id}" title="Modifica parametri ROP / Par Stock">✏️</button>
              <button type="button" class="btn btn-danger btn-sm" data-scorta-del="${item.id}" title="Elimina articolo">🗑️</button>
            </div>
          </td>
        </tr>`;
    }).join('');
  }

  function precompileRdaFromScorta(item) {
    const filiera = getScortaFiliera(item.fornitore_abituale);
    const sCfg = getSeasonConfig();
    const m = calcScortaMetrics(item, sCfg);
    const qty = m.qtaRiordino;
    const imp = Math.round(qty * (Number(item.costo_unitario) || 0) * 100) / 100;

    if ($('rda-data') && !$('rda-data').value) $('rda-data').value = todayISO(0);
    if ($('rda-reparto')) $('rda-reparto').value = item.reparto || 'Cucina & F&B';
    if ($('rda-fornitore')) $('rda-fornitore').value = cleanFornitoreLabel(item.fornitore_abituale) || 'Fornitore Resort S.r.l.';
    if ($('rda-desc')) $('rda-desc').value = `${filiera === 'PROPRIA' ? 'Conferimento / Acquisto integrativo' : 'Riordino'} ${item.codice ? '[' + item.codice + '] ' : ''}${item.nome} — Q.tà ${qty} ${item.unita} (${sCfg.label}, Par Stock ${m.parStag})`;
    if ($('rda-imponibile')) $('rda-imponibile').value = imp > 0 ? imp.toFixed(2) : '10.00';
    if ($('rda-iva')) $('rda-iva').value = String([4, 10, 22].includes(Number(item.aliquota_iva)) ? item.aliquota_iva : 10);
    if ($('rda-scorta-id')) $('rda-scorta-id').value = String(item.id);
    if ($('rda-scorta-qty')) $('rda-scorta-qty').value = String(qty);
    if ($('rda-auto-carico')) $('rda-auto-carico').checked = true;
    if ($('rda-scorta-label')) $('rda-scorta-label').textContent = `📥 Carica automaticamente +${qty} ${item.unita} di "${item.nome}" in magazzino alla conferma`;
    if ($('rda-scorta-banner')) $('rda-scorta-banner').classList.remove('hidden');

    updateRdaPreview();
    const formEl = $('form-rda');
    if (formEl) formEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    toast(
      filiera === 'PROPRIA'
        ? `🌾 Articolo di Produzione Propria (Km 0): per il conferimento interno dai campi usa "+5" (senza fattura passiva), oppure conferma l'ordine qui sotto se acquisti da terzi.`
        : `Ordine precompilato per ${qty} ${item.unita} (${eur(imp)} + IVA ${item.aliquota_iva}%). Conferma per inviare a ContaScuola!`,
      'ok'
    );
  }

  function clearRdaScortaLink() {
    if ($('rda-scorta-id')) $('rda-scorta-id').value = '';
    if ($('rda-scorta-qty')) $('rda-scorta-qty').value = '';
    if ($('rda-scorta-banner')) $('rda-scorta-banner').classList.add('hidden');
  }

  function openScortaModal(item) {
    const isEdit = Boolean(item && item.id);
    const it = item || {
      codice: '', reparto: 'Cucina & F&B', nome: '', unita: 'pz',
      giacenza: 10, consumo_giornaliero: 2, lead_time_gg: 2, scorta_sicurezza: 3, par_stock: 15,
      costo_unitario: 10, aliquota_iva: 10, fornitore_abituale: '', deperibile: false, data_scadenza: ''
    };
    const curFiliera = getScortaFiliera(it.fornitore_abituale);
    const cleanForn = cleanFornitoreLabel(it.fornitore_abituale);
    openModal(
      isEdit ? `✏️ Modifica Articolo Magazzino (${it.codice || it.nome})` : '➕ Nuovo Articolo Magazzino & Punto di Riordino',
      `
        <form id="m-form-scorta">
          <div class="form-grid">
            <div class="field"><label>Codice</label><input id="ms-codice" type="text" value="${esc(it.codice)}" placeholder="Es. AG-08" /></div>
            <div class="field"><label>Reparto</label>
              <select id="ms-reparto">
                ${['Cucina & F&B', 'Bar & Colazioni', 'Housekeeping & Lavanderia', 'Spa & Benessere', 'Manutenzione & Utenze'].map((r) => `<option value="${r}" ${it.reparto === r ? 'selected' : ''}>${r}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="form-grid">
            <div class="field"><label>Descrizione Articolo *</label><input id="ms-nome" type="text" value="${esc(it.nome)}" required placeholder="Es. Grano duro Senatore Cappelli / Carne certificata CE" /></div>
            <div class="field"><label>Unità di misura</label><input id="ms-unita" type="text" value="${esc(it.unita)}" placeholder="kg, lt, cassette..." /></div>
          </div>
          <div class="form-grid">
            <div class="field"><label>Origine / Filiera Agrituristica</label>
              <select id="ms-filiera">
                <option value="STD" ${curFiliera === 'STD' ? 'selected' : ''}>📦 Fornitore Esterno Standard</option>
                <option value="PROPRIA" ${curFiliera === 'PROPRIA' ? 'selected' : ''}>🌾 Produzione Propria Azienda Agricola (Km 0 — no fattura)</option>
                <option value="CE" ${curFiliera === 'CE' ? 'selected' : ''}>🥩 Fornitore Esterno Certificato CE / ASL (es. Carni — con fattura)</option>
              </select>
            </div>
            <div class="field"><label>Fornitore / Provenienza</label><input id="ms-forn" type="text" value="${esc(cleanForn)}" placeholder="Es. Azienda Agricola Tenuta Mezzana / Macelleria CE" /></div>
          </div>
          <div class="form-grid">
            <div class="field"><label>Giacenza attuale</label><input id="ms-giac" type="number" step="0.5" min="0" value="${it.giacenza}" required /></div>
            <div class="field"><label>Consumo medio / giorno (1×)</label><input id="ms-cons" type="number" step="0.1" min="0.1" value="${it.consumo_giornaliero}" required /></div>
          </div>
          <div class="form-grid">
            <div class="field"><label>Lead Time consegna (giorni)</label><input id="ms-lead" type="number" min="1" max="30" value="${it.lead_time_gg}" required /></div>
            <div class="field"><label>Scorta di Sicurezza</label><input id="ms-sic" type="number" step="0.5" min="0" value="${it.scorta_sicurezza}" required /></div>
          </div>
          <div class="form-grid">
            <div class="field"><label>Par Stock (Scorta Obiettivo)</label><input id="ms-par" type="number" step="1" min="1" value="${it.par_stock}" required /></div>
            <div class="field"><label>Costo Unitario (€ imponibile)</label><input id="ms-costo" type="number" step="0.01" min="0" value="${it.costo_unitario}" required /></div>
          </div>
          <div class="form-grid">
            <div class="field"><label>Aliquota IVA (%)</label>
              <select id="ms-iva">
                <option value="4" ${Number(it.aliquota_iva) === 4 ? 'selected' : ''}>4% (Beni prima necessità)</option>
                <option value="10" ${Number(it.aliquota_iva) === 10 ? 'selected' : ''}>10% (Alimentari / Servizi)</option>
                <option value="22" ${Number(it.aliquota_iva) === 22 ? 'selected' : ''}>22% (Aliquota ordinaria)</option>
              </select>
            </div>
            <div class="field"><label>Data scadenza lotto (opz.)</label><input id="ms-scad" type="date" value="${esc(it.data_scadenza || '')}" /></div>
          </div>
          <div class="field" style="display:flex;align-items:center;gap:8px;padding-top:4px;">
            <input id="ms-dep" type="checkbox" ${it.deperibile ? 'checked' : ''} />
            <label for="ms-dep" style="margin:0;cursor:pointer;">🥛 Articolo deperibile (regola FEFO / HACCP)</label>
          </div>
          <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px;">
            <button type="button" class="btn btn-outline" onclick="document.getElementById('modal-close').click()">Annulla</button>
            <button type="submit" class="btn btn-primary">💾 Salva Articolo</button>
          </div>
        </form>
      `
    );

    $('m-form-scorta').onsubmit = async (e) => {
      e.preventDefault();
      try {
        const fil = $('ms-filiera').value;
        const rawForn = cleanFornitoreLabel($('ms-forn').value);
        const storedForn = fil === 'PROPRIA'
          ? `[PROPRIA] ${rawForn || 'Azienda Agricola Propria (Km 0)'}`
          : (fil === 'CE' ? `[CE] ${rawForn || 'Fornitore Locale Certificato CE / ASL'}` : rawForn);
        const res = await api('scorte_save', {
          resort_id: state.activeResort.id,
          item: {
            id: isEdit ? item.id : undefined,
            codice: $('ms-codice').value,
            reparto: $('ms-reparto').value,
            nome: $('ms-nome').value,
            unita: $('ms-unita').value,
            giacenza: Number($('ms-giac').value),
            consumo_giornaliero: Number($('ms-cons').value),
            lead_time_gg: Number($('ms-lead').value),
            scorta_sicurezza: Number($('ms-sic').value),
            par_stock: Number($('ms-par').value),
            costo_unitario: Number($('ms-costo').value),
            aliquota_iva: Number($('ms-iva').value),
            fornitore_abituale: storedForn,
            deperibile: $('ms-dep').checked,
            data_scadenza: $('ms-scad').value
          }
        });
        if (res.migration_needed) {
          toast('Esegui prima schema_magazzino_pms.sql in Supabase SQL Editor.', 'err');
          return;
        }
        state.resortData.scorte = res.scorte || [];
        closeModal();
        renderMagazzinoScorte();
        toast(isEdit ? 'Articolo magazzino aggiornato!' : 'Nuovo articolo aggiunto al magazzino!', 'ok');
      } catch (err) {
        toast(err.message, 'err');
      }
    };
  }

  function exportScorteCsv() {
    const all = (state.resortData && state.resortData.scorte) || [];
    if (!all.length) { toast('Nessuna scorta da esportare.', 'err'); return; }
    const sCfg = getSeasonConfig();
    const header = ['Codice', 'Reparto', 'Articolo', 'Unita', 'Giacenza', 'Consumo_gg_Stagione', 'Lead_Time_gg', 'Punto_Riordino_ROP', 'Par_Stock', 'Stato', 'Qta_Riordino', 'Costo_Unitario', 'IVA_%', 'Fornitore', 'FEFO_Deperibile', 'Scadenza'];
    const rows = all.map((it) => {
      const m = calcScortaMetrics(it, sCfg);
      return [it.codice, it.reparto, it.nome, it.unita, m.giac, m.consStag, m.leadStag, m.rop, m.parStag, m.stato, m.qtaRiordino, it.costo_unitario, it.aliquota_iva, it.fornitore_abituale, it.deperibile ? 'SI' : 'NO', it.data_scadenza || ''];
    });
    const csv = '\uFEFF' + [header, ...rows].map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(';')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `scorte_rop_${(state.activeResort?.slug || 'resort')}_${sCfg.key}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast('CSV Scorte & Punto di Riordino esportato!', 'ok');
  }

  function renderEconomato() {
    if (!$('rda-data').value) $('rda-data').value = todayISO(0);
    renderMagazzinoScorte();
    const list = state.resortData.richieste_acquisto || [];
    $('rda-table-body').innerHTML = list.length
      ? list.map((x) => {
          const sent = x.stato === 'Inviata a ContaScuola';
          return `
            <tr>
              <td><strong>${esc(x.codice_rda)}</strong></td>
              <td>${esc(x.data_richiesta)}</td>
              <td><strong>${esc(x.fornitore)}</strong><div style="font-size:0.75rem;color:var(--muted);">${esc(x.reparto)} · ${esc(x.descrizione)}</div></td>
              <td>${eur(x.imponibile)} + IVA ${x.aliquota_iva}% (${eur(x.iva)})</td>
              <td><strong>${eur(x.totale)}</strong></td>
              <td><span class="badge ${sent ? 'badge-ok' : 'badge-warn'}">${esc(x.stato)}</span>${x.numero_fattura_passiva ? `<div style="font-size:0.72rem;color:var(--muted);">${esc(x.numero_fattura_passiva)}</div>` : ''}</td>
              <td>${sent ? '✅' : `<button class="btn btn-primary btn-sm" data-send-rda="${x.id}">📤 Invia</button>`}</td>
            </tr>`;
        }).join('')
      : '<tr><td colspan="7" style="text-align:center;color:var(--muted);padding:16px;">Nessuna richiesta di acquisto ancora registrata.</td></tr>';
  }

  function updateRdaPreview() {
    const imp = Number($('rda-imponibile').value) || 0;
    const aliq = Number($('rda-iva').value) || 10;
    const iva = Math.round(imp * aliq) / 100;
    const tot = imp + iva;
    $('rda-preview').innerHTML = `Imponibile: <strong>${eur(imp)}</strong> · IVA ${aliq}%: <strong>${eur(iva)}</strong> · Totale Fattura Passiva: <strong>${eur(tot)}</strong>`;
  }

  // ---- TAB 7: CONFIGURAZIONE RESORT IN-APP ----
  function renderConfigTab() {
    const r = state.activeResort;
    if (!r) return;
    $('cfg-url-booking-preview').textContent = buildShareUrl(r.slug, 'booking');
    $('cfg-nome').value = r.nome || '';
    $('cfg-slug').value = r.slug || '';
    $('cfg-tipologia').value = r.tipologia || 'Eco-Resort';
    $('cfg-categoria').value = r.categoria || '4★';
    $('cfg-emoji').value = r.logo_emoji || '🌿';
    $('cfg-colore1').value = r.colore_primario || '#0f766e';
    $('cfg-colore2').value = r.colore_accento || '#d97706';
    $('cfg-comune').value = r.comune || '';
    $('cfg-questura').value = r.questura || '';
    $('cfg-regione').value = r.regione_default || '';
    $('cfg-piva').value = r.p_iva || '';
    $('cfg-tassa').value = r.imposta_soggiorno ?? 2;
    $('cfg-trattamento').value = r.trattamento_base || 'B&B';
    $('cfg-cs-classe').value = r.contascuola_classe || r.codice_classe || '';
    $('cfg-cs-studente').value = r.contascuola_studente || r.owner_studente || '';
    $('cfg-desc').value = r.descrizione || '';
    $('cfg-pubblico').checked = r.pubblico_in_vetrina !== false;
    $('cfg-codice-invito').textContent = r.codice_invito || '---';

    const membri = Array.isArray(r.membri) ? r.membri : [r.owner_studente];
    $('cfg-membri-list').innerHTML = membri.map((m) => `
      <span class="badge badge-info" style="font-size:0.84rem;padding:5px 10px;">
        👤 ${esc(m)} ${m === r.owner_studente ? '(Fondatore)' : `<button type="button" style="border:none;background:none;cursor:pointer;font-weight:800;color:#b91c1c;" data-rem-membro="${esc(m)}">×</button>`}
      </span>
    `).join('');

    // Camere Editor
    const cams = Array.isArray(r.camere) ? r.camere : [];
    $('cfg-camere-editor').innerHTML = `
      <div class="table-wrap">
        <table>
          <thead><tr><th>Numero</th><th>Tipologia</th><th>Posti</th><th>Tariffa/Notte</th><th>Descrizione</th><th>Azioni</th></tr></thead>
          <tbody>
            ${cams.map((c, idx) => `
              <tr>
                <td><strong>${esc(c.numero)}</strong></td>
                <td>${esc(c.tipologia)}</td>
                <td>${c.posti || 2}</td>
                <td><strong>${eur(c.tariffa)}</strong></td>
                <td>${esc(c.descrizione || '')}</td>
                <td>
                  <button type="button" class="btn btn-outline btn-sm" data-edit-cam="${idx}">✏️</button>
                  <button type="button" class="btn btn-danger btn-sm" data-del-cam="${idx}">🗑️</button>
                </td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>`;

    // Menu Editor (con Modifica & Food Cost)
    const menu = Array.isArray(r.menu_ristorante) ? r.menu_ristorante : [];
    $('cfg-menu-editor').innerHTML = `
      <div class="table-wrap">
        <table>
          <thead><tr><th>Categoria</th><th>Piatto / Bevanda</th><th>Allergeni</th><th>Prezzo</th><th>Food Cost</th><th>Azioni</th></tr></thead>
          <tbody>
            ${menu.map((m, idx) => {
              const fc = calcDishFoodCost(m);
              const fcHtml = fc.hasIngredients
                ? `<span class="badge ${fc.fcPct <= 30 ? 'badge-ok' : (fc.fcPct <= 38 ? 'badge-warn' : 'badge-danger')}">${eur(fc.foodCost)} (${fc.fcPct}%)</span>`
                : '<span style="font-size:0.74rem;color:var(--muted);">Non calcolato</span>';
              return `
              <tr>
                <td>${esc(m.cat)}</td>
                <td><strong>${esc(m.nome)}</strong><div style="font-size:0.75rem;color:var(--muted);">${esc(m.desc || '')}</div></td>
                <td>${esc(m.allergeni || 'Nessuno')}</td>
                <td><strong>${Number(m.prezzo) > 0 ? eur(m.prezzo) : 'Incluso'}</strong></td>
                <td>${fcHtml}</td>
                <td style="white-space:nowrap;">
                  <button type="button" class="btn btn-outline btn-sm" data-fc-menu="${idx}" title="Calcola Food Cost">🥗</button>
                  <button type="button" class="btn btn-outline btn-sm" data-edit-menu="${idx}" title="Modifica Piatto">✏️</button>
                  <button type="button" class="btn btn-danger btn-sm" data-del-menu="${idx}" title="Elimina">🗑️</button>
                </td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>`;

    // Spa Editor (con Modifica)
    const spa = Array.isArray(r.catalogo_spa) ? r.catalogo_spa : [];
    $('cfg-spa-editor').innerHTML = `
      <div class="table-wrap">
        <table>
          <thead><tr><th>Categoria</th><th>Trattamento</th><th>Durata</th><th>Prezzo</th><th>Azioni</th></tr></thead>
          <tbody>
            ${spa.map((s, idx) => `
              <tr>
                <td>${esc(s.cat)}</td>
                <td><strong>${esc(s.nome)}</strong><div style="font-size:0.75rem;color:var(--muted);">${esc(s.desc || '')}</div></td>
                <td>${esc(s.durata || '-')}</td>
                <td><strong>${Number(s.prezzo) > 0 ? eur(s.prezzo) : 'Incluso'}</strong></td>
                <td style="white-space:nowrap;">
                  <button type="button" class="btn btn-outline btn-sm" data-edit-spa="${idx}" title="Modifica Trattamento">✏️</button>
                  <button type="button" class="btn btn-danger btn-sm" data-del-spa="${idx}" title="Elimina">🗑️</button>
                </td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>`;

    // Servizi Extra & Esperienze Editor
    const servizi = getRealServizi(r);
    const srvBox = $('cfg-servizi-editor');
    if (srvBox) {
      srvBox.innerHTML = servizi.length ? `
        <div class="table-wrap">
          <table>
            <thead><tr><th>Categoria</th><th>Servizio / Esperienza</th><th>Tipo Addebito</th><th>Prezzo</th><th>Azioni</th></tr></thead>
            <tbody>
              ${servizi.map((sv, idx) => `
                <tr>
                  <td><span class="badge badge-neutral">${esc(sv.cat || 'Extra')}</span></td>
                  <td><strong>${esc(sv.descrizione)}</strong></td>
                  <td>${esc(sv.tipoAddebito || 'Una tantum')}</td>
                  <td><strong>${Number(sv.prezzo) > 0 ? eur(sv.prezzo) : 'Incluso'}</strong></td>
                  <td style="white-space:nowrap;">
                    <button type="button" class="btn btn-outline btn-sm" data-edit-srv="${idx}" title="Modifica Servizio">✏️</button>
                    <button type="button" class="btn btn-danger btn-sm" data-del-srv="${idx}" title="Elimina">🗑️</button>
                  </td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>` : '<div style="color:var(--muted);font-size:0.84rem;">Nessun servizio extra configurato. Clicca "+ Aggiungi Servizio" per inserire esperienze (es. Degustazione olio/vino, Transfer, E-Bike, Lido).</div>';
    }

    // Studio Video Promo Google Flow (Veo 3.1)
    renderGoogleFlowStudio();
  }

  function buildGoogleFlowPrompts(resort, ratio, styleKey, lang) {
    const nome = resort.nome || 'Eco-Resort';
    const tipo = resort.tipologia || 'Eco-Resort';
    const comune = resort.comune || 'Salento, Italia';
    const topRoom = (resort.camere && resort.camere[0]) ? resort.camere[0].tipologia : 'Suite Panoramica';
    const topDishes = (resort.menu_ristorante || []).filter((m) => Number(m.prezzo) > 0).slice(0, 2).map((m) => m.nome).join(' & ') || 'piatti tipici locali';
    const topSpa = (resort.catalogo_spa && resort.catalogo_spa[0]) ? resort.catalogo_spa[0].nome : 'percorso benessere';
    const topExtra = getRealServizi(resort).slice(0, 2).map((s) => s.descrizione).join(', ') || 'esperienze nel territorio';

    const styleMap = {
      en: {
        luxury: 'cinematic luxury hospitality commercial, golden hour warm lighting, slow smooth gimbal camera movement, shallow depth of field, 4K film grain, subtle ambient acoustic music',
        eco: 'authentic sustainable eco-tourism documentary style, crisp natural sunlight, gentle breeze through olive trees, organic textures, serene nature sounds and soft acoustic guitar',
        food: 'mouth-watering Italian culinary commercial, macro slow-motion food cinematography, warm Mediterranean sunset light, clinking glasses, lively authentic restaurant ambiance',
        family: 'vibrant joyful travel commercial, bright sunny Mediterranean colors, dynamic sweeping aerial and tracking shots, smiling guests, uplifting acoustic soundtrack'
      },
      it: {
        luxury: 'spot cinematografico hospitality di lusso, luce calda del tramonto (golden hour), movimento fluido di camera su gimbal, profondità di campo ridotta, musica d\'ambiente elegante',
        eco: 'stile documentario eco-sostenibile autentico, luce naturale limpida, brezza tra gli ulivi, materiali naturali, suoni della natura e chitarra acustica rilassante',
        food: 'spot enogastronomico italiano cinematografico, riprese macro slow-motion dei piatti, luce calda mediterranea, brindisi al tramonto, atmosfera autentica da ristorante tipico',
        family: 'spot turistico luminoso ed emozionale, colori solari mediterranei, riprese aeree con drone e carrellate dinamiche, ospiti sorridenti, colonna sonora acustica positiva'
      }
    };
    const st = (styleMap[lang] || styleMap.en)[styleKey] || styleMap.en.luxury;
    const fmtStr = ratio === '9:16'
      ? (lang === 'it' ? 'Formato verticale 9:16 per Reel/TikTok.' : 'Vertical 9:16 aspect ratio framed for Instagram Reels and TikTok.')
      : (lang === 'it' ? 'Formato panoramico 16:9 widescreen per sito web e YouTube.' : 'Widescreen 16:9 cinematic aspect ratio.');

    if (lang === 'it') {
      return [
        {
          id: 'flow_s1',
          titolo: 'Scena 1 — Esterni, Atmosfera & Arrivo',
          prompt: `Ripresa aerea lenta con drone che scende sull'ingresso di "${nome}", un elegante ${tipo} a ${comune}. Giardini curati, architettura tipica del territorio e ospiti accolti con un sorriso al tramonto. ${st}. ${fmtStr} Audio: suoni naturali leggeri e musica acustica mediterranea.`
        },
        {
          id: 'flow_s2',
          titolo: 'Scena 2 — Suite, Spa & Esperienze',
          prompt: `Carrellata fluida all'interno della camera "${topRoom}" di "${nome}" a ${comune}, con tende leggere mosse dal vento e luce naturale, seguita da una scena rilassante dedicata a "${topSpa}" e alle esperienze esclusive (${topExtra}). ${st}. ${fmtStr} Audio: acqua che scorre dolcemente e melodia rilassante.`
        },
        {
          id: 'flow_s3',
          titolo: 'Scena 3 — Ristorante & Piatti Tipici',
          prompt: `Ripresa ravvicinata cinematografica al ristorante di "${nome}" (${comune}): uno chef impiatta con cura "${topDishes}" con un filo d'olio extravergine d'oliva, servito su una terrazza panoramica al tramonto con calici di vino locale. ${st}. ${fmtStr} Audio: tintinnio leggero di calici e sottofondo caldo.`
        }
      ];
    }

    return [
      {
        id: 'flow_s1',
        titolo: 'Scena 1 — Esterni, Atmosfera & Arrivo',
        prompt: `Slow sweeping aerial drone shot descending toward the entrance of "${nome}", an authentic Italian ${tipo} located in ${comune}. Sunlit local architecture, manicured Mediterranean gardens, welcoming staff greeting arriving guests at golden hour. ${st}. ${fmtStr} Native audio: gentle Mediterranean breeze and soft acoustic underscore.`
      },
      {
        id: 'flow_s2',
        titolo: 'Scena 2 — Suite, Spa & Esperienze',
        prompt: `Smooth tracking shot gliding through the "${topRoom}" suite at "${nome}" in ${comune}, sheer curtains swaying in warm sunlight, transitioning into a serene wellness moment featuring "${topSpa}" and curated guest experiences (${topExtra}). ${st}. ${fmtStr} Native audio: tranquil spa water ambience and warm melodic strings.`
      },
      {
        id: 'flow_s3',
        titolo: 'Scena 3 — Ristorante & Piatti Tipici',
        prompt: `Close-up cinematic culinary shot inside the restaurant of "${nome}" (${comune}): an Italian chef artfully plating "${topDishes}" with a glistening drizzle of extra-virgin olive oil, served on a panoramic sunset terrace with local wine glasses. ${st}. ${fmtStr} Native audio: gentle clinking glasses and warm Italian acoustic music.`
      }
    ];
  }

  function renderGoogleFlowStudio() {
    const r = state.activeResort;
    const wrap = $('flow-prompts-wrap');
    if (!r || !wrap) return;
    const ratio = $('flow-ratio') ? $('flow-ratio').value : '16:9';
    const styleKey = $('flow-style') ? $('flow-style').value : 'luxury';
    const lang = $('flow-lang') ? $('flow-lang').value : 'en';
    const scenes = buildGoogleFlowPrompts(r, ratio, styleKey, lang);

    wrap.innerHTML = scenes.map((sc) => `
      <div style="border:1px solid var(--border);border-radius:12px;padding:12px;background:#f8fafc;display:flex;flex-direction:column;gap:8px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
          <strong style="font-size:0.86rem;color:var(--brand);">${esc(sc.titolo)}</strong>
          <span class="badge badge-info">${esc(ratio)}</span>
        </div>
        <textarea id="${esc(sc.id)}" rows="5" style="width:100%;padding:8px;border:1px solid #cbd5e1;border-radius:8px;font-size:0.79rem;line-height:1.4;font-family:inherit;resize:vertical;">${esc(sc.prompt)}</textarea>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button type="button" class="btn btn-outline btn-sm" data-flow-copy="${esc(sc.id)}">📋 Copia Prompt</button>
          <button type="button" class="btn btn-primary btn-sm" data-flow-open="${esc(sc.id)}" style="flex:1;">🎬 Copia &amp; Apri Google Flow ↗</button>
        </div>
      </div>`).join('');

    const promoUrl = getPromoVideoUrl(r);
    if ($('cfg-promo-video-url')) $('cfg-promo-video-url').value = promoUrl;
    if ($('cfg-promo-video-preview')) {
      $('cfg-promo-video-preview').innerHTML = promoUrl
        ? `<div style="max-width:560px;">${renderPromoVideoEmbed(promoUrl, r.nome + ' — Video Promo')}</div>`
        : '';
    }
  }

  async function saveResortPatch(patch, okMsg = 'Modifiche salvate!') {
    const r = state.activeResort;
    try {
      const res = await api('update_resort_config', { resort_id: r.id, patch });
      state.activeResort = res.resort;
      toast(okMsg, 'ok');
      renderPmsAll();
    } catch (err) {
      toast(err.message, 'err');
    }
  }

  function openCameraEditorModal(editIdx = -1) {
    const cams = [...(state.activeResort.camere || [])];
    const c = editIdx >= 0 ? cams[editIdx] : { id: 'C-' + Date.now(), numero: String(100 + cams.length + 1), tipologia: 'Superior', posti: 2, tariffa: 140, stato: 'Disponibile', statoPulizia: 'Pulita', descrizione: '' };
    openModal(`
      <div class="modal-header">
        <h3>${editIdx >= 0 ? '✏️ Modifica Camera' : '➕ Nuova Camera'}</h3>
        <button class="btn btn-outline btn-sm" id="m-close">✕</button>
      </div>
      <form id="m-form-cam">
        <div class="form-grid">
          <div class="field"><label>Numero Camera *</label><input name="numero" required value="${esc(c.numero)}" /></div>
          <div class="field"><label>Tipologia *</label><input name="tipologia" required value="${esc(c.tipologia)}" /></div>
          <div class="field"><label>Posti Letto</label><input name="posti" type="number" min="1" max="10" value="${c.posti || 2}" /></div>
          <div class="field"><label>Tariffa per Notte (€) *</label><input name="tariffa" type="number" step="1" min="1" required value="${c.tariffa}" /></div>
        </div>
        <div class="field"><label>Descrizione per Vetrina</label><input name="descrizione" value="${esc(c.descrizione || '')}" /></div>
        <button type="submit" class="btn btn-primary" style="width:100%;">💾 Salva Camera</button>
      </form>
    `);
    $('m-close').onclick = closeModal;
    $('m-form-cam').onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const updated = {
        ...c,
        numero: String(fd.get('numero')).trim(),
        tipologia: String(fd.get('tipologia')).trim(),
        posti: parseInt(fd.get('posti'), 10) || 2,
        tariffa: Number(fd.get('tariffa')) || 100,
        descrizione: String(fd.get('descrizione') || '').trim()
      };
      if (editIdx >= 0) cams[editIdx] = updated;
      else cams.push(updated);
      closeModal();
      await saveResortPatch({ camere: cams }, 'Elenco camere aggiornato!');
    };
  }

  function openAddMenuModal(editIdx = -1) {
    const menu = [...(state.activeResort.menu_ristorante || [])];
    const m = editIdx >= 0 ? menu[editIdx] : { id: 'M-' + Date.now(), cat: 'Primi Piatti', nome: '', desc: '', allergeni: '', prezzo: 18, ingredienti: [] };
    openModal(`
      <div class="modal-header">
        <h3>${editIdx >= 0 ? '✏️ Modifica Piatto / Bevanda' : '🍽️ Aggiungi Piatto al Menù'}</h3>
        <button class="btn btn-outline btn-sm" id="m-close">✕</button>
      </div>
      <form id="m-form-menu">
        <div class="form-grid">
          <div class="field"><label>Categoria (es. Primi, Colazione, Bar, Senza Glutine)</label><input name="cat" value="${esc(m.cat)}" required /></div>
          <div class="field"><label>Nome Piatto *</label><input name="nome" required value="${esc(m.nome)}" placeholder="Es. Risotto ai Frutti di Mare" /></div>
          <div class="field"><label>Prezzo (€ — 0 se incluso)</label><input name="prezzo" type="number" step="0.50" min="0" value="${m.prezzo ?? 18}" /></div>
          <div class="field"><label>Allergeni (Reg. UE 1169/2011)</label><input name="allergeni" value="${esc(m.allergeni || '')}" placeholder="Es. Glutine, Crostacei" /></div>
        </div>
        <div class="field"><label>Descrizione</label><input name="desc" value="${esc(m.desc || '')}" placeholder="Ingredienti principali e filiera" /></div>
        <button type="submit" class="btn btn-primary" style="width:100%;">💾 ${editIdx >= 0 ? 'Salva Modifiche Piatto' : 'Aggiungi al Menù'}</button>
      </form>
    `);
    $('m-close').onclick = closeModal;
    $('m-form-menu').onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const updated = {
        ...m,
        cat: String(fd.get('cat')).trim(),
        nome: String(fd.get('nome')).trim(),
        desc: String(fd.get('desc') || '').trim(),
        allergeni: String(fd.get('allergeni') || '').trim(),
        prezzo: Number(fd.get('prezzo')) || 0
      };
      if (editIdx >= 0) menu[editIdx] = updated;
      else menu.push(updated);
      closeModal();
      await saveResortPatch({ menu_ristorante: menu }, editIdx >= 0 ? 'Piatto aggiornato!' : 'Piatto aggiunto al menù!');
    };
  }

  function openAddSpaModal(editIdx = -1) {
    const spa = [...(state.activeResort.catalogo_spa || [])];
    const s = editIdx >= 0 ? spa[editIdx] : { id: 'S-' + Date.now(), cat: 'Massaggi', nome: '', durata: '50 min', desc: '', prezzo: 55 };
    openModal(`
      <div class="modal-header">
        <h3>${editIdx >= 0 ? '✏️ Modifica Trattamento Spa' : '💆 Aggiungi Trattamento Spa'}</h3>
        <button class="btn btn-outline btn-sm" id="m-close">✕</button>
      </div>
      <form id="m-form-spa">
        <div class="form-grid">
          <div class="field"><label>Categoria</label><input name="cat" value="${esc(s.cat)}" required /></div>
          <div class="field"><label>Nome Trattamento *</label><input name="nome" required value="${esc(s.nome)}" placeholder="Es. Massaggio Hot Stone" /></div>
          <div class="field"><label>Durata</label><input name="durata" value="${esc(s.durata || '')}" /></div>
          <div class="field"><label>Prezzo (€ — 0 se incluso)</label><input name="prezzo" type="number" step="1" min="0" value="${s.prezzo ?? 55}" /></div>
        </div>
        <div class="field"><label>Descrizione</label><input name="desc" value="${esc(s.desc || '')}" placeholder="Dettaglio esperienza benessere" /></div>
        <button type="submit" class="btn btn-primary" style="width:100%;">💾 ${editIdx >= 0 ? 'Salva Modifiche Trattamento' : 'Aggiungi al Catalogo Spa'}</button>
      </form>
    `);
    $('m-close').onclick = closeModal;
    $('m-form-spa').onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const updated = {
        ...s,
        cat: String(fd.get('cat')).trim(),
        nome: String(fd.get('nome')).trim(),
        durata: String(fd.get('durata') || '').trim(),
        desc: String(fd.get('desc') || '').trim(),
        prezzo: Number(fd.get('prezzo')) || 0
      };
      if (editIdx >= 0) spa[editIdx] = updated;
      else spa.push(updated);
      closeModal();
      await saveResortPatch({ catalogo_spa: spa }, editIdx >= 0 ? 'Trattamento Spa aggiornato!' : 'Trattamento aggiunto al catalogo Spa!');
    };
  }

  function openServizioEditorModal(editIdx = -1) {
    const servizi = getRealServizi(state.activeResort);
    const sv = editIdx >= 0 ? servizi[editIdx] : { id: 'SRV-' + Date.now(), cat: 'Esperienze', descrizione: '', prezzo: 25, tipoAddebito: 'A persona' };
    const tipi = ['Una tantum', 'Al giorno', 'A persona', 'A pacchetto'];
    openModal(`
      <div class="modal-header">
        <h3>${editIdx >= 0 ? '✏️ Modifica Servizio Extra / Esperienza' : '🎯 Nuovo Servizio Extra / Esperienza'}</h3>
        <button class="btn btn-outline btn-sm" id="m-close">✕</button>
      </div>
      <form id="m-form-srv">
        <div class="form-grid">
          <div class="field"><label>Categoria (es. Agriturismo, Esperienze, Trasporti, Lido)</label><input name="cat" value="${esc(sv.cat || 'Esperienze')}" required /></div>
          <div class="field"><label>Descrizione Servizio *</label><input name="descrizione" required value="${esc(sv.descrizione)}" placeholder="Es. Degustazione Olio EVO & Vini in Cantina" /></div>
          <div class="field"><label>Prezzo (€ — 0 se incluso)</label><input name="prezzo" type="number" step="0.50" min="0" value="${sv.prezzo ?? 25}" /></div>
          <div class="field">
            <label>Modalità Addebito</label>
            <select name="tipoAddebito">
              ${tipi.map((t) => `<option value="${esc(t)}" ${sv.tipoAddebito === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}
            </select>
          </div>
        </div>
        <button type="submit" class="btn btn-primary" style="width:100%;">💾 Salva Servizio</button>
      </form>
    `);
    $('m-close').onclick = closeModal;
    $('m-form-srv').onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const updated = {
        ...sv,
        cat: String(fd.get('cat')).trim() || 'Extra',
        descrizione: String(fd.get('descrizione')).trim(),
        prezzo: Number(fd.get('prezzo')) || 0,
        tipoAddebito: String(fd.get('tipoAddebito') || 'Una tantum')
      };
      if (editIdx >= 0) servizi[editIdx] = updated;
      else servizi.push(updated);
      closeModal();
      await saveResortPatch(
        { servizi: buildServiziWithPromo(servizi, getPromoVideoUrl(state.activeResort)) },
        editIdx >= 0 ? 'Servizio aggiornato!' : 'Servizio aggiunto!'
      );
    };
  }

  function openFoodCostModal(menuIdx) {
    const menu = [...(state.activeResort.menu_ristorante || [])];
    const dish = menu[menuIdx];
    if (!dish) return;
    const eff = getEffectiveIngredients(dish);
    const isCustomEmpty = eff.length === 0;
    let ingredienti = eff.length
      ? eff
      : [{ nome: '', qty: 100, unita: 'g', costoUnitario: 0 }];
    let targetPct = 30;

    function renderFcBody() {
      const fc = calcDishFoodCost({ ...dish, ingredienti });
      const prezzoConsigliatoNetto = targetPct > 0 ? fc.foodCost / (targetPct / 100) : 0;
      const prezzoConsigliatoLordo = Math.round(prezzoConsigliatoNetto * 1.10 * 2) / 2; // arrotondato ai 50 cent
      const badgeCls = fc.fcPct <= 30 ? 'badge-ok' : (fc.fcPct <= 38 ? 'badge-warn' : 'badge-danger');
      const giudizio = fc.prezzoLordo <= 0
        ? 'Piatto incluso nel trattamento (controllo costo puro)'
        : (fc.foodCost <= 0
          ? '⚠️ Inserisci gli ingredienti reali e i loro costi, poi premi Ricalcola'
          : (fc.fcPct <= 30 ? '🟢 Ottimale (target ≤ 30%)' : (fc.fcPct <= 38 ? '🟡 Attenzione (31–38%)' : '🔴 Fuori target (> 38%): rivedi dosi o prezzo!')));

      openModal(`
        <div class="modal-header">
          <h3>🥗 Scheda Food Cost & Distinta Base — ${esc(dish.nome)}</h3>
          <button class="btn btn-outline btn-sm" id="m-close">✕</button>
        </div>
        ${isCustomEmpty && fc.foodCost <= 0 ? '<div class="warn-banner" style="padding:8px 12px;margin-bottom:10px;font-size:0.82rem;">📝 <strong>Nuovo piatto senza distinta base:</strong> inserisci ingredienti, quantità e prezzi €/kg (o €/L, €/pz), poi clicca <strong>Ricalcola</strong> per ottenere il Prezzo Consigliato!</div>' : ''}
        <div class="kpi-grid" style="grid-template-columns:repeat(auto-fit,minmax(130px,1fr));margin-bottom:12px;">
          <div class="kpi-card" style="padding:10px 12px;">
            <div class="kpi-label">Costo Porzione</div>
            <div class="kpi-value" style="font-size:1.25rem;">${eur(fc.foodCost)}</div>
          </div>
          <div class="kpi-card" style="padding:10px 12px;">
            <div class="kpi-label">Food Cost %</div>
            <div class="kpi-value" style="font-size:1.25rem;"><span class="badge ${badgeCls}" style="font-size:0.95rem;">${fc.fcPct}%</span></div>
          </div>
          <div class="kpi-card" style="padding:10px 12px;">
            <div class="kpi-label">Margine Netto</div>
            <div class="kpi-value" style="font-size:1.25rem;">${eur(fc.margine)}</div>
          </div>
          <div class="kpi-card" style="padding:10px 12px;">
            <div class="kpi-label">Prezzo Consigliato</div>
            <div class="kpi-value" style="font-size:1.25rem;color:var(--brand);">${fc.foodCost > 0 ? eur(prezzoConsigliatoLordo) : '—'}</div>
          </div>
        </div>
        <div class="info-banner" style="padding:8px 12px;margin-bottom:12px;font-size:0.82rem;">
          Listino attuale: <strong>${eur(fc.prezzoLordo)}</strong> (netto IVA 10%: ${eur(fc.prezzoNetto)}) · ${giudizio}
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:8px;">
          <strong style="font-size:0.88rem;">Distinta Ingredienti (per 1 porzione)</strong>
          <label style="font-size:0.8rem;font-weight:700;">
            Target Food Cost %:
            <input id="fc-target-pct" type="number" min="10" max="60" value="${targetPct}" style="width:62px;padding:4px 6px;border:1px solid #cbd5e1;border-radius:6px;margin-left:4px;" />
          </label>
        </div>
        <div class="table-wrap" style="margin-bottom:10px;">
          <table>
            <thead><tr><th>Ingrediente</th><th>Quantità</th><th>Unità</th><th>Costo €/kg,L,pz</th><th>Subtotale</th><th></th></tr></thead>
            <tbody>
              ${ingredienti.map((ing, i) => `
                <tr>
                  <td><input data-fc-f="nome" data-fc-i="${i}" value="${esc(ing.nome)}" style="width:100%;padding:5px 7px;border:1px solid #cbd5e1;border-radius:6px;" /></td>
                  <td><input data-fc-f="qty" data-fc-i="${i}" type="number" step="0.01" min="0" value="${ing.qty}" style="width:72px;padding:5px 6px;border:1px solid #cbd5e1;border-radius:6px;" /></td>
                  <td>
                    <select data-fc-f="unita" data-fc-i="${i}" style="padding:5px;border:1px solid #cbd5e1;border-radius:6px;">
                      ${['g', 'kg', 'ml', 'L', 'pz'].map((u) => `<option value="${u}" ${ing.unita === u ? 'selected' : ''}>${u}</option>`).join('')}
                    </select>
                  </td>
                  <td><input data-fc-f="costoUnitario" data-fc-i="${i}" type="number" step="0.05" min="0" value="${ing.costoUnitario}" style="width:78px;padding:5px 6px;border:1px solid #cbd5e1;border-radius:6px;" /></td>
                  <td><strong>${eur(calcIngredientCost(ing))}</strong></td>
                  <td><button type="button" class="btn btn-danger btn-sm" data-fc-del="${i}">✕</button></td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px;">
          <button type="button" id="fc-add-row" class="btn btn-outline btn-sm">➕ Aggiungi Ingrediente</button>
          <button type="button" id="fc-recalc" class="btn btn-outline btn-sm">🔄 Ricalcola</button>
          <button type="button" id="fc-print" class="btn btn-outline btn-sm">🖨️ Stampa Scheda Food Cost</button>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" id="fc-save" class="btn btn-primary" style="flex:1;">💾 Salva Scheda Food Cost</button>
          <button type="button" id="fc-save-apply" class="btn btn-accent">💾 Salva & Applica Prezzo (${eur(prezzoConsigliatoLordo)})</button>
        </div>
      `);

      $('m-close').onclick = closeModal;
      const syncInputs = () => {
        const tEl = $('fc-target-pct');
        if (tEl) targetPct = Math.max(10, Math.min(60, Number(tEl.value) || 30));
        document.querySelectorAll('[data-fc-f]').forEach((inp) => {
          const idx = Number(inp.dataset.fcI);
          const field = inp.dataset.fcF;
          if (!ingredienti[idx]) return;
          ingredienti[idx][field] = (field === 'qty' || field === 'costoUnitario') ? (Number(inp.value) || 0) : inp.value;
        });
      };
      $('fc-add-row').onclick = () => {
        syncInputs();
        ingredienti.push({ nome: '', qty: 50, unita: 'g', costoUnitario: 4.00 });
        renderFcBody();
      };
      $('fc-recalc').onclick = () => { syncInputs(); renderFcBody(); };
      document.querySelectorAll('[data-fc-del]').forEach((btn) => {
        btn.onclick = () => {
          syncInputs();
          ingredienti.splice(Number(btn.dataset.fcDel), 1);
          renderFcBody();
        };
      });
      $('fc-print').onclick = () => {
        syncInputs();
        const r = state.activeResort;
        const fcNow = calcDishFoodCost({ ...dish, ingredienti });
        printDocument(`
          <h2>${esc(r.logo_emoji)} ${esc(r.nome)} — SCHEDA RICETTA & FOOD COST</h2>
          <p><strong>Piatto:</strong> ${esc(dish.nome)} (${esc(dish.cat)}) · <strong>Allergeni:</strong> ${esc(dish.allergeni || 'Nessuno')}</p>
          <table>
            <thead><tr><th>Ingrediente</th><th>Quantità</th><th>Costo Unit. (€/kg,L,pz)</th><th style="text-align:right;">Costo Porzione</th></tr></thead>
            <tbody>
              ${ingredienti.map((ing) => `<tr><td>${esc(ing.nome)}</td><td>${ing.qty} ${esc(ing.unita)}</td><td>${eur(ing.costoUnitario)}</td><td style="text-align:right;">${eur(calcIngredientCost(ing))}</td></tr>`).join('')}
            </tbody>
          </table>
          <p><strong>Costo Porzione (Food Cost diretto):</strong> ${eur(fcNow.foodCost)} · <strong>Prezzo Listino (IVA 10% incl.):</strong> ${eur(fcNow.prezzoLordo)} · <strong>Food Cost %:</strong> ${fcNow.fcPct}% · <strong>Margine Netto:</strong> ${eur(fcNow.margine)}</p>
        `);
      };
      const doSave = async (applyPrice) => {
        syncInputs();
        const cleanIngs = ingredienti.filter((x) => String(x.nome || '').trim() !== '');
        const fcFinal = calcDishFoodCost({ ...dish, ingredienti: cleanIngs });
        const consigliato = Math.round((fcFinal.foodCost / (targetPct / 100)) * 1.10 * 2) / 2;
        menu[menuIdx] = {
          ...dish,
          ingredienti: cleanIngs,
          prezzo: applyPrice && consigliato > 0 ? consigliato : dish.prezzo
        };
        closeModal();
        await saveResortPatch(
          { menu_ristorante: menu },
          applyPrice ? `Food Cost salvato e prezzo aggiornato a ${eur(consigliato)}!` : 'Scheda Food Cost salvata!'
        );
      };
      $('fc-save').onclick = () => doSave(false);
      $('fc-save-apply').onclick = () => doSave(true);
    }

    renderFcBody();
  }

  // ---- VIEW 4: VETRINA & BOOKING DI CLASSE ----
  function openBookingDirectory() {
    $('booking-directory-panel').classList.remove('hidden');
    $('booking-detail-panel').classList.add('hidden');
    $('booking-wallet-badge').textContent = `💳 Saldo Wallet: ${eur(state.wallet ? state.wallet.saldo : 1500)}`;
    $('booking-directory-grid').innerHTML = state.vetrinaResorts.length
      ? state.vetrinaResorts.map((r) => renderVetrinaCard(r)).join('')
      : '<div class="info-banner" style="grid-column:1/-1;">Nessuna azienda turistica pubblicata ancora nella tua classe.</div>';
    showView('view-booking');
  }

  function openBookingDetail(resort) {
    state.bookingTargetResort = resort;
    applyTheme(resort.colore_primario || '#0f766e', resort.colore_accento || '#d97706');
    $('booking-directory-panel').classList.add('hidden');
    $('booking-detail-panel').classList.remove('hidden');
    $('bkg-voucher-box').classList.add('hidden');

    $('booking-hero').style.background = `linear-gradient(135deg, ${resort.colore_primario || '#0f766e'}, #0f172a)`;
    $('booking-hero').innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;">
        <div style="display:flex;align-items:center;gap:14px;">
          <div style="font-size:2.6rem;">${esc(resort.logo_emoji || '🏨')}</div>
          <div>
            <h2 style="margin:0;font-size:1.45rem;">${esc(resort.nome)} <span style="font-size:0.9rem;opacity:0.9;">${esc(resort.categoria)}</span></h2>
            <div style="font-size:0.86rem;opacity:0.9;">${esc(resort.tipologia)} · ${esc(resort.comune)} · Trattamento: ${esc(resort.trattamento_base)}</div>
            <p style="margin:6px 0 0;font-size:0.86rem;opacity:0.92;max-width:680px;">${esc(resort.descrizione || '')}</p>
          </div>
        </div>
        <div style="text-align:right;">
          <div class="badge" style="background:rgba(255,255,255,0.2);color:#fff;font-size:0.82rem;">/${esc(resort.slug)}</div>
          <div style="font-size:0.78rem;opacity:0.85;margin-top:6px;">Imposta soggiorno: ${eur(resort.imposta_soggiorno)}/osp/notte</div>
        </div>
      </div>`;

    const videoBox = $('booking-video-box');
    const promoUrl = getPromoVideoUrl(resort);
    if (videoBox) {
      if (promoUrl) {
        videoBox.innerHTML = `
          <div class="card-header" style="margin-bottom:10px;">
            <h3 class="card-title">🎬 Video Promozionale — ${esc(resort.nome)}</h3>
            <span class="badge badge-info">Creato con Google Flow</span>
          </div>
          ${renderPromoVideoEmbed(promoUrl, resort.nome + ' — Video Promozionale')}`;
        videoBox.classList.remove('hidden');
      } else {
        videoBox.innerHTML = '';
        videoBox.classList.add('hidden');
      }
    }

    const cams = Array.isArray(resort.camere) ? resort.camere : [];
    $('booking-rooms-list').innerHTML = cams.map((c) => `
      <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-bottom:1px solid var(--border);gap:10px;">
        <div>
          <strong>Cam. ${esc(c.numero)} — ${esc(c.tipologia)}</strong> (max ${c.posti || 2} ospiti)
          <div style="font-size:0.78rem;color:var(--muted);">${esc(c.descrizione || '')}</div>
        </div>
        <div style="text-align:right;">
          <strong>${eur(c.tariffa)}</strong><div style="font-size:0.72rem;color:var(--muted);">/notte</div>
        </div>
      </div>
    `).join('');

    const menu = (resort.menu_ristorante || []).slice(0, 5).map((m) => `${m.nome} (${Number(m.prezzo) > 0 ? eur(m.prezzo) : 'Incluso'})`).join(' · ');
    const spa = (resort.catalogo_spa || []).slice(0, 4).map((s) => `${s.nome} (${Number(s.prezzo) > 0 ? eur(s.prezzo) : 'Incluso'})`).join(' · ');
    const srvs = getRealServizi(resort).slice(0, 5).map((sv) => `${sv.descrizione} (${Number(sv.prezzo) > 0 ? eur(sv.prezzo) : 'Incluso'})`).join(' · ');
    $('booking-extras-preview').innerHTML = `
      <div><strong>🍽️ Ristorante:</strong> ${esc(menu || 'Su richiesta')}</div>
      <div style="margin-top:5px;"><strong>💆 Spa & Benessere:</strong> ${esc(spa || 'Su richiesta')}</div>
      <div style="margin-top:5px;"><strong>🎯 Servizi Extra & Esperienze:</strong> ${esc(srvs || 'Su richiesta')}</div>`;

    $('bkg-cliente').value = `Ospite ${state.codiceStudente || 'Turista'}`;
    $('bkg-camera').innerHTML = cams.map((c) => `<option value="${esc(c.id)}" data-price="${c.tariffa}">Cam. ${esc(c.numero)} — ${esc(c.tipologia)} (${eur(c.tariffa)}/notte)</option>`).join('');
    $('bkg-in').value = todayISO(1);
    $('bkg-out').value = todayISO(3);
    $('bkg-tratt').value = resort.trattamento_base || 'B&B';
    updateBookingSummary();
    showView('view-booking');
  }

  function updateBookingSummary() {
    const r = state.bookingTargetResort;
    if (!r) return;
    const camId = $('bkg-camera').value;
    const cam = (r.camere || []).find((c) => String(c.id) === String(camId));
    const d1 = new Date($('bkg-in').value);
    const d2 = new Date($('bkg-out').value);
    const notti = Math.round((d2 - d1) / (1000 * 60 * 60 * 24));
    const ospiti = parseInt($('bkg-ospiti').value, 10) || 1;
    if (!cam || notti <= 0) {
      $('bkg-price-summary').innerHTML = '⚠️ Seleziona una data di Check-out successiva al Check-in.';
      return;
    }
    const sogg = notti * (Number(cam.tariffa) || 0);
    const tassa = notti * ospiti * (Number(r.imposta_soggiorno) || 0);
    const saldo = state.wallet ? Number(state.wallet.saldo) : 0;
    $('bkg-price-summary').innerHTML = `
      <strong>${notti} notti</strong> × ${eur(cam.tariffa)} = <strong>${eur(sogg)}</strong> (addebitati subito dal Wallet)<br/>
      Imposta di soggiorno stimata in loco (<em>Esclusa Art. 15</em>): <strong>${eur(tassa)}</strong><br/>
      Tuo saldo Wallet attuale: <strong>${eur(saldo)}</strong> ${saldo < sogg ? '❌ (Insufficiente!)' : '✅'}
    `;
  }

  // ---- VIEW 5: CONSOLE DOCENTE ----
  function openDocentePinModal() {
    if (state.teacherPin) {
      loadDocenteConsole();
      return;
    }
    openModal(`
      <div class="modal-header">
        <h3>🎓 Accesso Console Docente</h3>
        <button class="btn btn-outline btn-sm" id="m-close">✕</button>
      </div>
      <form id="m-form-doc-pin">
        <div class="field">
          <label>Codice Classe da Monitorare</label>
          <input name="classe" required value="${esc(state.codiceClasse || 'DEVITI-3A')}" />
        </div>
        <div class="field">
          <label>PIN Docente</label>
          <input name="pin" type="password" required placeholder="Predefinito: 2026" />
          <small>Puoi cambiare il PIN nelle variabili d'ambiente Vercel impostando <code>DOCENTE_PIN</code>.</small>
        </div>
        <button type="submit" class="btn btn-primary" style="width:100%;">🔓 Apri Console Docente</button>
      </form>
    `);
    $('m-close').onclick = closeModal;
    $('m-form-doc-pin').onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const cls = String(fd.get('classe') || '').trim().toUpperCase();
      const pin = String(fd.get('pin') || '').trim();
      try {
        const res = await api('teacher_overview', { codice_classe: cls, teacher_pin: pin });
        state.teacherPin = pin;
        $('doc-classe-input').value = cls;
        const siglaPart = cls.split('-').pop();
        if ($('doc-pin-sigla') && siglaPart) $('doc-pin-sigla').value = siglaPart;
        state.docenteData = {
          report: res.report || [],
          wallets: res.wallets || [],
          audit_log: res.audit_log || [],
          pins: res.pins || [],
          civica_consegne: res.civica_consegne || [],
          migration_ready: res.migration_ready !== false
        };
        closeModal();
        renderDocenteConsole();
        showView('view-docente');
      } catch (err) {
        toast(err.message, 'err');
      }
    };
  }

  async function loadDocenteConsole() {
    const cls = ($('doc-classe-input').value || state.codiceClasse || 'DEVITI-3A').trim().toUpperCase();
    $('doc-classe-input').value = cls;
    const siglaPart = cls.split('-').pop();
    if ($('doc-pin-sigla') && siglaPart) $('doc-pin-sigla').value = siglaPart;
    try {
      const res = await api('teacher_overview', { codice_classe: cls, teacher_pin: state.teacherPin });
      state.docenteData = {
        report: res.report || [],
        wallets: res.wallets || [],
        audit_log: res.audit_log || [],
        pins: res.pins || [],
        civica_consegne: res.civica_consegne || [],
        migration_ready: res.migration_ready !== false
      };
      renderDocenteConsole();
      showView('view-docente');
    } catch (err) {
      toast(err.message, 'err');
    }
  }

  function getFilteredDocAudit() {
    const rows = state.docenteData.audit_log || [];
    const fStud = $('doc-log-filter-stud')?.value || '';
    const fCat = $('doc-log-filter-cat')?.value || '';
    const fPer = $('doc-log-filter-period')?.value || 'all';
    const now = Date.now();
    const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
    return rows.filter((r) => {
      if (fStud && r.codice_studente !== fStud) return false;
      if (fCat && r.categoria !== fCat) return false;
      if (fPer !== 'all' && r.created_at) {
        const ts = new Date(r.created_at).getTime();
        if (!isNaN(ts)) {
          if (fPer === 'today' && ts < todayStart.getTime()) return false;
          if (fPer === '7d' && ts < now - 7 * 86400000) return false;
          if (fPer === '30d' && ts < now - 30 * 86400000) return false;
        }
      }
      return true;
    });
  }

  function renderDocAuditLog() {
    const tbody = $('doc-audit-body');
    const cnt = $('doc-log-count');
    if (!tbody) return;
    const rows = getFilteredDocAudit();
    if (cnt) cnt.textContent = `${rows.length} eventi`;
    if (!rows.length) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--muted);padding:16px;">Nessuna operazione registrata con i filtri selezionati.</td></tr>';
      return;
    }
    const catBadge = {
      CREA: 'background:#dcfce7;color:#166534;',
      MODIFICA: 'background:#dbeafe;color:#1e40af;',
      ELIMINA: 'background:#fee2e2;color:#991b1b;font-weight:700;',
      DOCENTE: 'background:#f3e8ff;color:#6b21a8;'
    };
    tbody.innerHTML = rows.slice(0, 250).map((r) => {
      const isDel = r.categoria === 'ELIMINA';
      return `
        <tr style="${isDel ? 'background:#fef2f2;' : ''}">
          <td style="white-space:nowrap;font-size:0.78rem;color:var(--muted);">${esc(formatDateTime(r.created_at))}</td>
          <td>${fmtStudHtml(r.codice_studente)}</td>
          <td style="font-size:0.82rem;color:var(--muted);">${esc(r.azienda_nome || '—')}</td>
          <td><span class="badge" style="${catBadge[r.categoria] || ''}">${isDel ? '⚠️ ' : ''}${esc(r.azione)}</span></td>
          <td style="font-size:0.82rem;">${esc(r.descrizione)}</td>
          <td>
            ${r.restorable ? `<button class="btn btn-outline btn-sm" style="border-color:#16a34a;color:#166534;" data-doc-restore-audit="${Number(r.id)}">↩️ Ripristina</button>` : '<span style="color:var(--muted);font-size:0.78rem;">—</span>'}
          </td>
        </tr>`;
    }).join('');
  }

  // ---- LEGENDA LOCALE NOMI DOCENTE (100% GDPR: SOLO localStorage DEL BROWSER) ----
  const DOC_LEGENDA_KEY = 'docente_legenda_nomi_v1';

  function getDocClassCode() {
    return (($('doc-classe-input') && $('doc-classe-input').value) || state.codiceClasse || 'DEVITI-3A').trim().toUpperCase();
  }

  function getAllLocalLegende() {
    try { return JSON.parse(localStorage.getItem(DOC_LEGENDA_KEY) || '{}') || {}; }
    catch (_) { return {}; }
  }

  function getLocalLegendaMap(cls) {
    const key = String(cls || getDocClassCode()).trim().toUpperCase();
    const all = getAllLocalLegende();
    return (all && all[key]) ? all[key] : {};
  }

  function getTotalLocalLegendaCount() {
    const all = getAllLocalLegende();
    return Object.values(all).reduce((sum, m) => sum + (m && typeof m === 'object' ? Object.keys(m).length : 0), 0);
  }

  function getLocalStudName(code, cls) {
    const k = String(code || '').trim().toUpperCase();
    if (!k) return '';
    const map = getLocalLegendaMap(cls);
    if (map[k]) return map[k];
    // Fallback multi-classe locale (cerca anche nelle altre classi salvate su questo PC)
    const all = getAllLocalLegende();
    for (const otherCls of Object.keys(all)) {
      if (all[otherCls] && all[otherCls][k]) return all[otherCls][k];
    }
    return '';
  }

  function fmtStudHtml(code, cls) {
    const name = getLocalStudName(code, cls);
    return name
      ? `<strong>${esc(code)}</strong> <span style="color:#0f766e;font-weight:600;">· ${esc(name)}</span>`
      : `<strong>${esc(code)}</strong>`;
  }

  function fmtStudPlain(code, cls) {
    const name = getLocalStudName(code, cls);
    return name ? `${code} · ${name}` : String(code || '');
  }

  function updateDocLegendaButton() {
    const btn = $('btn-doc-legenda-local');
    if (!btn) return;
    const clsCount = Object.keys(getLocalLegendaMap()).length;
    const totCount = getTotalLocalLegendaCount();
    if (totCount > clsCount) {
      btn.textContent = `📋 Nomi PC (${clsCount} · tot ${totCount})`;
    } else if (clsCount) {
      btn.textContent = `📋 Nomi PC (${clsCount})`;
    } else {
      btn.textContent = '📋 Abbina Nomi (Solo PC)';
    }
    btn.style.borderColor = totCount ? '#16a34a' : '';
    btn.style.color = totCount ? '#15803d' : '';
  }

  function parseLegendaEntries(text, defaultPrefix, fallbackClass) {
    const byClass = {};
    const targetFallback = String(fallbackClass || getDocClassCode()).trim().toUpperCase() || 'DEVITI-3A';
    const lines = String(text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    let seq = 1;
    const pref = String(defaultPrefix || '3A').trim().toUpperCase().replace(/[^A-Z0-9]/g, '') || '3A';
    const put = (clsKey, code, name) => {
      if (!code || !name) return;
      const cKey = String(clsKey || targetFallback).trim().toUpperCase() || targetFallback;
      if (!byClass[cKey]) byClass[cKey] = {};
      byClass[cKey][String(code).trim().toUpperCase()] = name;
    };
    for (const rawLine of lines) {
      if (/^(codice_classe|codice_studente|cognome|n\.?\s*;)/i.test(rawLine)) continue;
      const cleanLine = rawLine.replace(/^"+|"+$/g, '');
      const parts = cleanLine.split(/[;,\t=]+/).map((p) => p.trim().replace(/^"+|"+$/g, '')).filter(Boolean);
      if (parts.length >= 4 && /^[A-Z0-9_-]{3,}$/i.test(parts[0]) && /^[A-Z0-9_-]{2,}$/i.test(parts[1])) {
        // Formato CSV Legenda Privata: Classe;Codice_Studente;PIN;Cognome_Nome
        const rowCls = parts[0].toUpperCase();
        const code = parts[1].toUpperCase();
        const name = parts.slice(3).join(' ').trim();
        if (name && !/^\(non attivo\)$/i.test(name)) put(rowCls, code, name);
      } else if (parts.length >= 2 && /^[A-Z0-9]{1,8}[-_][0-9]{1,3}$/i.test(parts[0])) {
        const code = parts[0].toUpperCase();
        const name = parts.slice(1).join(' ').trim();
        if (name) put(targetFallback, code, name);
      } else if (parts.length >= 2 && /^[0-9]{1,2}$/.test(parts[0])) {
        const code = `${pref}-${String(Number(parts[0])).padStart(2, '0')}`;
        const name = parts.slice(1).join(' ').trim();
        if (name) put(targetFallback, code, name);
      } else {
        const nameOnly = cleanLine.replace(/^\d+[\.\)\-\s]+/, '').trim();
        if (nameOnly) {
          const code = `${pref}-${String(seq).padStart(2, '0')}`;
          put(targetFallback, code, nameOnly);
          seq += 1;
        }
      }
    }
    return byClass;
  }

  function openDocLegendaModal(initialCls) {
    let activeCls = String(initialCls || getDocClassCode()).trim().toUpperCase() || 'DEVITI-3A';
    const prefDefault = activeCls.split('-').pop() || '3A';
    const allSaved = getAllLocalLegende();
    const map = (allSaved && allSaved[activeCls]) ? allSaved[activeCls] : {};
    const existingText = Object.entries(map)
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([k, v]) => `${k};${v}`)
      .join('\n');

    const savedClassesHtml = Object.keys(allSaved)
      .filter((k) => allSaved[k] && Object.keys(allSaved[k]).length > 0)
      .sort()
      .map((k) => {
        const cnt = Object.keys(allSaved[k]).length;
        const isCur = k === activeCls;
        return `<button type="button" class="btn btn-sm ${isCur ? 'btn-primary' : 'btn-outline'}" data-leg-cls-chip="${esc(k)}" style="font-family:monospace;font-size:0.75rem;padding:4px 8px;">${esc(k)} (${cnt})</button>`;
      }).join('');

    openModal(`
      <div class="modal-header">
        <h3>📋 Abbina Codici ↔ Cognomi (Multi-Classe)</h3>
        <button class="btn btn-outline btn-sm" id="m-close">✕</button>
      </div>
      <div style="font-size:0.82rem;color:#15803d;font-weight:700;margin-bottom:8px;">
        🔒 100% Locale su questo PC (GDPR): i nominativi restano solo nel tuo browser e NON vengono mai inviati a Supabase né al server.
      </div>
      ${savedClassesHtml ? `
        <div style="margin-bottom:10px;padding:8px 10px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:9px;">
          <div style="font-size:0.74rem;font-weight:700;color:#166534;margin-bottom:5px;">📚 Classi già salvate su questo PC (clicca per visualizzare/modificare senza perdere le altre):</div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">${savedClassesHtml}</div>
        </div>
      ` : ''}
      <div style="font-size:0.8rem;color:var(--muted);margin-bottom:10px;">
        Incolla una riga per studente (<code>3A-01;Rossi Mario</code>, copia-incolla da Excel o direttamente l'elenco alfabetico del Registro Elettronico). <strong>Il salvataggio predefinito AGGIUNGE/AGGIORNA senza mai cancellare gli altri nomi o le altre classi.</strong>
      </div>
      <div style="display:flex;gap:8px;align-items:flex-end;margin-bottom:8px;flex-wrap:wrap;">
        <div>
          <label style="display:block;font-size:0.74rem;color:var(--muted);">Codice Classe destinazione</label>
          <input id="m-leg-cls" type="text" value="${esc(activeCls)}" style="padding:6px 9px;border:1px solid #cbd5e1;border-radius:8px;width:155px;font-family:monospace;font-weight:700;" />
        </div>
        <div>
          <label style="display:block;font-size:0.74rem;color:var(--muted);">Prefisso auto (se senza codici)</label>
          <input id="m-leg-prefix" type="text" value="${esc(prefDefault)}" style="padding:6px 9px;border:1px solid #cbd5e1;border-radius:8px;width:110px;font-family:monospace;" />
        </div>
        <label class="btn btn-outline btn-sm" style="cursor:pointer;">
          📂 Carica CSV Legenda
          <input id="m-leg-file" type="file" accept=".csv,.txt" style="display:none;" />
        </label>
      </div>
      <textarea id="m-leg-text" rows="10" style="width:100%;padding:9px;border:1px solid #cbd5e1;border-radius:9px;font-family:monospace;font-size:0.84rem;" placeholder="Esempio 1:&#10;3A-01;Rossi Mario&#10;3A-02;Bianchi Luca&#10;&#10;Esempio 2 (elenco Registro Elettronico):&#10;Rossi Mario&#10;Bianchi Luca">${esc(existingText)}</textarea>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:12px;flex-wrap:wrap;">
        <button type="button" id="m-leg-clear" class="btn btn-outline btn-sm" style="color:#b91c1c;border-color:#fca5a5;">🗑️ Cancella solo questa classe</button>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button type="button" id="m-leg-cancel" class="btn btn-outline btn-sm">Annulla</button>
          <button type="button" id="m-leg-replace" class="btn btn-outline btn-sm" title="Sostituisce esattamente l'elenco di questa classe (non tocca le altre classi)">🔄 Sostituisci classe</button>
          <button type="button" id="m-leg-save" class="btn btn-primary btn-sm">➕ Aggiungi / Aggiorna (sicuro)</button>
        </div>
      </div>
    `);
    $('m-close').onclick = closeModal;
    $('m-leg-cancel').onclick = closeModal;

    document.querySelectorAll('[data-leg-cls-chip]').forEach((btn) => {
      btn.onclick = () => openDocLegendaModal(btn.getAttribute('data-leg-cls-chip'));
    });

    $('m-leg-cls').onchange = () => {
      const nextCls = ($('m-leg-cls').value || '').trim().toUpperCase();
      if (!nextCls) return;
      $('m-leg-cls').value = nextCls;
      const nextPref = nextCls.split('-').pop() || '3A';
      $('m-leg-prefix').value = nextPref;
      const existing = getLocalLegendaMap(nextCls);
      if (Object.keys(existing).length && !$('m-leg-text').value.trim()) {
        $('m-leg-text').value = Object.entries(existing)
          .sort((a, b) => a[0].localeCompare(b[0]))
          .map(([k, v]) => `${k};${v}`)
          .join('\n');
      }
    };

    $('m-leg-file').onchange = (ev) => {
      const f = ev.target.files && ev.target.files[0];
      if (!f) return;
      const rd = new FileReader();
      rd.onload = () => {
        const content = String(rd.result || '').trim();
        const curText = ($('m-leg-text').value || '').trim();
        // Se nel CSV c'è una sola classe esplicita, aggiorna il campo classe destinazione
        const preview = parseLegendaEntries(content, $('m-leg-prefix').value, $('m-leg-cls').value);
        const clsKeys = Object.keys(preview);
        if (clsKeys.length === 1 && clsKeys[0] !== ($('m-leg-cls').value || '').trim().toUpperCase()) {
          $('m-leg-cls').value = clsKeys[0];
          $('m-leg-prefix').value = clsKeys[0].split('-').pop() || $('m-leg-prefix').value;
          $('m-leg-text').value = content;
        } else {
          $('m-leg-text').value = curText ? `${curText}\n${content}` : content;
        }
      };
      rd.readAsText(f, 'UTF-8');
    };

    const doSave = (mode) => {
      const targetCls = ($('m-leg-cls').value || activeCls).trim().toUpperCase() || 'DEVITI-3A';
      const byClass = parseLegendaEntries($('m-leg-text').value, $('m-leg-prefix').value, targetCls);
      const all = getAllLocalLegende();
      const touchedClasses = Object.keys(byClass);
      let addedOrUpdated = 0;

      if (mode === 'replace') {
        const prevCount = all[targetCls] ? Object.keys(all[targetCls]).length : 0;
        const newMap = byClass[targetCls] || {};
        const newCount = Object.keys(newMap).length;
        if (prevCount > newCount && !confirm(`Sostituire l'elenco di ${targetCls} (${prevCount} → ${newCount} nomi)? Le altre classi salvate su questo PC NON verranno toccate.`)) {
          return;
        }
        all[targetCls] = newMap;
        addedOrUpdated = newCount;
        // Eventuali righe appartenenti ad altre classi nel testo vengono comunque unite senza perdere dati
        touchedClasses.filter((c) => c !== targetCls).forEach((c) => {
          all[c] = { ...(all[c] || {}), ...byClass[c] };
          addedOrUpdated += Object.keys(byClass[c]).length;
        });
      } else {
        // Modalità sicura MERGE: unisce sempre senza mai azzerare gli altri nomi o le altre classi
        touchedClasses.forEach((c) => {
          all[c] = { ...(all[c] || {}), ...byClass[c] };
          addedOrUpdated += Object.keys(byClass[c]).length;
        });
      }

      try { localStorage.setItem(DOC_LEGENDA_KEY, JSON.stringify(all)); } catch (_) {}
      closeModal();
      renderDocenteConsole();
      const totNow = getTotalLocalLegendaCount();
      toast(`✅ Salvati ${addedOrUpdated} nominativi SOLO su questo PC (totale in memoria: ${totNow} su ${Object.keys(all).filter((k) => Object.keys(all[k] || {}).length > 0).length} classi).`, 'ok');
    };

    $('m-leg-save').onclick = () => doSave('merge');
    $('m-leg-replace').onclick = () => doSave('replace');

    $('m-leg-clear').onclick = () => {
      const targetCls = ($('m-leg-cls').value || activeCls).trim().toUpperCase();
      if (!confirm(`Cancellare i nominativi salvati localmente SOLO per la classe ${targetCls}? Le altre classi resteranno intatte.`)) return;
      const all = getAllLocalLegende();
      delete all[targetCls];
      try { localStorage.setItem(DOC_LEGENDA_KEY, JSON.stringify(all)); } catch (_) {}
      closeModal();
      renderDocenteConsole();
      toast(`🗑️ Nominativi rimossi da questo PC solo per ${targetCls}.`, 'ok');
    };
  }

  function renderDocPinsTable() {
    const tbody = $('doc-pins-body');
    if (!tbody) return;
    const pins = state.docenteData.pins || [];
    tbody.innerHTML = pins.length
      ? pins.map((p) => `
        <tr>
          <td>${fmtStudHtml(p.codice_studente)}</td>
          <td><span class="badge badge-ok" style="font-family:monospace;font-size:0.86rem;">🔐 ${esc(p.pin_code)}</span></td>
          <td style="display:flex;gap:6px;flex-wrap:wrap;">
            <button class="btn btn-outline btn-sm" data-pin-regen="${esc(p.codice_studente)}">🎲 Rigenera</button>
            <button class="btn btn-outline btn-sm" data-pin-del="${esc(p.codice_studente)}">🔓 Rimuovi</button>
          </td>
        </tr>`).join('')
      : '<tr><td colspan="3" style="text-align:center;color:var(--muted);padding:14px;">Nessun PIN attivo per questa classe (accesso libero finché non li generi qui o su ContaScuola).</td></tr>';
  }

  function renderDocenteConsole() {
    const rep = state.docenteData.report || [];
    const wals = state.docenteData.wallets || [];
    const avgOcc = rep.length ? Math.round(rep.reduce((s, r) => s + r.occupazione_pct, 0) / rep.length) : 0;
    const totFatt = rep.reduce((s, r) => s + r.fatturato, 0);
    const totPs = rep.reduce((s, r) => s + r.alloggiati_inviati, 0);

    updateDocLegendaButton();

    const migBanner = $('doc-migration-banner');
    if (migBanner) migBanner.classList.toggle('hidden', state.docenteData.migration_ready !== false);

    $('doc-kpis').innerHTML = `
      <div class="kpi-card"><div class="kpi-label">Aziende Create</div><div class="kpi-value">${rep.length}</div><div class="kpi-sub">Classe ${esc($('doc-classe-input').value)}</div></div>
      <div class="kpi-card"><div class="kpi-label">Occupazione Media</div><div class="kpi-value">${avgOcc}%</div><div class="kpi-sub">Media tutte le strutture</div></div>
      <div class="kpi-card"><div class="kpi-label">Fatturato Classe</div><div class="kpi-value">${eur(totFatt)}</div><div class="kpi-sub">Documenti emessi</div></div>
      <div class="kpi-card"><div class="kpi-label">Schedine PS Inviate</div><div class="kpi-value">${totPs}</div><div class="kpi-sub">Adempimenti TULPS Art. 109</div></div>
    `;

    $('doc-resorts-body').innerHTML = rep.length
      ? rep.map((r) => `
        <tr>
          <td><strong>${esc(r.logo_emoji)} ${esc(r.nome)}</strong><div style="font-size:0.74rem;color:var(--muted);">/${esc(r.slug)} · ${esc(r.tipologia)} ${esc(r.categoria)}</div></td>
          <td>${(r.membri || []).map((m) => fmtStudHtml(m)).join('<br>')}<div style="font-size:0.72rem;color:var(--muted);">Invito: ${esc(r.codice_invito)}</div></td>
          <td><strong>${r.occupazione_pct}%</strong> (${r.camere_occupate}/${r.camere_totali})</td>
          <td>${eur(r.adr)}</td>
          <td>${eur(r.revpar)}</td>
          <td><strong>${eur(r.fatturato)}</strong></td>
          <td><span class="badge badge-ok">${r.alloggiati_inviati} ok</span> ${r.alloggiati_pendenti ? `<span class="badge badge-warn">${r.alloggiati_pendenti} da inv.</span>` : ''}</td>
          <td>${r.istat_trasmessi}</td>
          <td>${r.rda_inviate} RDA</td>
          <td style="white-space:nowrap;font-size:0.78rem;color:var(--muted);">${esc(formatDateTime(r.ultima_attivita))}</td>
          <td style="display:flex;gap:5px;flex-wrap:wrap;">
            <button class="btn btn-primary btn-sm" data-doc-open-pms="${r.id}">👁️ Apri</button>
            <button class="btn btn-outline btn-sm" data-doc-reassign-resort="${r.id}" title="Riassegna questo hotel al legittimo studente/team">👤 Riassegna</button>
            <button class="btn btn-danger btn-sm" data-doc-del-resort="${r.id}" data-doc-del-name="${esc(r.nome)}">🗑️</button>
          </td>
        </tr>`).join('')
      : '<tr><td colspan="11" style="text-align:center;color:var(--muted);padding:18px;">Nessun resort creato ancora in questa classe.</td></tr>';

    const sel = $('doc-log-filter-stud');
    if (sel) {
      const cur = sel.value;
      const codes = Array.from(new Set((state.docenteData.audit_log || []).map((x) => x.codice_studente).filter(Boolean))).sort();
      sel.innerHTML = '<option value="">Tutti gli studenti</option>' +
        codes.map((c) => `<option value="${esc(c)}">${esc(fmtStudPlain(c))}</option>`).join('');
      if (codes.includes(cur)) sel.value = cur;
    }
    renderDocCivicaTable();
    renderDocAuditLog();
    renderDocPinsTable();

    $('doc-wallets-body').innerHTML = wals.length
      ? wals.map((w) => `
        <tr>
          <td>${fmtStudHtml(w.codice_studente)}</td>
          <td><strong>${eur(w.saldo)}</strong></td>
          <td>${eur(w.speso_totale)}</td>
          <td>${w.prenotazioni_fatte}</td>
          <td style="display:flex;gap:6px;">
            <button class="btn btn-outline btn-sm" data-wal-id="${w.id}" data-wal-new="${Number(w.saldo) + 500}">+ € 500</button>
            <button class="btn btn-outline btn-sm" data-wal-id="${w.id}" data-wal-new="1500">Reset € 1.500</button>
          </td>
        </tr>`).join('')
      : '<tr><td colspan="5" style="text-align:center;color:var(--muted);padding:14px;">Nessun Wallet attivo nella classe.</td></tr>';
  }

  function openReassignResortModal(resortId) {
    const r = (state.docenteData.report || []).find((x) => Number(x.id) === Number(resortId));
    if (!r) return;
    const cls = getDocClassCode();
    const legMap = getLocalLegendaMap(cls);
    const codeSet = new Set([
      ...(state.docenteData.pins || []).map((p) => p.codice_studente),
      ...(state.docenteData.wallets || []).map((w) => w.codice_studente),
      ...Object.keys(legMap || {})
    ].filter(Boolean));
    const allCodes = Array.from(codeSet).sort();

    openModal(`
      <div class="modal-header">
        <h3>👤 Riassegna Hotel — ${esc(r.logo_emoji)} ${esc(r.nome)}</h3>
        <button class="btn btn-outline btn-sm" id="m-close">✕</button>
      </div>
      <div style="font-size:0.84rem;color:var(--muted);margin-bottom:10px;">
        Proprietario attuale: <strong>${esc(fmtStudPlain(r.owner_studente, cls))}</strong> · Team attuale: <strong>${esc((r.membri || []).join(', '))}</strong>
      </div>
      <form id="m-form-reassign">
        ${allCodes.length ? `
          <div class="field">
            <label for="m-reas-select">Scegli il legittimo Studente dalla classe (${esc(cls)})</label>
            <select id="m-reas-select" style="width:100%;padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;">
              <option value="">— Seleziona dall'elenco (o digita sotto) —</option>
              ${allCodes.map((c) => `<option value="${esc(c)}" ${c === r.owner_studente ? 'selected' : ''}>${esc(fmtStudPlain(c, cls))}</option>`).join('')}
            </select>
          </div>
        ` : ''}
        <div class="field">
          <label for="m-reas-owner">Codice Studente Proprietario (Editor) *</label>
          <input id="m-reas-owner" type="text" required value="${esc(r.owner_studente || '')}" placeholder="Es. 3A-04" autocomplete="off" />
        </div>
        <div class="field">
          <label for="m-reas-extra">Altri Membri del Team (opzionale, separati da virgola)</label>
          <input id="m-reas-extra" type="text" value="" placeholder="Es. 3A-05, 3A-06 (lascia vuoto se hotel individuale)" autocomplete="off" />
        </div>
        <label style="display:flex;align-items:center;gap:8px;font-size:0.84rem;margin:8px 0;cursor:pointer;">
          <input type="checkbox" id="m-reas-sync-cs" checked />
          Aggiorna anche il collegamento <strong>Ponte ContaScuola</strong> al nuovo proprietario
        </label>
        <label style="display:flex;align-items:center;gap:8px;font-size:0.84rem;margin:8px 0 14px;cursor:pointer;">
          <input type="checkbox" id="m-reas-keep-old" />
          Mantieni anche i vecchi membri nel team (lascia <strong>deselezionato</strong> per rimuovere <code>${esc(r.owner_studente || '3A-07')}</code>)
        </label>
        <div style="display:flex;justify-content:flex-end;gap:8px;">
          <button type="button" id="m-reas-cancel" class="btn btn-outline btn-sm">Annulla</button>
          <button type="submit" class="btn btn-primary btn-sm">✅ Conferma Riassegnazione</button>
        </div>
      </form>
    `);
    $('m-close').onclick = closeModal;
    $('m-reas-cancel').onclick = closeModal;
    if ($('m-reas-select')) {
      $('m-reas-select').onchange = (ev) => {
        if (ev.target.value) $('m-reas-owner').value = ev.target.value;
      };
    }
    $('m-form-reassign').onsubmit = async (ev) => {
      ev.preventDefault();
      const newOwner = $('m-reas-owner').value.trim().toUpperCase();
      if (!newOwner) return toast('Inserisci il Codice Studente proprietario.', 'warn');
      try {
        await api('teacher_reassign_resort', {
          resort_id: r.id,
          new_owner: newOwner,
          extra_membri: $('m-reas-extra').value.trim(),
          sync_contascuola: Boolean($('m-reas-sync-cs').checked),
          keep_old_members: Boolean($('m-reas-keep-old').checked)
        });
        closeModal();
        toast(`✅ "${r.nome}" riassegnato a ${fmtStudPlain(newOwner, cls)}!`, 'ok');
        await loadDocenteConsole();
      } catch (err) {
        toast(err.message, 'err');
      }
    };
  }

  function renderDocCivicaTable() {
    const tbody = $('doc-civica-body');
    const cnt = $('doc-civica-count');
    if (!tbody) return;
    const rows = state.docenteData.civica_consegne || [];
    if (cnt) cnt.textContent = `${rows.length} consegne`;
    if (!rows.length) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;color:var(--muted);padding:14px;">Nessuna verifica di Educazione Civica consegnata ancora per questa classe. Condividi il link <strong>/educazione_civica.html</strong>!</td></tr>';
      return;
    }
    tbody.innerHTML = rows.map((c, idx) => {
      const s = c.snapshot || {};
      const n = s.nuclei || {};
      const voto = s.voto !== undefined ? String(s.voto).replace('.', ',') : '-';
      const okBadge = Number(s.voto || 0) >= 6 ? 'badge-ok' : 'badge-warn';
      return `
        <tr>
          <td style="white-space:nowrap;font-size:0.78rem;color:var(--muted);">${esc(formatDateTime(c.created_at))}</td>
          <td>${fmtStudHtml(c.codice_studente)}</td>
          <td style="font-family:monospace;font-size:0.78rem;">${esc(s.protocollo || '-')}</td>
          <td><strong>${s.punteggio ?? '-'} / ${s.totale || 15}</strong></td>
          <td><span class="badge ${okBadge}">${voto} / 10</span></td>
          <td style="font-size:0.8rem;">N1: ${n.n1 ?? '-'}/8 · N2: ${n.n2 ?? '-'}/3 · N3: ${n.n3 ?? '-'}/4</td>
          <td><button class="btn btn-outline btn-sm" data-doc-civica-detail="${idx}">👁️ Dettaglio</button></td>
        </tr>`;
    }).join('');
  }

  function openCivicaDetailModal(idx) {
    const c = (state.docenteData.civica_consegne || [])[idx];
    if (!c) return;
    const s = c.snapshot || {};
    const ca = s.compito_autentico || {};
    const esiti = Array.isArray(s.esiti) ? s.esiti : [];
    const letters = ['A', 'B', 'C', 'D'];
    const risp = Array.isArray(s.risposte) ? s.risposte : [];
    openModal(`
      <div class="modal-header">
        <h3>⚖️ Consegna Ed. Civica — ${esc(fmtStudPlain(c.codice_studente))}</h3>
        <button class="btn btn-outline btn-sm" id="m-close">✕</button>
      </div>
      <div style="font-size:0.86rem;margin-bottom:10px;color:var(--muted);">
        Protocollo: <strong>${esc(s.protocollo || '-')}</strong> · Consegnata il: <strong>${esc(formatDateTime(c.created_at))}</strong> · Punteggio: <strong>${s.punteggio}/15 (Voto ${String(s.voto).replace('.', ',')}/10)</strong>
      </div>
      <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;padding:12px;margin-bottom:12px;font-size:0.85rem;">
        <strong>Compito Autentico — Mini-Protocollo Rischi del Resort:</strong><br>
        • <strong>DVR / PCTO:</strong> ${esc(ca.misura_dvr || '—')}<br>
        • <strong>Clima / Overtourism:</strong> ${esc(ca.misura_clima || '—')}<br>
        • <strong>Cyber / GDPR:</strong> ${esc(ca.misura_gdpr || '—')}<br>
        • <strong>Riflessione studente:</strong> <em>${esc(ca.riflessione || '—')}</em>
      </div>
      <div style="font-size:0.82rem;font-weight:700;margin-bottom:6px;">Esito 15 Quesiti:</div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;">
        ${risp.map((r, i) => `<span class="badge ${esiti[i] ? 'badge-ok' : 'badge-warn'}">Q${i + 1}: ${letters[r] || '?'} ${esiti[i] ? '✅' : '❌'}</span>`).join('')}
      </div>
    `);
    $('m-close').onclick = closeModal;
  }

  function exportDocCivicaCsv() {
    const rows = state.docenteData.civica_consegne || [];
    if (!rows.length) return toast('Nessuna consegna Ed. Civica da esportare.', 'warn');
    const cls = $('doc-classe-input').value || state.codiceClasse;
    const headers = ['Data_Ora', 'Classe', 'Studente', 'Nominativo_Locale', 'Protocollo', 'Punteggio_15', 'Voto_10', 'N1_Sicurezza_8', 'N2_Clima_3', 'N3_GDPR_4', 'Misura_DVR', 'Misura_Clima', 'Misura_GDPR', 'Riflessione'];
    const lines = rows.map((c) => {
      const s = c.snapshot || {};
      const n = s.nuclei || {};
      const ca = s.compito_autentico || {};
      return [
        formatDateTime(c.created_at), cls, c.codice_studente, getLocalStudName(c.codice_studente, cls), s.protocollo || '',
        s.punteggio ?? '', s.voto ?? '', n.n1 ?? '', n.n2 ?? '', n.n3 ?? '',
        ca.misura_dvr || '', ca.misura_clima || '', ca.misura_gdpr || '', ca.riflessione || ''
      ].map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(';');
    });
    const csv = '\uFEFF' + [headers.join(';'), ...lines].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `Voti_EdCivica_${cls}_${todayISO()}.csv`;
    a.click();
  }

  function exportDocenteCsv() {
    const rep = state.docenteData.report || [];
    if (!rep.length) return toast('Nessun dato da esportare.', 'warn');
    const cls = $('doc-classe-input').value || state.codiceClasse;
    const headers = ['Resort', 'Slug', 'Tipologia', 'Team', 'Camere', 'Occupate', 'Occ%', 'ADR', 'RevPAR', 'Fatturato', 'TULPS_Inviate', 'ISTAT_Trasmessi', 'Economato_RDA', 'Ultima_Attivita'];
    const rows = rep.map((r) => [
      r.nome, r.slug, r.tipologia, (r.membri || []).map((m) => fmtStudPlain(m, cls)).join(' | '), r.camere_totali, r.camere_occupate,
      r.occupazione_pct, r.adr, r.revpar, r.fatturato, r.alloggiati_inviati, r.istat_trasmessi, r.rda_inviate, formatDateTime(r.ultima_attivita)
    ].map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(';'));
    const csv = '\uFEFF' + [headers.join(';'), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `Report_HotelScuola_${cls}_${todayISO()}.csv`;
    a.click();
  }

  function exportDocAuditCsv() {
    const rows = getFilteredDocAudit();
    if (!rows.length) return toast('Nessun evento nel log da esportare.', 'warn');
    const headers = ['Data_Ora_Server', 'Classe', 'Studente', 'Nominativo_Locale', 'Resort', 'Categoria', 'Azione', 'Dettaglio'];
    const cls = $('doc-classe-input').value || state.codiceClasse;
    const lines = rows.map((r) => [
      formatDateTime(r.created_at), cls, r.codice_studente, getLocalStudName(r.codice_studente, cls), r.azienda_nome || '', r.categoria, r.azione, r.descrizione
    ].map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(';'));
    const csv = '\uFEFF' + [headers.join(';'), ...lines].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `AuditLog_HotelScuola_${cls}_${todayISO()}.csv`;
    a.click();
  }

  function exportDocPinsCsv() {
    const pins = state.docenteData.pins || [];
    if (!pins.length) return toast('Genera prima i PIN della classe.', 'warn');
    const cls = $('doc-classe-input').value || state.codiceClasse;
    const lines = ['Codice_Classe;Codice_Studente;PIN_Segreto_4_Cifre;Cognome_Nome_SOLO_REGISTRO_PRIVATO'];
    pins.forEach((p) => lines.push(`${cls};${p.codice_studente};${p.pin_code};${getLocalStudName(p.codice_studente, cls)}`));
    const csv = '\uFEFF' + lines.join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `Legenda_Privata_PIN_${cls}.csv`;
    a.click();
  }

  // ---- STAMPE PROFESSIONALI (@media print) ----
  function printFattura(f) {
    const r = state.activeResort;
    const voci = Array.isArray(f.dettaglio_voci) ? f.dettaglio_voci : [];
    printDocument(`
      <div style="display:flex;justify-content:space-between;border-bottom:2px solid #0f172a;padding-bottom:10px;margin-bottom:16px;">
        <div>
          <h2 style="margin:0;">${esc(r.logo_emoji)} ${esc(r.nome)}</h2>
          <div>${esc(r.tipologia)} ${esc(r.categoria)} — ${esc(r.comune)}</div>
          <div>P.IVA (didattica): ${esc(r.p_iva)}</div>
        </div>
        <div style="text-align:right;">
          <h3 style="margin:0;">${esc(f.tipo_documento).toUpperCase()}</h3>
          <div><strong>N. ${esc(f.numero_documento)}</strong></div>
          <div>Data: ${esc(f.data_emissione)}</div>
        </div>
      </div>
      <div style="margin-bottom:14px;">
        <strong>Intestatario:</strong> ${esc(f.cliente)} ${f.piva_cf_cliente ? `· CF/P.IVA: ${esc(f.piva_cf_cliente)}` : ''}<br/>
        <strong>Pagamento:</strong> ${esc(f.metodo_pagamento)}
      </div>
      <table>
        <thead><tr><th>Descrizione</th><th>Regime IVA</th><th style="text-align:right;">Importo</th></tr></thead>
        <tbody>
          ${voci.map((v) => `<tr><td>${esc(v.descrizione)}</td><td>${esc(v.aliquota)}</td><td style="text-align:right;">${eur(v.importo)}</td></tr>`).join('')}
        </tbody>
      </table>
      <div style="margin-left:auto;width:320px;margin-top:12px;">
        <div style="display:flex;justify-content:space-between;padding:4px 0;"><span>Imponibile IVA 10%:</span><strong>${eur(f.imponibile)}</strong></div>
        <div style="display:flex;justify-content:space-between;padding:4px 0;"><span>IVA 10%:</span><strong>${eur(f.iva)}</strong></div>
        <div style="display:flex;justify-content:space-between;padding:4px 0;"><span>Imp. Soggiorno (Escl. Art. 15 DPR 633/72):</span><strong>${eur(f.imposta_soggiorno)}</strong></div>
        <div style="display:flex;justify-content:space-between;padding:8px 0;border-top:2px solid #0f172a;font-size:1.15em;"><span>TOTALE DOCUMENTO:</span><strong>${eur(f.totale_documento)}</strong></div>
      </div>
      <p style="margin-top:24px;font-size:0.85em;color:#475569;">Documento simulato a fini didattici — HotelScuola PMS (I.T.E. Turismo).</p>
    `);
  }

  function printRoomingList() {
    const r = state.activeResort;
    const prens = state.resortData.prenotazioni.filter((p) => p.stato !== 'Annullata');
    printDocument(`
      <h2>${esc(r.logo_emoji)} ${esc(r.nome)} — ROOMING LIST FRONT DESK</h2>
      <p>Data stampa: ${todayISO()} · Comune: ${esc(r.comune)}</p>
      <table>
        <thead><tr><th>Cod.</th><th>Camera</th><th>Ospite</th><th>Check-in / Check-out</th><th>Pax</th><th>Tratt.</th><th>Stato</th><th>Totale</th></tr></thead>
        <tbody>
          ${prens.map((p) => `<tr><td>${esc(p.codice_prenotazione)}</td><td>${esc(p.numero_camera)} (${esc(p.tipologia_camera)})</td><td>${esc(p.cliente)}</td><td>${esc(p.check_in)} → ${esc(p.check_out)} (${p.notti}n)</td><td>${p.numero_ospiti}</td><td>${esc(p.trattamento)}</td><td>${esc(p.stato)}</td><td>${eur(p.totale_conto)}</td></tr>`).join('')}
        </tbody>
      </table>
    `);
  }

  function printHousekeepingSheet() {
    const r = state.activeResort;
    const cams = r.camere || [];
    printDocument(`
      <h2>${esc(r.logo_emoji)} ${esc(r.nome)} — FOGLIO GOVERNANTE HOUSEKEEPING</h2>
      <p>Data: ${todayISO()} · Operatore ai piani: _____________________</p>
      <table>
        <thead><tr><th>Camera</th><th>Tipologia</th><th>Occupazione</th><th>Stato Pulizia</th><th>Controllo Governante</th><th>Note</th></tr></thead>
        <tbody>
          ${cams.map((c) => `<tr><td><strong>${esc(c.numero)}</strong></td><td>${esc(c.tipologia)}</td><td>${esc(c.stato)}</td><td>${esc(c.statoPulizia || 'Pulita')}</td><td>☐ OK  ☐ Rifare</td><td></td></tr>`).join('')}
        </tbody>
      </table>
    `);
  }

  function printSchedinaPs(s) {
    const r = state.activeResort;
    printDocument(`
      <h2>POLIZIA DI STATO — RICEVUTA ALLOGGIATI WEB (Simulazione Didattica)</h2>
      <p><strong>Struttura:</strong> ${esc(r.nome)} (${esc(r.comune)}) · <strong>Questura:</strong> ${esc(r.questura)}</p>
      <p><strong>Protocollo Telematico:</strong> ${esc(s.protocollo_ps || 'BOZZA')} · <strong>Schedina:</strong> ${esc(s.codice_schedina)}</p>
      <table>
        <tbody>
          <tr><th>Tipo Alloggiato</th><td>${esc(s.tipo_alloggiato)}</td><th>Data Arrivo / Giorni</th><td>${esc(s.data_arrivo)} (${s.giorni_permanenza} gg)</td></tr>
          <tr><th>Cognome e Nome</th><td>${esc(s.cognome)} ${esc(s.nome)} (${esc(s.sesso)})</td><th>Cittadinanza</th><td>${esc(s.cittadinanza)}</td></tr>
          <tr><th>Nascita</th><td>${esc(s.data_nascita || '-')} · ${esc(s.comune_nascita || '-')}</td><th>Documento</th><td>${esc(s.tipo_documento)} ${esc(s.numero_documento || '-')} (${esc(s.luogo_rilascio || '-')})</td></tr>
        </tbody>
      </table>
      <p style="font-size:0.85em;">Adempimento simulato ai sensi dell'Art. 109 T.U.L.P.S. (R.D. 773/1931).</p>
    `);
  }

  function printIstatReport() {
    const r = state.activeResort;
    const list = state.resortData.istat || [];
    printDocument(`
      <h2>ISTAT — MODELLO C/59 MOVIMENTAZIONE TURISTICA (Simulazione)</h2>
      <p><strong>Struttura:</strong> ${esc(r.nome)} (${esc(r.tipologia)} ${esc(r.categoria)}) · <strong>Comune:</strong> ${esc(r.comune)}</p>
      <table>
        <thead><tr><th>Cod.</th><th>Movimento</th><th>Paese / Regione</th><th>Mezzo</th><th>Ospiti</th><th>Notti</th><th>Stato</th></tr></thead>
        <tbody>
          ${list.map((m) => `<tr><td>${esc(m.codice_movimento)}</td><td>${esc(m.tipo_movimento)}</td><td>${esc(m.paese_residenza)} ${esc(m.regione_residenza || '')}</td><td>${esc(m.mezzo_trasporto)}</td><td>${m.numero_ospiti}</td><td>${m.notti_previste}</td><td>${esc(m.stato_invio)}</td></tr>`).join('')}
        </tbody>
      </table>
    `);
  }

  // ---- EVENT WIRING ----
  function wireEvents() {
    $('form-login').onsubmit = async (e) => {
      e.preventDefault();
      const errBox = $('login-pin-err');
      if (errBox) errBox.classList.add('hidden');
      const cls = $('inp-classe').value.trim().toUpperCase();
      const stud = $('inp-studente').value.trim().toUpperCase();
      const pin = ($('inp-student-pin')?.value || '').replace(/\D/g, '').trim();
      if (!cls || !stud) return;
      try {
        await api('student_auth', { codice_classe: cls, codice_studente: stud, student_pin: pin, teacher_pin: '' });
      } catch (err) {
        if (errBox) {
          errBox.textContent = err.message || 'Codice segreto studente non valido.';
          errBox.classList.remove('hidden');
        } else {
          toast(err.message, 'err');
        }
        return;
      }
      state.codiceClasse = cls;
      state.codiceStudente = stud;
      state.studentPin = pin;
      saveSession();
      await loadHub();
    };

    $('btn-logout').onclick = () => {
      localStorage.removeItem(STORAGE_KEY);
      try { sessionStorage.removeItem(STORAGE_KEY + '_pin'); } catch (_) {}
      state.codiceClasse = '';
      state.codiceStudente = '';
      state.studentPin = '';
      state.teacherPin = '';
      state.activeResort = null;
      if ($('inp-student-pin')) $('inp-student-pin').value = '';
      showView('view-auth');
    };

    $('btn-brand-home').onclick = () => { if (state.codiceClasse) loadHub(true); };
    $('btn-nav-hub').onclick = () => loadHub(true);
    $('btn-nav-booking').onclick = () => openBookingDirectory();
    $('btn-hub-goto-booking').onclick = () => openBookingDirectory();
    $('btn-nav-docente').onclick = () => openDocentePinModal();
    $('btn-open-create-resort').onclick = () => openCreateResortModal();
    $('btn-open-join-resort').onclick = () => openJoinResortModal();

    $('btn-pms-refresh').onclick = () => { if (state.activeResort) openResortPms(state.activeResort.id); };
    $('btn-pms-copy-booking').onclick = () => {
      if (state.activeResort) copyText(buildShareUrl(state.activeResort.slug, 'booking'), 'Link Vetrina Booking copiato!');
    };
    $('btn-cfg-copy-booking').onclick = () => {
      if (state.activeResort) copyText(buildShareUrl(state.activeResort.slug, 'booking'), 'Link Vetrina Booking copiato!');
    };

    $('pms-tabs').onclick = (e) => {
      const btn = e.target.closest('.tab-btn');
      if (btn && btn.dataset.tab) switchPmsTab(btn.dataset.tab);
    };

    $('btn-open-checkin').onclick = () => openCheckinModal();
    $('btn-open-servizio-charge').onclick = () => openChargeServizioModal();
    $('btn-plan-prev').onclick = () => { state.planningOffsetDays -= 7; renderPlanningTableau(); };
    $('btn-plan-today').onclick = () => { state.planningOffsetDays = 0; renderPlanningTableau(); };
    $('btn-plan-next').onclick = () => { state.planningOffsetDays += 7; renderPlanningTableau(); };
    $('btn-print-rooming').onclick = () => printRoomingList();
    $('btn-print-hk').onclick = () => printHousekeepingSheet();
    $('btn-new-schedina').onclick = () => openSchedinaModal(null);
    $('btn-print-istat').onclick = () => printIstatReport();

    // Ristorante Cart Submit
    $('btn-fb-clear').onclick = () => { state.fbCart = []; renderFbCart(); };
    $('btn-fb-submit').onclick = async () => {
      const prenId = Number($('fb-select-pren').value);
      if (!prenId) return toast('Seleziona una camera occupata!', 'warn');
      if (!state.fbCart.length) return toast('Aggiungi almeno un piatto alla comanda!', 'warn');
      const tot = state.fbCart.reduce((s, x) => s + Number(x.prezzo || 0) * x.qty, 0);
      const det = state.fbCart.map((x) => `${x.qty}× ${x.nome}`).join(', ');
      try {
        await api('add_extra_charge', {
          resort_id: state.activeResort.id,
          prenotazione_id: prenId,
          reparto: 'Ristorante',
          dettaglio: det,
          importo: tot
        });
        state.fbCart = [];
        toast(`Comanda registrata (${eur(tot)}) e addebitata in camera!`, 'ok');
        await openResortPms(state.activeResort.id);
      } catch (err) {
        toast(err.message, 'err');
      }
    };

    // Spa Form Submit
    $('form-spa-booking').onsubmit = async (e) => {
      e.preventDefault();
      const prenId = Number($('spa-select-pren').value);
      if (!prenId) return toast('Seleziona una camera occupata!', 'warn');
      const trattId = $('spa-select-tratt').value;
      const tratt = (state.activeResort.catalogo_spa || []).find((s) => String(s.id) === String(trattId));
      if (!tratt) return;
      const orario = $('spa-orario').value.trim();
      try {
        await api('add_extra_charge', {
          resort_id: state.activeResort.id,
          prenotazione_id: prenId,
          reparto: 'Spa',
          dettaglio: `${tratt.nome}${orario ? ' (' + orario + ')' : ''}`,
          importo: Number(tratt.prezzo) || 0
        });
        $('spa-orario').value = '';
        toast('Trattamento Spa prenotato e addebitato in camera!', 'ok');
        await openResortPms(state.activeResort.id);
      } catch (err) {
        toast(err.message, 'err');
      }
    };

    // Economato RDA
    $('rda-imponibile').oninput = updateRdaPreview;
    $('rda-iva').onchange = updateRdaPreview;
    const submitRda = async (inviaSubito) => {
      const rda = {
        data_richiesta: $('rda-data').value || todayISO(0),
        reparto: $('rda-reparto').value,
        fornitore: $('rda-fornitore').value,
        descrizione: $('rda-desc').value,
        imponibile: Number($('rda-imponibile').value) || 0,
        aliquota_iva: Number($('rda-iva').value) || 10
      };
      const linkedScortaId = Number($('rda-scorta-id')?.value || 0);
      const linkedQty = Number($('rda-scorta-qty')?.value || 0);
      const autoCarico = Boolean($('rda-auto-carico')?.checked);
      try {
        const res = await api('save_rda', { resort_id: state.activeResort.id, rda, invia_subito: inviaSubito });
        let restockedNote = '';
        if (linkedScortaId && linkedQty > 0 && autoCarico) {
          try {
            await api('scorte_movimento', { resort_id: state.activeResort.id, item_id: linkedScortaId, delta: linkedQty });
            restockedNote = ` (+${linkedQty} caricati in magazzino!)`;
          } catch (_) {}
        }
        $('rda-fornitore').value = '';
        $('rda-desc').value = '';
        $('rda-imponibile').value = '';
        clearRdaScortaLink();
        updateRdaPreview();
        toast(inviaSubito && res.bridge?.inviato
          ? `Fattura passiva ${res.rda.numero_fattura_passiva} inviata in Prima Nota ContaScuola!${restockedNote}`
          : `Richiesta ${res.rda.codice_rda} salvata!${restockedNote}`, 'ok');
        await openResortPms(state.activeResort.id);
      } catch (err) {
        toast(err.message, 'err');
      }
    };
    $('form-rda').onsubmit = (e) => { e.preventDefault(); submitRda(true); };
    $('btn-rda-draft').onclick = () => submitRda(false);
    if ($('btn-rda-clear-scorta')) $('btn-rda-clear-scorta').onclick = clearRdaScortaLink;

    // Ponte Economato PMS <-> Salento SimulaMarket & BancaScuola
    const SIM_MARKET_API = 'https://salento-simulamarket.vercel.app/api/market';
    let simMarketCache = { aziende: [], catalogo: [] };

    if ($('btn-sim-eco-load')) {
      $('btn-sim-eco-load').onclick = async () => {
        const cls = ($('sim-eco-classe')?.value || 'SALENTO40').trim().toUpperCase();
        const msg = $('sim-eco-msg');
        if (msg) msg.textContent = `⏳ Caricamento catalogo SimulaMarket (${cls})...`;
        try {
          const r = await fetch(SIM_MARKET_API, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'load_workspace', codice_classe: cls })
          });
          const data = await r.json();
          if (!r.ok) throw new Error(data.error || 'Errore connessione SimulaMarket');
          simMarketCache = { aziende: data.aziende || [], catalogo: data.catalogo || [] };
          const azMap = Object.fromEntries(simMarketCache.aziende.map((a) => [a.id, a]));
          if (!simMarketCache.catalogo.length) {
            if (msg) msg.textContent = `⚠️ Nessun prodotto in "${cls}". Su SimulaMarket → Console Docente clicca "🌱 Crea 8 Aziende Demo Salento + UE".`;
            if ($('sim-eco-body')) $('sim-eco-body').classList.add('hidden');
            return;
          }
          $('sim-eco-prod').innerHTML = simMarketCache.catalogo.map((p) => {
            const s = azMap[p.azienda_id];
            return `<option value="${p.id}">${esc(s ? s.ragione_sociale : 'Produttore')} — ${esc(p.titolo)} (€ ${Number(p.prezzo_netto).toFixed(2)} + IVA ${p.aliquota_iva}% / ${esc(p.unita_misura)})</option>`;
          }).join('');

          const resortName = (state.activeResort?.nome || '').toLowerCase();
          const hotelsFirst = [...simMarketCache.aziende].sort((a, b) => {
            const aMatch = resortName && a.ragione_sociale.toLowerCase().includes(resortName.slice(0, 6)) ? -2 : (a.settore === 'HOTEL' ? -1 : 0);
            const bMatch = resortName && b.ragione_sociale.toLowerCase().includes(resortName.slice(0, 6)) ? -2 : (b.settore === 'HOTEL' ? -1 : 0);
            return aMatch - bMatch;
          });
          $('sim-eco-buyer').innerHTML = hotelsFirst
            .map((a) => `<option value="${a.id}">${esc(a.ragione_sociale)} [SDI ${esc(a.codice_sdi)}]</option>`)
            .join('');

          if ($('sim-eco-body')) $('sim-eco-body').classList.remove('hidden');
          if (msg) msg.textContent = `✅ Caricati ${simMarketCache.catalogo.length} prodotti da ${simMarketCache.aziende.length} aziende (${cls}).`;
        } catch (err) {
          if (msg) msg.textContent = '❌ ' + err.message;
        }
      };
    }

    if ($('btn-sim-eco-apply')) {
      $('btn-sim-eco-apply').onclick = async () => {
        const prodId = $('sim-eco-prod')?.value;
        const buyerId = $('sim-eco-buyer')?.value;
        const qty = Math.max(1, Number($('sim-eco-qty')?.value) || 1);
        const pag = $('sim-eco-pag')?.value || 'BONIFICO';
        const emitSdi = Boolean($('sim-eco-emit-sdi')?.checked);
        const prod = simMarketCache.catalogo.find((p) => p.id === prodId);
        const seller = prod ? simMarketCache.aziende.find((a) => a.id === prod.azienda_id) : null;
        const buyer = simMarketCache.aziende.find((a) => a.id === buyerId);
        if (!prod || !seller) return toast('Seleziona un prodotto dal catalogo SimulaMarket.', 'err');

        const isUe = buyer && seller.paese !== buyer.paese;
        const aliq = isUe ? 0 : Number(prod.aliquota_iva);
        const imp = Math.round(qty * Number(prod.prezzo_netto) * 100) / 100;
        let sdiRef = '';

        if (emitSdi && buyer && buyer.id !== seller.id) {
          const btn = $('btn-sim-eco-apply');
          btn.disabled = true;
          btn.textContent = '⏳ Invio SDI...';
          try {
            const cls = ($('sim-eco-classe')?.value || 'SALENTO40').trim().toUpperCase();
            const r = await fetch(SIM_MARKET_API, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                action: 'create_order_and_invoice',
                codice_classe: cls,
                emittente_id: seller.id,
                destinatario_id: buyer.id,
                modalita_pagamento: pag,
                righe: [{ descrizione: prod.titolo, qta: qty, prezzo_netto: prod.prezzo_netto, aliquota_iva: aliq }]
              })
            });
            const data = await r.json();
            if (!r.ok) throw new Error(data.error || 'Errore emissione SDI');
            sdiRef = ` [SDI ${data.documento.numero_formattato} · ${pag}]`;
            toast(`📡 Ordine trasmesso su SimulaMarket! Fattura ${data.documento.numero_formattato} emessa.`, 'ok');
          } catch (err) {
            toast('Avviso SimulaMarket: ' + err.message, 'err');
          } finally {
            btn.disabled = false;
            btn.textContent = '🛒 Compila RdA & Ordina';
          }
        }

        if ($('rda-data') && !$('rda-data').value) $('rda-data').value = todayISO(0);
        if ($('rda-reparto')) $('rda-reparto').value = prod.categoria === 'AGROALIMENTARE' ? 'Cucina & F&B' : 'Front Desk & Amministrazione';
        if ($('rda-fornitore')) $('rda-fornitore').value = `${seller.ragione_sociale} (P.IVA ${seller.p_iva})`;
        if ($('rda-desc')) $('rda-desc').value = `${prod.titolo} — Q.tà ${qty} ${prod.unita_misura}${sdiRef}`;
        if ($('rda-imponibile')) $('rda-imponibile').value = imp.toFixed(2);
        if ($('rda-iva')) $('rda-iva').value = String([0, 4, 10, 22].includes(aliq) ? aliq : 10);
        updateRdaPreview();
        toast(`✅ RdA precompilata (€ ${imp.toFixed(2)} + IVA ${aliq}%). Conferma ora per inviarla in Prima Nota ContaScuola!`, 'ok');
      };
    }

    // Magazzino Scorte, Par Stock & Punto di Riordino (Alta Stagione)
    if ($('scorte-stagione')) $('scorte-stagione').onchange = renderMagazzinoScorte;
    if ($('scorte-filter-reparto')) $('scorte-filter-reparto').onchange = renderMagazzinoScorte;
    if ($('scorte-filter-stato')) $('scorte-filter-stato').onchange = renderMagazzinoScorte;
    if ($('scorte-search')) $('scorte-search').oninput = renderMagazzinoScorte;
    if ($('btn-scorte-new')) $('btn-scorte-new').onclick = () => openScortaModal(null);
    if ($('btn-scorte-csv')) $('btn-scorte-csv').onclick = exportScorteCsv;

    if ($('btn-scorte-seed')) {
      $('btn-scorte-seed').onclick = async () => {
        if (!state.activeResort) return;
        try {
          const res = await api('scorte_seed_default', { resort_id: state.activeResort.id });
          if (res.migration_needed) {
            const b = $('scorte-migration-banner');
            if (b) {
              b.innerHTML = '⚠️ <strong>Migrazione SQL richiesta una sola volta:</strong> esegui <code>schema_magazzino_pms.sql</code> in Supabase → SQL Editor per attivare il magazzino cloud e i 18 articoli resort.';
              b.classList.remove('hidden');
            }
            toast('Esegui prima schema_magazzino_pms.sql in Supabase SQL Editor.', 'err');
            return;
          }
          if ($('scorte-migration-banner')) $('scorte-migration-banner').classList.add('hidden');
          state.resortData.scorte = res.scorte || [];
          renderMagazzinoScorte();
          toast(res.inserted > 0
            ? `Caricati ${res.inserted} articoli standard resort da Supabase! Prova a selezionare "Ferragosto" per vedere gli allarmi ROP.`
            : 'Tutti i 18 articoli standard sono già presenti nel magazzino di questo resort.', 'ok');
        } catch (err) {
          toast(err.message, 'err');
        }
      };
    }

    if ($('btn-scorte-seed-agri')) {
      $('btn-scorte-seed-agri').onclick = async () => {
        if (!state.activeResort) return;
        try {
          const res = await api('scorte_seed_default', { resort_id: state.activeResort.id, preset: 'agriturismo' });
          if (res.migration_needed) {
            const b = $('scorte-migration-banner');
            if (b) {
              b.innerHTML = '⚠️ <strong>Migrazione SQL richiesta una sola volta:</strong> esegui <code>schema_magazzino_pms.sql</code> in Supabase → SQL Editor per attivare il magazzino cloud.';
              b.classList.remove('hidden');
            }
            toast('Esegui prima schema_magazzino_pms.sql in Supabase SQL Editor.', 'err');
            return;
          }
          if ($('scorte-migration-banner')) $('scorte-migration-banner').classList.add('hidden');
          state.resortData.scorte = res.scorte || [];
          renderMagazzinoScorte();
          toast(res.inserted > 0
            ? `🌾 Caricati ${res.inserted} articoli Agriturismo Tenuta Mezzana (Grano, Olio EVO, Vino, Orto Km 0 + Carni certificate CE)!`
            : 'La dispensa Agriturismo Tenuta Mezzana è già presente in magazzino.', 'ok');
        } catch (err) {
          toast(err.message, 'err');
        }
      };
    }

    if ($('btn-scorte-sim-day')) {
      $('btn-scorte-sim-day').onclick = async () => {
        if (!state.activeResort) return;
        const list = (state.resortData && state.resortData.scorte) || [];
        if (!list.length) { toast('Carica prima gli articoli di magazzino!', 'err'); return; }
        const sCfg = getSeasonConfig();
        try {
          const res = await api('scorte_simula_giorno', { resort_id: state.activeResort.id, moltiplicatore: sCfg.mult });
          state.resortData.scorte = res.scorte || [];
          renderMagazzinoScorte();
          const crit = state.resortData.scorte.filter((it) => calcScortaMetrics(it, sCfg).stato === 'CRITICO').length;
          toast(`Simulata 1 giornata di consumi (${sCfg.label} ${sCfg.mult}×). Articoli sotto Punto di Riordino: ${crit}!`, crit > 0 ? 'warn' : 'ok');
        } catch (err) {
          toast(err.message, 'err');
        }
      };
    }

    if ($('btn-scorte-invia-rimanenze')) {
      $('btn-scorte-invia-rimanenze').onclick = async () => {
        if (!state.activeResort) return;
        const list = (state.resortData && state.resortData.scorte) || [];
        if (!list.length) { toast('Carica prima gli articoli di magazzino!', 'err'); return; }
        const today = todayISO();
        let totVal = 0; let nOk = 0; let nScad = 0;
        list.forEach((it) => {
          const q = Number(it.giacenza || 0);
          if (q <= 0) return;
          if (it.deperibile && it.data_scadenza && String(it.data_scadenza) < today) { nScad += 1; return; }
          nOk += 1;
          totVal += q * Number(it.costo_unitario || 0);
        });
        const msg = `Inviare l'Inventario Rimanenze al 31/12 a ContaScuola?\n\n` +
          `• Articoli validi: ${nOk}\n` +
          `• Valore inventario (OIC 13): ${eur(totVal)}\n` +
          (nScad > 0 ? `• ⚠️ Lotti scaduti esclusi per prudenza (€ 0,00): ${nScad}\n` : '') +
          `\nPotrai poi contabilizzare la scrittura di assestamento (AS) su ContaScuola!`;
        if (!confirm(msg)) return;
        try {
          const res = await api('invia_rimanenze_contascuola', { resort_id: state.activeResort.id });
          toast(`📦 Inventario ${res.numero_documento} (${eur(res.totale_valido)}) inviato a ContaScuola! Aprilo in Prima Nota → Ponte PMS o in Magazzino → Importa Scorte.`, 'ok');
        } catch (err) {
          toast(err.message, 'err');
        }
      };
    }

    if ($('scorte-table-body')) {
      $('scorte-table-body').onclick = async (e) => {
        const list = (state.resortData && state.resortData.scorte) || [];
        const movBtn = e.target.closest('[data-scorta-mov]');
        if (movBtn) {
          const itemId = Number(movBtn.dataset.scortaMov);
          const delta = Number(movBtn.dataset.delta);
          try {
            const res = await api('scorte_movimento', { resort_id: state.activeResort.id, item_id: itemId, delta });
            state.resortData.scorte = res.scorte || [];
            renderMagazzinoScorte();
            toast(delta < 0 ? `Scarico reparto registrato (giacenza: ${res.nuova_giacenza})` : `Carico rapido +${delta} registrato (giacenza: ${res.nuova_giacenza})`, 'ok');
          } catch (err) {
            toast(err.message, 'err');
          }
          return;
        }
        const ordBtn = e.target.closest('[data-scorta-order]');
        if (ordBtn) {
          const item = list.find((x) => Number(x.id) === Number(ordBtn.dataset.scortaOrder));
          if (item) precompileRdaFromScorta(item);
          return;
        }
        const editBtn = e.target.closest('[data-scorta-edit]');
        if (editBtn) {
          const item = list.find((x) => Number(x.id) === Number(editBtn.dataset.scortaEdit));
          if (item) openScortaModal(item);
          return;
        }
        const delBtn = e.target.closest('[data-scorta-del]');
        if (delBtn) {
          const itemId = Number(delBtn.dataset.scortaDel);
          if (!confirm('Eliminare questo articolo dal magazzino del resort?')) return;
          try {
            const res = await api('scorte_delete', { resort_id: state.activeResort.id, item_id: itemId });
            state.resortData.scorte = res.scorte || [];
            renderMagazzinoScorte();
            toast('Articolo eliminato dal magazzino.', 'ok');
          } catch (err) {
            toast(err.message, 'err');
          }
        }
      };
    }

    // Config Identità Resort
    $('form-resort-identity').onsubmit = async (e) => {
      e.preventDefault();
      await saveResortPatch({
        nome: $('cfg-nome').value,
        slug: $('cfg-slug').value,
        tipologia: $('cfg-tipologia').value,
        categoria: $('cfg-categoria').value,
        logo_emoji: $('cfg-emoji').value,
        colore_primario: $('cfg-colore1').value,
        colore_accento: $('cfg-colore2').value,
        comune: $('cfg-comune').value,
        questura: $('cfg-questura').value,
        regione_default: $('cfg-regione').value,
        p_iva: $('cfg-piva').value,
        imposta_soggiorno: Number($('cfg-tassa').value) || 0,
        trattamento_base: $('cfg-trattamento').value,
        contascuola_classe: $('cfg-cs-classe').value,
        contascuola_studente: $('cfg-cs-studente').value,
        descrizione: $('cfg-desc').value,
        pubblico_in_vetrina: $('cfg-pubblico').checked
      }, 'Identità e impostazioni del Resort aggiornate!');
    };

    $('btn-cfg-add-membro').onclick = async () => {
      const code = $('cfg-add-membro').value.trim().toUpperCase();
      if (!code) return;
      const membri = [...(state.activeResort.membri || [state.activeResort.owner_studente]), code];
      $('cfg-add-membro').value = '';
      await saveResortPatch({ membri }, `Compagno ${code} aggiunto al team!`);
    };

    $('btn-cfg-add-camera').onclick = () => openCameraEditorModal(-1);
    $('btn-cfg-add-piatto').onclick = () => openAddMenuModal(-1);
    $('btn-fb-add-piatto').onclick = () => openAddMenuModal(-1);
    $('btn-cfg-add-spa').onclick = () => openAddSpaModal(-1);
    $('btn-cfg-add-servizio').onclick = () => openServizioEditorModal(-1);

    // Maincourante
    $('mc-filter-stato').onchange = () => renderMaincourante();
    $('btn-mc-csv-all').onclick = () => exportMaincouranteAllCsv();
    $('btn-mc-print').onclick = () => printMaincourante();

    // Clienti & CRM
    $('btn-crm-seed').onclick = () => seedSampleClienti();
    $('btn-crm-add').onclick = () => openClienteEditorModal(null);
    $('btn-crm-csv').onclick = () => exportClientiCsv();
    $('crm-filter-tipo').onchange = () => renderClientiCrm();
    $('crm-search').oninput = () => renderClientiCrm();

    // Studio Video Promo Google Flow (Veo 3.1)
    ['flow-ratio', 'flow-style', 'flow-lang'].forEach((id) => {
      $(id).addEventListener('change', renderGoogleFlowStudio);
    });
    $('btn-cfg-save-video').onclick = async () => {
      const url = String($('cfg-promo-video-url').value || '').trim();
      if (url && !/^https?:\/\//i.test(url)) {
        return toast('Inserisci un indirizzo web valido che inizi con https://', 'warn');
      }
      const nextServizi = buildServiziWithPromo(getRealServizi(state.activeResort), url);
      await saveResortPatch({ servizi: nextServizi }, url ? 'Video promozionale pubblicato nella Vetrina Booking!' : 'Video promozionale rimosso dalla Vetrina.');
    };
    $('btn-cfg-clear-video').onclick = async () => {
      $('cfg-promo-video-url').value = '';
      const nextServizi = buildServiziWithPromo(getRealServizi(state.activeResort), '');
      await saveResortPatch({ servizi: nextServizi }, 'Video promozionale rimosso dalla Vetrina.');
    };

    // Booking Classe
    $('btn-booking-back').onclick = () => openBookingDirectory();
    ['bkg-camera', 'bkg-in', 'bkg-out', 'bkg-ospiti'].forEach((id) => {
      $(id).addEventListener('change', updateBookingSummary);
    });
    $('form-booking-classe').onsubmit = async (e) => {
      e.preventDefault();
      const r = state.bookingTargetResort;
      if (!r) return;
      try {
        const res = await api('booking_classe_create', {
          resort_id: r.id,
          payload: {
            cliente: $('bkg-cliente').value,
            id_camera: $('bkg-camera').value,
            check_in: $('bkg-in').value,
            check_out: $('bkg-out').value,
            numero_ospiti: $('bkg-ospiti').value,
            trattamento: $('bkg-tratt').value
          }
        });
        state.wallet = res.wallet;
        $('top-wallet-pill').textContent = `💳 Wallet: ${eur(state.wallet.saldo)}`;
        toast(`Prenotazione ${res.prenotazione.codice_prenotazione} confermata!`, 'ok');
        const p = res.prenotazione;
        $('bkg-voucher-box').classList.remove('hidden');
        $('bkg-voucher-box').innerHTML = `
          <div class="privacy-banner" style="flex-direction:column;">
            <strong>🎉 Prenotazione Confermata — ${esc(p.codice_prenotazione)}</strong>
            <div>Struttura: ${esc(r.nome)} · Cam. ${esc(p.numero_camera)} (${esc(p.tipologia_camera)})</div>
            <div>Date: ${esc(p.check_in)} → ${esc(p.check_out)} (${p.notti} notti) · Pagato dal Wallet: ${eur(p.totale_soggiorno)}</div>
            <button type="button" class="btn btn-primary btn-sm" id="btn-print-voucher" style="margin-top:6px;">🖨️ Stampa Voucher Prenotazione</button>
          </div>`;
        $('btn-print-voucher').onclick = () => printDocument(`
          <h2>VOUCHER DI CONFERMA PRENOTAZIONE — ${esc(p.codice_prenotazione)}</h2>
          <p><strong>Struttura:</strong> ${esc(r.logo_emoji)} ${esc(r.nome)} (${esc(r.comune)})</p>
          <p><strong>Ospite:</strong> ${esc(p.cliente)} (Wallet ${esc(state.codiceStudente)})</p>
          <table>
            <tbody>
              <tr><th>Camera</th><td>${esc(p.numero_camera)} — ${esc(p.tipologia_camera)}</td></tr>
              <tr><th>Check-in / Check-out</th><td>${esc(p.check_in)} → ${esc(p.check_out)} (${p.notti} notti, ${p.numero_ospiti} ospiti)</td></tr>
              <tr><th>Trattamento</th><td>${esc(p.trattamento)}</td></tr>
              <tr><th>Importo Saldato (Wallet Classe)</th><td><strong>${eur(p.totale_soggiorno)}</strong></td></tr>
              <tr><th>Imposta Soggiorno in loco (Escl. Art. 15)</th><td>${eur(res.tassa_stimata)}</td></tr>
            </tbody>
          </table>
        `);
        updateBookingSummary();
      } catch (err) {
        toast(err.message, 'err');
      }
    };

    // Docente Console
    $('btn-doc-reload').onclick = () => loadDocenteConsole();
    if ($('btn-doc-legenda-local')) $('btn-doc-legenda-local').onclick = () => openDocLegendaModal();
    $('btn-doc-export-csv').onclick = () => exportDocenteCsv();
    if ($('btn-doc-export-audit')) $('btn-doc-export-audit').onclick = () => exportDocAuditCsv();
    if ($('btn-doc-export-civica')) $('btn-doc-export-civica').onclick = () => exportDocCivicaCsv();
    if ($('btn-doc-export-pins')) $('btn-doc-export-pins').onclick = () => exportDocPinsCsv();
    if ($('doc-log-filter-stud')) $('doc-log-filter-stud').onchange = () => renderDocAuditLog();
    if ($('doc-log-filter-cat')) $('doc-log-filter-cat').onchange = () => renderDocAuditLog();
    if ($('doc-log-filter-period')) $('doc-log-filter-period').onchange = () => renderDocAuditLog();

    async function handleDocPinsBatch(overwrite) {
      const cls = ($('doc-classe-input').value || state.codiceClasse || 'DEVITI-3A').trim().toUpperCase();
      const sigla = ($('doc-pin-sigla')?.value || '3A').trim().toUpperCase();
      const n = Math.max(1, Math.min(35, parseInt($('doc-pin-num')?.value, 10) || 25));
      const codes = Array.from({ length: n }, (_, i) => `${sigla}-${String(i + 1).padStart(2, '0')}`);
      if (overwrite && !confirm(`Rigenerare nuovi PIN a 4 cifre per tutti i ${n} studenti della classe ${cls}? I vecchi PIN non funzioneranno più.`)) return;
      try {
        const res = await api('teacher_pins_generate_batch', { codice_classe: cls, codici_studenti: codes, overwrite });
        toast(`✅ PIN salvati (${res.created} nuovi, ${res.updated} rigenerati)! Scarica ora la CSV Legenda Privata.`, 'ok');
        await loadDocenteConsole();
      } catch (err) { toast(err.message, 'err'); }
    }
    if ($('btn-doc-pins-gen')) $('btn-doc-pins-gen').onclick = () => handleDocPinsBatch(false);
    if ($('btn-doc-pins-regen-all')) $('btn-doc-pins-regen-all').onclick = () => handleDocPinsBatch(true);
    if ($('btn-doc-pin-single')) {
      $('btn-doc-pin-single').onclick = async () => {
        const cls = ($('doc-classe-input').value || state.codiceClasse || 'DEVITI-3A').trim().toUpperCase();
        const stud = ($('doc-pin-single-stud')?.value || '').trim().toUpperCase();
        const pinCode = ($('doc-pin-single-code')?.value || '').replace(/\D/g, '').trim();
        if (!stud) return toast('Inserisci il Codice Studente (es. 3A-07).', 'warn');
        try {
          const res = await api('teacher_pin_set', { codice_classe: cls, codice_studente: stud, pin_code: pinCode });
          if ($('doc-pin-single-stud')) $('doc-pin-single-stud').value = '';
          if ($('doc-pin-single-code')) $('doc-pin-single-code').value = '';
          toast(`✅ PIN salvato per ${stud}: ${res.saved?.pin_code || 'OK'}`, 'ok');
          await loadDocenteConsole();
        } catch (err) { toast(err.message, 'err'); }
      };
    }

    // Backdrop click to close modal
    $('modal-backdrop').onclick = (e) => {
      if (e.target === $('modal-backdrop')) closeModal();
    };

    // DELEGATED CLICK HANDLER FOR ALL DYNAMIC LISTS
    document.body.addEventListener('click', async (e) => {
      const el = e.target.closest('[data-open-pms], [data-open-vetrina-slug], [data-copy-slug], [data-quick-checkin], [data-plan-cell], [data-confirm-booking], [data-open-checkout], [data-print-fattura], [data-mc-csv], [data-flow-copy], [data-flow-open], [data-crm-checkin], [data-crm-edit], [data-crm-del], [data-hk-cam], [data-fb-cat], [data-fb-add], [data-fb-rem], [data-fc-menu], [data-spa-pick], [data-edit-schedina], [data-print-schedina], [data-send-istat], [data-send-rda], [data-rem-membro], [data-edit-cam], [data-del-cam], [data-edit-menu], [data-del-menu], [data-edit-spa], [data-del-spa], [data-edit-srv], [data-del-srv], [data-doc-open-pms], [data-doc-reassign-resort], [data-doc-del-resort], [data-wal-id], [data-doc-restore-audit], [data-pin-regen], [data-pin-del], [data-doc-civica-detail]');
      if (!el) return;

      if (el.dataset.openPms) return openResortPms(Number(el.dataset.openPms));
      if (el.dataset.openVetrinaSlug) {
        const slug = el.dataset.openVetrinaSlug;
        const found = state.vetrinaResorts.find((r) => r.slug === slug) || state.myResorts.find((r) => r.slug === slug);
        if (found) return openBookingDetail(found);
      }
      if (el.dataset.copySlug) return copyText(buildShareUrl(el.dataset.copySlug, 'booking'), 'Link Vetrina copiato!');
      if (el.dataset.quickCheckin) return openCheckinModal(el.dataset.quickCheckin);
      if (el.dataset.planCell) return openCheckinModal(el.dataset.planCell, el.dataset.planDate || '');
      if (el.dataset.mcCsv) return exportMaincouranteRoomCsv(Number(el.dataset.mcCsv));
      if (el.dataset.crmCheckin) return openCheckinModal('', '', el.dataset.crmCheckin);
      if (el.dataset.crmEdit) return openClienteEditorModal(Number(el.dataset.crmEdit));
      if (el.dataset.crmDel) {
        if (!confirm(`Vuoi eliminare "${el.dataset.crmDelName}" dalla rubrica CRM? (Le prenotazioni passate restano intatte.)`)) return;
        try {
          await api('delete_cliente', { resort_id: state.activeResort.id, cliente_id: Number(el.dataset.crmDel) });
          toast('Cliente eliminato dalla rubrica CRM.', 'ok');
          return openResortPms(state.activeResort.id);
        } catch (err) { return toast(err.message, 'err'); }
      }
      if (el.dataset.flowCopy) {
        const ta = $(el.dataset.flowCopy);
        if (ta) copyText(ta.value, 'Prompt copiato! Incollalo su Google Flow.');
        return;
      }
      if (el.dataset.flowOpen) {
        const ta = $(el.dataset.flowOpen);
        if (ta) copyText(ta.value, 'Prompt copiato negli appunti! Apertura Google Flow...');
        window.open('https://flow.google.com/', '_blank', 'noopener');
        return;
      }

      if (el.dataset.confirmBooking) {
        try {
          await api('confirm_booking_checkin', { resort_id: state.activeResort.id, prenotazione_id: Number(el.dataset.confirmBooking) });
          toast('Check-in da Booking confermato! Generate bozze TULPS & ISTAT.', 'ok');
          return openResortPms(state.activeResort.id);
        } catch (err) { return toast(err.message, 'err'); }
      }

      if (el.dataset.openCheckout) return openCheckoutModal(Number(el.dataset.openCheckout));

      if (el.dataset.printFattura) {
        const f = state.resortData.fatture.find((x) => Number(x.id) === Number(el.dataset.printFattura));
        if (f) printFattura(f);
        return;
      }

      if (el.dataset.hkCam) {
        try {
          await api('update_housekeeping', {
            resort_id: state.activeResort.id,
            id_camera: el.dataset.hkCam,
            stato_pulizia: el.dataset.hkSt
          });
          toast(`Stato pulizia aggiornato a "${el.dataset.hkSt}".`, 'ok');
          return openResortPms(state.activeResort.id);
        } catch (err) { return toast(err.message, 'err'); }
      }

      if (el.dataset.fbCat !== undefined) {
        state.fbCatFilter = el.dataset.fbCat;
        return renderRistorante();
      }
      if (el.dataset.fbAdd) {
        const item = (state.activeResort.menu_ristorante || []).find((m) => String(m.id) === String(el.dataset.fbAdd));
        if (!item) return;
        const ex = state.fbCart.find((x) => x.id === item.id);
        if (ex) ex.qty += 1;
        else state.fbCart.push({ ...item, qty: 1 });
        return renderFbCart();
      }
      if (el.dataset.fbRem !== undefined) {
        state.fbCart.splice(Number(el.dataset.fbRem), 1);
        return renderFbCart();
      }
      if (el.dataset.fcMenu !== undefined) return openFoodCostModal(Number(el.dataset.fcMenu));

      if (el.dataset.spaPick) {
        $('spa-select-tratt').value = el.dataset.spaPick;
        return;
      }

      if (el.dataset.editSchedina) {
        const s = state.resortData.alloggiati.find((x) => Number(x.id) === Number(el.dataset.editSchedina));
        return openSchedinaModal(s);
      }
      if (el.dataset.printSchedina) {
        const s = state.resortData.alloggiati.find((x) => Number(x.id) === Number(el.dataset.printSchedina));
        if (s) printSchedinaPs(s);
        return;
      }

      if (el.dataset.sendIstat) {
        try {
          await api('save_istat', { resort_id: state.activeResort.id, movimento: { id: Number(el.dataset.sendIstat) }, trasmetti: true });
          toast('Movimento trasmesso all\'ISTAT!', 'ok');
          return openResortPms(state.activeResort.id);
        } catch (err) { return toast(err.message, 'err'); }
      }

      if (el.dataset.sendRda) {
        try {
          const res = await api('invia_rda_contascuola', { resort_id: state.activeResort.id, rda_id: Number(el.dataset.sendRda) });
          toast(`Fattura passiva ${res.numero_fattura_passiva} inviata in ContaScuola!`, 'ok');
          return openResortPms(state.activeResort.id);
        } catch (err) { return toast(err.message, 'err'); }
      }

      if (el.dataset.remMembro) {
        const rem = el.dataset.remMembro;
        const membri = (state.activeResort.membri || []).filter((m) => m !== rem);
        return saveResortPatch({ membri }, `Membro ${rem} rimosso dal team.`);
      }

      if (el.dataset.editCam !== undefined) return openCameraEditorModal(Number(el.dataset.editCam));
      if (el.dataset.delCam !== undefined) {
        const cams = [...(state.activeResort.camere || [])];
        if (cams.length <= 1) return toast('Il resort deve avere almeno 1 camera.', 'warn');
        cams.splice(Number(el.dataset.delCam), 1);
        return saveResortPatch({ camere: cams }, 'Camera rimossa.');
      }
      if (el.dataset.editMenu !== undefined) return openAddMenuModal(Number(el.dataset.editMenu));
      if (el.dataset.delMenu !== undefined) {
        const menu = [...(state.activeResort.menu_ristorante || [])];
        menu.splice(Number(el.dataset.delMenu), 1);
        return saveResortPatch({ menu_ristorante: menu }, 'Piatto rimosso dal menù.');
      }
      if (el.dataset.editSpa !== undefined) return openAddSpaModal(Number(el.dataset.editSpa));
      if (el.dataset.delSpa !== undefined) {
        const spa = [...(state.activeResort.catalogo_spa || [])];
        spa.splice(Number(el.dataset.delSpa), 1);
        return saveResortPatch({ catalogo_spa: spa }, 'Trattamento rimosso dal catalogo Spa.');
      }
      if (el.dataset.editSrv !== undefined) return openServizioEditorModal(Number(el.dataset.editSrv));
      if (el.dataset.delSrv !== undefined) {
        const servizi = getRealServizi(state.activeResort);
        servizi.splice(Number(el.dataset.delSrv), 1);
        return saveResortPatch({ servizi: buildServiziWithPromo(servizi, getPromoVideoUrl(state.activeResort)) }, 'Servizio rimosso.');
      }

      if (el.dataset.docOpenPms) return openResortPms(Number(el.dataset.docOpenPms));
      if (el.dataset.docReassignResort) return openReassignResortModal(Number(el.dataset.docReassignResort));
      if (el.dataset.docDelResort) {
        if (!confirm(`Vuoi eliminare definitivamente "${el.dataset.docDelName}" e tutti i suoi dati?`)) return;
        try {
          await api('teacher_delete_resort', { resort_id: Number(el.dataset.docDelResort) });
          toast('Resort eliminato.', 'ok');
          return loadDocenteConsole();
        } catch (err) { return toast(err.message, 'err'); }
      }
      if (el.dataset.walId) {
        try {
          await api('teacher_wallet_update', { wallet_id: Number(el.dataset.walId), nuovo_saldo: Number(el.dataset.walNew) });
          toast(`Saldo Wallet aggiornato a ${eur(el.dataset.walNew)}!`, 'ok');
          return loadDocenteConsole();
        } catch (err) { return toast(err.message, 'err'); }
      }
      if (el.dataset.docRestoreAudit) {
        if (!confirm('Vuoi ripristinare questo dato eliminato dalla Scatola Nera?')) return;
        try {
          await api('teacher_restore_audit', { audit_id: Number(el.dataset.docRestoreAudit) });
          toast('✅ Dato ripristinato con successo!', 'ok');
          return loadDocenteConsole();
        } catch (err) { return toast(err.message, 'err'); }
      }
      if (el.dataset.pinRegen) {
        const stud = el.dataset.pinRegen;
        const cls = ($('doc-classe-input').value || state.codiceClasse || 'DEVITI-3A').trim().toUpperCase();
        if (!confirm(`Rigenerare un nuovo PIN casuale a 4 cifre per ${stud}?`)) return;
        try {
          const res = await api('teacher_pin_set', { codice_classe: cls, codice_studente: stud, pin_code: '' });
          toast(`✅ Nuovo PIN per ${stud}: ${res.saved?.pin_code || 'OK'}`, 'ok');
          return loadDocenteConsole();
        } catch (err) { return toast(err.message, 'err'); }
      }
      if (el.dataset.pinDel) {
        const stud = el.dataset.pinDel;
        const cls = ($('doc-classe-input').value || state.codiceClasse || 'DEVITI-3A').trim().toUpperCase();
        if (!confirm(`Rimuovere il blocco PIN per ${stud}? Lo studente potrà entrare senza codice segreto.`)) return;
        try {
          await api('teacher_pin_delete', { codice_classe: cls, codice_studente: stud });
          toast(`🔓 Blocco PIN rimosso per ${stud}.`, 'ok');
          return loadDocenteConsole();
        } catch (err) { return toast(err.message, 'err'); }
      }
      if (el.dataset.docCivicaDetail !== undefined) {
        return openCivicaDetailModal(Number(el.dataset.docCivicaDetail));
      }
    });
  }

  // ---- BOOTSTRAP ----
  async function init() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
    state.routeIntent = detectRouteIntent();
    wireEvents();
    checkBackendHealth();

    if (state.routeIntent.slug) {
      const hint = $('auth-slug-hint');
      hint.innerHTML = `🌐 Stai aprendo la struttura <strong>/${esc(state.routeIntent.slug)}</strong>. Accedi con Codice Classe e Codice Studente per prenotare col tuo Wallet o aprire il gestionale!`;
      hint.classList.remove('hidden');
    }

    if (loadSession()) {
      $('inp-classe').value = state.codiceClasse;
      $('inp-studente').value = state.codiceStudente;
      try {
        await api('student_auth', {
          codice_classe: state.codiceClasse,
          codice_studente: state.codiceStudente,
          student_pin: state.studentPin,
          teacher_pin: ''
        });
        await loadHub();
      } catch (err) {
        state.studentPin = '';
        showView('view-auth');
        const errBox = $('login-pin-err');
        if (errBox) {
          errBox.textContent = err.message || 'Inserisci il tuo Codice Segreto a 4 cifre per accedere.';
          errBox.classList.remove('hidden');
        }
      }
    } else {
      showView('view-auth');
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
