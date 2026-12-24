// Shared engine: maths, input, sound, sky, sea, particles, tracers.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const pick = a => a[Math.floor(Math.random() * a.length)];
const $ = id => document.getElementById(id);
const raw = h => new THREE.Vector3((h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255);
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const UP = V(0, 1, 0);

// ---------- input ----------
const I = { dx: 0, dy: 0, mx: 0, my: 0, fire: false, keys: {}, edge: 0, locked: false, split: false, on: false };
{
  const c = $('c'), touch = new Map();
  const setTouch = () => document.body.classList.add('touch');
  if (matchMedia('(pointer:coarse)').matches) setTouch();
  c.addEventListener('contextmenu', e => e.preventDefault());
  c.addEventListener('pointerdown', e => {
    if (!I.on) return;
    if (e.pointerType === 'mouse') { I.fire = true; lockMouse(); return; }
    setTouch();
    try { c.setPointerCapture(e.pointerId); } catch (_) {}
    const stick = I.split && e.clientX < innerWidth * .45 && ![...touch.values()].some(t => t.stick);
    touch.set(e.pointerId, { x: e.clientX, y: e.clientY, ox: e.clientX, oy: e.clientY, stick });
    if (stick) { const s = $('stick'); s.hidden = false; s.style.left = e.clientX + 'px'; s.style.top = e.clientY + 'px'; s.firstElementChild.style.transform = ''; }
  });
  c.addEventListener('pointermove', e => {
    if (!I.on) return;
    if (e.pointerType === 'mouse') {
      I.dx += clamp(e.movementX || 0, -150, 150) * .0024; I.dy += clamp(e.movementY || 0, -150, 150) * .0024;
      const u = e.clientX / innerWidth; I.edge = I.locked ? 0 : u < .08 ? -1 : u > .92 ? 1 : 0;
      return;
    }
    const t = touch.get(e.pointerId); if (!t) return;
    if (t.stick) {
      let x = (e.clientX - t.ox) / 50, y = (e.clientY - t.oy) / 50; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
      I.mx = x; I.my = y; $('stick').firstElementChild.style.transform = `translate(${x * 40}px,${y * 40}px)`;
    } else { I.dx += (e.clientX - t.x) * .0052; I.dy += (e.clientY - t.y) * .0045; }
    t.x = e.clientX; t.y = e.clientY;
  });
  const up = e => {
    if (e.pointerType === 'mouse') I.fire = false;
    const t = touch.get(e.pointerId); if (t && t.stick) { I.mx = I.my = 0; $('stick').hidden = true; } touch.delete(e.pointerId);
  };
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
  addEventListener('keydown', e => { if (I.on && /^(Arrow|Space)/.test(e.code)) e.preventDefault(); if (!e.repeat) { I.keys[e.code] = 1; dispatchEvent(new CustomEvent('gamekey', { detail: e.code })); } });
  addEventListener('keyup', e => { delete I.keys[e.code]; });
  addEventListener('blur', () => { I.keys = {}; I.fire = false; });
}
function lockMouse() {
  if (I.locked) return;
  try { const p = $('c').requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (_) {}
}
const clearInput = () => { I.dx = I.dy = I.mx = I.my = I.edge = 0; I.fire = false; $('stick').hidden = true; };

// ---------- sound (all synthesised) ----------
const S = {
  ctx: null, mute: false,
  init() {
    if (this.ctx) { this.ctx.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    const c = this.ctx = new A(); this.out = c.createGain(); this.out.gain.value = this.mute ? 0 : .55;
    const comp = c.createDynamicsCompressor(); this.out.connect(comp).connect(c.destination);
    this.nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = this.nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const loop = (type, f, q) => { const s = c.createBufferSource(); s.buffer = this.nb; s.loop = true; const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(b).connect(g).connect(this.out); s.start(); return g; };
    this.wind = loop('bandpass', 420, .6); this.surf = loop('lowpass', 300, .4);
    this.eng = c.createGain(); this.eng.gain.value = 0; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260; lp.connect(this.eng).connect(this.out);
    this.eo = [52, 53.3, 104].map(f => { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(lp); o.start(); return o; });
    this.next = c.currentTime + .2; this.beat = 0; setInterval(() => this.seq(), 120);
  },
  setMute(m) { this.mute = m; if (this.ctx) this.out.gain.value = m ? 0 : .55; },
  bed(e, w, s) { if (!this.ctx) return; const t = this.ctx.currentTime + .4; this.eng.gain.linearRampToValueAtTime(e, t); this.wind.gain.linearRampToValueAtTime(w, t); this.surf.gain.linearRampToValueAtTime(s, t); },
  noise(dur, f0, f1, vol, type = 'lowpass', at = 0) {
    if (!this.ctx || this.mute) return; const c = this.ctx, t = c.currentTime + at, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.nb; b.type = type; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    s.connect(b).connect(g).connect(this.out); s.start(t, rnd(1)); s.stop(t + dur);
  },
  tone(f0, f1, dur, vol, type = 'sine', at = 0) {
    if (!this.ctx || this.mute) return; const c = this.ctx, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(.001, t); g.gain.linearRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    o.connect(g).connect(this.out); o.start(t); o.stop(t + dur + .02);
  },
  gun() { this.noise(.09, 3200, 500, .22); this.tone(170, 60, .07, .22, 'square'); },
  foe(v) { this.noise(.1, 1500, 300, .1 * v); },
  hit() { this.tone(1900, 1200, .04, .07, 'triangle'); },
  clank() { this.tone(2300, 1700, .07, .1, 'square'); this.noise(.05, 6000, 3000, .1, 'highpass'); },
  boom(v = 1) { this.noise(.5 + v * .7, 1300, 45, .5 * Math.min(1, v)); this.tone(100, 28, .5 + v * .3, .5 * Math.min(1, v)); },
  hurt() { this.noise(.18, 900, 200, .35); this.tone(260, 90, .14, .2, 'square'); },
  beam() { this.tone(180, 1400, 1.1, .16, 'sawtooth'); this.tone(90, 700, 1.1, .2); },
  shield() { this.tone(300, 620, .9, .2); this.tone(452, 930, .9, .12); },
  radio() { this.noise(.07, 2600, 1800, .09, 'bandpass'); },
  thunder() { this.noise(2.6, 240, 40, .5); },
  mus: 0,
  seq() { // war drums and low strings; louder in battle
    if (!this.ctx || this.mute || !this.mus) { if (this.ctx) this.next = this.ctx.currentTime + .1; return; }
    const st = .27; while (this.next < this.ctx.currentTime + .3) {
      const at = Math.max(0, this.next - this.ctx.currentTime), b = this.beat++, n = b % 16, bar = Math.floor(b / 16) % 4, root = [55, 55, 43.65, 49][bar], m = this.mus;
      if ([0, 6, 8, 11, 14].includes(n)) { this.tone(n ? 95 : 120, 38, .28, .26 * m, 'sine', at); this.noise(.06, 700, 200, .07 * m, 'lowpass', at); }
      if (n % 4 === 0) this.tone(root, root * .997, .5, .11 * m, 'sawtooth', at);
      if (n === 0) [2, 2.378, 3].forEach(k => this.tone(root * k, root * k, 4.2, .022 * m, 'sawtooth', at));
      if (m > .8 && n % 2) this.noise(.03, 5000, 3000, .03, 'highpass', at);
      this.next += st;
    }
  }
};

// ---------- sky and sea ----------
const NOISE = `float hs(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+1.),f.x),f.y);}`;
function makeSky(p) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1400, 24, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false,
    uniforms: { top: { value: raw(p.top) }, mid: { value: raw(p.mid) }, hor: { value: raw(p.fog) }, glow: { value: raw(p.glow) }, sun: { value: p.sun.clone().normalize() }, t: { value: 0 }, fl: { value: 0 }, off: { value: new THREE.Vector2() } },
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform vec3 top,mid,hor,glow,sun;uniform float t,fl;uniform vec2 off;varying vec3 d;${NOISE}
    void main(){vec3 n=normalize(d);float h=max(n.y,0.);float s=max(dot(n,sun),0.);
    vec3 c=mix(hor,mid,smoothstep(0.,.22,h));c=mix(c,top,smoothstep(.12,.65,h));
    c+=glow*(pow(s,6.)*.35+pow(s,60.)*.5)*(1.-h*.6);
    vec2 q=n.xz/(h+.14)*1.3+off+vec2(t*.006,0.);float f=ns(q)*.5+ns(q*2.1+3.)*.27+ns(q*4.3+7.)*.15+ns(q*8.7)*.08;
    float k=smoothstep(.42,.72,f)*smoothstep(.015,.2,h);vec3 cc=mix(top*.75,mid*.9,smoothstep(.75,.45,f));cc+=glow*pow(s,3.)*.45*smoothstep(.75,.45,f);
    c=mix(c,cc,k*.88);c+=fl*vec3(.5,.55,.6)*(.4+f);gl_FragColor=vec4(c,1.);}`
  }));
  m.renderOrder = -10; m.frustumCulled = false; return m;
}
const seaH = (x, z, t, a) => a * (Math.sin(x * .021 + z * .035 + t * .9) + Math.sin(-x * .045 + z * .028 + t * 1.2) * .6 + Math.sin(x * .02 - z * .085 + t * 1.7) * .35 + Math.sin(x * .13 + z * .1 + t * 2.3) * .14);
function makeSea(p, amp) {
  const g = new THREE.PlaneGeometry(2, 2, 110, 110); g.rotateX(-Math.PI / 2); const a = g.attributes.position;
  for (let i = 0; i < a.count; i++) { const x = a.getX(i), z = a.getZ(i); a.setX(i, Math.sign(x) * Math.abs(x) ** 2.1 * 1300); a.setZ(i, Math.sign(z) * Math.abs(z) ** 2.1 * 1300); }
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, amp: { value: amp }, off: { value: new THREE.Vector2() }, deep: { value: raw(p.sea) }, mid: { value: raw(p.mid) }, hor: { value: raw(p.fog) }, glow: { value: raw(p.glow) }, sun: { value: p.sun.clone().normalize() }, far: { value: p.far } },
    vertexShader: `uniform float t,amp;uniform vec2 off;varying vec3 w;varying vec2 q;
    float H(vec2 p){return amp*(sin(p.x*.021+p.y*.035+t*.9)+sin(-p.x*.045+p.y*.028+t*1.2)*.6+sin(p.x*.02-p.y*.085+t*1.7)*.35+sin(p.x*.13+p.y*.1+t*2.3)*.14);}
    void main(){vec4 m=modelMatrix*vec4(position,1.);q=m.xz+off;float d=length(position.xz);m.y+=H(q)/(1.+d*d*.00001);w=m.xyz;gl_Position=projectionMatrix*viewMatrix*m;}`,
    fragmentShader: `uniform float t,amp,far;uniform vec3 deep,mid,hor,glow,sun;varying vec3 w;varying vec2 q;${NOISE}
    float H(vec2 p){return amp*(sin(p.x*.021+p.y*.035+t*.9)+sin(-p.x*.045+p.y*.028+t*1.2)*.6+sin(p.x*.02-p.y*.085+t*1.7)*.35+sin(p.x*.13+p.y*.1+t*2.3)*.14);}
    float R(vec2 p){return ns(p*.35+vec2(t*.5,t*.3))*.9+ns(p*.9-vec2(t*.7,0.))*.35;}
    void main(){vec3 v=cameraPosition-w;float d=length(v);v/=d;float k=1./(1.+d*.012);
    float h=H(q),r=R(q);vec3 n=normalize(vec3(-(H(q+vec2(1,0))-h)-(R(q+vec2(.4,0))-r)*1.6*k,1.,-(H(q+vec2(0,1))-h)-(R(q+vec2(0,.4))-r)*1.6*k));
    float f=pow(1.-max(dot(n,v),0.),3.);vec3 c=mix(deep,mix(mid,hor,.45),clamp(f*.8+.04,0.,1.));
    float s=max(dot(reflect(-v,n),sun),0.);c+=glow*(pow(s,90.)*.9+pow(s,10.)*.22);
    float fo=smoothstep(.95,1.7,h/max(amp,.3)+r*.55)*k;c=mix(c,vec3(.75,.76,.72),fo*.55*smoothstep(.45,.7,ns(q*1.7)));
    c=mix(c,hor,smoothstep(far*.25,far,d));gl_FragColor=vec4(c,1.);}`
  }));
  m.frustumCulled = false; return m;
}

// ---------- particles ----------
class Cloud {
  constructor(scene, n, add) {
    this.n = n; this.i = 0; this.p = new Float32Array(n * 3); this.c = new Float32Array(n * 4); this.s = new Float32Array(n);
    this.d = Array.from({ length: n }, () => ({ l: 0, m: 1, vx: 0, vy: 0, vz: 0, a: 0, b: 0, al: 1, g: 0, dr: 0 }));
    const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('col', new THREE.BufferAttribute(this.c, 4)); g.setAttribute('size', new THREE.BufferAttribute(this.s, 1));
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { sc: { value: 500 } },
      vertexShader: 'attribute vec4 col;attribute float size;uniform float sc;varying vec4 v;varying float r;void main(){v=col;r=fract(position.x*7.3+position.z)*6.28;vec4 m=modelViewMatrix*vec4(position,1.);gl_PointSize=min(size*sc/max(-m.z,.1),700.);gl_Position=size>0.?projectionMatrix*m:vec4(9.,9.,9.,1.);}',
      fragmentShader: add ? 'varying vec4 v;void main(){float d=length(gl_PointCoord-.5)*2.;float a=max(0.,1.-d);gl_FragColor=vec4(v.rgb*(1.+a),a*a*v.a);}'
        : `varying vec4 v;varying float r;${NOISE}void main(){vec2 p=gl_PointCoord-.5;float d=length(p)*2.;float n=ns(p*5.+r*3.);float a=smoothstep(1.,.3,d+n*.45-.1);if(a<.02)discard;gl_FragColor=vec4(v.rgb*(.75+n*.4-p.y*.35),a*v.a);}`
    });
    const o = this.o = new THREE.Points(g, this.mat); o.frustumCulled = false; o.renderOrder = add ? 6 : 5; scene.add(o);
  }
  add(x, y, z, vx, vy, vz, life, a, b, col, al = 1, g = 0, dr = 0) {
    const i = this.i = (this.i + 1) % this.n, d = this.d[i], k = i * 3; this.p[k] = x; this.p[k + 1] = y; this.p[k + 2] = z;
    d.l = d.m = life; d.vx = vx; d.vy = vy; d.vz = vz; d.a = a; d.b = b; d.al = al; d.g = g; d.dr = dr;
    this.c[i * 4] = (col >> 16 & 255) / 255; this.c[i * 4 + 1] = (col >> 8 & 255) / 255; this.c[i * 4 + 2] = (col & 255) / 255;
  }
  up(dt, sz, sy = 0) {
    for (let i = 0; i < this.n; i++) {
      const d = this.d[i]; if (d.l <= 0) { this.s[i] = 0; continue; } d.l -= dt; const u = 1 - Math.max(0, d.l) / d.m, k = i * 3, f = d.dr ? Math.exp(-d.dr * dt) : 1;
      d.vx *= f; d.vy = d.vy * f - d.g * dt; d.vz *= f; this.p[k] += d.vx * dt; this.p[k + 1] += (d.vy + sy) * dt; this.p[k + 2] += (d.vz + sz) * dt;
      this.s[i] = lerp(d.a, d.b, Math.sqrt(u)); this.c[i * 4 + 3] = d.al * (u < .1 ? u * 10 : 1 - (u - .1) / .9);
    }
    for (const a of Object.values(this.g.attributes)) a.needsUpdate = true;
  }
}
class FX {
  constructor(scene) {
    this.sz = 0; this.fire = new Cloud(scene, 700, true); this.smk = new Cloud(scene, 650, false);
    this.chunks = []; this.ci = 0; const n = 90; this.im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0x3a3632 }), n); this.im.frustumCulled = false;
    for (let i = 0; i < n; i++) this.chunks.push({ p: V(0, -999, 0), v: V(), r: V(), s: 0, l: 0 }); scene.add(this.im);
    this.light = new THREE.PointLight(0xff9a50, 0, 90, 1.6); scene.add(this.light); this.floor = -1e9;
  }
  flash(p, v) { if (v > this.light.intensity) { this.light.position.copy(p); this.light.intensity = v; } }
  spark(p, n = 5, s = 1, c = 0xffc070) { for (let i = 0; i < n; i++) this.fire.add(p.x, p.y, p.z, rnd(-9, 9) * s, rnd(-5, 10) * s, rnd(-9, 9) * s, rnd(.15, .4), .5 * s, .1 * s, c, 1, 14 * s); }
  puff(p, s, c = 0x2a2724, al = .7, life = 1.6) { this.smk.add(p.x + rnd(-.3, .3) * s, p.y + rnd(-.3, .3) * s, p.z + rnd(-.3, .3) * s, rnd(-1, 1) * s * .3, rnd(.3, 1) * s * .5, rnd(-1, 1) * s * .3, life * rnd(.7, 1.3), s * .8, s * 2.6, c, al, 0, .6); }
  flame(p, s) { this.fire.add(p.x + rnd(-.3, .3) * s, p.y, p.z + rnd(-.3, .3) * s, rnd(-1, 1) * s * .4, rnd(1, 2.5) * s, rnd(-1, 1) * s * .4, rnd(.25, .55), s * 1.5, s * .3, pick([0xff7a20, 0xffa030, 0xff5010]), .9); }
  boom(p, s = 1, sound = true) {
    this.fire.add(p.x, p.y, p.z, 0, 0, 0, .16, s * 5, s * 11, 0xfff0c0, 1);
    for (let i = 0; i < 14; i++) { const a = V(rnd(-1, 1), rnd(-.6, 1), rnd(-1, 1)).normalize().multiplyScalar(rnd(3, 9) * s); this.fire.add(p.x, p.y, p.z, a.x, a.y, a.z, rnd(.3, .7), s * 3.2, s * .6, pick([0xff7a20, 0xffb040, 0xff4a10]), 1, 0, 2.5); }
    for (let i = 0; i < 9; i++) { const a = V(rnd(-1, 1), rnd(-.3, 1), rnd(-1, 1)).multiplyScalar(5 * s); this.smk.add(p.x, p.y, p.z, a.x, a.y + s, a.z, rnd(1.2, 2.6), s * 2, s * 6.5, pick([0x1c1a18, 0x2b2622, 0x3a322b]), .85, -s * .4, 1.8); }
    this.spark(p, 12, 1.4 * s); for (let i = 0; i < 6; i++) this.chunk(p, s); this.flash(p, 260 * s); if (sound) S.boom(clamp(s * .55, .25, 1.1));
  }
  chunk(p, s) { const c = this.chunks[this.ci = (this.ci + 1) % this.chunks.length]; c.p.copy(p); c.v.set(rnd(-14, 14), rnd(2, 17), rnd(-14, 14)).multiplyScalar(Math.sqrt(s)); c.r.set(rnd(9), rnd(9), rnd(9)); c.s = rnd(.2, .7) * s; c.l = 2.4; }
  splash(p, s = 1) { for (let i = 0; i < 16; i++) this.smk.add(p.x + rnd(-1, 1) * s, p.y, p.z + rnd(-1, 1) * s, rnd(-2, 2) * s, rnd(5, 15) * s, rnd(-2, 2) * s, rnd(.8, 1.5), s * 1.2, s * 3.6, 0xcfd2c6, .75, 15 * s); }
  up(dt) {
    this.fire.up(dt, this.sz, this.sy); this.smk.up(dt, this.sz, this.sy); this.light.intensity = this.light.intensity < 1 ? 0 : this.light.intensity * Math.exp(-7 * dt);
    const m = FX.m, q = FX.q, e = FX.e, s = FX.s; this.chunks.forEach((c, i) => { if (c.l > 0) { c.l -= dt; c.v.y -= 20 * dt; c.p.addScaledVector(c.v, dt); c.p.z += this.sz * dt; c.p.y += (this.sy || 0) * dt; if (c.p.y < this.floor) { c.p.y = this.floor; c.v.multiplyScalar(.4); c.v.y = Math.abs(c.v.y); } } const k = c.l > 0 ? c.s : 0; e.set(c.r.x * c.l * 3, c.r.y * c.l * 3, c.r.z); m.compose(c.p, q.setFromEuler(e), s.set(k, k * .5, k * 1.3)); this.im.setMatrixAt(i, m); }); this.im.instanceMatrix.needsUpdate = true;
  }
}
FX.m = new THREE.Matrix4(); FX.q = new THREE.Quaternion(); FX.e = new THREE.Euler(); FX.s = V();

class Tracers {
  constructor(scene, w = .14, len = 7) {
    this.n = 260; this.i = 0; this.w = w; this.len = len; this.a = Array.from({ length: this.n }, () => ({ p: V(), o: V(), v: V(), l: 0, foe: false, dmg: 1 }));
    this.im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ fog: false }), this.n); this.im.frustumCulled = false; const c = new THREE.Color(1, 1, 1); for (let i = 0; i < this.n; i++) this.im.setColorAt(i, c); scene.add(this.im);
  }
  fire(p, v, foe, dmg, life, col) { const i = this.i = (this.i + 1) % this.n, b = this.a[i]; b.p.copy(p); b.o.copy(p); b.v.copy(v); b.l = life; b.foe = foe; b.dmg = dmg; b.src = p.clone(); this.im.setColorAt(i, new THREE.Color(col)); this.im.instanceColor.needsUpdate = true; }
  up(dt, cb) {
    const m = FX.m, q = FX.q, s = FX.s, f = V(0, 0, 1), d = V();
    this.a.forEach((b, i) => { if (b.l > 0) { b.l -= dt; b.o.copy(b.p); b.p.addScaledVector(b.v, dt); if (cb(b)) b.l = 0; } if (b.l > 0) { const k = b.foe ? 1.5 : 1; m.compose(b.p, q.setFromUnitVectors(f, d.copy(b.v).normalize()), s.set(this.w * k, this.w * k, this.len)); } else m.makeScale(0, 0, 0); this.im.setMatrixAt(i, m); });
    this.im.instanceMatrix.needsUpdate = true;
  }
}
// squared distance from point c to segment a-b
function segD2(a, b, c) { const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, l = x * x + y * y + z * z || 1, t = clamp(((c.x - a.x) * x + (c.y - a.y) * y + (c.z - a.z) * z) / l, 0, 1), u = a.x + x * t - c.x, v = a.y + y * t - c.y, w = a.z + z * t - c.z; return u * u + v * v + w * w; }
