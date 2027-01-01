// ถ่ายภาพหน้าจอสำหรับคู่มือ: node --no-warnings dev/manual-shots.mjs → public/manual-img/
// รันโค้ดจริงกับฐานจำลองในหน่วยความจำ ไม่ต่อ Google Drive ชื่อทั้งหมดเป็นชื่อสมมติ
import { DatabaseSync } from "node:sqlite";
import worker, { ensureSchema } from "../src/index.js";
import { signJWT, AUTH_COOKIE_NAME } from "../src/crypto.js";
import { openBrowser, serve, assetsFrom, memoryD1, DESKTOP } from "./manual-shots-lib.mjs";

const PUB = new URL("../public", import.meta.url).pathname, PORT = 8802, BASE = `http://localhost:${PORT}`;
const db = new DatabaseSync(":memory:");
db.exec(`CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT, full_name TEXT, role TEXT, status TEXT, session_version INTEGER, deleted_at TEXT);
  CREATE TABLE auth_sessions (id TEXT PRIMARY KEY, user_id INTEGER, revoked_at TEXT); INSERT INTO auth_sessions VALUES ('portal-1',1,NULL);
  INSERT INTO users VALUES (1,'a@x.test','ครูตัวอย่าง','teacher','active',1,NULL);
  CREATE TABLE academic_years (id INTEGER PRIMARY KEY, year_be INTEGER);
  CREATE TABLE academic_terms (id INTEGER PRIMARY KEY, academic_year_id INTEGER, term_number INTEGER, name TEXT, status TEXT);
  INSERT INTO academic_years VALUES (1, 2569); INSERT INTO academic_terms VALUES (10,1,1,'1','closed'),(11,1,2,'2','active');
  CREATE TABLE gr_subjects (id INTEGER PRIMARY KEY, academic_year_id INTEGER, name TEXT, code TEXT, grade_level TEXT, sort_order INTEGER);
  CREATE TABLE gr_courses (id INTEGER PRIMARY KEY, subject_id INTEGER, classroom TEXT);
  CREATE TABLE gr_course_teachers (course_id INTEGER, user_id INTEGER);
  INSERT INTO gr_subjects VALUES (1,1,'คณิตศาสตร์','ค14101','ป.4',1); INSERT INTO gr_courses VALUES (1,1,'1'); INSERT INTO gr_course_teachers VALUES (1,1);`);
const env = { DB: memoryD1(db), JWT_SECRET: "local-manual-shots-only", ASSETS: assetsFrom(PUB) };
await ensureSchema(env);
db.exec(`INSERT INTO tm_collections (id, owner_id, parent_id, name) VALUES (1,1,NULL,'คณิตศาสตร์ ป.4'),(2,1,1,'หน่วยที่ 1 จำนวนนับ'),(3,1,NULL,'กิจกรรมหน้าเสาธง');
  INSERT INTO tm_media (owner_id, kind, title, category, category_auto, file_name, ext, mime_type, file_size, collection_id, favorite) VALUES
  (1,'file','ใบงานการบวก','เอกสาร','เอกสาร','ใบงานการบวก.pdf','pdf','application/pdf',245000,1,1),
  (1,'file','สไลด์จำนวนนับ','งานนำเสนอ','งานนำเสนอ','สไลด์จำนวนนับ.pptx','pptx','application/vnd.openxmlformats-officedocument.presentationml.presentation',1800000,1,0),
  (1,'file','แบบฝึกหัดทบทวน','เอกสาร','เอกสาร','แบบฝึกหัดทบทวน.docx','docx','application/vnd.openxmlformats-officedocument.wordprocessingml.document',96000,NULL,0);`);
const server = await serve((r, c) => worker.fetch(r, env, c), PORT);
const token = await signJWT({ sub: 1, sv: 1, app: "tmedia", psid: "portal-1" }, env.JWT_SECRET);
const b = await openBrowser(`${PUB}/manual-img`);
let p = await b.page(DESKTOP, [{ name: AUTH_COOKIE_NAME, value: token, url: BASE }]); await p.goto(BASE); await p.waitForTimeout(1500);
const v = p.frameLocator("#viewer");
await b.shot(p, "home", ["#uploadBtn", "#planUploadBtn", "#folderTree", v.getByRole("button", { name: "สร้างโฟลเดอร์" })]);
await p.click("#uploadBtn"); await b.shot(p, "upload", ["#drop", "#uploadLinkBtn"], { clipTo: "#uploadModal .dialog" });
await p.click("#uploadModal [data-close]"); await p.click("#planUploadBtn"); await p.waitForTimeout(600);
await p.selectOption("#planSubject", { index: 1 }); await p.fill('#planForm [name="unit_no"]', "1");
await b.shot(p, "plan", ["#planTerm", "#planSubject", '#planForm [name="unit_no"]', "#planDrop"], { clipTo: "#planModal .dialog" });
await b.close(); server.close();
