import ww from './data/war.js'; import jp from './data/japan.js'; import it from './data/italy.js'; import de from './data/germany.js'; import es from './data/spain.js';
import { events, chains, lanes } from './data/timeline.js';
import { sources, opcvl, compare, synth, essays, essaySteps, essayChecks, synthChecks } from './data/exam.js';
import { iso, addDays, gap, right, grade, isLight, pickQuiz, shuffle, pickEvents } from './core.js';

const U = [ww, jp, it, de, es], unit = id => U.find(u => u.id === id);
const SEC = Object.fromEntries(U.flatMap(u => u.sections.map(s => [s.id, { ...s, u }])));
const QS = U.flatMap(u => u.questions.map(q => ({ ...q, u: u.id }))), Q = Object.fromEntries(QS.map(q => [q.id, q]));
const TASK = {};
opcvl.forEach(x => TASK[x.id] = { kind: 'opcvl', x, l: sources[x.s].l, min: 10, pt: 4, name: sources[x.s].t, label: 'Paper 1 가치와 한계' });
compare.forEach(x => TASK[x.id] = { kind: 'compare', x, l: sources[x.s[0]].l, min: 15, pt: 6, name: x.s.map(k => sources[k].t).join(' / '), label: 'Paper 1 비교와 대조' });
synth.forEach(x => TASK[x.id] = { kind: 'synth', x, l: x.l, min: 25, pt: 9, name: x.q, label: 'Paper 1 종합 서술' });
essays.forEach(x => TASK[x.id] = { kind: 'essay', x, l: x.l || 'es', min: 15, pt: 15, name: x.q, label: 'Paper 2 에세이 개요' });

// ── 저장 ──
const KEY = 'hsl:v1', SKEY = 'hsl:src';
const base = { v: 1, prog: {}, drafts: {}, done: {}, days: {}, plan: null, set: { theme: 'auto', end: '2027-01-31', min: 30, lf: '2027-01-04', lt: '2027-01-15', focus: 'all' } };
const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
let saveOk = true;
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); saveOk = true; } catch { saveOk = false; } };
const got = read(KEY);
let st = got && got.v === 1 ? { ...base, ...got, set: { ...base.set, ...got.set } } : structuredClone(base);
st.set.start ||= iso(new Date());
let orig = read(SKEY) || {};
const save = () => write(KEY, st);
const today = () => iso(new Date());
const log = (k, n = 1) => { const d = st.days[today()] ||= { q: 0, g: 0, w: 0 }; d[k] += n; };

// ── 도우미 ──
const main = document.getElementById('main'), tabs = document.querySelector('.tabs');
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const $ = (s, r = main) => r.querySelector(s), $$ = (s, r = main) => [...r.querySelectorAll(s)];
const on = (s, f, ev = 'click') => $$(s).forEach(e => e.addEventListener(ev, x => f(e, x)));
const keyText = (t, blank) => esc(t).replace(/\[\[(.+?)\]\]/g, (_, w) => blank ? `<button class="blank" aria-label="빈칸, 눌러서 보기">${w}</button>` : `<strong class="key">${w}</strong>`);
const ymd = e => `${e.y}.${e.mo}${e.d ? '.' + e.d : ''}`;
const mastery = s => { const q = QS.filter(x => x.sec === s); return Math.round(q.filter(x => (st.prog[x.id]?.b || 0) >= 2).length / q.length * 100); };
const go = h => { if (location.hash === h) route(); else location.hash = h; };
const view = (html, wide) => { main.className = wide ? 'wide' : ''; main.innerHTML = html; };

const ICON = {
  home: '<path d="M4 5h16v15H4zM4 9h16M8 3v4M16 3v4M8 14l3 3 5-5"/>', note: '<path d="M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 16h7"/>',
  quiz: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.7M12 17h.01"/>', time: '<path d="M6 3v18M12 3v18M18 3v18"/><circle cx="6" cy="8" r="2.2"/><circle cx="12" cy="13" r="2.2"/><circle cx="18" cy="17" r="2.2"/>',
  exam: '<path d="M4 20l1-4L16 5l3 3L8 19zM13 8l3 3"/>',
};
const TABS = [['', '오늘', 'home'], ['note', '노트', 'note'], ['quiz', '퀴즈', 'quiz'], ['time', '연표', 'time'], ['exam', '시험', 'exam']];
const PARENT = { run: 'quiz', order: 'time', w: 'exam' };
function drawTabs(cur) {
  cur = PARENT[cur] ?? cur;
  tabs.innerHTML = TABS.map(([h, n, i]) => `<a href="#/${h}"${h === cur ? ' aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[i]}</svg>${n}</a>`).join('');
}

// ── 오늘 계획 ──
const PATTERN = ['opcvl', 'compare', 'essay', 'opcvl', 'synth', 'essay'];
function nextTask(d) {
  const kinds = isLight(st.set, d) ? ['opcvl'] : [PATTERN[Object.keys(TASK).reduce((n, id) => n + (st.done[id]?.length || 0), 0) % PATTERN.length]];
  const all = Object.keys(TASK), fr = st.set.focus;
  const cand = all.filter(id => kinds.includes(TASK[id].kind) && (fr === 'all' || TASK[id].l === fr));
  const list = cand.length ? cand : all.filter(id => fr === 'all' || TASK[id].l === fr);
  return list.find(id => !st.done[id]) || all.find(id => !st.done[id] && (fr === 'all' || TASK[id].l === fr)) || [...list].sort((a, b) => st.done[a].at(-1).d < st.done[b].at(-1).d ? -1 : 1)[0];
}
function plan() {
  const d = today(), sig = [st.set.end, st.set.min, st.set.lf, st.set.lt, st.set.focus].join();
  if (st.plan?.d === d && st.plan.sig === sig) return st.plan;
  const n = gap('2026-12-01', d), pool = st.set.focus === 'all' ? chains : chains.filter(c => c.l === st.set.focus);
  const { due, fresh } = pickQuiz(QS, st.prog, st.set, d);
  const old = st.plan?.d === d ? st.plan : {};
  st.plan = { d, sig, ids: [...due, ...fresh], nd: due.length, nf: fresh.length, game: n % 3 === 2 ? 'ev/mix' : 'chain/' + pool[Math.floor(n * 2 / 3) % pool.length].id, task: nextTask(d), qd: old.qd || false, gd: old.gd || false, wd: old.wd || false };
  save(); return st.plan;
}

