# 🏨 HotelScuola PMS — Gestionale Alberghiero Didattico (Privacy-by-Design)

Applicazione web (PWA) pensata per gli **Istituti Tecnici Economici — Indirizzo Turismo**, costruita sullo stesso stack gratuito di **ContaScuola** (**GitHub + Vercel + Supabase**), senza Google Drive personali né account email degli studenti.

## 🔒 Perché è conforme alla normativa Privacy / GDPR
- **Zero login Google / zero email / zero Drive personali** degli studenti minorenni.
- Accesso esclusivamente con **Codice Classe** (es. `DEVITI-3A`) e **Codice Studente** pseudonimizzato (es. `3A-07`).
- Tutto gira su **un unico dominio gestito dal docente**, ma ogni studente/gruppo personalizza il proprio indirizzo (`/booking/masseria-ulivi`), logo, colori, camere, tariffe, menù allergeni e catalogo Spa.

## ✨ Funzionalità Incluse
1. **⚙️ Il Mio Resort (Personalizzazione in-app):** camere, tariffe, menù con allergeni (Reg. UE 1169/2011), catalogo Spa, imposta di soggiorno, colori, emoji, link personalizzato.
2. **🤝 Modalità Azienda / Gruppo:** ogni resort genera un *Codice Invito* per far collaborare più compagni in tempo reale sullo stesso gestionale.
3. **🏨 7 Reparti Operativi:** Front Desk (Occ, ADR, RevPAR, Check-in/Check-out, Fattura/Documento Commerciale con *Esclusa Art. 15 DPR 633/72*, Rooming List), Housekeeping (Foglio Governante), Ristorante & Bar, Spa & Benessere, Simulatore **Alloggiati Web (TULPS Art. 109)** con codici 16–20, **ISTAT Modello C/59**, **Economato (Ciclo Passivo)**.
4. **🔗 Ponte Nativo con ContaScuola:** condivide lo stesso schema Supabase `contascuola_app`, inviando istantaneamente fatture attive e passive in `pms_documenti` senza API esterne né OAuth.
5. **🌐 Vetrina & Booking di Classe con Wallet Virtuale:** ogni studente dispone di € 1.500,00 virtuali per prenotare nei resort dei compagni (con Voucher stampabile e arrivo immediato nel Front Desk dell'hotel ospitante).
6. **🎓 Console Docente (protetta da PIN):** panoramica dell'intera classe, KPI comparativi, gestione Wallet, apertura di ogni resort ed export CSV.

---

## 🚀 Guida al Deploy in 3 Passaggi (5 minuti)

### Passo 1 — Esegui lo script SQL su Supabase (stesso progetto di ContaScuola!)
1. Apri il tuo progetto **Supabase** (lo stesso già usato da ContaScuola) → **SQL Editor**.
2. Incolla ed esegui tutto il contenuto del file [`supabase/schema_hotelscuola.sql`](./supabase/schema_hotelscuola.sql).
3. *Non serve toccare "Exposed Schemas"*, perché le tabelle vengono create nello schema `contascuola_app` già esposto!

### Passo 2 — Carica su GitHub e fai deploy su Vercel
1. Estrai lo zip nella cartella `C:\Users\Windows\Desktop\hotelscuola_app`.
2. Apri il prompt dei comandi in quella cartella e crea un nuovo repository su GitHub (es. `hotelscuola-app`), poi esegui:
   ```cmd
   git init
   git add .
   git commit -m "HotelScuola PMS v1.0"
   git branch -M main
   git remote add origin https://github.com/TUO_UTENTE/hotelscuola-app.git
   git push -u origin main
   ```
3. Su **Vercel** → **Add New Project** → importa `hotelscuola-app`.

### Passo 3 — Imposta le 3 Variabili d'Ambiente su Vercel
In **Vercel → Project Settings → Environment Variables** aggiungi:
- `SUPABASE_URL` → lo stesso valore già usato su ContaScuola
- `SUPABASE_KEY` → la stessa chiave già usata su ContaScuola
- `DOCENTE_PIN` → il PIN segreto per la Console Docente (se omesso, il predefinito è `2026`)

Poi clicca **Redeploy** (oppure esegui `npx -y vercel --prod`). Fatto!

---

## 🌐 Bonus: Collegare un tuo dominio con sottodomini dedicati (Opzionale)
Già sul dominio gratuito `.vercel.app`, ogni azienda ha il proprio link dedicato:
- `https://hotelscuola-app.vercel.app/booking/masseria-ulivi`
- `https://hotelscuola-app.vercel.app/r/masseria-ulivi`

Se in futuro collegherai a Vercel un tuo dominio (es. `labturismo.it`) aggiungendo anche il wildcard `*.labturismo.it`, l'app riconosce automaticamente il sottodominio (`masseria-ulivi.labturismo.it`) e apre subito la struttura corrispondente!
