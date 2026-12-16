'use strict';

const fs = require('fs');
const path = require('path');
const { buildNewsItem, sortAndTrimNews } = require('./news-helpers');

function parseIssueForm(body) {
  const sections = {};
  const chunks = String(body || '').split(/^###\s+/m);
  for (const chunk of chunks) {
    const firstBreak = chunk.indexOf('\n');
    if (firstBreak === -1) continue;
    const label = chunk.slice(0, firstBreak).trim();
    const rawVal = chunk.slice(firstBreak + 1).trim();
    const cleaned = rawVal === '_No response_' ? '' : rawVal;
    sections[label] = cleaned;
  }
  return sections;
}

function main() {
  const eventPath = process.env.GITHUB_EVENT_PATH;
  if (!eventPath || !fs.existsSync(eventPath)) {
    throw new Error('GITHUB_EVENT_PATH not found');
  }

  const event = JSON.parse(fs.readFileSync(eventPath, 'utf8'));
  const issue = event.issue;
  if (!issue || !issue.body) {
    throw new Error('Missing issue body in event payload');
  }

  const fields = parseIssueForm(issue.body);
  const titleEn = fields['Title (English)'] || '';
  const summaryEn = fields['Summary (English)'] || '';
  if (!titleEn || !summaryEn) {
    throw new Error('Issue form is missing required Title (English) or Summary (English).');
  }

  const pinnedRaw = fields['Priority Placement'] || '';
  const isPinned = /^-\s*\[[xX]\]/m.test(pinnedRaw);

  const newItem = buildNewsItem({
    id: `issue-${issue.number}`,
    titleEn,
    titleMl: fields['Title (Malayalam - optional)'] || '',
    categoryKey: fields['Category'] || 'liturgy',
    date: fields['Date or Schedule Label'] || '',
    summaryEn,
    summaryMl: fields['Summary (Malayalam - optional)'] || '',
    image: fields['Image URL (optional)'] || '',
    link: fields['Related Link (optional)'] || '',
    linkLabelEn: fields['Link Button Label (English - optional)'] || 'Read More',
    linkLabelMl: fields['Link Button Label (Malayalam - optional)'] || 'കൂടുതൽ വായിക്കുക',
    pinned: isPinned
  });

  if (!newItem) {
    throw new Error('Could not build a valid news item from issue form fields.');
  }

  const newsPath = path.resolve(process.cwd(), 'assets/data/news.json');
  const current = JSON.parse(fs.readFileSync(newsPath, 'utf8'));
  const existingItems = Array.isArray(current.items) ? current.items.filter((it) => it && it.id !== newItem.id) : [];

  const updated = {
    externalFeedUrl: typeof current.externalFeedUrl === 'string' ? current.externalFeedUrl : '',
    maxItems: Math.min(Math.max(Number(current.maxItems) || 10, 1), 10),
    items: sortAndTrimNews([newItem, ...existingItems], current.maxItems)
  };

  fs.writeFileSync(newsPath, JSON.stringify(updated, null, 2) + '\n', 'utf8');
  console.log(`Published news item '${newItem.id}' (${newItem.title.en}) from issue #${issue.number}.`);
}

main();
