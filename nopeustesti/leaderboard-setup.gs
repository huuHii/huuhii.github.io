const LEADERBOARD_TAB = 'Leaderboard';
const LEADERBOARD_COLUMNS = ['submittedAt', 'playerName', 'score', 'mode', 'lives'];

// Run once from the Apps Script editor attached to the development spreadsheet.
function setupLeaderboard() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = spreadsheet.getSheetByName(LEADERBOARD_TAB)
    || spreadsheet.insertSheet(LEADERBOARD_TAB);

  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, LEADERBOARD_COLUMNS.length).setValues([LEADERBOARD_COLUMNS]);
    sheet.setFrozenRows(1);
  }
  if (!hasLeaderboardHeaders_(sheet)) {
    throw new Error('The Leaderboard tab already has different headers.');
  }
  PropertiesService.getScriptProperties().setProperty('SPREADSHEET_ID', spreadsheet.getId());
}

// Run once after setupLeaderboard. Keep the spreadsheet itself private.
function setupAndroidUpdates() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = spreadsheet.getSheetByName('AndroidUpdates') || spreadsheet.insertSheet('AndroidUpdates');
  if (sheet.getLastRow() === 0) {
    sheet.getRange('A1:B2').setValues([['versionCode', 'fileId'], [1, '']]);
    sheet.setFrozenRows(1);
  }
  PropertiesService.getScriptProperties().setProperty('SPREADSHEET_ID', spreadsheet.getId());
}

function doGet(e) {
  const id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  if (e && e.parameter && e.parameter.action === 'android') {
    const sheet = id && SpreadsheetApp.openById(id).getSheetByName('AndroidUpdates');
    const [versionCode, fileId] = sheet ? sheet.getRange('A2:B2').getValues()[0] : [];
    const valid = Number.isSafeInteger(versionCode) && versionCode > 0 &&
      typeof fileId === 'string' && /^[A-Za-z0-9_-]{10,150}$/.test(fileId);
    return ContentService.createTextOutput(JSON.stringify(valid ? { versionCode, fileId } : { ok: false }))
      .setMimeType(ContentService.MimeType.JSON);
  }
  const sheet = id && SpreadsheetApp.openById(id).getSheetByName(LEADERBOARD_TAB);
  return ContentService.createTextOutput(JSON.stringify({ ok: Boolean(sheet && hasLeaderboardHeaders_(sheet)) }))
    .setMimeType(ContentService.MimeType.JSON);
}

function hasLeaderboardHeaders_(sheet) {
  const [headers] = sheet.getRange(1, 1, 1, LEADERBOARD_COLUMNS.length).getValues();
  return LEADERBOARD_COLUMNS.every((column, index) => column === headers[index]);
}
