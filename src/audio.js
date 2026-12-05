// Small synthesized sound palette: no network or copyrighted samples required.
export class AudioEngine {
  constructor() { this.context = null; this.master = .55; this.effects = .7; this.ambient = .35; this.lastEngine = 0; this.lastSiren = 0; }
  start() { try { this.context ||= new AudioContext(); if (this.context.state === 'suspended') this.context.resume(); } catch { /* Audio is optional. */ } }
  tone(freq, duration, type='triangle', volume=.15, end=freq) {
    if (!this.context || this.context.state !== 'running') return;
    const t=this.context.currentTime, osc=this.context.createOscillator(), gain=this.context.createGain();
    osc.type=type; osc.frequency.setValueAtTime(freq,t);osc.frequency.exponentialRampToValueAtTime(Math.max(1,end),t+duration);
    gain.gain.setValueAtTime(Math.max(.0001,volume*this.master*this.effects),t);gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
    osc.connect(gain).connect(this.context.destination);osc.start(t);osc.stop(t+duration);
  }
  shot(kind) { this.tone(kind==='shotgun'?110:180, .12,'sawtooth',.2,45); }
  click() { this.tone(540,.055,'sine',.07,720); }
  engine(speed,t) { if(t-this.lastEngine<.15)return;this.lastEngine=t;this.tone(42+Math.abs(speed)*3,.2,'sawtooth',.025*this.ambient,35+Math.abs(speed)*2); }
  siren(t) { if(t-this.lastSiren<.55)return;this.lastSiren=t;this.tone(550,.5,'sine',.065*this.ambient,850); }
  footstep() { this.tone(85,.055,'triangle',.025,45); }
}
