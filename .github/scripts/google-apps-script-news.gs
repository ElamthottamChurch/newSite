/**
 * Google Apps Script Web App for St. Antony the Abbot Church, Elamthottam
 * Allows authorized parish maintainers (with NEWS_ADMIN_SECRET) to:
 *   1. Upload a photo/poster image and/or a PDF document directly to Google Drive
 *      (automatically shared as "Anyone with the link can view").
 *   2. Insert the validated news row into Google Sheet Row 2 WITHOUT granting
 *      anyone direct Google Sheet edit permission.
 *
 * Setup (takes ~3 minutes):
 * 1. Open your Google Sheet -> Extensions -> Apps Script.
 * 2. Paste this file into Code.gs and save.
 * 3. (REQUIRED) Project Settings -> Script properties -> Add property:
 *      NEWS_ADMIN_SECRET = <strong random secret passcode>
 *    (OPTIONAL) Add property to pin uploads to a specific Drive folder:
 *      NEWS_UPLOAD_FOLDER_ID = <Google Drive folder ID>
 *    If omitted, a folder named "Elamthottam News Uploads" is created automatically.
 *    NOTE: All requests are rejected (fail-closed) until NEWS_ADMIN_SECRET is set.
 * 4. Click Deploy -> New deployment -> Web app:
 *      Execute as: Me
 *      Who has access: Anyone
 * 5. Copy the Web App URL (https://script.google.com/macros/s/.../exec)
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

/**
 * Constant-time string comparison to avoid timing leaks on passcode checks.
 */
function secretsMatch(a, b) {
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
function safeSheetCell(val, maxLen) {
  var s = String(val || '').replace(/[\r\n\t]+/g, ' ').trim();
  if (maxLen && s.length > maxLen) s = s.slice(0, maxLen);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}

function isSafeHttpOrPageUrl(val) {
  var s = String(val || '').trim();
  if (!s) return true;
  return /^(https?:\/\/\S+|mailto:\S+|tel:[+0-9\s-]+|#[a-zA-Z0-9_-]+|\/?[a-zA-Z0-9_./-]+\.html(?:[?#]\S*)?)$/i.test(s);
}

function isSafeImageUrl(val) {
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
  // Strip optional data:...;base64, prefix
  var commaIdx = rawBase64.indexOf(',');
  if (commaIdx !== -1 && rawBase64.slice(0, commaIdx).indexOf('base64') !== -1) {
    rawBase64 = rawBase64.slice(commaIdx + 1);
  }
  if (!rawBase64) {
    throw new Error('Uploaded file data is empty.');
  }

  // Quick size estimate before decoding to avoid exhausting Apps Script memory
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
      return jsonResponse({
        ok: false,
        error: 'Server misconfigured: set NEWS_ADMIN_SECRET in Apps Script Project Settings -> Script properties.'
      });
    }
    if (!secretsMatch(payload.secret, expectedSecret)) {
      return jsonResponse({ ok: false, error: 'Unauthorized: invalid passcode.' });
    }

    var titleEn = safeSheetCell(payload.titleEn, 200);
    var summaryEn = safeSheetCell(payload.summaryEn, 1200);
    if (!titleEn || !summaryEn) {
      return jsonResponse({ ok: false, error: 'titleEn and summaryEn are required.' });
    }

    var rawCat = String(payload.category || 'liturgy').trim().toLowerCase();
    var category = ALLOWED_CATEGORIES[rawCat] ? rawCat : 'liturgy';

    var rawImage = String(payload.image || '').trim();
    var rawLink = String(payload.link || '').trim();

    if (!isSafeImageUrl(rawImage)) {
      return jsonResponse({ ok: false, error: 'Image URL must start with https:// or http://.' });
    }
    if (!isSafeHttpOrPageUrl(rawLink)) {
      return jsonResponse({ ok: false, error: 'Related link must be a valid https://, http://, mailto:, tel:, or .html URL.' });
    }

    // Handle direct Drive file uploads (takes precedence over fallback URLs)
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

    var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
    ensureHeaders(sheet);

    var rowValues = [
      titleEn,
      summaryEn,
      category,
      safeSheetCell(payload.date, 80),
      safeSheetCell(rawImage, 500),
      safeSheetCell(rawLink, 500),
      payload.pinned === true || String(payload.pinned).toLowerCase() === 'true' ? 'true' : 'false',
      safeSheetCell(payload.titleMl, 240),
      safeSheetCell(payload.summaryMl, 1500)
    ];

    sheet.insertRowAfter(1);
    sheet.getRange(2, 1, 1, HEADERS.length).setValues([rowValues]);

    return jsonResponse({
      ok: true,
      insertedAtRow: 2,
      headers: HEADERS,
      imageUrl: rawImage,
      linkUrl: rawLink,
      uploadedImage: uploadedImage ? { name: uploadedImage.name, size: uploadedImage.size, viewUrl: uploadedImage.viewUrl } : null,
      uploadedAttachment: uploadedAttachment ? { name: uploadedAttachment.name, size: uploadedAttachment.size, viewUrl: uploadedAttachment.viewUrl } : null
    });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}
