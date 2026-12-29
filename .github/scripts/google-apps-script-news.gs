/**
 * Google Apps Script Web App for St. Antony the Abbot Church, Elamthottam
 * Allows authorized parish maintainers (with NEWS_ADMIN_SECRET) to:
 *   1. Upload a photo/poster image and/or a PDF document directly to Google Drive
 *      (automatically shared as "Anyone with the link can view").
 *   2. Insert the validated news row into Google Sheet Row 2 mapped BY ROW 1
 *      HEADER NAME (works with both Google Form Responses sheets that start
 *      with "Timestamp" AND standalone news sheets) WITHOUT granting anyone
 *      direct Google Sheet edit permission.
 *
 * Setup (takes ~3 minutes):
 * 1. Open your Google Sheet -> Extensions -> Apps Script.
 * 2. Paste this file into Code.gs and save.
 * 3. (REQUIRED) Project Settings -> Script properties -> Add property:
 *      NEWS_ADMIN_SECRET = <strong random secret passcode>
 *    (OPTIONAL) Pin uploads to a specific Drive folder:
 *      NEWS_UPLOAD_FOLDER_ID = <Google Drive folder ID>
 *    (OPTIONAL) Target a specific sheet tab name (defaults to the first tab):
 *      NEWS_SHEET_NAME = <tab name>
 *    (OPTIONAL) Only needed if this script is standalone (not opened from the Sheet):
 *      NEWS_SHEET_ID = <Google Sheet ID>
 *    NOTE: All POST requests are rejected (fail-closed) until NEWS_ADMIN_SECRET is set.
 * 4. Click "Run" with setupAndVerify selected to authorize Drive & Sheet permissions
 *    and verify your setup (including detected Row 1 headers) in the Execution Log.
 * 5. Click Deploy -> Manage deployments -> Edit (pencil) -> Version: "New version" -> Deploy.
 *    (Or Deploy -> New deployment -> Web app: Execute as Me, Who has access Anyone.)
 * 6. Copy the Web App URL (https://script.google.com/macros/s/.../exec)
 *    and paste it into news-admin.html -> "Direct Publish Settings".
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

var ALLOWED_CATEGORIES = {
  liturgy: true,
  feasts: true,
  media: true
};

var ALLOWED_IMAGE_MIMES = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif'
};

var ALLOWED_DOC_MIMES = {
  'application/pdf': '.pdf'
};

var MAX_IMAGE_BYTES = 5 * 1024 * 1024;   // 5 MB decoded
var MAX_DOC_BYTES = 10 * 1024 * 1024;    // 10 MB decoded
var DEFAULT_UPLOAD_FOLDER_NAME = 'Elamthottam News Uploads';

/**
 * Run this ONCE from the Apps Script Editor toolbar ("Run" button) to:
 *   - Authorize Google Sheets & Google Drive access
 *   - Verify detected Row 1 headers (creates defaults only if Row 1 is blank)
 *   - Create/verify the "Elamthottam News Uploads" Drive folder
 *   - Check whether NEWS_ADMIN_SECRET is configured
 */
function setupAndVerify() {
  var sheet = getTargetSheet_();
  var headers = ensureHeaders_(sheet);
  var folder = getUploadFolder_();
  var secretSet = Boolean(PropertiesService.getScriptProperties().getProperty('NEWS_ADMIN_SECRET'));

  Logger.log('OK: Connected to sheet tab "' + sheet.getName() + '" (' + sheet.getParent().getName() + ').');
  Logger.log('OK: Detected Row 1 headers (' + headers.length + ' cols): ' + headers.join(' | '));
  Logger.log('OK: Upload folder ready: "' + folder.getName() + '" - ' + folder.getUrl());
  if (secretSet) {
    Logger.log('OK: NEWS_ADMIN_SECRET is configured. Ready to deploy as Web App!');
  } else {
    Logger.log('ACTION NEEDED: Add NEWS_ADMIN_SECRET in Project Settings -> Script properties before publishing.');
  }
}

/**
 * Simple health check when visiting the deployed Web App URL in a browser.
 */
function doGet() {
  var secretSet = Boolean(PropertiesService.getScriptProperties().getProperty('NEWS_ADMIN_SECRET'));
  return jsonResponse_({
    ok: true,
    service: 'Elamthottam News Web App',
    secretConfigured: secretSet
  });
}

function getTargetSheet_() {
  var props = PropertiesService.getScriptProperties();
  var sheetId = props.getProperty('NEWS_SHEET_ID');
  var ss = sheetId ? SpreadsheetApp.openById(sheetId) : SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error(
      'No Google Sheet attached. Open Apps Script from your Google Sheet (Extensions -> Apps Script), or set NEWS_SHEET_ID in Script properties.'
    );
  }
  var sheetName = props.getProperty('NEWS_SHEET_NAME');
  var sheet = sheetName ? ss.getSheetByName(sheetName) : ss.getSheets()[0];
  if (!sheet) {
    throw new Error('Sheet tab "' + sheetName + '" not found. Check NEWS_SHEET_NAME in Script properties.');
  }
  return sheet;
}

