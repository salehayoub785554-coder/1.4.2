/* ============================================================================
 * EL D5LA2 — New 10 Games Pack: Batch 3 (Large Classic Games)
 * Games: minigolf (1200+ levels + Online random), monopoly (Printed Ring Board), trix
 * ============================================================================ */
(function () {
  'use strict';

  const sfx = {
    tap() { try { if (typeof Sound !== 'undefined' && Sound.tap) Sound.tap(); } catch (e) {} },
    win() { try { if (typeof Sound !== 'undefined' && Sound.win) Sound.win(); } catch (e) {} },
    err() { try { if (typeof Sound !== 'undefined' && Sound.error) Sound.error(); } catch (e) {} },
    beep(f, d, t, v) {
      try {
        if (typeof localStorage !== 'undefined' && localStorage.getItem('eld5la2_muted') === '1') return;
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
        if (!sfx._ctx) sfx._ctx = new AC();
        const ctx = sfx._ctx; if (ctx.state === 'suspended') ctx.resume().catch(() => {});
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = t || 'sine'; o.frequency.value = f || 440;
        g.gain.setValueAtTime(v || 0.08, ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (d || 0.09));
        o.connect(g); g.connect(ctx.destination); o.start(); o.stop(ctx.currentTime + (d || 0.09));
      } catch (e) {}
    }
  };
  function showRoundEnd(msg) {
    sfx.win();
    try { if (typeof EndRoundUI !== 'undefined' && EndRoundUI.show) EndRoundUI.show(msg); } catch (e) {}
  }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function dist(x1, y1, x2, y2) { return Math.hypot(x2 - x1, y2 - y1); }
  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  // ==========================================================================
  // 8. MINI GOLF (جولف مصغّر) — 1,200 Offline Levels + Random Online Sync
  // ==========================================================================
  (() => {
    const W = 340, H = 440, BALL_R = 9, HOLE_R = 13;
    const TOTAL_LEVELS = 1200;
    const HANDCRAFTED = [
      { par: 2, tee: [170, 385], hole: [170, 75], walls: [[110, 170, 120, 16]], sand: [], water: [], mover: null },
      { par: 3, tee: [72, 380], hole: [268, 82], walls: [[16, 210, 210, 16], [114, 110, 16, 100]], sand: [[210, 280, 90, 60]], water: [], mover: null },
      { par: 3, tee: [170, 388], hole: [170, 68], walls: [], sand: [], water: [[100, 185, 140, 56]], mover: { x: 170, y: 270, w: 72, h: 14, minX: 60, maxX: 280, vx: 90 } },
      { par: 3, tee: [70, 380], hole: [268, 370], walls: [[162, 130, 16, 294]], sand: [[40, 180, 95, 75]], water: [[210, 180, 95, 75]], mover: null },
      { par: 4, tee: [170, 392], hole: [170, 62], walls: [[16, 300, 120, 16], [204, 300, 120, 16], [100, 140, 140, 16]], sand: [[40, 195, 80, 65], [220, 195, 80, 65]], water: [], mover: { x: 170, y: 225, w: 66, h: 14, minX: 110, maxX: 230, vx: 120 } },
      { par: 4, tee: [65, 390], hole: [275, 65], walls: [[110, 290, 16, 134], [110, 175, 130, 16], [224, 16, 16, 110]], sand: [[155, 250, 90, 80]], water: [[16, 95, 90, 65]], mover: { x: 170, y: 340, w: 60, h: 12, minX: 145, maxX: 290, vx: 110 } }
    ];

    function mulberry32(seed) {
      let a = seed >>> 0;
      return function () {
        a |= 0; a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }

    function getCourse(idx) {
      if (idx < HANDCRAFTED.length) return HANDCRAFTED[idx];
      const rng = mulberry32((idx + 1) * 2654435761);
      const tier = Math.min(4, Math.floor(idx / 200)); // 0..4 progressive difficulty
      const teeX = 56 + Math.floor(rng() * (W - 112));
      const holeX = 56 + Math.floor(rng() * (W - 112));
      const teeY = 365 + Math.floor(rng() * 34);
      const holeY = 58 + Math.floor(rng() * 44);
      const walls = [], sand = [], water = [];

      // 1 to 3 guaranteed-passable horizontal/vertical walls
      const wallCount = 1 + (tier >= 1 ? 1 : 0) + (tier >= 3 && rng() > 0.35 ? 1 : 0);
      for (let i = 0; i < wallCount; i++) {
        const wy = 135 + Math.floor((i + 0.5) * (190 / wallCount)) + Math.floor((rng() - 0.5) * 22);
        const horiz = rng() > 0.25;
        if (horiz) {
          const wLen = 90 + Math.floor(rng() * 105);
          const wx = 16 + Math.floor(rng() * (W - 32 - wLen));
          // Ensure at least a 56px gap on one side
          if (wx > 72 || (W - 16 - (wx + wLen)) > 72) walls.push([wx, wy, wLen, 15]);
        } else {
          const hLen = 70 + Math.floor(rng() * 90);
          const wx = 78 + Math.floor(rng() * (W - 156));
          walls.push([wx, clamp(wy - hLen / 2, 125, 290), 15, hLen]);
        }
      }

      // Sand bunkers
      const sandCount = rng() > 0.25 ? (tier >= 2 && rng() > 0.45 ? 2 : 1) : 0;
      for (let i = 0; i < sandCount; i++) {
        const sw = 58 + Math.floor(rng() * 48), sh = 42 + Math.floor(rng() * 38);
        const sx = 24 + Math.floor(rng() * (W - 48 - sw));
        const sy = 128 + Math.floor(rng() * (195 - sh));
        sand.push([sx, sy, sw, sh]);
      }

      // Water hazards (never overlapping tee or hole)
      const waterCount = (idx >= 12 && rng() > 0.38) ? (tier >= 3 && rng() > 0.6 ? 2 : 1) : 0;
      for (let i = 0; i < waterCount; i++) {
        const ww = 60 + Math.floor(rng() * 54), wh = 36 + Math.floor(rng() * 28);
        const wx = 26 + Math.floor(rng() * (W - 52 - ww));
        const wy = 140 + Math.floor(rng() * (165 - wh));
        water.push([wx, wy, ww, wh]);
      }

      // Moving bumper on higher tiers or periodic holes
      let mover = null;
      if ((idx % 3 === 0) || tier >= 2) {
        const mw = clamp(74 - tier * 6, 46, 74);
        const my = 155 + Math.floor(rng() * 145);
        mover = { x: W / 2, y: my, w: mw, h: 13, minX: 44, maxX: W - 44, vx: (rng() > 0.5 ? 1 : -1) * (80 + tier * 18 + Math.floor(rng() * 25)) };
      }

      const par = 2 + (walls.length >= 2 ? 1 : 0) + (water.length > 0 ? 1 : 0) + (mover ? 1 : 0);
      return { par: Math.min(5, par), tee: [teeX, teeY], hole: [holeX, holeY], walls, sand, water, mover };
    }

    let root = null, screen = 'pick', playMode = 'offline', rafId = null, st = null, drag = null;
    let savedBestLvl = 0;
    try { savedBestLvl = Number(localStorage.getItem('eld5la2_mg_level') || '0') || 0; } catch (e) {}

    function loadHole(idx) {
      const safeIdx = clamp(Math.floor(idx) || 0, 0, TOTAL_LEVELS - 1);
      const c = getCourse(safeIdx);
      st.holeIdx = safeIdx;
      st.course = c;
      st.ball = { x: c.tee[0], y: c.tee[1], vx: 0, vy: 0, r: BALL_R, lastX: c.tee[0], lastY: c.tee[1] };
      st.strokes = 0;
      st.mover = c.mover ? Object.assign({}, c.mover) : null;
      st.phase = 'aim';
      st.msg = `مرحلة ${safeIdx + 1}/${TOTAL_LEVELS} • Par ${c.par} — اسحب الكرة للخلف`;
      if (playMode === 'offline' && safeIdx > savedBestLvl) {
        savedBestLvl = safeIdx;
        try { localStorage.setItem('eld5la2_mg_level', String(savedBestLvl)); } catch (e) {}
      }
    }

    function initGame(startIdx = 0) {
      st = { holeIdx: startIdx, course: null, strokes: 0, scores: [], total: 0, phase: 'aim', ball: null, mover: null, msg: '' };
      loadHole(startIdx);
    }

    function reflectRect(ball, rx, ry, rw, rh) {
      const cx = clamp(ball.x, rx, rx + rw);
      const cy = clamp(ball.y, ry, ry + rh);
      const dx = ball.x - cx, dy = ball.y - cy;
      const d = Math.hypot(dx, dy);
      if (d < ball.r && d > 0) {
        const nx = dx / d, ny = dy / d;
        ball.x = cx + nx * ball.r;
        ball.y = cy + ny * ball.r;
        const vn = ball.vx * nx + ball.vy * ny;
        if (vn < 0) {
          ball.vx -= 1.82 * vn * nx;
          ball.vy -= 1.82 * vn * ny;
          sfx.beep(280, 0.04, 'square', 0.04);
        }
      }
    }

    function inRect(x, y, r) { return x >= r[0] && x <= r[0] + r[2] && y >= r[1] && y <= r[1] + r[3]; }

    function step(dt) {
      const c = st.course; if (!c) return;
      if (st.mover) {
        st.mover.x += st.mover.vx * dt;
        if (st.mover.x - st.mover.w / 2 < st.mover.minX || st.mover.x + st.mover.w / 2 > st.mover.maxX) st.mover.vx *= -1;
      }
      if (st.phase !== 'roll') return;
      const b = st.ball, sub = 4, sdt = dt / sub;
      for (let s = 0; s < sub; s++) {
        b.x += b.vx * sdt; b.y += b.vy * sdt;
        const onSand = c.sand.some(r => inRect(b.x, b.y, r));
        const damp = Math.pow(onSand ? 0.04 : 0.24, sdt);
        b.vx *= damp; b.vy *= damp;

        if (b.x - b.r < 16) { b.x = 16 + b.r; b.vx = Math.abs(b.vx) * 0.85; }
        if (b.x + b.r > W - 16) { b.x = W - 16 - b.r; b.vx = -Math.abs(b.vx) * 0.85; }
        if (b.y - b.r < 16) { b.y = 16 + b.r; b.vy = Math.abs(b.vy) * 0.85; }
        if (b.y + b.r > H - 16) { b.y = H - 16 - b.r; b.vy = -Math.abs(b.vy) * 0.85; }

        c.walls.forEach(w => reflectRect(b, w[0], w[1], w[2], w[3]));
        if (st.mover) reflectRect(b, st.mover.x - st.mover.w / 2, st.mover.y - st.mover.h / 2, st.mover.w, st.mover.h);

        if (c.water.some(r => inRect(b.x, b.y, r))) {
          sfx.beep(190, 0.2, 'sawtooth', 0.08);
          b.x = b.lastX; b.y = b.lastY; b.vx = 0; b.vy = 0;
          st.strokes++;
          st.phase = 'aim';
          st.msg = '💧 وقعت في الماء! +1 ضربة جزاء';
          updateHud(); return;
        }

        if (dist(b.x, b.y, c.hole[0], c.hole[1]) < HOLE_R + 2 && Math.hypot(b.vx, b.vy) < 430) {
          sfx.win();
          b.vx = 0; b.vy = 0;
          st.scores.push(st.strokes);
          st.total += st.strokes;
          const diff = st.strokes - c.par;
          const label = st.strokes === 1 ? 'Hole in One! 🌟' : (diff <= -2 ? 'Eagle! 🦅' : (diff === -1 ? 'Birdie! 🔥' : (diff === 0 ? 'Par ✓' : `+${diff}`)));
          st.msg = `⛳ دخلت! ${label} (${st.strokes} ضربات)`;
          st.phase = 'hole';
          updateHud();
          setTimeout(() => {
            if (screen !== 'play') return;
            if (playMode === 'online') {
              const nextRand = Math.floor(Math.random() * TOTAL_LEVELS);
              if (typeof NetRoom !== 'undefined' && NetRoom.isHost) NetRoom.broadcast({ t: 'mg_hole', idx: nextRand });
              loadHole(nextRand);
              updateHud();
            } else {
              loadHole((st.holeIdx + 1) % TOTAL_LEVELS);
              updateHud();
            }
          }, 1100);
          return;
        }
      }
      if (Math.hypot(b.vx, b.vy) < 7) { b.vx = 0; b.vy = 0; st.phase = 'aim'; updateHud(); }
    }

    function draw(ctx) {
      const c = st.course; if (!c) return;
      const fg = ctx.createLinearGradient(0, 0, W, H);
      fg.addColorStop(0, '#92400e'); fg.addColorStop(0.5, '#451a03'); fg.addColorStop(1, '#290f02');
      ctx.fillStyle = fg; ctx.fillRect(0, 0, W, H);

      const tg = ctx.createRadialGradient(W * 0.45, H * 0.42, 20, W / 2, H / 2, H * 0.65);
      tg.addColorStop(0, '#4ade80'); tg.addColorStop(0.55, '#16a34a'); tg.addColorStop(1, '#14532d');
      ctx.fillStyle = tg; ctx.fillRect(16, 16, W - 32, H - 32);

      for (let y = 16; y < H - 16; y += 34) {
        ctx.fillStyle = ((y / 34) | 0) % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
        ctx.fillRect(16, y, W - 32, 34);
      }
      ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 3;
      ctx.strokeRect(17, 17, W - 34, H - 34);

      c.sand.forEach(r => {
        ctx.fillStyle = '#d97706'; ctx.fillRect(r[0] - 2, r[1] - 2, r[2] + 4, r[3] + 4);
        const sg = ctx.createLinearGradient(r[0], r[1], r[0] + r[2], r[1] + r[3]);
        sg.addColorStop(0, '#fef3c7'); sg.addColorStop(1, '#e5b970');
        ctx.fillStyle = sg; ctx.fillRect(r[0], r[1], r[2], r[3]);
        ctx.strokeStyle = 'rgba(180,83,9,0.18)'; ctx.lineWidth = 1;
        for (let y = r[1] + 8; y < r[1] + r[3]; y += 9) { ctx.beginPath(); ctx.moveTo(r[0] + 4, y); ctx.lineTo(r[0] + r[2] - 4, y); ctx.stroke(); }
      });

      c.water.forEach(r => {
        ctx.fillStyle = '#075985'; ctx.fillRect(r[0] - 2, r[1] - 2, r[2] + 4, r[3] + 4);
        const wg = ctx.createLinearGradient(r[0], r[1], r[0], r[1] + r[3]);
        wg.addColorStop(0, '#38bdf8'); wg.addColorStop(1, '#0369a1');
        ctx.fillStyle = wg; ctx.fillRect(r[0], r[1], r[2], r[3]);
        ctx.strokeStyle = 'rgba(255,255,255,0.32)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(r[0] + 10, r[1] + 14); ctx.lineTo(r[0] + r[2] - 26, r[1] + 14); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(r[0] + 24, r[1] + r[3] - 14); ctx.lineTo(r[0] + r[2] - 12, r[1] + r[3] - 14); ctx.stroke();
      });

      c.walls.forEach(w => {
        ctx.fillStyle = 'rgba(2,6,23,0.34)'; ctx.fillRect(w[0] + 3, w[1] + 5, w[2], w[3]);
        const wg = ctx.createLinearGradient(w[0], w[1], w[0], w[1] + w[3]);
        wg.addColorStop(0, '#b45309'); wg.addColorStop(0.5, '#78350f'); wg.addColorStop(1, '#451a03');
        ctx.fillStyle = wg; ctx.fillRect(w[0], w[1], w[2], w[3]);
        ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(w[0], w[1], w[2], 3);
      });

      if (st.mover) {
        const mx = st.mover.x - st.mover.w / 2, my = st.mover.y - st.mover.h / 2;
        ctx.fillStyle = 'rgba(2,6,23,0.38)'; ctx.fillRect(mx + 2, my + 4, st.mover.w, st.mover.h);
        const mg = ctx.createLinearGradient(mx, my, mx, my + st.mover.h);
        mg.addColorStop(0, '#fda4af'); mg.addColorStop(0.5, '#dc2626'); mg.addColorStop(1, '#7f1d1d');
        ctx.fillStyle = mg; ctx.fillRect(mx, my, st.mover.w, st.mover.h);
        ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 1.5; ctx.strokeRect(mx, my, st.mover.w, st.mover.h);
      }

      ctx.fillStyle = '#020617'; ctx.beginPath(); ctx.arc(c.hole[0], c.hole[1], HOLE_R + 1, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(c.hole[0] + 6, c.hole[1] + 2, 10, 4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(c.hole[0], c.hole[1]); ctx.lineTo(c.hole[0], c.hole[1] - 34); ctx.stroke();
      const flg = ctx.createLinearGradient(c.hole[0], c.hole[1] - 34, c.hole[0] + 20, c.hole[1] - 18);
      flg.addColorStop(0, '#f87171'); flg.addColorStop(1, '#b91c1c');
      ctx.fillStyle = flg;
      ctx.beginPath(); ctx.moveTo(c.hole[0], c.hole[1] - 34); ctx.lineTo(c.hole[0] + 21, c.hole[1] - 25); ctx.lineTo(c.hole[0], c.hole[1] - 16); ctx.closePath(); ctx.fill();

      if (drag && st.phase === 'aim') {
        const dx = st.ball.x - drag.x, dy = st.ball.y - drag.y;
        const rawLen = Math.hypot(dx, dy);
        const len = Math.min(rawLen, 115);
        const nx = dx / (rawLen || 1), ny = dy / (rawLen || 1);
        ctx.strokeStyle = len > 80 ? '#ef4444' : '#fde047'; ctx.lineWidth = 3.5; ctx.setLineDash([6, 5]);
        ctx.beginPath(); ctx.moveTo(st.ball.x, st.ball.y); ctx.lineTo(st.ball.x + nx * len * 1.4, st.ball.y + ny * len * 1.4); ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.fillStyle = 'rgba(2,6,23,0.38)';
      ctx.beginPath(); ctx.ellipse(st.ball.x + 2, st.ball.y + 4, st.ball.r, st.ball.r * 0.72, 0, 0, Math.PI * 2); ctx.fill();
      const bg = ctx.createRadialGradient(st.ball.x - 3, st.ball.y - 3, 1, st.ball.x, st.ball.y, st.ball.r);
      bg.addColorStop(0, '#ffffff'); bg.addColorStop(0.7, '#e2e8f0'); bg.addColorStop(1, '#64748b');
      ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(st.ball.x, st.ball.y, st.ball.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#334155'; ctx.lineWidth = 1; ctx.stroke();
    }

    function updateHud() {
      const m = document.getElementById('mgMsg'); if (m) m.textContent = st.msg;
      const h = document.getElementById('mgHole'); if (h) h.textContent = `${st.holeIdx + 1}/${TOTAL_LEVELS}`;
      const s = document.getElementById('mgStr'); if (s) s.textContent = st.strokes;
      const inp = document.getElementById('mgJumpInp'); if (inp) inp.value = st.holeIdx + 1;
    }

    function startLoop() {
      stopLoop();
      const cv = document.getElementById('mgCanvas'); if (!cv) return;
      const ctx = cv.getContext('2d');
      let last = performance.now();
      function tick(now) {
        if (screen !== 'play' || !document.getElementById('mgCanvas')) return;
        const dt = Math.min(0.033, (now - last) / 1000); last = now;
        step(dt); draw(ctx);
        rafId = requestAnimationFrame(tick);
      }
      rafId = requestAnimationFrame(tick);
    }
    function stopLoop() { if (rafId) { cancelAnimationFrame(rafId); rafId = null; } }

    function handleNet(d) {
      if (!d) return;
      if (d.t === 'mg_hole' && typeof d.idx === 'number') {
        loadHole(d.idx);
        updateHud();
      }
    }

    function render() {
      if (!root) return; stopLoop();
      if (screen === 'pick') {
        const opts = globalPlayMode === 'online'
          ? [{ id: 'online_2', label: '🌐 أونلاين عشوائي (1 ضد 1)', desc: 'نفس المرحلة العشوائية من 1200 ملعب', icon: '⛳', primary: true }]
          : [
              { id: 'seq', label: `⛳ أوفلاين (1,200 مرحلة)`, desc: savedBestLvl > 0 ? `أكمل من المرحلة ${savedBestLvl + 1}` : 'تحدي متدرج من السهل للأسطوري', icon: '🏆', primary: true },
              { id: 'rand', label: '🎲 مرحلة عشوائية فورية', desc: 'اختيار عشوائي من الـ1,200 ملعب', icon: '🎲', primary: false }
            ];
        root.innerHTML = renderPlayerCountPicker('جولف مصغّر', '⛳', globalPlayMode, opts, 'minigolf');
        document.querySelectorAll('.pick-game-mode').forEach(b => b.addEventListener('click', () => {
          sfx.tap();
          const m = b.dataset.pickMode;
          if (m === 'online_2') { playMode = 'online'; screen = 'net'; if (typeof NetRoom !== 'undefined') NetRoom.cleanup(); }
          else if (m === 'rand') { playMode = 'offline'; initGame(Math.floor(Math.random() * TOTAL_LEVELS)); screen = 'play'; }
          else { playMode = 'offline'; initGame(savedBestLvl || 0); screen = 'play'; }
          render();
        }));
        return;
      }
      if (screen === 'net') {
        root.innerHTML = NetRoom.renderRoomUI('جولف مصغّر', 'ملاعب عشوائية أونلاين', 'minigolf');
        const cb = document.getElementById('nrCancelBtn'); if (cb) cb.addEventListener('click', () => { NetRoom.cleanup(); screen = 'pick'; render(); });
        const cr = document.getElementById('nrCreateBtn'); if (cr) cr.addEventListener('click', () => NetRoom.host('dw-mg-', document.getElementById('nrNameInp').value, 2, 2, {
          onStart: () => {
            const firstIdx = Math.floor(Math.random() * TOTAL_LEVELS);
            initGame(firstIdx); screen = 'play';
            NetRoom.broadcast({ t: 'mg_hole', idx: firstIdx });
            render();
          }, onData: handleNet, onChange: render
        }));
        const jn = document.getElementById('nrJoinBtn'); if (jn) jn.addEventListener('click', () => NetRoom.join('dw-mg-', document.getElementById('nrCodeInp').value, document.getElementById('nrNameInp').value, {
          onStart: () => { initGame(Math.floor(Math.random() * TOTAL_LEVELS)); screen = 'play'; render(); }, onData: handleNet, onChange: render
        }));
        return;
      }

      root.innerHTML = `
        <div class="flex flex-col items-center gap-2 flex-1 justify-between py-1">
          <div class="w-full max-w-[340px] flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-2xl bg-slate-900/90 border border-emerald-400/30 text-white text-[11px] font-black">
            <span>مرحلة <b id="mgHole">${st.holeIdx + 1}/${TOTAL_LEVELS}</b></span>
            <div class="flex items-center gap-1">
              <button id="mgPrev" class="tap-btn px-2 py-0.5 rounded bg-slate-700 text-xs">◀</button>
              <input id="mgJumpInp" type="number" min="1" max="${TOTAL_LEVELS}" value="${st.holeIdx + 1}" class="w-14 text-center rounded bg-slate-800 border border-slate-600 text-amber-300 text-[11px] py-0.5" />
              <button id="mgGo" class="tap-btn px-1.5 py-0.5 rounded bg-emerald-600 text-[10px]">انتقال</button>
              <button id="mgRand" class="tap-btn px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 text-[10px]">🎲</button>
              <button id="mgNext" class="tap-btn px-2 py-0.5 rounded bg-slate-700 text-xs">▶</button>
            </div>
            <span>ضربات: <b id="mgStr">${st.strokes}</b></span>
          </div>
          <div id="mgMsg" class="text-xs font-black text-emerald-200 text-center">${st.msg}</div>
          <canvas id="mgCanvas" width="${W}" height="${H}" style="width:100%;max-width:340px;max-height:68vh;aspect-ratio:${W}/${H};border-radius:16px;border:3px solid #10b981;touch-action:none;"></canvas>
          <div class="text-[10px] font-bold text-slate-400">اسحب من الكرة للخلف • ${TOTAL_LEVELS.toLocaleString('en')} مرحلة أوفلاين + عشوائي أونلاين</div>
        </div>`;

      document.getElementById('mgPrev').addEventListener('click', () => { sfx.tap(); loadHole(Math.max(0, st.holeIdx - 1)); updateHud(); });
      document.getElementById('mgNext').addEventListener('click', () => { sfx.tap(); loadHole((st.holeIdx + 1) % TOTAL_LEVELS); updateHud(); });
      document.getElementById('mgRand').addEventListener('click', () => {
        sfx.tap();
        const rIdx = Math.floor(Math.random() * TOTAL_LEVELS);
        loadHole(rIdx);
        if (playMode === 'online' && typeof NetRoom !== 'undefined' && NetRoom.isHost) NetRoom.broadcast({ t: 'mg_hole', idx: rIdx });
        updateHud();
      });
      document.getElementById('mgGo').addEventListener('click', () => {
        const val = Number(document.getElementById('mgJumpInp').value) || 1;
        loadHole(clamp(val - 1, 0, TOTAL_LEVELS - 1));
        updateHud();
      });

      const cv = document.getElementById('mgCanvas');
      const ptOf = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * (cv.width / r.width), y: (e.clientY - r.top) * (cv.height / r.height) }; };
      cv.addEventListener('pointerdown', e => {
        if (st.phase !== 'aim') return;
        const p = ptOf(e);
        if (dist(p.x, p.y, st.ball.x, st.ball.y) < 40) { cv.setPointerCapture(e.pointerId); drag = p; }
      });
      cv.addEventListener('pointermove', e => { if (drag) drag = ptOf(e); });
      cv.addEventListener('pointerup', () => {
        if (!drag) return;
        const dx = st.ball.x - drag.x, dy = st.ball.y - drag.y;
        const len = Math.hypot(dx, dy); drag = null;
        if (len > 10) {
          st.ball.lastX = st.ball.x; st.ball.lastY = st.ball.y;
          const pwr = Math.min(len * 5.2, 610);
          st.ball.vx = (dx / len) * pwr; st.ball.vy = (dy / len) * pwr;
          st.strokes++; st.phase = 'roll';
          sfx.beep(480, 0.05, 'triangle', 0.08);
          updateHud();
        }
      });
      startLoop();
    }

    registerGame({
      id: 'minigolf', title: 'جولف مصغّر', subtitle: '1,200+ مرحلة أوفلاين • عشوائي أونلاين',
      icon: '⛳', badge: 'جديد 🔥', category: 'action', bgClass: 'bg-emerald-700/20 border border-emerald-400/40',
      mount(c) { root = c; screen = 'pick'; render(); },
      unmount() { stopLoop(); if (typeof NetRoom !== 'undefined') NetRoom.cleanup(); root = null; }
    });
  })();

  // ==========================================================================
  // 9. EGYPTIAN MONOPOLY (بنك الحظ المصري) — Person Tokens + Step Walk + Official Rules + Nano Banana Map
  // ==========================================================================
  (() => {
    const BOARD = [
      { n: 'انطلق', t: 'go', ic: '🚩', bg: '#fef3c7' },
      { n: 'شبرا', t: 'prop', c: '#a16207', p: 60, r: 10, ic: '🏘️' },
      { n: 'حظك', t: 'chance', ic: '🎁', bg: '#fce7f3' },
      { n: 'إمبابة', t: 'prop', c: '#a16207', p: 60, r: 12, ic: '🌉' },
      { n: 'ضريبة', t: 'tax', amt: 100, ic: '💸', bg: '#fee2e2' },
      { n: 'رمسيس', t: 'prop', c: '#475569', p: 150, r: 25, ic: '🚂' },
      { n: 'وسط البلد', t: 'prop', c: '#0284c7', p: 100, r: 16, ic: '🏛️' },
      { n: 'السجن', t: 'jail', ic: '🔒', bg: '#e2e8f0' },
      { n: 'المعادي', t: 'prop', c: '#0284c7', p: 120, r: 20, ic: '🌳' },
      { n: 'مدينة نصر', t: 'prop', c: '#db2777', p: 140, r: 24, ic: '🏢' },
      { n: 'مفاجأة', t: 'chance', ic: '✨', bg: '#fce7f3' },
      { n: 'الزمالك', t: 'prop', c: '#db2777', p: 160, r: 28, ic: '🗼' },
      { n: 'راحة', t: 'free', ic: '☕', bg: '#dcfce7' },
      { n: 'الإسكندرية', t: 'prop', c: '#ea580c', p: 180, r: 32, ic: '🌊' },
      { n: 'الغردقة', t: 'prop', c: '#ea580c', p: 200, r: 36, ic: '🐠' },
      { n: 'حظك', t: 'chance', ic: '🎁', bg: '#fce7f3' },
      { n: 'الأقصر', t: 'prop', c: '#dc2626', p: 220, r: 40, ic: '🏺' },
      { n: 'أسوان', t: 'prop', c: '#dc2626', p: 240, r: 44, ic: '⛵' },
      { n: 'للسجن!', t: 'gotojail', ic: '🚔', bg: '#fee2e2' },
      { n: 'شرم الشيخ', t: 'prop', c: '#16a34a', p: 260, r: 50, ic: '🏝️' },
      { n: 'التجمع', t: 'prop', c: '#16a34a', p: 280, r: 56, ic: '🏡' },
      { n: 'المترو', t: 'prop', c: '#475569', p: 180, r: 32, ic: '🚇' },
      { n: 'الساحل', t: 'prop', c: '#2563eb', p: 320, r: 68, ic: '🏖️' },
      { n: 'الشيخ زايد', t: 'prop', c: '#2563eb', p: 360, r: 78, ic: '🏙️' }
    ];
    const RING_COORDS = [
      [7,7],[6,7],[5,7],[4,7],[3,7],[2,7],[1,7],
      [1,6],[1,5],[1,4],[1,3],[1,2],[1,1],
      [2,1],[3,1],[4,1],[5,1],[6,1],[7,1],
      [7,2],[7,3],[7,4],[7,5],[7,6]
    ];
    const CHANCE = [
      { m: '🎉 مكافأة عمل! +150 جنيه', f: p => p.cash += 150 },
      { m: '💸 مخالفة مرور! -75 جنيه', f: p => p.cash -= 75 },
      { m: '🎁 كسبت في مسابقة! +100 جنيه', f: p => p.cash += 100 },
      { m: '🏥 فاتورة علاج! -50 جنيه', f: p => p.cash -= 50 },
      { m: '🚀 ارجع لخانة انطلق واستلم 200 جنيه', f: p => { p.pos = 0; p.cash += 200; } },
      { m: '🚔 للأسف تم إرسالك للسجن!', f: p => { p.pos = 7; p.jail = 3; } }
    ];
    const COLORS = ['#0284c7', '#e11d48', '#ca8a04', '#16a34a'];
    const JAIL_FINE = 50;

    let root = null, screen = 'pick', st = null, botTimer = null, walkTimer = null, isMoving = false;

    function mnPlay(kind) {
      if (window.GameSFX) window.GameSFX.play('monopoly', kind);
      else if (kind === 'win') sfx.win();
      else sfx.tap();
    }

    function personTokenSvg(color, isActive, name) {
      const sz = isActive ? 22 : 18;
      return `<span title="${name}" style="display:inline-flex;align-items:center;justify-content:center;width:${sz}px;height:${sz + 4}px;filter:drop-shadow(0 2px 3px rgba(0,0,0,0.65));${isActive ? 'transform:scale(1.12);z-index:10;' : 'z-index:6;'}">
        <svg viewBox="0 0 24 28" width="${sz}" height="${sz + 4}">
          <circle cx="12" cy="7" r="5.2" fill="${color}" stroke="#ffffff" stroke-width="2.2"/>
          <path d="M3 25 C3 16.5 7 13.5 12 13.5 C17 13.5 21 16.5 21 25 Z" fill="${color}" stroke="#ffffff" stroke-width="2.2" stroke-linejoin="round"/>
          <circle cx="10.2" cy="6.6" r="1" fill="#ffffff"/>
          <circle cx="13.8" cy="6.6" r="1" fill="#ffffff"/>
        </svg>
      </span>`;
    }

    function initGame(numPlayers, vsBot) {
      clearTimeout(botTimer); clearTimeout(walkTimer); isMoving = false;
      st = {
        players: Array.from({ length: numPlayers }, (_, i) => ({
          id: i, name: vsBot && i > 0 ? `بوت ${i}` : (i === 0 ? 'أنت' : `لاعب ${i + 1}`),
          isBot: vsBot && i > 0, cash: 1200, pos: 0, jail: 0, alive: true, color: COLORS[i]
        })),
        owners: {},
        turn: 0,
        dice: [1, 1],
        doubles: false,
        doublesStreak: 0,
        hasRolled: false,
        phase: 'roll',
        log: 'ارمِ النرد لبدء بنك الحظ المصري!'
      };
    }

    function cur() { return st.players[st.turn]; }
    function alivePlayers() { return st.players.filter(p => p.alive); }

    function checkWin() {
      const a = alivePlayers();
      if (a.length === 1) {
        st.phase = 'over';
        st.log = `🏆 فاز ${a[0].name} ببنك الحظ المصري (${a[0].cash} ج)!`;
        if (window.launchWinConfetti) window.launchWinConfetti({ particleCount: 95, spread: 80 });
        mnPlay('win');
        showRoundEnd(st.log);
        return true;
      }
      return false;
    }

    function nextTurn() {
      if (checkWin()) { render(); return; }
      let tries = 0;
      do { st.turn = (st.turn + 1) % st.players.length; tries++; } while (!cur().alive && tries < 6);
      st.doubles = false;
      st.doublesStreak = 0;
      st.hasRolled = false;
      st.phase = 'roll';
      render();
      if (cur().isBot) botTimer = setTimeout(doRoll, 750);
    }

    function walkSteps(p, totalSteps, onArrive) {
      isMoving = true;
      let left = totalSteps;
      let passedGo = false;
      function stepOnce() {
        if (!root || !st) { isMoving = false; return; }
        if (left <= 0) {
          isMoving = false;
          if (passedGo) {
            p.cash += 200;
            mnPlay('coin');
            st.log = `${p.name} عدّى خانة انطلق واستلم +200 ج! `;
          }
          onArrive();
          return;
        }
        const prev = p.pos;
        p.pos = (p.pos + 1) % BOARD.length;
        if (p.pos === 0 && prev === BOARD.length - 1) passedGo = true;
        left--;
        st.log = `🚶 ${p.name} بيتحرك... (${totalSteps - left}/${totalSteps}) — ${BOARD[p.pos].n}`;
        mnPlay('step');
        render();
        walkTimer = setTimeout(stepOnce, 250);
      }
      stepOnce();
    }

    function applySpace(p) {
      const sp = BOARD[p.pos];
      if (sp.t === 'tax') {
        p.cash -= sp.amt;
        st.log = `${p.name} دفع ضريبة ${sp.amt} ج`;
      } else if (sp.t === 'chance') {
        const ch = CHANCE[Math.floor(Math.random() * CHANCE.length)];
        ch.f(p);
        st.log = `${p.name}: ${ch.m}`;
        if (p.jail > 0) { st.doubles = false; mnPlay('jail'); }
      } else if (sp.t === 'gotojail') {
        p.pos = 7; p.jail = 3; st.doubles = false; st.doublesStreak = 0;
        mnPlay('jail');
        st.log = `🚔 ${p.name} دخل السجن! (ادفع ${JAIL_FINE} ج للخروج أو ارمِ دوبل خلال 3 أدوار)`;
      } else if (sp.t === 'prop') {
        const own = st.owners[p.pos];
        if (!own) {
          if (p.isBot) {
            if (p.cash >= sp.p + 100) {
              p.cash -= sp.p; st.owners[p.pos] = { id: p.id, lvl: 0 };
              mnPlay('coin');
              st.log = `${p.name} اشترى ${sp.n} بـ ${sp.p} ج`;
            } else st.log = `${p.name} مرّ على ${sp.n}`;
          } else if (p.cash >= sp.p) {
            st.phase = 'buy'; st.log = `هل تشتري ${sp.n} (رقم ${p.pos + 1}) بـ ${sp.p} جنيه؟`; render(); return;
          } else st.log = `معكش تشتري ${sp.n} (${sp.p} ج)`;
        } else if (own.id !== p.id) {
          const owner = st.players[own.id];
          const sameColorAll = BOARD.filter(x => x.t === 'prop' && x.c === sp.c);
          const hasMono = sameColorAll.every(x => { const idx = BOARD.indexOf(x); return st.owners[idx] && st.owners[idx].id === own.id; });
          const rent = sp.r * (1 + own.lvl) * (hasMono && own.lvl === 0 ? 2 : 1);
          p.cash -= rent; owner.cash += rent;
          mnPlay('coin');
          st.log = `💸 ${p.name} دفع إيجار ${rent} ج لـ ${owner.name} (${sp.n}${hasMono && own.lvl === 0 ? ' • مجموعة كاملة×2' : ''})`;
        } else if (!p.isBot) {
          st.phase = 'manage'; st.log = `أنت تملك ${sp.n} — يمكنك تطويرها أو إكمال الدور`; render(); return;
        }
      } else if (sp.t === 'jail') {
        st.log = `${p.name} في زيارة للسجن فقط`;
      } else if (sp.t === 'free') {
        st.log = `${p.name} في استراحة مجانية ☕`;
      }
      function ownedIndicesOf(pl) {
        return Object.keys(st.owners).map(Number).filter(k => st.owners[k] && st.owners[k].id === pl.id);
      }
      function sellValueOf(idx) {
        const s = BOARD[idx];
        const o = st.owners[idx];
        if (!s || !o) return 0;
        return Math.round(s.p * 0.5) + (o.lvl || 0) * 40;
      }
      if (p.cash < 0) {
        if (p.isBot) {
          // Bot auto-sells cheapest properties to cover debt
          let safety = 12;
          while (p.cash < 0 && ownedIndicesOf(p).length && safety-- > 0) {
            const list = ownedIndicesOf(p).sort((a, b) => sellValueOf(a) - sellValueOf(b));
            const idx = list[0];
            const val = sellValueOf(idx);
            delete st.owners[idx];
            p.cash += val;
            st.log = `💰 ${p.name} باع ${BOARD[idx].n} (+${val} ج) لتسديد ديونه`;
          }
        } else if (ownedIndicesOf(p).length) {
          st.phase = 'sell_debt';
          st.sellOpen = true;
          st.log = `⚠️ رصيدك سالب (${p.cash} ج)! بيع/ارهن أرض لتغطية الدين`;
          render();
          return;
        }
        if (p.cash < 0) {
          p.alive = false;
          Object.keys(st.owners).forEach(k => { if (st.owners[k].id === p.id) delete st.owners[k]; });
          st.log = `💥 ${p.name} أفلس وخرج من اللعبة!`;
        }
      }
      if (p.isBot) {
        st.phase = st.doubles && p.jail === 0 ? 'roll' : 'end';
        render();
        botTimer = setTimeout(st.doubles && p.jail === 0 ? doRoll : nextTurn, 850);
      } else {
        st.phase = st.doubles && p.jail === 0 ? 'roll' : 'manage';
        if (st.doubles && p.jail === 0) st.log += ' • 🎲 دوبل! دور إضافي';
        render();
      }
    }

    function payJailFineAndExit() {
      if (isMoving) return;
      const p = cur();
      if (p.jail <= 0) return;
      p.cash -= JAIL_FINE;
      p.jail = 0;
      mnPlay('coin');
      st.log = `🔓 ${p.name} دفع غرامة ${JAIL_FINE} ج وخرج من السجن! ارمِ النرد الآن`;
      st.phase = 'roll';
      render();
    }

    function doRoll() {
      if (isMoving) return;
      const p = cur();
      const d1 = 1 + Math.floor(Math.random() * 6), d2 = 1 + Math.floor(Math.random() * 6);
      st.dice = [d1, d2];
      const isDouble = (d1 === d2);
      mnPlay('dice');

      // Official Jail rule: roll doubles to exit free, else lose 1 turn; on 3rd turn pay mandatory fine & move
      if (p.jail > 0) {
        if (p.isBot && p.cash >= JAIL_FINE + 250 && p.jail === 3) {
          p.cash -= JAIL_FINE; p.jail = 0;
          st.log = `🔓 ${p.name} دفع غرامة ${JAIL_FINE} ج وخرج من السجن`;
          walkSteps(p, d1 + d2, () => applySpace(p));
          return;
        }
        if (isDouble) {
          p.jail = 0;
          st.doubles = false; // official rule: doubles leaving jail do NOT grant an extra roll
          st.log = `🎉 ${p.name} رمى دوبل (${d1}-${d2}) وخرج من السجن مجاناً!`;
          walkSteps(p, d1 + d2, () => applySpace(p));
          return;
        }
        p.jail--;
        if (p.jail <= 0) {
          p.cash -= JAIL_FINE;
          mnPlay('coin');
          st.log = `⚖️ ${p.name} أكمل 3 محاولات — دفع غرامة ${JAIL_FINE} ج وخرج!`;
          walkSteps(p, d1 + d2, () => applySpace(p));
          return;
        }
        mnPlay('jail');
        st.doubles = false;
        st.log = `🔒 ${p.name} لم يحصل على دوبل (${d1}-${d2}) — متبقي ${p.jail} محاولة في السجن`;
        st.phase = 'end';
        render();
        if (p.isBot) botTimer = setTimeout(nextTurn, 750);
        return;
      }

      st.doubles = isDouble;
      st.doublesStreak = isDouble ? (st.doublesStreak + 1) : 0;
      if (st.doublesStreak >= 3) {
        p.pos = 7; p.jail = 3; st.doubles = false; st.doublesStreak = 0;
        mnPlay('jail');
        st.log = `🚔 ${p.name} رمى 3 مرات دوبل ورا بعض — دخل السجن!`;
        st.phase = 'end'; render();
        if (p.isBot) botTimer = setTimeout(nextTurn, 850);
        return;
      }
      st.hasRolled = true;
      walkSteps(p, d1 + d2, () => applySpace(p));
    }

    function render() {
      if (!root) return;
      clearTimeout(botTimer);
      if (screen === 'pick') {
        const opts = [
          { id: 'bot3', label: '🤖 أنت ضد 2 بوت', desc: 'رقعة بنك الحظ المصرية المرسومة', icon: '🏦', primary: true },
          { id: 'duo', label: '👥 لاعبين (نفس التليفون)', desc: 'منافسة مباشرة مع صاحبك', icon: '🎲', primary: false },
          { id: 'p3', label: '👥 3 لاعبين (نفس التليفون)', desc: 'أراضي وإيجارات وتطوير بيوت', icon: '🔥', primary: false }
        ];
        root.innerHTML = renderPlayerCountPicker('بنك الحظ المصري', '🏦', 'offline', opts, 'monopoly');
        document.querySelectorAll('.pick-game-mode').forEach(b => b.addEventListener('click', () => {
          mnPlay('tap');
          const m = b.dataset.pickMode;
          if (m === 'bot3') initGame(3, true);
          else if (m === 'duo') initGame(2, false);
          else initGame(3, false);
          screen = 'play'; render();
        }));
        return;
      }

      const p = cur();
      const sp = BOARD[p.pos];
      const ownHere = st.owners[p.pos];
      const canUpgradeHere = sp.t === 'prop' && ownHere && ownHere.id === p.id && ownHere.lvl < 3 && p.cash >= 80 && !p.isBot && !isMoving;
      const myPropIndices = Object.keys(st.owners).map(Number).filter(k => st.owners[k] && st.owners[k].id === p.id);
      const myPropsCount = myPropIndices.length;

      root.innerHTML = `
        <div class="max-w-[392px] mx-auto w-full flex flex-col gap-2 flex-1 justify-between py-1">
          <div class="grid gap-1.5" style="grid-template-columns:repeat(${st.players.length},minmax(0,1fr))">
            ${st.players.map(pl => {
              const cnt = Object.values(st.owners).filter(o => o.id === pl.id).length;
              return `<div class="px-2 py-1.5 rounded-xl border-2 text-center ${pl.id===p.id?'bg-amber-50 border-amber-500':'bg-slate-900/90 border-slate-700'} ${pl.alive?'':'opacity-40'}">
                <div class="text-[10px] font-black truncate flex items-center justify-center gap-1" style="color:${pl.color}">
                  ${pl.jail > 0 ? '🔒' : '●'} ${pl.name}
                </div>
                <div class="text-[11px] font-black ${pl.id===p.id?'text-slate-900':'text-white'}">${pl.cash} ج <span class="text-[9px] opacity-75">(${cnt} أرض)</span></div>
              </div>`;
            }).join('')}
          </div>

          <div class="relative rounded-2xl p-1.5 border-4 border-amber-800 shadow-xl" style="background:linear-gradient(145deg,#fef3c7,#fde68a 55%,#f5e6c8);">
            <div style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));grid-template-rows:repeat(7,minmax(49px,auto));gap:2px;">
              ${BOARD.map((s, idx) => {
                const [col, row] = RING_COORDS[idx];
                const own = st.owners[idx];
                const here = st.players.filter(pl => pl.alive && pl.pos === idx);
                const bg = s.bg || '#fffdf5';
                const borderCol = own ? st.players[own.id].color : '#92400e';
                const isActiveHere = here.some(h => h.id === p.id);
                return `<div style="grid-column:${col};grid-row:${row};background:${bg};border:${isActiveHere ? '2.5px' : '1.5px'} solid ${isActiveHere ? '#f59e0b' : borderCol};border-radius:7px;position:relative;display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:1px 1px 2px;overflow:visible;">
                  ${s.c ? `<div style="width:100%;height:7px;background:${s.c};border-radius:4px 4px 0 0;margin-top:-1px;"></div>` : `<div style="height:2px;"></div>`}
                  <span style="position:absolute;top:${s.c ? '7px' : '1px'};left:2px;font-size:6.5px;font-weight:900;color:#475569;">${idx + 1}</span>
                  <div style="font-size:12px;line-height:1;">${s.ic}</div>
                  <div style="font-size:6.5px;font-weight:900;color:#0f172a;text-align:center;line-height:1.05;max-width:100%;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;">${s.n}</div>
                  <div style="font-size:6px;font-weight:800;color:${own ? st.players[own.id].color : '#92400e'};line-height:1;">${own ? '🏠'.repeat(Math.max(1, own.lvl)) : (s.p ? s.p + 'ج' : (s.amt ? '-' + s.amt : ''))}</div>
                  ${here.length ? `<div style="position:absolute;top:50%;left:50%;transform:translate(-50%,-58%);display:flex;align-items:flex-end;gap:-4px;pointer-events:none;z-index:12;">${here.map(h => personTokenSvg(h.color, h.id === p.id, h.name)).join('')}</div>` : ''}
                </div>`;
              }).join('')}

              <div style="grid-column:2/7;grid-row:2/7;position:relative;overflow:hidden;border-radius:14px;border:3px solid #92400e;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:6px;text-align:center;">
                <img src="assets/monopoly-center.jpg" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0.42;pointer-events:none;"/>
                <div style="position:relative;z-index:2;background:rgba(255,251,235,0.88);border:2px solid #b45309;border-radius:16px;padding:7px 9px;width:96%;display:flex;flex-direction:column;align-items:center;gap:3px;">
                  <div class="text-[11px] font-black text-emerald-950">🏦 بنك الحظ المصري</div>
                  <div class="px-2.5 py-0.5 rounded-full bg-white border border-amber-600/70 text-sm font-black text-slate-900">🎲 ${st.dice[0]} • ${st.dice[1]}</div>
                  <div class="text-[10px] font-black text-slate-900 leading-snug">${st.log}</div>
                  <div class="text-[9px] font-bold text-emerald-900">دور: ${p.name} • معاك ${myPropsCount} أملاك</div>
                </div>
              </div>
            </div>
          </div>

          <div class="flex flex-wrap gap-2">
            ${st.phase === 'roll' && !p.isBot && !isMoving && p.jail > 0 ? `
              <button id="mnJailPay" class="tap-btn flex-1 py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs">🔓 ادفع ${JAIL_FINE} ج للخروج</button>
              <button id="mnRoll" class="tap-btn flex-1 py-2.5 rounded-xl bg-amber-500 text-slate-950 font-black text-xs">🎲 جرّب دوبل (${p.jail} محاولة)</button>
            ` : ''}
            ${st.phase === 'roll' && !p.isBot && !isMoving && p.jail === 0 ? `<button id="mnRoll" class="tap-btn flex-1 py-2.5 rounded-xl bg-amber-500 text-slate-950 font-black text-sm">🎲 ${st.doubles ? 'رمية دوبل إضافية!' : 'ارمِ النرد'}</button>` : ''}
            ${isMoving ? `<div class="flex-1 py-2.5 rounded-xl bg-slate-800 text-amber-300 font-black text-xs text-center">🚶 جاري التحرك...</div>` : ''}
            ${st.phase === 'buy' && !isMoving ? `
              <button id="mnBuy" class="tap-btn flex-1 py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs">🛒 شراء ${sp.n} (${sp.p} ج)</button>
              <button id="mnPass" class="tap-btn px-4 py-2.5 rounded-xl bg-slate-700 text-white font-black text-xs">تخطي</button>
            ` : ''}
            ${canUpgradeHere && (st.phase === 'manage' || st.phase === 'end' || st.phase === 'roll') ? `
              <button id="mnUp" class="tap-btn flex-1 py-2.5 rounded-xl bg-sky-500 text-slate-950 font-black text-xs">🏠 طوّر ${sp.n} (80 ج)</button>
            ` : ''}
            ${myPropsCount > 0 && !p.isBot && !isMoving && st.phase !== 'over' ? `<button id="mnSellToggle" class="tap-btn px-3 py-2.5 rounded-xl bg-rose-600 text-white font-black text-xs">💰 بيع/رهن (${myPropsCount})</button>` : ''}
            ${(st.phase === 'manage' || st.phase === 'end') && !p.isBot && !isMoving && p.cash >= 0 ? `<button id="mnNext" class="tap-btn flex-1 py-2.5 rounded-xl bg-emerald-600 text-white font-black text-sm">إنهاء الدور ←</button>` : ''}
            ${st.phase === 'over' ? `<button id="mnResetBtn" class="tap-btn flex-1 py-2.5 rounded-xl bg-amber-500 text-slate-950 font-black text-sm">🔄 لعبة جديدة</button>` : ''}
          </div>
          ${st.sellOpen && myPropsCount > 0 && !p.isBot ? `
            <div class="p-2 rounded-2xl bg-slate-900/95 border border-rose-500/60 space-y-1.5">
              <div class="flex items-center justify-between text-[11px] font-black text-rose-300 px-1">
                <span>اختر أرض لبيعها/رهنها للبنك (50% + قيمة التطوير)</span>
                <button id="mnSellClose" class="text-slate-300 px-1.5">✕</button>
              </div>
              <div class="grid grid-cols-2 gap-1.5 max-h-28 overflow-y-auto">
                ${myPropIndices.map(idx => {
                  const s = BOARD[idx], o = st.owners[idx];
                  const val = Math.round(s.p * 0.5) + (o.lvl || 0) * 40;
                  return `<button data-sell-idx="${idx}" class="mn-sell-item tap-btn py-1.5 px-2 rounded-xl bg-slate-800 border border-rose-400/50 text-white font-black text-[10px] flex justify-between items-center">
                    <span class="truncate">${s.ic} ${s.n}</span>
                    <span class="text-emerald-300 shrink-0">+${val}ج</span>
                  </button>`;
                }).join('')}
              </div>
            </div>
          ` : ''}
        </div>`;

      const rb = document.getElementById('mnRoll'); if (rb) rb.addEventListener('click', doRoll);
      const jb = document.getElementById('mnJailPay'); if (jb) jb.addEventListener('click', payJailFineAndExit);
      const nb = document.getElementById('mnNext'); if (nb) nb.addEventListener('click', nextTurn);
      const bb = document.getElementById('mnBuy');
      if (bb) bb.addEventListener('click', () => {
        if (p.cash < sp.p) return;
        p.cash -= sp.p;
        st.owners[p.pos] = { id: p.id, lvl: 0 };
        mnPlay('coin');
        st.phase = st.doubles ? 'roll' : 'manage';
        st.log = `✅ اشتريت ${sp.n}! تقدر تطورها أو تنهي دورك${st.doubles ? ' (أو ترمي دوبل!)' : ''}`;
        render();
      });
      const ub = document.getElementById('mnUp');
      if (ub) ub.addEventListener('click', () => {
        if (p.cash < 80 || !st.owners[p.pos] || st.owners[p.pos].lvl >= 3) return;
        p.cash -= 80;
        st.owners[p.pos].lvl++;
        mnPlay('coin');
        st.log = `🏠 طوّرت ${sp.n} إلى مستوى ${st.owners[p.pos].lvl}!`;
        if (st.phase === 'roll' || st.phase === 'end') st.phase = st.doubles ? 'roll' : 'manage';
        render();
      });
      const pb = document.getElementById('mnPass');
      if (pb) pb.addEventListener('click', () => {
        st.phase = st.doubles ? 'roll' : 'manage';
        st.log = `تخطيت شراء ${sp.n}`;
        render();
      });
      const stBtn = document.getElementById('mnSellToggle');
      if (stBtn) stBtn.addEventListener('click', () => { mnPlay('tap'); st.sellOpen = !st.sellOpen; render(); });
      const scBtn = document.getElementById('mnSellClose');
      if (scBtn) scBtn.addEventListener('click', () => { st.sellOpen = false; render(); });
      document.querySelectorAll('.mn-sell-item').forEach(btn => btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.sellIdx);
        const s = BOARD[idx], o = st.owners[idx];
        if (!s || !o || o.id !== p.id) return;
        const val = Math.round(s.p * 0.5) + (o.lvl || 0) * 40;
        delete st.owners[idx];
        p.cash += val;
        mnPlay('coin');
        st.log = `💰 ${p.name} باع/رهن ${s.n} واستلم +${val} ج`;
        if (st.phase === 'sell_debt' && p.cash >= 0) {
          st.phase = st.doubles && p.jail === 0 ? 'roll' : 'manage';
          st.sellOpen = false;
          st.log += ' • ✅ تم تسديد الدين!';
        }
        render();
      }));
      const rs = document.getElementById('mnResetBtn'); if (rs) rs.addEventListener('click', () => { screen = 'pick'; render(); });
    }

    registerGame({
      id: 'monopoly', title: 'بنك الحظ المصري', subtitle: 'شخصيات كبيرة • حركة خطوة بخطوة • قوانين السجن والإيجار',
      icon: '🏦', badge: 'مُحدّث 🔥', category: 'board', bgClass: 'bg-amber-700/20 border border-amber-400/40',
      mount(c) { root = c; screen = 'pick'; render(); },
      unmount() { clearTimeout(botTimer); clearTimeout(walkTimer); isMoving = false; root = null; }
    });
  })();

  // ==========================================================================
  // 10. TRIX (تريكس) — 4-player authentic 5 contracts
  // ==========================================================================
  (() => {
    const SUITS = ['♠', '♥', '♦', '♣'];
    const RANKS = ['2','3','4','5','6','7','8','9','10','J','Q','K','A'];
    const RVAL = {}; RANKS.forEach((r, i) => RVAL[r] = i);
    const CONTRACTS = [
      { id: 'king', name: 'شيخ الكبة (K♥ = -75)', short: 'شيخ الكبة' },
      { id: 'diamonds', name: 'ديناري (كل ♦ = -10)', short: 'ديناري' },
      { id: 'queens', name: 'بنات (كل Q = -25)', short: 'بنات' },
      { id: 'slaps', name: 'اللطوش (كل أكلة = -15)', short: 'اللطوش' },
      { id: 'trix', name: 'تريكس (+200/+150/+100/+50)', short: 'تريكس' }
    ];

    let root = null, screen = 'pick', st = null, botTimer = null;

    function makeDeck() {
      const d = [];
      for (const s of SUITS) for (const r of RANKS) d.push({ s, r, v: RVAL[r], id: r + s });
      return shuffle(d);
    }

    function initGame() {
      st = {
        scores: [0, 0, 0, 0],
        used: [],
        contract: null,
        phase: 'contract', // contract | play | over
        hands: [[], [], [], []],
        trick: [],
        lead: 0,
        turn: 0,
        trixLanes: { '♠': null, '♥': null, '♦': null, '♣': null },
        trixOrder: [],
        msg: 'اختر العقد اللي عايز تلعبه في مملكتك!'
      };
    }

    function deal() {
      const deck = makeDeck();
      st.hands = [[], [], [], []];
      for (let i = 0; i < 52; i++) st.hands[i % 4].push(deck[i]);
      st.hands.forEach(h => h.sort((a, b) => SUITS.indexOf(a.s) - SUITS.indexOf(b.s) || a.v - b.v));
      st.trick = [];
      st.trixLanes = { '♠': null, '♥': null, '♦': null, '♣': null };
      st.trixOrder = [];
      if (st.contract === 'trix') {
        st.turn = st.hands.findIndex(h => h.some(c => c.r === 'J' && c.s === '♥')); if (st.turn < 0) st.turn = st.hands.findIndex(h => h.some(c => c.r === 'J'));
        if (st.turn < 0) st.turn = 0;
      } else {
        st.turn = 0;
      }
      st.lead = st.turn;
      st.phase = 'play';
      st.msg = `العقد: ${CONTRACTS.find(c => c.id === st.contract).short}`;
      render();
      if (st.turn !== 0) botTimer = setTimeout(botPlay, 650);
    }

    function canPlayTrix(card) {
      const lane = st.trixLanes[card.s];
      if (!lane) return card.r === 'J';
      return card.v === lane.min - 1 || card.v === lane.max + 1;
    }

    function legalCards(pIdx) {
      const h = st.hands[pIdx];
      if (st.contract === 'trix') return h.filter(canPlayTrix);
      if (st.trick.length === 0) return h;
      const ls = st.trick[0].c.s;
      const same = h.filter(c => c.s === ls);
      return same.length ? same : h;
    }

    function playCard(pIdx, card) {
      const h = st.hands[pIdx];
      const idx = h.findIndex(c => c.id === card.id);
      if (idx < 0) return;
      h.splice(idx, 1);
      sfx.tap();

      if (st.contract === 'trix') {
        const lane = st.trixLanes[card.s];
        if (!lane) st.trixLanes[card.s] = { min: card.v, max: card.v };
        else { lane.min = Math.min(lane.min, card.v); lane.max = Math.max(lane.max, card.v); }
        if (h.length === 0 && !st.trixOrder.includes(pIdx)) {
          st.trixOrder.push(pIdx);
          const pts = [200, 150, 100, 50][st.trixOrder.length - 1];
          st.scores[pIdx] += pts;
        }
        if (st.hands.every(x => x.length === 0)) return finishContract();
        let next = (pIdx + 1) % 4;
        for (let k = 0; k < 4; k++) {
          if (legalCards(next).length > 0) break;
          next = (next + 1) % 4;
        }
        st.turn = next;
        render();
        if (st.turn !== 0) botTimer = setTimeout(botPlay, 480);
        return;
      }

      st.trick.push({ p: pIdx, c: card });
      if (st.trick.length < 4) {
        st.turn = (pIdx + 1) % 4;
        render();
        if (st.turn !== 0) botTimer = setTimeout(botPlay, 480);
        return;
      }

      // Resolve trick
      const ls = st.trick[0].c.s;
      let win = st.trick[0];
      for (const t of st.trick) if (t.c.s === ls && t.c.v > win.c.v) win = t;
      const wIdx = win.p;
      if (st.contract === 'slaps') st.scores[wIdx] -= 15;
      else if (st.contract === 'queens') st.scores[wIdx] -= 25 * st.trick.filter(t => t.c.r === 'Q').length;
      else if (st.contract === 'diamonds') st.scores[wIdx] -= 10 * st.trick.filter(t => t.c.s === '♦').length;
      else if (st.contract === 'king' && st.trick.some(t => t.c.r === 'K' && t.c.s === '♥')) st.scores[wIdx] -= 75;

      st.msg = `لاعب ${wIdx === 0 ? 'أنت' : wIdx} أكل اللمة (${st.trick.map(t => t.c.id).join(' ')})`;
      st.trick = []; st.turn = wIdx; st.lead = wIdx;
      render();
      if (st.hands.every(x => x.length === 0)) setTimeout(finishContract, 700);
      else if (st.turn !== 0) botTimer = setTimeout(botPlay, 650);
    }

    function finishContract() {
      st.used.push(st.contract);
      if (st.used.length >= CONTRACTS.length) {
        st.phase = 'over';
        const best = st.scores.indexOf(Math.max(...st.scores));
        showRoundEnd(`🏆 خلصت مملكة التريكس! الفائز: ${best === 0 ? 'أنت' : 'بوت ' + best} (${st.scores[best]} نقطة)`);
      } else {
        st.phase = 'contract';
      }
      render();
    }

    function botPlay() {
      if (!st || st.phase !== 'play' || st.turn === 0) return;
      const leg = legalCards(st.turn);
      if (!leg.length) {
        st.turn = (st.turn + 1) % 4;
        render();
        if (st.turn !== 0) botTimer = setTimeout(botPlay, 350);
        return;
      }
      // Smart pick: dump lowest in penalty modes
      leg.sort((a, b) => a.v - b.v);
      playCard(st.turn, leg[0]);
    }

    function render() {
      if (!root) return; clearTimeout(botTimer);
      if (screen === 'pick') { initGame(); screen = 'play'; }

      if (st.phase === 'contract') {
        const rem = CONTRACTS.filter(c => !st.used.includes(c.id));
        root.innerHTML = `
          <div class="max-w-[360px] mx-auto my-auto w-full p-4 rounded-3xl bg-slate-900/95 border border-rose-400/40 space-y-3">
            <div class="text-center text-sm font-black text-rose-200">مملكة التريكس (${st.used.length}/5) • نقاطك: ${st.scores[0]}</div>
            <div class="grid grid-cols-1 gap-2">
              ${rem.map(c => `<button class="tx-pick tap-btn py-3 rounded-xl bg-slate-800 border border-rose-400/40 text-white font-black text-xs" data-c="${c.id}">${c.name}</button>`).join('')}
            </div>
          </div>`;
        document.querySelectorAll('.tx-pick').forEach(b => b.addEventListener('click', () => {
          sfx.tap(); st.contract = b.dataset.c; deal();
        }));
        return;
      }

      if (st.phase === 'over') {
        root.innerHTML = `<div class="max-w-[350px] mx-auto my-auto w-full p-5 rounded-3xl bg-slate-900/95 border border-emerald-400/40 text-center space-y-3">
          <div class="text-4xl">🃏🏆</div>
          <div class="text-lg font-black text-white">انتهت مملكة التريكس!</div>
          <div class="space-y-1 text-xs font-black text-white">
            ${st.scores.map((sc, i) => `<div class="flex justify-between px-3 py-1.5 rounded bg-slate-800"><span>${i===0?'أنت':'بوت '+i}</span><span>${sc}</span></div>`).join('')}
          </div>
          <button id="txResetBtn" class="tap-btn w-full py-2.5 rounded-xl bg-rose-500 text-white font-black">🔄 مملكة جديدة</button>
        </div>`;
        document.getElementById('txResetBtn').addEventListener('click', () => { initGame(); render(); });
        return;
      }

      const leg = st.turn === 0 ? legalCards(0) : [];
      const legIds = new Set(leg.map(c => c.id));
      root.innerHTML = `
        <div class="max-w-[370px] mx-auto w-full flex flex-col gap-2 flex-1 justify-between py-1">
          <div class="grid grid-cols-4 gap-1 text-[10px] font-black text-white text-center">
            ${st.scores.map((sc, i) => `<div class="p-1.5 rounded-xl ${st.turn===i?'bg-rose-600':'bg-slate-800'}">${i===0?'أنت':'بوت '+i}<br>${sc}</div>`).join('')}
          </div>
          <div class="text-center text-xs font-black text-amber-200">${st.msg}</div>
          <div class="p-3 rounded-3xl border-4 border-amber-700/80 min-h-[130px] flex flex-col items-center justify-center gap-2" style="background:radial-gradient(circle,#15803d 0%,#064e3b 70%,#022c22 100%);">
            <div class="flex items-center gap-2 text-[10px] font-black text-amber-200/90">
              <img src="${(typeof GAME_ICONS!=='undefined'&&GAME_ICONS.trix)||''}" alt="" class="w-5 h-5 rounded object-cover border border-amber-300/50"/>
              <span>طاولة التريكس الملكية</span>
            </div>
            <div class="flex items-center justify-center flex-wrap gap-2">
            ${st.contract === 'trix'
              ? SUITS.map(s => {
                  const l = st.trixLanes[s];
                  const red = s === '♥' || s === '♦';
                  return `<div class="px-2.5 py-2 rounded-xl bg-white text-xs font-black ${red?'text-rose-600':'text-slate-900'}">${s} ${l ? `${RANKS[l.min]}–${RANKS[l.max]}` : 'انتظار J'}</div>`;
                }).join('')
              : (st.trick.length ? st.trick.map(t => `<div class="w-12 h-16 rounded-xl border-2 border-amber-300/80 font-black flex flex-col items-center justify-between p-1 ${(t.c.s==='♥'||t.c.s==='♦')?'text-rose-600':'text-slate-900'}" style="background:linear-gradient(145deg,#ffffff,#e2e8f0);"><span class="text-[10px] self-start leading-none">${t.c.r}</span><span class="text-lg leading-none">${t.c.s}</span><span class="text-[10px] self-end leading-none">${t.c.r}</span></div>`).join('') : '<span class="text-emerald-100/80 text-xs font-bold">بداية اللمة...</span>')}
            </div>
          </div>
          ${st.contract === 'trix' && st.turn === 0 && leg.length === 0 ? `<button id="txPass" class="tap-btn py-2.5 rounded-xl bg-amber-500 text-slate-950 font-black text-xs">تخطي (لا يوجد ورق متاح)</button>` : ''}
          <div class="flex flex-wrap justify-center gap-1.5">
            ${st.hands[0].map(c => {
              const ok = legIds.has(c.id);
              const red = c.s === '♥' || c.s === '♦';
              return `<button class="tx-card tap-btn w-11 h-16 rounded-xl font-black border-2 flex flex-col items-center justify-between p-1 ${ok?'border-amber-400':'border-slate-400 opacity-45'} ${red?'text-rose-600':'text-slate-900'}" style="background:linear-gradient(155deg,#ffffff,#e2e8f0);" data-id="${c.id}" ${ok?'':'disabled'}><span class="text-[10px] self-start leading-none">${c.r}</span><span class="text-base leading-none">${c.s}</span><span class="text-[10px] self-end leading-none">${c.r}</span></button>`;
            }).join('')}
          </div>
        </div>`;

      const ps = document.getElementById('txPass'); if (ps) ps.addEventListener('click', () => { st.turn = 1; render(); botTimer = setTimeout(botPlay, 400); });
      document.querySelectorAll('.tx-card').forEach(b => b.addEventListener('click', () => {
        const card = st.hands[0].find(c => c.id === b.dataset.id);
        if (card) playCard(0, card);
      }));
    }

    registerGame({
      id: 'trix', title: 'تريكس', subtitle: '4 لاعبين • العقود الـ5 الرسمية كاملة',
      icon: '🃏', badge: 'جديد 🔥', category: 'cards', bgClass: 'bg-rose-700/20 border border-rose-400/40',
      mount(c) { root = c; screen = 'pick'; render(); },
      unmount() { clearTimeout(botTimer); root = null; }
    });
  })();
})();