function home() {
  const p = plan(), d = new Date(), left = gap(p.d, st.set.end), t = TASK[p.task];
  const rest = p.ids.filter(id => st.prog[id]?.d !== p.d);
  const qdone = p.qd || !rest.length;
  const g = p.game.startsWith('chain/') ? chains.find(c => 'chain/' + c.id === p.game).t : '모든 단원을 섞은 사건 다섯 개';
  const row = (h, txt, done, href, btn) => `<li><h3>${h}</h3>${done ? '<span class="done">마침</span>' : `<a class="btn" href="${href}">${btn}</a>`}<p>${txt}</p></li>`;
  view(`<h1>${d.getMonth() + 1}월 ${d.getDate()}일 ${'일월화수목금토'[d.getDay()]}요일</h1>
  <p class="mute">${left >= 0 ? `끝나는 날까지 ${left + 1}일 남았습니다.` : '정해 둔 기간이 끝났습니다. 설정에서 날짜를 바꿀 수 있습니다.'}${isLight(st.set, p.d) ? ' 오늘은 가볍게 하는 날입니다.' : ''}</p>
  <ul class="today" aria-label="오늘 할 것">
  ${row('퀴즈', p.ids.length ? `복습 ${p.nd}문항, 새 문항 ${p.nf}문항` : '오늘 복습할 문항이 없습니다.', qdone, '#/run/today', rest.length < p.ids.length ? '이어서' : '시작')}
  ${row('순서 맞추기', esc(g), p.gd, '#/order/' + p.game, '시작')}
  ${row('쓰기', `${t.label}, ${t.min}분. ${esc(t.name)}`, p.wd, '#/w/' + p.task, '쓰기')}
  </ul>
  <section class="sec"><h2>단원 지도</h2><div class="map">${U.map(mapLine).join('')}</div>
  <p class="mute small" style="margin-top:14px">동그라미를 누르면 노트가 열립니다. 문항을 맞힐수록 채워집니다.</p></section>
  <section class="sec"><h2>지난 2주</h2>${strip()}</section>
  ${saveOk ? '' : '<p class="msg err">이 브라우저에 기록을 저장하지 못하고 있습니다. 비공개 창이 아닌지 확인하세요.</p>'}`);
}
function mapLine(u) {
  const ms = u.sections.map(s => mastery(s.id)), n = ms.filter(m => m >= 80).length;
  const track = (a, b) => `<ol class="track">${u.sections.slice(a, b).map((s, k) => `<li><a class="stn" href="#/note/${s.id}" title="${s.name}" aria-label="${s.name}, ${ms[a + k]}% 익힘"><i style="--p:${ms[a + k]}"></i></a></li>`).join('')}</ol>`;
  return `<div data-l="${u.id}"><div class="line-h"><h3>${u.name}</h3><span class="mute small">${u.sections.length}부분 중 ${n}부분 익힘</span></div>
  ${u.parts ? u.parts.map(([t, a, b]) => `<p class="mute small part">${t}</p>${track(a, b)}`).join('') : track(0)}</div>`;
}
function strip() {
  const d = today(), a = Array.from({ length: 14 }, (_, i) => addDays(d, i - 13));
  const lv = x => { const v = st.days[x]; return v ? (v.q ? 1 : 0) + (v.g ? 1 : 0) + (v.w ? 1 : 0) : 0; };
  const q = a.reduce((n, x) => n + (st.days[x]?.q || 0), 0);
  return `<div class="days" role="img" aria-label="지난 14일 학습 기록">${a.map(x => `<span data-n="${lv(x)}" title="${x}"></span>`).join('')}</div>
  <p class="mute small" style="margin-top:8px">퀴즈, 순서, 쓰기 가운데 한 가지 수만큼 진해집니다. 2주 동안 푼 문항은 ${q}개입니다.</p>`;
}

// ── 노트 ──
let blankMode = false;
function notes(id) {
  if (!SEC[id]) {
    view(`<h1>노트</h1><div style="margin-top:24px">${U.map(u => `<section class="unit" data-l="${u.id}"><h2>${u.name}</h2><p class="mute small">${u.paper}, ${u.span}</p><p style="margin:10px 0 12px">${u.frame}</p>
    <div class="list">${u.sections.map(s => `<a href="#/note/${s.id}"><span class="n">${s.name}</span><small>${s.span}</small><span class="r">${mastery(s.id)}%</span></a>`).join('')}</div></section>`).join('')}</div>`); return;
  }
  const s = SEC[id], ks = Object.keys(SEC), i = ks.indexOf(id), prev = SEC[ks[i - 1]], next = SEC[ks[i + 1]], n = QS.filter(q => q.sec === id).length;
  view(`<div data-l="${s.u.id}"><p><a class="mute" href="#/note">${s.u.name}</a></p><h1>${s.name}</h1><p class="mute">${s.span}</p>
  <div class="row" style="margin-top:16px"><button class="chip" id="bl" aria-pressed="${blankMode}">빈칸으로 보기</button>${blankMode ? '<button class="chip" id="all">모두 보기</button>' : ''}</div>
  <ol class="notes">${s.note.map(t => `<li>${keyText(t, blankMode)}</li>`).join('')}</ol>
  <p class="mute small" style="margin-top:14px">확인할 자료: ${s.ref}</p>
  <div class="foot"><a class="btn" href="#/run/sec/${id}">이 부분 퀴즈 ${n}문항</a></div>
  <nav class="list" style="margin-top:32px" aria-label="앞뒤 노트">${next ? `<a href="#/note/${next.id}"><span class="n">다음: ${next.name}</span><small>${next.u.name}</small></a>` : ''}${prev ? `<a href="#/note/${prev.id}"><span class="n">이전: ${prev.name}</span><small>${prev.u.name}</small></a>` : ''}</nav></div>`);
  on('#bl', () => { blankMode = !blankMode; const y = scrollY; notes(id); scrollTo(0, y); });
  on('.blank', b => { b.classList.toggle('on'); b.setAttribute('aria-label', b.classList.contains('on') ? b.textContent : '빈칸, 눌러서 보기'); });
  on('#all', () => $$('.blank').forEach(b => b.classList.add('on')));
}

