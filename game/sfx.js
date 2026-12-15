// Sound: every effect and the room ambience are synthesized with WebAudio (no audio files).
// sfx(name) plays one effect (the rat and the hard-mode drips included); the AudioContext wakes on the first pointer or key press (browsers, iOS included, block audio before that).
// Volume and mute live in the Esc menu (#sfxVol, #ambVol, #mute) and are saved in localStorage.
(() => {
  const KEY = 'room-sfx';
  let set = {vol: .8, amb: .5, mute: false};
  try { Object.assign(set, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(set)); } catch (e) {} };

  let ac = null, out, fxBus, ambBus, noiseBuf;
  const apply = () => {
    if (!ac) return;
    const t = ac.currentTime;
    out.gain.setTargetAtTime(set.mute ? 0 : 1, t, .03);
    fxBus.gain.setTargetAtTime(set.vol, t, .03);
    ambBus.gain.setTargetAtTime(set.amb * .6, t, .3);
  };

  function wake() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      ac = new AC();
      out = ac.createGain(); out.connect(ac.destination);
      fxBus = ac.createGain(); fxBus.connect(out);
      ambBus = ac.createGain(); ambBus.gain.value = 0; ambBus.connect(out);
      noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      ambience(); apply();
    }
    if (ac.state === 'suspended' && !document.hidden) ac.resume();
  }
  addEventListener('pointerdown', wake, true); addEventListener('keydown', wake, true);
  document.addEventListener('visibilitychange', () => { if (ac) document.hidden ? ac.suspend() : ac.resume(); });

  // an envelope: quick attack, exponential fall to silence over dur
  const env = (g, at, vol, dur, atk = .005) => { g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + atk); g.gain.exponentialRampToValueAtTime(.0001, at + dur); };
  function tone(f, dur, {type = 'triangle', vol = .25, to = 0, at = 0, bus = fxBus} = {}) {
    const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    env(g, t, vol, dur); o.connect(g).connect(bus); o.start(t); o.stop(t + dur + .05);
  }
  function noise(dur, {f = 1000, to = 0, type = 'lowpass', q = 1, vol = .3, at = 0, atk = .005, bus = fxBus} = {}) {
    const t = ac.currentTime + at, s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; s.loop = true; s.playbackRate.value = .8 + Math.random() * .4;
    fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, t); if (to) fl.frequency.exponentialRampToValueAtTime(to, t + dur);
    env(g, t, vol, dur, atk); s.connect(fl).connect(g).connect(bus); s.start(t, Math.random()); s.stop(t + dur + .05);
  }
  const arp = (fs, step, o) => fs.forEach((f, i) => tone(f, o.dur || .3, {...o, at: (o.at || 0) + i * step}));
  const jit = () => .94 + Math.random() * .12;   // small pitch drift so repeats do not sound mechanical

  // the room: a low two-oscillator drone that slowly beats, a candle-fire rumble, and random crackles
  function ambience() {
    for (const [f, v] of [[55, .16], [55.6, .12], [110.3, .05]]) {
      const o = ac.createOscillator(), g = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain();
      o.frequency.value = f; g.gain.value = v; l.frequency.value = .07 + Math.random() * .08; lg.gain.value = v * .5;
      l.connect(lg).connect(g.gain); o.connect(g).connect(ambBus); o.start(); l.start();
    }
    const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; s.loop = true; fl.type = 'lowpass'; fl.frequency.value = 260; g.gain.value = .06;
    s.connect(fl).connect(g).connect(ambBus); s.start();
    const crackle = () => { if (ac.state === 'running') noise(.02 + Math.random() * .03, {f: 1500 + Math.random() * 2500, type: 'bandpass', q: 3, vol: .05 + Math.random() * .1, bus: ambBus}); setTimeout(crackle, 80 + Math.random() * 700); };
    crackle();
  }

  const S = {
    click: () => tone(1100, .04, {vol: .1}),
    open: () => tone(300, .12, {to: 520, vol: .12, type: 'sine'}),
    close: () => tone(520, .12, {to: 300, vol: .12, type: 'sine'}),
    step: () => noise(.06, {f: 500 * jit(), vol: .14}),
    pick: () => tone(500 * jit(), .1, {to: 900, vol: .14, type: 'sine'}),
    drop: () => { tone(380 * jit(), .12, {to: 200, vol: .14, type: 'sine'}); noise(.05, {f: 700, vol: .1, at: .08}); },
    place: () => { tone(1320, .35, {vol: .12}); tone(660, .5, {vol: .1, type: 'sine'}); },
    toss: () => { noise(.18, {f: 600, to: 2400, type: 'bandpass', q: 2, vol: .12}); noise(.05, {f: 600, vol: .14, at: .3}); },
    swing: () => noise(.18, {f: 400, to: 3000, type: 'bandpass', q: 1.5, vol: .2, atk: .05}),
    ok: () => arp([523, 659, 784, 1047], .06, {vol: .16, dur: .35, at: .12}),
    up: () => { arp([784, 988, 1175, 1568, 2093], .05, {vol: .12, dur: .5, at: .45, type: 'sine'}); noise(.8, {f: 6000, type: 'highpass', vol: .05, at: .45, atk: .2}); },
    fail: () => tone(260, .3, {to: 130, vol: .1, type: 'square', at: .12}),
    saved: () => { tone(880, .25, {vol: .14, type: 'sine', at: .12}); tone(1320, .4, {vol: .1, type: 'sine', at: .2}); },
    break: () => {
      noise(.5, {f: 3000, type: 'highpass', vol: .3}); tone(90, .5, {to: 40, vol: .35, type: 'sine'});
      for (let i = 0; i < 9; i++) tone(1800 + Math.random() * 3200, .12, {vol: .06, type: 'square', at: .02 + Math.random() * .4});
    },
    tribute: () => { tone(196, 1.2, {vol: .22, type: 'sine'}); tone(392, .9, {vol: .1, type: 'sine'}); tone(588, .6, {vol: .05, type: 'sine'}); },
    untribute: () => { tone(392, .5, {to: 196, vol: .14, type: 'sine'}); tone(588, .3, {to: 294, vol: .05, type: 'sine'}); },   // the tribute bell, falling
    store: () => { noise(.08, {f: 400, vol: .2}); tone(330, .2, {vol: .08, type: 'sine'}); },
    pass: () => arp([392, 523, 659, 784], .09, {vol: .14, dur: .5}),
    forgiven: () => arp([523, 466], .15, {vol: .12, dur: .4}),
    rumble: () => noise(1.2, {f: 160, vol: .45, atk: .8}),
    crash: () => { noise(1.6, {f: 600, to: 80, vol: .7}); tone(60, 1.2, {to: 28, vol: .6, type: 'sine'}); for (let i = 0; i < 6; i++) noise(.05, {f: 1500, type: 'bandpass', vol: .15, at: .1 + Math.random() * .6}); },
    blood: () => noise(2, {f: 300, to: 120, type: 'bandpass', q: 4, vol: .25, atk: .3}),
    card: () => arp([659, 831, 988], .07, {vol: .1, dur: .4, type: 'sine'}),
    cardPick: () => { tone(1047, .4, {vol: .14}); tone(1568, .5, {vol: .08, type: 'sine', at: .05}); },
    buy: () => { tone(988, .06, {vol: .1, type: 'square'}); tone(1319, .3, {vol: .1, type: 'square', at: .06}); },
    tick: () => tone(1800, .02, {vol: .04, type: 'square'}),
    squeak: () => { tone(2600 * jit(), .07, {to: 3400, vol: .04, type: 'sine'}); tone(3100 * jit(), .06, {to: 2400, vol: .03, type: 'sine', at: .09}); },
    scurry: () => noise(.025, {f: 3500 * jit(), type: 'bandpass', q: 2, vol: .035}),
    drip: () => { tone(1500 * jit(), .09, {to: 520, vol: .07, type: 'sine'}); noise(.03, {f: 2500, type: 'bandpass', q: 3, vol: .03}); },
    win: () => { arp([523, 659, 784, 1047, 1319, 1568], .1, {vol: .14, dur: 1.2}); noise(2, {f: 5000, type: 'highpass', vol: .06, atk: .5}); },
  };
  const last = {}, GAP = {drip: 4000};   // hard-mode drops fall every .2-.7 s: only one in several is heard
  window.sfx = name => {
    if (!ac || ac.state !== 'running' || set.mute || !S[name]) return;
    const now = performance.now(); if (now - (last[name] || 0) < (GAP[name] || 40)) return; last[name] = now;   // a burst of the same sound (count-up ticks) plays once per 40 ms
    S[name]();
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
