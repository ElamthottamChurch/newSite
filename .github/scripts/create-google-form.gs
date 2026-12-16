/**
 * Google Form & File-Upload Helper for Elamthottam Church News Feed.
 *
 * Part A: createLinkedNewsForm()
 *   Creates a linked Google Form in your Drive connected to this Spreadsheet.
 *   Note: Google Apps Script FormApp cannot create a "File upload" question via code,
 *   so after creating/editing the Form in Google Forms UI, switch the "Image URL"
 *   question to "File upload" (Allow only image files) if you want direct uploads.
 *
 * Part B: installPhotoUploadShareTrigger() + shareAllExistingFormPhotos() + onFormSubmit(e)
 *   Run installPhotoUploadShareTrigger() ONCE from Apps Script inside your Sheet.
 *   It immediately sets "Anyone with the link can view" on any photos ALREADY in the
 *   sheet, and installs an automatic trigger so every future Google Form upload is
 *   also shared automatically for the website and notification popup.
 */

function createLinkedNewsForm() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var form = FormApp.create('Elamthottam Pally – News & Announcements');
  form.setDescription(
    'Submit a new parish announcement, liturgy notice, or feast update. Submissions appear automatically on the website.'
  );

  form.addTextItem().setTitle('Title (English)').setRequired(true);
  form.addParagraphTextItem().setTitle('Summary (English)').setRequired(true);

  var catItem = form.addListItem().setTitle('Category').setRequired(true);
  catItem.setChoiceValues(['liturgy', 'feasts', 'media']);

  form
    .addTextItem()
    .setTitle('Date or Schedule Label')
    .setHelpText('Enter YYYY-MM-DD (e.g., 2026-12-25) or text like Every Thursday.')
    .setRequired(true);

  form
    .addTextItem()
    .setTitle('Image URL')
    .setHelpText('Optional: change this to a File upload question in Google Forms UI for direct photo uploads.');

  form
    .addTextItem()
    .setTitle('Related Link')
    .setHelpText('Optional: paste a Facebook post URL, YouTube URL, or index.html#timings.');

  var pinItem = form.addMultipleChoiceItem().setTitle('Pinned').setRequired(true);
  pinItem.setChoiceValues(['No', 'Yes']);

  form.addTextItem().setTitle('Title (Malayalam)');
  form.addParagraphTextItem().setTitle('Summary (Malayalam)');

  form.setDestination(FormApp.DestinationType.SPREADSHEET, ss.getId());

  Logger.log('Form Edit URL: ' + form.getEditUrl());
  Logger.log('Form Public Link (Share to Parish Team): ' + form.getPublishedUrl());
}

function shareDriveIdsFromText_(text) {
  var count = 0;
  var str = String(text || '');
  var re = /drive\.google\.com\/(?:file\/d\/|open\?(?:[^#\s]*&)?id=|uc\?(?:[^#\s]*&)?id=)([a-zA-Z0-9_-]+)/gi;
  var match;
  while ((match = re.exec(str)) !== null) {
    if (!match[1]) continue;
    try {
      DriveApp.getFileById(match[1]).setSharing(
        DriveApp.Access.ANYONE_WITH_LINK,
        DriveApp.Permission.VIEW
      );
      count++;
    } catch (err) {
      Logger.log('Could not update sharing for Drive file ' + match[1] + ': ' + err);
    }
  }
  return count;
}

function shareAllExistingFormPhotos() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheets = ss.getSheets();
  var sharedCount = 0;
  for (var s = 0; s < sheets.length; s++) {
    var data = sheets[s].getDataRange().getValues();
    for (var r = 0; r < data.length; r++) {
      sharedCount += shareDriveIdsFromText_(data[r].join(' , '));
    }
  }
  Logger.log('Verified public view sharing on ' + sharedCount + ' uploaded photo(s).');
}

function installPhotoUploadShareTrigger() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var existing = ScriptApp.getProjectTriggers();
  for (var i = 0; i < existing.length; i++) {
    if (existing[i].getHandlerFunction() === 'onFormSubmit') {
      ScriptApp.deleteTrigger(existing[i]);
    }
  }
  ScriptApp.newTrigger('onFormSubmit').forSpreadsheet(ss).onFormSubmit().create();
  shareAllExistingFormPhotos();
  Logger.log('Installed onFormSubmit photo auto-sharing trigger for spreadsheet: ' + ss.getId());
}

function onFormSubmit(e) {
  if (!e) return;
  if (e.values) {
    shareDriveIdsFromText_(e.values.join(' , '));
  } else if (e.namedValues) {
    var vals = [];
    for (var k in e.namedValues) {
      if (Object.prototype.hasOwnProperty.call(e.namedValues, k)) {
        vals.push(String(e.namedValues[k]));
      }
    }
    shareDriveIdsFromText_(vals.join(' , '));
  }
}
