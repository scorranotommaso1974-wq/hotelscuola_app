/* ==========================================================================
   HotelScuola PMS — Tutor Adattivo & Mini-Ologramma SVG Leggero
   Calibrato sugli ID reali di HotelScuola PMS (zero WebGL, zero MutationObserver)
   ========================================================================== */
(function () {
  'use strict';

  const IDLE_TIMEOUT_MS = 45000; // 45 secondi di pausa operativa
  const STATE = {
    enabled: localStorage.getItem('hs_adaptive_tutor') !== 'off',
    activeTab: 'frontdesk',
    modalAttempts: 0,
    idleTimer: null,
    dismissedForTab: false,
    stepLevel: 0
  };

  function injectStyles() {
    if (document.getElementById('hs-adaptive-styles')) return;
    const style = document.createElement('style');
    style.id = 'hs-adaptive-styles';
    style.textContent = `
      @keyframes hsHoloPulse {
        0%, 100% { box-shadow: 0 0 0 0 rgba(15, 118, 110, 0.5); transform: translateY(0); }
        50% { box-shadow: 0 0 0 8px rgba(15, 118, 110, 0); transform: translateY(-2px); }
      }
      @keyframes hsHoloScan {
        0% { transform: translateY(-100%); opacity: 0.2; }
        50% { opacity: 0.65; }
        100% { transform: translateY(100%); opacity: 0.2; }
      }
      @keyframes hsHoloWave {
        0%, 100% { transform: scaleY(0.35); }
        50% { transform: scaleY(1); }
      }
      .hs-holo-nudge {
        position: fixed;
        right: 16px;
        bottom: 18px;
        z-index: 980;
        width: min(370px, calc(100vw - 32px));
        border-radius: 16px;
        padding: 14px;
        background: linear-gradient(145deg, rgba(15, 23, 42, 0.96), rgba(17, 94, 89, 0.96));
        color: #f8fafc;
        border: 1px solid rgba(94, 234, 212, 0.55);
        box-shadow: 0 14px 32px rgba(15, 23, 42, 0.35);
        backdrop-filter: blur(8px);
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .hs-holo-nudge.hidden {
        display: none !important;
      }
      .hs-holo-head {
        display: flex;
        align-items: center;
        gap: 11px;
      }
      .hs-holo-projector {
        position: relative;
        width: 46px;
        height: 46px;
        border-radius: 50%;
        background: radial-gradient(circle at 35% 35%, #2dd4bf, #0f766e 70%, #0f172a);
        border: 2px solid #5eead4;
        display: grid;
        place-items: center;
        overflow: hidden;
        flex-shrink: 0;
        animation: hsHoloPulse 2.4s infinite;
      }
      .hs-holo-projector::after {
        content: "";
        position: absolute;
        inset: 0;
        background: linear-gradient(transparent, rgba(153, 246, 228, 0.45), transparent);
        animation: hsHoloScan 2.2s linear infinite;
        pointer-events: none;
      }
      .hs-holo-bars {
        display: inline-flex;
        align-items: center;
        gap: 2px;
        height: 12px;
        margin-left: auto;
      }
      .hs-holo-bars span {
        width: 3px;
        height: 100%;
        border-radius: 2px;
        background: #5eead4;
        animation: hsHoloWave 0.9s ease-in-out infinite;
      }
      .hs-holo-bars span:nth-child(2) { animation-delay: 0.2s; }
      .hs-holo-bars span:nth-child(3) { animation-delay: 0.4s; }
      .hs-holo-body {
        font-size: 13px;
        line-height: 1.45;
        color: #e2e8f0;
      }
      .hs-holo-actions {
        display: flex;
        gap: 7px;
        flex-wrap: wrap;
      }
      .hs-holo-btn {
        border: 1px solid rgba(153, 246, 228, 0.4);
        background: rgba(255, 255, 255, 0.12);
        color: #fff;
        padding: 6px 10px;
        border-radius: 9px;
        font-size: 12px;
        font-weight: 700;
        cursor: pointer;
        font-family: inherit;
      }
      .hs-holo-btn:hover {
        background: rgba(255, 255, 255, 0.22);
      }
      .hs-holo-btn-primary {
        background: #2dd4bf;
        color: #0f172a;
        border-color: #2dd4bf;
      }
      .hs-holo-btn-primary:hover {
        background: #5eead4;
      }
    `;
    document.head.appendChild(style);
  }

  function createHoloWidget() {
    if (document.getElementById('hs-adaptive-holo')) return;
    const box = document.createElement('aside');
    box.id = 'hs-adaptive-holo';
    box.className = 'hs-holo-nudge hidden';
    box.setAttribute('aria-live', 'polite');
    box.innerHTML = `
      <div class="hs-holo-head">
        <div class="hs-holo-projector" aria-hidden="true">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none">
            <path d="M12 3C9.5 3 8 4.6 8 6.8V8.5H16V6.8C16 4.6 14.5 3 12 3Z" stroke="#ccfbf1" stroke-width="1.8" fill="rgba(45,212,191,0.2)"/>
            <path d="M5 19C5 15.2 8.1 13 12 13C15.9 13 19 15.2 19 19" stroke="#ffffff" stroke-width="1.9" stroke-linecap="round"/>
            <path d="M10.5 13.2L12 16.5L13.5 13.2" stroke="#5eead4" stroke-width="1.6" stroke-linejoin="round"/>
          </svg>
        </div>
        <div style="min-width:0;">
          <strong id="hs-holo-title" style="font-size:13.5px;display:block;color:#5eead4;">Front Office Coach</strong>
          <span id="hs-holo-sub" style="font-size:11px;color:#cbd5e1;">Tutor adattivo HotelScuola PMS</span>
        </div>
        <div class="hs-holo-bars" aria-hidden="true"><span></span><span></span><span></span></div>
      </div>
      <div id="hs-holo-msg" class="hs-holo-body"></div>
      <div class="hs-holo-actions">
        <button id="hs-holo-help" type="button" class="hs-holo-btn hs-holo-btn-primary">💡 Suggerimento passo-passo</button>
        <button id="hs-holo-audio" type="button" class="hs-holo-btn">🔊 Ascolta</button>
        <button id="hs-holo-close" type="button" class="hs-holo-btn" style="margin-left:auto;">Ok, procedo</button>
      </div>
    `;
    document.body.appendChild(box);

    document.getElementById('hs-holo-close').addEventListener('click', () => {
      STATE.dismissedForTab = true;
      hideHolo();
    });

  function pickBestItalianVoice() {
      const voices = window.speechSynthesis ? window.speechSynthesis.getVoices() : [];
      const itVoices = voices.filter((v) => /^it(-|_|$)/i.test(v.lang));
      if (!itVoices.length) return null;

      const preferredPatterns = [
        /Google\s+italiano/i,
        /Natural/i,
        /Online/i,
        /Isabella/i,
        /Diego/i,
        /Alice/i,
        /Federica/i
      ];
      for (const pattern of preferredPatterns) {
        const match = itVoices.find((v) => pattern.test(v.name));
        if (match) return match;
      }
      return itVoices[0];
    }

    function speakNaturalItalian(text) {
      if (!('speechSynthesis' in window) || !text) return;
      window.speechSynthesis.cancel();

      const runSpeak = () => {
        const u = new SpeechSynthesisUtterance(text);
        u.lang = 'it-IT';
        const bestVoice = pickBestItalianVoice();
        if (bestVoice) u.voice = bestVoice;
        u.rate = 0.94;
        u.pitch = 1.03;
        window.speechSynthesis.speak(u);
      };

      if (window.speechSynthesis.getVoices().length === 0) {
        window.speechSynthesis.onvoiceschanged = () => {
          window.speechSynthesis.onvoiceschanged = null;
          runSpeak();
        };
      } else {
        runSpeak();
      }
    }

    document.getElementById('hs-holo-audio').addEventListener('click', () => {
      const txt = document.getElementById('hs-holo-msg')?.textContent || '';
      speakNaturalItalian(txt);
    });

    document.getElementById('hs-holo-help').addEventListener('click', () => {
      STATE.stepLevel++;
      const advice = getContextAdvice();
      document.getElementById('hs-holo-msg').textContent =
        STATE.stepLevel === 1 ? advice.step1 : advice.step2;
      if (STATE.stepLevel >= 2) {
        document.getElementById('hs-holo-help').textContent = '✅ Schema chiaro';
      }
    });
  }

  function addTopbarToggle() {
    const actions = document.querySelector('.topbar-actions');
    if (!actions || document.getElementById('btn-hs-adaptive-toggle')) return;
    const btn = document.createElement('button');
    btn.id = 'btn-hs-adaptive-toggle';
    btn.type = 'button';
    btn.className = 'btn btn-ghost-light btn-sm';
    const sync = () => {
      btn.textContent = STATE.enabled ? '🧭 Tutor: ON' : '🧭 Tutor: OFF';
      btn.title = 'Attiva o disattiva il supporto adattivo automatico per gli studenti';
    };
    sync();
    btn.addEventListener('click', () => {
      STATE.enabled = !STATE.enabled;
      localStorage.setItem('hs_adaptive_tutor', STATE.enabled ? 'on' : 'off');
      if (!STATE.enabled) hideHolo();
      sync();
    });
    const docBtn = document.getElementById('btn-nav-docente');
    if (docBtn) actions.insertBefore(btn, docBtn);
    else actions.appendChild(btn);
  }

  function getContextAdvice() {
    const tab = STATE.activeTab;
    const arrivalsCard = document.getElementById('fd-booking-arrivals-card');
    const hasPendingArrivals = arrivalsCard && !arrivalsCard.classList.contains('hidden');

    const map = {
      frontdesk: {
        short: hasPendingArrivals
          ? "Ci sono prenotazioni online dal Booking di classe in attesa di Check-in! Vuoi vedere come registrarle?"
          : "Stai lavorando al Front Desk. Ricorda: check-in → addebito extra → check-out con documento fiscale.",
        step1: "1) Per un nuovo ospite clicca '➕ Nuovo Check-in' (o clicca su una cella libera del Planning). 2) Al Check-out controlla la Maincourante: alloggio ed extra hanno IVA 10%, mentre l'imposta di soggiorno è esclusa Art. 15.",
        step2: "Al Check-out, scegli Documento Commerciale (privati) o Fattura (aziende/agenzie): il documento passa automaticamente nella coda PMS di ContaScuola per la Partita Doppia!"
      },
      housekeeping: {
        short: "Nel quadro Governante puoi aggiornare lo stato pulizia delle camere dopo ogni check-out.",
        step1: "1) Individua le camere segnate 'Da pulire' dopo la partenza dell'ospite. 2) Registra l'intervento per renderle di nuovo 'Pulite / Pronte' al Front Desk.",
        step2: "Solo le camere pulite e libere possono essere assegnate senza ritardi ai nuovi arrivi di giornata."
      },
      ristorante: {
        short: "Per addebitare una comanda Ristorante/Bar serve almeno una camera 'In Casa' selezionata in alto.",
        step1: "1) Scegli la camera/ospite dal menu a tendina a destra. 2) Aggiungi i piatti dal menù (controllando allergeni e Food Cost) e clicca 'Invia Comanda & Addebita'.",
        step2: "L'importo della comanda confluisce nella colonna Ristorante della Maincourante e verrà fatturato al Check-out con IVA 10%."
      },
      spa: {
        short: "Vuoi prenotare un percorso Spa? Collega prima il trattamento alla camera dell'ospite in casa.",
        step1: "1) Seleziona l'ospite in casa nel modulo a destra. 2) Scegli il trattamento dal catalogo, indica l'orario/cabina e conferma.",
        step2: "L'addebito Spa finisce direttamente sul conto camera (Folio) della Maincourante."
      },
      tulps: {
        short: "Ricorda l'obbligo di legge: le schedine Alloggiati Web vanno trasmesse entro 24 ore dall'arrivo!",
        step1: "1) Controlla i codici Alloggiato: 16 (Ospite singolo), 17 (Capofamiglia), 18 (Capogruppo) richiedono gli estremi del documento; 19 e 20 (Familiari/Membri) no.",
        step2: "Dopo la trasmissione PS, registra anche la movimentazione statistica giornaliera nel Modello ISTAT C/59 qui sotto."
      },
      economato: {
        short: "Stai preparando un ordine/fattura passiva. Controlla l'aliquota IVA prima di inviarla a ContaScuola.",
        step1: "1) Inserisci fornitore, descrizione e imponibile. 2) Usa 10% per derrate alimentari e servizi alberghieri, 4% per beni di prima necessità, 22% per attrezzature/utenze.",
        step2: "Cliccando '📤 Salva & Invia a ContaScuola', la fattura passiva apparirà subito in Prima Nota per essere registrata in Dare (Costo + IVA credito) e Avere (Debiti v/fornitori)."
      },
      clienti: {
        short: "Nel CRM puoi salvare profili fittizi di privati, aziende o Tour Operator per velocizzare Check-in e fatture.",
        step1: "1) Usa '✨ Carica 5 Clienti Simulati' oppure '➕ Nuovo Cliente' inserendo solo dati di fantasia (GDPR).",
        step2: "Per Aziende e Tour Operator inserisci la Partita IVA simulata così la fatturazione al Check-out sarà precompilata."
      },
      config: {
        short: "Qui personalizzi identità, camere, menù, Food Cost e il collegamento al codice classe di ContaScuola.",
        step1: "1) Verifica che 'ContaScuola — Codice Classe' e 'Codice Studente' coincidano con quelli usati nell'app di ragioneria.",
        step2: "2) Spunta 'Pubblica nella Vetrina Booking di Classe' per permettere ai compagni di prenotare nel tuo hotel con il Wallet!"
      }
    };

    return map[tab] || map.frontdesk;
  }

  function showHolo(title, text) {
    if (!STATE.enabled || STATE.dismissedForTab) return;
    const pmsView = document.getElementById('view-pms');
    const box = document.getElementById('hs-adaptive-holo');
    if (!box || !pmsView || pmsView.classList.contains('hidden')) return;

    document.getElementById('hs-holo-title').textContent = title;
    document.getElementById('hs-holo-msg').textContent = text;
    document.getElementById('hs-holo-help').textContent = '💡 Suggerimento passo-passo';
    STATE.stepLevel = 0;
    box.classList.remove('hidden');
  }

  function hideHolo() {
    document.getElementById('hs-adaptive-holo')?.classList.add('hidden');
  }

  function resetIdleTimer() {
    clearTimeout(STATE.idleTimer);
    if (!STATE.enabled || STATE.dismissedForTab) return;

    STATE.idleTimer = setTimeout(() => {
      const pmsView = document.getElementById('view-pms');
      if (!pmsView || pmsView.classList.contains('hidden')) return;
      const advice = getContextAdvice();
      showHolo('Front Office Coach · Pausa rilevata', advice.short);
    }, IDLE_TIMEOUT_MS);
  }

  function bindEvents() {
    //Cambio scheda PMS
    const tabsBar = document.getElementById('pms-tabs');
    if (tabsBar) {
      tabsBar.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-tab]');
        if (!btn) return;
        STATE.activeTab = btn.dataset.tab;
        STATE.dismissedForTab = false;
        STATE.modalAttempts = 0;
        hideHolo();
        resetIdleTimer();
      });
    }

    // Monitora tentativi ripetuti dentro le modali (Check-in, Check-out, Addebiti)
    const modal = document.getElementById('modal-backdrop');
    if (modal) {
      modal.addEventListener('click', (e) => {
        const submitBtn = e.target.closest('button[type="submit"], .btn-primary');
        if (!submitBtn) return;
        setTimeout(() => {
          // Se dopo 200ms la modale è ancora aperta, la validazione ha bloccato l'invio
          if (!modal.classList.contains('hidden')) {
            STATE.modalAttempts++;
            if (STATE.modalAttempts >= 2) {
              STATE.dismissedForTab = false;
              showHolo(
                `Front Office Coach · Controllo campi (${STATE.modalAttempts}° tentativo)`,
                "Alcuni dati obbligatori della scheda mancano o non sono validi (es. date check-out successive al check-in, camera pulita o documento ospite). Controlla i campi evidenziati!"
              );
            }
          } else {
            STATE.modalAttempts = 0;
            hideHolo();
          }
        }, 200);
      });
    }

    // Reset timer su attività utente
    ['input', 'change', 'click'].forEach((evt) => {
      document.addEventListener(evt, (e) => {
        if (e.target && e.target.closest('#hs-adaptive-holo')) return;
        resetIdleTimer();
      }, { passive: true });
    });
  }

  window.addEventListener('DOMContentLoaded', () => {
    injectStyles();
    createHoloWidget();
    addTopbarToggle();
    bindEvents();
    resetIdleTimer();
  });
})();