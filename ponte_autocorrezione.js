/**
 * ============================================================================
 * ponte_autocorrezione.js
 * Modulo completo di Bridge PMS -> ContaScuola e Autocorrezione Scritture
 * Allineato con window.PIANO_CONTI_ITE
 * ============================================================================
 */

const SoluzioniEserciziPonte = {
  1: {
    titolo: "Caso 1: Incasso Caparra Confirmatoria",
    quadratura: 250.00,
    righeAttese: [
      { conto: "06.01", nome: "Banca X c/c", dare: 250.00, avere: 0 },
      { conto: "14.04", nome: "Clienti c/acconti", dare: 0, avere: 250.00 }
    ],
    controlliCritici: (righe) => {
      const err = [];
      if (righe.some(r => r.conto && r.conto.startsWith("30."))) {
        err.push("ERRORE CONCETTUALE: La caparra non è un ricavo d'esercizio. Il servizio non è ancora stato prestato!");
      }
      return err;
    }
  },

  2: {
    titolo: "Caso 2: Check-out con IVA mista e Imposta di Soggiorno",
    quadratura: 1149.00,
    righeAttese: [
      { conto: "05.01", nome: "Crediti v/clienti", dare: 1149.00, avere: 0 },
      { conto: "30.09", nome: "Ricavi prestazioni alberghiere (Alloggio)", dare: 0, avere: 640.00 },
      { conto: "30.10", nome: "Ricavi ristorazione e bar", dare: 0, avere: 220.00 },
      { conto: "30.03", nome: "Ricavi per prestazioni", dare: 0, avere: 150.00 },
      { conto: "16.02", nome: "IVA ns/debito", dare: 0, avere: 119.00 },
      { conto: "14.13", nome: "Debiti v/Comune per imposta di soggiorno", dare: 0, avere: 20.00 }
    ],
    controlliCritici: (righe) => {
      const err = [];
      const debComune = righe.find(r => r.conto.startsWith("14.13") || r.conto.toLowerCase().includes("imposta di soggiorno"));
      if (!debComune || debComune.avere !== 20.00) {
        err.push("ATTENZIONE ALL'IMPOSTA DI SOGGIORNO: I 20,00 € riscossi per il Comune sono un debito (VF- in AVERE) e non un ricavo.");
      }
      const ivaDebito = righe.find(r => r.conto.startsWith("16.02") || r.conto.toLowerCase().includes("iva ns/debito"));
      if (!ivaDebito || ivaDebito.avere !== 119.00) {
        err.push("CALCOLO IVA: L'IVA a debito totale deve essere di € 119,00 (€ 64 alloggio + € 22 bar + € 33 transfer).");
      }
      return err;
    }
  },

  3: {
    titolo: "Caso 3: Regolamento POS e Storno Caparra",
    quadratura: 1149.00,
    righeAttese: [
      { conto: "06.01", nome: "Banca X c/c", dare: 899.00, avere: 0 },
      { conto: "14.04", nome: "Clienti c/acconti", dare: 250.00, avere: 0 },
      { conto: "05.01", nome: "Crediti v/clienti", dare: 0, avere: 1149.00 }
    ],
    controlliCritici: (righe) => {
      const err = [];
      const caparra = righe.find(r => r.conto.startsWith("14.04") || r.conto.toLowerCase().includes("clienti c/acconti"));
      if (caparra && caparra.avere > 0) {
        err.push("SEZIONE ERRATA: Al momento del check-out la caparra/acconto va stornata in DARE per estinguere il debito verso il cliente.");
      }
      return err;
    }
  },

  4: {
    titolo: "Caso 4: Fattura Commissioni OTA",
    quadratura: 732.00,
    righeAttese: [
      { conto: "20.17", nome: "Provvigioni passive OTA (Booking/Expedia)", dare: 600.00, avere: 0 },
      { conto: "16.01", nome: "IVA ns/credito", dare: 132.00, avere: 0 },
      { conto: "14.01", nome: "Debiti v/fornitori", dare: 0, avere: 732.00 }
    ],
    controlliCritici: (righe) => {
      const err = [];
      if (righe.some(r => r.conto.startsWith("16.02") || r.conto.toLowerCase().includes("iva ns/debito"))) {
        err.push("CONTO IVA ERRATO: Sulla fattura ricevuta dall'OTA l'IVA è a credito (16.01 in DARE), non a debito.");
      }
      return err;
    }
  },

  5: {
    titolo: "Caso 5: Economato - Acquisto Derrate F&B",
    quadratura: 520.00,
    righeAttese: [
      { conto: "20.05", nome: "Derrate alimentari e bevande c/acquisti", dare: 500.00, avere: 0 },
      { conto: "16.01", nome: "IVA ns/credito", dare: 20.00, avere: 0 },
      { conto: "14.01", nome: "Debiti v/fornitori", dare: 0, avere: 520.00 }
    ],
    controlliCritici: () => []
  }
};

