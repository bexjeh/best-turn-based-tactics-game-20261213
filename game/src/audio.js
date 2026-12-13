'use strict';
/* Emberfall Tactics — WebAudio synth: every sound is generated, no assets. */
EF.audio = (() => {
  let ctx = null, master = null, muted = false;
  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.32;
    master.connect(ctx.destination);
    return true;
  }
  function tone(freq, dur, type, vol, slideTo, delay) {
    if (muted || !ensure()) return;
    const t0 = ctx.currentTime + (delay || 0);
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    g.gain.setValueAtTime(vol || 0.5, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g); g.connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }
  function noise(dur, vol, lowpass, delay) {
    if (muted || !ensure()) return;
    const t0 = ctx.currentTime + (delay || 0);
    const len = Math.max(1, (ctx.sampleRate * dur) | 0);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lowpass || 1200;
    const g = ctx.createGain(); g.gain.value = vol || 0.4;
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t0);
  }
  const S = {
    select()  { tone(660, 0.07, 'triangle', 0.25); },
    move()    { noise(0.16, 0.12, 700); tone(196, 0.14, 'sine', 0.12, 147); },
    step()    { noise(0.05, 0.07, 500); },
    swing()   { noise(0.14, 0.22, 2600); },
    hit()     { tone(140, 0.16, 'square', 0.3, 70); noise(0.12, 0.3, 900); },
    crit()    { tone(880, 0.22, 'sawtooth', 0.28, 220); noise(0.2, 0.35, 3000); },
    miss()    { noise(0.18, 0.14, 3400); tone(520, 0.14, 'sine', 0.1, 300); },
    heal()    { [523, 659, 784].forEach((f, i) => tone(f, 0.28, 'sine', 0.22, null, i * 0.09)); },
    fire()    { noise(0.4, 0.3, 1600); tone(220, 0.35, 'sawtooth', 0.14, 90); },
    poison()  { tone(392, 0.3, 'triangle', 0.2, 196); noise(0.25, 0.1, 2400); },
    shield()  { tone(440, 0.25, 'triangle', 0.25, 660); },
    death()   { tone(330, 0.5, 'triangle', 0.3, 82); noise(0.4, 0.18, 600); },
    levelup() { [392, 523, 659, 784].forEach((f, i) => tone(f, 0.3, 'triangle', 0.26, null, i * 0.1)); },
    turn()    { tone(294, 0.16, 'triangle', 0.2); tone(440, 0.2, 'triangle', 0.2, null, 0.12); },
    denied()  { tone(160, 0.14, 'square', 0.16, 120); },
    victory() { [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.55, 'triangle', 0.3, null, i * 0.16)); },
    defeat()  { [392, 370, 349, 311].forEach((f, i) => tone(f, 0.6, 'triangle', 0.28, null, i * 0.22)); },
    click()   { tone(740, 0.05, 'triangle', 0.18); },
  };
  return {
    play(name) { if (S[name]) { try { S[name](); } catch (e) { /* audio is decoration */ } } },
    toggle() { muted = !muted; return muted; },
    get muted() { return muted; },
    unlock() { ensure(); },
  };
})();
