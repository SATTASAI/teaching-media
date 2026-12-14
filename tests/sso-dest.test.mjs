// ปุ่มลัดบน portal: to=upload / to=planupload เปิดฟอร์มอัพโหลดทันที · ค่าอื่นไปหน้าแรก
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SSO_DEST } from '../src/index.js';

test('SSO_DEST รับเฉพาะปลายทางที่กำหนด', () => {
  assert.equal(SSO_DEST.plans, '/#/plans');
  assert.equal(SSO_DEST.upload, '/?open=upload');
  assert.equal(SSO_DEST.planupload, '/?open=plan#/plans');
  assert.equal(SSO_DEST['https://evil.example'], undefined);
  assert.equal(Object.keys(SSO_DEST).length, 3);
});

test('หน้าเว็บเปิดฟอร์มตาม ?open= แล้วลบพารามิเตอร์', () => {
  const js = readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');
  assert.match(js, /get\("open"\)/);
  assert.match(js, /history\.replaceState/);
  assert.match(js, /openModal\("uploadModal"\)/);
  assert.match(js, /TMPlans\?\.openUpload\(\)/);
});
