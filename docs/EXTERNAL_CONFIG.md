# External Site Customization Guide

Every piece of text, configuration, and theme setting on the website is stored in **two clean JSON files** under `assets/data/`:

1. **[`assets/data/content.json`](../assets/data/content.json)** — **All site writings** (`465` English + `468` Malayalam keys): every heading, paragraph, Qurbana timing, priest bio, feast date, button label, placeholder, gallery caption, and page title across all 6 pages.
   - To edit **any wording** on the entire site, edit `en.<key>` or `ml.<key>` directly in `content.json`.
   - To host **all writings externally**, upload a copy of `content.json` anywhere over HTTPS (e.g., GitHub Gist / raw repo URL) and paste its URL into `externalContentUrl`.
   - To regenerate `content.json` after adding new `data-i18n` tags to HTML:
     ```bash
     node .github/scripts/extract-content-json.js
     ```
2. **[`assets/data/site-config.json`](../assets/data/site-config.json)** — **Theme colors, top announcement banner, section visibility, contact & social links, resources, stats, and optional overrides**.
   - Static HTML and `assets/js/i18n-ml.js` stay in place purely as instant SEO / offline / `file://` fallbacks.

---

## 3 Ways to Manage the Site from Outside

### Option A — Live Google Sheet (`Settings` Tab, Recommended)
Edit values right from your phone or browser — changes appear live on the website without pushing to GitHub.

1. Create a tab named **`Settings`** in your parish Google Sheet with 3 columns:
   | `key` | `en` | `ml` |
   | --- | --- | --- |
   | `banner.enabled` | `true` | |
   | `banner.style` | `gold` | |
   | `banner.text` | `Feast Day Live Stream Today at 5:30 PM` | `ഇന്ന് വൈകിട്ട് 5:30-ന് തിരുനാൾ തത്സമയ സംപ്രേഷണം` |
   | `banner.linkUrl` | `https://www.youtube.com/@elamthottampally2721` | |
   | `banner.linkLabel` | `Watch Live` | `തത്സമയം കാണുക` |
   | `theme.navy900` | `#0e223d` | |
   | `theme.gold400` | `#d4af5a` | |
   | `sections.gallery` | `true` | |
   | `contact.phone` | `+91 94471 35059` | |
   | `contact.email` | `babbapallyelamthottam@gmail.com` | |
   | `hero.eyebrow` | `Syro-Malabar Eparchy of Pala` | `പാലാ സീറോ-മലബാർ രൂപത` |
2. Set the sheet to **Anyone with the link can view**.
3. Copy its `gviz` URL:
   ```text
   https://docs.google.com/spreadsheets/d/<SHEET_ID>/gviz/tq?tqx=out:json&headers=1&sheet=Settings
   ```
4. Paste it into `externalConfigSheetUrl` in `assets/data/site-config.json` (and commit once).

### Option B — Live External JSON URL
- Host a `site-config.json` externally and set `externalConfigUrl` in `assets/data/site-config.json`.
- Host a full `content.json` externally and set `externalContentUrl` in `assets/data/content.json`.

### Option C — Automated Daily Sync into GitHub Pages (Fastest)
Add one of these **GitHub Repository Variables** under **Settings → Secrets and variables → Actions → Variables**:
- `SITE_CONFIG_SHEET_CSV_URL` — Published CSV URL of your `Settings` tab, **or**
- `SITE_CONFIG_URL` — Raw HTTPS JSON URL

`.github/workflows/sync-site-config.yml` validates and merges updates into `assets/data/site-config.json` daily at `02:30 UTC` (or manually via **Actions → Run workflow**) and redeploys Pages automatically.

---

## Supported Keys Reference (`site-config.json` & Google Sheet)

| Key Prefix | Example | Effect |
| --- | --- | --- |
| `theme.*` | `theme.navy900`, `theme.gold400`, `theme.bgCream`, `theme.bgIvory`, `theme.terracotta` | Updates site color palette CSS variables (validated hex colors only). |
| `banner.*` | `banner.enabled`, `banner.style` (`gold` \| `navy` \| `terracotta`), `banner.text`, `banner.linkUrl`, `banner.linkLabel`, `banner.dismissible` | Shows/hides an optional announcement bar at the top of every page. |
| `sections.*` | `sections.stats`, `sections.timings`, `sections.feasts`, `sections.clergy`, `sections.ministries`, `sections.resources`, `sections.gallery`, `sections.visit`, `sections.news` | Shows (`true`) or hides (`false`) homepage sections. |
| `contact.*` | `contact.phone`, `contact.email`, `contact.facebookUrl`, `contact.youtubeUrl` | Updates matching phone, email, and social links across all pages. |
| `resources.*` | `resources.novenaVideoUrl`, `resources.bulletinDownloadUrl`, `resources.bulletinShareUrl` | Updates Novena & Bava Spandhanam links site-wide. |
| `stats.*` | `stats.year`, `stats.families`, `stats.wards`, `stats.eparchyRank` | Updates the 4-cell Parish Milestones strip. |
| `<any key from content.json>` | `hero.title`, `vicar.name`, `asst.name`, `feast.1.title`, etc. | Overrides **any** English (`en`) or Malayalam (`ml`) text across all 6 HTML pages! |

> **Security:** Every color must be a valid hex value (`#rrggbb`). Every URL must use `https://`, `http://`, `mailto:`, `tel:`, `#`, or a relative `.html` path — `javascript:` and `data:` URLs are blocked automatically. Plain-text overrides use `textContent`, and rich `*Html` entries are sanitized to an explicit inline formatting tag allowlist with zero attributes.