// ── 퀴즈 ──
let opt = { u: 'all', mode: 'mix', n: 10 };
const weak = q => { const p = st.prog[q.id]; return p && p.w > 0 && p.b < 3; };
function quizHome() {
  const pool = QS.filter(q => opt.u === 'all' || q.u === opt.u), d = today();
  const cnt = { mix: pool.length, due: pool.filter(q => st.prog[q.id]?.due <= d).length, weak: pool.filter(weak).length, fresh: pool.filter(q => !st.prog[q.id]).length };
  const ch = (k, v, n, l) => `<button class="chip" data-k="${k}" data-v="${v}"${l ? ` data-l="${l}"` : ''} aria-pressed="${String(opt[k]) === String(v)}">${l && l !== 'all' ? '<span class="dot"></span>' : ''}${n}</button>`;
  view(`<h1>퀴즈</h1><div style="margin-top:22px">
  <fieldset><legend>단원</legend><div class="chips">${ch('u', 'all', '전체')}${U.map(u => ch('u', u.id, u.short, u.id)).join('')}</div></fieldset>
  <fieldset><legend>고르는 방식</legend><div class="chips">${ch('mode', 'mix', `섞어서 ${cnt.mix}`)}${ch('mode', 'due', `복습할 것 ${cnt.due}`)}${ch('mode', 'weak', `자주 틀린 것 ${cnt.weak}`)}${ch('mode', 'fresh', `안 푼 것 ${cnt.fresh}`)}</div></fieldset>
  <fieldset><legend>문항 수</legend><div class="chips">${[5, 10, 20, 40].map(n => ch('n', n, n)).join('')}</div></fieldset>
  <div class="foot" style="margin-top:28px"><button class="btn" id="go"${cnt[opt.mode] ? '' : ' disabled'}>${Math.min(opt.n, cnt[opt.mode])}문항 시작</button></div>
  ${cnt[opt.mode] ? '' : '<p class="mute" style="margin-top:12px">이 조건에 맞는 문항이 없습니다. 다른 방식을 고르세요.</p>'}</div>`);
  on('[data-k]', b => { const k = b.dataset.k, v = b.dataset.v; opt[k] = k === 'n' ? +v : v; quizHome(); $(`[data-k="${k}"][data-v="${v}"]`)?.focus(); });
  on('#go', () => { const f = { mix: () => true, due: q => st.prog[q.id]?.due <= d, weak, fresh: q => !st.prog[q.id] }[opt.mode]; run = null; pend = { ids: shuffle(pool.filter(f)).slice(0, opt.n).map(q => q.id), back: '#/quiz' }; go('#/run/custom'); });
}
let run = null, pend = null;
function startRun(kind, id) {
  if (kind === 'today') { const p = plan(); return { ids: p.ids.filter(i => st.prog[i]?.d !== p.d), back: '#/', today: true }; }
  if (kind === 'sec' && SEC[id]) return { ids: shuffle(QS.filter(q => q.sec === id)).map(q => q.id), back: '#/note/' + id };
  const p = pend; pend = null; return p;
}
function quizRun(kind, id) {
  const r0 = startRun(kind, id);
  if (!r0 || !r0.ids.length) { if (r0?.today) { plan().qd = true; save(); } go(r0 ? r0.back : '#/quiz'); return; }
  run = { ...r0, i: 0, res: [], again: new Set() }; ask();
}
function ask() {
  const r = run, q = Q[r.ids[r.i]]; if (!q) return result();
  const c = q.t === 'm' ? shuffle(q.c) : null; let locked = false;
  view(`<div data-l="${q.u}"><div class="qhead"><span>${unit(q.u).short}, ${SEC[q.sec].name}</span><span>${r.i + 1} / ${r.ids.length}</span></div><div class="bar"><i style="width:${r.i / r.ids.length * 100}%"></i></div>
  <h1 class="q">${esc(q.q)}</h1>
  ${c ? `<div class="opts">${c.map((x, i) => `<button class="opt" data-i="${i}"><b>${i + 1}</b><span>${esc(x)}</span></button>`).join('')}</div>` : `<form class="stack" id="f"><input type="text" id="a" autocomplete="off" autocapitalize="off" aria-label="답"><div class="row"><button class="btn">확인</button><button type="button" class="btn plain" id="idk">모르겠음</button></div></form>`}
  <div id="fb" aria-live="polite"></div></div>`);
  const finish = (ok, given) => {
    if (locked) return; locked = true;
    const before = st.prog[q.id], again = r.again.has(q.id);
    if (!again) { st.prog[q.id] = grade(before, ok, today()); log('q'); r.res.push({ id: q.id, ok }); }
    if (!ok && !again) { r.again.add(q.id); r.ids.push(q.id); }
    save();
    if (c) $$('.opt').forEach(b => { const v = c[+b.dataset.i]; b.disabled = true; if (v === q.c[0]) b.classList.add('good'); else if (v === given) b.classList.add('bad'); });
    else { $('#a').disabled = true; $$('#f .btn').forEach(b => b.disabled = true); }
    const last = r.i + 1 >= r.ids.length;
    $('#fb').innerHTML = `<div class="fb${ok ? '' : ' no'}"><p class="v">${ok ? '맞았습니다' : c ? '틀렸습니다' : `정답은 ${esc(q.a[0])}입니다`}</p><p>${esc(q.x)}</p>${ok || again ? '' : '<p class="mute small">이 문항은 이번 회차 끝에 한 번 더 나옵니다.</p>'}</div>
    <div class="foot"><button class="btn" id="nx">${last ? '결과 보기' : '다음'}</button>${!ok && !c && given && !again ? '<button class="btn line" id="fix">표기만 달라요</button>' : ''}<a class="btn plain" href="#/note/${q.sec}">노트 보기</a></div>`;
    $('#nx').onclick = () => { r.i++; ask(); scrollTo(0, 0); }; $('#nx').focus({ preventScroll: true });
    $('#nx').scrollIntoView({ block: 'nearest' });
    on('#fix', b => { st.prog[q.id] = grade(before, true, today()); r.res.at(-1).ok = true; r.ids.splice(r.ids.lastIndexOf(q.id), 1); save(); b.remove(); $('.fb .v').textContent = '맞은 것으로 바꾸었습니다'; $('.fb').classList.remove('no'); if (r.i + 1 >= r.ids.length) $('#nx').textContent = '결과 보기'; });
  };
  if (c) { on('.opt', b => { const v = c[+b.dataset.i]; finish(v === q.c[0], v); }); run.key = n => $$('.opt')[n]?.click(); }
  else { run.key = null; $('#a').focus({ preventScroll: true }); $('#f').onsubmit = e => { e.preventDefault(); const v = $('#a').value; if (v.trim()) finish(right(q, v), v); }; $('#idk').onclick = () => finish(false, ''); }
}
function result() {
  const r = run, ok = r.res.filter(x => x.ok).length, bad = r.res.filter(x => !x.ok);
  if (r.today) { const p = plan(); if (p.ids.every(i => st.prog[i]?.d === p.d)) p.qd = true; save(); }
  view(`<h1>${r.res.length}문항 중 ${ok}문항을 맞혔습니다</h1>
  ${bad.length ? `<section class="sec"><h2>다시 볼 문항</h2><div class="list">${bad.map(({ id }) => `<a href="#/note/${Q[id].sec}"><span>${esc(Q[id].q)}</span><small>정답: ${esc(Q[id].t === 'm' ? Q[id].c[0] : Q[id].a[0])}</small></a>`).join('')}</div><p class="mute small" style="margin-top:10px">틀린 문항은 내일 복습에 다시 나옵니다.</p></section>` : '<p class="mute">모두 맞혔습니다. 며칠 뒤 복습에 다시 나옵니다.</p>'}
  <div class="foot"><a class="btn" href="${r.back}">${r.today ? '오늘 할 것으로' : '돌아가기'}</a></div>`);
  run = null; scrollTo(0, 0);
}
addEventListener('keydown', e => { if (run?.key && !e.ctrlKey && !e.metaKey && !e.altKey && /^[1-4]$/.test(e.key) && location.hash.startsWith('#/run')) run.key(+e.key - 1); });

