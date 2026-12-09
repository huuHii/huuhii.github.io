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

function doGet() {
  const id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  const sheet = id && SpreadsheetApp.openById(id).getSheetByName(LEADERBOARD_TAB);
  return ContentService.createTextOutput(JSON.stringify({ ok: Boolean(sheet && hasLeaderboardHeaders_(sheet)) }))
    .setMimeType(ContentService.MimeType.JSON);
}

function hasLeaderboardHeaders_(sheet) {
  const [headers] = sheet.getRange(1, 1, 1, LEADERBOARD_COLUMNS.length).getValues();
  return LEADERBOARD_COLUMNS.every((column, index) => column === headers[index]);
}
