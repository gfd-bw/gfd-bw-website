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
- [ ] **Externen Formular-Dienst anbinden (`kontakt`, `mitgliedschaft`, `newsletter`):**
  - Nach dem Umzug von Netlify zu Cloudflare einen externen Formular-Endpunkt (z. B. Web3Forms oder Formspree) in `src/pages/kontakt.astro`, `src/pages/mitglied-werden.astro` und `src/pages/newsletter.astro` eintragen.
- [ ] **Sveltia CMS GitHub-OAuth-Secrets in Cloudflare hinterlegen (`worker/index.ts`, `public/admin/config.yml`):**
  - Die OAuth-Endpunkte `/api/auth` und `/api/callback` sind im Worker vorbereitet. Im Cloudflare-Dashboard noch `GITHUB_CLIENT_ID` und `GITHUB_CLIENT_SECRET` als Secrets setzen und eine GitHub OAuth App mit Callback-URL `https://gfd-bw.org/api/callback` anlegen.
- [ ] **Datenschutzerklärung an produktives Setup anpassen (`src/pages/datenschutz.astro`):**
  - Cloudflare (Workers Static Assets) ist bereits eingetragen. Sobald ein externer Formular- oder Spendendienstleister eingebunden wird, die konkreten Auftragsverarbeiter ergänzen.

---

## 4. SEO- & Performance-Optimierung (Core Web Vitals & Strukturierte Daten)

**Status:** Umgesetzt & verifiziert (22.12.2026)  
**Betroffene Dateien:** `src/content/config.ts`, `public/admin/config.yml`, `scripts/optimize-images.mjs`, `tailwind.config.mjs`, `astro.config.mjs`, `netlify.toml`, `public/robots.txt`, `src/pages/404.astro`, `src/layouts/BaseLayout.astro`, `src/utils/events.ts`, `src/pages/veranstaltungen/[slug].astro`, `src/pages/aktuelles/[slug].astro`

### Umsetzung
- [x] **PDF-Titelbilder repariert & eigenes `flyerPdf`-Feld eingeführt:**
  - 4 PDF-Dateien im Feld `image:` durch gerenderte `.webp`-Vorschaubilder ersetzt und PDFs als Download-Button (`flyerPdf`) auf den Event-Detailseiten sowie in Sveltia CMS (`public/admin/config.yml`) eingebunden.
- [x] **Bildkomprimierung (-91 %) & Altlasten-Bereinigung:**
  - Header-Logo von `422,8 KB` auf `~21 KB` reduziert, über 50 Großbilder nach `.webp` konvertiert, Partnerlogos skaliert und ungenutzte Dateien aus `public/images/` entfernt (`147 MB → ~13 MB`).
  - Clientseitige WebP-Konvertierung beim Upload in Sveltia CMS sowie `npm run optimize:images` (`scripts/optimize-images.mjs`) eingerichtet.
- [x] **Artikel-Typografie (`@tailwindcss/typography`) aktiviert:**
  - Saubere Absatz-, Überschriften- und Listenformatierung (`.prose`) auf allen Event- und Beitragsseiten hergestellt.
- [x] **Technisches SEO, JSON-LD, Meta-Descriptions & Caching:**
  - Dynamische Orts- und Ländererkennung (`buildSchemaPostalAddress`) für Schema.org `Event` JSON-LD (behebt pauschales `Stuttgart`-Tagging).
  - Über 85 beim Import abgeschnittene/leere Meta-Descriptions bereinigt, spanischen Demo-Slug nach `2020-02-14-lesung-mit-jochen-thies.md` inkl. `301`-Redirect umbenannt.
  - Eigene `404.astro`, `Disallow: /admin/` in `robots.txt`, `trailingSlash: 'never'`, Font-Subsetting (`latin`/`latin-ext`) mit WOFF2-Preload sowie `Cache-Control`-Header in `netlify.toml` eingerichtet.
