/**
 * One-click Google Form generator for Elamthottam Church News Feed.
 * Run once from your Google Sheet (Extensions -> Apps Script) to create a
 * linked Google Form with exact matching columns in "Form Responses 1".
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
    .setHelpText('Optional: paste an https:// image link or Google Drive share link ("Anyone with the link can view").');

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
