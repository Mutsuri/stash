// หลังบ้านของ Stash: เก็บเฉพาะข้อมูลที่เข้ารหัสมาจากเครื่องแล้ว ฝั่งนี้อ่านเนื้อหาไม่ได้
// ติดตั้ง: วางไฟล์นี้กับ appsscript.json → รัน setup → Deploy เป็นเว็บแอป (ดำเนินการในฐานะ: ฉัน, ผู้มีสิทธิ์: ทุกคน)
// สิทธิ์ Drive เป็น drive.file = เห็นเฉพาะไฟล์ที่สคริปต์นี้สร้าง ไม่เห็นไฟล์อื่นใน Drive

const ITEMS = ['id', 'rev', 'deleted', 'data']
const FILES = ['id', 'driveId', 'size']
const PAGE = 400
const MAX_CELL = 49000
const MAX_FILE = 30000000
const ID_RE = /^[A-Za-z0-9-]{8,64}$/

function doGet() {
  return json({ ok: true, app: 'stash' })
}

function doPost(e) {
  try {
    const req = JSON.parse(e.postData.contents)
    const secret = props().getProperty('SECRET')
    if (!secret) return fail('setup', 'ยังไม่ได้รัน setup')
    if (req.secret !== secret) return fail('secret', 'รหัสลับไม่ตรง')
    const run = Object.prototype.hasOwnProperty.call(OPS, req.op) ? OPS[req.op] : null
    if (!run) return fail('op', 'ไม่รู้จักคำสั่ง')
    return json(Object.assign({ ok: true }, run(req)))
  } catch (err) {
    return fail('server', String(err))
  }
}

const OPS = {
  hello() {
    return { keyring: readKeyring(), rev: currentRev() }
  },

  // ตั้งกุญแจครั้งแรกเท่านั้น มีอยู่แล้วจะไม่เขียนทับ
  init(req) {
    return locked(() => {
      const old = readKeyring()
      if (old) return { created: false, keyring: old }
      const text = JSON.stringify(req.keyring)
      if (!req.keyring || text.length > MAX_CELL) throw new Error('keyring ไม่ถูกต้อง')
      const s = sheet('meta', ['key', 'value'])
      s.getRange(2, 1, 1, 2).setNumberFormat('@').setValues([['keyring', text]])
      SpreadsheetApp.flush()
      return { created: true, keyring: req.keyring }
    })
  },

  sync(req) {
    const since = Number(req.since) || 0
    const changes = req.changes || []
    const accepted = changes.length ? locked(() => writeChanges(changes)) : []
    const rev = currentRev()
    // ไม่มีอะไรใหม่ ไม่ต้องเปิดชีต
    if (rev <= since) return { accepted, rows: [], rev: since, more: false }
    return Object.assign({ accepted }, readSince(since, rev))
  },

  putFile(req) {
    checkId(req.id)
    if (typeof req.data !== 'string' || req.data.length > MAX_FILE) throw new Error('ไฟล์ใหญ่เกินไป')
    if (findFile(req.id)) return { stored: true }
    const bytes = Utilities.base64Decode(req.data)
    const blob = Utilities.newBlob(bytes, 'application/octet-stream', req.id + '.bin')
    const made = Drive.Files.create({ name: req.id + '.bin', parents: [folderId()] }, blob, { fields: 'id' })
    locked(() => {
      const s = sheet('files', FILES)
      const row = s.getLastRow() + 1
      grow(s, row)
      s.getRange(row, 1, 1, FILES.length).setNumberFormat('@').setValues([[req.id, made.id, String(bytes.length)]])
      SpreadsheetApp.flush()
    })
    return { stored: true }
  },

  getFile(req) {
    checkId(req.id)
    const f = findFile(req.id)
    if (!f) return { missing: true }
    const res = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + f.driveId + '?alt=media', {
      headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
      muteHttpExceptions: true,
    })
    if (res.getResponseCode() === 404) return { missing: true }
    if (res.getResponseCode() !== 200) throw new Error('Drive ' + res.getResponseCode())
    return { data: Utilities.base64Encode(res.getContent()) }
  },

  // ย้ายไฟล์ลงถังขยะของ Drive (กู้คืนได้ 30 วัน)
  dropFiles(req) {
    for (const id of req.ids || []) {
      checkId(id)
      const f = findFile(id)
      if (!f) continue
      try {
        Drive.Files.update({ trashed: true }, f.driveId)
      } catch (err) {
        console.warn(String(err))
      }
    }
    return {}
  },
}

