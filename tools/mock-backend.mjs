// หลังบ้านจำลองสำหรับทดสอบในเครื่อง: รัน apps-script/Code.gs ตัวจริงบนชีตและ Drive ปลอมในหน่วยความจำ
// node tools/mock-backend.mjs แล้วเชื่อมต่อด้วย http://localhost:3199 รหัสลับ test-secret
import fs from 'node:fs'
import http from 'node:http'
import vm from 'node:vm'
import crypto from 'node:crypto'
import { pathToFileURL } from 'node:url'

export function createBackend(secret = 'test-secret') {
  const props = new Map([['SECRET', secret]])
  const sheets = new Map()
  const drive = new Map()

  const makeSheet = () => {
    const cells = []
    let max = 1000
    const range = (r, c, nr = 1, nc = 1) => {
      if (r + nr - 1 > max) throw new Error('coordinates outside the sheet')
      const self = {
        getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => cells[r - 1 + i]?.[c - 1 + j] ?? '')),
        getValue: () => cells[r - 1]?.[c - 1] ?? '',
        setValues(v) {
          if (v.length !== nr || v.some((x) => x.length !== nc)) throw new Error('size mismatch')
          v.forEach((x, i) => x.forEach((y, j) => ((cells[r - 1 + i] ??= [])[c - 1 + j] = String(y))))
          return self
        },
        setNumberFormat: () => self,
        setFontWeight: () => self,
        createTextFinder: (t) => ({ matchEntireCell: () => ({ findNext: () => {
          for (let i = 0; i < nr; i++) if (cells[r - 1 + i]?.[c - 1] === t) return { getRow: () => r + i }
          return null
        } }) }),
      }
      return self
    }
    return { cells, getRange: range, getLastRow: () => cells.length, getMaxRows: () => max, insertRowsAfter: (_, n) => (max += n), setFrozenRows() {} }
  }

  const blob = (bytes) => ({ bytes })
  const ctx = vm.createContext({
    console,
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props.get(k) ?? null, setProperty: (k, v) => props.set(k, v) }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    SpreadsheetApp: { flush() {}, getActiveSpreadsheet: () => ({
      getSheetByName: (n) => sheets.get(n) ?? null,
      insertSheet: (n) => { const s = makeSheet(); sheets.set(n, s); return s },
    }) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (t) => ({ setMimeType: () => ({ text: t }) }) },
    Utilities: {
      base64Decode: (s) => [...Buffer.from(s, 'base64')],
      base64Encode: (b) => Buffer.from(b).toString('base64'),
      base64EncodeWebSafe: (b) => Buffer.from(b).toString('base64url'),
      newBlob: blob,
      getUuid: () => crypto.randomUUID(),
      computeDigest: (_, s) => [...crypto.createHash('sha256').update(s).digest()],
      DigestAlgorithm: { SHA_256: 1 },
    },
    Drive: { Files: {
      create: (meta, b) => { const id = crypto.randomUUID(); drive.set(id, { ...meta, bytes: b?.bytes, trashed: false }); return { id } },
      update: (m, id) => Object.assign(drive.get(id), m),
    } },
    ScriptApp: { getOAuthToken: () => 't' },
    UrlFetchApp: { fetch: (u) => {
      const f = drive.get(u.match(/files\/([^?]+)/)[1])
      return { getResponseCode: () => (f && !f.trashed ? 200 : 404), getContent: () => f.bytes }
    } },
  })
  vm.runInContext(fs.readFileSync(new URL('../apps-script/Code.gs', import.meta.url), 'utf8'), ctx)
  return {
    sheets,
    drive,
    post: (req) => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify({ secret, ...req }) } }).text),
    postRaw: (contents) => ctx.doPost({ postData: { contents } }).text,
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const b = createBackend()
  http.createServer((req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*')
    const parts = []
    req.on('data', (d) => parts.push(d))
    req.on('end', () => {
      // ดูข้อมูลดิบในชีตปลอม ใช้ตรวจว่าเข้ารหัสจริง
      if (req.method === 'GET') return res.end(JSON.stringify({ sheets: Object.fromEntries([...b.sheets].map(([k, s]) => [k, s.cells])), drive: [...b.drive.values()].map((f) => ({ name: f.name, trashed: f.trashed, head: f.bytes?.slice(0, 8) })) }))
      res.end(b.postRaw(Buffer.concat(parts).toString()))
    })
  }).listen(3199, '127.0.0.1', () => console.log('http://localhost:3199'))
}
