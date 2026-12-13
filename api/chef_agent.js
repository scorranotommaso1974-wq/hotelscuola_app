// ============================================================================
// HotelScuola PMS — Agente IA "Executive Chef Stagionale & Tradizione Salentina"
// Suggerisce menu stagionali autentici del Salento incrociando stagione,
// stile della struttura, target ospiti e catalogo LIVE di Salento SimulaMarket.
// Include storytelling culturale (IT/EN), distinta base e guida anti-spreco.
// ============================================================================

const SIM_MARKET_API = 'https://salento-simulamarket.vercel.app/api/market';
const CONTASCUOLA_TUTOR_BRIDGE = 'https://contascuola-app.vercel.app/api/tutor';

const SEASONAL_CURATED = {
  INVERNO: {
    titolo_menu: 'Menu d’Inverno della Tradizione Contadina Salentina',
    nota_stagionalita: 'In inverno il Salento offre legumi secchi (fave e ceci di Zollino), cicorie selvatiche di campo, cavoli, cime di rapa e olio EVO novello appena franto: zero serre riscaldate e massima autenticità nutrizionale.',
    consiglio_antispreco: 'Le foglie esterne delle cicorie e gli scarti delle verdure invernali diventano un brodo vegetale aromatico; il pane raffermo si trasforma in crostini all’olio EVO novello.',
    portate: [
      {
        type: 'Antipasto',
        name: 'Purè di fave decorticate con cicorie selvatiche di campo e olio EVO novello',
        priceNet: 9,
        story_it: 'Piatto simbolo della cucina povera contadina del Basso Salento: unisce la dolcezza delle fave essiccate d’estate all’amaro benefico delle cicorie spontanee invernali.',
        story_en: 'Iconic Salento peasant dish pairing velvety broad bean purée with wild winter chicory and freshly pressed extra virgin olive oil.',
        olioL: 0.05, agrKg: 0.20, consKg: 0, vinoBt: 0
      },
      {
        type: 'Primo Piatto',
        name: 'Ciceri e tria con grano Senatore Cappelli e pasta fritta croccante',
        priceNet: 12,
        story_it: 'Antica ricetta delle feste di San Giuseppe (radici arabo-salentine): pasta fresca fatta solo con semola di grano duro e acqua, di cui una parte fritta in olio EVO per creare contrasto di consistenze.',
        story_en: 'Traditional Salento handmade pasta with chickpeas, where part of the pasta is crisply fried in olive oil for an unmistakable crunch.',
        olioL: 0.05, agrKg: 0.15, consKg: 0, vinoBt: 0
      },
      {
        type: 'Secondo & Calice',
        name: 'Degustazione di caciocavallo podolico, confettura di fichi e calice di Negroamaro DOP',
        priceNet: 15,
        story_it: 'Selezione casearia delle masserie dell’entroterra servita con confetture autoprodotte a fine estate e un rosso corposo perfetto per le serate invernali.',
        story_en: 'Local farmhouse aged cheeses served with artisan fig preserve and a glass of full-bodied Negroamaro DOP.',
        olioL: 0, agrKg: 0, consKg: 0.15, vinoBt: 0.25
      }
    ]
  },
  PRIMAVERA: {
    titolo_menu: 'Menu di Primavera — Orti in Fiore & Grani Antichi del Salento',
    nota_stagionalita: 'La primavera salentina porta piselli nani di Zollino, fave fresche, asparagi selvatici, cipollotti e carciofi locali: ingredienti freschi a bassissimo impatto ambientale (Km 0).',
    consiglio_antispreco: 'I baccelli teneri dei piselli freschi e i gambi dei carciofi puliti si utilizzano per vellutate e fondi di cottura, riducendo lo scarto di cucina di oltre il 30%.',
    portate: [
      {
        type: 'Antipasto',
        name: 'Fave fresche, pecorino giovane di masseria e puntarelle all’olio EVO',
        priceNet: 9,
        story_it: 'L’abbinamento primaverile per eccellenza delle campagne leccesi, servito crudo per preservare aromi e vitamine.',
        story_en: 'Classic Salento spring starter with fresh broad beans, young farmhouse pecorino cheese, and crunchy chicory shoots.',
        olioL: 0.05, agrKg: 0.20, consKg: 0, vinoBt: 0
      },
      {
        type: 'Primo Piatto',
        name: 'Sagne ’ncannulate di grano Senatore Cappelli con pisello nano di Zollino e menta',
        priceNet: 13,
        story_it: 'Pasta attorcigliata a mano tipica della domenica salentina, esaltata dal pisello nano presidio del territorio e profumo di menta fresca.',
        story_en: 'Hand-twisted Salento pasta made with ancient Senatore Cappelli wheat, local dwarf peas from Zollino, and fresh garden mint.',
        olioL: 0.05, agrKg: 0.15, consKg: 0, vinoBt: 0
      },
      {
        type: 'Secondo & Calice',
        name: 'Tortino di carciofi e patate novelle salentine con calice di Rosato del Salento IGP',
        priceNet: 14,
        story_it: 'Le celebri patate novelle della costa ionica incontrano i carciofi locali in un piatto leggero, abbinato al primo rosato d’Italia.',
        story_en: 'Savoury pie of Ionian new potatoes and local artichokes paired with a crisp Salento Rosato IGP.',
        olioL: 0, agrKg: 0, consKg: 0.15, vinoBt: 0.25
      }
    ]
  },
  ESTATE: {
    titolo_menu: 'Menu d’Estate — Sole dello Ionio, Pomodoro Fiaschetto & Frise',
    nota_stagionalita: 'In estate la cucina salentina riduce i fuochi e valorizza pomodori fiaschetto, melanzane, peperoni, origano selvatico e fichi fioroni maturati al sole: massimo gusto, minimi consumi energetici in cucina.',
    consiglio_antispreco: 'Le frise nascono storicamente come pane biscottato a lunga conservazione per evitare ogni spreco di grano; i pomodori troppo maturi diventano subito salsa fresca o gazpacho salentino.',
    portate: [
      {
        type: 'Antipasto',
        name: 'Frisa d’orzo sponzata con pomodoro fiaschetto di Torre Guaceto, origano e olio EVO',
        priceNet: 8,
        story_it: 'L’antico pane dei viaggiatori e dei pescatori salentini, rinfrescato con acqua e condito con pomodoro fiaschetto presidio Slow Food.',
        story_en: 'Traditional twice-baked barley bread moistened and topped with sun-ripened Torre Guaceto fiaschetto tomatoes, wild oregano, and olive oil.',
        olioL: 0.05, agrKg: 0.20, consKg: 0, vinoBt: 0
      },
      {
        type: 'Primo Piatto',
        name: 'Orecchiette di semola con salsa fresca di pomodoro, basilico e cacioricotta estivo',
        priceNet: 12,
        story_it: 'Il cacioricotta prodotto nei mesi caldi regala sapidità unica a una salsa di pomodoro veloce che profuma d’estate mediterranea.',
        story_en: 'Handmade orecchiette with fresh summer tomato sauce, sweet basil, and grated artisan cacioricotta cheese.',
        olioL: 0.05, agrKg: 0.15, consKg: 0, vinoBt: 0
      },
      {
        type: 'Secondo & Calice',
        name: 'Parmigiana leggera di melanzane dell’orto con calice di Negroamaro Rosato freddo',
        priceNet: 15,
        story_it: 'Melanzane grigliate a Km 0 stratificate con salsa leggera e formaggi locali, servite tiepide con un calice fresco della tradizione salentina.',
        story_en: 'Light grilled aubergine parmigiana from local summer gardens served with chilled Salento rosé wine.',
        olioL: 0, agrKg: 0, consKg: 0.15, vinoBt: 0.25
      }
    ]
  },
  AUTUNNO: {
    titolo_menu: 'Menu d’Autunno — Vendemmia, Zucca, Funghi Cardoncelli & Olio Nuovo',
    nota_stagionalita: 'L’autunno è la stagione della vendemmia e della raccolta delle olive: zucca, funghi cardoncelli, legumi appena essiccati, fichi secchi e mosto cotto raccontano la ricchezza della terra salentina.',
    consiglio_antispreco: 'Semi e bucce di zucca tostati al forno diventano guarnizioni croccanti per gli antipasti, azzerando gli scarti organici e alzando il valore percepito del piatto.',
    portate: [
      {
        type: 'Antipasto',
        name: 'Vellutata di zucca salentina con semi tostati, pane casereccio e filo di olio EVO',
        priceNet: 9,
        story_it: 'Colore caldo d’autunno e dolcezza naturale bilanciata dal pizzicore dell’olio extravergine di prima spremitura.',
        story_en: 'Velvety local pumpkin soup topped with toasted pumpkin seeds, rustic bread croutons, and early-harvest olive oil.',
        olioL: 0.05, agrKg: 0.20, consKg: 0, vinoBt: 0
      },
      {
        type: 'Primo Piatto',
        name: 'Minchiareddi di grano duro con funghi cardoncelli, pomodorini secchi e prezzemolo',
        priceNet: 13,
        story_it: 'Maccheroncini fatti al ferretto secondo la scuola delle nonne salentine, abbinati ai profumati cardoncelli autunnali.',
        story_en: 'Traditional hand-rolled Salento maccheroni with autumn cardoncelli mushrooms and sun-dried tomatoes.',
        olioL: 0.05, agrKg: 0.15, consKg: 0, vinoBt: 0
      },
      {
        type: 'Secondo & Calice',
        name: 'Tagliere di masseria con fichi secchi mandorlati, vincotto e Primitivo / Negroamaro DOP',
        priceNet: 15,
        story_it: 'Il rito della vendemmia nel piatto: formaggi locali esaltati dal vincotto d’uva e dai fichi essiccati al sole di fine estate.',
        story_en: 'Farmhouse cheese platter paired with almond-stuffed dried figs, grape must reduction (vincotto), and Primitivo/Negroamaro DOP.',
        olioL: 0, agrKg: 0, consKg: 0.15, vinoBt: 0.25
      }
    ]
  }
};