function ensureHeaders_(sheet) {
  var target = sheet || getTargetSheet_();
  var lastCol = target.getLastColumn();
  if (lastCol > 0) {
    var existing = target.getRange(1, 1, 1, lastCol).getValues()[0];
    var hasAny = existing.some(function (h) { return String(h || '').trim() !== ''; });
    if (hasAny) return existing.map(function (h) { return String(h || '').trim(); });
  }
  target.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
  target.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
  return HEADERS.slice();
}

/**
 * Maps news fields onto the sheet's actual Row 1 headers (any column order),
 * supporting both Google Form Responses columns ("Timestamp", "Title (English)",
 * "Summary (English)", "Date or Schedule Label", "Image URL", "Related Link",
 * "Pinned", "Title (Malayalam)", "Summary (Malayalam)") and camelCase headers.
 */
function buildRowForHeaders_(headers, fields) {
  var isFormSheet = headers.some(function (h) {
    return /^timestamp$/i.test(h) || /title\s*\(english\)/i.test(h);
  });

  return headers.map(function (rawHeader) {
    var h = String(rawHeader || '').trim().toLowerCase();
    if (!h) return '';
    if (h === 'timestamp') return new Date();
    if (h === 'title (english)' || h === 'titleen' || h === 'title_en' || h === 'title') return fields.titleEn;
    if (h === 'summary (english)' || h === 'summaryen' || h === 'summary_en' || h === 'summary') return fields.summaryEn;
    if (h === 'category' || h === 'categorykey' || h === 'category_key') return fields.category;
    if (h === 'date or schedule label' || h === 'date' || h === 'schedule') return fields.date;
    if (h === 'image url' || h === 'image' || h === 'imageurl' || h === 'image_url' || h === 'upload photo' || h === 'upload image' || h === 'photo' || h === 'poster') return fields.image;
    if (h === 'related link' || h === 'link' || h === 'url') return fields.link;
    if (h === 'pinned') return isFormSheet ? (fields.pinned ? 'Yes' : 'No') : (fields.pinned ? 'true' : 'false');
    if (h === 'title (malayalam)' || h === 'titleml' || h === 'title_ml') return fields.titleMl;
    if (h === 'summary (malayalam)' || h === 'summaryml' || h === 'summary_ml') return fields.summaryMl;
    return '';
  });
}

function jsonResponse_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}

/**
 * Constant-time string comparison to avoid timing leaks on passcode checks.
 */
