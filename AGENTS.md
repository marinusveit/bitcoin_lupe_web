# bitcoin_lupe_web: Lehr-Website „Bitcoin unter der Lupe“

Statische Astro-Website mit Svelte-Inseln, die Schülerinnen und Schülern die Technik von
Bitcoin anhand interaktiver Visualisierungen erklärt. Inhaltliche Grundlage ist die
Bachelorarbeit in `../BitcoinUnterDerLupe_Latex/663b622a01b522f82ce23253/txt/`.

## Stack
- Astro 7 (statisch, kein SSR), Svelte 5 mit Runes (`$state`, `$derived`, `$props`), TypeScript strict.
- Inhalte als MDX in `src/content/kapitel/`, Formeln mit `$...$` / `$$...$$` (remark-math + KaTeX).
  `katex` (liefert das CSS in `Base.astro`) und `rehype-katex` (rendert) müssen dieselbe katex-Minor-Version
  nutzen, sonst passt das CSS nicht zum erzeugten HTML und Hoch- und Tiefstellungen brechen;
  `katex` nur zusammen mit `rehype-katex` anheben.
- Fachlogik framework-frei in `src/lib/` (Hashing über `@noble/hashes`, Kurven über `@noble/curves`,
  Merksatz und Schlüsselbaum über `@scure/bip39` und `@scure/bip32`, `~`-Version passend zu noble, sonst landet noble doppelt im Bundle),
  Tests daneben als `*.test.ts` mit Vitest. Kein `crypto-js`, kein `Buffer`-Polyfill.
- Interaktive Komponenten in `src/components/` als `.svelte`, eingebunden mit `client:visible`
  (Simulator: `client:only="svelte"`, wenn er Web Worker nutzt).
- Styling: eigenes CSS mit Tokens aus `src/styles/global.css`, kein Tailwind, kein Bootstrap.
  Dark Mode über `prefers-color-scheme`. Mobil ab 360 px lauffähig.
- Paketmanager: npm (Lockfile `package-lock.json`).

## Befehle
- `npm run dev` (Dev-Server, für Agenten: `npx astro dev --background`, Status `npx astro dev status`)
- `npm run build` (muss vor jeder Fertigmeldung fehlerfrei laufen)
- `npm test` (Vitest, einmalig) und `npm run check` (astro check, Typen)

## Regeln
- Zielgruppe sind Schüler ab etwa 15 Jahren: kurze Sätze, jeder Fachbegriff wird beim ersten
  Auftreten in einem Satz erklärt, vor jeder Formel steht die Aussage in Worten.
- UI-Texte und Inhalte auf Deutsch mit korrekten Umlauten; Code-Bezeichner auf Englisch.
- Keine externen Laufzeit-Abhängigkeiten zu Diensten (keine APIs, keine CDN-Schriften). Die Seite
  muss offline von einem USB-Stick oder einem einfachen Webserver funktionieren.
- Jede Visualisierung hat einen Zustand „Start“, aus dem der Nutzer ohne Anleitung etwas ausprobieren
  kann, und einen Knopf „Zurücksetzen“.
- Erst tun, dann verstehen, dann vertiefen: je Schritt eine Handlung, eine sichtbare Folge, ein Satz Erklärung; Fachinhalt
  darunter aufklappbar. In `Werkbank` gehören mehrere Handlungen in `schritte`, die Auflösung bleibt zugeklappt.
- Interne Links in `.astro` und `.svelte` über `withBase` (`src/lib/url.ts`), in MDX normal mit `/` beginnen (das Rehype-Plugin
  in `astro.config.mjs` setzt den Basis-Pfad). Gegenprobe: `npx astro build --base /bitcoin/`.
  `PUBLIC_HOME_URL` beim Bau blendet den Rückweg zur einbindenden Website ein (Marinus' Website setzt `/#bitcoin`).
- Lange Berechnungen (Mining) laufen im Web Worker, nie im Hauptthread.
- Vor Fertigmeldung einer UI-Änderung: im Browser ansehen (Screenshot), nicht nur bauen.
- Commits auf Englisch nach Conventional Commits, keine KI-Attribution.

## Struktur
```
src/
  content/kapitel/*.mdx      Kapiteltexte (Frontmatter: title, order, summary, frage, kurz)
  content.config.ts          Collection-Schema
  layouts/Base.astro         Seitengerüst mit Navigation
  pages/                     index.astro, kapitel/[slug].astro, simulator.astro,
                             werkstatt/{krypto,kette}.astro (verlinkt am Ende der Kapitel)
  components/                Spielfaden (Startseite), Svelte-Visualisierungen mit *.test.ts, sim/ = Simulator-Oberfläche
  lib/                       Fachlogik mit *.test.ts: hash, merkle, keys, transaction, script,
                             block, nakamoto, wallet, fork, toycurve, faden, mining-client, format, nav, ui, url
    sim/                     Simulator-Engine (world, network, node, mining, attack, tx, block)
    workers/                 mining.worker.ts
  styles/global.css          Tokens und Basistypografie
  test/setup-dom.ts          Vitest-Setup für Komponententests
```

## Backlog und Sessions
- Backlog für Code dieses Repos (Komponenten, `src/lib`, Tests, offene Entscheidungen dazu):
  `plan/AUFGABEN.md` hier im Repo. Inhaltliche Abnahme, Auslieferung und alles, was auch die
  Arbeit betrifft: Abschnitt B in `../plan/AUFGABEN.md`.
- Parallele Sessions: siehe `HANDOVER.md`.
