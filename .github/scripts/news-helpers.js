'use strict';

const CATEGORY_MAP = {
  liturgy: { en: 'Liturgy & Devotions', ml: 'ആരാധനയും നൊവേനയും' },
  feasts: { en: 'Feasts & Devotions', ml: 'തിരുനാളുകളും ഭക്തിയും' },
  media: { en: 'Parish Media', ml: 'ഇടവക മീഡിയ' }
};

function normalizeCategoryKey(raw) {
  const val = String(raw || '').trim().toLowerCase();
  if (val.includes('feast') || val === 'events' || val === 'തിരുനാളുകളും ഭക്തിയും') return 'feasts';
  if (val.includes('media') || val.includes('bulletin') || val.includes('മീഡിയ') || val.includes('പ്രസിദ്ധീകരണം')) return 'media';
  return 'liturgy';
}

function isSafeUrl(url) {
  return (
    typeof url === 'string' &&
    /^(https?:\/\/|mailto:|tel:|#|\/?[a-zA-Z0-9_./-]+\.html(?:[?#].*)?$)/.test(url.trim())
  );
}

function normalizeImageUrl(rawUrl) {
  const firstEntry = String(rawUrl || '')
    .split(/\s*[\r\n]+\s*|\s*,\s*(?=https?:\/\/|\/)/)[0]
    .trim();
  if (!firstEntry) return '';

  const driveMatch =
    firstEntry.match(/^https?:\/\/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/i) ||
    firstEntry.match(/^https?:\/\/drive\.google\.com\/(?:open|uc)\?(?:[^#]*&)?id=([a-zA-Z0-9_-]+)/i);
  if (driveMatch && driveMatch[1]) {
    return `https://lh3.googleusercontent.com/d/${driveMatch[1]}`;
  }

  if (/^https?:\/\/\S+$/i.test(firstEntry) || /^\/?[a-zA-Z0-9_./-]+\.(?:png|jpe?g|webp|gif|avif|svg)(?:\?\S*)?$/i.test(firstEntry)) {
    return firstEntry;
  }
  return '';
}

function slugifyId(text, fallbackPrefix) {
  const slug = String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return slug || `${fallbackPrefix || 'news'}-${Date.now()}`;
}

function parseBool(val) {
  if (typeof val === 'boolean') return val;
  const norm = String(val || '').trim().toLowerCase();
  return norm === 'true' || norm === 'yes' || norm === '1' || norm === 'pinned' || norm === 'checked';
}

function parseDateFields(rawDate, rawDateLabelEn, rawDateLabelMl) {
  const trimmed = String(rawDate || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return { date: trimmed, dateLabel: null };
  }
  const enLabel = String(rawDateLabelEn || trimmed || '').trim();
  const mlLabel = String(rawDateLabelMl || enLabel || '').trim();
  if (!enLabel && !mlLabel) {
    return { date: new Date().toISOString().slice(0, 10), dateLabel: null };
  }
  return {
    date: null,
    dateLabel: { en: enLabel || mlLabel, ml: mlLabel || enLabel }
  };
}

function buildNewsItem(input) {
  const categoryKey = normalizeCategoryKey(input.categoryKey || input.category);
  const defaults = CATEGORY_MAP[categoryKey] || CATEGORY_MAP.liturgy;
  const titleEn = String(input.titleEn || input.title || '').trim();
  const titleMl = String(input.titleMl || titleEn).trim();
  const summaryEn = String(input.summaryEn || input.summary || '').trim();
  const summaryMl = String(input.summaryMl || summaryEn).trim();

  if (!titleEn && !titleMl) return null;

  const { date, dateLabel } = parseDateFields(input.date, input.dateLabelEn, input.dateLabelMl);
  const rawLink = String(input.link || '').trim();
  const safeLink = rawLink && isSafeUrl(rawLink) ? rawLink : '';
  const safeImage = normalizeImageUrl(input.image || input.imageUrl || input.image_url || input.photo || input.poster || '');

  const item = {
    id: String(input.id || '').trim() || slugifyId(titleEn || titleMl, date || 'item'),
    categoryKey,
    category: {
      en: String(input.categoryEn || defaults.en).trim(),
      ml: String(input.categoryMl || defaults.ml).trim()
    },
    pinned: parseBool(input.pinned),
    date,
    dateLabel,
    image: safeImage || undefined,
    title: {
      en: titleEn || titleMl,
      ml: titleMl || titleEn
    },
    summary: {
      en: summaryEn || summaryMl,
      ml: summaryMl || summaryEn
    }
  };

  if (safeLink) {
    item.link = safeLink;
    const linkLabelEn = String(input.linkLabelEn || 'Read More').trim();
    const linkLabelMl = String(input.linkLabelMl || 'കൂടുതൽ വായിക്കുക').trim();
    item.linkLabel = { en: linkLabelEn, ml: linkLabelMl };
  }

  return item;
}

function sortAndTrimNews(items, maxItems) {
  const limit = Math.min(Math.max(Number(maxItems) || 10, 1), 10);
  const pinned = items.filter((it) => it && it.pinned);
  const regular = items.filter((it) => it && !it.pinned);
  return [...pinned, ...regular].slice(0, limit);
}

function parseCsvRows(csvText) {
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i += 1) {
    const ch = csvText[i];
    const next = csvText[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  if (rows.length < 2) return [];
  const headers = rows[0].map((h) => String(h || '').trim());
  return rows
    .slice(1)
    .filter((r) => r.some((v) => String(v || '').trim() !== ''))
    .map((r) => {
      const obj = {};
      headers.forEach((h, idx) => {
        if (h) obj[h] = String(r[idx] || '').trim();
      });
      return obj;
    });
}

module.exports = {
  buildNewsItem,
  parseCsvRows,
  sortAndTrimNews
};