// ── 연표 ──
let show = new Set(Object.keys(lanes)), coreOnly = false, hideW = false;
const LX = { ww: 0, jp: 1, it: 2, de: 3, es: 4, in: 5 };
const ALSO = { '삼국 동맹 결성': ['it', 'de'], '이탈리아, 연합국으로 참전': ['ww'], '카포레토 전투': ['ww'], '제1차 세계 대전 휴전': ['de'], '베르사유 조약': ['ww', 'jp', 'de'], '생제르맹 조약': ['ww'], '배상금 1,320억 금마르크 확정': ['ww'], '스팀슨 독트린': ['jp'], '돌푸스 암살과 국경 파병': ['de'], '스트레사 전선': ['it'], '영독 해군 협정': ['in'], '아비시니아 침공': ['in'], '호어-라발 밀약 폭로': ['it'], '런던 불간섭 위원회': ['es'], '로마-베를린 추축': ['de'], '방공 협정(독일·일본)': ['jp', 'de'], '게르니카 폭격': ['de'], '오스트리아 병합': ['it'], '뮌헨 회담': ['it', 'de'], '영국의 폴란드 지원 약속': ['de'], '강철 조약': ['it', 'de'], '독소 불가침 조약': ['de'], '삼국 동맹': ['jp', 'it', 'de'], '미국의 대일 석유 금수': ['jp'], '헐 노트': ['jp'] };
function timeline() {
  const ev = events.filter(e => show.has(e.l) && (!coreOnly || e.k)), x = l => 2 + LX[l] * 17; let y = 0;
  view(`<h1>연표</h1><div class="foot"><a class="btn" href="#/order/ev/mix">사건 순서 맞추기</a><a class="btn line" href="#/order">인과 사슬 ${chains.length}개</a></div>
  <div class="chips" style="margin-top:22px" role="group" aria-label="볼 단원">${Object.entries(lanes).map(([k, n]) => `<button class="chip" data-lane="${k}" data-l="${k}" aria-pressed="${show.has(k)}"><span class="dot"></span>${n}</button>`).join('')}</div>
  <div class="chips" style="margin-top:8px"><button class="chip" id="core" aria-pressed="${coreOnly}">핵심만</button><button class="chip" id="hw" aria-pressed="${hideW}">의미 가리기</button></div>
  <p class="mute small" style="margin-top:12px">가로선으로 이어진 빈 점은 그 사건에 함께 얽힌 나라입니다.</p>
  <div class="tl">${[...show].map(l => `<span class="rail" data-l="${l}" style="left:${x(l) + 5}px"></span>`).join('')}
  ${ev.map(e => { const al = (ALSO[e.t] || []).filter(l => show.has(l)), xs = [e.l, ...al].map(x), a = Math.min(...xs), b = Math.max(...xs); const h = e.y !== y ? `<h2>${y = e.y}</h2>` : '';
    return `${h}<article class="ev">${al.length ? `<span class="bar2" style="left:${a + 7}px;width:${b - a}px"></span>` : ''}${al.map(l => `<span class="pt also" data-l="${l}" style="left:${x(l)}px"></span>`).join('')}<span class="pt" data-l="${e.l}" style="left:${x(e.l)}px"></span><time>${e.mo}월${e.d ? ' ' + e.d + '일' : ''}</time><b>${esc(e.t)}</b> <span class="mute small">${lanes[e.l]}</span>${hideW ? `<p><button class="blank" data-l="${e.l}" aria-label="의미, 눌러서 보기">${esc(e.w)}</button></p>` : `<p>${esc(e.w)}</p>`}</article>`; }).join('')}</div>`);
  const re = f => (...a) => { f(...a); const y = scrollY; timeline(); scrollTo(0, y); };
  on('[data-lane]', re(b => { const k = b.dataset.lane; show.has(k) ? show.size > 1 && show.delete(k) : show.add(k); show = new Set(Object.keys(lanes).filter(l => show.has(l))); }));
  on('#core', re(() => coreOnly = !coreOnly)); on('#hw', re(() => hideW = !hideW)); on('.blank', b => b.classList.toggle('on'));
}
function orderHome() {
  view(`<h1>순서 맞추기</h1><section class="sec"><h2>인과 사슬</h2><p class="mute">원인과 결과를 이어 놓으면 연결의 이유가 나옵니다.</p><div class="list" style="margin-top:12px">${chains.map(c => `<a href="#/order/chain/${c.id}" data-l="${c.l}"><span class="n">${esc(c.t)}</span><small>${lanes[c.l]}, ${c.steps.length}단계</small>${st.done['g:' + c.id] ? '<span class="r">맞힌 적 있음</span>' : ''}</a>`).join('')}</div></section>
  <section class="sec"><h2>사건 다섯 개</h2><div class="chips">${[['mix', '모두 섞기'], ...Object.entries(lanes)].map(([k, n]) => `<a class="chip" href="#/order/ev/${k}"${k !== 'mix' ? ` data-l="${k}"` : ''}>${n}</a>`).join('')}</div></section>`);
}
function order(type, id) {
  const ch = type === 'chain' ? chains.find(c => c.id === id) : null;
  if (type && !ch && !(type === 'ev' && (id === 'mix' || lanes[id]))) return go('#/order'); if (!type) return orderHome();
  const ans = ch ? ch.steps.map(t => ({ t })) : pickEvents(events, id); let pool = shuffle(ans), put = [], res = null, tries = 0;
  if (pool.every((x, i) => x === ans[i])) pool = [...pool.slice(1), pool[0]];
  const draw = () => {
    const okAll = res && res.every(Boolean);
    view(`<div data-l="${ch ? ch.l : id === 'mix' ? 'in' : id}"><h1>${ch ? esc(ch.t) : '먼저 일어난 순서대로'}</h1><p class="mute">${ch ? '앞의 일이 뒤의 일을 부르도록 차례로 누르세요.' : '이른 사건부터 차례로 누르세요.'}</p>
    ${okAll ? (ch ? `<ol class="chain" style="margin-top:24px">${ch.steps.map((s, i) => `<li><b>${esc(s)}</b>${ch.why[i] ? `<p>${esc(ch.why[i])}</p>` : ''}</li>`).join('')}</ol>` : `<ol class="slots" style="margin-top:22px">${ans.map((e, i) => `<li class="slot on good"><b>${i + 1}</b><span>${esc(e.t)}<small>${ymd(e)}, ${lanes[e.l]}. ${esc(e.w)}</small></span></li>`).join('')}</ol>`)
      + `<div class="foot"><a class="btn" href="${st.plan?.game === type + '/' + id ? '#/' : '#/order'}">${st.plan?.game === type + '/' + id ? '오늘 할 것으로' : '다른 사슬 보기'}</a>${ch ? '' : '<button class="btn line" id="re">새로 한 판</button>'}</div>`
    : `<div class="slots" style="margin-top:22px">${ans.map((_, i) => put[i] ? `<button class="slot on${res ? res[i] ? ' good' : ' bad' : ''}" data-out="${i}" aria-label="${i + 1}번째: ${esc(put[i].t)}. 누르면 뺍니다"><b>${i + 1}</b><span>${esc(put[i].t)}${res && !res[i] ? '<small>자리가 다릅니다</small>' : ''}</span></button>` : `<div class="slot"><b>${i + 1}</b><span></span></div>`).join('')}</div>
    <div class="pool">${pool.filter(p => !put.includes(p)).map(p => `<button data-in="${pool.indexOf(p)}">${esc(p.t)}</button>`).join('')}</div>
    <div class="foot">${res ? '<button class="btn" id="retry">틀린 자리만 다시</button>' : `<button class="btn" id="chk"${put.filter(Boolean).length < ans.length ? ' disabled' : ''}>확인</button>`}${tries > 1 || (res && tries) ? '<button class="btn plain" id="see">정답 보기</button>' : ''}</div>`}</div>`);
    on('[data-in]', b => { const p = pool[+b.dataset.in], i = ans.findIndex((_, k) => !put[k]); put[i] = p; res = null; draw(); (($('[data-in]') || $('#chk')))?.focus({ preventScroll: true }); });
    on('[data-out]', b => { if (res?.[+b.dataset.out]) return; put[+b.dataset.out] = undefined; if (res) res = null; draw(); });
    on('#chk', () => { res = ans.map((a, i) => a === put[i]); tries++; if (res.every(Boolean)) win(true); draw(); });
    on('#retry', () => { put = put.map((p, i) => res[i] ? p : undefined); res = null; draw(); });
    on('#see', () => { res = ans.map(() => true); win(false); draw(); scrollTo(0, 0); });
    on('#re', () => order(type, id));
  };
  const win = ok => { log('g'); if (ch && ok) st.done['g:' + ch.id] = [{ d: today(), n: tries }]; const p = plan(); if (p.game === type + '/' + id) p.gd = true; save(); };
  draw();
}

