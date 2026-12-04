/* CELESTIAL — A Night Written in the Stars
   Vanilla JS, no dependencies. Organised as small self-contained modules. */
(() => {
  'use strict';

  const SITE_URL = 'https://tinytruthsai-sudo.github.io/celestial-laser-heart/';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const mqReduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const reduced = () => mqReduce.matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeInOutSine = t => -(Math.cos(Math.PI * t) - 1) / 2;
  const easeOutCubic = t => 1 - Math.pow(1 - t, 3);
  const easeInOutCubic = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const DPR = () => Math.min(window.devicePixelRatio || 1, 2);

  /* ---------------------------------------------------------------- toast */
  const toastEl = $('#toast');
  let toastTimer;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-on'), 2800);
  }

  /* ================================================================ MUSIC */
  const Music = (() => {
    const audio = $('#music');
    const btn = $('#music-btn');
    const label = $('#music-label');
    const source = audio.querySelector('source');
    let wantPlaying = false, fadeRaf = 0, failed = false;

    function setUI(state) {
      btn.classList.toggle('is-loading', state === 'loading');
      btn.classList.toggle('is-error', state === 'error');
      const on = state === 'playing' || state === 'loading';
      btn.setAttribute('aria-pressed', String(on));
      btn.setAttribute('aria-label', on ? 'Pause music' : 'Play music');
      label.textContent = state === 'error' ? 'Unavailable' : on ? 'Music on' : 'Music';
    }
    function fade(to, ms, done) {
      cancelAnimationFrame(fadeRaf);
      const from = audio.volume, t0 = performance.now();
      const step = now => {
        const p = clamp((now - t0) / ms, 0, 1);
        try { audio.volume = lerp(from, to, p); } catch (e) { /* iOS: volume is read-only */ }
        if (p < 1) fadeRaf = requestAnimationFrame(step); else done && done();
      };
      fadeRaf = requestAnimationFrame(step);
    }
    function onError() {
      failed = true; wantPlaying = false; setUI('error');
      toast('Sorry, the music could not be loaded.');
    }
    function play() {
      if (failed) { failed = false; audio.load(); }
      wantPlaying = true;
      setUI('loading');
      try { audio.volume = 0; } catch (e) {}
      const p = audio.play();
      if (p && p.catch) {
        p.then(() => { fade(.85, 1600); }).catch(err => {
          wantPlaying = false;
          if (err && err.name === 'NotAllowedError') { setUI('paused'); toast('Tap the music button to start the music.'); }
          else if (err && err.name !== 'AbortError') onError();
        });
      }
    }
    function pause() {
      wantPlaying = false;
      setUI('paused');
      fade(0, 450, () => { if (!wantPlaying) audio.pause(); });
    }
    btn.addEventListener('click', () => (wantPlaying ? pause() : play()));
    audio.addEventListener('playing', () => { if (wantPlaying) setUI('playing'); });
    audio.addEventListener('waiting', () => { if (wantPlaying) setUI('loading'); });
    audio.addEventListener('pause', () => { if (!wantPlaying) setUI('paused'); });
    audio.addEventListener('error', onError);
    source.addEventListener('error', onError);
    // Courtesy: pause in background tabs, resume on return.
    let resumeOnShow = false;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && wantPlaying) { resumeOnShow = true; audio.pause(); }
      else if (!document.hidden && resumeOnShow) { resumeOnShow = false; audio.play().catch(() => { wantPlaying = false; setUI('paused'); }); }
    });
    if ('mediaSession' in navigator && window.MediaMetadata) {
      navigator.mediaSession.metadata = new MediaMetadata({ title: 'Outside The Dream', artist: 'Ashot_Danielyan', album: 'Zayaan & Alina · Celestial' });
    }
    setUI('paused');
    return { play, pause, get playing() { return wantPlaying; } };
  })();

  /* ============================================================ SKY (bg) */
  const Sky = (() => {
    const cv = $('#sky');
    const ctx = cv.getContext('2d');
    let W = 0, H = 0, dpr = 1, stars = [], groups = [], running = false, raf = 0, last = 0;
    let px = 0, py = 0, tx = 0, ty = 0, scrollY = window.scrollY;
    let shoot = null, nextShoot = 6000;

    function rand(a, b) { return a + Math.random() * (b - a); }
    function build() {
      dpr = DPR();
      W = window.innerWidth; H = window.innerHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.round(clamp((W * H) / 5200, 90, 240));
      stars = [];
      for (let i = 0; i < n; i++) {
        const z = Math.pow(Math.random(), 1.6) * .9 + .1;
        stars.push({ x: Math.random() * W, y: Math.random() * H, z, r: .35 + z * 1.25, ph: Math.random() * 6.28, sp: rand(.4, 1.4), hue: Math.random() });
      }
      // a few small constellations (connected bright stars)
      groups = [];
      const g = W < 700 ? 3 : 5;
      for (let k = 0; k < g; k++) {
        const cx = rand(.08, .92) * W, cy = rand(.08, .92) * H, pts = [];
        const m = 4 + Math.floor(Math.random() * 3);
        let ax = cx, ay = cy;
        for (let i = 0; i < m; i++) { pts.push({ x: ax, y: ay, ph: Math.random() * 6 }); ax += rand(-70, 70); ay += rand(-50, 50); }
        groups.push({ pts, z: rand(.45, .75) });
      }
    }
    function offset(z) {
      return { x: (px - .5) * 26 * z, y: (py - .5) * 18 * z - ((scrollY * .06 * z) % H) };
    }
    function wrap(v, max) { return ((v % max) + max) % max; }
    function draw(t) {
      ctx.clearRect(0, 0, W, H);
      // stars
      for (const s of stars) {
        const o = offset(s.z);
        const x = wrap(s.x + o.x, W), y = wrap(s.y + o.y, H);
        const tw = reduced() ? .8 : .55 + .45 * Math.sin(s.ph + t * .001 * s.sp);
        ctx.globalAlpha = clamp(tw * (.35 + s.z * .65), 0, 1);
        ctx.fillStyle = s.hue < .14 ? '#a8ecff' : s.hue < .24 ? '#cbb9ff' : '#eef4ff';
        ctx.beginPath(); ctx.arc(x, y, s.r, 0, 6.283); ctx.fill();
      }
      // constellation lines
      ctx.lineWidth = .7;
      for (const gr of groups) {
        const o = offset(gr.z);
        ctx.globalAlpha = .16;
        ctx.strokeStyle = '#7fd8ff';
        ctx.beginPath();
        gr.pts.forEach((p, i) => { const x = wrap(p.x + o.x, W), y = wrap(p.y + o.y, H); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
        // avoid lines that jump across the wrap seam
        const xs = gr.pts.map(p => wrap(p.x + o.x, W)), ys = gr.pts.map(p => wrap(p.y + o.y, H));
        const spanX = Math.max(...xs) - Math.min(...xs), spanY = Math.max(...ys) - Math.min(...ys);
        if (spanX < 400 && spanY < 320) ctx.stroke();
        for (let i = 0; i < gr.pts.length; i++) {
          const tw = reduced() ? .8 : .6 + .4 * Math.sin(gr.pts[i].ph + t * .0012);
          ctx.globalAlpha = tw;
          ctx.fillStyle = '#eaf6ff';
          ctx.beginPath(); ctx.arc(xs[i], ys[i], 1.5, 0, 6.283); ctx.fill();
          ctx.globalAlpha = tw * .18;
          ctx.beginPath(); ctx.arc(xs[i], ys[i], 5, 0, 6.283); ctx.fill();
        }
      }
      // occasional shooting star
      if (shoot) {
        const p = (t - shoot.t0) / shoot.dur;
        if (p >= 1) shoot = null; else {
          const e = easeOutCubic(p);
          const hx = shoot.x + shoot.dx * e, hy = shoot.y + shoot.dy * e;
          const tl = 90;
          const g = ctx.createLinearGradient(hx, hy, hx - shoot.ux * tl, hy - shoot.uy * tl);
          g.addColorStop(0, 'rgba(220,248,255,.9)'); g.addColorStop(1, 'rgba(95,226,255,0)');
          ctx.globalAlpha = Math.sin(p * Math.PI);
          ctx.strokeStyle = g; ctx.lineWidth = 1.3;
          ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx - shoot.ux * tl, hy - shoot.uy * tl); ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    }
    function loop(now) {
      if (!running) return;
      raf = requestAnimationFrame(loop);
      if (now - last < 32) return; // ~30fps is plenty for ambience
      last = now;
      px = lerp(px, tx, .05); py = lerp(py, ty, .05);
      if (!shoot && now > nextShoot) {
        const ang = rand(.35, .7), len = rand(260, 420);
        shoot = { t0: now, dur: 1100, x: rand(.1, .7) * W, y: rand(.05, .4) * H, ux: Math.cos(ang), uy: Math.sin(ang), dx: Math.cos(ang) * len, dy: Math.sin(ang) * len };
        nextShoot = now + rand(9000, 17000);
      }
      draw(now);
    }
    function start() {
      if (running) return;
      if (reduced()) { draw(0); return; }
      running = true; raf = requestAnimationFrame(loop);
    }
    function stop() { running = false; cancelAnimationFrame(raf); }
    let rT;
    window.addEventListener('resize', () => { clearTimeout(rT); rT = setTimeout(() => { build(); draw(performance.now()); }, 150); });
    window.addEventListener('pointermove', e => { tx = e.clientX / W; ty = e.clientY / H; }, { passive: true });
    window.addEventListener('scroll', () => { scrollY = window.scrollY; if (reduced()) draw(0); }, { passive: true });
    document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else if (!document.body.classList.contains('is-intro')) start(); });
    build(); px = tx = .5; py = ty = .5;
    return { start, stop, draw };
  })();

  /* ====================================================== LASER HEART INTRO */
  const Intro = (() => {
    const root = $('#intro');
    const cv = $('#intro-canvas');
    const ctx = cv.getContext('2d');
    const beginBtn = $('#intro-begin');
    const enterBtn = $('#intro-enter');
    const skipBtn = $('#intro-skip');
    const soundCb = $('#intro-sound');
    const namesEl = $('#intro-names');
    const main = $('#main'), topbar = $('.topbar'), footer = $('.footer');

    // build names letters
    'ZAYAAN&ALINA'.split('').forEach((c, i) => {
      const s = document.createElement('span');
      s.className = 'ch' + (c === '&' ? ' amp' : '');
      s.textContent = c;
      s.style.setProperty('--i', i);
      s.setAttribute('aria-hidden', 'true');
      namesEl.appendChild(s);
    });

    let W, H, dpr, cx, hy, S, heartCy, pts = [], bg;
    let phase = 'idle', t0 = 0, raf = 0, done = false, autoTimer = 0, timers = [];
    const sparks = [];
    const TRACE_MS = 3900, GATHER_MS = 750;

    function heartXY(t) {
      const x = 16 * Math.pow(Math.sin(t), 3);
      const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
      return [cx + x * S, hy - y * S];
    }
    function layout() {
      dpr = DPR(); W = window.innerWidth; H = window.innerHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      S = Math.min(W * .74, H * .44) / 32;
      cx = W / 2;
      const cy = H * (W < H ? .4 : .38);
      hy = cy - 2.5 * S;
      heartCy = hy + 1.2 * S;
      root.style.setProperty('--heart-cy', heartCy + 'px');
      root.style.setProperty('--heart-h', (29 * S) + 'px');
      // arc-length resampling so the laser moves at an even speed
      const raw = [], N = 2400; let len = 0; const cum = [0];
      for (let i = 0; i <= N; i++) raw.push(heartXY((i / N) * Math.PI * 2));
      for (let i = 1; i <= N; i++) { len += Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]); cum.push(len); }
      const M = 900; pts = []; let j = 0;
      for (let k = 0; k <= M; k++) {
        const target = (k / M) * len;
        while (j < N && cum[j + 1] < target) j++;
        const seg = cum[j + 1] - cum[j] || 1, f = (target - cum[j]) / seg;
        pts.push([lerp(raw[j][0], raw[j + 1][0], f), lerp(raw[j][1], raw[j + 1][1], f)]);
      }
      // pre-render a quiet starfield for the intro
      bg = document.createElement('canvas');
      bg.width = cv.width; bg.height = cv.height;
      const b = bg.getContext('2d'); b.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.round(clamp(W * H / 7000, 60, 180));
      for (let i = 0; i < n; i++) {
        b.globalAlpha = Math.random() * .6 + .1;
        b.fillStyle = Math.random() < .2 ? '#a8ecff' : '#eef4ff';
        b.beginPath(); b.arc(Math.random() * W, Math.random() * H, Math.random() * 1.1 + .25, 0, 6.283); b.fill();
      }
    }

    function strokePath(upTo, from = 0) {
      ctx.beginPath();
      ctx.moveTo(pts[from][0], pts[from][1]);
      for (let i = from + 1; i <= upTo; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    }
    function drawHeart(upTo, glowMul) {
      if (upTo < 1) return;
      const k = S / 10;
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      const passes = [[16 * k, `rgba(40,190,255,${.05 * glowMul})`], [7 * k, `rgba(80,210,255,${.16 * glowMul})`], [2.6 * k, `rgba(140,232,255,${.7 * Math.min(glowMul, 1.3)})`], [1 * k, `rgba(245,252,255,${.92})`]];
      for (const [w, c] of passes) { ctx.lineWidth = w; ctx.strokeStyle = c; strokePath(upTo); ctx.stroke(); }
    }
    function drawHotTrail(upTo) {
      const from = Math.max(0, upTo - 46);
      if (upTo - from < 2) return;
      const k = S / 10;
      ctx.lineWidth = 9 * k; ctx.strokeStyle = 'rgba(150,235,255,.22)'; strokePath(upTo, from); ctx.stroke();
      const from2 = Math.max(0, upTo - 18);
      ctx.lineWidth = 3 * k; ctx.strokeStyle = 'rgba(255,255,255,.85)'; strokePath(upTo, from2); ctx.stroke();
    }
    function drawHead(x, y, intensity, now) {
      const k = S / 10;
      const flick = .85 + .15 * Math.sin(now * .05) * Math.sin(now * .013);
      const r = 34 * k * intensity * flick;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(255,255,255,${.95 * intensity})`);
      g.addColorStop(.12, `rgba(190,245,255,${.75 * intensity})`);
      g.addColorStop(.4, `rgba(60,200,255,${.22 * intensity})`);
      g.addColorStop(1, 'rgba(60,200,255,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
      // lens flare cross
      ctx.strokeStyle = `rgba(210,248,255,${.55 * intensity})`; ctx.lineWidth = 1;
      const fl = 42 * k * intensity * flick;
      ctx.beginPath(); ctx.moveTo(x - fl, y); ctx.lineTo(x + fl, y); ctx.moveTo(x, y - fl * .6); ctx.lineTo(x, y + fl * .6); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, 2.2 * k * Math.max(intensity, .5), 0, 6.283); ctx.fill();
    }
    function drawBeam(x, y, a) {
      // faint beam from an off-screen projector below: sells the "real laser"
      const ox = cx, oy = H + 40;
      const g = ctx.createLinearGradient(ox, oy, x, y);
      g.addColorStop(0, 'rgba(95,226,255,0)'); g.addColorStop(1, `rgba(140,232,255,${.14 * a})`);
      ctx.strokeStyle = g; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(x, y); ctx.stroke();
      ctx.lineWidth = 5; ctx.strokeStyle = `rgba(95,226,255,${.025 * a})`;
      ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(x, y); ctx.stroke();
    }
    function emitSparks(x, y, dirx, diry, n) {
      if (reduced()) return;
      for (let i = 0; i < n && sparks.length < 70; i++) {
        const a = Math.atan2(-diry, -dirx) + (Math.random() - .5) * 2.2;
        const sp = .6 + Math.random() * 2.4;
        sparks.push({ x, y, px: x, py: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - .4, life: 0, max: 26 + Math.random() * 30 });
      }
    }
    function updateSparks(dt) {
      ctx.lineCap = 'round';
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.px = s.x; s.py = s.y;
        s.vy += .045 * dt; s.vx *= Math.pow(.985, dt); s.vy *= Math.pow(.985, dt);
        s.x += s.vx * dt; s.y += s.vy * dt; s.life += dt;
        const p = s.life / s.max;
        if (p >= 1) { sparks.splice(i, 1); continue; }
        ctx.strokeStyle = p < .3 ? `rgba(255,255,255,${1 - p})` : `rgba(120,225,255,${(1 - p) * .9})`;
        ctx.lineWidth = 1.3 * (1 - p) + .3;
        ctx.beginPath(); ctx.moveTo(s.px, s.py); ctx.lineTo(s.x + (s.x - s.px), s.y + (s.y - s.py)); ctx.stroke();
      }
    }

    let lastNow = 0, bgAlpha = 0;
    function frame(now) {
      raf = requestAnimationFrame(frame);
      const dt = clamp((now - (lastNow || now)) / 16.67, 0, 3); lastNow = now;
      const el = now - t0;
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, W, H);
      bgAlpha = Math.min(1, bgAlpha + .01 * dt);
      ctx.globalAlpha = bgAlpha * (phase === 'idle' ? .55 : .85);
      ctx.drawImage(bg, 0, 0, W, H);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'lighter';

      if (phase === 'idle') {
        const breathe = .65 + .35 * Math.sin(now * .0024);
        // invitation ripple
        const rp = (now % 2600) / 2600;
        ctx.strokeStyle = `rgba(95,226,255,${.35 * (1 - rp)})`; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(cx, heartCy, 8 + rp * 46, 0, 6.283); ctx.stroke();
        drawHead(cx, heartCy, .45 + .25 * breathe, now);
      } else if (phase === 'gather') {
        const p = clamp(el / GATHER_MS, 0, 1), e = easeInOutCubic(p);
        const x = lerp(cx, pts[0][0], e), y = lerp(heartCy, pts[0][1], e);
        drawBeam(x, y, e);
        drawHead(x, y, .7 + .3 * e, now);
        if (p >= 1) { phase = 'trace'; t0 = now; }
      } else if (phase === 'trace') {
        const p = clamp(el / TRACE_MS, 0, 1), e = easeInOutSine(p);
        const idx = Math.max(1, Math.round(e * (pts.length - 1)));
        drawHeart(idx, 1);
        drawHotTrail(idx);
        const [x, y] = pts[idx], [x0, y0] = pts[Math.max(0, idx - 3)];
        drawBeam(x, y, 1);
        drawHead(x, y, 1, now);
        emitSparks(x, y, x - x0, y - y0, W < 600 ? 1 : 2);
        updateSparks(dt);
        if (p >= 1) complete(now);
      } else if (phase === 'complete') {
        // bloom flash, then settle into a gentle breathing glow
        const fp = clamp(el / 1300, 0, 1);
        const flash = fp < .25 ? lerp(1, 2.4, fp / .25) : lerp(2.4, 1.15, easeOutCubic((fp - .25) / .75));
        const breathe = fp >= 1 ? 1.15 + .12 * Math.sin((el - 1300) * .002) : flash;
        drawHeart(pts.length - 1, breathe);
        const ha = clamp(1 - el / 700, 0, 1);
        if (ha > 0) { drawBeam(pts[0][0], pts[0][1], ha); drawHead(pts[0][0], pts[0][1], ha, now); }
        updateSparks(dt);
        // a few slow glints travelling around the outline
        if (!reduced()) {
          for (let g = 0; g < 2; g++) {
            const q = ((el * .00009) + g * .5) % 1;
            const [gx, gy] = pts[Math.floor(q * (pts.length - 1))];
            const gg = ctx.createRadialGradient(gx, gy, 0, gx, gy, 12 * S / 10);
            gg.addColorStop(0, 'rgba(255,255,255,.7)'); gg.addColorStop(1, 'rgba(120,230,255,0)');
            ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(gx, gy, 12 * S / 10, 0, 6.283); ctx.fill();
          }
        }
      }
      ctx.globalCompositeOperation = 'source-over';
    }

    function later(fn, ms) { timers.push(setTimeout(fn, ms)); }
    function complete(now) {
      phase = 'complete'; t0 = now;
      // celebratory burst around the heart
      if (!reduced()) {
        for (let i = 0; i < 46; i++) {
          const [x, y] = pts[Math.floor(Math.random() * pts.length)];
          const a = Math.random() * 6.283, sp = .4 + Math.random() * 1.6;
          sparks.push({ x, y, px: x, py: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0, max: 30 + Math.random() * 40 });
        }
      }
      later(() => root.classList.add('show-date'), reduced() ? 0 : 350);
      later(() => root.classList.add('show-names'), reduced() ? 0 : 1500);
      later(() => root.classList.add('show-enter'), reduced() ? 200 : 3300);
      if (!reduced()) autoTimer = setTimeout(() => finish(), 7200);
    }

    function begin() {
      if (phase !== 'idle') return;
      root.classList.add('is-running');
      if (soundCb.checked) Music.play();
      if (reduced()) { complete(performance.now()); return; }
      phase = 'gather'; t0 = performance.now();
    }

    function finish(fromSkip) {
      if (done) return;
      done = true;
      clearTimeout(autoTimer); timers.forEach(clearTimeout);
      root.classList.add('is-leaving');
      main.inert = false; topbar.inert = false; footer.inert = false;
      const settle = () => {
        cancelAnimationFrame(raf);
        root.hidden = true;
        document.body.classList.remove('is-intro');
      };
      document.body.classList.add('hero-in');
      Sky.start();
      setTimeout(settle, fromSkip ? 600 : 1400);
      // move focus into the page for keyboard users
      setTimeout(() => { const t = $('#hero-title'); t.setAttribute('tabindex', '-1'); t.focus({ preventScroll: true }); }, fromSkip ? 650 : 1450);
    }

    function init() {
      main.inert = true; topbar.inert = true; footer.inert = true;
      layout();
      let rT;
      window.addEventListener('resize', () => {
        if (done) return;
        clearTimeout(rT);
        rT = setTimeout(() => { layout(); }, 120);
      });
      beginBtn.addEventListener('click', begin);
      // tapping anywhere on the canvas also begins (bigger touch target)
      cv.addEventListener('pointerup', begin);
      enterBtn.addEventListener('click', () => finish());
      skipBtn.addEventListener('click', () => { if (soundCb.checked && phase === 'idle') Music.play(); finish(true); });
      $('.skip-link').addEventListener('click', () => finish(true));
      document.addEventListener('keydown', e => {
        if (done) return;
        if (e.key === 'Escape') finish(true);
        else if ((e.key === 'Enter' || e.key === ' ') && phase === 'idle' && document.activeElement === document.body) { e.preventDefault(); begin(); }
      });
      raf = requestAnimationFrame(frame);
      // focus the begin button so Enter / Space work immediately
      setTimeout(() => beginBtn.focus({ preventScroll: true }), 300);
    }

    // Deep links (e.g. #rsvp) skip the opening
    function skipForDeepLink() {
      done = true; root.hidden = true;
      document.body.classList.remove('is-intro');
      document.body.classList.add('hero-in');
      Sky.start();
    }
    return { init, skipForDeepLink };
  })();

  /* ================================================== HERO letter splitting */
  $$('[data-letters]').forEach((el, n) => {
    const txt = el.textContent.trim();
    el.textContent = '';
    const sr = document.createElement('span');
    sr.className = 'visually-hidden'; sr.textContent = txt;
    el.appendChild(sr);
    txt.split('').forEach((c, i) => {
      const s = document.createElement('span');
      s.className = 'l'; s.textContent = c; s.setAttribute('aria-hidden', 'true');
      s.style.setProperty('--i', i); s.style.setProperty('--d', (n * 520) + 'ms');
      el.appendChild(s);
    });
  });

  /* ============================================================ REVEALS */
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
    entries.forEach(en => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
  }, { threshold: .12, rootMargin: '0px 0px -6% 0px' }) : null;
  $$('.m').forEach((el, i) => el.style.setProperty('--d', (i % 4) * 110 + 'ms'));
  const revealables = $$('.reveal, .m');
  revealables.forEach(el => (io ? io.observe(el) : el.classList.add('in')));
  // Safety net: some browsers throttle IntersectionObserver (background panes, low-power modes).
  let revealT = 0;
  const revealCheck = () => {
    revealT = 0;
    const vh = window.innerHeight;
    revealables.forEach(el => {
      if (el.classList.contains('in')) return;
      const r = el.getBoundingClientRect();
      if (r.top < vh * .94) { el.classList.add('in'); io && io.unobserve(el); }
    });
  };
  window.addEventListener('scroll', () => { if (!revealT) revealT = setTimeout(revealCheck, 180); }, { passive: true });

  /* ============================================================ COUNTDOWN */
  (() => {
    // 14 Feb 2027, 6:00 PM Asia/Karachi (UTC+5, no daylight saving) = 13:00 UTC
    const TARGET = Date.UTC(2027, 1, 14, 13, 0, 0);
    const els = { days: $('#cd-days'), hours: $('#cd-hours'), minutes: $('#cd-minutes'), seconds: $('#cd-seconds') };
    const arcs = {}; $$('.orbit').forEach(o => (arcs[o.dataset.unit] = o.querySelector('.orbit__arc')));
    const box = $('#orbits');
    const pad = n => String(n).padStart(2, '0');
    let lastMinute = -1;
    function tick() {
      const diff = TARGET - Date.now();
      if (diff <= 0) {
        Object.values(els).forEach(e => (e.textContent = '00'));
        $('#cd-arrived').hidden = false;
        return;
      }
      const s = Math.floor(diff / 1000);
      const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
      els.days.textContent = d; els.hours.textContent = pad(h); els.minutes.textContent = pad(m); els.seconds.textContent = pad(sec);
      arcs.days.style.strokeDashoffset = 100 - clamp(d / 365, 0, 1) * 100;
      arcs.hours.style.strokeDashoffset = 100 - (h / 24) * 100;
      arcs.minutes.style.strokeDashoffset = 100 - (m / 60) * 100;
      arcs.seconds.style.strokeDashoffset = 100 - (sec / 60) * 100;
      if (m !== lastMinute) { lastMinute = m; box.setAttribute('aria-label', `${d} days, ${h} hours and ${m} minutes until the Baraat`); }
      setTimeout(tick, 1000 - (Date.now() % 1000) + 5);
    }
    tick();
  })();

  /* ============================================================ CALENDAR */
  const EVENTS = {
    mayun:  { title: 'Mayun · Zayaan & Alina',  start: '20270210T140000Z', end: '20270210T180000Z', venue: 'The Golden Courtyard, Lahore (sample venue)', desc: 'Mayun at 7:00 PM. Dinner at 8:30 PM.' },
    mehndi: { title: 'Mehndi · Zayaan & Alina', start: '20270212T140000Z', end: '20270212T180000Z', venue: 'The Emerald Garden, Lahore (sample venue)', desc: 'Mehndi at 7:00 PM. Dinner at 8:30 PM.' },
    nikah:  { title: 'Nikah · Zayaan & Alina',  start: '20270213T060000Z', end: '20270213T100000Z', venue: 'The Ivory Pavilion, Lahore (sample venue)', desc: 'Nikah at 11:00 AM. Lunch at 1:00 PM.' },
    baraat: { title: 'Baraat · Zayaan & Alina', start: '20270214T130000Z', end: '20270214T170000Z', venue: 'The Royal Grand Ballroom, Lahore (sample venue)', desc: 'Baraat arrival at 6:00 PM. Dinner at 8:00 PM. Rukhsati at 9:30 PM.' },
    walima: { title: 'Walima · Zayaan & Alina', start: '20270216T140000Z', end: '20270216T180000Z', venue: 'The Celestial Banquet, Lahore (sample venue)', desc: 'Walima at 7:00 PM. Dinner at 8:30 PM.' }
  };
  const icsEsc = s => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
  function fold(line) { // RFC 5545: lines max 75 octets
    const out = []; while (line.length > 74) { out.push(line.slice(0, 74)); line = ' ' + line.slice(74); } out.push(line); return out.join('\r\n');
  }
  function buildICS(keys) {
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Celestial//Zayaan & Alina//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Zayaan & Alina Wedding'];
    keys.forEach(k => {
      const e = EVENTS[k];
      lines.push('BEGIN:VEVENT', `UID:${k}-2027@celestial-laser-heart`, `DTSTAMP:${stamp}`, `DTSTART:${e.start}`, `DTEND:${e.end}`,
        fold(`SUMMARY:${icsEsc(e.title)}`), fold(`DESCRIPTION:${icsEsc(e.desc + ' Invitation: ' + SITE_URL)}`), fold(`LOCATION:${icsEsc(e.venue)}`), `URL:${SITE_URL}`,
        'BEGIN:VALARM', 'TRIGGER:-P1D', 'ACTION:DISPLAY', fold(`DESCRIPTION:${icsEsc(e.title)} is tomorrow`), 'END:VALARM', 'END:VEVENT');
    });
    lines.push('END:VCALENDAR');
    return lines.join('\r\n') + '\r\n';
  }
  function download(name, text) {
    const blob = new Blob([text], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    toast('Calendar file downloaded');
  }
  function gcalURL(k) {
    const e = EVENTS[k];
    const q = new URLSearchParams({ action: 'TEMPLATE', text: e.title, dates: `${e.start}/${e.end}`, details: `${e.desc}\nInvitation: ${SITE_URL}`, location: e.venue, ctz: 'Asia/Karachi' });
    return 'https://calendar.google.com/calendar/render?' + q.toString();
  }
  $$('.cal').forEach(box => {
    const k = box.dataset.event, name = k.charAt(0).toUpperCase() + k.slice(1);
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'btn btn--line';
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16v14H4zM4 10h16M8 3v5M16 3v5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>Add to calendar';
    b.setAttribute('aria-label', `Add ${name} to your calendar (.ics file)`);
    b.addEventListener('click', () => download(`${k}-zayaan-alina.ics`, buildICS([k])));
    const a = document.createElement('a');
    a.className = 'btn btn--line'; a.href = gcalURL(k); a.target = '_blank'; a.rel = 'noopener';
    a.textContent = 'Google Calendar';
    a.setAttribute('aria-label', `Add ${name} to Google Calendar (opens in a new tab)`);
    box.append(b, a);
  });
  const allCal = () => download('zayaan-alina-wedding-week.ics', buildICS(Object.keys(EVENTS)));
  $('#cal-all').addEventListener('click', allCal);
  $('#share-cal').addEventListener('click', allCal);

  /* ====================================================== STORY progress */
  (() => {
    const tl = $('#timeline'), bar = $('#timeline-progress');
    let ticking = false;
    function update() {
      ticking = false;
      const r = tl.getBoundingClientRect(), vh = window.innerHeight;
      const p = clamp((vh * .62 - r.top) / r.height, 0, 1);
      bar.style.setProperty('--p', p.toFixed(4));
    }
    window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    window.addEventListener('resize', update);
    update();
  })();

  /* ====================================================== GALLERY lightbox */
  (() => {
    const lb = $('#lightbox'), img = $('#lb-img'), cap = $('#lb-cap'), count = $('#lb-count');
    const btns = $$('.m__btn');
    const items = btns.map(b => { const i = b.querySelector('img'); return { full: i.dataset.full, alt: i.alt, cap: b.parentElement.querySelector('.m__cap').textContent }; });
    let idx = 0, opener = null;
    function show(i, dir) {
      idx = (i + items.length) % items.length;
      const it = items[idx];
      cap.textContent = it.cap;
      count.textContent = `${idx + 1} / ${items.length}`;
      img.classList.add('is-swapping');
      const pre = new Image();
      pre.onload = pre.onerror = () => {
        img.src = it.full; img.alt = it.alt; cap.textContent = it.cap;
        count.textContent = `${idx + 1} / ${items.length}`;
        requestAnimationFrame(() => img.classList.remove('is-swapping'));
        [1, -1].forEach(d => { const n = new Image(); n.src = items[(idx + d + items.length) % items.length].full; });
      };
      pre.src = it.full;
    }
    function open(i, trigger) {
      opener = trigger; lb.hidden = false;
      document.documentElement.style.overflow = 'hidden';
      show(i);
      requestAnimationFrame(() => lb.classList.add('is-open'));
      $('#lb-close').focus();
    }
    function close() {
      lb.classList.remove('is-open');
      document.documentElement.style.overflow = '';
      setTimeout(() => { lb.hidden = true; img.removeAttribute('src'); }, 400);
      opener && opener.focus();
    }
    btns.forEach((b, i) => b.addEventListener('click', () => open(i, b)));
    $('#lb-close').addEventListener('click', close);
    $('#lb-prev').addEventListener('click', () => show(idx - 1));
    $('#lb-next').addEventListener('click', () => show(idx + 1));
    lb.addEventListener('click', e => { if (e.target === lb) close(); });
    document.addEventListener('keydown', e => {
      if (lb.hidden) return;
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowRight') show(idx + 1);
      else if (e.key === 'ArrowLeft') show(idx - 1);
      else if (e.key === 'Tab') { // focus trap
        const f = [$('#lb-close'), $('#lb-prev'), $('#lb-next')];
        const at = f.indexOf(document.activeElement);
        e.preventDefault();
        f[(at + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
      }
    });
    // swipe
    let sx = 0, sy = 0, tracking = false;
    lb.addEventListener('touchstart', e => { const t = e.touches[0]; sx = t.clientX; sy = t.clientY; tracking = true; }, { passive: true });
    lb.addEventListener('touchend', e => {
      if (!tracking) return; tracking = false;
      const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) show(idx + (dx < 0 ? 1 : -1));
      else if (dy > 90 && Math.abs(dy) > Math.abs(dx) * 1.5) close();
    }, { passive: true });
  })();

  /* ================================================================ RSVP */
  (() => {
    const form = $('#rsvp-form'), confirmBox = $('#rsvp-confirm');
    const name = $('#r-name'), guests = $('#r-guests'), err = $('#r-name-err');
    const gField = $('#r-guests-field'), submit = form.querySelector('.form__submit');
    $$('.stepper__btn').forEach(b => b.addEventListener('click', () => {
      guests.value = clamp((parseInt(guests.value, 10) || 1) + Number(b.dataset.step), 1, 6);
    }));
    guests.addEventListener('change', () => { guests.value = clamp(parseInt(guests.value, 10) || 1, 1, 6); });
    $$('input[name=attend]').forEach(r => r.addEventListener('change', () => {
      const no = form.attend.value === 'no';
      gField.classList.toggle('is-off', no);
      guests.disabled = no; $$('.stepper__btn').forEach(b => (b.disabled = no));
    }));
    name.addEventListener('input', () => { if (name.value.trim().length >= 2) { err.textContent = ''; name.parentElement.classList.remove('has-error'); name.removeAttribute('aria-invalid'); } });
    form.addEventListener('submit', e => {
      e.preventDefault();
      const n = name.value.trim();
      if (n.length < 2) {
        err.textContent = 'Please enter your name so we know who is coming.';
        name.parentElement.classList.add('has-error'); name.setAttribute('aria-invalid', 'true'); name.focus();
        return;
      }
      submit.classList.add('is-loading'); submit.disabled = true;
      setTimeout(() => {
        submit.classList.remove('is-loading'); submit.disabled = false;
        const yes = form.attend.value === 'yes';
        const g = clamp(parseInt(guests.value, 10) || 1, 1, 6);
        $('#confirm-title').textContent = yes ? `Thank you, ${n}` : `We’ll miss you, ${n}`;
        $('#confirm-text').textContent = yes
          ? `Your place beneath the stars is saved for ${g} ${g === 1 ? 'guest' : 'guests'}. We can’t wait to celebrate with you.`
          : 'Thank you for letting us know. Your love and prayers mean the world to us.';
        form.hidden = true; confirmBox.hidden = false;
        requestAnimationFrame(() => confirmBox.classList.add('is-shown'));
        confirmBox.focus();
      }, 900);
    });
    $('#rsvp-edit').addEventListener('click', () => {
      confirmBox.classList.remove('is-shown'); confirmBox.hidden = true; form.hidden = false; name.focus();
    });
  })();

  /* ================================================================ SHARE */
  (() => {
    const msg = 'You are warmly invited to celebrate the wedding of Zayaan & Alina. A Night Written in the Stars · 14 February 2027 · Lahore.';
    $('#share-wa').href = 'https://wa.me/?text=' + encodeURIComponent(`${msg}\n\nOpen the invitation: ${SITE_URL}`);
    const nat = $('#share-native');
    if (navigator.share) {
      nat.hidden = false;
      nat.addEventListener('click', () => navigator.share({ title: 'Zayaan & Alina · A Night Written in the Stars', text: msg, url: SITE_URL }).catch(() => {}));
    }
    $('#share-copy').addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(SITE_URL);
        toast('Invitation link copied');
      } catch (e) {
        const ta = document.createElement('textarea');
        ta.value = SITE_URL; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        let ok = false; try { ok = document.execCommand('copy'); } catch (er) {}
        ta.remove();
        toast(ok ? 'Invitation link copied' : 'Copy this link: ' + SITE_URL);
      }
    });
  })();

  /* ====================================================== VENUE map hooks */
  $$('.venue').forEach(v => {
    const url = (v.dataset.mapUrl || '').trim();
    if (!/^https:\/\//.test(url)) return;
    const a = document.createElement('a');
    a.className = 'venue__map'; a.href = url; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Open map';
    v.querySelector('[data-map]').replaceWith(a);
  });

  /* ============================================== CLOSING: two stars merge */
  (() => {
    const sec = $('#closing'), cv = $('#closing-canvas'), ctx = cv.getContext('2d');
    let W, H, dpr, started = false, raf = 0, t0 = 0;
    function size() {
      dpr = DPR(); W = sec.clientWidth; H = sec.clientHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function star(x, y, r, a, col) {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(.2, `rgba(${col},${a * .7})`); g.addColorStop(1, `rgba(${col},0)`);
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
    }
    function finalStar(now) {
      const cx = W / 2, cy = Math.min(H * .26, 230);
      const b = 1 + .08 * Math.sin(now * .002);
      star(cx, cy, 70 * b, .55, '120,220,255');
      star(cx, cy, 16, 1, '200,240,255');
      ctx.strokeStyle = 'rgba(210,245,255,.45)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(cx - 60 * b, cy); ctx.lineTo(cx + 60 * b, cy); ctx.moveTo(cx, cy - 40 * b); ctx.lineTo(cx, cy + 40 * b); ctx.stroke();
    }
    const DUR = 3400, RING = 1600;
    function frame(now) {
      raf = requestAnimationFrame(frame);
      const el = now - t0, cx = W / 2, cy = Math.min(H * .26, 230);
      // fade previous frame to leave soft trails
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = 'rgba(0,0,0,.16)'; ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'lighter';
      if (el < DUR) {
        const p = el / DUR, e = easeInOutCubic(p);
        const R = lerp(Math.min(W * .3, 170), 0, e);
        const ang = p * Math.PI * 5.2;
        star(cx + Math.cos(ang) * R, cy + Math.sin(ang) * R * .55, 18, 1, '95,226,255');
        star(cx - Math.cos(ang) * R, cy - Math.sin(ang) * R * .55, 18, 1, '185,164,255');
      } else {
        const rp = clamp((el - DUR) / RING, 0, 1);
        ctx.globalCompositeOperation = 'source-over';
        ctx.clearRect(0, 0, W, H);
        ctx.globalCompositeOperation = 'lighter';
        if (rp < 1) {
          [0, .18].forEach(off => {
            const q = clamp(rp - off, 0, 1), e = easeOutCubic(q);
            ctx.strokeStyle = `rgba(140,230,255,${.6 * (1 - q)})`; ctx.lineWidth = 1.4;
            ctx.beginPath(); ctx.ellipse(cx, cy, e * Math.min(W * .45, 420), e * Math.min(W * .45, 420) * .5, 0, 0, 6.283); ctx.stroke();
          });
        }
        if (!sec.classList.contains('is-done')) sec.classList.add('is-done');
        finalStar(now);
        if (rp >= 1 && el > DUR + RING + 400) { cancelAnimationFrame(raf); runIdle(); }
      }
    }
    let idleRaf = 0, visible = false;
    function runIdle() { // gentle breathing star only while on screen
      const loop = now => { if (!visible) return; idleRaf = requestAnimationFrame(loop); ctx.clearRect(0, 0, W, H); ctx.globalCompositeOperation = 'lighter'; finalStar(now); };
      cancelAnimationFrame(idleRaf); if (visible && !reduced()) idleRaf = requestAnimationFrame(loop);
    }
    size();
    window.addEventListener('resize', () => { size(); if (started) { ctx.globalCompositeOperation = 'lighter'; finalStar(0); } });
    const obs = new IntersectionObserver(([en]) => {
      visible = en.isIntersecting;
      if (visible && !started) {
        started = true;
        if (reduced()) { sec.classList.add('is-done'); ctx.globalCompositeOperation = 'lighter'; finalStar(0); return; }
        t0 = performance.now(); raf = requestAnimationFrame(frame);
      } else if (visible && started && sec.classList.contains('is-done')) runIdle();
    }, { threshold: .35 });
    obs.observe(sec);
  })();

  /* ================================================================ START */
  const hash = location.hash.replace('#', '');
  if (hash && document.getElementById(hash) && hash !== 'hero') Intro.skipForDeepLink();
  else Intro.init();
})();
