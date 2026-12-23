// 한국관광공사 반려동물 동반여행 API → data/tour-pet.json
// 키는 GitHub Secret TOUR_API_KEY(Decoding 키)로만 받음. 결과 파일에 키를 남기지 않음.
import fs from 'node:fs';

const KEY = process.env.TOUR_API_KEY;
if (!KEY) { console.error('TOUR_API_KEY 없음'); process.exit(1); }
const BASE = 'https://apis.data.go.kr/B551011/KorPetTourService2';
const OUT = 'data/tour-pet.json';
const SAMPLE = 'data/tour-pet-sample.json';
const MAX_DETAIL = +(process.env.MAX_DETAIL || 700); // 개발계정 하루 호출 한도 보호
const TYPES = (process.env.TYPES || '39,12').split(','); // 39 음식점(카페 포함), 12 관광지

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function call(op, params) {
  const q = new URLSearchParams({ serviceKey: KEY, MobileOS: 'ETC', MobileApp: 'kongkong', _type: 'json', ...params });
  for (let t = 0; t < 3; t++) {
    try {
      const r = await fetch(`${BASE}/${op}?${q}`);
      const txt = await r.text();
      let j; try { j = JSON.parse(txt); } catch { throw new Error(`${op} HTTP ${r.status} JSON 아님: ${txt.slice(0, 200)}`); }
      const h = j?.response?.header;
      if (h && h.resultCode && h.resultCode !== '0000') throw new Error(`${op} ${h.resultCode} ${h.resultMsg}`);
      if (!j?.response && j?.resultCode) throw new Error(`${op} ${j.resultCode} ${j.resultMsg}`);
      return j;
    } catch (e) { if (t === 2) throw e; await sleep(1500); }
  }
}
const items = j => { const it = j?.response?.body?.items?.item; return !it ? [] : (Array.isArray(it) ? it : [it]); };
const https = u => (u || '').replace(/^http:\/\//, 'https://');

const prev = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : { places: [] };
const prevById = new Map(prev.places.map(p => [p.id, p]));
const sample = { fetchedAt: new Date().toISOString(), ops: {} };

const list = [];
for (const ct of TYPES) {
  let page = 1, total = Infinity;
  while ((page - 1) * 1000 < total) {
    const j = await call('areaBasedList2', { contentTypeId: ct, numOfRows: 1000, pageNo: page, arrange: 'C' });
    if (page === 1) { sample.ops['areaBasedList2_' + ct] = { totalCount: j?.response?.body?.totalCount, first: items(j).slice(0, 2) }; }
    total = +(j?.response?.body?.totalCount || 0);
    list.push(...items(j));
    page++;
  }
}
console.log('목록', list.length, '곳');

let detailCalls = 0;
const places = [];
for (const it of list) {
  const id = String(it.contentid);
  const old = prevById.get(id);
  let pet = old?.pet || null;
  const changed = !old || old.mod !== it.modifiedtime;
  if ((changed || !pet) && detailCalls < MAX_DETAIL) {
    try {
      const d = await call('detailPetTour2', { contentId: id });
      detailCalls++;
      const row = items(d)[0] || null;
      if (!sample.ops.detailPetTour2 && row) sample.ops.detailPetTour2 = row;
      if (row) { pet = {}; for (const [k, v] of Object.entries(row)) if (k !== 'contentid' && v) pet[k] = String(v).trim(); }
    } catch (e) { console.warn('상세 실패', id, e.message); if (/LIMITED|22|한도/.test(e.message)) break; }
    await sleep(120);
  }
  places.push({
    id, ct: String(it.contenttypeid || ''), n: it.title || '', a: [it.addr1, it.addr2].filter(Boolean).join(' '),
    x: +it.mapx || null, y: +it.mapy || null, tel: it.tel || '', img: https(it.firstimage), thumb: https(it.firstimage2),
    mod: it.modifiedtime || '', pet
  });
}
console.log('상세 호출', detailCalls, '회');
fs.mkdirSync('data', { recursive: true });
fs.writeFileSync(OUT, JSON.stringify({ source: '한국관광공사 반려동물 동반여행 서비스(공공데이터포털)', updated: new Date().toISOString().slice(0, 10), places }));
fs.writeFileSync(SAMPLE, JSON.stringify(sample, null, 1));
