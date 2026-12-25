// Sound: every effect and the room ambience are synthesized with WebAudio (no audio files).
// sfx(name) plays one effect (the rat and the hard-mode drips included); the AudioContext wakes on the first pointer or key press (browsers, iOS included, block audio before that).
// Volume and mute live in the Esc menu (#sfxVol, #ambVol, #mute) and are saved in localStorage.
(() => {
  const KEY = 'room-sfx';
  let set = {vol: .5, amb: .5, mute: false};   // first-run defaults: both sliders at 50
  try { Object.assign(set, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(set)); } catch (e) {} };

  let ac = null, out, fxBus, ambBus, noiseBuf, bgm = null, crashVerb = null;
  const apply = () => {
    if (!ac) return;
    const t = ac.currentTime;
    out.gain.setTargetAtTime(set.mute ? 0 : 1, t, .03);
    fxBus.gain.setTargetAtTime(set.vol, t, .03);
    ambBus.gain.setTargetAtTime(set.amb, t, .3);
  };

  function wake() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      ac = new AC();
      out = ac.createGain(); out.connect(ac.destination);
      fxBus = ac.createGain(); fxBus.connect(out);
      { const cv = ac.createConvolver(), L = ac.sampleRate * 1.6 | 0, ib = ac.createBuffer(2, L, ac.sampleRate), wet = ac.createGain();   // every effect rings a little in the stone room
        for (let c = 0; c < 2; c++) { const d = ib.getChannelData(c); for (let i = 0; i < L; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / L) ** 2.5; }
        cv.buffer = ib; wet.gain.value = .22; fxBus.connect(cv).connect(wet).connect(out); }
      ambBus = ac.createGain(); ambBus.gain.value = 0; ambBus.connect(out);
      noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      ambience(); music(); apply();
    }
    if (ac.state === 'suspended' && !away()) ac.resume();
  }
  addEventListener('pointerdown', wake, true); addEventListener('keydown', wake, true);
  // silent while the player is elsewhere: another tab or app, or another window with the game still in view
  const away = () => { let w = window; try { if (parent.document.hasFocus) w = parent; } catch (e) {} return document.hidden || !w.document.hasFocus(); };   // inside the tuning page the page around the game counts as the game too
  const hush = () => { if (ac) away() ? ac.suspend() : ac.resume(); };
  document.addEventListener('visibilitychange', hush); for (const e of ['blur', 'focus']) { addEventListener(e, hush); try { if (parent !== window) parent.addEventListener(e, hush); } catch (x) {} }

  // an envelope: quick attack, exponential fall to silence over dur
  const env = (g, at, vol, dur, atk = .005) => { g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + atk); g.gain.exponentialRampToValueAtTime(.0001, at + dur); };
  function tone(f, dur, {type = 'sine', vol = .25, to = 0, at = 0, atk = .005, bus = fxBus} = {}) {
    const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    env(g, t, vol * lvl, dur, atk); o.connect(g).connect(bus); o.start(t); o.stop(t + dur + .05);
  }
  function noise(dur, {f = 1000, to = 0, type = 'lowpass', q = 1, vol = .3, at = 0, atk = .005, bus = fxBus} = {}) {
    const t = ac.currentTime + at, s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; s.loop = true; s.playbackRate.value = .8 + Math.random() * .4;
    fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, t); if (to) fl.frequency.exponentialRampToValueAtTime(to, t + dur);
    env(g, t, vol * lvl, dur, atk); s.connect(fl).connect(g).connect(bus); s.start(t, Math.random()); s.stop(t + dur + .05);
  }
  // a small shimmer: the enchant sound's partial bank in miniature (each partial a pair beating a few Hz apart), swelling in over sw and fading over dur
  const SHIM = [[1, 0], [1.249, -6], [1.988, -2], [2.766, -7], [4.017, -9], [8.07, -6]];
  function shim(f0, {dur = .8, vol = .3, sw = .08, at = 0} = {}) {
    const t = ac.currentTime + at + .005, ny = ac.sampleRate / 2 - 800;
    for (const [r, db] of SHIM) {
      const f = f0 * r; if (f > ny) continue;
      const a = vol * lvl * .25 * 10 ** (db / 20), pk = t + sw * (r > 3 ? .6 : 1), end = pk + dur / (1 + r * .15);
      for (const side of [-1, 1]) {
        const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f + side * (1.5 + f * .004);
        g.gain.setValueAtTime(.00001, t); g.gain.exponentialRampToValueAtTime(a, pk); g.gain.exponentialRampToValueAtTime(.00001, end);
        o.connect(g).connect(fxBus); o.start(t); o.stop(end + .05);
      }
    }
  }
  const jit = () => .94 + Math.random() * .12;
  let lvl = 1;   // the playing sound's level trim (LV below), applied by tone, noise and shim   // small pitch drift so repeats do not sound mechanical

  // an option enchanted (sfx('opt', {t: tier, isNew})): rebuilt from a reference pickup sound, no hit.
  // 15 shimmering partials (each a pair beating a few Hz apart) swell in over ~.25 s, bloom and fade by ~1.5 s over a 47 Hz sub,
  // a thin air wash and glitter grains. T9 sits on the reference's 1041 Hz; each tier moves a semitone; higher tiers ring longer and fuller.
  const OPT_P = [[1, -25, 1.1, 6], [1.249, -27, 1.2, 12], [1.988, -17, 1.3, 20], [2.766, -23, 1, 15], [4.017, -21, .9, 18], [4.762, -22, .8, 20], [6.03, -34, .7, 25],
    [7.07, -28, .7, 30], [8.07, -10, 1, 40], [10.76, -21, .55, 35], [11.91, -28, .5, 40], [14.17, -38, .45, 50], [15.1, -40, .4, 50], [16.14, -32, .45, 50], [18.06, -42, .35, 60]];   // [ratio, dB, decay s, beat Hz]
  function opt({t = 1, isNew = false} = {}) {
    t = Math.min(t, 18);   // past T18 (blood pacts) keeps the T18 sound
    const bus = fxBus, t0 = ac.currentTime + .02, at = t0 + .03, k = Math.min(1, (t - 1) / 17), f0 = 1041 * 2 ** ((t - 9) / 12), sw = .25, ny = ac.sampleRate / 2 - 800, end = .75 + .4 * k;
    for (const [r, db, d, beat] of OPT_P) {
      const f = f0 * r; if (f > ny) continue;
      const amp = .16 * 10 ** (db / 20) * (1 + .4 * k);
      for (const side of [-1, 1]) {
        const o = ac.createOscillator(), g = ac.createGain(), pk = at + sw * (r > 5 ? .5 : r > 2.5 ? .75 : 1) * (.85 + Math.random() * .3);   // the highs bloom first
        o.frequency.value = f + side * beat / 2 * (1 + .5 * k);
        g.gain.setValueAtTime(.00001, at); g.gain.exponentialRampToValueAtTime(amp, pk); g.gain.setTargetAtTime(amp * .6, pk, .12); g.gain.exponentialRampToValueAtTime(.00001, pk + d * end);
        o.connect(g).connect(bus); o.start(at); o.stop(pk + d * end + .05);   // start at the ramp: a gain node is 1 until its first event
      }
    }
    { const o = ac.createOscillator(), g = ac.createGain(), sv = .28 + .15 * k;
      o.frequency.value = 47; g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(sv, t0 + .04); g.gain.setValueAtTime(sv, t0 + .14); g.gain.exponentialRampToValueAtTime(.0001, t0 + .75 + .25 * k);
      o.connect(g).connect(bus); o.start(t0); o.stop(t0 + 1.3); }
    for (const [bf, bv] of [[3000, .07], [4500, .09], [7500, .1], [11200, .08], [15000, .04]]) {
      if (bf > ny) continue;
      const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
      s.buffer = noiseBuf; s.loop = true; fl.type = 'bandpass'; fl.frequency.value = bf; fl.Q.value = .9;
      g.gain.setValueAtTime(.00001, at); g.gain.exponentialRampToValueAtTime(bv, at + sw * .65); g.gain.exponentialRampToValueAtTime(.00001, at + sw + .45 + .2 * k);
      s.connect(fl).connect(g).connect(bus); s.start(at); s.stop(at + sw + .7);
    }
    for (let i = 0; i < 70 + 40 * k; i++) { const f = [4500, 7500, 11200][i % 3] * 2 ** ((t - 9) / 24) * (1 + (Math.random() - .5) * .12); if (f < ny) tone(f, .03 + Math.random() * .05, {type: 'sine', vol: .012, at: .14 + Math.random() * (.38 + .1 * k), bus}); }
    if (t >= 15) {   // a metal bell under the top tiers (FM: an inharmonic modulator whose depth dies away)
      const s0 = at + sw, dur = 1.4 + k, c = ac.createOscillator(), m = ac.createOscillator(), mg = ac.createGain(), g = ac.createGain(), f = f0 / 2;
      c.frequency.value = f; m.frequency.value = f * 1.414; mg.gain.setValueAtTime(f * 3, s0); mg.gain.exponentialRampToValueAtTime(f * .05, s0 + dur * .5);
      m.connect(mg).connect(c.frequency); env(g, s0, .03 + .02 * k, dur, .002); c.connect(g).connect(bus); c.start(s0); m.start(s0); c.stop(s0 + dur + .05); m.stop(s0 + dur + .05);
    }
    if (isNew) [1.5, 2.5, 3].forEach((r, i) => tone(Math.min(f0 * 8 * r, ny) / 2, .35 + .3 * k, {type: 'sine', vol: .03, at: .02 + sw + .06 + i * .07, bus}));   // a new option: three glints after the bloom
  }

  // the room: a low, breathing wind (modelled on a reference space ambience, lowered to 150 Hz).
  // It is rendered once, offline, into a 48 s stereo loop: every period in it divides 48 s and every noise buffer is 48 s long,
  // so after one settling pass the signal repeats exactly, and the second pass loops with no seam.
  const AMB_L = 48, AMB_SR = 24000, AMB_RMS = .0059;   // 8.4% of the level first previewed (30%, 2.5x quieter, then x.7 under the music, all asked for); the menu slider scales it further
  function buildAmb(oc) {
    const L = AMB_L, sr = oc.sampleRate, n = L * sr, q = f => Math.max(1, Math.round(f * L)) / L;   // q: snap a frequency to the loop's grid
    const base = 150, sc = base / 443, cents = 400, bp = 24;   // the hum's centre, its breathing glide (±4 semitones) and one breath (24 s)
    const out = oc.createGain(), mg = oc.createChannelMerger(2); out.connect(oc.destination);
    { const sp = oc.createChannelSplitter(2), m2 = oc.createChannelMerger(2); mg.connect(sp);   // a little of each ear in the other
      for (const [a, b, v] of [[0, 0, 1], [1, 1, 1], [0, 1, .3], [1, 0, .3]]) { const g = oc.createGain(); g.gain.value = v; sp.connect(g, a).connect(m2, 0, b); }
      m2.connect(out); }
    { const cv = oc.createConvolver(), rl = 3.5 * sr | 0, ib = oc.createBuffer(2, rl, sr), wet = oc.createGain();   // long soft reverb
      for (let c = 0; c < 2; c++) { const d = ib.getChannelData(c); for (let i = 0; i < rl; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / rl) ** 3; }
      cv.buffer = ib; wet.gain.value = .35; out.connect(cv).connect(wet).connect(oc.destination); }
    const breath = oc.createGain();   // a 24 s breath plus a 48 s drift, in cents; a sine glide integrates to zero over its period, so phases come back each loop
    for (const [r, w] of [[1 / bp, .7], [1 / L, .3]]) { const o = oc.createOscillator(), g = oc.createGain(); o.frequency.value = q(r); g.gain.value = cents * w; o.connect(g).connect(breath); o.start(0); }
    { const o = oc.createOscillator(), g = oc.createGain(); o.frequency.value = q(1 / bp); g.gain.value = .25; o.connect(g).connect(out.gain); o.start(0); }   // louder on the in-breath
    const noiseSrc = () => { const b = oc.createBuffer(1, n, sr), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; const s = oc.createBufferSource(); s.buffer = b; s.loop = true; s.start(0); return s; };
    const swell = (g, v, depth, rates) => { g.gain.value = v; for (const r of rates) { const o = oc.createOscillator(), d = oc.createGain(); o.frequency.value = q(r); d.gain.value = v * depth / rates.length; o.connect(d).connect(g.gain); o.start(0); } };
    const R = () => (.06 + Math.random() * .21) * 8 / bp;
    const band = (ch, f, Q, v, rates) => { const a = oc.createBiquadFilter(), b = oc.createBiquadFilter(), g = oc.createGain();
      a.type = b.type = 'bandpass'; a.frequency.value = b.frequency.value = f; a.Q.value = b.Q.value = Q;
      noiseSrc().connect(a).connect(b).connect(g).connect(mg, 0, ch); swell(g, v, .5, rates); breath.connect(a.detune); breath.connect(b.detune); };
    for (let ch = 0; ch < 2; ch++) {
      band(ch, base, 4, 1, [R(), R(), .27 * 8 / bp]);   // the wind itself
      for (let i = -3; i <= 3; i++) {   // a faint tonal core that beats slowly; glides in Hz (not cents) so its phase returns each loop
        const o = oc.createOscillator(), g = oc.createGain(), hz = oc.createGain(); o.frequency.value = q(base + (i * 3.5 + Math.random() - .5) * sc);
        hz.gain.value = o.frequency.value * Math.LN2 / 1200; breath.connect(hz).connect(o.frequency); o.connect(g).connect(mg, 0, ch); o.start(0);
        swell(g, .0018 * (1 - Math.abs(i) / 4), .6, [R(), R()]);
      }
      for (const [f, db] of [[669, -24], [781, -27], [505, -29], [643, -32], [757, -32], [522, -32], [1128, -37], [1316, -33], [1889, -41]]) band(ch, f * sc, 8, 10 ** (db / 20) * (f < 900 ? 2 : .6) * Math.sqrt(8 / 40), [R(), R()]);
      { const lp = oc.createBiquadFilter(), g = oc.createGain(); lp.type = 'lowpass'; lp.frequency.value = 140; noiseSrc().connect(lp).connect(g).connect(mg, 0, ch); swell(g, .018, .6, [R(), R()]); }   // low rumble
      { const hp = oc.createBiquadFilter(), g = oc.createGain(); hp.type = 'highpass'; hp.frequency.value = 3500; noiseSrc().connect(hp).connect(g).connect(mg, 0, ch); g.gain.value = .0003; }   // faint air
    }
  }
  async function ambience() {
    const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (!OAC) return;
    const oc = new OAC(2, 2 * AMB_L * AMB_SR, AMB_SR); buildAmb(oc);
    const p = oc.startRendering(), full = p && p.then ? await p : await new Promise(res => { oc.oncomplete = e => res(e.renderedBuffer); });   // old Safari: event, not promise
    const n = AMB_L * AMB_SR, buf = ac.createBuffer(2, n, AMB_SR); let e = 0;
    for (let c = 0; c < 2; c++) { const d = full.getChannelData(c).subarray(n); buf.getChannelData(c).set(d); for (let i = 0; i < n; i += 4) e += d[i] * d[i]; }
    const k = AMB_RMS / Math.sqrt(e / (n / 2)), s = ac.createBufferSource(), g = ac.createGain();
    for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); for (let i = 0; i < n; i++) d[i] *= k; }
    s.buffer = buf; s.loop = true; g.gain.setValueAtTime(0, ac.currentTime); g.gain.linearRampToValueAtTime(1, ac.currentTime + 4);   // fade in over 4 s
    s.connect(g).connect(ambBus); s.start(); window.sfx.amb = true;
  }
  // the room's music: a dark fingerpicked guitar (made with ACE-Step, cut into a seamless 114.3 s loop), over the wind on the same slider
  const MUSIC_GAIN = .15;   // the file averages -17 dBFS; x.15 sits it near -33, under the effects
  const musicBytes = fetch('audio/room_guitar.ogg').then(r => r.arrayBuffer()).catch(() => null);   // downloaded at page load, so the first click on the title screen only has to decode it
  async function music() {
    try {
      const buf = await ac.decodeAudioData(await musicBytes);
      const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf; s.loop = true;   // the loop's ends were matched when it was cut, so it wraps without a seam
      g.gain.setValueAtTime(0, ac.currentTime); g.gain.linearRampToValueAtTime(MUSIC_GAIN, ac.currentTime + 1.5);   // quick, so it is heard on the title screen
      s.connect(g).connect(ambBus); s.start(); window.sfx.music = true;
    } catch (e) {}   // shortcut: Ogg Vorbis only; a browser that cannot decode it plays the wind alone. Add an .m4a copy if that matters.
  }

  // interaction (UI click, close-up open/close, pick up/put down): one short, round "턱." of soft wood,
  // a low-mid knock over a muffled tap; p = pitch, g = loudness, tail = an airy tail after it
  function chuck(p = 1, g = 1, tail = 0) {
    g *= .4;   // sits about as loud as the old interaction sounds
    tone(160 * p, .06, {to: 110 * p, vol: .4 * g, atk: .0008}); noise(.03, {f: 900 * p, vol: .35 * g, atk: .0008});
    if (tail) noise(.25, {f: 2500 * p, type: 'bandpass', q: .8, vol: .04 * tail, atk: .02, at: .02});
  }
  const S = {
    opt,
    // UI and handling: soft taps, air and low thuds instead of beeps
    click: () => chuck(1.3, .45),
    tick: () => noise(.012, {f: 3200 * jit(), type: 'bandpass', q: 2, vol: .06, atk: .001}),
    open: () => chuck(1.15, 1, 1),
    close: () => chuck(.85, .9),
    step: () => { noise(.07, {f: 300 * jit(), vol: .2, atk: .004}); tone(70 * jit(), .08, {vol: .06}); },
    pick: () => chuck(1.05, .8),
    drop: () => chuck(.75, 1),
    place: () => { shim(523, {dur: .9, vol: .4, sw: .1}); tone(65, .25, {vol: .15}); },
    toss: () => noise(.3, {f: 400, to: 1800, type: 'bandpass', q: 1, vol: .12, atk: .12}),
    swing: () => noise(.25, {f: 300, to: 1400, type: 'bandpass', q: .8, vol: .2, atk: .1}),
    // enchanting
    up: () => { shim(392, {dur: 1.2, vol: .3, sw: .35, at: .45}); shim(784, {dur: 1.4, vol: .3, sw: .45, at: .6}); tone(55, 1.4, {vol: .15, atk: .4, at: .45}); },
    fail: () => { tone(110, .6, {to: 82, vol: .12, at: .1}); tone(116.5, .6, {to: 87, vol: .1, at: .1}); noise(.5, {f: 900, to: 200, vol: .08, atk: .05, at: .1}); },   // a dull fizzle
    saved: () => { shim(330, {dur: 1, vol: .35, sw: .15, at: .1}); noise(.6, {f: 3000, type: 'bandpass', q: .8, vol: .05, atk: .15, at: .1}); },
    break: () => {
      noise(.4, {f: 2500, type: 'highpass', vol: .25}); tone(70, .8, {to: 35, vol: .35});
      for (let i = 0; i < 7; i++) shim(900 + Math.random() * 1500, {dur: .25, vol: .12, sw: .005, at: .02 + Math.random() * .35});   // shards: tiny shimmers, not blips
    },
    // the tribute window and the stage
    tribute: () => { tone(98, 1.6, {vol: .22}); shim(196, {dur: 1.6, vol: .35, sw: .06}); },
    untribute: () => { shim(196, {dur: .8, vol: .3, sw: .25}); tone(147, .6, {to: 98, vol: .12}); },
    store: () => { tone(80, .15, {to: 50, vol: .2}); noise(.1, {f: 500, vol: .14}); },
    pass: () => { shim(392, {dur: 1.4, vol: .3, sw: .3}); shim(587, {dur: 1.4, vol: .25, sw: .3, at: .15}); },
    forgiven: () => { shim(330, {dur: 1, vol: .3, sw: .2}); tone(220, .8, {to: 196, vol: .06}); },
    rumble: () => noise(1.2, {f: 160, vol: .45, atk: .8}),
    // the spiked ceiling slams down: a deep hit (42 Hz falling to 20) with stone grit, sent also into a 4 s stone-room reverb so it booms through the room
    crash: () => {
      if (!crashVerb) { const cv = ac.createConvolver(), L = ac.sampleRate * 4 | 0, ib = ac.createBuffer(2, L, ac.sampleRate), w = ac.createGain();
        for (let c = 0; c < 2; c++) { const d = ib.getChannelData(c); for (let i = 0; i < L; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / L) ** 2; }
        cv.buffer = ib; w.gain.value = .55; crashVerb = ac.createGain(); crashVerb.connect(fxBus); crashVerb.connect(cv); cv.connect(w).connect(fxBus); }   // built once, on the first slam
      const bus = crashVerb;
      noise(2.6, {f: 380, to: 45, vol: .75, bus}); tone(42, 2.4, {to: 20, vol: .7, bus}); tone(30, 2.8, {to: 18, vol: .45, atk: .01, bus});
      for (let i = 0; i < 6; i++) noise(.06, {f: 700, type: 'bandpass', vol: .12, at: .1 + Math.random() * .8, bus});
    },
    blood: () => noise(2, {f: 300, to: 120, type: 'bandpass', q: 4, vol: .25, atk: .3}),
    card: () => { noise(.5, {f: 4000, type: 'bandpass', q: .7, vol: .05, atk: .25}); shim(659, {dur: .9, vol: .3, sw: .25}); },
    cardPick: () => { shim(880, {dur: .8, vol: .35, sw: .03}); tone(110, .3, {vol: .1}); },
    buy: () => { tone(1760, .25, {vol: .06}); tone(2637, .18, {vol: .04, at: .05}); noise(.02, {f: 5000, type: 'highpass', vol: .06, atk: .001}); },   // a soft coin chink
    // 대성공 started (sfx('crit', {t, isNew}) in place of 'opt'): the option's own sound, and over it a surge,
    // shimmer grains whirling up from low to high in .6 s that scatter at the top with a low hit
    crit: a => {
      opt(a); lvl = .7;
      for (let i = 0; i < 26; i++) { const k = i / 25; shim(220 * 2 ** (k * 3.2), {dur: .35 + .5 * k, vol: .12 + .08 * k, sw: .02, at: k * .6}); }
      noise(.7, {f: 500, to: 8000, type: 'bandpass', q: .8, vol: .1, atk: .55});
      tone(50, 1.2, {to: 30, vol: .45, atk: .002, at: .6}); for (let i = 0; i < 30; i++) tone(3000 + Math.random() * 6000, .05 + Math.random() * .1, {vol: .02, at: .6 + Math.random() * 1.2});
      window.sfx('critBgm');   // last: it resets the level trim when it returns
    },
    // 대성공 BGM (9 s, started by crit): a slot-machine win, three 3 s phrases, each a step higher (C, D, E) — an arpeggio racing up,
    // a wave of notes rolling up and down, a run tumbling down from the top; every note echoed an 8th later an octave lower; a bass note keeps the beat
    critBgm: () => {
    const Bt = .375, s16 = Bt / 4;   // 160 BPM: a 3 s phrase is 8 beats
    const bus = bgm = ac.createGain(); bus.connect(fxBus);   // its own fader, so critEnd can cut it when the 대성공 window closes
    const pluck0 = (f, at, v = 1, d = .3) => { tone(f, d, {vol: .085 * v, atk: .002, at, bus}); tone(f * 2.01, d * .5, {vol: .03 * v, atk: .002, at, bus}); };
    const pluck = (f, at, v = 1, d = .3) => { pluck0(f, at, v, d); pluck0(f / 2, at + Bt / 2, v * .45, d * 1.4); };   // every note again an 8th later, an octave lower and softer, like an echo underneath
    // one 3 s jackpot phrase, pitched notes only: an arpeggio racing up two octaves, a wave of notes rolling up, down and up,
    // the chord landing, then a fast run tumbling down from the top; a bass note on every beat keeps time
    const phrase = (t0, up, land, k = 0) => {
      up.forEach((f, i) => pluck(f, t0 + i * s16, .8 + .02 * i));
      const w = [up[4], up[5], up[6], up[7]]; [0, 1, 2, 3, 2, 1, 2, 3].forEach((n, i) => pluck(w[n], t0 + 2 * Bt + i * s16, .8 + .15 * n, .22));   // a wave: up, back down, up again; louder at the crest
      const L = t0 + 4 * Bt;   // no chord hit here (asked): the run tumbles straight in
      const run = [land[0] * 16, land[2] * 8, land[1] * 8, land[0] * 8, land[2] * 4, land[1] * 4, land[0] * 4, land[2] * 2, land[1] * 2, land[0] * 2];   // down from the top, twice over
      for (let i = 0; i < 20; i++) pluck(run[i % 10] / (i < 10 ? 1 : 2), L + .12 + i * s16 * .9, .7 - .015 * i + .1 * k, .18);
      for (let i = 0; i < 8; i++) tone((i % 2 ? land[2] : land[0]) / 2, Bt * .9, {vol: .13, atk: .005, at: t0 + i * Bt, bus});
    };
    const arp = ch => [ch[0], ch[1], ch[2], ch[0] * 2, ch[1] * 2, ch[2] * 2, ch[0] * 4, ch[1] * 4].map(f => f * 2);
    [[261.6, 329.6, 392], [293.7, 370, 440], [329.6, 415.3, 493.9]].forEach((M, r) => phrase(r * 3, arp(M), M, r / 2));
    },
    // the 대성공 window closed: fade the BGM out at once (asked: the window stays 2 s and the tune stops with it), and let the next 대성공 start it again
    critEnd: () => { if (bgm) { bgm.gain.setTargetAtTime(0, ac.currentTime, .04); bgm = null; } last.critBgm = -Infinity; },
    // death under the spiked ceiling (with crash): dull spikes driving in, bones crushed, blood thrown out, a long low gurgle, drips.
    // Every other death or so (random) a layered low mush is added under it, so it does not sound the same each time
    gore: () => {
      const squelch = (at, dur, lo, hi, vol, rate = 25, Q = 6) => { const t = ac.currentTime + at + .005, s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
        s.buffer = noiseBuf; s.loop = true; fl.type = 'bandpass'; fl.Q.value = Q; const n = Math.max(2, dur * rate | 0), c = new Float32Array(n); for (let i = 0; i < n; i++) c[i] = lo + Math.random() * (hi - lo);
        fl.frequency.setValueCurveAtTime(c, t, dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * lvl, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
        s.connect(fl).connect(g).connect(fxBus); s.start(t, Math.random()); s.stop(t + dur + .05); };
      const crack = (at, v = 1) => noise(.004 + Math.random() * .012, {f: 1500 + Math.random() * 5000, type: 'bandpass', q: 2, vol: (.12 + Math.random() * .2) * v, atk: .0005, at});
      const splat = (at, v = 1) => { noise(.12, {f: 900, to: 200, vol: .35 * v, atk: .002, at}); squelch(at, .25, 300, 1400, .25 * v, 40); };
      const drip = (at, v = 1) => noise(.03, {f: 500 + Math.random() * 500, type: 'bandpass', q: 4, vol: .15 * v, atk: .002, at});
      const thunk = (at, f = 110, v = 1) => { tone(f, .15, {to: f * .45, vol: .5 * v, atk: .001, at}); noise(.05, {f: 700, vol: .5 * v, atk: .001, at}); splat(at + .01, .8 * v); };   // a spike driving in: dull, not metallic
      [0, .08, .18].forEach(at => { thunk(at, 75, 1.1); splat(at + .04, .9); });
      for (let i = 0; i < 22; i++) crack(.1 + Math.random() * .4, .8);
      squelch(.35, 2.2, 90, 380, .34, 8, 5);
      if (Math.random() < .5) { for (let i = 0; i < 6; i++) squelch(.15 + i * .2, .7 + Math.random() * .3, 100, 450, .2, 14 + Math.random() * 10, 7); noise(1.5, {f: 260, type: 'bandpass', q: 3, vol: .12, atk: .1, at: .2}); }
      for (let i = 0; i < 6; i++) splat(.4 + Math.random() * 1, .5);
      for (let i = 0; i < 9; i++) drip(.9 + Math.random() * 1.6, .8);
    },
    win: () => { shim(262, {dur: 2.5, vol: .4, sw: .5}); shim(392, {dur: 2.5, vol: .35, sw: .5, at: .2}); shim(523, {dur: 2.5, vol: .3, sw: .5, at: .4}); tone(55, 2.5, {vol: .2, atk: .5}); },
    // the room's small life
    squeak: () => { tone(2600 * jit(), .07, {to: 3400, vol: .03}); tone(3100 * jit(), .06, {to: 2400, vol: .022, at: .09}); },
    scurry: () => noise(.025, {f: 3500 * jit(), type: 'bandpass', q: 2, vol: .0175}),   // halved (asked for)
    drip: () => tone(1500 * jit(), .1, {to: 2800, vol: .07}),   // a clear water plink that bends up, ringing in the room
  };
  // level trims so the new, longer sounds sit about as loud as the old beeps did (measured by peak, then eased for length)
  const LV = {gore: .55, crash: .66, critBgm: 1.6, open: .6, step: .35, place: .6, swing: .6, up: .6, fail: .45, saved: .5, store: .6, pass: .5, forgiven: .5, card: .5, cardPick: .7, win: .55, toss: .8};
  const last = {}, GAP = {drip: 4000, critBgm: 9000};   // critBgm: a 대성공 inside the 9 s tune does not start a second copy   // hard-mode drops fall every .2-.7 s: only one in several is heard
  window.sfx = (name, a) => {
    if (!ac || ac.state !== 'running' || set.mute || !S[name]) return;
    const now = performance.now(); if (now - (last[name] ?? -Infinity) < (GAP[name] || 40)) return;   // never played yet: not blocked, even right after page load
    last[name] = now;   // a burst of the same sound (count-up ticks) plays once per 40 ms
    lvl = LV[name] || 1; S[name](a); lvl = 1;
  };

  // Esc menu controls (this script is deferred, so the menu is already parsed)
  const $ = id => document.getElementById(id), vol = $('sfxVol'), amb = $('ambVol'), mute = $('mute');
  if (!vol) return;
  vol.value = set.vol * 100; amb.value = set.amb * 100; mute.setAttribute('aria-pressed', String(set.mute));
  vol.addEventListener('input', () => { set.vol = vol.value / 100; apply(); save(); });
  vol.addEventListener('change', () => sfx('click'));
  amb.addEventListener('input', () => { set.amb = amb.value / 100; apply(); save(); });
  mute.addEventListener('click', () => { set.mute = !set.mute; mute.setAttribute('aria-pressed', String(set.mute)); apply(); save(); });
})();
