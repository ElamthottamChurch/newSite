'use strict';

const fs = require('fs');
const path = require('path');
const { validateConfig } = require('./validate-site-config');

const HEX_RE = /^#[0-9a-f]{3,8}$/i;
const SAFE_URL_RE = /^(https?:\/\/|mailto:|tel:|#|\/?[a-zA-Z0-9_./-]+\.html(?:[?#].*)?$)/i;

function deepMerge(base, extra) {
  const out = Object.assign({}, base);
  if (!extra || typeof extra !== 'object') return out;
  for (const key of Object.keys(extra)) {
    const bv = out[key];
    const ev = extra[key];
    if (bv && ev && typeof bv === 'object' && !Array.isArray(bv) && typeof ev === 'object' && !Array.isArray(ev)) {
      out[key] = deepMerge(bv, ev);
    } else if (ev !== undefined) {
      out[key] = ev;
    }
  }
  return out;
}

function toBool(val) {
  const s = String(val || '').trim().toLowerCase();
  if (['true', 'yes', '1', 'on', 'show'].includes(s)) return true;
  if (['false', 'no', '0', 'off', 'hide'].includes(s)) return false;
  return null;
}

function parseCsvRows(csvText) {
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;
  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i];
    const next = csvText[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') { cell += '"'; i++; }
      else if (ch === '"') inQuotes = false;
      else cell += ch;
      continue;
    }
    if (ch === '"') inQuotes = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\r' && next === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; i++; }
    else if (ch === '\n' || ch === '\r') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell.length || row.length) { row.push(cell); rows.push(row); }
  if (rows.length < 2) return [];
  const headers = rows[0].map((h) => String(h || '').trim().toLowerCase());
  return rows.slice(1).filter((r) => r.some((v) => String(v || '').trim())).map((r) => {
    const obj = {};
    headers.forEach((h, idx) => { if (h) obj[h] = String(r[idx] || '').trim(); });
    return obj;
  });
}

function rowsToPatch(rows) {
  const patch = {
    theme: {},
    banner: { text: {}, linkLabel: {} },
    sections: {},
    contact: {},
    resources: {},
    stats: {},
    textOverrides: { en: {}, ml: {} }
  };

  for (const row of rows) {
    const key = String(row.key || row.setting || '').trim();
    if (!key) continue;
    const en = String(row.en !== undefined ? row.en : (row.value || '')).trim();
    const ml = String(row.ml || '').trim();
    if (!en && !ml) continue;

    if (key.startsWith('theme.') && HEX_RE.test(en)) patch.theme[key.slice(6)] = en;
    else if (key === 'banner.enabled') { const b = toBool(en); if (b !== null) patch.banner.enabled = b; }
    else if (key === 'banner.dismissible') { const b = toBool(en); if (b !== null) patch.banner.dismissible = b; }
    else if (key === 'banner.style' && /^(gold|navy|terracotta)$/i.test(en)) patch.banner.style = en.toLowerCase();
    else if (key === 'banner.text') { if (en) patch.banner.text.en = en; if (ml) patch.banner.text.ml = ml; }
    else if (key === 'banner.linkUrl' && SAFE_URL_RE.test(en)) patch.banner.linkUrl = en;
    else if (key === 'banner.linkLabel') { if (en) patch.banner.linkLabel.en = en; if (ml) patch.banner.linkLabel.ml = ml; }
    else if (key.startsWith('sections.')) { const b = toBool(en); if (b !== null) patch.sections[key.slice(9)] = b; }
    else if (key.startsWith('contact.')) patch.contact[key.slice(8)] = en;
    else if (key.startsWith('resources.')) patch.resources[key.slice(10)] = en;
    else if (key.startsWith('stats.')) patch.stats[key.slice(6)] = en;
    else if (key.startsWith('i18n.en.') && en) patch.textOverrides.en[key.slice(8)] = en;
    else if (key.startsWith('i18n.ml.') && (ml || en)) patch.textOverrides.ml[key.slice(8)] = ml || en;
    else { if (en) patch.textOverrides.en[key] = en; if (ml) patch.textOverrides.ml[key] = ml; }
  }
  return patch;
}

async function main() {
  const jsonUrl = String(process.env.SITE_CONFIG_URL || '').trim();
  const sheetCsvUrl = String(process.env.SITE_CONFIG_SHEET_CSV_URL || '').trim();
  if (!/^https:\/\//i.test(jsonUrl) && !/^https:\/\//i.test(sheetCsvUrl)) {
    throw new Error('Set SITE_CONFIG_URL or SITE_CONFIG_SHEET_CSV_URL to a valid https:// URL.');
  }

  const cfgPath = path.resolve(process.cwd(), 'assets/data/site-config.json');
  const current = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));

  let patch;
  if (/^https:\/\//i.test(jsonUrl)) {
    const res = await fetch(jsonUrl, { redirect: 'follow' });
    if (!res.ok) throw new Error(`Failed to fetch SITE_CONFIG_URL: HTTP ${res.status}`);
    patch = await res.json();
  } else {
    const res = await fetch(sheetCsvUrl, { redirect: 'follow' });
    if (!res.ok) throw new Error(`Failed to fetch SITE_CONFIG_SHEET_CSV_URL: HTTP ${res.status}`);
    const csv = await res.text();
    patch = rowsToPatch(parseCsvRows(csv));
  }

  const merged = deepMerge(current, patch);
  const errors = validateConfig(merged);
  if (errors.length) {
    throw new Error('Merged site-config validation failed:\n' + errors.join('\n'));
  }

  fs.writeFileSync(cfgPath, JSON.stringify(merged, null, 2) + '\n', 'utf8');
  console.log('Synced assets/data/site-config.json successfully.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
