// Dependency-free Chrome CDP harness for local acceptance only.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
export async function browser() {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'ge-acceptance-'));
  const chrome = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  const child = spawn(chrome, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'], { stdio: 'ignore' });
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  let port;
  for (let i = 0; i < 100; i++) { try { port = fs.readFileSync(path.join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0]; break; } catch {} await sleep(100); }
  if (!port) { child.kill(); throw Error('Chrome unavailable'); }
  const tabs = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
  const ws = new WebSocket(tabs.find(t => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0;
  const pending = new Map(), errors = [];
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push('console.error: ' + m.params.args.map(x => x.type === 'string' ? x.value : x.className || x.type).join(' '));
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.text + ': ' + (m.params.exceptionDetails.exception?.description || ''));
    if (m.id && pending.has(m.id)) { const [r, j] = pending.get(m.id); pending.delete(m.id); m.error ? j(Error(JSON.stringify(m.error))) : r(m.result); }
  };
  const call = (method, params = {}) => new Promise((r, j) => { const n = ++id; pending.set(n, [r, j]); ws.send(JSON.stringify({ id: n, method, params })); });
  await call('Page.enable'); await call('Runtime.enable');
  const evaluate = async expression => { const r = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  return { call, evaluate, errors, sleep,
    async open(url) { await call('Page.navigate', { url }); for (let i = 0; i < 100; i++) { await sleep(100); if (await evaluate('document.readyState==="complete" && location.href===' + JSON.stringify(url))) return; } throw Error('Load timeout'); },
    async screenshot(file) { const metrics = await evaluate('({width:innerWidth,height:Math.max(innerHeight,document.documentElement.scrollHeight)})'); const r = await call('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, ...metrics, scale: 1 } }); fs.writeFileSync(file, Buffer.from(r.data, 'base64')); },
    async close() { ws.close(); child.kill(); await sleep(400); fs.rmSync(profile, { recursive: true, force: true }); }
  };
}
