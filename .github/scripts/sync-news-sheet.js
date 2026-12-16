'use strict';

const fs = require('fs');
const path = require('path');
const { buildNewsItem, parseCsvRows, sortAndTrimNews } = require('./news-helpers');

async function main() {
  const csvUrl = String(process.env.NEWS_SHEET_CSV_URL || '').trim();
  if (!/^https:\/\//i.test(csvUrl)) {
    throw new Error('NEWS_SHEET_CSV_URL must be a valid https:// URL.');
  }

  const res = await fetch(csvUrl, { redirect: 'follow' });
  if (!res.ok) {
    throw new Error(`Failed to fetch NEWS_SHEET_CSV_URL: HTTP ${res.status}`);
  }
  const csvText = await res.text();
  const rows = parseCsvRows(csvText);

  const orderedRows =
    rows.some((r) => r.Timestamp || r.timestamp)
      ? [...rows].sort((a, b) => Date.parse(b.Timestamp || b.timestamp || 0) - Date.parse(a.Timestamp || a.timestamp || 0))
      : rows;

  const parsedItems = orderedRows
    .map((row) =>
      buildNewsItem({
        id: row.id,
        categoryKey: row.categoryKey || row.category || row.Category,
        categoryEn: row.categoryEn || row.category_en,
        categoryMl: row.categoryMl || row.category_ml,
        pinned: row.pinned || row.Pinned,
        date: row.date || row.Date || row['Date or Schedule Label'],
        dateLabelEn: row.dateLabelEn || row.dateLabel || row.date_label_en,
        dateLabelMl: row.dateLabelMl || row.date_label_ml,
        titleEn: row.titleEn || row.title || row.title_en || row['Title (English)'] || row.Title,
        titleMl: row.titleMl || row.title_ml || row['Title (Malayalam)'],
        summaryEn: row.summaryEn || row.summary || row.summary_en || row['Summary (English)'] || row.Summary,
        summaryMl: row.summaryMl || row.summary_ml || row['Summary (Malayalam)'],
        link: row.link || row.Link || row['Related Link'],
        image:
          row.image ||
          row.Image ||
          row.imageUrl ||
          row.image_url ||
          row['Image URL'] ||
          row['Upload Photo'] ||
          row['Upload Image'] ||
          row.Photo ||
          row.photo ||
          row.poster,
        linkLabelEn: row.linkLabelEn || row.linkLabel || row.link_label_en,
        linkLabelMl: row.linkLabelMl || row.link_label_ml
      })
    )
    .filter(Boolean);

  if (!parsedItems.length) {
    console.log('CSV feed currently has 0 valid news items; keeping existing news.json.');
    return;
  }

  const newsPath = path.resolve(process.cwd(), 'assets/data/news.json');
  const current = JSON.parse(fs.readFileSync(newsPath, 'utf8'));

  const updated = {
    externalFeedUrl: typeof current.externalFeedUrl === 'string' ? current.externalFeedUrl : '',
    maxItems: Math.min(Math.max(Number(current.maxItems) || 10, 1), 10),
    items: sortAndTrimNews(parsedItems, current.maxItems)
  };

  fs.writeFileSync(newsPath, JSON.stringify(updated, null, 2) + '\n', 'utf8');
  console.log(`Synced ${updated.items.length} news items from Google Sheet CSV.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
