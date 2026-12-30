// src/ui/fonts.js — shared UI typography: self-hosted IBM Plex Sans (SIL OFL
// 1.1, public/fonts/ibm-plex-sans/OFL.txt) plus the font stacks every UI
// module imports. Injecting once here keeps all screens (garage, HUD,
// settings, damage panel, overlays) on the same system.
//
// Three static woff2 faces (Latin-1 subsets) declared with weight RANGES so
// the existing weight hierarchy maps without touching call sites:
// 100-400 Regular, 500 Medium, 600-900 SemiBold. Weight floor in the UI is 500.

/** Primary UI stack — IBM Plex Sans with grotesque system fallbacks. */
export const FONT_STACK = "'IBM Plex Sans','Inter','Segoe UI',Roboto,Helvetica,Arial,sans-serif";

/**
 * Numeral / label stack (HUD counters, timers, stat labels, damage panel).
 * Historically a condensed grotesque (WoT-style military HUD look); under
 * IBM Plex Sans it is the same family — the density comes from tightened
 * letter-spacing at the consuming rules, and the narrow system faces stay in
 * the fallback slot so an unresolved webfont still fits the tight HUD boxes.
 * Every rule that uses this stack also sets tabular numerals (fonts.css block
 * below), so timers and counters never jitter.
 */
export const FONT_COND = "'IBM Plex Sans','Arial Narrow','Avenir Next Condensed','Helvetica Neue Condensed','Roboto Condensed','Liberation Sans Narrow',Arial,sans-serif";

// Weights the UI actually uses (resolved against the face ranges below).
// Floor is 500: nothing below medium anywhere in the UI.
const WEIGHTS = [500, 600, 700, 800];

const FONT_DIR = '/fonts/ibm-plex-sans';

const FONT_CSS = `@font-face{
  font-family:'IBM Plex Sans';
  src:url('${FONT_DIR}/IBMPlexSans-Regular-Latin1.woff2') format('woff2');
  font-weight:100 400;font-style:normal;font-display:swap;}
@font-face{
  font-family:'IBM Plex Sans';
  src:url('${FONT_DIR}/IBMPlexSans-Medium-Latin1.woff2') format('woff2');
  font-weight:500;font-style:normal;font-display:swap;}
@font-face{
  font-family:'IBM Plex Sans';
  src:url('${FONT_DIR}/IBMPlexSans-SemiBold-Latin1.woff2') format('woff2');
  font-weight:600 900;font-style:normal;font-display:swap;}
/* stats and timers line up: lining tabular figures across every overlay */
.cot-garage,.cot-hud,.cot-settings,.cot-dp,.cot-hints,.cot-end{
  font-variant-numeric:lining-nums tabular-nums;}
/* weight floor 500 for every overlay root: unweighted text never renders at
   book/regular (explicit 600/700/800 hierarchy steps are unaffected) */
.cot-garage,.cot-hud,.cot-settings,.cot-dp,.cot-hints,.cot-end,
.cot-bl,.cot-si,.cot-kc,.cot-touch,.cot-studio{
  font-weight:500;font-optical-sizing:auto;}`;

let warmed = false;

/**
 * Inject the @font-face rules (idempotent) and pre-warm the hosted weights so
 * overlays never flash fallback glyphs. Safe to call from every UI module.
 */
export function ensureFonts() {
  if (!document.getElementById('cot-fonts')) {
    const s = document.createElement('style');
    s.id = 'cot-fonts';
    s.textContent = FONT_CSS;
    document.head.appendChild(s);
  }
  if (!warmed && document.fonts && document.fonts.load) {
    warmed = true;
    for (const w of WEIGHTS) {
      document.fonts.load(`${w} 16px 'IBM Plex Sans'`).catch(() => {});
    }
  }
}
