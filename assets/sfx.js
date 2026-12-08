/* 효과음 — 파일 없이 WebAudio로 합성(가볍고 바로 재생). 아주 작게, 짧게.
   SFX.play('tick'|'toggle'|'tab'|'ok'|'pop'|'err') · SFX.muted · 버튼을 누르면 자동으로 tick */
(function () {
  let ctx = null, master = null;
  const KEY = 'smm_sfx';
  const S = window.SFX = { muted: localStorage.getItem(KEY) === '0' };
  const init = () => {
    if (ctx) return ctx;
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; }
    master = ctx.createGain(); master.gain.value = .55; master.connect(ctx.destination);
    return ctx;
  };
  // 짧은 음 하나: 주파수 f → f2로 미끄러지며 감쇠
  const tone = (f, f2, dur, vol, type = 'sine', delay = 0) => {
    const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + .02);
  };
  // 나무 판을 톡 치는 듯한 잡음 클릭
  const knock = (vol, freq = 2400, dur = .03, delay = 0) => {
    const t = ctx.currentTime + delay, n = Math.floor(ctx.sampleRate * dur), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 4);
    const s = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain();
    bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = 1.4; g.gain.value = vol;
    s.buffer = buf; s.connect(bp); bp.connect(g); g.connect(master); s.start(t);
  };
  const SOUNDS = {
    tick: () => { knock(.22, 2600, .025); tone(1800, 1200, .03, .025, 'triangle'); },
    toggle: () => { knock(.18, 1900, .03); tone(660, 990, .07, .05, 'sine'); },
    tab: () => { tone(520, 780, .09, .045, 'sine'); knock(.1, 3200, .02, .01); },
    pop: () => { tone(380, 760, .08, .06, 'sine'); },
    ok: () => { tone(784, 0, .16, .05, 'sine'); tone(1175, 0, .22, .04, 'sine', .07); },
    err: () => { tone(300, 220, .16, .05, 'triangle'); },
  };
  let last = 0;
  S.play = name => {
    if (S.muted || !SOUNDS[name]) return;
    const now = performance.now(); if (name === 'tick' && now - last < 35) return; last = now;
    if (!init()) return; if (ctx.state === 'suspended') ctx.resume();
    try { SOUNDS[name](); } catch (e) { }
  };
  S.setMuted = m => { S.muted = m; localStorage.setItem(KEY, m ? '0' : '1'); document.querySelectorAll('[data-sfx-toggle]').forEach(b => { b.setAttribute('aria-pressed', !m); b.classList.toggle('off', m); }); if (!m) S.play('toggle'); };
  // 누르는 순간(pointerdown)에 소리 — 손을 떼기 전에 반응해야 손맛이 남
  document.addEventListener('pointerdown', e => {
    const el = e.target.closest('button,a.btn,a.open,[role="tab"],[role="radio"],summary,.chip,label.sw'); if (!el || el.disabled) return;
    const kind = el.dataset.sfx || (el.matches('[role="tab"],.tabs button,.steps button') ? 'tab' : el.matches('[aria-pressed],[role="switch"],label.sw,summary') ? 'toggle' : 'tick');
    S.play(kind);
  }, { capture: true, passive: true });
  document.addEventListener('click', e => { const b = e.target.closest('[data-sfx-toggle]'); if (b) S.setMuted(!S.muted); });
  document.addEventListener('DOMContentLoaded', () => S.setMuted && document.querySelectorAll('[data-sfx-toggle]').forEach(b => { b.setAttribute('aria-pressed', !S.muted); b.classList.toggle('off', S.muted); }));
})();
