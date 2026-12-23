// data/tour-pet.json 과 index.html 의 PLACES 를 이름+거리로 맞춰 data/tour-match.json 생성(사이트가 읽는 작은 파일)
import fs from 'node:fs';
const html = fs.readFileSync('index.html', 'utf8').split('\n');
let PLACES; // eslint-disable-line
eval(html.filter(l => /^(var PLACES = |PLACES=PLACES\.concat)/.test(l)).join('\n').replace(/^var PLACES/, 'PLACES'));
const T = JSON.parse(fs.readFileSync('data/tour-pet.json', 'utf8')).places;
const norm = s => (s || '').replace(/\(.*?\)|\[.*?\]/g, '').replace(/[^가-힣a-zA-Z0-9]/g, '').toLowerCase();
const dist = (a, b, c, e) => { const R = 6371e3, r = Math.PI / 180; const x = (e - b) * r * Math.cos((a + c) / 2 * r), y = (c - a) * r; return Math.hypot(x, y) * R; };
const out = {};
for (const p of PLACES) {
  if (p.y == null) continue;
  const np = norm(p.n); if (!np) continue;
  let best = null;
  for (const q of T) {
    if (!q.y) continue;
    const d = dist(p.y, p.x, q.y, q.x); if (d > 100) continue;
    const nq = norm(q.n); if (!nq) continue;
    const [s, l] = np.length <= nq.length ? [np, nq] : [nq, np];
    if (!l.includes(s) || s.length < l.length * 0.5) continue;
    if (!best || d < best.d) best = { q, d };
  }
  if (!best) continue;
  const q = best.q, pet = q.pet || {};
  out[p.i] = { id: q.id, img: q.img || '', thumb: q.thumb || '', type: pet.acmpyTypeCd || '', cpam: pet.acmpyPsblCpam || '',
    need: pet.acmpyNeedMtr || '', risk: pet.relaAcdntRiskMtr || '', etc: pet.etcAcmpyInfo || '', fac: pet.relaPosesFclty || '' };
}
fs.writeFileSync('data/tour-match.json', JSON.stringify({ updated: new Date().toISOString().slice(0, 10), m: out }));
console.log('매칭', Object.keys(out).length, '곳');
