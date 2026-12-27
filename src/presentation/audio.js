// Procedural Web Audio sound effects + ambient beds. No audio files or external assets.
// Safe to call when AudioContext is unavailable (silently no-ops).
export function createAudio() {
  let ctx = null;
  let master = null;
  let enabled = true;
  let noiseBuffer = null;
  let ambient = null;

  function ensure() {
    if (ctx) return true;
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return false;
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = enabled ? 0.5 : 0;
      master.connect(ctx.destination);
      return true;
    } catch {
      ctx = null;
      master = null;
      return false;
    }
  }

  function unlock() {
    if (!ensure()) return;
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
  }

  function getNoise() {
    if (!noiseBuffer) {
      const len = Math.floor(ctx.sampleRate * 0.6);
      noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.02 * white) / 1.02;
        data[i] = (white * 0.35 + last * 0.65) * 0.7;
      }
    }
    return noiseBuffer;
  }

  function ready() {
    if (!enabled) return false;
    if (!ensure()) return false;
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return true;
  }

  function tone({ freq, type = "sine", dur = 0.12, vol = 0.12, slideTo = null, delay = 0, attack = 0.005 }) {
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(1, freq), t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  function noise({ dur = 0.12, vol = 0.1, type = "lowpass", freq = 800, q = 0.8, slideTo = null, delay = 0 }) {
    const t0 = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = getNoise();
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(freq, t0);
    if (slideTo) filter.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    filter.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
    src.stop(t0 + dur + 0.04);
  }

  function arp(notes, step = 0.07, dur = 0.16, type = "triangle", vol = 0.08) {
    notes.forEach((freq, i) => tone({ freq, type, dur, vol, delay: i * step }));
  }

  function play(name) {
    if (!ready()) return;
    switch (name) {
      case "ui":
        tone({ freq: 640, type: "triangle", dur: 0.045, vol: 0.045, slideTo: 820 });
        break;
      case "step":
        noise({ dur: 0.055, vol: 0.035, type: "lowpass", freq: 280 });
        tone({ freq: 72, type: "sine", dur: 0.05, vol: 0.025 });
        break;
      case "slash":
        noise({ dur: 0.14, vol: 0.11, type: "bandpass", freq: 1900, slideTo: 520, q: 1.1 });
        tone({ freq: 190, type: "sawtooth", dur: 0.09, vol: 0.035, slideTo: 80 });
        break;
      case "hit":
        noise({ dur: 0.08, vol: 0.1, type: "lowpass", freq: 900, slideTo: 300 });
        tone({ freq: 130, type: "square", dur: 0.07, vol: 0.05, slideTo: 60 });
        break;
      case "heavy":
        tone({ freq: 170, type: "sawtooth", dur: 0.26, vol: 0.09, slideTo: 46 });
        noise({ dur: 0.18, vol: 0.12, type: "lowpass", freq: 520, slideTo: 140 });
        break;
      case "bow":
        tone({ freq: 540, type: "triangle", dur: 0.09, vol: 0.075, slideTo: 210 });
        noise({ dur: 0.05, vol: 0.035, type: "highpass", freq: 2200 });
        break;
      case "fire":
        noise({ dur: 0.26, vol: 0.11, type: "bandpass", freq: 950, slideTo: 260, q: 0.9 });
        tone({ freq: 420, type: "sawtooth", dur: 0.2, vol: 0.04, slideTo: 120 });
        break;
      case "heal":
        arp([523, 659, 784, 1046], 0.055, 0.22, "sine", 0.065);
        break;
      case "potion":
        tone({ freq: 280, type: "sine", dur: 0.16, vol: 0.07, slideTo: 620 });
        tone({ freq: 520, type: "sine", dur: 0.07, vol: 0.035, delay: 0.1, slideTo: 760 });
        break;
      case "coin":
        tone({ freq: 1320, type: "triangle", dur: 0.08, vol: 0.06 });
        tone({ freq: 1760, type: "triangle", dur: 0.12, vol: 0.05, delay: 0.055 });
        break;
      case "levelup":
        arp([440, 554, 659, 880, 1108], 0.075, 0.22, "triangle", 0.08);
        tone({ freq: 1760, type: "sine", dur: 0.35, vol: 0.03, delay: 0.32 });
        break;
      case "quest":
        arp([523, 659, 784, 1046], 0.085, 0.25, "triangle", 0.07);
        break;
      case "death":
        tone({ freq: 210, type: "sawtooth", dur: 0.5, vol: 0.06, slideTo: 58 });
        noise({ dur: 0.4, vol: 0.05, type: "lowpass", freq: 500, slideTo: 110, delay: 0.05 });
        break;
      case "hurt":
        tone({ freq: 300, type: "sawtooth", dur: 0.16, vol: 0.07, slideTo: 100 });
        noise({ dur: 0.1, vol: 0.07, type: "lowpass", freq: 800, slideTo: 220 });
        break;
      case "chest":
        noise({ dur: 0.18, vol: 0.05, type: "lowpass", freq: 420, slideTo: 180 });
        tone({ freq: 880, type: "triangle", dur: 0.1, vol: 0.045, delay: 0.14 });
        tone({ freq: 1320, type: "triangle", dur: 0.14, vol: 0.04, delay: 0.2 });
        break;
      case "telegraph":
        tone({ freq: 220, type: "square", dur: 0.11, vol: 0.035, slideTo: 170 });
        break;
      case "miss":
        noise({ dur: 0.13, vol: 0.055, type: "bandpass", freq: 1300, slideTo: 300, q: 1 });
        break;
      case "error":
        tone({ freq: 170, type: "square", dur: 0.09, vol: 0.035, slideTo: 130 });
        break;
      default:
        break;
    }
  }

  function stopAmbient() {
    if (!ambient) return;
    const old = ambient;
    ambient = null;
    if (!ctx) return;
    try {
      const t = ctx.currentTime;
      old.gain.gain.cancelScheduledValues(t);
      old.gain.gain.setTargetAtTime(0.0001, t, 0.15);
      for (const node of old.nodes) {
        try {
          node.stop(t + 0.8);
        } catch {
          // already stopped
        }
      }
    } catch {
      // ignore
    }
  }

  function setAmbient(theme) {
    if (!ctx && !ensure()) {
      // Remember the requested theme; start once audio unlocks.
      if (!ctx) pendingAmbient = theme;
      return;
    }
    if (ctx.state === "suspended") {
      pendingAmbient = theme;
      return;
    }
    if (ambient && ambient.theme === theme) return;
    stopAmbient();
    if (!ctx) return;
    const presets = {
      title: { noiseFreq: 320, noiseType: "lowpass", noiseVol: 0.018, drone: [65, 98], droneVol: 0.015 },
      town: { noiseFreq: 320, noiseType: "lowpass", noiseVol: 0.014, drone: [110, 165], droneVol: 0.012 },
      farm: { noiseFreq: 420, noiseType: "lowpass", noiseVol: 0.018, drone: [98, 147], droneVol: 0.012 },
      meadow: { noiseFreq: 700, noiseType: "bandpass", noiseVol: 0.016, drone: [130, 196], droneVol: 0.009 },
      woods: { noiseFreq: 480, noiseType: "bandpass", noiseVol: 0.03, drone: [82, 123], droneVol: 0.014 },
      cave: { noiseFreq: 140, noiseType: "lowpass", noiseVol: 0.045, drone: [55, 82.5], droneVol: 0.02 },
      ridge: { noiseFreq: 900, noiseType: "bandpass", noiseVol: 0.032, drone: [65, 98], droneVol: 0.016 },
      coast: { noiseFreq: 560, noiseType: "bandpass", noiseVol: 0.028, drone: [98, 147], droneVol: 0.01 },
      marsh: { noiseFreq: 380, noiseType: "lowpass", noiseVol: 0.022, drone: [73.5, 110], droneVol: 0.012 },
      harbor: { noiseFreq: 320, noiseType: "lowpass", noiseVol: 0.018, drone: [110, 165], droneVol: 0.011 },
      causeway: { noiseFreq: 640, noiseType: "bandpass", noiseVol: 0.034, drone: [61.5, 92.5], droneVol: 0.017 },
      abyss: { noiseFreq: 120, noiseType: "lowpass", noiseVol: 0.052, drone: [41, 61.5], droneVol: 0.024 },
      foundry: { noiseFreq: 300, noiseType: "lowpass", noiseVol: 0.024, drone: [82, 123], droneVol: 0.014 },
      quarry: { noiseFreq: 760, noiseType: "bandpass", noiseVol: 0.03, drone: [65, 98], droneVol: 0.014 },
      factory: { noiseFreq: 220, noiseType: "lowpass", noiseVol: 0.04, drone: [61.5, 92.5], droneVol: 0.02 },
      boiler: { noiseFreq: 340, noiseType: "bandpass", noiseVol: 0.036, drone: [49, 73.5], droneVol: 0.022 },
      engine: { noiseFreq: 150, noiseType: "lowpass", noiseVol: 0.05, drone: [43.5, 65], droneVol: 0.026 },
      feywood: { noiseFreq: 620, noiseType: "bandpass", noiseVol: 0.018, drone: [123, 185], droneVol: 0.009 },
      gloam: { noiseFreq: 360, noiseType: "lowpass", noiseVol: 0.028, drone: [73.5, 110], droneVol: 0.014 },
      moonmere: { noiseFreq: 520, noiseType: "bandpass", noiseVol: 0.024, drone: [98, 147], droneVol: 0.011 },
      dream: { noiseFreq: 300, noiseType: "lowpass", noiseVol: 0.026, drone: [55, 82.5], droneVol: 0.018 },
      interior_fey: { noiseFreq: 450, noiseType: "lowpass", noiseVol: 0.016, drone: [110, 165], droneVol: 0.010 },
    };
    const p = presets[theme] || presets.town;
    const gain = ctx.createGain();
    gain.gain.value = 0.0001;
    gain.connect(master);
    const nodes = [];
    const src = ctx.createBufferSource();
    src.buffer = getNoise();
    src.loop = true;
    const filt = ctx.createBiquadFilter();
    filt.type = p.noiseType;
    filt.frequency.value = p.noiseFreq;
    filt.Q.value = 0.7;
    const noiseGain = ctx.createGain();
    noiseGain.gain.value = p.noiseVol;
    src.connect(filt);
    filt.connect(noiseGain);
    noiseGain.connect(gain);
    src.start();
    nodes.push(src);
    for (const freq of p.drone) {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = freq;
      const og = ctx.createGain();
      og.gain.value = p.droneVol;
      osc.connect(og);
      og.connect(gain);
      osc.start();
      nodes.push(osc);
    }
    const t = ctx.currentTime;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.55, t + 1.2);
    ambient = { theme, gain, nodes };
  }

  let pendingAmbient = null;

  function tryResumePending() {
    if (pendingAmbient && ctx && ctx.state === "running") {
      const theme = pendingAmbient;
      pendingAmbient = null;
      setAmbient(theme);
    }
  }

  function setEnabled(value) {
    enabled = Boolean(value);
    if (ctx && master) {
      const t = ctx.currentTime;
      master.gain.cancelScheduledValues(t);
      master.gain.setTargetAtTime(enabled ? 0.5 : 0.0001, t, 0.03);
    }
    return enabled;
  }

  function isEnabled() {
    return enabled;
  }

  return {
    unlock() {
      unlock();
      if (ctx && ctx.state === "suspended") {
        ctx.resume().then(tryResumePending).catch(() => {});
      } else {
        tryResumePending();
      }
    },
    play,
    setAmbient,
    setEnabled,
    isEnabled,
  };
}
