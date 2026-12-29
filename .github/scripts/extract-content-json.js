'use strict';

/**
 * Extracts all site writings (English from *.html + Malayalam from assets/js/i18n-ml.js)
 * into assets/data/content.json so every heading, paragraph, timing, priest bio,
 * feast label, button, placeholder, and page title can be edited or loaded from JSON.
 *
 * Usage:
 *   node .github/scripts/extract-content-json.js
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = process.cwd();
const HTML_FILES = [
  'index.html',
  'about_church.html',
  'about_patron.html',
  'more_patron.html',
  'our_priests.html',
  'news.html'
];

function decodeHtmlEntities(str) {
  return String(str)
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#([0-9]+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&nbsp;/g, ' ')
    .replace(/&bull;/g, '•')
    .replace(/&ndash;/g, '–')
    .replace(/&mdash;/g, '—')
    .replace(/&lsquo;/g, '‘')
    .replace(/&rsquo;/g, '’')
    .replace(/&ldquo;/g, '“')
    .replace(/&rdquo;/g, '”')
    .replace(/&copy;/g, '©')
    .replace(/&times;/g, '×')
    .replace(/&hellip;/g, '…')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');
}

function normalizeWhitespace(str) {
  return String(str).replace(/\r\n/g, '\n').replace(/\s+/g, ' ').trim();
}

function extractBalancedInner(html, openTagEnd) {
  // Find matching closing tag for the element opened immediately before openTagEnd
  const before = html.slice(Math.max(0, openTagEnd - 600), openTagEnd);
  const tagMatch = before.match(/<([a-zA-Z0-9]+)[^>]*>$/);
  if (!tagMatch) return null;
  const tag = tagMatch[1].toLowerCase();
  const re = new RegExp(`<(/?)${tag}(?=[\\s>/])[^>]*>`, 'gi');
  re.lastIndex = openTagEnd;
  let depth = 1;
  let m;
  while ((m = re.exec(html)) !== null) {
    const isClose = m[1] === '/';
    const isSelfClose = /\/\s*>$/.test(m[0]);
    if (isClose) {
      depth -= 1;
      if (depth === 0) {
        return html.slice(openTagEnd, m.index);
      }
    } else if (!isSelfClose) {
      depth += 1;
    }
  }
  return null;
}

function extractEnglishFromHtml() {
  const en = {};
  const htmlKeys = new Set();

  for (const file of HTML_FILES) {
    const full = path.join(ROOT, file);
    const html = fs.readFileSync(full, 'utf8');

    // Page title key
    const titleKeyMatch = html.match(/data-page-title-key="([^"]+)"/);
    const titleMatch = html.match(/<title>([\s\S]*?)<\/title>/i);
    if (titleKeyMatch && titleMatch && !en[titleKeyMatch[1]]) {
      en[titleKeyMatch[1]] = normalizeWhitespace(decodeHtmlEntities(titleMatch[1]));
    }

    // data-i18n-placeholder="..."
    const phRe = /<[^>]*data-i18n-placeholder="([^"]+)"[^>]*>/gi;
    let pm;
    while ((pm = phRe.exec(html)) !== null) {
      const key = pm[1];
      const phMatch = pm[0].match(/placeholder="([^"]*)"/i);
      if (phMatch && !en[key]) {
        en[key] = decodeHtmlEntities(phMatch[1]);
      }
    }

    // data-i18n-video-title="..."
    const vidRe = /<[^>]*data-i18n-video-title="([^"]+)"[^>]*>/gi;
    let vmMatch;
    while ((vmMatch = vidRe.exec(html)) !== null) {
      const key = vmMatch[1];
      const valMatch = vmMatch[0].match(/data-video-title="([^"]*)"/i);
      if (valMatch && !en[key]) {
        en[key] = decodeHtmlEntities(valMatch[1]);
      }
    }

    // data-i18n-gallery-title="..." / data-i18n-gallery-caption="..."
    const galTitleRe = /<[^>]*data-i18n-gallery-title="([^"]+)"[^>]*>/gi;
    let gtm;
    while ((gtm = galTitleRe.exec(html)) !== null) {
      const key = gtm[1];
      const valMatch = gtm[0].match(/data-gallery-title="([^"]*)"/i);
      if (valMatch && !en[key]) {
        en[key] = decodeHtmlEntities(valMatch[1]);
      }
    }
    const galCapRe = /<[^>]*data-i18n-gallery-caption="([^"]+)"[^>]*>/gi;
    let gcm;
    while ((gcm = galCapRe.exec(html)) !== null) {
      const key = gcm[1];
      const valMatch = gcm[0].match(/data-gallery-caption="([^"]*)"/i);
      if (valMatch && !en[key]) {
        en[key] = decodeHtmlEntities(valMatch[1]);
      }
    }

    // data-i18n="..." (plain text)
    const textRe = /<([a-zA-Z0-9]+)(?=[^>]*\bdata-i18n="([^"]+)")[^>]*>/gi;
    let tm;
    while ((tm = textRe.exec(html)) !== null) {
      const key = tm[2];
      if (en[key] !== undefined) continue;
      const inner = extractBalancedInner(html, tm.index + tm[0].length);
      if (inner !== null) {
        const plain = inner.replace(/<[^>]+>/g, '');
        en[key] = normalizeWhitespace(decodeHtmlEntities(plain));
      }
    }

    // data-i18n-html="..." (rich HTML markup preserved)
    const htmlRe = /<([a-zA-Z0-9]+)(?=[^>]*\bdata-i18n-html="([^"]+)")[^>]*>/gi;
    let hm;
    while ((hm = htmlRe.exec(html)) !== null) {
      const key = hm[2];
      htmlKeys.add(key);
      if (en[key] !== undefined) continue;
      const inner = extractBalancedInner(html, hm.index + hm[0].length);
      if (inner !== null) {
        en[key] = inner.replace(/\r\n/g, '\n').replace(/\s*\n\s*/g, ' ').trim();
      }
    }
  }

  return { en, htmlKeys: Array.from(htmlKeys).sort() };
}

