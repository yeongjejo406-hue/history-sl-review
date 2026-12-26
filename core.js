// 화면과 무관한 계산. 테스트에서 그대로 불러 쓴다.
export const STEP = [1, 1, 3, 7, 14, 30]; // 단계별 다음 복습까지의 날수
const pad = n => String(n).padStart(2, '0');
export const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const addDays = (s, n) => { const [y, m, d] = s.split('-').map(Number); return iso(new Date(y, m - 1, d + n)); };
export const gap = (a, b) => { const f = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); }; return Math.round((f(b) - f(a)) / 864e5); };
export const norm = s => s.normalize('NFKC').toLowerCase().replace(/[\s·.,'"“”‘’\-–()]/gu, '');
export const right = (q, v) => { const g = norm(v); return g.length > 0 && q.a.some(a => norm(a) === g); };

export function grade(p, ok, today) {
  const b = ok ? (p ? Math.min(p.b + 1, 5) : 2) : 0;
  return { b, due: addDays(today, STEP[b]), r: (p?.r || 0) + (ok ? 1 : 0), w: (p?.w || 0) + (ok ? 0 : 1), d: today };
}
export const isLight = (set, d) => !!set.lf && !!set.lt && d >= set.lf && d <= set.lt;
/** 오늘부터 끝나는 날까지의 유효 일수(가벼운 날은 절반) */
export function effDays(set, today) {
  let n = 0;
  for (let d = today, i = 0; d <= set.end && i < 400; d = addDays(d, 1), i++) n += isLight(set, d) ? .5 : 1;
  return n;
}
export function pickQuiz(qs, prog, set, today) {
  const w = isLight(set, today) ? .5 : 1, budget = Math.max(4, Math.round(set.min * w * .8));
  const pool = set.focus === 'all' ? qs : qs.filter(q => q.u === set.focus);
  const due = qs.filter(q => prog[q.id] && prog[q.id].due <= today).sort((a, b) => prog[a.id].due < prog[b.id].due ? -1 : 1);
  const fresh = pool.filter(q => !prog[q.id]);
  // 기간의 60% 안에 한 바퀴를 마치고 나머지는 복습에 쓴다
  const start = set.start || today, lap = addDays(start, Math.floor(Math.max(0, gap(start, set.end)) * .6));
  const left = Math.max(w, effDays({ ...set, end: lap }, today));
  const want = fresh.length ? Math.max(2, Math.ceil(fresh.length * w / left)) : 0;
  const nNew = Math.min(want, budget), nDue = Math.min(due.length, budget - Math.min(nNew, Math.ceil(budget / 3)));
  return { due: due.slice(0, nDue).map(q => q.id), fresh: fresh.slice(0, Math.min(nNew, budget - nDue)).map(q => q.id) };
}
export function shuffle(a, rnd = Math.random) { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; }
export function pickEvents(events, lane, n = 5, rnd = Math.random) {
  const seen = new Set(), out = [];
  for (const e of shuffle(events.filter(e => lane === 'mix' ? e.k : e.l === lane), rnd)) {
    const ym = e.y * 100 + e.mo; if (seen.has(ym)) continue; seen.add(ym); out.push(e); if (out.length === n) break;
  }
  return out.sort((a, b) => a.at - b.at);
}
