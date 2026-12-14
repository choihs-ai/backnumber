// 테스트 도구 공통: 시뮬레이션 파일을 읽고, 화면 대신 대답해 주는 봇을 만든다.
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const FILES = ['data/clubs.js', 'data/names.js', 'data/events.js', 'data/events2.js', 'js/sim/core.js', 'js/sim/match.js', 'js/sim/chains.js', 'js/sim/season.js', 'js/sim/events.js', 'js/sim/legacy.js', 'js/sim/cards.js', 'js/sim/map.js'];
FILES.forEach((f) => vm.runInThisContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), { filename: f }));
const SIM = globalThis.SIM, D = globalThis.DATA;

const clone = (x) => JSON.parse(JSON.stringify(x));
const gaussOf = (G) => SIM.gauss(G);

// 사람 수준의 미니게임 입력
function humanTiming(G, skill = 0.2) { return Math.max(0, 1 - Math.abs(gaussOf(G) * skill)); }
function randomTiming(G) { return SIM.rnd(G); }
function humanAim(G, spec) {
  if (spec.type === 'chip') return 1;
  if (spec.gkOut) return SIM.pick(G, [6, 8, 3, 5]);
  return SIM.weighted(G, [0, 1, 2, 3, 4, 5, 6, 7, 8], (z) => [0.6, 0.2, 0.6, 0.8, 0.2, 0.8, 1.6, 0.3, 1.6][z]);
}
function humanDive(G, spec) {
  const b = spec.bias || [1, 0.6, 1, 0.8, 0.25, 0.8, 1.2, 0.6, 1.2];
  if (SIM.chance(G, 0.5)) return b.indexOf(Math.max(...b));
  return SIM.weighted(G, [0, 1, 2, 3, 4, 5, 6, 7, 8], (z) => b[z]);
}
function miniInput(G, kind, spec, human) {
  if (kind === 'shot') return { aim: human ? humanAim(G, spec) : Math.floor(SIM.rnd(G) * 9), timing: human ? humanTiming(G) : randomTiming(G) };
  if (kind === 'dive') return { zone: human ? humanDive(G, spec) : Math.floor(SIM.rnd(G) * 9), timing: human ? humanTiming(G) : randomTiming(G) };
  return { timing: human ? humanTiming(G) : randomTiming(G) };
}

// 한 장면을 끝까지 굴려서 득실을 본다 (이후 선택은 무작위, 미니게임은 사람 수준)
function rollout(G, c, id, k, depth = 0) {
  const b = SIM.chanceBeat(G, c, id);
  const r = b.options[Math.min(k, b.options.length - 1)].go(G, c);
  let end;
  if (r.to === 'shot' || r.to === 'dive' || r.to === 'tackle') end = SIM.chanceMini(G, r, miniInput(G, r.to, r, true)).end;
  else if (r.to === 'end' || depth > 3) end = r.to === 'end' ? r : { ok: true, small: true };
  else return rollout(G, c, r.to, Math.floor(SIM.rnd(G) * 4), depth + 1);
  const res = { gm: 0, go: 0, goals: 0, assists: 0, saves: 0, ratingAdj: 0, sceneN: 0, sceneOk: 0 };
  const v = SIM.chanceApply(G, res, end, null);
  return v + res.ratingAdj * 0.3;
}

