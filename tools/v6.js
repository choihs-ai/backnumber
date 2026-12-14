// v0.6 커리어 전체를 지도 칸 단위로 돌려 본다: node tools/v6.js 60 smart
const { SIM, D, makeIO, playSeasonRow } = require('./load');
const N = +process.argv[2] || 40, mode = process.argv[3] || 'smart';
function smartOffer(G, o) {
  const ok = o.map((x, i) => [x, i]).filter(([x]) => x.kind !== 'retire' && x.club);
  const good = ok.filter(([x]) => (x.role && x.role !== '로테이션') || x.kind === 'loan');
  const pool = good.length ? good : ok;
  if (!pool.length) return 0;
  let b = pool[0][1], bs = -1e9;
  pool.forEach(([x, i]) => { const s = SIM.club(x.club).rep + (x.role === '핵심' ? 6 : 0) + (x.kind === 'univ' && SIM.ovr(G.p) < 56 ? 50 : 0); if (s > bs) { bs = s; b = i; } });
  return b;
}
const BIG5 = ['epl', 'liga', 'seriea', 'bund', 'ligue1'];
(async () => {
  const out = [];
  for (let i = 0; i < N; i++) {
    const pos = ['FW', 'MF', 'DF', 'GK'][i % 4];
    const G = SIM.newGame({ name: '테스트', pos, seed: 1000 + i * 77 });
    const io = makeIO(G, { beat: mode === 'smart' ? 'smart' : 'random', rollouts: 4, mini: mode === 'smart' ? 'human' : 'random', shop: mode === 'smart' ? 'smart' : 'random', camp: mode === 'smart' ? 'smart' : 'random', points: mode === 'smart' ? 'smart' : 'random', cards: mode === 'smart' ? 'smart' : 'random', offer: smartOffer });
    let peak = 0, big5 = false, guard = 0, rows = 0, scenes = 0, boss = 0, bossWon = 0;
    while (G.phase !== 'retired' && guard++ < 400) {
      const wasWeek = G.phase === 'week';
      await playSeasonRow(G, io, mode === 'smart' ? 'smart' : 'random');
      if (wasWeek) rows++;
      peak = Math.max(peak, SIM.ovr(G.p));
      if (G.p.club && BIG5.includes(SIM.club(G.p.club).league) && G.season.starts >= 10) big5 = true;
    }
    const p = G.p;
    const ballon = p.ballon.length ? Math.min(...p.ballon.map((b) => b.rank)) : 99;
    out.push({ pos, peak, lv: p.lv, cards: Object.keys(p.cards || {}).length, money: p.earned || 0, big5, ballon, rows, age: p.age });
  }
  const avg = (k) => (out.reduce((a, o) => a + o[k], 0) / out.length).toFixed(1);
  console.log(`${mode} ${N}판 | 최고 OVR ${avg('peak')} | 레벨 ${avg('lv')} | 카드 ${avg('cards')}종 | 칸 ${avg('rows')} | 은퇴 ${avg('age')}세 | 빅5 주전 ${Math.round(out.filter((o) => o.big5).length / N * 100)}% | 발롱 30위 ${Math.round(out.filter((o) => o.ballon <= 30).length / N * 100)}% 1위 ${Math.round(out.filter((o) => o.ballon === 1).length / N * 100)}% | 번 돈 ${SIM.fmtMoney(+avg('money'))}`);
  ['FW', 'MF', 'DF', 'GK'].forEach((pos) => { const o = out.filter((x) => x.pos === pos); console.log(' ', pos, 'OVR', (o.reduce((a, x) => a + x.peak, 0) / o.length).toFixed(1), '레벨', (o.reduce((a, x) => a + x.lv, 0) / o.length).toFixed(1)); });
})().catch((e) => { console.error(e); process.exit(1); });
