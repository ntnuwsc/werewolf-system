/**
 * 狼人殺輔助程式 → 社團試算表
 * 貼到試算表的「擴充功能 → Apps Script」，部署成網頁應用程式後，
 * 把網址（/exec 結尾）填到伺服器的環境變數 RECORD_URL。
 * 這個網址等於寫入權限，不要公開。
 */
const TABS = {
  對局: ['對局編號', '日期', '版型', '人數', '規則', '天數', '勝方', '結束原因'],
  玩家紀錄: ['對局編號', '日期', '版型', '座位', '名字', '社員', '身分', '陣營', '結果', '勝（1）負（0）'],
  名冊: ['名字', '備註'],
  統計: []
};
const WINNER = { good: '好人', wolves: '狼人', third: '第三方' };
const CAMP = { wolf: '狼人', god: '神職', villager: '平民', third: '第三方', variable: '變動' };

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    const data = JSON.parse(e.postData.contents);
    const book = setup();
    if (data.type === 'game') saveGame(book, data);
    else if (data.type === 'void') removeGame(book, data.id);
    else if (data.type === 'roster') return reply({ ok: true, names: roster(book) });
    else throw new Error('不認得的類型');
    return reply({ ok: true });
  } catch (err) {
    return reply({ ok: false, error: String(err.message || err) });
  } finally {
    lock.releaseLock();
  }
}

function doGet() {
  return ContentService.createTextOutput('狼人殺輔助程式試算表連線正常');
}

// 第一次使用時自動建立分頁，也可以在 Apps Script 手動執行一次
function setup() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(TABS).forEach((name) => {
    if (book.getSheetByName(name)) return;
    const sheet = book.insertSheet(name);
    if (TABS[name].length) {
      sheet.getRange(1, 1, 1, TABS[name].length).setValues([TABS[name]]).setFontWeight('bold');
      sheet.setFrozenRows(1);
    } else {
      // 出席場數、勝場、勝率由「玩家紀錄」自動算出，不用手動填
      sheet.getRange(1, 1).setFormula('=QUERY(\'玩家紀錄\'!A:J, "select E, count(E), sum(J), avg(J) where E is not null group by E order by count(E) desc label E \'名字\', count(E) \'場數\', sum(J) \'勝場\', avg(J) \'勝率\' format avg(J) \'0%\'", 1)');
      sheet.setFrozenRows(1);
    }
  });
  return book;
}

function saveGame(book, g) {
  removeGame(book, g.id);
  const members = new Set(roster(book));
  const when = new Date(g.at);
  append(book.getSheetByName('對局'), [[g.id, when, safe(g.board), g.seats, (g.winRule === 'all_kill' ? '屠城' : '屠邊') + (g.dual ? '・雙身分' : ''), g.days || '', WINNER[g.winner] || '', safe(g.reason)]]);
  append(book.getSheetByName('玩家紀錄'), g.players.map((p) => [
    g.id, when, safe(g.board), p.seat, safe(p.name), members.has(p.name) ? '是' : '', safe(p.role), CAMP[p.camp] || '', p.alive ? '存活' : '出局', p.win === null ? '' : p.win ? 1 : 0
  ]));
}

function removeGame(book, id) {
  ['對局', '玩家紀錄'].forEach((name) => {
    const sheet = book.getSheetByName(name);
    const last = sheet.getLastRow();
    if (last < 2) return;
    const ids = sheet.getRange(2, 1, last - 1, 1).getValues();
    for (let i = ids.length - 1; i >= 0; i--) if (String(ids[i][0]) === String(id)) sheet.deleteRow(i + 2);
  });
}

function roster(book) {
  const sheet = book.getSheetByName('名冊');
  const last = sheet.getLastRow();
  if (last < 2) return [];
  return sheet.getRange(2, 1, last - 1, 1).getValues().map((r) => String(r[0]).trim()).filter(Boolean);
}

function append(sheet, rows) {
  if (rows.length) sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, rows[0].length).setValues(rows);
}

// 避免暱稱或編號開頭是 = + - @ 時被當成公式
function safe(v) {
  const s = String(v == null ? '' : v);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function reply(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}