function secretsMatch_(a, b) {
  var sa = String(a || '');
  var sb = String(b || '');
  if (!sa || !sb || sa.length !== sb.length) return false;
  var diff = 0;
  for (var i = 0; i < sa.length; i++) {
    diff |= sa.charCodeAt(i) ^ sb.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Trim, cap length, and neutralize Google Sheets formula injection (=, +, -, @).
 */
function safeSheetCell_(val, maxLen) {
  var s = String(val || '').replace(/[\r\n\t]+/g, ' ').trim();
  if (maxLen && s.length > maxLen) s = s.slice(0, maxLen);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}

function isSafeHttpOrPageUrl_(val) {
  var s = String(val || '').trim();
  if (!s) return true;
  return /^(https?:\/\/\S+|mailto:\S+|tel:[+0-9\s-]+|#[a-zA-Z0-9_-]+|\/?[a-zA-Z0-9_./-]+\.html(?:[?#]\S*)?)$/i.test(s);
}

function isSafeImageUrl_(val) {
  var s = String(val || '').trim();
  if (!s) return true;
  return /^https?:\/\/\S+$/i.test(s);
}

function sanitizeFilename_(name, fallbackBase, ext) {
  var base = String(name || fallbackBase || 'upload')
    .replace(/\.[a-zA-Z0-9]{1,6}$/, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  if (!base) base = fallbackBase || 'upload';
  var stamp = Utilities.formatDate(new Date(), 'UTC', 'yyyyMMdd-HHmmss');
  return stamp + '-' + base + ext;
}

function getUploadFolder_() {
  var props = PropertiesService.getScriptProperties();
  var folderId = props.getProperty('NEWS_UPLOAD_FOLDER_ID');
  if (folderId) {
    try {
      return DriveApp.getFolderById(folderId);
    } catch (err) {
      Logger.log('Saved NEWS_UPLOAD_FOLDER_ID unavailable, falling back: ' + err);
    }
  }
  var matches = DriveApp.getFoldersByName(DEFAULT_UPLOAD_FOLDER_NAME);
  var folder = matches.hasNext() ? matches.next() : DriveApp.createFolder(DEFAULT_UPLOAD_FOLDER_NAME);
  props.setProperty('NEWS_UPLOAD_FOLDER_ID', folder.getId());
  return folder;
}

function saveUploadedFile_(fileObj, allowedMimes, maxBytes, fallbackBase) {
  if (!fileObj || typeof fileObj !== 'object') return null;

  var mime = String(fileObj.mimeType || '').trim().toLowerCase();
  var ext = allowedMimes[mime];
  if (!ext) {
    throw new Error('Unsupported file type: ' + (mime || 'unknown') + '.');
  }

  var rawBase64 = String(fileObj.dataBase64 || '').trim();
  var commaIdx = rawBase64.indexOf(',');
  if (commaIdx !== -1 && rawBase64.slice(0, commaIdx).indexOf('base64') !== -1) {
    rawBase64 = rawBase64.slice(commaIdx + 1);
  }
  if (!rawBase64) {
    throw new Error('Uploaded file data is empty.');
  }

  var estBytes = Math.floor((rawBase64.length * 3) / 4);
  if (estBytes > maxBytes + 1024) {
    throw new Error('File exceeds the ' + Math.round(maxBytes / (1024 * 1024)) + ' MB upload limit.');
  }

  var bytes = Utilities.base64Decode(rawBase64);
  if (bytes.length > maxBytes) {
    throw new Error('File exceeds the ' + Math.round(maxBytes / (1024 * 1024)) + ' MB upload limit.');
  }

  var safeName = sanitizeFilename_(fileObj.name, fallbackBase, ext);
  var blob = Utilities.newBlob(bytes, mime, safeName);
  var folder = getUploadFolder_();
  var file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

  var id = file.getId();
  return {
    id: id,
    name: safeName,
    size: bytes.length,
    viewUrl: 'https://drive.google.com/file/d/' + id + '/view',
    directImageUrl: 'https://lh3.googleusercontent.com/d/' + id,
    downloadUrl: 'https://drive.usercontent.google.com/download?id=' + id + '&export=download&confirm=t'
  };
}

function doPost(e) {
  try {
    var payload = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var expectedSecret = PropertiesService.getScriptProperties().getProperty('NEWS_ADMIN_SECRET');

    // Fail-closed: require NEWS_ADMIN_SECRET to be configured server-side
    if (!expectedSecret) {
      return jsonResponse_({
        ok: false,
        error: 'Server misconfigured: set NEWS_ADMIN_SECRET in Apps Script Project Settings -> Script properties.'
      });
    }
    if (!secretsMatch_(payload.secret, expectedSecret)) {
      return jsonResponse_({ ok: false, error: 'Unauthorized: invalid passcode.' });
    }

    var titleEn = safeSheetCell_(payload.titleEn, 200);
    var summaryEn = safeSheetCell_(payload.summaryEn, 1200);
    if (!titleEn || !summaryEn) {
      return jsonResponse_({ ok: false, error: 'titleEn and summaryEn are required.' });
    }

    var rawCat = String(payload.category || 'liturgy').trim().toLowerCase();
    var category = ALLOWED_CATEGORIES[rawCat] ? rawCat : 'liturgy';

    var rawImage = String(payload.image || '').trim();
    var rawLink = String(payload.link || '').trim();

    if (!isSafeImageUrl_(rawImage)) {
      return jsonResponse_({ ok: false, error: 'Image URL must start with https:// or http://.' });
    }
    if (!isSafeHttpOrPageUrl_(rawLink)) {
      return jsonResponse_({ ok: false, error: 'Related link must be a valid https://, http://, mailto:, tel:, or .html URL.' });
    }

    var uploadedImage = null;
    if (payload.imageFile && payload.imageFile.dataBase64) {
      uploadedImage = saveUploadedFile_(payload.imageFile, ALLOWED_IMAGE_MIMES, MAX_IMAGE_BYTES, 'news-photo');
      rawImage = uploadedImage.viewUrl;
    }

    var uploadedAttachment = null;
    if (payload.attachmentFile && payload.attachmentFile.dataBase64) {
      uploadedAttachment = saveUploadedFile_(payload.attachmentFile, ALLOWED_DOC_MIMES, MAX_DOC_BYTES, 'news-attachment');
      rawLink = uploadedAttachment.viewUrl;
    }

    var sheet = getTargetSheet_();
    var headers = ensureHeaders_(sheet);
    var isPinned = payload.pinned === true || String(payload.pinned).toLowerCase() === 'true';

    var rowValues = buildRowForHeaders_(headers, {
      titleEn: titleEn,
      summaryEn: summaryEn,
      category: category,
      date: safeSheetCell_(payload.date, 80),
      image: safeSheetCell_(rawImage, 500),
      link: safeSheetCell_(rawLink, 500),
      pinned: isPinned,
      titleMl: safeSheetCell_(payload.titleMl, 240),
      summaryMl: safeSheetCell_(payload.summaryMl, 1500)
    });

    sheet.insertRowAfter(1);
    sheet.getRange(2, 1, 1, rowValues.length).setValues([rowValues]);

    return jsonResponse_({
      ok: true,
      insertedAtRow: 2,
      headers: headers,
      imageUrl: rawImage,
      linkUrl: rawLink,
      uploadedImage: uploadedImage ? { name: uploadedImage.name, size: uploadedImage.size, viewUrl: uploadedImage.viewUrl } : null,
      uploadedAttachment: uploadedAttachment ? { name: uploadedAttachment.name, size: uploadedAttachment.size, viewUrl: uploadedAttachment.viewUrl } : null
    });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}
