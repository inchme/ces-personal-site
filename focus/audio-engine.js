(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.FocusAudioEngine = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function createNoiseBuffer(ctx, type, seconds) {
    var length = ctx.sampleRate * (seconds || 4);
    var buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    var data = buffer.getChannelData(0);

    if (type === "pink") {
      var b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (var i = 0; i < length; i++) {
        var white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.055;
        b6 = white * 0.115926;
      }
    } else if (type === "brown") {
      var lastOut = 0;
      for (var j = 0; j < length; j++) {
        var w = Math.random() * 2 - 1;
        data[j] = (lastOut + 0.02 * w) / 1.02;
        lastOut = data[j];
        data[j] *= 2.4;
      }
    } else if (type === "crackle") {
      for (var k = 0; k < length; k++) {
        var r = Math.random();
        if (r > 0.9992) {
          data[k] = (Math.random() * 2 - 1) * 0.85;
        } else if (r > 0.996) {
          data[k] = (Math.random() * 2 - 1) * 0.22;
        } else {
          data[k] = (Math.random() * 2 - 1) * 0.02;
        }
      }
    } else {
      for (var m = 0; m < length; m++) {
        data[m] = Math.random() * 2 - 1;
      }
    }
    return buffer;
  }

  function FocusAudioEngine() {
    this.ctx = null;
    this.master = null;
    this.channels = {};
    this.levels = { rain: 0, ocean: 0, fire: 0, noise: 0 };
    this.muted = false;
  }

  FocusAudioEngine.prototype.ensureContext = function () {
    if (this.ctx) {
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(function () {});
      }
      return true;
    }
    try {
      var AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      var ctx = new AudioCtx();
      this.ctx = ctx;
      this.master = ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.85;
      this.master.connect(ctx.destination);

      this._initRain(ctx);
      this._initOcean(ctx);
      this._initFire(ctx);
      this._initPinkNoise(ctx);
      return true;
    } catch (e) {
      return false;
    }
  };

  FocusAudioEngine.prototype._loopSource = function (ctx, buf) {
    var src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.start();
    return src;
  };

  FocusAudioEngine.prototype._initRain = function (ctx) {
    var gain = ctx.createGain();
    gain.gain.value = 0;
    var buf = createNoiseBuffer(ctx, "pink", 4);
    var src = this._loopSource(ctx, buf);
    var bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 1150;
    bp.Q.value = 0.6;
    var hi = ctx.createBiquadFilter();
    hi.type = "highpass";
    hi.frequency.value = 320;
    src.connect(hi);
    hi.connect(bp);
    bp.connect(gain);
    gain.connect(this.master);
    this.channels.rain = gain;
  };

  FocusAudioEngine.prototype._initOcean = function (ctx) {
    var gain = ctx.createGain();
    gain.gain.value = 0;
    var buf = createNoiseBuffer(ctx, "brown", 5);
    var src = this._loopSource(ctx, buf);
    var lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 420;
    var waveGain = ctx.createGain();
    waveGain.gain.value = 0.55;
    var lfo = ctx.createOscillator();
    lfo.type = "sine";
    lfo.frequency.value = 0.14;
    var lfoAmp = ctx.createGain();
    lfoAmp.gain.value = 0.35;
    lfo.connect(lfoAmp);
    lfoAmp.connect(waveGain.gain);
    lfo.start();

    src.connect(lp);
    lp.connect(waveGain);
    waveGain.connect(gain);
    gain.connect(this.master);
    this.channels.ocean = gain;
  };

  FocusAudioEngine.prototype._initFire = function (ctx) {
    var gain = ctx.createGain();
    gain.gain.value = 0;

    // Warm low rumble
    var rumbleSrc = this._loopSource(ctx, createNoiseBuffer(ctx, "brown", 4));
    var lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 180;
    var rumbleGain = ctx.createGain();
    rumbleGain.gain.value = 0.55;
    rumbleSrc.connect(lp);
    lp.connect(rumbleGain);
    rumbleGain.connect(gain);

    // Gentle crackle
    var crackSrc = this._loopSource(ctx, createNoiseBuffer(ctx, "crackle", 4));
    var hp = ctx.createBiquadFilter();
    hp.type = "bandpass";
    hp.frequency.value = 2400;
    hp.Q.value = 0.9;
    var crackGain = ctx.createGain();
    crackGain.gain.value = 0.7;
    crackSrc.connect(hp);
    hp.connect(crackGain);
    crackGain.connect(gain);

    gain.connect(this.master);
    this.channels.fire = gain;
  };

  FocusAudioEngine.prototype._initPinkNoise = function (ctx) {
    var gain = ctx.createGain();
    gain.gain.value = 0;
    var src = this._loopSource(ctx, createNoiseBuffer(ctx, "pink", 4));
    var lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 1800;
    src.connect(lp);
    lp.connect(gain);
    gain.connect(this.master);
    this.channels.noise = gain;
  };

  FocusAudioEngine.prototype.setLevel = function (channel, level) {
    var val = Math.max(0, Math.min(1, Number(level) || 0));
    this.levels[channel] = val;
    if (val > 0 && !this.ctx) {
      this.ensureContext();
    }
    if (!this.ctx || !this.channels[channel]) return;
    if (this.ctx.state === "suspended" && val > 0) {
      this.ctx.resume().catch(function () {});
    }
    var target = channel === "rain" ? val * 0.9 : (channel === "noise" ? val * 0.65 : val * 0.75);
    this.channels[channel].gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
  };

  FocusAudioEngine.prototype.setMuted = function (muted) {
    this.muted = Boolean(muted);
    if (!this.ctx || !this.master) return;
    this.master.gain.setTargetAtTime(this.muted ? 0 : 0.85, this.ctx.currentTime, 0.06);
  };

  FocusAudioEngine.prototype.silenceAll = function () {
    var self = this;
    Object.keys(this.levels).forEach(function (k) {
      self.setLevel(k, 0);
    });
  };

  FocusAudioEngine.prototype.playChime = function () {
    if (this.muted) return;
    if (!this.ensureContext()) return;
    var ctx = this.ctx;
    var now = ctx.currentTime;
    var notes = [523.25, 659.25, 783.99];
    notes.forEach(function (freq, idx) {
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.14 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.14 + 1.15);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 1.2);
    });
  };

  return FocusAudioEngine;
});