// 선택 방식: random(아무거나), first(늘 첫 번째), smart(몇 번 굴려 보고 기대값이 큰 쪽)
function makeIO(G0, opts = {}) {
  let G = G0;
  const beatMode = opts.beat || 'smart';
  const human = opts.mini !== 'random';
  let lastBeat = null;
  return {
    async ask(t, d) {
      if (t === 'beat') {
        lastBeat = d;
        const n = d.beat.options.length;
        if (beatMode === 'random') return Math.floor(SIM.rnd(G) * n);
        if (beatMode === 'first') return 0;
        // smart: 상태를 복사해서 선택지마다 굴려 본다 (진짜 게임 난수는 건드리지 않는다)
        let best = 0, bv = -1e9;
        for (let k = 0; k < n; k++) {
          let sum = 0;
          for (let i = 0; i < (opts.rollouts || 10); i++) {
            const G2 = { rng: (G.rng + 7919 * (i + 1) + k) | 0, season: G.season, p: Object.assign({}, G.p, { attrs: Object.assign({}, G.p.attrs), flags: Object.assign({}, G.p.flags) }) };
            const c2 = clone(d.ctx || {});
            sum += rollout(G2, Object.assign({ fx: d.fx, opp: d.fx.oppStr, atk: d.fx.oppStr + 2, flags: {} }, c2), d.id, k);
          }
          if (sum > bv) { bv = sum; best = k; }
        }
        return best;
      }
      if (t === 'shot' || t === 'dive' || t === 'tackle') return miniInput(G, t, d.spec, human);
      if (t === 'event' || t === 'negotiate') return Math.floor(SIM.rnd(G) * d.choices.length);
      if (t === 'offers') return opts.offer ? opts.offer(G, d.offers, d) : Math.floor(SIM.rnd(G) * d.offers.length);
      if (t === 'choice') return opts.choice ? opts.choice(G, d) : Math.floor(SIM.rnd(G) * d.choices.length);
      // v0.6
      if (t === 'cardPick') {
        if (!d.choices.length) return -1;
        const rank = (id) => ({ c: 1, r: 2, l: 3 })[SIM.card(id).rar] + (G.p.cards[id] ? 0.5 : 0);
        const i = opts.cards === 'random' ? Math.floor(SIM.rnd(G) * d.choices.length) : d.choices.indexOf(d.choices.slice().sort((a, b) => rank(b) - rank(a))[0]);
        setTimeout(() => {}, 0);
        G.__equip = true;
        return i;
      }
      if (t === 'points') {
        if (opts.points === 'random') return SIM.pick(G, SIM.attrKeys(G.p));
        const keys = SIM.mainAttrs(G.p.pos).filter((k) => SIM.attrKeys(G.p).includes(k));
        return keys.find((k) => G.p.attrs[k] < G.p.pot + 4) || keys[0];
      }
      if (t === 'campPick') return opts.camp === 'random' ? SIM.pick(G, SIM.attrKeys(G.p)) : SIM.mainAttrs(G.p.pos)[SIM.rnd(G) < 0.6 ? 0 : 1];
      if (t === 'camp') return opts.camp === 'random' ? SIM.rnd(G) : Math.min(1, Math.max(0, 0.7 + SIM.gauss(G) * 0.15));
      if (t === 'shop') {
        if (opts.shop === 'none') return null;
        for (let k = 0; k < 3; k++) {
          const items = SIM.shopItems(G).filter((x) => !x.off && x.price <= G.p.money);
          const pref = opts.shop === 'random' ? SIM.pick(G, items.concat([null])) : ['trainer', 'rare', 'pack', 'upgrade', 'physio'].map((key) => items.find((x) => x.key === key)).find(Boolean);
          if (!pref) break;
          await SIM.buy(G, pref.key, this);
        }
        SIM.autoEquip(G.p);
        return null;
      }
      return 0;
    },
    async show(t) { if (t === 'levelUp' || t === 'unlock') SIM.autoEquip(G.p); },
    rebind(g) { G = g; },
  };
}

// 지도 칸 고르기. smart: 캠프·강적·에이전트를 좋아하고 지치면 휴식
function pickNode(G, mode = 'smart') {
  const S = G.season, row = S.map.at + 1;
  const cols = S.map.rows[row].map((t, i) => i).filter((i) => SIM.reachable(S.map, row, i));
  if (mode === 'random') return SIM.pick(G, cols);
  if (mode === 'match') return cols.find((i) => S.map.rows[row][i] === 'match') ?? cols[0];
  const p = G.p;
  const score = (t) => ({ camp: 3, elite: 2.6, shop: p.money > SIM.rowPay(G) * 3 ? 2.8 : 0.5, match: 1.5, event: 1.2, rest: p.fatigue > 55 || p.injury ? 4 : 0.2, boss: 9 })[t];
  return cols.sort((a, b) => score(S.map.rows[row][b]) - score(S.map.rows[row][a]))[0];
}
async function playSeasonRow(G, io, mode) {
  if (G.phase === 'week') {
    const col = pickNode(G, mode);
    await SIM.runNode(G, col, io);
    SIM.autoEquip(G.p);
  } else await SIM.endSeason(G, io);
}

module.exports = { SIM, D, makeIO, clone, miniInput, rollout, pickNode, playSeasonRow };
