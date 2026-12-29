'use strict';

const fs = require('fs');
const path = require('path');

const HEX_RE = /^#[0-9a-f]{3,8}$/i;
const SAFE_URL_RE = /^(https?:\/\/|mailto:|tel:|#|\/?[a-zA-Z0-9_./-]+\.html(?:[?#].*)?$)/i;
const VALID_THEME_KEYS = new Set([
  'bgIvory', 'bgCream', 'bgWhite', 'navy950', 'navy900', 'navy800', 'navy700',
  'goldBtn', 'gold600', 'gold500', 'gold400', 'gold100', 'terracotta',
  'ink900', 'ink700', 'ink500'
]);
const VALID_SECTION_KEYS = new Set([
  'stats', 'timings', 'feasts', 'clergy', 'ministries', 'resources', 'gallery', 'visit', 'news'
]);

function validateConfig(cfg) {
  const errors = [];
  if (!cfg || typeof cfg !== 'object' || Array.isArray(cfg)) {
    return ['site-config.json must be a JSON object.'];
  }

  for (const field of ['externalConfigUrl', 'externalConfigSheetUrl']) {
    if (cfg[field] !== undefined && cfg[field] !== '') {
      if (typeof cfg[field] !== 'string' || !/^https:\/\//i.test(cfg[field].trim())) {
        errors.push(`${field} must be empty or a valid https:// URL.`);
      }
    }
  }

  if (cfg.theme && typeof cfg.theme === 'object') {
    for (const [k, v] of Object.entries(cfg.theme)) {
      if (!VALID_THEME_KEYS.has(k)) errors.push(`Unknown theme key '${k}'.`);
      else if (typeof v !== 'string' || !HEX_RE.test(v.trim())) {
        errors.push(`theme.${k} must be a valid hex color (got '${v}').`);
      }
    }
  }

  if (cfg.banner && typeof cfg.banner === 'object') {
    if (cfg.banner.enabled !== undefined && typeof cfg.banner.enabled !== 'boolean') {
      errors.push('banner.enabled must be a boolean.');
    }
    if (cfg.banner.style && !/^(gold|navy|terracotta)$/i.test(cfg.banner.style)) {
      errors.push(`banner.style must be gold, navy, or terracotta (got '${cfg.banner.style}').`);
    }
    if (cfg.banner.linkUrl && !SAFE_URL_RE.test(String(cfg.banner.linkUrl).trim())) {
      errors.push(`banner.linkUrl is not a safe URL: '${cfg.banner.linkUrl}'.`);
    }
  }

  if (cfg.sections && typeof cfg.sections === 'object') {
    for (const [k, v] of Object.entries(cfg.sections)) {
      if (!VALID_SECTION_KEYS.has(k)) errors.push(`Unknown sections key '${k}'.`);
      else if (typeof v !== 'boolean') errors.push(`sections.${k} must be a boolean.`);
    }
  }

  if (cfg.contact && typeof cfg.contact === 'object') {
    for (const urlKey of ['facebookUrl', 'youtubeUrl']) {
      if (cfg.contact[urlKey] && !SAFE_URL_RE.test(String(cfg.contact[urlKey]).trim())) {
        errors.push(`contact.${urlKey} is not a safe URL.`);
      }
    }
  }

  if (cfg.resources && typeof cfg.resources === 'object') {
    for (const [k, v] of Object.entries(cfg.resources)) {
      if (v && !SAFE_URL_RE.test(String(v).trim())) {
        errors.push(`resources.${k} is not a safe URL.`);
      }
    }
  }

  if (cfg.textOverrides && typeof cfg.textOverrides === 'object') {
    for (const lang of ['en', 'ml']) {
      if (cfg.textOverrides[lang] !== undefined && (typeof cfg.textOverrides[lang] !== 'object' || Array.isArray(cfg.textOverrides[lang]))) {
        errors.push(`textOverrides.${lang} must be an object.`);
      }
    }
  }

  return errors;
}

function validateContent(content) {
  const errors = [];
  if (!content || typeof content !== 'object' || Array.isArray(content)) {
    return ['content.json must be a JSON object.'];
  }
  if (content.externalContentUrl && !/^https:\/\//i.test(String(content.externalContentUrl).trim())) {
    errors.push('content.json externalContentUrl must be empty or a valid https:// URL.');
  }
  for (const lang of ['en', 'ml']) {
    if (!content[lang] || typeof content[lang] !== 'object' || Array.isArray(content[lang])) {
      errors.push(`content.json missing '${lang}' object.`);
      continue;
    }
    for (const [k, v] of Object.entries(content[lang])) {
      if (typeof v !== 'string') {
        errors.push(`content.json ${lang}.${k} must be a string.`);
      }
    }
  }
  return errors;
}

function main() {
  const cfgPath = path.resolve(process.cwd(), 'assets/data/site-config.json');
  if (!fs.existsSync(cfgPath)) {
    console.error('Missing assets/data/site-config.json');
    process.exit(1);
  }
  const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
  const errors = validateConfig(cfg);

  const contentPath = path.resolve(process.cwd(), 'assets/data/content.json');
  if (!fs.existsSync(contentPath)) {
    errors.push('Missing assets/data/content.json');
  } else {
    const content = JSON.parse(fs.readFileSync(contentPath, 'utf8'));
    errors.push(...validateContent(content));
    if (!errors.length) {
      console.log(`content.json OK (${Object.keys(content.en).length} EN / ${Object.keys(content.ml).length} ML keys).`);
    }
  }

  if (errors.length) {
    errors.forEach((e) => console.error('ERROR:', e));
    process.exit(1);
  }
  console.log('site-config.json OK.');
}

if (require.main === module) {
  main();
}

module.exports = { validateConfig, validateContent };
