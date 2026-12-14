// v0.6 시즌 지도, 경험치·레벨, 돈·상점, 훈련 캠프, 보스전, 아들 모드.
// 한 시즌 = 4층. 1~3층은 칸 3개, 4층은 보스. 한 층 = 3주.
(function (root) {
  const SIM = root.SIM;
  const D = root.DATA;
  const { ri, pick, chance, clamp, gauss } = SIM;

  SIM.NODE = {
    match: { name: '경기', desc: '기본 훈련으로 3주. 경험치 +10%', action: 'train' },
    camp: { name: '훈련 캠프', desc: '능력치 하나를 골라 집중 훈련. 미니게임 점수만큼 더 큰다', action: 'focus' },
    rest: { name: '휴식', desc: '피로를 크게 풀고 부상이 두 배로 낫는다', action: 'recovery' },
    event: { name: '이벤트', desc: '무슨 일이 생긴다', action: 'train' },
    shop: { name: '에이전트', desc: '돈으로 카드·트레이너·물리치료사를 산다', action: 'train' },
    elite: { name: '강적', desc: '강팀과 큰 경기. 이기면 카드 3장 중 1장', action: 'train' },
    boss: { name: '보스전', desc: '시즌 마지막 큰 경기. 체력 3칸을 다 깎으면 이긴다', action: 'train' },
  };
  const ROWS = 4, PER = 3;
  SIM.ROW_WEEKS = 3;

  SIM.makeMap = function (G) {
    const w = { match: 3, camp: 2.2, rest: 1.1, event: 1.6, shop: 1.2, elite: 1.3 };
    const rows = [];
    for (let r = 0; r < ROWS - 1; r++) {
      const row = [];
      while (row.length < PER) {
        const t = SIM.weighted(G, Object.keys(w).filter((k) => !row.includes(k)), (k) => w[k] * (r === 0 && k === 'rest' ? 0.3 : 1));
        row.push(t);
      }
      rows.push(row);
    }
    // 에이전트와 강적은 시즌에 적어도 하나씩
    ['shop', 'elite'].forEach((need) => {
      if (rows.some((row) => row.includes(need))) return;
      const r = ri(G, 0, ROWS - 2);
      const i = rows[r].findIndex((t) => t !== 'shop' && t !== 'elite');
      rows[r][i] = need;
    });
    rows.push(['boss']);
    return { rows, at: -1, col: null, path: [] };
  };
  SIM.reachable = function (map, row, col) {
    if (row === ROWS - 1) return true;
    if (map.at < 0 || map.col === null) return true;
    if (map.rows[map.at].length === 1) return true;
    return Math.abs(col - map.col) <= 1;
  };

  // ── 경험치와 레벨
  SIM.xpNeed = (lv) => 60 + 30 * lv;
  SIM.gainXp = function (G, n) {
    const p = G.p;
    SIM.ensureCards(p);
    p.xp += Math.round(n * (1 + SIM.cardFx(G, 'xp')) * (G.season && G.season.node === 'match' ? 1.1 : 1));
  };
  SIM.matchXp = function (G, res) {
    if (!res.mins) return 0;
    const p = G.p;
    let x = 4 + Math.max(0, (res.rating || 6) - 6) * 8 + res.goals * 6 + res.assists * 4 + res.sceneOk * 10;
    if ((p.pos === 'GK' || p.pos === 'DF') && res.role === 'start' && res.go === 0) x += 5;
    if (res.fx.important) x += 8;
    if (res.fx.intl) x += 3;
    return x;
  };
  // 레벨업을 처리한다. 포인트는 화면에서 찍는다 (io.ask('levelUp'))
  SIM.checkLevel = async function (G, io) {
    const p = G.p;
    while (p.xp >= SIM.xpNeed(p.lv)) {
      p.xp -= SIM.xpNeed(p.lv);
      p.lv++;
      p.pts = (p.pts || 0) + 1;
      const slotUp = p.lv === 8 || p.lv === 18;
      await io.show('levelUp', { lv: p.lv, slotUp });
      if (p.lv % 5 === 0) await SIM.offerCards(G, io, { title: `레벨 ${p.lv} 보상`, n: 3 });
    }
    while (p.pts > 0) {
      const k = await io.ask('points', { pts: p.pts });
      if (!k || !SIM.attrKeys(p).includes(k)) break;
      SIM.spendPoint(G, k);
    }
  };
  // 포인트 하나 = 능력치 +1.2. 잠재력을 크게 넘은 능력치는 절반만 오른다
  SIM.spendPoint = function (G, k) {
    const p = G.p;
    if (!p.pts) return;
    p.pts--;
    const over = p.attrs[k] - (p.pot + 4);
    SIM.addAttr(p, k, over > 0 ? 0.4 : 1);
  };

  // 한계 돌파: 잘 싸운 만큼 잠재력이 조금씩 오른다 (평생 +3까지)
  SIM.breakLimit = function (G, n) {
    const p = G.p;
    if (p.pot0 === undefined) p.pot0 = p.pot;
    const room = p.pot0 + 3 - p.pot;
    if (room <= 0) return 0;
    const add = Math.min(room, n);
    p.pot += add;
    p.potUp = (p.potUp || 0) + add;
    return add;
  };

  // ── 카드 보상
  SIM.offerCards = async function (G, io, o) {
    const choices = SIM.cardChoices(G, o.n || 3, o.minRar);
    if (!choices.length) return null;
    const i = await io.ask('cardPick', { title: o.title, choices, skip: !!o.skip });
    if (i === null || i === undefined || i < 0 || !choices[i]) return null;
    const got = SIM.gainCard(G, choices[i]);
    return got;
  };

  // ── 돈
  // 주급(만 원). 학교·대학은 용돈과 장학금
  SIM.wage = function (G) {
    const p = G.p, club = SIM.club(p.club), lg = D.LEAGUES[club.league];
    if (p.military) return 15;
    if (club.league === 'school') return 3;
    if (club.league === 'univ') return 6;
    const lvMul = 0.4 + lg.level * 4;
    return Math.round(120 * Math.exp((SIM.ovr(p) - 55) / 7) * lvMul / 10) * 10 || 10;
  };
  SIM.rowPay = (G) => SIM.wage(G) * SIM.ROW_WEEKS;
  SIM.fmtMoney = function (n) {
    n = Math.round(n);
    if (n >= 10000) { const e = Math.floor(n / 10000), r = Math.round((n % 10000) / 1000) * 1000; return `${e}억${r ? ` ${r.toLocaleString()}만` : ''}`; }
    return `${n.toLocaleString()}만`;
  };
  SIM.payRow = function (G, results) {
    const p = G.p;
    const goals = results.filter((r) => !r.fx.intl).reduce((a, r) => a + r.goals + r.assists * 0.5, 0);
    const base = SIM.rowPay(G);
    const bonus = SIM.isPro(G) ? goals * SIM.wage(G) * 0.15 : 0;
    const pay = Math.round((base + bonus) * (1 + SIM.cardFx(G, 'money')));
    p.money = (p.money || 0) + pay;
    p.earned = (p.earned || 0) + pay;
    return pay;
  };

  // ── 상점
  SIM.shopItems = function (G) {
    const p = G.p, R = Math.max(9, SIM.rowPay(G));
    const S = G.season;
    const owned = Object.keys(p.cards || {}).filter((id) => p.cards[id] < 2);
    const items = [
      { key: 'pack', name: '카드 스카우트', desc: '카드 3장 중 1장', price: 3 * R },
      { key: 'rare', name: '특급 스카우트', desc: '희귀 이상 카드 3장 중 1장', price: 6 * R },
      { key: 'trainer', name: '개인 트레이너', desc: '이번 시즌 남은 기간 성장 +15%', price: 4 * R, off: S.trainer },
      { key: 'physio', name: '물리치료사', desc: '이번 시즌 부상 위험 -40%, 지금 부상 2주 단축', price: 3 * R, off: S.physio },
      { key: 'drink', name: '회복 음료', desc: '피로 -25', price: Math.round(0.8 * R) },
      { key: 'upgrade', name: '카드 강화', desc: '가진 카드 하나를 2레벨로 (효과 1.5배)', price: 5 * R, off: !owned.length },
    ];
    if (SIM.isPro(G)) items.push({ key: 'agent', name: '에이전트 계약', desc: '다음 이적 시장에 제안 +1, 몸값 +10%', price: 4 * R, off: p.flags.agentPaid });
    return items;
  };
  SIM.buy = async function (G, key, io) {
    const p = G.p, S = G.season;
    const it = SIM.shopItems(G).find((x) => x.key === key);
    if (!it || it.off || p.money < it.price) return false;
    p.money -= it.price;
    if (key === 'pack') await SIM.offerCards(G, io, { title: '카드 스카우트', n: 3 });
    if (key === 'rare') await SIM.offerCards(G, io, { title: '특급 스카우트', n: 3, minRar: 'r' });
    if (key === 'trainer') S.trainer = true;
    if (key === 'physio') { S.physio = true; p.injury = Math.max(0, p.injury - 2); }
    if (key === 'drink') p.fatigue = clamp(p.fatigue - 25, 0, 100);
    if (key === 'agent') p.flags.agentPaid = true;
    if (key === 'upgrade') {
      const ids = Object.keys(p.cards).filter((id) => p.cards[id] < 2);
      const i = await io.ask('cardPick', { title: '강화할 카드', choices: ids, skip: true, upgrade: true });
      if (i === null || i === undefined || i < 0 || !ids[i]) { p.money += it.price; return false; }
      p.cards[ids[i]] = 2;
    }
    return true;
  };

  // ── 보스
  SIM.bossFor = function (G) {
    const p = G.p, club = SIM.club(G.season.club);
    if (club.league === 'school' && p.rival && !p.rival.retired && p.rival.club !== club.id && SIM.club(p.rival.club).league === 'school')
      return { id: p.rival.club, name: SIM.club(p.rival.club).name, who: `라이벌 ${p.rival.name}의 팀`, str: Math.max(SIM.club(p.rival.club).str, club.str + 2) };
    const pool = Object.values(D.CLUBS).filter((c) => c.league === club.league && c.id !== club.id);
    if (!pool.length) return null;
    const top = pool.slice().sort((a, b) => b.str - a.str)[0];
    return { id: top.id, name: top.name, who: '리그 최강', str: Math.max(top.str, club.str + 2) };
  };
  SIM.BOSS_PATTERNS = [
    { key: 'press', name: '전방 압박', desc: '판정 폭 -2' },
    { key: 'block', name: '밀집 수비', desc: '상대 전력 +3' },
    { key: 'counter', name: '역습', desc: '이번 장면은 수비' },
    { key: 'star', name: '에이스 출격', desc: '상대 에이스가 나선다. 판정 폭 -1, 상대 전력 +2' },
  ];

  // ── 훈련 캠프 점수 → 성장 배율
  SIM.campMul = (score) => 0.7 + 1.3 * clamp(score, 0, 1);

  // ── 칸 하나 진행
  // io.tick()은 주마다 저장할 때 쓴다
  SIM.runNode = async function (G, col, io) {
    const p = G.p, S = G.season;
    SIM.ensureCards(p);
    const row = S.map.at + 1;
    const type = S.map.rows[row][col];
    S.map.at = row; S.map.col = col; S.map.path.push(col);
    S.node = type;
    const info = { type, row, from: G.week, results: [], ovr: SIM.ovr(p), attrs: Object.assign({}, p.attrs), lv: p.lv, money: p.money, club: p.club, year: G.year };
    let action = SIM.NODE[type].action, focusKey = null;
    if (type === 'shop') await io.ask('shop', {});
    if (type === 'camp') {
      if (p.injury > 0) action = 'recovery';
      else {
        focusKey = await io.ask('campPick', {});
        if (!SIM.attrKeys(p).includes(focusKey)) focusKey = SIM.mainAttrs(p.pos)[0];
        const score = await io.ask('camp', { key: focusKey });
        S.campMul = SIM.campMul(score);
        info.camp = { key: focusKey, score };
        if (score >= 0.85) info.camp.limit = SIM.breakLimit(G, 0.1);
      }
    }
    if (type === 'rest') p.fatigue = clamp(p.fatigue - 15, 0, 100);
    if (type === 'event') S.forceEvent = 1;
    if (type === 'elite') S.eliteLeft = 1;
    if (type === 'boss') S.bossLeft = 1;
    const end = Math.min(SIM.WEEKS, G.week + SIM.ROW_WEEKS - 1);
    const year = G.year;
    S.rowResults = info.results;
    while (G.phase === 'week' && G.week <= end && G.year === year) {
      const heavy = ['train', 'focus', 'special', 'setpiece'].includes(action);
      const a = heavy && p.fatigue >= 68 ? 'recovery' : action;
      await SIM.playWeek(G, a, io, focusKey);
      if (io.tick) io.tick();
    }
    S.campMul = null;
    S.forceEvent = 0;
    S.rowResults = null;
    info.to = Math.min(G.week - 1, SIM.WEEKS);
    info.pay = SIM.payRow(G, info.results);
    SIM.gainXp(G, 10);
    // 강적·보스 보상
    const elite = info.results.find((r) => r.fx.tag === '강적' && r.mins > 0);
    if (elite) {
      info.elite = { won: elite.gm > elite.go || elite.pens === 'W', opp: elite.fx.opp };
      if (info.elite.won) { SIM.gainXp(G, 40); info.limit = SIM.breakLimit(G, 0.15); info.reward = await SIM.offerCards(G, io, { title: `${elite.fx.opp}전 승리 보상` }); }
    }
    const boss = info.results.find((r) => r.fx.boss);
    if (boss) {
      info.boss = { won: boss.gm > boss.go || boss.pens === 'W', opp: boss.fx.opp, hp: boss.fx.boss.hp };
      if (info.boss.won) { SIM.gainXp(G, 120); info.limit = SIM.breakLimit(G, 0.3); p.money += Math.round(SIM.rowPay(G) * 0.5); info.reward = await SIM.offerCards(G, io, { title: '보스 격파 보상', minRar: 'r' }); }
      else SIM.gainXp(G, 40);
    }
    await SIM.checkLevel(G, io);
    return info;
  };

  // ── 아들 모드: 아버지 기록에서 시작 보너스
  SIM.sonBonus = (hallEntry) => clamp(Math.round(((hallEntry.peak || 70) - 68) / 4), 2, 6);
})(typeof window !== 'undefined' ? window : globalThis);
