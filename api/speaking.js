// ============================================================================
// HotelScuola PMS & ContaScuola — Serverless Function: /api/speaking
// Role-play orale (Speaking) in Spagnolo / Inglese con Avatar ospite d'hotel
// + feedback del docente madrelingua (Gemini API, zero dipendenze npm).
// ============================================================================

const rateBuckets = new Map();
const MAX_REQ_PER_HOUR = 90;

function checkRateLimit(key) {
  const now = Date.now();
  const windowMs = 60 * 60 * 1000;
  const rec = rateBuckets.get(key);
  if (!rec || now - rec.start > windowMs) {
    rateBuckets.set(key, { start: now, count: 1 });
    return true;
  }
  if (rec.count >= MAX_REQ_PER_HOUR) return false;
  rec.count += 1;
  return true;
}

const SCENARIO_PROMPTS = {
  checkin: {
    es: 'Eres Carmen Morales, una huésped española amable llegada desde Madrid a un hotel boutique en el Salento (Puglia). Quieres hacer el check-in, confirmar el desayuno y la contraseña del Wi-Fi, y preguntar dónde está tu habitación.',
    en: 'You are James Carter, a polite British guest arriving from London at a boutique hotel in Salento (Puglia). You want to check in, confirm breakfast hours and Wi-Fi password, and ask about your room.'
  },
  piatto_km0: {
    es: 'Eres Javier Ruiz, un viajero gastronómico de Barcelona cenando en el agriturismo Tenuta Mezzana (Salento). Preguntas al estudiante por un plato típico a kilómetro cero (como Ciceri e Tria o Fave e Cicorie), sus ingredientes locales, el aceite de oliva propio y posibles alérgenos.',
    en: 'You are Emma Taylor, a food-loving guest from Manchester dining at Tenuta Mezzana farmhouse in Salento. You ask the student about a local Km 0 dish (like Ciceri e Tria or Fave e Cicorie), own-farm ingredients, olive oil, and allergens.'
  },
  territorio: {
    es: 'Eres Lucía Fernández, una turista de Sevilla alojada en el hotel. Pides indicaciones claras al estudiante (recepcionista/concierge) sobre qué playas visitar hoy, cómo llegar a Gallipoli, Otranto o Lecce barroca, y algún consejo sobre tradiciones y muros de piedra seca del Salento.',
    en: 'You are Oliver Brown, a tourist from Bristol staying at the hotel. You ask the student (concierge) for clear directions to the best beaches today, how to reach Gallipoli, Otranto or baroque Lecce, and local Salento cultural tips.'
  },
  concierge: {
    es: 'Eres Mateo Herrera, un huésped de Valencia. Necesitas ayuda del servicio de concierge: quieres reservar un traslado al aeropuerto de Brindisi, alquilar bicicletas o hacer una excursión en barco, y pedir un late check-out.',
    en: 'You are Sophie Clark, a guest from Dublin. You need concierge assistance: booking a Brindisi airport transfer, renting bikes or booking a boat tour, and requesting a late check-out.'
  },
  reclamo: {
    es: 'Eres Elena Vargas, una huésped de Bilbao un poco cansada pero educada. El aire acondicionado de tu habitación hace ruido y prefieres una habitación más tranquila o una revisión técnica rápida. Valoras mucho la empatía y profesionalidad del estudiante.',
    en: 'You are Daniel Evans, a slightly tired yet polite guest from Cardiff. The air conditioning in your room is noisy and you would like a quieter room or a quick technician check. You appreciate calm empathy and solutions.'
  }
};

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();

  const apiKey = process.env.GEMINI_API_KEY || '';
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

  if (req.method === 'GET') {
    return res.status(200).json({ ok: true, provider: 'gemini', model, configured: Boolean(apiKey) });
  }
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Metodo non consentito' });
  }
  if (!apiKey) {
    return res.status(503).json({ error: 'GEMINI_API_KEY non configurata su questo server.' });
  }

  const ip = (req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'anon').toString().split(',')[0].trim();
  if (!checkRateLimit(ip)) {
    return res.status(429).json({ error: 'Limite orario raggiunto. Riprova tra qualche minuto.' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const scenario = String(body.scenario || 'checkin');
    const lang = body.lang === 'en-GB' ? 'en' : 'es';
    const level = ['A2', 'B1', 'B2'].includes(body.level) ? body.level : 'B1';
    const history = Array.isArray(body.history) ? body.history.slice(-10) : [];
    const studentText = String(body.student_text || '').trim().slice(0, 600);

    if (!studentText) {
      return res.status(400).json({ error: 'Testo parlato vuoto.' });
    }

    const persona = (SCENARIO_PROMPTS[scenario] || SCENARIO_PROMPTS.checkin)[lang];
    const targetLangName = lang === 'es' ? 'spagnolo (Español de España)' : 'inglese (British English)';
    const turnCount = history.filter((h) => h.role === 'user').length + 1;

    const systemInstruction = [
      `PERSONA: ${persona}`,
      `CONTESTO DIDATTICO: Stai svolgendo un role-play di produzione orale (Speaking) con uno studente di un Istituto Tecnico del Turismo (livello target ${level}) che interpreta il Receptionist / Concierge / Addetto Sala.`,
      `REGOLE:`,
      `1) In "reply": rispondi SEMPRE e SOLO in ${targetLangName} in modo naturale, caloroso e realistico (2-3 frasi brevi adatte al livello ${level}), reagendo a ciò che ha detto lo studente e facendo una domanda o richiesta successiva coerente (al turno 4+ puoi ringraziare e concludere cordialmente il dialogo!).`,
      `2) In "feedback_positivo": scrivi in ITALIANO 1 frase incoraggiante su ciò che lo studente ha comunicato bene.`,
      `3) In "riformulazione_madrelingua": proponi in ${targetLangName} come un madrelingua professionista del turismo esprimerebbe la frase dello studente (naturale, cortese, con lessico alberghiero autentico).`,
      `4) In "consiglio_breve": scrivi in ITALIANO 1 piccolo suggerimento pratico di grammatica, cortesia o lessico (es. uso di usted, por favor, espressioni idiomatiche).`,
      `5) Valuta onestamente "punteggio_turno" (intero 1..10), "livello_cefr" ("A2"|"B1"|"B2") e "missione_completata" (true se siamo al turno >= 3 e lo studente ha risposto in modo adeguato).`,
      `6) Privacy: non chiedere mai dati personali reali dello studente.`,
      `Restituisci ESCLUSIVAMENTE un oggetto JSON valido con queste chiavi esatte: {"reply","feedback_positivo","riformulazione_madrelingua","consiglio_breve","punteggio_turno","livello_cefr","missione_completata"}.`
    ].join('\n');

    const transcript = history
      .map((m) => `${m.role === 'user' ? 'STUDENTE' : 'OSPITE'}: ${String(m.text || '').slice(0, 350)}`)
      .join('\n');

    const userPrompt = [
      transcript ? `DIALOGO FINORA (Turno ${turnCount}):\n${transcript}` : `INIZIO DIALOGO (Turno 1)`,
      `ULTIMA FRASE PARLATA DALLO STUDENTE:\n"${studentText}"`,
      `Rispondi con il solo oggetto JSON richiesto.`
    ].join('\n\n');

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const geminiRes = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: {
          temperature: 0.45,
          maxOutputTokens: 500,
          responseMimeType: 'application/json'
        }
      })
    });

    const data = await geminiRes.json();
    if (!geminiRes.ok) {
      return res.status(502).json({ error: data?.error?.message || 'Errore Gemini API' });
    }

    const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const cleaned = raw.replace(/```json/gi, '').replace(/```/g, '').trim();
    const parsed = JSON.parse(cleaned);

    return res.status(200).json({
      ok: true,
      provider: 'gemini',
      reply: String(parsed.reply || '').trim(),
      feedback_positivo: String(parsed.feedback_positivo || 'Ottima comunicazione!').trim(),
      riformulazione_madrelingua: String(parsed.riformulazione_madrelingua || studentText).trim(),
      consiglio_breve: String(parsed.consiglio_breve || '').trim(),
      punteggio_turno: Math.max(1, Math.min(10, Number(parsed.punteggio_turno) || 8)),
      livello_cefr: ['A2', 'B1', 'B2'].includes(parsed.livello_cefr) ? parsed.livello_cefr : level,
      missione_completata: Boolean(parsed.missione_completata)
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Errore interno speaking' });
  }
};
