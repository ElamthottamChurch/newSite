/**
 * Google Apps Script Web App for St. Antony the Abbot Church, Elamthottam
 * Allows authorized parish maintainers to insert formatted news rows directly
 * into Google Sheet Row 2 (right below the header row).
 *
 * Setup:
 * 1. Open your Google Sheet -> Extensions -> Apps Script.
 * 2. Paste this file into Code.gs and save.
 * 3. (Recommended) Go to Project Settings -> Script properties and add:
 *      NEWS_ADMIN_SECRET = <your chosen secret passcode>
 * 4. Click Deploy -> New deployment -> Web app:
 *      Execute as: Me
 *      Who has access: Anyone
 * 5. Copy the Web App URL (https://script.google.com/macros/s/.../exec)
 *    and paste it into news-admin.html -> "Direct Google Sheet Sync".
 */

var HEADERS = [
  'titleEn',
  'summaryEn',
  'category',
  'date',
  'image',
  'link',
  'pinned',
  'titleMl',
  'summaryMl'
];

function ensureHeaders(sheet) {
  var lastCol = sheet.getLastColumn();
  var firstRow = lastCol > 0 ? sheet.getRange(1, 1, 1, HEADERS.length).getValues()[0] : [];
  if (!firstRow[0]) {
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
  }
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function doPost(e) {
  try {
    var payload = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var expectedSecret = PropertiesService.getScriptProperties().getProperty('NEWS_ADMIN_SECRET');
    if (expectedSecret && String(payload.secret || '') !== expectedSecret) {
      return jsonResponse({ ok: false, error: 'Unauthorized: invalid passcode.' });
    }

    var titleEn = String(payload.titleEn || '').trim();
    var summaryEn = String(payload.summaryEn || '').trim();
    if (!titleEn || !summaryEn) {
      return jsonResponse({ ok: false, error: 'titleEn and summaryEn are required.' });
    }

    var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
    ensureHeaders(sheet);

    var rowValues = [
      titleEn,
      summaryEn,
      String(payload.category || 'liturgy').trim(),
      String(payload.date || '').trim(),
      String(payload.image || '').trim(),
      String(payload.link || '').trim(),
      payload.pinned === true || String(payload.pinned).toLowerCase() === 'true' ? 'true' : 'false',
      String(payload.titleMl || '').trim(),
      String(payload.summaryMl || '').trim()
    ];

    sheet.insertRowAfter(1);
    sheet.getRange(2, 1, 1, HEADERS.length).setValues([rowValues]);

    return jsonResponse({ ok: true, insertedAtRow: 2, headers: HEADERS });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}
