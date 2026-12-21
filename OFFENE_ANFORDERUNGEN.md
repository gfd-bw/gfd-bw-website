# Offene Anforderungen (Backlog)

Dokumentation der Anforderungen und Platzhalter, die auf der Website der **Gesellschaft für Dialog Baden-Württemberg e.V.** noch nicht (oder noch nicht vollständig) umgesetzt sind.

---

## 1. Kostenlose Spendenfunktion auf der Website einbauen

**Status:** Umgesetzt (Option A – Interaktiver GiroCode + Bankverbindung; optionales Nachweis-PDF offen)  
**Betroffene Dateien:** `src/pages/aktiv-werden.astro` (Sektion `#spenden`), `src/utils/girocode.ts`

### Umsetzung
- [x] **Option A – Interaktiver GiroCode / SEPA-QR-Code (100 % kostenlos, 0 % Gebühren):**
  - Betragsauswahl (*10 € / 25 € / 50 € / 100 € / Frei + Wunschbetrag*) und Verwendungszweck direkt im Browser auf `/aktiv-werden#spenden` (ersetzt den bisherigen `donate.stripe.com`-Platzhalter).
  - Live-Generierung eines offiziellen **EPC069-12-QR-Codes (GiroCode)** für Banking-Apps – komplett lokal ohne Drittanbieter (DSGVO-konform, 100 % Auszahlung auf das Vereinskonto).
  - Offizielle Spendenkonto-IBAN (`DE56 6005 0101 0002 2656 47`, BW-Bank) inkl. 1-Klick-Kopierfunktion hinterlegt.
- [x] **Hinweistext zum vereinfachten Zuwendungsnachweis bis 300 € (§ 50 Abs. 4 EStDV) aktualisiert.**
- [ ] **Optional – PDF-Vorlage für vereinfachten Zuwendungsnachweis:**
  - Vorlage mit den genauen Angaben zum aktuellen Freistellungsbescheid des Finanzamts als PDF unter `public/downloads/` bereitstellen.

---

## 2. Anstehende Veranstaltungen automatisch nach Datum aktualisieren

**Status:** Umgesetzt (Build-Prüfung + clientseitiger Live-Check)  
**Betroffene Dateien:** `src/utils/events.ts`, `src/components/EventCard.astro`, `src/pages/index.astro`, `src/pages/veranstaltungen/index.astro`, `src/pages/veranstaltungen/archiv.astro`, `src/pages/veranstaltungen/[slug].astro`

### Umsetzung
- [x] **Zentrale Datumsprüfung beim Build (`src/utils/events.ts`):**
  - `getEventEndTimestamp` & `isEventPast` prüfen `endDate` bzw. das Tagesende von `date` (`23:59:59` Uhr in Zeitzone `Europe/Berlin`, inkl. Sommer-/Winterzeit) zusätzlich zu manuellem `past: true`.
  - In Startseite, Veranstaltungsübersicht, Veranstaltungsarchiv und Detailseiten eingebunden.
- [x] **Clientseitiger Live-Check im Browser (sofort aktuell um Mitternacht, 0 Build-Minuten):**
  - Ablaufzeitpunkt (`data-event-end`) an Terminkarten, Archiv-Einträgen, Detailseiten und dem „Nächster Termin“-Banner hinterlegt.
  - Abgelaufene Termine wechseln im Browser live in „Vergangene Veranstaltungen“ (inkl. Zähler-Update, Leerzustand *„Aktuell werden neue Termine vorbereitet“*, Aktualisierung/Ausblendung des „Nächster Termin“-Banners und Freischaltung im Veranstaltungsarchiv).

---

## 3. Weitere offene Punkte / Platzhalter im Projekt

- [x] **Vereinskonto / IBAN hinterlegen (`src/pages/aktiv-werden.astro`):** Offizielle IBAN (`DE56 6005 0101 0002 2656 47`, BW-Bank) hinterlegt.
- [x] **Deutsche Danke-/Bestätigungsseite (`/danke`) für alle Formulare (`src/pages/danke.astro`):** Eigene Bestätigungsseite mit kontextabhängigem Text (`kontakt`, `mitgliedschaft`, `newsletter`), `noindex` und Sitemap-Ausschluss hinterlegt.
- [ ] **Formular-Benachrichtigungen im Netlify-Dashboard prüfen (`kontakt`, `mitgliedschaft`, `newsletter`):**
  - In Netlify unter *Forms → Form notifications* E-Mail-Benachrichtigungen an `info@gfd-bw.org` einrichten.
- [ ] **Decap / Netlify CMS Authentifizierung (`public/admin/config.yml`):**
  - Für den produktiven Login unter `/admin` GitHub-OAuth über Netlify (oder einen OAuth-Proxy) konfigurieren, damit Redakteure Veranstaltungen und Beiträge im Browser pflegen können.
- [ ] **Datenschutzerklärung an produktives Setup anpassen (`src/pages/datenschutz.astro`):**
  - Sobald ein externer Spendendienstleister (z. B. betterplace, HelpDirect oder PayPal) eingebunden und der finale Hosting-Anbieter (z. B. Netlify) live geschaltet ist, die konkreten Auftragsverarbeiter in der Datenschutzerklärung ergänzen.