function extractJsonObject(text) {
  const raw = String(text || '').trim();
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : raw;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end <= start) return null;
  try { return JSON.parse(candidate.slice(start, end + 1)); } catch (_) { return null; }
}

function sanitizeMenu(parsed, fallback) {
  if (!parsed || !Array.isArray(parsed.portate) || parsed.portate.length < 3) return fallback;
  const types = ['Antipasto', 'Primo Piatto', 'Secondo & Calice'];
  const defaultDoses = [
    { olioL: 0.05, agrKg: 0.20, consKg: 0, vinoBt: 0 },
    { olioL: 0.05, agrKg: 0.15, consKg: 0, vinoBt: 0 },
    { olioL: 0, agrKg: 0, consKg: 0.15, vinoBt: 0.25 }
  ];
  const portate = parsed.portate.slice(0, 3).map((p, i) => ({
    type: String(p.type || types[i]).slice(0, 30),
    name: String(p.name || fallback.portate[i].name).slice(0, 120),
    priceNet: Math.max(5, Math.min(45, Math.round(Number(p.priceNet) || fallback.portate[i].priceNet))),
    story_it: String(p.story_it || fallback.portate[i].story_it).slice(0, 260),
    story_en: String(p.story_en || fallback.portate[i].story_en).slice(0, 260),
    olioL: defaultDoses[i].olioL,
    agrKg: defaultDoses[i].agrKg,
    consKg: defaultDoses[i].consKg,
    vinoBt: defaultDoses[i].vinoBt
  }));
  return {
    titolo_menu: String(parsed.titolo_menu || fallback.titolo_menu).slice(0, 110),
    nota_stagionalita: String(parsed.nota_stagionalita || fallback.nota_stagionalita).slice(0, 340),
    consiglio_antispreco: String(parsed.consiglio_antispreco || fallback.consiglio_antispreco).slice(0, 300),
    portate
  };
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method === 'GET') return res.status(200).json({ ok: true, agent: 'Executive Chef Stagionale Salento' });
  if (req.method !== 'POST') return res.status(405).json({ error: 'Metodo non consentito' });

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const stagione = ['PRIMAVERA', 'ESTATE', 'AUTUNNO', 'INVERNO'].includes(String(body.stagione || '').toUpperCase())
      ? String(body.stagione).toUpperCase()
      : 'INVERNO';
    const stileStruttura = String(body.stile_struttura || 'Agriturismo contadino tipo Tenuta Mezzana').slice(0, 100);
    const targetOspiti = String(body.target_ospiti || 'Famiglie e turisti amanti della tradizione').slice(0, 100);
    const codiceClasse = String(body.codice_classe || 'SALENTO40').trim().toUpperCase().slice(0, 40);
    const noteChef = String(body.note_chef || '').trim().slice(0, 220);

    // 1. Interroga dal vivo il catalogo di Salento SimulaMarket per coerenza di filiera
    let marketProducts = [];
    try {
      const mRes = await fetch(SIM_MARKET_API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'load_workspace', codice_classe: codiceClasse })
      });
      const mData = await mRes.json().catch(() => ({}));
      if (mRes.ok && Array.isArray(mData.catalogo)) {
        marketProducts = mData.catalogo.slice(0, 15).map((p) => `${p.titolo} (IVA ${p.aliquota_iva}%)`);
      }
    } catch (_) {}

    const fallback = SEASONAL_CURATED[stagione] || SEASONAL_CURATED.INVERNO;
    const prompt = [
      'Sei l’Agente IA "Executive Chef Stagionale & F&B Manager" di HotelScuola PMS (Salento, Puglia).',
      `Progetta un MENU STAGIONALE AUTENTICO SALENTINO A 3 PORTATE (Antipasto, Primo Piatto, Secondo & Calice) per:`,
      `- Stagione: ${stagione}`,
      `- Struttura: ${stileStruttura}`,
      `- Target ospiti: ${targetOspiti}`,
      noteChef ? `- Richiesta specifica dello studente: ${noteChef}` : '',
      marketProducts.length ? `- Prodotti disponibili oggi su Salento SimulaMarket: ${marketProducts.join('; ')}` : '',
      'VINCOLI RIGOROSI:',
      '1) Rispetta rigorosamente la STAGIONALITA agronomica del Salento (es. niente pomodori freschi d’inverno, niente cicorie/cavoli d’estate) e le tradizioni contadine (evita carni se agriturismo contadino vegetale/tradizionale tipo Tenuta Mezzana).',
      '2) Prezzi netti realistici per coperto (somma 3 portate tra € 30 e € 45, numeri interi).',
      '3) Includi una breve storia del piatto in italiano (story_it) e in inglese (story_en) e un consiglio pratico anti-spreco (Food Waste — Agenda 2030 Ob. 12).',
      'Rispondi SOLO con JSON valido:',
      '{"titolo_menu":"...","nota_stagionalita":"...","consiglio_antispreco":"...","portate":[{"type":"Antipasto","name":"...","priceNet":9,"story_it":"...","story_en":"..."},{"type":"Primo Piatto","name":"...","priceNet":12,"story_it":"...","story_en":"..."},{"type":"Secondo & Calice","name":"...","priceNet":15,"story_it":"...","story_en":"..."}]}'
    ].filter(Boolean).join('\n');

    let parsed = null;
    let engine = 'curated-salento-chef';

    const apiKey = (process.env.GEMINI_API_KEY || '').trim();
    if (apiKey) {
      for (const mdl of ['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.0-flash']) {
        try {
          const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${mdl}:generateContent?key=${encodeURIComponent(apiKey)}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ role: 'user', parts: [{ text: prompt }] }],
              generationConfig: { maxOutputTokens: 1200, responseMimeType: 'application/json' }
            })
          });
          const d = await r.json().catch(() => ({}));
          if (r.ok) {
            const txt = (d?.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('\n');
            const obj = extractJsonObject(txt);
            if (obj && Array.isArray(obj.portate)) { parsed = obj; engine = `gemini-direct:${mdl}`; break; }
          }
        } catch (_) {}
      }
    }

    if (!parsed) {
      try {
        const r = await fetch(CONTASCUOLA_TUTOR_BRIDGE, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            stile: 'semplice',
            contesto: 'Modalità JSON Executive Chef: rispondi esclusivamente con JSON valido senza testo extra.',
            messages: [{ role: 'user', content: prompt }]
          })
        });
        const d = await r.json().catch(() => ({}));
        if (r.ok && d.risposta) {
          const obj = extractJsonObject(d.risposta);
          if (obj && Array.isArray(obj.portate)) { parsed = obj; engine = `gemini-bridge:${d.model || 'contascuola'}`; }
        }
      } catch (_) {}
    }

    const menu = sanitizeMenu(parsed, fallback);
    return res.status(200).json({
      ok: true,
      stagione,
      engine,
      market_products_count: marketProducts.length,
      menu
    });
  } catch (err) {
    return res.status(500).json({ error: 'Errore Agente Chef Stagionale: ' + (err?.message || String(err)) });
  }
};
