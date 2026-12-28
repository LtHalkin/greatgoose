/** Two separate browsers, as two people would use them: a desktop with a keyboard and a phone with touch. */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { runCases, startServer } from '../support/server.mjs';

let chromium;
try { ({ chromium } = await import('playwright')); } catch { try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { console.error('Install the browser driver first: npm install --no-save playwright && npx playwright install chromium'); process.exit(2); } }

const srv = await startServer(8793), browser = await chromium.launch(), errors = [];
const open = async (options, path = '/') => {
  const ctx = await browser.newContext(options), page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e.stack))); await page.goto(srv.base + path); return page;
};
const login = async (p, pass = srv.passcode) => { await p.fill('input[type=password]', pass); await p.click('button[type=submit]'); };
const state = (p) => p.evaluate(() => { const g = window.goose.game, s = g.world.s; return { t: s.t, c: s.p.cian.x, s: s.p.sarah.x, cy: s.p.cian.y, epoch: g.epoch, paused: window.goose.room.paused?.why ?? '' }; });
const settle = async (a, b) => { for (let i = 0; i < 40; i++) { const x = await state(a), y = await state(b); if (Math.abs(x.c - y.c) < 1 && Math.abs(x.s - y.s) < 1) return x; await a.waitForTimeout(80); } throw new Error('the two screens disagree: ' + JSON.stringify([await state(a), await state(b)])); };