// ── 시험 ──
function exam() {
  const list = (k, h, sub) => `<section class="sec"><h2>${h}</h2><p class="mute">${sub}</p><div class="list" style="margin-top:10px">${Object.entries(TASK).filter(([, t]) => t.kind === k).map(([id, t]) => `<a href="#/w/${id}"><span class="n">${esc(t.name)}</span><small>${lanes[t.l]}, ${t.min}분</small>${st.done[id] ? `<span class="r">${st.done[id].length}번 씀</span>` : ''}</a>`).join('')}</div></section>`;
  view(`<h1>시험</h1><div class="tablewrap" style="margin-top:18px"><table><thead><tr><th>시험</th><th>시간</th><th>비중</th><th>내용</th></tr></thead><tbody>
  <tr><td>Paper 1</td><td>1시간</td><td>30%</td><td>사료 4개, 문항 4개, 24점. 일본 또는 독일·이탈리아 사례 가운데 하나가 나옵니다.</td></tr>
  <tr><td>Paper 2</td><td>1시간 30분</td><td>45%</td><td>에세이 2편, 30점. <strong>서로 다른 주제</strong>에서 골라야 합니다. 제1차 세계 대전과 에스파냐 내전은 모두 주제 11 “20세기 전쟁의 원인과 결과”에 속하므로, 두 전쟁으로 두 편을 쓸 수는 없습니다.</td></tr></tbody></table></div>
  <p class="mute small" style="margin-top:10px">논제는 연습용으로 새로 만든 것이며 기출문제가 아닙니다. 시간은 배점에 맞춘 권장값입니다.</p>
  ${list('opcvl', '가치와 한계 (4점)', '기원, 목적, 내용을 가치와 한계 양쪽에 연결합니다.')}
  ${list('compare', '비교와 대조 (6점)', '한 문장 안에서 두 사료를 맞대어 씁니다. 배경지식은 넣지 않습니다.')}
  ${list('synth', '종합 서술 (9점)', '사료와 자신의 지식을 함께 써서 판단합니다.')}
  ${list('essay', 'Paper 2 에세이 개요', '서론, 본론, 반박, 재반박, 결론의 뼈대를 15분 안에 세웁니다.')}`);
}
const srcCard = (k, tag, open) => { const s = sources[k], o = orig[k]; return `<section class="src" data-l="${s.l}"><h3>${tag ? tag + '. ' : ''}${esc(s.t)}</h3>${o ? `<p class="orig">${esc(o)}</p><p class="mute small" style="margin-top:10px">${s.ref}</p>` : ''}
  <details${open && !o ? ' open' : ''}${o ? ' style="margin-top:12px"' : ''}><summary>${o ? '기원·목적·내용 요지' : '사료 요지'}</summary><dl style="margin-top:8px"><dt>기원</dt><dd>${esc(s.o)}</dd><dt>목적</dt><dd>${esc(s.p)}</dd><dt>내용</dt><dd>${esc(s.c)}</dd></dl></details>${o ? '' : `<p class="mute small" style="margin-top:10px">원문: ${s.ref}</p>`}</section>`; };
