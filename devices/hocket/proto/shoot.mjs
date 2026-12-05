#!/usr/bin/env node
// shoot.mjs - screenshot a local HTML file with headless Chromium, no npm packages.
// Talks the DevTools protocol over a pipe (fd 3/4). Exit code 1 if the page logged an error.
// Usage: node devices/hocket/proto/shoot.mjs <file.html> <out.png> [--w 900] [--h 400]
//   [--scale 1|2] [--theme dark|light] [--wait ms] [--query "a=b&c=d"] [--eval "js"] [--select "#id"]
import { spawn } from 'node:child_process';
import { existsSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { homedir } from 'node:os';
import { pathToFileURL } from 'node:url';

const argv = process.argv.slice(2);
const pos = [];
const opt = { w: 900, h: 400, scale: 1, theme: 'dark', wait: 300, query: '', eval: '', select: '' };
for (let i = 0; i < argv.length; i++) {
  if (argv[i].startsWith('--')) {
    const k = argv[i].slice(2);
    if (!(k in opt)) die(`unknown option --${k}`);
    opt[k] = argv[++i];
  } else pos.push(argv[i]);
}
if (pos.length !== 2) die('usage: shoot.mjs <file.html> <out.png> [--w N] [--h N] [--scale 1|2] [--theme dark|light] [--wait ms] [--query "a=b"] [--eval "js"] [--select "#id"]');
for (const k of ['w', 'h', 'scale', 'wait']) opt[k] = Number(opt[k]);
if (!['dark', 'light'].includes(opt.theme)) die('--theme must be dark or light');
const [htmlPath, outPath] = pos;
if (!existsSync(htmlPath)) die(`no such file: ${htmlPath}`);

function die(m) { console.error('shoot: ' + m); process.exit(2); }

function findChrome() {
  const cache = `${homedir()}/Library/Caches/ms-playwright`;
  const cands = [];
  if (existsSync(cache)) {
    for (const d of readdirSync(cache).sort().reverse()) {
      if (d.startsWith('chromium_headless_shell')) cands.push(`${cache}/${d}/chrome-headless-shell-mac-arm64/chrome-headless-shell`, `${cache}/${d}/chrome-headless-shell-mac-x64/chrome-headless-shell`);
    }
    for (const d of readdirSync(cache).sort().reverse()) {
      if (d.startsWith('chromium-')) cands.push(`${cache}/${d}/chrome-mac-arm64/Chromium.app/Contents/MacOS/Chromium`);
    }
  }
  cands.push('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome');
  return process.env.CHROME || cands.find(existsSync);
}
const chrome = findChrome();
if (!chrome) die('no Chromium found (set CHROME=/path/to/binary)');

// --single-process --no-zygote: inside the macOS sandbox child processes cannot register
// a Mach port (FATAL mach_port_rendezvous), so everything runs in one process.
const child = spawn(chrome, [
  '--headless', '--no-sandbox', '--single-process', '--no-zygote', '--disable-gpu',
  '--mute-audio', '--hide-scrollbars', '--no-first-run', '--disable-extensions',
  '--allow-file-access-from-files', '--autoplay-policy=user-gesture-required',
  '--user-data-dir=' + (process.env.TMPDIR || '/tmp') + '/shoot-profile-' + process.pid,
  '--remote-debugging-pipe', 'about:blank',
], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
const toChrome = child.stdio[3], fromChrome = child.stdio[4];

let nextId = 1, buf = '';
const pending = new Map(), listeners = [];
fromChrome.on('data', (d) => {
  buf += d.toString('utf8');
  let i;
  while ((i = buf.indexOf('\0')) >= 0) {
    const msg = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1);
    if (msg.id && pending.has(msg.id)) {
      const { res, rej } = pending.get(msg.id); pending.delete(msg.id);
      msg.error ? rej(new Error(msg.error.message)) : res(msg.result);
    } else listeners.forEach((f) => f(msg));
  }
});
const send = (method, params = {}, sessionId) => new Promise((res, rej) => {
  const id = nextId++;
  pending.set(id, { res, rej });
  toChrome.write(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }) + '\0');
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let errors = 0;
const fmtArgs = (a) => a.map((x) => x.value ?? x.description ?? x.type).join(' ');
function onEvent(m) {
  const p = m.params || {};
  if (m.method === 'Runtime.exceptionThrown') {
    errors++;
    const d = p.exceptionDetails;
    console.error(`[page error] ${d.exception?.description || d.text} (line ${d.lineNumber + 1})`);
  } else if (m.method === 'Runtime.consoleAPICalled') {
    if (p.type === 'error' || p.type === 'assert') { errors++; console.error('[console.error] ' + fmtArgs(p.args)); }
    else if (p.type === 'warning') console.error('[console.warn] ' + fmtArgs(p.args));
    else console.error(`[console.${p.type}] ` + fmtArgs(p.args));
  } else if (m.method === 'Log.entryAdded' && p.entry.level === 'error') {
    errors++; console.error(`[log error] ${p.entry.text} ${p.entry.url || ''}`);
  }
}
listeners.push(onEvent);

const timer = setTimeout(() => { console.error('shoot: timeout'); child.kill('SIGKILL'); process.exit(3); }, 60000);
let code = 0;
try {
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId: s } = await send('Target.attachToTarget', { targetId, flatten: true });
  const cmd = (m, p) => send(m, p, s);
  await cmd('Page.enable'); await cmd('Runtime.enable'); await cmd('Log.enable');
  await cmd('Emulation.setDeviceMetricsOverride', { width: opt.w, height: opt.h, deviceScaleFactor: opt.scale, mobile: false });
  await cmd('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: opt.theme }] });
  const loaded = new Promise((r) => listeners.push((m) => m.method === 'Page.loadEventFired' && r()));
  const q = ['theme=' + opt.theme, opt.query].filter(Boolean).join('&');
  await cmd('Page.navigate', { url: pathToFileURL(resolve(htmlPath)).href + '?' + q });
  await loaded;
  if (opt.eval) {
    const r = await cmd('Runtime.evaluate', { expression: opt.eval, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) { errors++; console.error('[eval error] ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text)); }
    else if (r.result.value !== undefined) console.error('[eval] ' + JSON.stringify(r.result.value));
  }
  await sleep(opt.wait);
  const shot = { format: 'png' };
  if (opt.select) {
    const r = await cmd('Runtime.evaluate', { expression: `(()=>{const e=document.querySelector(${JSON.stringify(opt.select)});if(!e)return null;const b=e.getBoundingClientRect();return {x:b.x+scrollX,y:b.y+scrollY,width:b.width,height:b.height}})()`, returnByValue: true });
    if (!r.result.value) die(`selector not found: ${opt.select}`);
    shot.clip = { ...r.result.value, scale: 1 };
    shot.captureBeyondViewport = true;
  }
  const { data } = await cmd('Page.captureScreenshot', shot);
  writeFileSync(outPath, Buffer.from(data, 'base64'));
  console.error(`shoot: wrote ${outPath} (${opt.w}x${opt.h} @${opt.scale}x, ${opt.theme}${opt.select ? ', ' + opt.select : ''})`);
  if (errors) { console.error(`shoot: ${errors} page error(s)`); code = 1; }
} catch (e) {
  console.error('shoot: ' + e.message); code = 3;
}
clearTimeout(timer);
child.kill('SIGKILL');
process.exit(code);
