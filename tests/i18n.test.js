import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { EN, ZH, getLang, setLang, t } from '../src/i18n.js';

test('every interface key exists in both Traditional Chinese and English', () => {
  const zhKeys = Object.keys(ZH).sort();
  const enKeys = Object.keys(EN).sort();
  assert.deepEqual(zhKeys, enKeys);
  for (const key of zhKeys) {
    assert.equal(typeof ZH[key], 'string');
    assert.equal(typeof EN[key], 'string');
    assert.ok(ZH[key].trim(), key);
    assert.ok(EN[key].trim(), key);
  }
});

test('the language toggle is remembered and changes the wording', () => {
  const memory = new Map();
  globalThis.localStorage = {
    getItem: (key) => (memory.has(key) ? memory.get(key) : null),
    setItem: (key, value) => memory.set(key, String(value)),
    removeItem: (key) => memory.delete(key),
  };
  setLang('en');
  assert.equal(getLang(), 'en');
  assert.equal(t('nav.home'), 'Home');
  assert.equal(t('room.cell'), 'Cell culture room');
  assert.equal(localStorage.getItem('shih-lab-lang'), 'en');
  setLang('zh-Hant');
  assert.equal(t('nav.home'), '首頁');
  assert.equal(t('room.bsl2'), 'BSL-2 病毒室');
  assert.equal(getLang(), 'zh-Hant');
});

test('every static translation call points at a key in both languages', () => {
  const root = path.resolve('src');
  const files = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.js')) files.push(full);
    }
  };
  walk(root);
  const used = new Set();
  for (const file of files) {
    if (file.endsWith(`${path.sep}i18n.js`)) continue;
    const source = fs.readFileSync(file, 'utf8');
    for (const match of source.matchAll(/\bt\(\s*'([^']+)'/g)) used.add(match[1]);
  }
  const missing = [...used].filter((key) => !(key in ZH) || !(key in EN));
  assert.deepEqual(missing, []);
  assert.ok(used.size > 50);
});
