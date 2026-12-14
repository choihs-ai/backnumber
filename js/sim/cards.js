// 스킬 카드. 장착한 카드의 효과를 숫자 하나로 모아 주는 SIM.cardFx가 엔진 곳곳의 고리다.
(function (root) {
  const SIM = root.SIM;
  const { pick, chance, clamp } = SIM;

  // fx 키
  // wShot·wDive·wTackle·wAll: 미니게임 판정 폭 (+0.04 = 꽤 큼)
  // shotTypes·shotDist·diveDist: 슛·다이빙 판정 폭이 붙는 조건
  // wBoss·bossDmg: 보스·결승 장면 판정 폭, 장면 성공 때 보스 피해 추가
  // liveSpd·liveRes·livePass·liveRange·liveNut·liveRead: 하이라이트 속도, 볼 지키기, 패스 끊김 반경 감소, 슛 가능 거리, 첫 태클 무효, 수비 가로채기
  // grow·growKeys·growYoung·growOld: 성장 배율 (+0.1 = 10%)
  // rate·rateBig·inj·fat·decline·pop·money·xp·offer·trust·team·calm·awaken·shootout·mate·sp
  const CARDS = [
    // 슛
    { id: 'poacher', name: '골 냄새', tag: '슛', rar: 'c', mark: 'eye', fx: { wShot: 0.03, shotDist: 'near', liveRange: 4 }, desc: '박스 안 슛 판정 +3. 슛 가능 거리 조금 늘어남' },
    { id: 'power', name: '대포알', tag: '슛', rar: 'c', mark: 'flame', fx: { wShot: 0.04, shotTypes: ['power', 'volley'] }, desc: '강슛·발리 판정 +4' },
    { id: 'header', name: '제공권', tag: '슛', rar: 'c', mark: 'plus', fx: { wShot: 0.05, shotTypes: ['header'], growKeys: { keys: ['phy'], m: 0.1 } }, desc: '헤더 판정 +5. 피지컬 성장 +10%' },
    { id: 'finesse', name: '감아차기 장인', tag: '슛', rar: 'r', mark: 'curve', fx: { wShot: 0.045, shotTypes: ['placed', 'free'], sp: 0.2 }, desc: '감아차기·프리킥 판정 +4.5. 세트피스 성장 +20%' },
    { id: 'chip', name: '칩샷', tag: '슛', rar: 'r', mark: 'curve', fx: { wShot: 0.06, shotTypes: ['chip'] }, desc: '칩슛 판정 +6' },
    { id: 'pk', name: '강심장', tag: '슛', rar: 'r', mark: 'clock', fx: { wShot: 0.06, shotTypes: ['pk'] }, desc: '페널티킥 판정 +6' },
    { id: 'sniper', name: '저격수', tag: '슛', rar: 'l', mark: 'eye', fx: { wShot: 0.05, shotDist: 'far', liveRange: 10 }, desc: '먼 거리 슛 판정 +5. 하이라이트에서 더 멀리서 찰 수 있다' },
    { id: 'clutch', name: '해결사', tag: '슛', rar: 'l', mark: 'crown', fx: { wBoss: 0.04, bossDmg: 1 }, desc: '보스·결승 장면 판정 +4. 장면 성공 때 보스 피해 +1' },
    // 패스
    { id: 'metronome', name: '메트로놈', tag: '패스', rar: 'c', mark: 'clock', fx: { growKeys: { keys: ['pas', 'kic'], m: 0.15 }, livePass: 0.1 }, desc: '패스 성장 +15%. 패스가 조금 덜 끊긴다' },
    { id: 'cross', name: '택배 크로스', tag: '패스', rar: 'c', mark: 'curve', fx: { livePass: 0.15, mate: 0.05 }, desc: '패스가 덜 끊긴다. 동료 마무리 확률 +5%' },
    { id: 'vision', name: '시야', tag: '패스', rar: 'r', mark: 'eye', fx: { livePass: 0.3 }, desc: '패스 끊김 반경 -30%' },
    { id: 'through', name: '킬패스', tag: '패스', rar: 'r', mark: 'bolt', fx: { livePass: 0.15, mate: 0.12 }, desc: '동료 마무리 확률 +12%. 도움이 늘어난다' },
    { id: 'maestro', name: '지휘자', tag: '패스', rar: 'l', mark: 'crown', fx: { livePass: 0.4, mate: 0.1, rate: 0.1 }, desc: '패스 끊김 -40%. 동료 마무리 +10%. 평점 +0.1' },
    // 드리블
    { id: 'speed', name: '스피드', tag: '드리블', rar: 'c', mark: 'bolt', fx: { liveSpd: 0.1 }, desc: '하이라이트 속도 +10%' },
    { id: 'dribbler', name: '드리블러', tag: '드리블', rar: 'c', mark: 'curve', fx: { liveRes: 0.3 }, desc: '볼 지키는 시간 +30%' },
    { id: 'nutmeg', name: '알까기', tag: '드리블', rar: 'r', mark: 'two', fx: { liveNut: 1, liveRes: 0.1 }, desc: '장면마다 첫 태클은 무조건 제친다' },
    { id: 'turbo', name: '터보', tag: '드리블', rar: 'l', mark: 'flame', fx: { liveSpd: 0.2, growKeys: { keys: ['spd'], m: 0.1 } }, desc: '하이라이트 속도 +20%. 스피드 성장 +10%' },
    // 수비
    { id: 'tackler', name: '태클 장인', tag: '수비', rar: 'c', mark: 'bolt', fx: { wTackle: 0.04 }, desc: '태클 판정 +4' },
    { id: 'marker', name: '대인 마크', tag: '수비', rar: 'c', mark: 'eye', fx: { growKeys: { keys: ['def', 'phy'], m: 0.15 } }, desc: '수비·피지컬 성장 +15%' },
    { id: 'reader', name: '길목 차단', tag: '수비', rar: 'r', mark: 'eye', fx: { liveRead: 0.35, wTackle: 0.02 }, desc: '하이라이트에서 패스를 더 잘 끊는다. 태클 판정 +2' },
    { id: 'wall', name: '철벽', tag: '수비', rar: 'l', mark: 'crown', fx: { wTackle: 0.05, rate: 0.15 }, desc: '태클 판정 +5. 평점 +0.15' },
    // 선방
    { id: 'reflex', name: '반사신경', tag: '선방', rar: 'c', mark: 'bolt', fx: { wDive: 0.04 }, desc: '선방 판정 +4' },
    { id: 'sweeper', name: '스위퍼 키퍼', tag: '선방', rar: 'r', mark: 'plus', fx: { wDive: 0.02, growKeys: { keys: ['kic', 'one'], m: 0.15 } }, desc: '선방 판정 +2. 킥·1대1 성장 +15%' },
    { id: 'pksaver', name: '승부차기 장인', tag: '선방', rar: 'r', mark: 'clock', fx: { wDive: 0.07, diveDist: 'pk', shootout: 0.15 }, desc: '페널티킥 선방 판정 +7. 승부차기 승률 +15%' },
    { id: 'cat', name: '고양이', tag: '선방', rar: 'l', mark: 'crown', fx: { wDive: 0.06, rate: 0.1 }, desc: '선방 판정 +6. 평점 +0.1' },
    // 몸
    { id: 'stamina', name: '체력왕', tag: '몸', rar: 'c', mark: 'plus', fx: { fat: 0.25 }, desc: '피로가 25% 덜 쌓인다' },
    { id: 'healer', name: '회복력', tag: '몸', rar: 'c', mark: 'plus', fx: { inj: 0.25, fat: 0.1 }, desc: '부상 위험 -25%. 피로 -10%' },
    { id: 'iron', name: '강철 몸', tag: '몸', rar: 'r', mark: 'two', fx: { inj: 0.5 }, desc: '부상 위험 -50%' },
    { id: 'selfcare', name: '자기관리', tag: '몸', rar: 'l', mark: 'clock', fx: { decline: 0.4, inj: 0.2 }, desc: '30대 능력치 하락 -40%. 부상 위험 -20%' },
    // 멘탈
    { id: 'focus', name: '집중력', tag: '멘탈', rar: 'c', mark: 'eye', fx: { wAll: 0.015 }, desc: '모든 미니게임 판정 +1.5' },
    { id: 'calm', name: '침착', tag: '멘탈', rar: 'c', mark: 'wave', fx: { calm: 1 }, desc: '수비가 붙어 있어도 슛 판정이 줄지 않는다' },
    { id: 'biggame', name: '빅게임 플레이어', tag: '멘탈', rar: 'r', mark: 'flame', fx: { rateBig: 0.3, wBoss: 0.02 }, desc: '큰 경기 평점 +0.3. 보스 장면 판정 +2' },
    { id: 'leader', name: '리더십', tag: '멘탈', rar: 'r', mark: 'crown', fx: { trust: 1, team: 0.6 }, desc: '감독 신뢰가 매주 조금씩 오른다. 선발로 나가면 팀 전력 +0.6' },
    { id: 'phoenix', name: '불사조', tag: '멘탈', rar: 'l', mark: 'flame', fx: { awaken: 0.1, wAll: 0.01 }, desc: '각성 확률 +10%. 모든 판정 +1' },
    // 스타
    { id: 'influencer', name: '인플루언서', tag: '스타', rar: 'c', mark: 'wave', fx: { pop: 0.5, money: 0.2 }, desc: '인기 +50%. 수입 +20%' },
    { id: 'hardwork', name: '성실함', tag: '스타', rar: 'c', mark: 'plus', fx: { grow: 0.08 }, desc: '모든 성장 +8%' },
    { id: 'lucky', name: '행운의 등번호', tag: '스타', rar: 'r', mark: 'clover', fx: { xp: 0.25 }, desc: '경험치 +25%' },
    { id: 'agent', name: '슈퍼 에이전트', tag: '스타', rar: 'r', mark: 'two', fx: { offer: 1, money: 0.15 }, desc: '이적 시장마다 제안 +1. 수입 +15%' },
    { id: 'latebloom', name: '대기만성', tag: '스타', rar: 'r', mark: 'clock', fx: { growOld: 0.2 }, desc: '27세부터 성장 +20%' },
    { id: 'wonder', name: '원더키드', tag: '스타', rar: 'l', mark: 'bolt', fx: { growYoung: 0.25 }, desc: '21세까지 성장 +25%' },
    { id: 'father', name: '아버지의 등번호', tag: '스타', rar: 'l', mark: 'crown', son: true, fx: { xp: 0.15, wAll: 0.01, pop: 0.3 }, desc: '레전드의 아들. 경험치 +15%. 모든 판정 +1. 인기 +30%' },
  ];
  SIM.CARDS = CARDS;
  const BY = {};
  CARDS.forEach((c) => (BY[c.id] = c));
  SIM.card = (id) => BY[id];
  SIM.RARITY = { c: '일반', r: '희귀', l: '전설' };
  SIM.TAGS = ['슛', '패스', '드리블', '수비', '선방', '몸', '멘탈', '스타'];

  // 같은 태그 3장을 끼면 붙는 세트 효과
  SIM.SETS = {
    슛: { fx: { wShot: 0.02 }, desc: '모든 슛 판정 +2' },
    패스: { fx: { livePass: 0.15, mate: 0.05 }, desc: '패스 끊김 -15%, 동료 마무리 +5%' },
    드리블: { fx: { liveSpd: 0.05, liveRes: 0.15 }, desc: '속도 +5%, 볼 지키기 +15%' },
    수비: { fx: { wTackle: 0.02, liveRead: 0.15 }, desc: '태클 판정 +2, 가로채기 늘어남' },
    선방: { fx: { wDive: 0.02 }, desc: '선방 판정 +2' },
    몸: { fx: { inj: 0.2, fat: 0.1 }, desc: '부상 -20%, 피로 -10%' },
    멘탈: { fx: { wAll: 0.01, rateBig: 0.1 }, desc: '모든 판정 +1, 큰 경기 평점 +0.1' },
    스타: { fx: { money: 0.2, pop: 0.2, xp: 0.1 }, desc: '수입·인기 +20%, 경험치 +10%' },
  };

  // 플레이어 카드 상태: p.cards = {id: lv}, p.equip = [id...]
  SIM.slotCount = (p) => 3 + ((p.lv || 1) >= 8 ? 1 : 0) + ((p.lv || 1) >= 18 ? 1 : 0);
  SIM.ensureCards = function (p) {
    if (!p.cards) p.cards = {};
    if (!p.equip) p.equip = [];
    if (!p.lv) { p.lv = 1; p.xp = 0; p.pts = 0; }
    if (p.money === undefined) p.money = 0;
  };
  SIM.activeSets = function (p) {
    const n = {};
    (p.equip || []).forEach((id) => { const c = BY[id]; if (c) n[c.tag] = (n[c.tag] || 0) + 1; });
    return Object.keys(n).filter((t) => n[t] >= 3);
  };

  // 효과 합. ctx로 조건이 걸린 효과(슛 종류, 거리)를 거른다
  SIM.cardFx = function (G, key, ctx) {
    const p = G.p;
    if (!p || !p.equip) return 0;
    let sum = 0;
    const take = (fx, mul) => {
      const v = fx[key];
      if (v === undefined) return;
      if (key === 'wShot' && ctx) {
        if (fx.shotTypes && !fx.shotTypes.includes(ctx.type)) return;
        if (fx.shotDist && fx.shotDist !== ctx.dist) return;
      }
      if (key === 'wDive' && ctx && fx.diveDist && fx.diveDist !== ctx.dist) return;
      if (key === 'growKeys') return;
      sum += typeof v === 'number' ? v * mul : 0;
    };
    p.equip.forEach((id) => { const c = BY[id]; if (c) take(c.fx, p.cards[id] >= 2 ? 1.5 : 1); });
    SIM.activeSets(p).forEach((t) => take(SIM.SETS[t].fx, 1));
    return sum;
  };
  // 능력치별 성장 배율 (1이 기본)
  SIM.cardGrow = function (G, attrKey) {
    const p = G.p;
    let m = 1 + SIM.cardFx(G, 'grow');
    if (p.age <= 21) m += SIM.cardFx(G, 'growYoung');
    if (p.age >= 27) m += SIM.cardFx(G, 'growOld');
    (p.equip || []).forEach((id) => {
      const c = BY[id];
      const gk = c && c.fx.growKeys;
      if (gk && gk.keys.includes(attrKey)) m += gk.m * (p.cards[id] >= 2 ? 1.5 : 1);
    });
    return m;
  };

  // 카드 얻기. 이미 있으면 2레벨. 빈 칸이 있으면 바로 장착
  SIM.gainCard = function (G, id) {
    const p = G.p;
    SIM.ensureCards(p);
    const had = !!p.cards[id];
    p.cards[id] = had ? Math.min(2, p.cards[id] + 1) : 1;
    if (!had && p.equip.length < SIM.slotCount(p)) p.equip.push(id);
    return { id, up: had };
  };

  // 보상 후보 3장. minRar: 'r'이면 희귀 이상만
  SIM.cardChoices = function (G, n = 3, minRar) {
    const p = G.p;
    const pos = p.pos;
    const fits = (c) => {
      if (c.son) return false;
      if (pos === 'GK' && ['슛', '드리블'].includes(c.tag)) return false;
      if (pos !== 'GK' && c.tag === '선방') return false;
      if (pos === 'DF' && c.tag === '슛' && c.id !== 'header') return false;
      if (pos === 'FW' && c.tag === '수비') return false;
      if (p.cards && p.cards[c.id] >= 2) return false;
      return true;
    };
    const w = { c: minRar ? 0 : 6, r: minRar === 'l' ? 0 : 3, l: minRar ? 1.6 : 0.7 };
    const pool = CARDS.filter(fits);
    const out = [];
    for (let i = 0; i < n && out.length < pool.length; i++) {
      const left = pool.filter((c) => !out.includes(c) && w[c.rar] > 0);
      if (!left.length) break;
      out.push(SIM.weighted(G, left, (c) => w[c.rar] * (p.cards && p.cards[c.id] ? 0.6 : 1)));
    }
    return out.map((c) => c.id);
  };

  // 자동 장착: 등급 높은 순, 같은 태그 3장 세트가 되면 더 쳐 준다
  SIM.autoEquip = function (p) {
    const val = (id) => ({ c: 1, r: 2, l: 3 })[BY[id].rar] + (p.cards[id] >= 2 ? 0.8 : 0) + (BY[id].tag === '선방' && p.pos !== 'GK' ? -9 : 0);
    const ids = Object.keys(p.cards).sort((a, b) => val(b) - val(a));
    p.equip = ids.slice(0, SIM.slotCount(p));
    return p.equip;
  };

  SIM.STARTER = { FW: 'poacher', MF: 'metronome', DF: 'marker', GK: 'reflex' };
  // 특성 해금 때 함께 얻는 카드
  SIM.TRAIT_CARD = {
    clutch: 'clutch', goal_machine: 'poacher', sniper: 'sniper', aerial: 'header', fk_master: 'finesse', pk_ice: 'pk',
    speedster: 'turbo', maestro: 'maestro', wall: 'wall', cat: 'cat', leader: 'leader', iron: 'iron',
    wonderkid: 'wonder', late_bloomer: 'latebloom', journeyman: 'agent', one_club: 'leader', hero: 'biggame', phoenix: 'phoenix',
  };
})(typeof window !== 'undefined' ? window : globalThis);
