// Small synthesized sound palette: no network or copyrighted samples required.
export class AudioEngine {
  constructor() { this.context = null; this.master = .55; this.effects = .7; this.ambient = .35; this.lastEngine = 0; this.lastSiren = 0; this.lastCinematicCue = -1; }
  start() { try { this.context ||= new AudioContext(); if (this.context.state === 'suspended') this.context.resume(); } catch { /* Audio is optional. */ } }
  tone(freq, duration, type='triangle', volume=.15, end=freq, channel='effects') {
    if (!this.context || this.context.state !== 'running') return;
    const t=this.context.currentTime, osc=this.context.createOscillator(), gain=this.context.createGain();
    osc.type=type; osc.frequency.setValueAtTime(freq,t);osc.frequency.exponentialRampToValueAtTime(Math.max(1,end),t+duration);
    gain.gain.setValueAtTime(Math.max(.0001,volume*this.master*(channel==='ambient'?this.ambient:this.effects)),t);gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
    osc.connect(gain).connect(this.context.destination);osc.start(t);osc.stop(t+duration);
  }
  shot(kind) { this.tone(kind==='shotgun'?110:180, .12,'sawtooth',.2,45); }
  click() { this.tone(540,.055,'sine',.07,720); }
  engine(speed,t) { if(t-this.lastEngine<.15)return;this.lastEngine=t;this.tone(42+Math.abs(speed)*3,.2,'sawtooth',.025,35+Math.abs(speed)*2,'ambient'); }
  siren(t) { if(t-this.lastSiren<.55)return;this.lastSiren=t;this.tone(550,.5,'sine',.065,850); }
  beginCinematic() { this.lastCinematicCue=-1; }
  cinematic(theme,elapsed) {
    const beat=Math.floor(elapsed*2);if(beat<=this.lastCinematicCue)return;this.lastCinematicCue=beat;
    const melodies=[[220,277.18,329.63,415.3,329.63,277.18,246.94,329.63],[220,261.63,311.13,392,349.23,311.13,261.63,196],[196,246.94,293.66,369.99,329.63,293.66,246.94,220],[220,329.63,440,493.88,440,369.99,329.63,277.18]];
    const notes=melodies[Math.max(0,Math.min(3,theme))],note=notes[beat%notes.length];this.tone(note,.36,'triangle',.065,note*1.005,'ambient');if(beat%4===0)this.tone(note/2,.8,'sine',.055,note/2,'ambient');
  }
  footstep() { this.tone(85,.055,'triangle',.025,45); }
}