/**
 * Funzione principale di validazione
 */
function validaScritturaStudente(numeroCaso, righeInserite) {
  const soluzione = SoluzioniEserciziPonte[numeroCaso];
  if (!soluzione) {
    return { voto: 2, superato: false, caso: "Sconosciuto", giudizio: "Caso non trovato", dettagli: ["Caso non trovato."] };
  }

  let punteggio = 10;
  const feedback = [];
  const penalita = 2;

  const righeValide = righeInserite
    .filter(r => r.conto && (Number(r.dare) > 0 || Number(r.avere) > 0))
    .map(r => ({
      conto: r.conto.trim(),
      dare: parseFloat(Number(r.dare || 0).toFixed(2)),
      avere: parseFloat(Number(r.avere || 0).toFixed(2))
    }));

  if (righeValide.length === 0) {
    return {
      caso: soluzione.titolo,
      voto: 2,
      superato: false,
      giudizio: "Nessun dato inserito.",
      dettagli: ["Nessuna riga contabile registrata nella scrittura."]
    };
  }

  const totDare = parseFloat(righeValide.reduce((acc, r) => acc + r.dare, 0).toFixed(2));
  const totAvere = parseFloat(righeValide.reduce((acc, r) => acc + r.avere, 0).toFixed(2));
  const sbilancio = parseFloat(Math.abs(totDare - totAvere).toFixed(2));

  if (sbilancio !== 0) {
    punteggio -= 3;
    feedback.push(`❌ SBILANCIO CONTABILE: Totale Dare (€ ${totDare.toFixed(2)}) ≠ Totale Avere (€ ${totAvere.toFixed(2)}). Differenza: € ${sbilancio.toFixed(2)}`);
  } else {
    feedback.push(`✓ Quadratura verificata: Dare e Avere bilanciano a € ${totDare.toFixed(2)}`);
  }

  if (totDare !== soluzione.quadratura) {
    punteggio -= 2;
    feedback.push(`⚠️ IMPORTO GLOBALE ERRATO: Il valore complessivo atteso della transazione era € ${soluzione.quadratura.toFixed(2)}, inserito € ${totDare.toFixed(2)}`);
  }

  soluzione.righeAttese.forEach(attesa => {
    const trovata = righeValide.find(r =>
      r.conto.startsWith(attesa.conto) || r.conto.toLowerCase().includes(attesa.nome.toLowerCase())
    );

    if (!trovata) {
      punteggio -= penalita;
      feedback.push(`❌ MANCA IL CONTO: '${attesa.conto} - ${attesa.nome}'`);
    } else {
      if (attesa.dare > 0 && trovata.dare !== attesa.dare) {
        punteggio -= 1.5;
        feedback.push(`⚠️ VALORE IN DARE NON CORRETTO per '${attesa.nome}': atteso € ${attesa.dare.toFixed(2)}, trovato € ${trovata.dare.toFixed(2)}`);
      }
      if (attesa.avere > 0 && trovata.avere !== attesa.avere) {
        punteggio -= 1.5;
        feedback.push(`⚠️ VALORE IN AVERE NON CORRETTO per '${attesa.nome}': atteso € ${attesa.avere.toFixed(2)}, trovato € ${trovata.avere.toFixed(2)}`);
      }
    }
  });

  if (soluzione.controlliCritici) {
    const erroriCritici = soluzione.controlliCritici(righeValide);
    erroriCritici.forEach(err => {
      punteggio -= 2;
      feedback.push(`💡 ${err}`);
    });
  }

  const votoFinale = Math.max(2, Math.min(10, Math.round(punteggio)));
  const superato = votoFinale >= 6;

  return {
    caso: soluzione.titolo,
    voto: votoFinale,
    superato: superato,
    giudizio: superato
      ? (votoFinale >= 8 ? "Ottimo lavoro! Scrittura impeccabile." : "Sufficiente, ma con alcune imprecisioni.")
      : "Non superato: rivedi le regole di quadratura e natura dei conti.",
    dettagli: feedback
  };
}