let desk, phone, code;
const bad = await runCases([
  ['password screen: wrong word, then the right one', async () => { desk = await open({ viewport: { width: 1280, height: 720 } }); await login(desk, 'wrong'); await desk.waitForSelector('.err'); await login(desk); await desk.waitForSelector('[data-do=create]'); }],
  ['the session is remembered after a reload', async () => { await desk.reload(); await desk.waitForSelector('[data-do=create]'); }],
  ['settings and help open and close, and settings are kept', async () => { await desk.click('[data-do=settings]'); await desk.fill('input[name=music]', '0.2'); await desk.check('input[name=calm]'); await desk.click('[data-do=back]'); await desk.reload(); await desk.click('[data-do=settings]'); assert.equal(await desk.inputValue('input[name=music]'), '0.2'); assert.ok(await desk.isChecked('input[name=calm]')); await desk.click('[data-do=back]'); await desk.click('[data-do=help]'); await desk.click('[data-do=back]'); }],
  ['create a game and choose a hero', async () => { await desk.click('[data-do=create]'); await desk.click('[data-do=pick][data-v=cian]'); code = await desk.textContent('.invite b'); assert.match(code, /^[A-Z0-9]{5}$/); assert.equal(await desk.isDisabled('[data-do=start]'), true); }],
  ['join by code: bad codes explained, taken hero blocked', async () => {
    phone = await open({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }); await login(phone); await phone.tap('[data-do=join]'); await phone.fill('.code-in', 'ZZZZZ'); await phone.tap('form[data-join] .go'); await phone.waitForSelector('.bad');
    await phone.fill('.code-in', code.toLowerCase()); await phone.tap('form[data-join] .go'); await phone.waitForSelector('.pick'); assert.equal(await phone.isDisabled('[data-v=cian]'), true); await phone.tap('[data-do=pick][data-v=sarah]'); await phone.waitForSelector('.wait');
  }],
  ['ready up, start, and read the first scene together', async () => { await phone.tap('[data-do=ready]'); await desk.click('[data-do=ready]'); await desk.click('[data-do=start]:not([disabled])'); await phone.waitForSelector('.talk'); await phone.tap('[data-do=next]'); await phone.tap('[data-do=next]'); await desk.keyboard.press('Enter'); await desk.keyboard.press('Enter'); await desk.waitForFunction(() => window.goose.room.scene?.line === 1); await desk.click('[data-do=skip]'); await phone.tap('[data-do=skip]'); await desk.waitForSelector('#hud:not([hidden])'); await phone.waitForSelector('[data-btn="4"]'); }],
  ['keyboard moves Cian and touch moves Sarah on both screens', async () => {
    await desk.waitForFunction(() => window.goose.game.epoch > 0); await desk.waitForTimeout(300); const before = await state(desk);
    await desk.keyboard.down('KeyD'); const pad = await phone.locator('[data-btn="2"]').boundingBox(), cdp = await phone.context().newCDPSession(phone); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: pad.x + 20, y: pad.y + 20 }] });
    await desk.waitForTimeout(700); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await desk.keyboard.up('KeyD'); const s = await settle(desk, phone); assert.ok(s.c > before.c + 80, 'Cian moved'); assert.ok(s.s > before.s + 80, 'Sarah moved');
    let top = s.cy; await desk.keyboard.down('Space'); for (let i = 0; i < 10; i++) { await desk.waitForTimeout(40); top = Math.min(top, (await state(phone)).cy); } await desk.keyboard.up('Space'); assert.ok(top < s.cy - 40, 'the jump was seen on the phone');
  }],
  ['pause and resume for both', async () => { await desk.keyboard.press('Escape'); await phone.waitForSelector('text=Your partner paused the game'); const t = (await state(phone)).t; await phone.waitForTimeout(200); assert.ok((await state(phone)).t - t < 3); await phone.tap('[data-do=resume]'); await desk.waitForFunction(() => !window.goose.room.paused); }],
  ['a lost connection comes back by itself', async () => { await phone.evaluate(() => window.goose.net.drop()); await desk.waitForSelector('text=Waiting for your partner'); await desk.waitForFunction(() => window.goose.room.paused?.why === 'countdown'); await desk.waitForFunction(() => !window.goose.room.paused, null, { timeout: 6000 }); await settle(desk, phone); }],
  ['reloading the page returns to the running game', async () => { await phone.reload(); await phone.waitForFunction(() => window.goose.room?.stage === 'level' && !window.goose.room.paused && window.goose.game?.epoch > 0, null, { timeout: 9000 }); await settle(desk, phone); }],
  ['leaving and logging out', async () => { await desk.keyboard.press('Escape'); await desk.click('[data-do=leave]'); await phone.waitForSelector('.wait, .pick'); await desk.click('text=Log out'); await desk.waitForSelector('input[type=password]'); await desk.goto(srv.base + '/index.html'); await desk.waitForSelector('input[type=password]'); }],
  ['admin mode: password, solo start, fly, skip, turn off', async () => {
    const p = await open({ viewport: { width: 1280, height: 720 } }); await login(p); await p.click('[data-do=admin]'); await p.fill('#admin', 'wrong'); await p.keyboard.press('Enter'); await p.waitForSelector('#admin-err'); await p.fill('#admin', srv.admin); await p.keyboard.press('Enter'); await p.waitForSelector('[data-do=adminoff]');
    await p.reload(); await p.waitForSelector('[data-do=adminoff]'); await p.click('[data-do=create]'); await p.click('[data-do=pick][data-v=sarah]'); await p.selectOption('select[name=level]', '2'); await p.click('[data-do=start]:not([disabled])'); await p.click('[data-do=skip]');
    await p.waitForFunction(() => window.goose.game?.epoch > 0 && window.goose.game.world.s.p.sarah.g); const y = await p.evaluate(() => window.goose.game.world.s.p.sarah.y); await p.keyboard.press('KeyF'); await p.waitForSelector('[data-do=fly][aria-pressed=true]'); await p.keyboard.down('Space'); await p.waitForTimeout(500); await p.keyboard.up('Space'); assert.ok(await p.evaluate(() => window.goose.game.world.s.p.sarah.y) < y - 150, 'she flew');
    await p.click('[data-do=god]'); await p.waitForSelector('[data-do=god][aria-pressed=false]'); await p.keyboard.press('KeyN'); await p.waitForFunction(() => window.goose.room.level === 3); await p.click('[data-do=skip]'); await p.waitForFunction(() => window.goose.room.stage === 'level');
    await p.keyboard.press('Escape'); await p.selectOption('select[name=level]', '5'); await p.click('[data-do=jump]'); await p.waitForFunction(() => window.goose.room.level === 5); await p.click('[data-do=skip]'); await p.waitForFunction(() => window.goose.room.stage === 'level'); await p.keyboard.press('Escape'); await p.click('[data-do=leave]'); await p.click('[data-do=adminoff]'); await p.waitForSelector('[data-do=admin]');
  }],
  ['no script errors', async () => assert.deepEqual(errors, [])],
], { parallel: false });
await browser.close(); srv.stop();
console.log(bad ? `\n${bad} failed` : '\nAll browser tests passed'); process.exit(bad ? 1 : 0);
