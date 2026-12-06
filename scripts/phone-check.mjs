import fs from 'node:fs';
import puppeteer from 'puppeteer-core';

const base = 'http://127.0.0.1:4173/';
const out = new URL('../docs/screenshots/', import.meta.url);
fs.mkdirSync(out, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
page.on('dialog', (dialog) => dialog.accept());
const pageErrors = [];
page.on('pageerror', (error) => pageErrors.push(String(error)));

async function shot(name) {
  await page.screenshot({ path: new URL(name, out).pathname });
}

async function go(hash, screen) {
  await page.evaluate((next) => { location.hash = next; }, hash);
  await page.waitForFunction((expected) => document.querySelector('main')?.dataset.screen === expected, { timeout: 8000 }, screen);
}

async function waitText(text) {
  await page.waitForFunction((expected) => document.body.innerText.includes(expected), { timeout: 8000 }, text);
}

try {
  await page.goto(`${base}#/`, { waitUntil: 'domcontentloaded', timeout: 20000 });
  await page.waitForSelector('[data-screen="home"]');
  await waitText('施老師');
  await shot('01-home.png');

  await go('#/rooms/cell', 'room');
  await waitText('細胞培養室');
  await shot('02-booking.png');

  await page.click('button[data-start="8"]');
  await page.waitForSelector('form[data-action="confirm-book"]');
  await page.select('form[data-action="confirm-book"] select[name="hours"]', '4');
  await page.type('form[data-action="confirm-book"] input[name="purpose"]', '衝突測試');
  await page.click('form[data-action="confirm-book"] button[type="submit"]');
  await page.waitForSelector('.sheet .alert');
  const conflict = await page.$eval('.sheet .alert', (node) => node.textContent);
  if (!conflict.includes('已被預約')) throw new Error(`expected conflict, got ${conflict}`);

  await page.select('form[data-action="confirm-book"] select[name="hours"]', '1');
  await page.click('form[data-action="confirm-book"] input[name="purpose"]', { clickCount: 3 });
  await page.type('form[data-action="confirm-book"] input[name="purpose"]', '手機預約測試');
  await page.click('form[data-action="confirm-book"] button[type="submit"]');
  await waitText('已預約');
  await waitText('手機預約測試');

  await page.evaluate(() => {
    const card = [...document.querySelectorAll('article.slot')].find((node) => node.innerText.includes('手機預約測試'));
    card?.querySelector('[data-action="cancel-booking"]')?.click();
  });
  await waitText('已取消');

  await go('#/approvals', 'approvals');
  await page.click('[data-action="decide"][data-status="approved"]');
  await waitText('已核准');

  await go('#/thesis', 'thesis');
  await shot('03-thesis.png');
  await go('#/thesis/zhang', 'thesis-detail');
  await page.select('select[name="stage"]', '實驗中');
  await page.click('form[data-action="save-thesis"] button[type="submit"]');
  await waitText('已更新論文進度');
  const stage = await page.$eval('select[name="stage"]', (node) => node.value);
  if (stage !== '實驗中') throw new Error(`stage not saved: ${stage}`);

  await go('#/projects', 'projects');
  await shot('04-projects.png');
  await go('#/projects/new', 'project');
  await page.type('input[name="name"]', '手機展示用計畫（範例）');
  await page.$eval('input[name="fundingSource"]', (node) => { node.value = '自籌（範例編號 DEMO-PHONE）'; });
  await page.$eval('input[name="start"]', (node) => { node.value = '2026-12-01'; });
  await page.$eval('input[name="end"]', (node) => { node.value = '2027-12-01'; });
  await page.$eval('input[name="progress"]', (node) => { node.value = '12'; });
  await page.click('form[data-action="save-project"] button[type="submit"]');
  await page.waitForFunction(() => document.querySelector('main')?.dataset.screen === 'projects');
  await waitText('手機展示用計畫（範例）');

  await go('#/restock', 'restock');
  await shot('05-restock.png');
  await page.click('[data-action="restock"][data-id="fbs"]');
  await waitText('已補齊');

  await go('#/vials/v1', 'vial');
  await page.type('input[name="note"]', '手機取出測試');
  await page.click('form[data-action="checkout-vial"] button[type="submit"]');
  await waitText('已登記取出');
  await waitText('3');

  await go('#/box?freezer=fz80&rack=1&box=1', 'box');
  await page.waitForSelector('.cell.is-full');
  await shot('06-box.png');

  await go('#/biosafety', 'biosafety');
  await shot('07-biosafety.png');
  await go('#/reports', 'reports');
  await shot('08-reports.png');

  await page.click('[data-action="role-student"]');
  await page.waitForSelector('select.who');
  await page.select('select.who', 'wang');
  await go('#/rooms/cell', 'room');
  await waitText('訓練已過期');
  await page.click('button[data-start="14"]');
  await page.type('form[data-action="confirm-book"] input[name="purpose"]', '不該成功');
  await page.click('form[data-action="confirm-book"] button[type="submit"]');
  await page.waitForSelector('.sheet .alert');
  const blocked = await page.$eval('.sheet .alert', (node) => node.textContent);
  if (!blocked.includes('過期')) throw new Error(`expected training block, got ${blocked}`);
  await page.click('[data-action="close-book"]');

  await page.select('select.who', 'zhang');
  await go('#/', 'home');
  await waitText('補貨清單');
  await shot('09-duty-home.png');

  await page.click('[data-action="role-professor"]');
  await go('#/literature/project/p_ev', 'literature-detail');
  await page.waitForFunction(() => {
    const button = document.querySelector('[data-action="refresh-lit"]');
    return button && !button.disabled && button.textContent.includes('重新整理');
  }, { timeout: 30000 });
  await shot('10-literature.png');
  const paperCount = await page.$$eval('article h3', (nodes) => nodes.length);

  if (pageErrors.length) throw new Error(pageErrors.join('\n'));
  console.log(JSON.stringify({ ok: true, paperCount, pageErrors }, null, 2));
} finally {
  await browser.close();
}