/**
 * Legge le righe inserite in Prima Nota e lancia la verifica
 */
function eseguiTestEsercizio(numeroCaso) {
  const righeRaccolte = [];
  const rows = document.querySelectorAll("#pn-rows tr");

  rows.forEach(tr => {
    const selConto = tr.querySelector(".pn-input-conto");
    const inpDare = tr.querySelector(".pn-input-dare");
    const inpAvere = tr.querySelector(".pn-input-avere");
    if (selConto) {
      righeRaccolte.push({
        conto: selConto.value,
        dare: parseFloat(inpDare?.value || 0),
        avere: parseFloat(inpAvere?.value || 0)
      });
    }
  });

  const report = validaScritturaStudente(numeroCaso, righeRaccolte);
  mostraModalRisultato(report);
}

/**
 * Mostra il report di correzione nella modal di ContaScuola (o fallback alert)
 */
function mostraModalRisultato(report) {
  const coloreVoto = report.voto >= 6 ? "#16a34a" : "#dc2626";
  const htmlRisultato = `
    <div style="font-family: sans-serif; padding: 10px;">
      <h3 style="margin-top:0;">Esito Correzione: ${report.caso}</h3>
      <div style="font-size: 26px; font-weight: bold; color: ${coloreVoto}; margin: 10px 0;">
        Voto: ${report.voto}/10 — ${report.superato ? "SUPERATO ✓" : "DA RIVEDERE ✕"}
      </div>
      <p><em>${report.giudizio}</em></p>
      <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 14px 0;">
      <ul style="line-height: 1.6; font-size: 13.5px; padding-left: 20px;">
        ${report.dettagli.map(d => `<li>${d}</li>`).join("")}
      </ul>
    </div>
  `;

  if (typeof openModal === "function") {
    openModal("Report Esercitazione Hotel", htmlRisultato);
  } else {
    alert(`Esito: Voto ${report.voto}/10\n\n` + report.dettagli.join("\n"));
  }
}

/**
 * Listener automatico al caricamento di index.html:
 * Se esiste un esercizio salvato dal bridge ponte_hotel.html, lo carica in Prima Nota
 */
window.addEventListener("DOMContentLoaded", () => {
  const rawBridge = localStorage.getItem("contascuola_bridge_esercizio");
  if (!rawBridge) return;

  try {
    const dati = JSON.parse(rawBridge);
    localStorage.removeItem("contascuola_bridge_esercizio");

    if (typeof switchView === "function") switchView("primanota");

    const cauEl = document.getElementById("pn-causale");
    const descEl = document.getElementById("pn-desc");
    const docEl = document.getElementById("pn-doc");
    if (cauEl) cauEl.value = dati.causale;
    if (descEl) descEl.value = dati.desc;
    if (docEl) docEl.value = dati.doc;

    const rowsBox = document.getElementById("pn-rows");
    if (rowsBox && typeof addPnRow === "function") {
      rowsBox.innerHTML = "";
      dati.conti.forEach(c => addPnRow({ conto: c, dare: "", avere: "" }));

      if (!document.getElementById("btn-verifica-ponte-hotel")) {
        const btnCheck = document.createElement("button");
        btnCheck.id = "btn-verifica-ponte-hotel";
        btnCheck.type = "button";
        btnCheck.textContent = "✅ Verifica Scrittura Esercizio Hotel";
        btnCheck.style.cssText = "margin: 12px 0; background: #16a34a; color: white; border: none; padding: 10px 18px; border-radius: 8px; font-weight: 700; cursor: pointer; box-shadow: 0 2px 6px rgba(22,163,74,0.2);";
        btnCheck.onclick = () => eseguiTestEsercizio(dati.casoId);
        rowsBox.parentElement.appendChild(btnCheck);
      }
    }
  } catch (e) {
    console.error("Errore caricamento bridge PMS:", e);
  }
});
