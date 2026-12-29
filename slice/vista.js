// OPI web views: downloads and unpacks the player and the scene, and keeps the few buttons of the page.
(() => {
const C = window.CONFIG, $ = id => document.getElementById(id), q = new URLSearchParams(location.search), es = !/^en/i.test(q.get('lang') || navigator.language), W = es ? { load: 'Cargando', start: 'Ver', fail: 'No se pudo cargar. Probá recargar la página.', old: 'Este navegador no puede mostrar la escena.', play: 'Seguir', pause: 'Pausa' } : { load: 'Loading', start: 'Watch', fail: 'It could not be loaded. Try reloading the page.', old: 'This browser cannot show the scene.', play: 'Play', pause: 'Pause' };
const want = (q.get('s') || '').toLowerCase(), one = C.scenes.find(s => s.id === want), solo = !!one || C.scenes.length === 1 || !C.nav, inside = C.nav === 'in'; let unity, at = C.scenes.indexOf(one || C.scenes[0]);
document.title = 'OPI · ' + (solo ? C.scenes[at][es ? 'es' : 'en'] : C.title); document.documentElement.lang = es ? 'es' : 'en';
const say = (t, p) => { $('say').textContent = t; $('bar').style.setProperty('--p', (p * 100).toFixed(1) + '%'); $('bar').hidden = p < 0; $('load').classList.remove('off'); }, quiet = () => $('load').classList.add('off'), fail = (e, t) => { console.error(e); say(t || W.fail, -1); };

// parts of one packed file, asked for together and read in order
const files = {}; let shown = [];
function bring(f, type) {
  return f.wait ||= (async () => {
    const rs = f.parts.map(p => fetch(p)); f.got = 0; let i = 0, rd;
    const s = new ReadableStream({ async pull(c) { for (;;) { if (!rd) { if (i === rs.length) return c.close(); const r = await rs[i++]; if (!r.ok) throw new Error(r.status + ' ' + r.url); rd = r.body.getReader(); } const { done, value } = await rd.read(); if (done) { rd = null; continue; } f.got += value.length; tick(); return c.enqueue(value); } } });
    return new Blob([await new Response(s.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()], { type });
  })().catch(e => { f.wait = null; throw e; });
}
const tick = () => { const a = shown.reduce((x, f) => x + f.size, 0), g = shown.reduce((x, f) => x + (f.got || 0), 0); if (a && !$('load').classList.contains('off')) say(W.load, g / a); };
const url = async (f, t) => URL.createObjectURL(await bring(f, t));

window.vista = {
  async get(scene) { try { const s = C.scenes.find(x => x.unity === scene); at = C.scenes.indexOf(s); shown = [s.file]; if (!s.file.got || s.file.got < s.file.size) say(W.load, 0); const u = await url(s.file, 'application/octet-stream'); if (inside) s.file.wait = null; if (s.start && !started) { quiet(); $('go').textContent = '▶ ' + W.start; $('go').hidden = false; await new Promise(r => $('go').onclick = r); $('go').hidden = true; started = 1; say(W.load, 1); } unity.SendMessage('Web', 'Ready', u); } catch (e) { fail(e); } },
  tell(w, v) {
    if (w === 'loaded') quiet(); else if (w === 'leaving') arrows(false); else if (w === 'show' || w === 'light') { quiet(); if (w === 'show') arrows(true); if (inside && !solo) { $('name').textContent = C.scenes[+v][es ? 'es' : 'en']; history.replaceState(0, '', '#' + C.scenes[+v].id); } }
    else if (w === 'film') { const [t, l, p] = v.split(' ').map(Number); $('film').hidden = false; if (!drag) $('at').value = t / l; $('t').textContent = mm(t) + ' / ' + mm(l); $('play').textContent = p ? W.pause : W.play; playing = p; } else if (w === 'error') fail(v);
    window.lastTold = w + ' ' + v; (window.told ||= []).push(w + ' ' + v);
  },
  ask: k => k.startsWith('cam ') ? window.camTry || C.scenes.find(s => s.unity === k.slice(4))?.cam || '' : k === 'scene' ? C.scenes[at].id : k === 'solo' ? (solo || !inside ? '1' : '') : ''
};
if (!solo && location.hash) { const h = C.scenes.findIndex(s => '#' + s.id === location.hash); if (h >= 0) at = h; }
const mm = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0'), send = m => unity && unity.SendMessage('Web', 'Do', m), arrows = on => { for (const b of ['prev', 'next']) $(b).disabled = !on; }; let drag = false, playing = 1, started = 0;
if (!solo) { for (const b of ['prev', 'next', 'name']) $(b).hidden = false; arrows(false); $('name').textContent = C.scenes[at][es ? 'es' : 'en']; const go = d => { if (inside) return send(d > 0 ? 'next' : 'prev'); const N = C.scenes.filter(s => !s.own); location.replace('#' + N[(N.indexOf(C.scenes[at]) + d + N.length) % N.length].id); }; $('prev').onclick = () => go(-1); $('next').onclick = () => go(1); if (!inside) { arrows(true); addEventListener('hashchange', () => location.reload()); } }
$('play').onclick = () => send(playing ? 'pause' : 'play'); $('at').oninput = e => { drag = true; send('seek ' + e.target.value); }; $('at').onchange = () => { drag = false; send('go'); };

(async () => {
  if (!window.DecompressionStream || !document.createElement('canvas').getContext('webgl2')) return fail('old', W.old);
  const P = C.player; shown = [P.data, P.code, P.framework, C.scenes[at].file]; say(W.load, 0); bring(C.scenes[at].file, 'application/octet-stream').catch(() => 0);
  try {
    const [d, w, f] = await Promise.all([url(P.data, 'application/octet-stream'), url(P.code, 'application/wasm'), url(P.framework, 'text/javascript')]);
    await new Promise((ok, no) => { const s = document.createElement('script'); s.src = P.loader; s.onload = ok; s.onerror = no; document.body.append(s); });
    const most = 3.7e6, dpr = Math.min(window.devicePixelRatio || 1, 2, Math.max(1, Math.sqrt(most / (innerWidth * innerHeight))));
    unity = window.unity = await createUnityInstance($('c'), { dataUrl: d, frameworkUrl: f, codeUrl: w, streamingAssetsUrl: 'StreamingAssets', companyName: '3DAR', productName: 'OPI', productVersion: '1', devicePixelRatio: dpr, webglContextAttributes: { alpha: false, powerPreference: 'high-performance' }, showBanner: (m, t) => { if (t === 'error') fail(m); else console.warn(m); } });
  } catch (e) { fail(e); }
})();
})();
