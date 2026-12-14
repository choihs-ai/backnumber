// 실시간 하이라이트. 위에서 내려다본 피치에서 15초 동안 직접 뛴다.
// 좌표는 가로 100, 세로 140. 공격하는 쪽은 늘 위쪽 골대(y=0)를 향한다.
// 수비 장면에서는 상대가 위로 공격하고 내가 막는다 (우리 골대가 위).
// 결과는 SIM의 판정 함수(liveMateShot, liveLost, liveOppShot)를 거쳐 하나의 객체로 돌려준다.
(function () {
  const W = 100, H = 140, VH = 104, GOAL = { x: 50, y: 3 };
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function segDist(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, L = dx * dx + dy * dy || 1;
    const t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / L, 0, 1);
    return { d: Math.hypot(p.x - (a.x + dx * t), p.y - (a.y + dy * t)), t };
  }

  const SCENES = {
    counter: { t: 14, me: [50, 112], ball: 'me', mates: [[24, 102], [78, 106]], opps: [[42, 72], [60, 62]], text: '역습이다. 앞에 수비는 둘뿐.' },
    second: { t: 13, me: [46, 50], ball: 'me', mates: [[18, 38], [82, 40]], opps: [[36, 34], [60, 32], [50, 22], [28, 54]], text: '세컨드볼을 잡았다. 박스 앞이 붐빈다.' },
    cross: { t: 13, me: [44, 52], ball: 0, mates: [[88, 44], [26, 44]], opps: [[42, 24], [58, 26], [76, 60], [30, 30]], text: '측면에서 동료가 공을 잡았다. 박스로 들어가면 크로스가 온다.' },
    wing: { t: 14, me: [84, 74], ball: 'me', mates: [[52, 52], [30, 64]], opps: [[80, 60], [56, 30], [44, 24], [66, 44]], text: '측면에서 공을 잡았다. 안으로 파고들거나 동료에게.' },
    oneOnOne: { t: 9, me: [50, 56], ball: 'me', mates: [[22, 70]], opps: [[54, 68]], text: '뒷공간을 뚫었다. 골키퍼와 1대1.' },
    press: { t: 15, me: [50, 120], ball: 'me', mates: [[20, 102], [80, 104], [50, 74]], opps: [[42, 110], [60, 108], [50, 92], [34, 68], [66, 70]], text: '상대가 높게 압박한다. 공은 내 발밑.' },
    // 수비: 상대(공격)가 위쪽 골대로 온다. 우리 골키퍼가 위
    d1v1: { t: 11, def: true, me: [50, 44], atk: [[50, 92], [24, 78]], mates: [[30, 34], [72, 34]], text: '상대 공격수가 공을 몰고 온다. 1대1.' },
    dCross: { t: 11, def: true, me: [52, 26], atk: [[86, 44], [48, 34], [34, 50]], ball: 0, mates: [[66, 34], [30, 26]], text: '측면 크로스를 막아야 한다. 박스 안 공격수를 놓치지 말 것.' },
    dThrough: { t: 11, def: true, me: [58, 46], atk: [[50, 92], [64, 70]], mates: [[34, 40]], text: '상대가 스루패스를 노린다. 길목을 막아라.' },
    dShot: { t: 9, def: true, me: [50, 44], atk: [[50, 62], [26, 52], [74, 56]], mates: [[30, 30], [70, 30]], text: '박스 앞에서 상대가 슛을 노린다. 몸으로 막아라.' },
  };

  // opts: { root, kind, scene, params, G, ctx, fx, look, kit, oppKit, gkKit, oppGkKit, onMsg }
  function run(opts) {
    const P = opts.params, G = opts.G, c = opts.ctx;
    const sc = SCENES[opts.scene] || SCENES.counter;
    const def = !!sc.def;
    const root = opts.root;
    const cv = root.querySelector('canvas');
    const msg = root.querySelector('#lmsg'), timerEl = root.querySelector('#ltime');
    const btns = root.querySelector('#lbtns');
    const k = Math.max(2, Math.floor((root.clientWidth || 360) / W));
    cv.width = W * k; cv.height = VH * k;
    let camY = 0;
    const ctx = cv.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    const ents = [];
    const mk = (x, y, team, extra) => { const e = Object.assign({ x, y, vx: 0, vy: 0, team, dir: 0, anim: 0, stun: 0, press: 0 }, extra); ents.push(e); return e; };
    const me = mk(sc.me[0], sc.me[1], 'me', { spd: P.mySpd });
    let mates = [], opps = [], atks = [];
    let ourGk = null, theirGk = null;
    if (!def) {
      mates = sc.mates.map(([x, y]) => mk(x, y, 'mate', { spd: P.mySpd * 0.88, home: { x, y } }));
      opps = sc.opps.map(([x, y]) => mk(x, y, 'opp', { spd: P.oppSpd }));
      theirGk = mk(50, 6, 'gk', { spd: 22 });
    } else {
      atks = sc.atk.map(([x, y]) => mk(x, y, 'opp', { spd: P.oppSpd * 0.92, home: { x, y } }));
      mates = sc.mates.map(([x, y]) => mk(x, y, 'mate', { spd: P.mySpd * 0.85 }));
      ourGk = mk(50, 6, 'ourgk', { spd: 22 });
    }
    // 수비 장면의 공격수는 위로 공격하니 반대로 뛰는 모습이 맞다
    const ball = { x: 0, y: 0, owner: null, fl: null, lastFromMe: false, lastFrom: null };
    const startOwner = def ? (sc.ball === undefined ? atks[0] : atks[sc.ball]) : sc.ball === 'me' ? me : mates[sc.ball];
    ball.owner = startOwner; ball.x = startOwner.x; ball.y = startOwner.y - 3;

    let t0 = 0, tLeft = sc.t, done = null, called = 0, firstTackle = true, info = '', infoT = 0, frozen = 0;
    const finish = (r, delay = 650) => { if (done) return; done = r; frozen = delay; };
    const say = (s, t = 1.2) => { info = s; infoT = t; };
    msg.textContent = sc.text;

    // ── 입력: 누르고 있으면 그쪽으로 뛴다, 짧게 누르면 패스(동료) 또는 달라고 부르기(나)
    let hold = null, target = null;
    const toField = (e) => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * VH + camY }; };
    cv.onpointerdown = (e) => { e.preventDefault(); cv.setPointerCapture(e.pointerId); hold = { t: performance.now(), p: toField(e), moved: false }; };
    cv.onpointermove = (e) => { if (!hold) return; const f = toField(e); if (dist(f, hold.p) > 3) hold.moved = true; if (hold.moved || performance.now() - hold.t > 170) target = f; };
    cv.onpointerup = (e) => {
      if (!hold) return;
      const f = toField(e), quick = !hold.moved && performance.now() - hold.t < 200;
      hold = null; target = null;
      if (quick) tap(f);
    };
    cv.onpointercancel = () => { hold = null; target = null; };
    // 버튼
    const setBtns = () => {
      if (def) {
        btns.innerHTML = '<button class="btn primary big" data-l="tackle">태클</button>';
      } else {
        btns.innerHTML = `<button class="btn primary" data-l="power">강슛</button><button class="btn primary" data-l="curve" id="lcurve">감아차기</button>`;
      }
    };
    setBtns();
    btns.onclick = (e) => {
      const b = e.target.closest('[data-l]');
      if (!b || b.disabled || done) return;
      const a = b.dataset.l;
      if (a === 'tackle') return tryTackle();
      if (ball.owner !== me) return;
      if (a === 'power') shoot('power');
      if (a === 'curve') shoot(gkOut() ? 'chip' : 'placed');
    };

    function tap(f) {
      if (done) return;
      if (def) return;
      if (ball.owner === me) {
        let best = null, bd = 14;
        mates.forEach((m) => { const d = dist(m, f); if (d < bd) { bd = d; best = m; } });
        if (best) pass(me, best);
      } else if (dist(me, f) < 10) { called = 1.2; say('달라!', 0.8); }
    }

    function lane(from, to, team, r) {
      let hit = null, ht = 2;
      team.forEach((o) => { if (o.stun > 0) return; const s = segDist(o, from, to); if (s.d < r && s.t < ht) { ht = s.t; hit = o; } });
      return hit ? { o: hit, t: ht } : null;
    }
    function pass(from, to, lead = 0.28) {
      const tx = clamp(to.x + to.vx * lead, 3, W - 3), ty = clamp(to.y + to.vy * lead, 4, H - 3);
      const tgt = { x: tx, y: ty };
      const d = dist(from, tgt);
      const myTeam = from.team === 'me' || from.team === 'mate';
      const defenders = def ? (myTeam ? atks : mates.concat([me])) : (myTeam ? opps : []);
      const r = !def ? (from === me ? P.interceptR : P.interceptR * 0.85) : (myTeam ? 3 : 0);
      let cut = null;
      if (!def && myTeam) cut = lane(from, tgt, opps, r);
      if (def && !myTeam) {
        const meCut = segDist(me, from, tgt);
        if (meCut.d < P.readR) cut = { o: me, t: meCut.t };
        else cut = lane(from, tgt, mates, 2.6);
      }
      ball.fl = { from: { x: ball.x, y: ball.y }, to: cut ? { x: from.x + (tgt.x - from.x) * cut.t, y: from.y + (tgt.y - from.y) * cut.t } : tgt, recv: cut ? cut.o : to, t: 0, dur: Math.max(0.18, d / 78 * (cut ? cut.t : 1)), wide: Math.abs(from.x - 50) > 24 };
      ball.lastFrom = from; ball.lastFromMe = from === me;
      ball.owner = null;
      if (window.Sound) Sound.play('kick');
    }
    function gkOut() { return theirGk && theirGk.y > 13; }
    function shoot(type, auto) {
      const d = dist(me, GOAL);
      if (!auto && d > P.shootRange) { say('너무 멀다', 0.8); return; }
      const press = Math.min(2, opps.filter((o) => o.stun <= 0 && dist(o, me) < 6).length);
      const spec = { type, dist: d < 18 ? 'near' : d < 31 ? 'edge' : 'far', angle: Math.abs(me.x - 50) > 22 && me.y < 22 ? 'narrow' : undefined, press, gkOut: gkOut() };
      if (type === 'header' || type === 'volley') { spec.dist = d < 18 ? 'near' : 'edge'; spec.gkOut = false; }
      const lead = auto ? (type === 'header' ? '크로스가 머리로 날아온다!' : '공이 떨어진다. 발리!') : press ? '수비가 붙어 있다. 그래도 찬다.' : '슛 각이 열렸다.';
      finish({ shot: spec, lead }, 220);
    }
    function tryTackle() {
      const o = ball.owner;
      if (!o || o.team !== 'opp') { say('공을 가진 선수가 멀다', 0.8); return; }
      const d = dist(me, o);
      if (d > P.reach) { say('아직 멀다', 0.7); return; }
      // 내가 상대와 우리 골대 사이에 서 있으면 좋은 태클
      const toGoal = { x: GOAL.x - o.x, y: GOAL.y - o.y }, toMe = { x: me.x - o.x, y: me.y - o.y };
      const L1 = Math.hypot(toGoal.x, toGoal.y) || 1, L2 = Math.hypot(toMe.x, toMe.y) || 1;
      const front = (toGoal.x * toMe.x + toGoal.y * toMe.y) / (L1 * L2);
      const t = clamp((1 - Math.abs(d - 2.4) / 3.6) * (0.72 + 0.28 * clamp(front, 0, 1)) + (Math.random() - 0.5) * 0.06, 0, 1);
      finish({ tackle: t, inBox: o.y < 30 && o.x > 22 && o.x < 78 }, 200);
    }

    // ── 매 프레임
    function moveTo(e, tx, ty, spd, dt) {
      const dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy);
      if (d < 0.6) { e.vx = e.vy = 0; return; }
      const s = Math.min(spd, d / dt);
      e.vx = dx / d * s; e.vy = dy / d * s;
    }
    function stepAI(dt) {
      const owner = ball.owner;
      const bpos = ball.fl ? ball.fl.to : ball;
      if (!def) {
        // 수비: 가장 가까운 하나가 공으로, 나머지는 사람을 막는다
        let presser = null, pd = 1e9;
        opps.forEach((o) => { const d = dist(o, bpos); if (d < pd) { pd = d; presser = o; } });
        const attackers = [me].concat(mates);
        opps.forEach((o, i) => {
          if (o.stun > 0) { o.vx = o.vy = 0; return; }
          if (o === presser) {
            // 바로 달려들지 않고 공과 골대 사이에 서서 버티다가 가까워지면 붙는다
            const gx = GOAL.x - bpos.x, gy = GOAL.y - bpos.y, gl = Math.hypot(gx, gy) || 1;
            const close = dist(o, bpos) < 7;
            const tx = close ? bpos.x : bpos.x + gx / gl * 4, ty = close ? bpos.y : bpos.y + gy / gl * 4;
            return moveTo(o, tx, ty, o.spd * (close ? 0.9 : 1), dt);
          }
          const a = attackers[(i + 1) % attackers.length];
          moveTo(o, a.x + (GOAL.x - a.x) * 0.28, a.y + (GOAL.y - a.y) * 0.28, o.spd * 0.85, dt);
        });
        // 골키퍼: 공을 따라 좌우, 내가 가까이 오면 튀어나온다
        const near = owner === me && dist(me, GOAL) < 24;
        if (near) moveTo(theirGk, me.x, Math.min(me.y - 2, 22), 20, dt);
        else moveTo(theirGk, clamp(bpos.x, 40, 60), 6, 16, dt);
        // 동료: 앞으로 뛰어 자리를 잡는다
        mates.forEach((m, i) => {
          if (m === owner) return;
          const tx = clamp(m.home.x + (me.x - 50) * 0.2, 8, 92);
          const ty = clamp(Math.min(m.home.y, me.y) - 10 - i * 4, 14, 130);
          moveTo(m, tx, ty, m.spd * 0.8, dt);
        });
        if (owner && owner.team === 'mate') mateThink(owner, dt);
      } else {
        // 상대 공격: 공 가진 선수는 골대로, 나를 피해 돌아간다
        atks.forEach((a, i) => {
          if (a.stun > 0) { a.vx = a.vy = 0; return; }
          if (a === owner) {
            let tx = 50 + (a.x - 50) * 0.6, ty = 16;
            const dm = dist(me, a);
            if (dm < 9) { tx += (a.x - me.x) * 1.4; }
            moveTo(a, clamp(tx, 6, 94), ty, a.spd * 0.86, dt);
            atkThink(a, dt);
          } else {
            const tx = clamp(a.home.x + (50 - a.home.x) * 0.4, 10, 90);
            moveTo(a, tx, clamp(a.y - 6, 20, 140), a.spd * 0.7, dt);
          }
        });
        mates.forEach((m, i) => {
          const tgt = atks[(i + 1) % atks.length];
          moveTo(m, tgt.x + (GOAL.x - tgt.x) * 0.3, tgt.y + (GOAL.y - tgt.y) * 0.3, m.spd, dt);
        });
        moveTo(ourGk, clamp(bpos.x, 40, 60), 6, 16, dt);
      }
    }
    function mateThink(m, dt) {
      m.hold = (m.hold || 0) + dt;
      if (m.hold < (opts.scene === 'cross' ? 0.5 : 0.45)) return;
      const toMe = lane(m, me, opps, P.interceptR * 0.85);
      const meInBox = me.y < 28 && me.x > 24 && me.x < 76;
      const want = called > 0 || (!toMe && (me.y < m.y + 6 || m.hold > 1.3));
      if (opts.scene === 'cross' && m === mates[0] && !meInBox && m.hold < 2.2 && called <= 0) return;
      if (want && (!toMe || m.hold > 2.4)) { pass(m, me, 0.3); m.hold = 0; called = 0; return; }
      if (dist(m, GOAL) < 24 && m.hold > 0.8) {
        const press = opps.filter((o) => dist(o, m) < 6).length;
        const r = SIM.liveMateShot(G, c, { near: dist(m, GOAL) < 16, press, fromMe: ball.lastFromMe });
        say(r.assist || r.teamGoal ? '동료 슛!' : '동료 슛!', 0.8);
        finish({ end: r }, 700);
        return;
      }
      if (m.hold > 2.6) {
        const other = mates.find((x) => x !== m && !lane(m, x, opps, P.interceptR));
        if (other) { pass(m, other); m.hold = 0; }
      }
    }
    function atkThink(a, dt) {
      a.hold = (a.hold || 0) + dt;
      const dm = dist(me, a);
      // 슛 거리
      if (a.y < 26 || (opts.scene === 'dShot' && a.hold > 1.1)) {
        const blocked = segDist(me, a, GOAL).d < 4.2;
        const press = mates.concat([me]).filter((m) => dist(m, a) < 6).length;
        const r = SIM.liveOppShot(G, c, { blocked, near: a.y < 20, press });
        say(blocked ? '몸을 던졌다!' : '상대 슛!', 0.8);
        finish({ end: r }, 700);
        return;
      }
      const others = atks.filter((x) => x !== a && x.stun <= 0);
      const wantPass = (opts.scene === 'dCross' && a === atks[0] && a.hold > 1.0) || (opts.scene === 'dThrough' && a.hold > 1.2) || (dm < 6 && a.hold > 0.5);
      if (wantPass && others.length) {
        const tgt = others.sort((x, y) => x.y - y.y)[0];
        pass(a, tgt, 0.35);
        a.hold = 0;
      }
    }
    function tackles(dt) {
      const owner = ball.owner;
      if (!owner || def) return;
      const near = opps.filter((o) => o.stun <= 0 && dist(o, owner) < 3.6);
      if (!near.length) { owner.press = Math.max(0, owner.press - dt * 2); return; }
      owner.press += dt;
      const resist = owner === me ? P.resist : 1.0;
      if (owner.press < resist) return;
      owner.press = 0;
      const o = near[0];
      const win = owner === me ? (P.nutmeg && firstTackle ? false : Math.random() < P.tackleWin) : Math.random() < 0.35;
      if (owner === me) firstTackle = false;
      if (win) {
        ball.owner = o;
        say('뺏겼다', 0.8);
        finish({ end: SIM.liveLost(G, c, owner === me ? '수비에게 공을 뺏겼다.' : '동료가 공을 뺏겼다.') }, 700);
      } else {
        o.stun = 0.8;
        if (owner === me) { say(P.nutmeg && !firstTackle && !o.nut ? '알까기!' : '제쳤다!', 0.9); o.nut = true; if (window.Sound) Sound.play('click'); }
      }
    }
    function stepBall(dt) {
      if (ball.fl) {
        const f = ball.fl;
        f.t += dt;
        const k2 = Math.min(1, f.t / f.dur);
        ball.x = f.from.x + (f.to.x - f.from.x) * k2;
        ball.y = f.from.y + (f.to.y - f.from.y) * k2;
        ball.z = Math.sin(k2 * Math.PI) * (f.wide ? 6 : 1.5);
        if (k2 >= 1) {
          const r = f.recv;
          ball.fl = null; ball.z = 0;
          if (!def) {
            if (r.team === 'opp' || r.team === 'gk') { ball.owner = r; say('패스가 끊겼다', 0.8); finish({ end: SIM.liveLost(G, c, '패스가 끊겼다.') }, 700); return; }
            ball.owner = r; r.hold = 0;
            // 박스 안에서 측면 크로스를 받으면 바로 헤더나 발리
            if (r === me && f.wide && me.y < 28 && me.x > 26 && me.x < 74) { shoot(opts.attrs && opts.attrs.phy >= (opts.attrs.sho || 0) ? 'header' : 'volley', true); return; }
          } else {
            if (r === me || r.team === 'mate') { say('끊었다!', 0.8); finish({ end: { to: 'end', defended: true, big: r === me, text: r === me ? '패스 길목을 읽고 끊어 냈다.' : '동료가 패스를 끊었다.' } }, 700); return; }
            ball.owner = r; r.hold = 0;
          }
        }
        return;
      }
      const o = ball.owner;
      if (o) {
        const sp = Math.hypot(o.vx, o.vy);
        const fx = sp > 1 ? o.vx / sp : 0, fy = sp > 1 ? o.vy / sp : (def ? -1 : -1);
        ball.x = o.x + fx * 2.2; ball.y = o.y - 1 + fy * 2.2; ball.z = 0;
      }
    }

    function update(dt) {
      if (frozen > 0) { frozen -= dt * 1000; if (frozen <= 0) return true; }
      if (!done) {
        tLeft -= dt;
        if (tLeft <= 0) {
          finish(def ? { end: { to: 'end', defended: true, text: '시간을 끌었다. 동료들이 걷어 냈다.' } } : { end: { to: 'end', ok: true, small: true, text: '공격이 흐지부지 끝났다.' } }, 300);
        }
      }
      if (called > 0) called -= dt;
      if (infoT > 0) infoT -= dt;
      // 나
      if (!done) {
        const sp = me.spd * (ball.owner === me ? 0.86 : 1);
        if (target) moveTo(me, target.x, target.y, sp, dt); else { me.vx *= 0.8; me.vy *= 0.8; }
        stepAI(dt);
        tackles(dt);
      } else ents.forEach((e) => { e.vx *= 0.85; e.vy *= 0.85; });
      ents.forEach((e) => {
        if (e.stun > 0) e.stun -= dt;
        e.x = clamp(e.x + e.vx * dt, 2, W - 2); e.y = clamp(e.y + e.vy * dt, 3, H - 2);
        const s = Math.hypot(e.vx, e.vy);
        if (s > 2) { e.anim += dt * s / 6; e.dir = Math.abs(e.vx) > Math.abs(e.vy) ? (e.vx > 0 ? 1 : 3) : (e.vy > 0 ? 2 : 0); } else e.anim = 0;
      });
      if (!done) stepBall(dt);
      // 버튼 상태
      if (!def) {
        const can = ball.owner === me && dist(me, GOAL) <= P.shootRange;
        btns.querySelectorAll('button').forEach((b) => { b.disabled = !can || !!done; });
        const cb = btns.querySelector('#lcurve');
        if (cb) cb.textContent = gkOut() ? '칩슛' : '감아차기';
      } else {
        const o = ball.owner;
        const b = btns.querySelector('button');
        if (b) { b.disabled = !!done || !o || o.team !== 'opp'; b.classList.toggle('hot', !!o && o.team === 'opp' && dist(me, o) <= Math.min(P.reach, 3.8)); }
      }
      timerEl.style.width = `${clamp(tLeft / sc.t, 0, 1) * 100}%`;
      return false;
    }

    // ── 그리기
    const kitMe = opts.kit, kitOpp = opts.oppKit;
    function spriteFor(e) {
      const frame = e.anim ? (Math.floor(e.anim) % 2) + 1 : 0;
      if (e.team === 'me') return PX.topPlayer(opts.look, kitMe, e.dir, frame, false);
      if (e.team === 'mate') return PX.topPlayer({ skin: (ents.indexOf(e) * 3) % 4, hairColor: (ents.indexOf(e)) % 3 }, kitMe, e.dir, frame, false);
      if (e.team === 'opp') return PX.topPlayer({ skin: (ents.indexOf(e) * 7) % 4, hairColor: ents.indexOf(e) % 5 }, kitOpp, e.dir, frame, false);
      if (e.team === 'gk') return PX.topPlayer({ skin: 1, hairColor: 0 }, opts.oppGkKit, e.dir, frame, true);
      return PX.topPlayer({ skin: 2, hairColor: 1 }, opts.gkKit, e.dir, frame, true);
    }
    function draw() {
      const focus = ball.fl ? ball.fl.to : ball;
      const want = clamp(focus.y - VH * 0.55, 0, H - VH);
      camY += (want - camY) * 0.12;
      ctx.setTransform(k, 0, 0, k, 0, -Math.round(camY) * k);
      ctx.fillStyle = '#2F6B3A'; ctx.fillRect(0, 0, W, H);
      for (let y = 0; y < H; y += 10) { ctx.fillStyle = (y / 10) % 2 ? '#2A6034' : '#2F6B3A'; ctx.fillRect(0, y, W, 10); }
      ctx.fillStyle = 'rgba(242,235,221,0.85)';
      const line = (x, y, w, h) => ctx.fillRect(x, y, w, h);
      line(0, 4, W, 1);
      line(22, 4, 1, 27); line(77, 4, 1, 27); line(22, 30, 56, 1);
      line(36, 4, 1, 9); line(63, 4, 1, 9); line(36, 12, 28, 1);
      line(49, 21, 2, 1);
      for (let a = 0.25; a < 0.75; a += 0.02) { const x = 50 + Math.cos(Math.PI * 2 * a + Math.PI) * 9, y = 22 - Math.sin(Math.PI * 2 * a + Math.PI) * 9; if (y > 30) line(Math.round(x), Math.round(y), 1, 1); }
      line(0, H - 1, W, 1);
      // 골대와 그물
      ctx.fillStyle = '#F2EBDD'; ctx.fillRect(42, 0, 16, 1); ctx.fillRect(42, 0, 1, 5); ctx.fillRect(57, 0, 1, 5);
      ctx.fillStyle = 'rgba(242,235,221,0.35)';
      for (let x = 44; x < 57; x += 2) ctx.fillRect(x, 1, 1, 3);
      // 사람 (위에서 아래 순서로 겹치게)
      const order = ents.slice().sort((a, b) => a.y - b.y);
      order.forEach((e) => {
        const s = spriteFor(e);
        ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(Math.round(e.x - 3), Math.round(e.y), 6, 1);
        if (e.stun > 0) ctx.globalAlpha = 0.55;
        ctx.drawImage(s, Math.round(e.x - 4), Math.round(e.y - 10));
        ctx.globalAlpha = 1;
        if (e === me) {
          ctx.fillStyle = '#E0C341';
          ctx.fillRect(Math.round(e.x - 1), Math.round(e.y - 14), 3, 1); ctx.fillRect(Math.round(e.x), Math.round(e.y - 13), 1, 1);
        }
        if (e === ball.owner && e !== me && !def && e.team === 'mate') {
          ctx.fillStyle = '#F2EBDD'; ctx.fillRect(Math.round(e.x - 1), Math.round(e.y - 14), 3, 1);
        }
      });
      // 슛 가능 거리 표시
      if (!def && ball.owner === me && !done) {
        const ok = dist(me, GOAL) <= P.shootRange;
        ctx.fillStyle = ok ? 'rgba(224,195,65,0.9)' : 'rgba(242,235,221,0.25)';
        for (let a = 0; a < 1; a += 0.03) { const x = GOAL.x + Math.cos(Math.PI * a) * P.shootRange, y = GOAL.y + Math.sin(Math.PI * a) * P.shootRange; if (x > 0 && x < W) ctx.fillRect(Math.round(x), Math.round(y), 1, 1); }
      }
      // 공
      const bz = ball.z || 0;
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(Math.round(ball.x - 1), Math.round(ball.y + 1), 2, 1);
      ctx.fillStyle = '#1E1E1E'; ctx.fillRect(Math.round(ball.x - 1), Math.round(ball.y - 1 - bz), 3, 3);
      ctx.fillStyle = '#F2EBDD'; ctx.fillRect(Math.round(ball.x), Math.round(ball.y - bz), 1, 1);
      // 누르고 있는 곳
      if (target && !done) { ctx.fillStyle = 'rgba(224,195,65,0.8)'; ctx.fillRect(Math.round(target.x) - 1, Math.round(target.y), 3, 1); ctx.fillRect(Math.round(target.x), Math.round(target.y) - 1, 1, 3); }
      // 말풍선
      if (infoT > 0 && info) {
        ctx.font = '7px G11, sans-serif';
        const w = ctx.measureText(info).width + 6;
        const x = clamp(me.x - w / 2, 1, W - w - 1), y = clamp(me.y - 25, camY + 2, camY + VH - 12);
        ctx.fillStyle = '#1E1E1E'; ctx.fillRect(Math.round(x), Math.round(y), Math.ceil(w), 10);
        ctx.fillStyle = '#F2EBDD'; ctx.fillText(info, Math.round(x + 3), Math.round(y + 8));
      }
    }

    return new Promise((resolve) => {
      let last = performance.now(), on = true;
      const tick = (now) => {
        if (!on) return;
        const dt = Math.min(0.05, (now - last) / 1000); last = now;
        const over = update(dt);
        draw();
        if (over) { on = false; cleanup(); resolve(done); return; }
        requestAnimationFrame(tick);
      };
      const cleanup = () => { cv.onpointerdown = cv.onpointermove = cv.onpointerup = cv.onpointercancel = null; btns.onclick = null; };
      camY = clamp((ball.owner ? ball.owner.y : 70) - VH * 0.55, 0, H - VH);
      draw();
      requestAnimationFrame(tick);
      // 테스트용: 밖에서 상태를 볼 수 있게
      window.__live = { me, ball, ents, opps, mates, atks, P, get done() { return done; }, get camY() { return camY; }, VH, GOAL };
    });
  }
  window.LIVE = { run, SCENES };
})();
