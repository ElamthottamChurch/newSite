/**
 * Google Form & File-Upload Helper for Elamthottam Church News Feed.
 *
 * Part A: createLinkedNewsForm()
 *   Creates a linked Google Form in your Drive connected to this Spreadsheet.
 *   Note: Google Apps Script FormApp cannot create a "File upload" question via code,
 *   so after creating/editing the Form in Google Forms UI, switch the "Image URL"
 *   question to "File upload" (Allow only image files) if you want direct uploads.
 *
 * Part B: installPhotoUploadShareTrigger() + onFormSubmit(e)
 *   Run installPhotoUploadShareTrigger() ONCE from Apps Script in your Sheet.
 *   Whenever someone uploads a photo via Google Form, onFormSubmit automatically sets
 *   that uploaded Drive file to "Anyone with the link can view" so the website and
 *   news notification popup can display it immediately.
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

function installPhotoUploadShareTrigger() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var existing = ScriptApp.getProjectTriggers();
  for (var i = 0; i < existing.length; i++) {
    if (existing[i].getHandlerFunction() === 'onFormSubmit') {
      ScriptApp.deleteTrigger(existing[i]);
    }
  }
  ScriptApp.newTrigger('onFormSubmit').forSpreadsheet(ss).onFormSubmit().create();
  Logger.log('Installed onFormSubmit photo auto-sharing trigger for spreadsheet: ' + ss.getId());
}

function extractDriveIdsFromText_(text) {
  var ids = [];
  var str = String(text || '');
  var re = /drive\.google\.com\/(?:file\/d\/|open\?(?:[^#\s]*&)?id=|uc\?(?:[^#\s]*&)?id=)([a-zA-Z0-9_-]+)/gi;
  var match;
  while ((match = re.exec(str)) !== null) {
    if (match[1]) ids.push(match[1]);
  }
  return ids;
}

function onFormSubmit(e) {
  if (!e || !e.values) return;
  var joined = e.values.join(' , ');
  var fileIds = extractDriveIdsFromText_(joined);
  for (var i = 0; i < fileIds.length; i++) {
    try {
      DriveApp.getFileById(fileIds[i]).setSharing(
        DriveApp.Access.ANYONE_WITH_LINK,
        DriveApp.Permission.VIEW
      );
    } catch (err) {
      Logger.log('Could not update sharing for Drive file ' + fileIds[i] + ': ' + err);
    }
  }
}