let tick = null;
function writeTask(id) {
  const t = TASK[id]; if (!t) return go('#/exam'); const x = t.x, dr = st.drafts[id] ||= {};
  const F = { opcvl: [['v', '가치', '기원·목적·내용 가운데 무엇 때문에 도움이 되는지'], ['l', '한계', '기원·목적·내용 가운데 무엇 때문에 조심해야 하는지']], compare: [['same', '비슷한 점', '“두 사료 모두 …”로 시작해 근거를 붙이세요'], ['diff', '다른 점', '“A는 …인 반면 B는 …”처럼 맞대세요']], synth: [['th', '판단', '논제에 대한 답 한두 문장'], ['pro', '근거', '사료 인용과 내 지식'], ['con', '반대쪽 근거와 재반박', ''], ['end', '결론', '']], essay: essaySteps }[t.kind];
  const q = t.kind === 'opcvl' ? `기원, 목적, 내용을 들어 “${x.topic}”을 연구하는 역사가에게 이 사료가 갖는 가치와 한계를 분석하세요.` : x.q;
  const head = t.kind === 'opcvl' ? srcCard(x.s, '', true) : t.kind === 'compare' ? `<div class="two">${srcCard(x.s[0], '사료 A', true)}${srcCard(x.s[1], '사료 B', true)}</div>` : t.kind === 'synth' ? `<details><summary>쓸 만한 사료 ${x.use.length}개 보기</summary><div class="stack" style="margin-top:12px">${x.use.map(k => srcCard(k, '', true)).join('')}</div></details>` : `<p><strong>${esc(x.cmd)}</strong> 문제입니다. ${esc(x.issue)}</p>`;
  view(`<div data-l="${t.l}"><p class="mute">${t.label}${t.kind === 'essay' ? '' : `, ${t.pt}점`}</p><h1 style="font-size:22px;line-height:1.5">${esc(q)}</h1>
  <div class="timer" style="margin:16px 0 18px"><output id="tm">${t.min}:00</output><button class="btn line" id="ts">시간 재기</button></div>
  <div class="stack">${t.kind === 'opcvl' ? `<details id="qa"><summary>원문을 펴고 이해 문항 먼저 풀기</summary><p style="margin:8px 0">${esc(x.qa)}</p><button class="btn line" id="qab">답 확인</button><ul class="bank" id="qal" hidden>${x.a3.map(a => `<li>${esc(a)}</li>`).join('')}</ul></details>` : ''}
  ${head}
  ${F.map(([k, n, h]) => `<div class="field"><label for="t-${k}">${n}</label>${h ? `<p class="mute small">${esc(h)}</p>` : ''}<textarea id="t-${k}" data-f="${k}">${esc(dr[k])}</textarea></div>`).join('')}
  <div class="row"><button class="btn" id="ck">다 썼으니 점검하기</button><span class="mute small" id="sv">쓰는 대로 저장됩니다. 종이에 써도 됩니다.</span></div></div>
  <div id="rv"></div></div>`);
  on('[data-f]', e => { dr[e.dataset.f] = e.value; save(); $('#sv').textContent = saveOk ? '저장했습니다.' : '저장하지 못했습니다. 글을 복사해 두세요.'; }, 'input');
  on('#qab', b => { $('#qal').hidden = false; b.remove(); });
  let left = t.min * 60;
  on('#ts', b => { if (tick) { clearInterval(tick); tick = null; b.textContent = '이어서'; return; } b.textContent = '멈춤'; tick = setInterval(() => { left--; const a = Math.abs(left); const o = $('#tm'); if (!o) { clearInterval(tick); tick = null; return; } o.textContent = `${left < 0 ? '+' : ''}${Math.floor(a / 60)}:${String(a % 60).padStart(2, '0')}`; if (left === 0) $('#sv').textContent = '시간이 다 되었습니다. 마무리하세요.'; }, 1000); });
  on('#ck', b => { b.hidden = true; if (tick) { clearInterval(tick); tick = null; $('#ts').textContent = '이어서'; } review(id, t); $('#rv').scrollIntoView(); });
}
function review(id, t) {
  const x = t.x, box = (s, i) => `<li><label><input type="checkbox" data-c="${i}"><span>${s}</span></label></li>`; let items, extra = '';
  if (t.kind === 'opcvl') items = [...x.v.map(([k, s]) => `<strong>가치, ${k}</strong> ${esc(s)}`), ...x.l.map(([k, s]) => `<strong>한계, ${k}</strong> ${esc(s)}`)];
  else if (t.kind === 'compare') items = [...x.same.map(s => `<strong>비슷한 점</strong> ${esc(s)}`), ...x.diff.map(s => `<strong>다른 점</strong> ${esc(s)}`)];
  else {
    items = (t.kind === 'essay' ? essayChecks : synthChecks).map(esc);
    const bank = t.kind === 'essay' ? x.bank : x.sides;
    extra = `<section class="sec bank"><h2>쓸 수 있는 근거</h2>${bank.map(([h, l]) => `<h3>${h}</h3><ul>${l.map(s => `<li>${esc(s)}</li>`).join('')}</ul>`).join('')}</section>
    <section class="sec"><h2>${t.kind === 'essay' ? '판단의 예' : '판단을 돕는 실마리'}</h2><p>${esc(x.frame || x.turn)}</p><p class="mute small" style="margin-top:8px">하나의 예일 뿐입니다. 다른 판단도 근거가 맞으면 좋은 답이 됩니다.</p></section>`;
  }
  $('#rv').innerHTML = `<section class="sec"><h2>${t.kind === 'opcvl' || t.kind === 'compare' ? '내 답에 있는 것을 표시하세요' : '내 글을 점검하세요'}</h2>${t.kind === 'opcvl' ? '<p class="mute">가치와 한계가 모두 있고, 기원·목적·내용이 고루 쓰였는지 보세요. 아래에 없는 내용도 근거가 맞으면 좋은 답입니다.</p>' : ''}
  <ul class="checks" style="margin-top:8px">${items.map(box).join('')}</ul></section>${extra}<div class="foot"><button class="btn" id="fin">점검 마치기</button></div>`;
  on('#fin', () => { const n = $$('#rv input:checked').length; (st.done[id] ||= []).push({ d: today(), n, of: items.length }); log('w'); const p = plan(); if (p.task === id) p.wd = true; save(); const from = p.task === id; $('.foot:last-child').innerHTML = `<p style="width:100%">${items.length}개 중 ${n}개를 표시했습니다. 쓴 글은 남아 있어 다시 고칠 수 있습니다.</p><a class="btn" href="${from ? '#/' : '#/exam'}">${from ? '오늘 할 것으로' : '목록으로'}</a>`; });
}

