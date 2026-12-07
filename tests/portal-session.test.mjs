// session เดียวกับ portal: แลกรหัส SSO ต้องผูก session portal · ออกจาก portal = token ของระบบนี้ใช้ไม่ได้ · ล็อกอินเดิมปิดแล้ว
import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { createHash, randomBytes } from 'node:crypto';
import worker, { ensureSchema } from '../src/index.js';
import { clearPortalSessionCache } from '../src/lib/portal-session.js';

function d1(db) {
  const statement = (sql, args = []) => ({ bind: (...next) => statement(sql, next), first: async () => db.prepare(sql).get(...args) ?? null,
    all: async () => ({ results: db.prepare(sql).all(...args) }), run: async () => { const r = db.prepare(sql).run(...args); return { meta: { changes: r.changes, last_row_id: Number(r.lastInsertRowid) } }; } });
  return { prepare: (sql) => statement(sql), batch: async (list) => Promise.all(list.map((s) => s.run())) };
}

test('SSO จาก portal: ผูก session portal · ไม่มี session portal = ไม่ได้ cookie · ออกจาก portal = ใช้ไม่ได้ · /api/login ปิด', async () => {
  const db = new DatabaseSync(':memory:');
  db.exec(`CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT, full_name TEXT, role TEXT, status TEXT, session_version INTEGER, deleted_at TEXT);
    INSERT INTO users VALUES (1,'a@x.test','ครูเอ','teacher','active',1,NULL);
    CREATE TABLE auth_sessions (id TEXT PRIMARY KEY, user_id INTEGER, revoked_at TEXT); INSERT INTO auth_sessions VALUES ('p1',1,NULL);
    CREATE TABLE sso_code_parents (code_hash TEXT PRIMARY KEY, parent_sid TEXT NOT NULL, expires_at INTEGER NOT NULL);`);
  const env = { DB: d1(db), JWT_SECRET: 'local-test-only-secret-for-portal-session' };
  await ensureSchema(env);
  const issue = (parent) => {
    const code = randomBytes(32).toString('hex'), h = createHash('sha256').update(code).digest('hex'), exp = Math.floor(Date.now() / 1000) + 60;
    db.prepare('INSERT INTO tm_sso_codes (code_hash, user_id, session_version, expires_at) VALUES (?, 1, 1, ?)').run(h, exp);
    if (parent) db.prepare('INSERT INTO sso_code_parents VALUES (?, ?, ?)').run(h, parent, exp);
    return code;
  };
  const sso = async (code) => (await worker.fetch(new Request(`https://media.example.test/sso?code=${code}`), env)).headers.get('Set-Cookie');
  assert.equal(await sso(issue(null)), null);
  const cookie = (await sso(issue('p1'))).split(';')[0];
  const me = async () => (await (await worker.fetch(new Request('https://media.example.test/api/me', { headers: { Cookie: cookie } }), env)).json()).user;
  assert.equal((await me()).full_name, 'ครูเอ');
  db.prepare("UPDATE auth_sessions SET revoked_at = 'x' WHERE id = 'p1'").run();
  clearPortalSessionCache();
  assert.equal(await me(), null);
  const login = await worker.fetch(new Request('https://media.example.test/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://media.example.test' }, body: JSON.stringify({ email: 'a@x.test', password: 'x' }) }), env);
  assert.equal(login.status, 410);
});
