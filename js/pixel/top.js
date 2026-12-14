// v0.6 에셋: 위에서 본 선수(하이라이트용), 카드 그림, 지도 칸 아이콘.
// 하이라이트 피치는 가로 100 도트로 그리고 CSS로 키운다. 선수 하나가 9x10 도트.
(function () {
  const PX = window.PX;

  // ── 위에서 본 선수
  // dir: 0 위, 1 오른쪽, 2 아래, 3 왼쪽. frame: 0 서 있기, 1·2 달리기
  // 센서블 사커처럼 약간 비스듬히 내려다본 작은 선수. 머리·셔츠·바지·다리가 다 보여야 멀리서도 누군지 읽힌다.
  function topGrid(dir, frame, gk) {
    const g = PX.grid(8, 11);
    const run = frame !== 0;
    // 다리와 발
    if (!run) { PX.rect(g, 2, 8, 1, 2, 'S'); PX.rect(g, 5, 8, 1, 2, 'S'); PX.set(g, 2, 10, 'F'); PX.set(g, 5, 10, 'F'); }
    else if (dir === 1 || dir === 3) {
      const a = frame === 1 ? [1, 5] : [3, 4];
      PX.rect(g, a[0], 8, 1, 2, 'S'); PX.rect(g, a[1], 8, 1, 2, 'S');
      PX.set(g, a[0] + (dir === 1 ? 1 : -1), 10, 'F'); PX.set(g, a[0], 10, 'F'); PX.set(g, a[1], 10, 'F');
    } else {
      const up = frame === 1;
      PX.rect(g, 2, up ? 8 : 8, 1, up ? 1 : 2, 'S'); PX.rect(g, 5, 8, 1, up ? 2 : 1, 'S');
      PX.set(g, 2, up ? 9 : 10, 'F'); PX.set(g, 5, up ? 10 : 9, 'F');
    }
    // 바지
    PX.rect(g, 2, 6, 4, 2, 'P');
    // 셔츠와 팔
    PX.rect(g, 1, 3, 6, 3, 'K');
    if (dir === 0 || dir === 2) PX.rect(g, 3, 3, 2, 3, 'k');
    else PX.rect(g, 1, 4, 6, 1, 'k');
    const sw = run ? (frame === 1 ? 1 : -1) : 0;
    if (dir === 0 || dir === 2) {
      PX.set(g, 0, 4 + Math.max(0, sw), gk ? 'G' : 'S'); PX.set(g, 7, 4 + Math.max(0, -sw), gk ? 'G' : 'S');
    } else {
      PX.set(g, dir === 1 ? 6 + Math.max(0, sw) : 1 - Math.max(0, sw), 5, gk ? 'G' : 'S');
    }
    // 머리
    PX.rect(g, 2, 0, 4, 3, 'S');
    PX.rect(g, 2, 0, 4, 1, 'H');
    if (dir === 0) PX.rect(g, 2, 0, 4, 3, 'H');
    else if (dir === 1) { PX.rect(g, 2, 0, 2, 3, 'H'); PX.set(g, 5, 1, 'E'); }
    else if (dir === 3) { PX.rect(g, 4, 0, 2, 3, 'H'); PX.set(g, 2, 1, 'E'); }
    else { PX.set(g, 2, 1, 'H'); PX.set(g, 5, 1, 'H'); PX.set(g, 3, 1, 'E'); PX.set(g, 4, 1, 'E'); }
    PX.outline(g);
    return g;
  }
  const topCache = new Map();
  // look: {skin, hairColor}, kit: {primary, secondary, pattern}
  PX.topPlayer = function (look, kit, dir, frame, gk) {
    const key = [look.skin, look.hairColor, kit.primary, kit.secondary, kit.shorts, kit.pattern, dir, frame, gk ? 1 : 0].join('|');
    if (topCache.has(key)) return topCache.get(key);
    const sk = PX.SKIN[look.skin || 0], hc = PX.HAIR_COLORS[look.hairColor || 0];
    const plain = kit.pattern === 'solid' || !kit.pattern;
    const colors = {
      F: '#1E1E1E', K: kit.primary, k: plain ? kit.primary : kit.secondary, P: kit.shorts || '#1E1E1E',
      S: sk.S, G: '#F2EBDD', H: hc.H, L: hc.L, E: '#1E1A17',
    };
    const c = PX.toCanvas(topGrid(dir, frame, gk), colors, 1);
    topCache.set(key, c);
    return c;
  };

  // ── 아이콘 (16x16, icons.js와 같은 색표)
  const C = PX.ICON_COLORS;
  const R = (list) => () => PX.fromRows(list);
  const make = {
    cone: R([
      '................', '.......rr.......', '.......rr.......', '......rrrr......',
      '......wwww......', '......wwww......', '.....rrrrrr.....', '.....rrrrrr.....',
      '....wwwwwwww....', '....wwwwwwww....', '...rrrrrrrrrr...', '...rrrrrrrrrr...',
      '.iiiiiiiiiiiiii.', '.iiiiiiiiiiiiii.', '................', '................',
    ]),
    event: R([
      '................', '.....wwwwww.....', '....wwwwwwww....', '...www....www...',
      '...www....www...', '..........www...', '.........www....', '........www.....',
      '.......www......', '.......www......', '................', '.......www......',
      '.......www......', '................', '................', '................',
    ]),
    shop: R([
      '................', '......iiii......', '.....i....i.....', '......iiii......',
      '.....yyyyyy.....', '....yyyyyyyy....', '...yyyyLLyyyy...', '..yyyyLyyyyyyy..',
      '..yyyyyLLyyyyy..', '..yyyyyyyLyyyy..', '..yyyyyLLyyyyy..', '..yyyyyyyyyyyy..',
      '...yyyyyyyyyy...', '....YYYYYYYY....', '................', '................',
    ]),
    elite: R([
      '................', '.......r........', '......rr........', '......rrr.......',
      '.....rrrr..r....', '.....rrrrr.rr...', '....rrryrrrrr...', '....rryyyrrrr...',
      '...rrryyyyrrrr..', '...rryyLyyyrrr..', '...rryyLLyyyrr..', '...rryyLLLyyrr..',
      '....rryyLyyrr...', '.....rrrrrrr....', '................', '................',
    ]),
    boss: R([
      '................', '................', '..y....yy....y..', '..yy...yy...yy..',
      '..yyy.yyyy.yyy..', '..yyyyyyyyyyyy..', '..yLyyyrryyyLy..', '..yyyyyrryyyyy..',
      '..yyyyyyyyyyyy..', '..YYYYYYYYYYYY..', '..yyyyyyyyyyyy..', '................',
      '................', '................', '................', '................',
    ]),
    lock: R([
      '................', '................', '.....iiiiii.....', '....i......i....',
      '....i......i....', '....i......i....', '...llllllllll...', '...llllllllll...',
      '...lllliilllll..', '...lllliilllll..', '...llllllllll...', '...llllllllll...',
      '...llllllllll...', '................', '................', '................',
    ]),
    // 카드 태그 그림
    t_shot: () => {
      const g = PX.grid(16, 16);
      PX.disc(g, 10, 8, 4.6, 'w');
      [[9, 6], [11, 7], [10, 10], [8, 9]].forEach(([x, y]) => PX.set(g, x, y, 'i'));
      PX.rect(g, 1, 6, 3, 1, 'v'); PX.rect(g, 0, 8, 4, 1, 'v'); PX.rect(g, 1, 10, 3, 1, 'v');
      return g;
    },
    t_pass: R([
      '................', '................', '..........r.....', '..........rr....',
      '..rrrrrrrrrrr...', '..rrrrrrrrrrrr..', '..........rr....', '..........r.....',
      '.....w..........', '....ww..........', '...wwwwwwwwwwww.', '..wwwwwwwwwwwww.',
      '....ww..........', '.....w..........', '................', '................',
    ]),
    t_dribble: R([
      '................', '................', '................', '.....iiii.......',
      '.....iiii.......', '.....iiii.......', '.....iiiiii.....', '.....iiiiiiiii..',
      '....iiiiiiiiiii.', '....iiiiwwiiiii.', '....iiiiiiiiiii.', '....yyyyyyyyyyy.',
      '.....y.y.y.y.y..', '................', '................', '................',
    ]),
    t_defend: () => {
      const g = PX.fromRows([
        '................', '..gggggggggggg..', '..gggggggggggg..', '..ggwwggggwwgg..',
        '..ggwwggggwwgg..', '..gggggggggggg..', '..gggggggggggg..', '..ggwwggggwwgg..',
        '...gwwggggwwg...', '...gggggggggg...', '....gggggggg....', '.....gggggg.....',
        '......gggg......', '.......gg.......', '................', '................',
      ]);
      return g;
    },
    t_save: R([
      '................', '...y..y..y......', '...y..y..y..y...', '...yy.yy.yy.y...',
      '...yy.yy.yy.yy..', '...yyyyyyyyyyy..', '..yyyyyyyyyyyy..', '..yyLyyyyyyyyy..',
      '..yyyyyyyyyyyy..', '...yyyyyyyyyyy..', '....yyyyyyyyy...', '....iiiiiiiii...',
      '....iiiiiiiii...', '................', '................', '................',
    ]),
    t_body: R([
      '................', '................', '...rrr....rrr...', '..rrrrr..rrrrr..',
      '.rrwrrrrrrrrrrr.', '.rrwrrrrrrrrrrr.', '.rrrrrrrrrrrrrr.', '..rrrrrrrrrrrr..',
      '...rrrrrrrrrr...', '....rrrrrrrr....', '.....rrrrrr.....', '......rrrr......',
      '.......rr.......', '................', '................', '................',
    ]),
    t_mental: () => {
      const g = PX.grid(16, 16);
      PX.disc(g, 8, 8, 6.2, 'w');
      PX.disc(g, 8, 8, 3.6, 'g');
      PX.disc(g, 8, 8, 1.8, 'i');
      PX.set(g, 7, 7, 'w');
      return g;
    },
    t_star: R([
      '................', '.......yy.......', '.......yy.......', '......yyyy......',
      '......yyyy......', 'yyyyyyyyyyyyyyyy', '.yyyyyyLyyyyyyy.', '..yyyyyLyyyyyy..',
      '...yyyyyyyyyy...', '....yyyyyyyy....', '....yyyyyyyy....', '...yyyy..yyyy...',
      '...yyy....yyy...', '..yy........yy..', '................', '................',
    ]),
  };
  // 카드마다 붙는 작은 표식 (6x6, 오른쪽 아래)
  const MARK = {
    flame: ['..r...', '.rr...', '.rrr..', 'rryrr.', 'ryyyr.', '.rrr..'],
    bolt: ['...yy.', '..yy..', '.yyyy.', '..yy..', '.yy...', 'yy....'],
    curve: ['....w.', '...w..', '...w..', '..w...', '.w....', 'w.....'],
    crown: ['y.y.y.', 'yyyyy.', 'yyyyy.', 'YYYYY.', '......', '......'],
    plus: ['..g...', '..g...', 'ggggg.', '..g...', '..g...', '......'],
    wave: ['......', 'r.r.r.', '.r.r.r', '......', 'r.r.r.', '.r.r.r'],
    clock: ['.www..', 'wwiww.', 'wwiiw.', 'wwwww.', '.www..', '......'],
    clover: ['.g.g..', 'ggggg.', '.ggg..', 'ggggg.', '.g.g..', '..g...'],
    eye: ['......', '.www..', 'wwiww.', '.www..', '......', '......'],
    two: ['wwww..', '...w..', 'wwww..', 'w.....', 'wwww..', '......'],
  };
  const iconCache = {};
  const baseIcon = PX.iconCanvas;
  PX.iconGrid2 = function (name, mark) {
    const key = name + '|' + (mark || '');
    if (!iconCache[key]) {
      const g = make[name]();
      if (mark && MARK[mark]) PX.stamp(g, PX.fromRows(MARK[mark]), 10, 10);
      iconCache[key] = PX.outline(g);
    }
    return iconCache[key];
  };
  PX.iconCanvas = function (name, scale = 2, mark) {
    if (make[name]) return PX.toCanvas(PX.iconGrid2(name, mark), C, scale);
    return baseIcon(name, scale);
  };
  PX.CARD_ICON = { 슛: 't_shot', 패스: 't_pass', 드리블: 't_dribble', 수비: 't_defend', 선방: 't_save', 몸: 't_body', 멘탈: 't_mental', 스타: 't_star' };
  PX.NODE_ICON = { match: 'ball', camp: 'cone', rest: 'rest', event: 'event', shop: 'shop', elite: 'elite', boss: 'boss' };
})();