// เขียนเฉพาะรายการที่ต่อจากรุ่นล่าสุด (base ตรงกับ rev ในชีต) ที่เหลือให้เครื่องไปรวมเองแล้วส่งใหม่
function writeChanges(changes) {
  const s = sheet('items', ITEMS)
  const n = Math.max(0, s.getLastRow() - 1)
  const head = n ? s.getRange(2, 1, n, 2).getValues() : []
  const at = new Map(head.map((r, i) => [String(r[0]), { row: i + 2, rev: Number(r[1]) }]))
  let rev = currentRev()
  const accepted = []
  const fresh = []
  for (const c of changes) {
    checkId(c.id)
    const data = c.deleted ? '' : c.data
    if (typeof data !== 'string' || data.length > MAX_CELL) throw new Error('ข้อมูลยาวเกินไป')
    const old = at.get(c.id)
    if (old && old.rev !== Number(c.base || 0)) continue
    rev++
    const values = [c.id, String(rev), c.deleted ? '1' : '', data]
    if (old && old.row) s.getRange(old.row, 1, 1, ITEMS.length).setNumberFormat('@').setValues([values])
    else fresh.push(values)
    at.set(c.id, { row: old && old.row, rev })
    accepted.push({ id: c.id, rev })
  }
  if (fresh.length) grow(s, n + 1 + fresh.length)
  if (fresh.length) s.getRange(n + 2, 1, fresh.length, ITEMS.length).setNumberFormat('@').setValues(fresh)
  if (accepted.length) {
    // ชีตต้องเสร็จก่อนเลขรุ่น เครื่องอื่นจะได้ไม่ข้ามแถวที่ยังเขียนไม่เสร็จ
    SpreadsheetApp.flush()
    props().setProperty('REV', String(rev))
  }
  return accepted
}

function readSince(since, rev) {
  const s = sheet('items', ITEMS)
  const n = Math.max(0, s.getLastRow() - 1)
  if (!n) return { rows: [], rev, more: false }
  const hits = s
    .getRange(2, 1, n, 3)
    .getValues()
    .map((r, i) => ({ id: String(r[0]), rev: Number(r[1]), deleted: String(r[2]) === '1', i }))
    .filter((r) => r.id && r.rev > since && r.rev <= rev)
    .sort((a, b) => a.rev - b.rev)
  const page = hits.slice(0, PAGE)
  const all = page.length > 20 ? s.getRange(2, 4, n, 1).getValues() : null
  const rows = page.map((r) => ({
    id: r.id,
    rev: r.rev,
    deleted: r.deleted,
    data: r.deleted ? '' : String(all ? all[r.i][0] : s.getRange(r.i + 2, 4).getValue()),
  }))
  const more = hits.length > page.length
  return { rows, rev: more ? page[page.length - 1].rev : rev, more }
}

function readKeyring() {
  const s = sheet('meta', ['key', 'value'])
  if (s.getLastRow() < 2) return null
  for (const [k, v] of s.getRange(2, 1, s.getLastRow() - 1, 2).getValues()) if (k === 'keyring') return JSON.parse(v)
  return null
}

function findFile(id) {
  const s = sheet('files', FILES)
  if (s.getLastRow() < 2) return null
  const cell = s.getRange(2, 1, s.getLastRow() - 1, 1).createTextFinder(id).matchEntireCell(true).findNext()
  return cell ? { driveId: String(s.getRange(cell.getRow(), 2).getValue()) } : null
}

function folderId() {
  let id = props().getProperty('FOLDER')
  if (!id) {
    id = Drive.Files.create({ name: 'Stash blobs', mimeType: 'application/vnd.google-apps.folder' }, null, { fields: 'id' }).id
    props().setProperty('FOLDER', id)
  }
  return id
}

function sheet(name, cols) {
  const ss = SpreadsheetApp.getActiveSpreadsheet()
  let s = ss.getSheetByName(name)
  if (!s) {
    s = ss.insertSheet(name)
    s.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold')
    s.setFrozenRows(1)
  }
  return s
}

// ชีตใหม่มีแค่ 1000 แถว
function grow(s, need) {
  const max = s.getMaxRows()
  if (need > max) s.insertRowsAfter(max, need - max + 500)
}

function currentRev() {
  return Number(props().getProperty('REV')) || 0
}
function props() {
  return PropertiesService.getScriptProperties()
}
function checkId(id) {
  if (!ID_RE.test(String(id))) throw new Error('id ไม่ถูกต้อง')
}
function locked(fn) {
  const lock = LockService.getScriptLock()
  lock.waitLock(20000)
  try {
    return fn()
  } finally {
    lock.releaseLock()
  }
}
function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON)
}
function fail(code, error) {
  return json({ ok: false, code, error })
}

// ---------- เมนูในชีต ----------

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Stash').addItem('แสดงรหัสลับ', 'showSecret').addItem('เปลี่ยนรหัสลับ (เครื่องหาย)', 'rotateSecret').addToUi()
}

/** รันครั้งแรกครั้งเดียว รันซ้ำได้ ไม่ทับของเดิม และไม่พิมพ์รหัสลับออกมา */
function setup() {
  sheet('items', ITEMS)
  sheet('files', FILES)
  sheet('meta', ['key', 'value'])
  folderId()
  if (!props().getProperty('SECRET')) props().setProperty('SECRET', newSecret())
  console.log('พร้อมแล้ว')
}

function newSecret() {
  const seed = [1, 2, 3, 4].map(() => Utilities.getUuid()).join('')
  return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, seed)).replace(/=+$/, '')
}

function showSecret() {
  const s = props().getProperty('SECRET') || 'ยังไม่ได้รัน setup'
  const html = '<input readonly style="width:100%;font:14px monospace;padding:8px;box-sizing:border-box" onclick="this.select()" value="' + s + '">'
  SpreadsheetApp.getUi().showModalDialog(HtmlService.createHtmlOutput(html).setWidth(460).setHeight(70), 'รหัสลับของ Stash')
}

function rotateSecret() {
  props().setProperty('SECRET', newSecret())
  showSecret()
}
