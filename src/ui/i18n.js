// src/ui/i18n.js — TankField speaks Indonesian.
//
// The game builds its interface from hundreds of English strings spread over
// many modules. Instead of rewriting every call site, this module watches the
// DOM and swaps visible text (text nodes, title and placeholder attributes)
// for the Indonesian entry in ./lang/id.js. Game logic never sees the change:
// state, keys and data values stay English, only what the player reads moves.
//
// Lookup order for one piece of text:
//   1. exact key, then the case-folded key;
//   2. the same with every number swapped for '#' (numbers are put back in
//      order), so "+10% view range" matches "+#% view range";
//   3. PATTERNS from ./lang/id.js for messages built around a name;
//   4. the text split on " · ", " — ", " / " separators, each part looked up.
// The source casing survives: ALL-CAPS source gives an ALL-CAPS translation,
// a capitalised source gives a capitalised one.
//
// Canvas text (HUD reticle notes, minimap) does not pass through the DOM, so
// those call sites use tr() directly.

import ID, { PATTERNS } from './lang/id.js';

const exact = new Map();
const folded = new Map();
for (const [en, id] of Object.entries(ID)) {
  const k = norm(en);
  exact.set(k, id);
  if (!folded.has(k.toLowerCase())) folded.set(k.toLowerCase(), id);
}

function norm(s) { return s.replace(/\s+/g, ' ').trim(); }

const NUM_RE = /\d+(?:[.,]\d+)*/g;
const SEP_RE = /(\s+\/\/\s+|\s+[·—–|/]\s+|\s*·\s*)/;
const LETTERS = /[A-Za-z]{2,}/;

function applyCase(src, out) {
  const letters = src.replace(/[^A-Za-z]/g, '');
  if (letters.length >= 2 && letters === letters.toUpperCase()) return out.toUpperCase();
  const first = src.match(/[A-Za-z]/);
  if (first && first[0] === first[0].toLowerCase()) return out.charAt(0).toLowerCase() + out.slice(1);
  return out;
}

function lookup(text) {
  const hit = exact.get(text);
  if (hit !== undefined) return hit;
  const f = folded.get(text.toLowerCase());
  if (f !== undefined) return applyCase(text, f);
  if (/\d/.test(text)) {
    const nums = text.match(NUM_RE);
    const key = text.replace(NUM_RE, '#');
    const t = exact.get(key) ?? (folded.has(key.toLowerCase()) ? applyCase(text, folded.get(key.toLowerCase())) : undefined);
    if (t !== undefined) {
      let i = 0;
      return t.replace(/#/g, () => (i < nums.length ? nums[i++] : '#'));
    }
  }
  return undefined;
}

const cache = new Map();

/** Indonesian for one English UI string (the input itself when unknown). */
export function tr(text) {
  if (typeof text !== 'string' || !LETTERS.test(text)) return text;
  const cached = cache.get(text);
  if (cached !== undefined) return cached;
  const lead = text.match(/^\s*/)[0];
  const tail = text.match(/\s*$/)[0];
  const core = norm(text);
  let out = lookup(core);
  if (out === undefined) {
    // a leading dash or bullet the dictionary does not carry ("— Victory text")
    const m = core.match(/^([—–\-·•]\s*)(.+)$/);
    if (m) { const t = lookup(m[2]); if (t !== undefined) out = m[1] + t; }
  }
  if (out === undefined) {
    // trailing punctuation the dictionary does not carry ("Destroyed by:")
    const m = core.match(/^(.*?)([:!?.…]+)$/);
    if (m && m[1]) { const t = lookup(m[1]); if (t !== undefined) out = t + m[2]; }
  }
  if (out === undefined) {
    for (const [re, tpl] of PATTERNS) {
      const m = core.match(re);
      if (!m) continue;
      out = tpl.replace(/\$(\d)/g, (_, i) => tr(m[Number(i)] || ''));
      break;
    }
  }
  if (out === undefined && SEP_RE.test(core)) {
    let changed = false;
    const parts = core.split(SEP_RE).map((p, i) => {
      if (i % 2) return p;
      const t = p && LETTERS.test(p) ? lookup(p.trim()) : undefined;
      if (t === undefined) return p;
      changed = true;
      return t;
    });
    if (changed) out = parts.join('');
  }
  const result = out === undefined ? text : lead + out + tail;
  if (cache.size > 4000) cache.clear();
  cache.set(text, result);
  return result;
}

const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'CODE', 'PRE', 'svg', 'SVG']);
const ATTRS = ['title', 'placeholder'];
const done = new WeakMap(); // text node -> the string we last wrote

function skipped(el) {
  for (let e = el; e && e !== document.body; e = e.parentElement) {
    if (SKIP_TAGS.has(e.tagName) || e.isContentEditable) return true;
    if (e.hasAttribute && e.hasAttribute('data-no-tr')) return true;
  }
  return false;
}

function doText(node) {
  const v = node.data;
  if (!v || done.get(node) === v || !LETTERS.test(v)) return;
  if (skipped(node.parentElement)) return;
  const t = tr(v);
  done.set(node, t);
  if (t !== v) node.data = t;
}

function doAttrs(el) {
  for (const a of ATTRS) {
    const v = el.getAttribute(a);
    if (!v) continue;
    const t = tr(v);
    if (t !== v) el.setAttribute(a, t);
  }
}

function walk(root) {
  if (root.nodeType === 3) { doText(root); return; }
  if (root.nodeType !== 1 || SKIP_TAGS.has(root.tagName)) return;
  if (root.hasAttribute('title') || root.hasAttribute('placeholder')) doAttrs(root);
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  let n = tw.nextNode();
  while (n) {
    if (n.nodeType === 3) doText(n);
    else if (n.hasAttribute('title') || n.hasAttribute('placeholder')) doAttrs(n);
    n = tw.nextNode();
  }
}

function install() {
  if (typeof document === 'undefined' || !document.body || window.__tfI18n) return;
  window.__tfI18n = true;
  window.__tfTr = tr;
  walk(document.body);
  new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === 'characterData') doText(r.target);
      else if (r.type === 'attributes') doAttrs(r.target);
      else for (const n of r.addedNodes) walk(n);
    }
  }).observe(document.body, {
    subtree: true, childList: true, characterData: true,
    attributes: true, attributeFilter: ATTRS,
  });
}

if (typeof document !== 'undefined') {
  if (document.body) install();
  else document.addEventListener('DOMContentLoaded', install, { once: true });
}