function extractMalayalamFromJs() {
  const code = fs.readFileSync(path.join(ROOT, 'assets/js/i18n-ml.js'), 'utf8');
  const sandbox = { window: {} };
  vm.runInNewContext(code, sandbox);
  const mlObj = sandbox.window.ELAMTHOTTAM_I18N_ML;
  if (!mlObj || typeof mlObj !== 'object') {
    throw new Error('Could not load window.ELAMTHOTTAM_I18N_ML from assets/js/i18n-ml.js');
  }
  return mlObj;
}

function sortObjectByKeys(obj) {
  const out = {};
  for (const k of Object.keys(obj).sort()) {
    out[k] = obj[k];
  }
  return out;
}

function main() {
  const { en, htmlKeys } = extractEnglishFromHtml();
  const ml = extractMalayalamFromJs();

  // Preserve any keys present in ml that were missing from HTML scan (should be minimal/none)
  const enKeys = Object.keys(en);
  const mlKeys = Object.keys(ml);
  const missingInEn = mlKeys.filter((k) => !Object.prototype.hasOwnProperty.call(en, k));
  const missingInMl = enKeys.filter((k) => !Object.prototype.hasOwnProperty.call(ml, k));

  const output = {
    schemaVersion: 1,
    externalContentUrl: '',
    description: 'Complete bilingual site writings (English & Malayalam). Edit any value here — or point externalContentUrl to an HTTPS JSON copy — and the website reads it automatically.',
    htmlKeys,
    en: sortObjectByKeys(en),
    ml: sortObjectByKeys(ml)
  };

  const outPath = path.join(ROOT, 'assets/data/content.json');
  fs.writeFileSync(outPath, JSON.stringify(output, null, 2) + '\n', 'utf8');
  console.log(`Wrote assets/data/content.json — ${enKeys.length} EN keys, ${mlKeys.length} ML keys, ${htmlKeys.length} HTML keys.`);
  if (missingInEn.length) console.log('Note (ML only):', missingInEn.join(', '));
  if (missingInMl.length) console.log('Note (EN only):', missingInMl.join(', '));
}

main();