// ── 설정 ──
let installEv = null; addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEv = e; if (location.hash === '#/set') settings(); });
function settings(msg = {}) {
  const s = st.set, seg = (k, o) => `<div class="seg" role="group">${o.map(([v, n]) => `<button data-s="${k}" data-v="${v}" aria-pressed="${s[k] === v}">${n}</button>`).join('')}</div>`;
  const m = k => msg[k] ? `<p class="msg${msg.err ? ' err' : ''}" role="status">${esc(msg[k])}</p>` : '', no = Object.keys(orig).length;
  view(`<h1>설정</h1>
  <section class="sec"><h2>화면</h2>${seg('theme', [['auto', '기기 설정'], ['light', '라이트'], ['dark', '다크']])}</section>
  <section class="sec"><h2>복습 분량</h2><div class="stack">
  <label>하루 시간 <strong id="mv">${s.min}분</strong><input type="range" id="min" min="10" max="90" step="5" value="${s.min}"></label>
  <label>끝나는 날<input type="date" id="end" value="${s.end}"></label>
  <div><p style="margin-bottom:4px">가볍게 할 기간 <span class="mute small">(분량이 절반이 됩니다)</span></p><div class="dates"><input type="date" id="lf" value="${s.lf}" aria-label="가벼운 기간 시작"><input type="date" id="lt" value="${s.lt}" aria-label="가벼운 기간 끝"></div></div>
  <label>먼저 볼 단원<select id="focus"><option value="all">전체를 차례로</option>${U.map(u => `<option value="${u.id}"${s.focus === u.id ? ' selected' : ''}>${u.name}</option>`).join('')}</select></label></div></section>
  <section class="sec"><h2>사료 원문</h2><p>공개된 주소라서 수업 자료의 원문은 넣지 않았습니다. 원문 파일을 불러오면 이 기기에서만 시험 연습에 원문이 함께 보입니다.</p>
  <div class="foot"><label class="btn line">원문 파일 불러오기<input type="file" id="src" accept=".json,application/json" hidden></label>${no ? '<button class="btn plain" id="srcx">원문 지우기</button>' : ''}</div><p class="mute small" style="margin-top:8px">${no ? `지금 원문 ${no}개가 들어 있습니다.` : '아직 불러온 원문이 없습니다.'}</p>${m('src')}</section>
  <section class="sec"><h2>기록 옮기기</h2><p>기록은 이 기기의 브라우저에만 저장됩니다. 다른 기기에서 이어 하려면 파일로 옮기세요.</p>
  <div class="foot"><button class="btn line" id="ex">기록 내려받기</button><label class="btn line">기록 불러오기<input type="file" id="im" accept=".json,application/json" hidden></label><button class="btn plain" id="rs">기록 지우기</button></div><div id="rsq"></div>${m('bk')}</section>
  <section class="sec"><h2>앱으로 설치</h2>${installEv ? '<button class="btn" id="ins">설치하기</button>' : '<p>안드로이드와 PC는 크롬 메뉴에서 “앱 설치” 또는 “홈 화면에 추가”, 아이폰과 아이패드는 사파리 공유 버튼에서 “홈 화면에 추가”를 누르세요. 설치하면 인터넷 없이도 열립니다.</p>'}</section>
  <section class="sec small mute"><p>개인 학습용으로 만든 앱이며 IB와 관계가 없습니다. 노트와 문항은 교재와 수업 자료를 바탕으로 새로 썼습니다. 수업 내용과 다르면 교재를 따르세요.</p></section>`);
  const put = (k, v) => { s[k] = v; save(); };
  on('[data-s]', b => { put(b.dataset.s, b.dataset.v); theme(); settings(); $(`[data-s][data-v="${b.dataset.v}"]`).focus(); });
  on('#min', e => { put('min', +e.value); $('#mv').textContent = e.value + '분'; }, 'input');
  on('#end', e => e.value && put('end', e.value), 'change'); on('#lf', e => put('lf', e.value), 'change'); on('#lt', e => put('lt', e.value), 'change'); on('#focus', e => put('focus', e.value), 'change');
  const file = (sel, f) => on(sel, async e => { const x = e.files[0]; if (!x) return; try { f(JSON.parse(await x.text())); } catch { settings({ [sel === '#src' ? 'src' : 'bk']: '이 앱에서 쓰는 파일이 아닙니다. 다른 파일을 고르세요.', err: 1 }); } }, 'change');
  file('#src', j => { if (j.format !== 'hsl-sources' || !j.texts) throw 0; const o = {}; for (const k in j.texts) if (sources[k] && typeof j.texts[k] === 'string') o[k] = j.texts[k]; if (!Object.keys(o).length) throw 0; orig = o; write(SKEY, orig); settings({ src: `원문 ${Object.keys(o).length}개를 불러왔습니다.` }); });
  on('#srcx', () => { orig = {}; localStorage.removeItem(SKEY); settings({ src: '원문을 지웠습니다.' }); });
  on('#ex', () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ format: 'hsl-backup', at: new Date().toISOString(), data: st })], { type: 'application/json' })); a.download = `역사복습_기록_${today()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); });
  file('#im', j => { if (j.format !== 'hsl-backup' || j.data?.v !== 1 || typeof j.data.prog !== 'object') throw 0; st = { ...base, ...j.data, set: { ...base.set, ...j.data.set } }; save(); theme(); settings({ bk: `기록을 불러왔습니다. 푼 문항 ${Object.keys(st.prog).length}개입니다.` }); });
  on('#rs', () => { $('#rsq').innerHTML = '<div class="fb no"><p>퀴즈 기록과 쓴 글이 모두 사라지고 되돌릴 수 없습니다.</p><div class="foot"><button class="btn" id="yes">기록 지우기</button><button class="btn line" id="nope">그만두기</button></div></div>'; on('#nope', () => $('#rsq').innerHTML = ''); on('#yes', () => { const keep = st.set; st = structuredClone(base); st.set = { ...keep, start: today() }; save(); settings({ bk: '기록을 지웠습니다.' }); }); });
  on('#ins', async () => { const e = installEv; installEv = null; await e.prompt(); settings(); });
}
function theme() { const t = st.set.theme; if (t === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t; document.querySelector('meta[name=theme-color]').content = getComputedStyle(document.documentElement).getPropertyValue('--sea').trim(); }

// ── 이동 ──
function route() {
  const [p = '', a, b] = location.hash.replace(/^#\/?/, '').split('/'); if (tick) { clearInterval(tick); tick = null; }
  if (p !== 'run') run = null; drawTabs(p);
  ({ '': home, note: () => notes(a), quiz: quizHome, run: () => quizRun(a, b), time: timeline, order: () => order(a, b), exam, w: () => writeTask(a), set: () => settings() }[p] || home)();
  if (p === 'time' || p === 'exam' || p === 'w') main.className = p === 'w' ? 'wide' : main.className;
  scrollTo(0, 0);
}
addEventListener('hashchange', () => { route(); main.focus({ preventScroll: true }); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && !location.hash.replace(/^#\/?/, '') && st.plan?.d !== today()) route(); });
theme(); matchMedia('(prefers-color-scheme:dark)').addEventListener('change', theme); route();
if ('serviceWorker' in navigator && location.protocol === 'https:' || location.hostname === '127.0.0.1') navigator.serviceWorker?.register('./sw.js').catch(() => { });
