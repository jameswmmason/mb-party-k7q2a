// Base level, plus level 1 (cockpit) and level 2 (deck gun).
const cam = new THREE.PerspectiveCamera(62, 1, .06, 3000); cam.rotation.order = 'YXZ';
const rgb = v => new THREE.Color().setRGB(v.x, v.y, v.z, THREE.SRGBColorSpace);
class Level {
  constructor(p, cp, score) {
    this.pal = p; this.cp = this.wave = cp; this.score = score; this.t = 0; this.shots = 0; this.hits = 0; this.kills = 0; this.hp = 100; this.cz = 35; this.cb = 35; this.shield = 0; this.shake = 0; this.gunT = 0; this.kick = 0; this.later = []; this.beams = [];
    this.yaw = this.pitch = this.roll = 0; this.range = 420; this.P = V(); this.pv = V(); this.over = 0; this.en = []; this.wrecks = []; this.wait = 1;
    const s = this.scene = new THREE.Scene(); s.fog = new THREE.Fog(rgb(raw(p.fog)), p.near, p.far); s.add(cam);
    this.sky = makeSky(p); s.add(this.sky); s.add(new THREE.HemisphereLight(p.hs, p.hg, p.hi)); const d = new THREE.DirectionalLight(p.dl, p.di); d.position.copy(p.sun); s.add(d);
    this.fx = new FX(s); this.tr = new Tracers(s, p.tw || .3, p.tl || 11);
    this.shell = new THREE.Mesh(Sp(1, 20, 14), new THREE.MeshBasicMaterial({ color: 0x6fc3ff, transparent: true, opacity: 0, side: THREE.BackSide, depthWrite: false, blending: THREE.AdditiveBlending, wireframe: true })); s.add(this.shell);
  }
  after(t, f) { this.later.push({ t, f }); }
  kit(g) { this.view = g; cam.add(g); }
  dispose() { if (this.view) cam.remove(this.view); this.scene.traverse(o => { if (o.geometry && !Object.values(cache).some(c => c.geometry === o.geometry)) o.geometry.dispose(); }); }
  add(e) { e.c = e.c || V(); e.vel = V(); e.old = null; e.max = e.hp; e.r = e.r || 6; if (e.o && !e.child) this.scene.add(e.o); this.en.push(e); return e; }
  drop(e) { e.gone = true; if (e.o && !e.child) this.scene.remove(e.o); }
  hurtEnemy(e, d) {
    if (e.dead || e.locked) return; e.hp -= d; e.lit = .08; if (e.hp <= 0) this.kill(e);
  }
  kill(e) {
    if (e.dead) return; e.dead = true; this.kills++; this.score += e.pts || 100; this.cz = Math.min(100, this.cz + (e.ch || 9)); this.cb = Math.min(100, this.cb + (e.ch || 9) * .8);
    if (e.die) e.die(); if (!e.child && !e.keep) this.drop(e); else e.gone = true;
  }
  hurt(d, from) {
    if (this.over || this.shield > 0) { if (this.shield > 0) S.tone(700, 500, .08, .08); return; }
    this.hp -= d; this.lastHurt = this.t; this.shake = Math.min(1, this.shake + .16 + d * .015); S.hurt(); HUD.hurt();
    if (this.hp <= 0) { this.hp = 0; this.over = 1; S.boom(1); Main.lose(); }
  }
  shoot(p, spd, dmg, err, e, col = 0xff6a3a) {
    const t = p.distanceTo(this.P) / spd, a = V(this.P.x + this.pv.x * t * .55 + rnd(-err, err), this.P.y + this.pv.y * t * .55 + rnd(-err, err) * .6, this.P.z + rnd(-err, err) * .3);
    this.tr.fire(p, a.sub(p).normalize().multiplyScalar(spd), true, dmg, t + 1.2, col); S.foe(clamp(1.3 - p.distanceTo(this.P) / 300, .25, 1)); this.fx.fire.add(p.x, p.y, p.z, 0, 0, 0, .09, this.tr.w * 14, this.tr.w * 6, 0xffc070); if (e) e.shot = this.t;
  }
  canSee() { return true; }
  aim() {
    const f = V(0, 0, -1).applyQuaternion(cam.quaternion), o = cam.getWorldPosition(V()); let best = null, bs = 1e9; this.arm = null;
    for (const e of this.en) {
      if (e.locked && !e.dead) { const d = e.c.clone().sub(o), z = d.dot(f); if (z > 1 && Math.sqrt(Math.max(0, d.lengthSq() - z * z)) < e.r) this.arm = e; }
      if (e.dead || e.noAim || e.locked) continue; const d = e.c.clone().sub(o), z = d.dot(f); if (z < 1 || z > this.range) continue;
      const off = Math.sqrt(Math.max(0, d.lengthSq() - z * z)), lim = e.r * 1.35 + z * this.assist; if (off < lim) { const s = off / lim + z / this.range * .3; if (s < bs && this.canSee(e, z)) { bs = s; best = e; } }
    }
    this.target = best; this.fwd = f; return best;
  }
  gun(dt, rate, spd, muz, col = 0xffe9a0) {
    this.gunT -= dt; this.kick = damp(this.kick, 0, 16, dt); if (!(this.target || I.fire) || this.gunT > 0 || this.over) return; this.gunT = rate; this.shots++; this.kick = 1; S.gun();
    const e = this.target; for (const m of muz) {
      const p = cam.localToWorld(m.clone()); let d; if (e) { const t = p.distanceTo(e.c) / spd; d = e.c.clone().addScaledVector(e.vel, t).add(V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(e.r * .45)).sub(p); } else d = cam.getWorldPosition(V()).addScaledVector(this.fwd, this.range * .7).sub(p);
      this.tr.fire(p, d.normalize().multiplyScalar(spd), false, 1, this.range / spd * 1.2, col); const q = cam.localToWorld(m.clone().add(V(0, 0, -.15))); this.fx.fire.add(q.x, q.y, q.z, 0, 0, 0, .05, this.muzz, this.muzz * 1.5, 0xffc060);
    }
  }
  strike(b) { // player's round against enemies
    for (const e of this.en) if (!e.dead && !e.gone && segD2(b.o, b.p, e.c) < e.r * e.r * 1.1) { const p = e.c.clone().addScaledVector(b.v, -e.r * .5 / b.v.length()); if (e.locked) { this.fx.spark(p, 4, 1.1, 0x9fd0ff); if (!b.ally) S.clank(); return true; } this.fx.spark(p, 3, clamp(e.r * .18, .15, 1.4)); if (!b.ally) { this.hits++; HUD.hit(); S.hit(); } this.hurtEnemy(e, b.dmg); return true; } return false;
  }
  zout() {
    if (this.cz < 100 || this.over) return; this.cz = 0; S.beam(); HUD.flash(.35); HUD.say('zout', pick(['Up you go. Do not come back.', 'Holding them. It hurts. Hurry!', 'Gravity is only a suggestion.']), 2.6);
    const L = this.en.filter(e => !e.dead && !e.locked && this.beamOK(e)).sort((a, b) => a.c.distanceTo(this.P) - b.c.distanceTo(this.P)).slice(0, 5);
    for (const e of L) {
      const w = e.r * 1.6, m = new THREE.Mesh(new THREE.CylinderGeometry(w * .5, w * 1.4, 160, 14, 1, true), new THREE.MeshBasicMaterial({ color: 0x86f0a0, transparent: true, opacity: .5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.position.copy(e.c); m.position.y += 70; this.scene.add(m); this.beams.push({ m, l: 1.2, e });
      if (e.fixed) this.after(.6, () => { this.fx.boom(e.c, e.r * .3); this.hurtEnemy(e, 45); }); else e.fl = .001;
    }
  }
  beamOK() { return true; }
  boulon() { if (this.cb < 100 || this.over) return; this.cb = 0; this.shield = 7; S.shield(); HUD.say('boulon', pick(['Stand behind me.', 'I have held worse than this.', 'Shield is up. Breathe.']), 2.4); }
  base(dt) {
    this.t += dt; this.sky.position.copy(cam.position); this.sky.material.uniforms.t.value = this.t; const fl = this.sky.material.uniforms.fl; fl.value = Math.max(0, fl.value - dt * 2.5);
    for (const l of this.later) if ((l.t -= dt) <= 0) { l.d = 1; l.f(); } this.later = this.later.filter(l => !l.d);
    if (I.keys.KeyQ) this.zout(); if (I.keys.KeyE) this.boulon();
    this.cz = Math.min(100, this.cz + dt * 1.6); this.cb = Math.min(100, this.cb + dt * 1.8); this.shield = Math.max(0, this.shield - dt);
    this.shell.position.copy(cam.position); this.shell.scale.setScalar(this.shellR || 7); this.shell.rotation.y += dt * .5; this.shell.material.opacity = this.shield > 0 ? .13 + .05 * Math.sin(this.t * 9) : 0; this.shell.visible = this.shield > 0;
    for (const e of this.en) {
      if (e.dead || e.gone) continue;
      if (e.fl) { e.fl += dt; e.o.position.y += dt * (10 + e.fl * 60) * this.flS; e.o.rotation.x += dt * 5; e.o.rotation.z += dt * 4; e.c.y = e.o.position.y; if (e.fl > 1) { this.fx.boom(e.c, clamp(e.r * .3, .4, 3)); if (e.o) e.lifted = true; this.kill(e); } continue; }
      e.up(dt); if (e.old) e.vel.lerp(V().subVectors(e.c, e.old).divideScalar(Math.max(dt, .001)), .3); else e.old = V(); e.old.copy(e.c);
    }
    this.en = this.en.filter(e => !e.gone);
    for (const b of this.beams) { b.l -= dt; b.m.material.opacity = b.l * .4; b.m.rotation.y += dt * 4; if (b.l <= 0) this.scene.remove(b.m); } this.beams = this.beams.filter(b => b.l > 0);
    for (const w of this.wrecks) {
      w.t += dt; w.v.y -= w.g * dt; w.o.position.addScaledVector(w.v, dt); w.o.rotation.x += w.r.x * dt; w.o.rotation.y += w.r.y * dt; w.o.rotation.z += w.r.z * dt; w.e = (w.e || 0) - dt;
      if (w.e <= 0 && !w.quiet) { w.e = .04; this.fx.flame(w.o.position, w.s); if (Math.random() < .6) this.fx.puff(w.o.position, w.s * 1.3, 0x1b1917, .8, 2.4); }
      if (w.o.position.y < (w.floor ?? this.wf ?? 0) || w.t > 14) { w.d = 1; this.scene.remove(w.o); if (!w.quiet && !this.dry && w.t < 14) this.fx.splash(w.o.position.setY(1), w.s * 1.3); }
    } this.wrecks = this.wrecks.filter(w => !w.d);
    this.shake = damp(this.shake, 0, 3.2, dt);
  }
  jolt() { const k = this.shake * this.shake * (calm ? .15 : 1) * .07; cam.rotation.x += rnd(-k, k); cam.rotation.y += rnd(-k, k); cam.rotation.z += rnd(-k, k); }
  chute(p) { const o = makeChute(); o.position.copy(p); this.scene.add(o); this.wrecks.push({ o, v: V(rnd(-2, 2), -4, 22), r: V(0, .3, 0), g: 0, t: 0, s: 1, quiet: true }); }
  downPlane(e, s) { if (e.lifted) return; this.fx.boom(e.c, s); this.wrecks.push({ o: e.o.clone(), v: V(rnd(-14, 14), rnd(-4, 5), rnd(6, 26)), r: V(rnd(.4, 1), rnd(-.6, .6), rnd(-4, 4)), g: 15, t: 0, s: s * 1.3 }); this.scene.add(this.wrecks[this.wrecks.length - 1].o); if (Math.random() < .6) this.chute(e.c.clone().add(V(0, 6, 0))); }
  runWaves(dt) {
    if (this.over || this.won) return; if (this.en.some(e => !e.free)) { this.wait = 1.6; return; } if (this.later.length) return;
    if ((this.wait -= dt) > 0) return; if (this.wave >= this.waves.length) return; this.cp = this.wave; this.cpScore = this.score; if (this.wave > 0) this.hp = Math.min(100, this.hp + (this.id ? 40 : 25)); this.wait = 2; this.waves[this.wave++].call(this);
  }
  win(t = 4) { if (this.won || this.over) return; this.won = true; this.after(t, () => Main.win()); }
}

// ================= LEVEL 1 =================
class SkyLevel extends Level {
  constructor(cp = 0, score = 0) {
    super({ top: 0x16242b, mid: 0x5e4a48, fog: 0xb4694a, glow: 0xffa860, sun: V(-.35, .1, -1), sea: 0x0d2024, near: 160, far: 1000, hs: 0xb9a08c, hg: 0x2a3b40, hi: 1.7, dl: 0xffb888, di: 2.6 }, cp, score);
    this.id = 0; this.assist = .035; this.muzz = .5; this.flS = 1; this.sea = makeSea({ ...this.pal }, 1.6); this.scene.add(this.sea); this.dist = 0; this.fx.sz = 45; this.P.set(0, 55, 0); this.cl = 0; this.kit(makeCockpit());
    this.ally = makePlane('fr', 1.3); this.scene.add(this.ally); this.ufo = makeSaucer(); this.scene.add(this.ufo); this.allyT = 0;
    this.cliffs(); HUD.obj('Clear the sky over the Channel');
    this.waves = [
      () => { HUD.say('captain', 'Morgan, three ahead of us. Get on their tails.', 3.5); this.runner(-30, 10); this.runner(25, -6, 1); this.runner(0, 22, 2); },
      () => { HUD.say('captain', 'Head-on! Shoot, then get out of the way.', 3.5); for (let i = 0; i < 4; i++) this.attacker(-90 + i * 60, rnd(-10, 25), -520 - i * 90); },
      () => { HUD.say('zout', 'Two large ones. They have a gun at the back. I dislike it.', 4); this.bomber(-34, 8); this.bomber(38, -8); this.after(4, () => { this.attacker(-40, 20, -560); this.attacker(60, 0, -640); }); },
      () => { HUD.say('captain', 'Flak! The coast guns are awake. Keep moving.', 3.5); this.flak = 18; for (let i = 0; i < 3; i++) this.attacker(-80 + i * 80, rnd(0, 30), -540 - i * 120); this.runner(-20, 14); this.runner(30, 4, 1); },
      () => { HUD.say('boulon', 'Many contacts. My shield is ready when you are.', 3.5); this.flak = 14; this.bomber(0, 14); this.bomber(-60, 0); for (let i = 0; i < 4; i++) this.after(2 + i * 2.4, () => this.attacker(rnd(-100, 100), rnd(-5, 25), -540)); },
      () => this.boss()
    ];
    if (!cp) HUD.say('captain', 'Escadrille Zéro, form up. Morgan, you have the lead.', 3.4);
  }
  cliffs() { this.land = []; for (let k = 0; k < 7; k++) { const L = []; let x = 0; for (let i = 0; i < 9; i++) { const h = rnd(16, 34), w = rnd(26, 44); L.push([Bx(w, h, 60), pick([0xd6cfbc, 0xc7bea8, 0xb9b09c]), x, h / 2 - 2, rnd(-8, 8), 0, rnd(-.2, .2), 0], [Bx(w + 2, 3, 62), 0x4a5138, x, h - 1, rnd(-4, 4)]); x += w * .8; } const m = bake(L); m.rotation.y = PH; m.position.set(330 + rnd(60), 0, -k * 260); this.scene.add(m); this.land.push(m); } }
  mk(o, x, y, z, hp, r, up, die, pts) { o.position.set(this.P.x + x, clamp(this.P.y + y, 24, 118), z); return this.add({ o, hp, r, up, die, pts, ox: x }); }
  steer(e, tx, ty, k, dt) { const p = e.o.position, vx = clamp((tx - p.x) * k, -38, 38), vy = clamp((ty - p.y) * k, -22, 22); e.vx = damp(e.vx || 0, vx, 2.2, dt); e.vy = damp(e.vy || 0, vy, 2.2, dt); p.x += e.vx * dt; p.y = Math.max(16, p.y + e.vy * dt); }
  burst(e, dt, every, n, dmg, err, lo, hi) { const d = -e.o.position.z; e.ft = (e.ft ?? rnd(.6, every)) - dt; if (e.ft <= 0 && d > lo && d < hi) { e.bn = (e.bn || 0) + 1; if (e.bn >= n) { e.bn = 0; e.ft = every * rnd(.8, 1.3); } else e.ft = .11; this.shoot(e.c.clone().add(V(rnd(-2, 2), 0, 0)), 150, dmg, err, e); } }
  attacker(x, y, z) {
    const o = makePlane('en', 1.7); o.rotation.y = Math.PI; let loops = 0, ph = rnd(6);
    const e = this.mk(o, x, y, z, 7, 9, dt => {
      const p = o.position; p.z += 74 * dt; const near = p.z > -120; this.steer(e, this.P.x + e.ox * clamp(-p.z / 500, .12, 1) + Math.sin(this.t * 1.3 + ph) * 24, this.P.y + (near ? 26 : 6) + Math.sin(this.t + ph) * 8, .9, dt); o.rotation.z = (e.vx || 0) * .028; o.rotation.x = near ? -.25 : 0;
      this.burst(e, dt, 1.7, 5, 6, 5, 70, 360); if (p.z > -60 && !e.wh) { e.wh = 1; S.noise(.9, 900, 160, .3, 'bandpass'); this.shake = Math.max(this.shake, .3); }
      if (p.z > 40) { e.wh = 0; if (++loops > 2) return this.drop(e); p.z = -560; e.ox = rnd(-90, 90); p.x = this.P.x + e.ox; } e.c.copy(p);
    }, () => this.downPlane(e, 2.2), 150); return e;
  }
  runner(x, y, i = 0) {
    const o = makePlane('en', 1.7), ph = rnd(6); let life = 26; const e = this.mk(o, x, y, -420 - i * 50, 13, 9, dt => {
      const p = o.position; life -= dt; p.z = life < 0 ? p.z - 90 * dt : damp(p.z, -125 - i * 25, .8, dt); if (p.z < -520 && life < 0) return this.drop(e);
      this.steer(e, this.P.x * .8 + e.ox + Math.sin(this.t * .75 + ph) * 52, clamp(this.P.y + y + Math.sin(this.t * 1.1 + ph) * 24, 22, 112), 1.1, dt); o.rotation.z = -(e.vx || 0) * .03; o.rotation.y = -(e.vx || 0) * .008; o.rotation.x = (e.vy || 0) * .012; e.c.copy(p);
      if (e.hp < e.max * .5 && Math.random() < dt * 14) this.fx.puff(p, 1.6, 0x2a2724, .6, 1);
    }, () => this.downPlane(e, 2.2), 120); return e;
  }
  bomber(x, y) {
    const o = makeBomber(), ph = rnd(6); o.scale.setScalar(1.8); const e = this.mk(o, x, y, -520, 42, 13, dt => {
      const p = o.position; p.z = damp(p.z, -175, .6, dt); this.steer(e, this.P.x * .5 + e.ox + Math.sin(this.t * .35 + ph) * 26, clamp(62 + y + Math.sin(this.t * .5 + ph) * 8, 30, 100), .5, dt); o.rotation.z = -(e.vx || 0) * .012; e.c.copy(p); this.burst(e, dt, 2.3, 5, 6, 5, 60, 330);
      if (e.hp < e.max * .55 && Math.random() < dt * 20) { const q = p.clone().add(V(9, 0, 0)); this.fx.flame(q, 2); this.fx.puff(q, 2.4); }
    }, () => { this.fx.boom(e.c.clone().add(V(10, 0, 4)), 2); this.downPlane(e, 3.6); }, 400); e.ch = 18; return e;
  }
  boss() {
    S.mus = 1; HUD.say('captain', 'What is that? It’s the size of a cathedral!', 3.5); HUD.obj('Bring down the Colossus: gunners first');
    const o = makeBomber(true); o.scale.setScalar(2.4); o.position.set(this.P.x, 78, -760); this.scene.add(o); const all = []; let fall = 0, gt = 9;
    const part = (n, x, y, z, hp, r, kind) => { const l = V(x, y, z), e = this.add({ o, child: true, fixed: true, hp, r, kind, pts: 300, ch: 14, locked: kind !== 'gun', why: kind === 'eng' ? 'Armoured. Gunners first' : 'Armoured. ' + 'Gunners, then engines', up: dt => { o.localToWorld(e.c.copy(l)); if (kind === 'gun' && !fall) this.burst(e, dt, n ? 2 : 1.6, 6, 6, 6, 60, 420); if (kind === 'core') tick(dt); }, die: () => { this.fx.boom(e.c, kind === 'core' ? 7 : 3); this.shake = .5; if (kind !== 'core') smoke.push(l); else end(); stage(); } }); all.push(e); return e; };
    const smoke = []; part(0, 0, .5, 21, 50, 9, 'gun'); part(1, 0, 3, 2, 50, 9, 'gun'); for (const x of [-16.1, -7.4, 7.4, 16.1]) part(2, x, 0, -4, 56, 10, 'eng'); const core = part(3, 0, 0, 6, 190, 17, 'core');
    const live = k => all.filter(e => e.kind === k && !e.dead);
    const stage = () => { if (!live('gun').length && live('eng').some(e => e.locked)) { live('eng').forEach(e => e.locked = false); HUD.say('captain', 'Gunners are out. Now its engines!', 3); HUD.obj('Destroy all four engines'); } if (!live('gun').length && !live('eng').length && core.locked) { core.locked = false; HUD.say('captain', 'It’s wide open. Finish it, Morgan!', 3); HUD.obj('Tear it apart'); } };
    const tick = dt => {
      const p = o.position; p.z = damp(p.z, -205, .45, dt); p.x = damp(p.x, this.P.x * .6 + Math.sin(this.t * .22) * 50, .5, dt); p.y = 74 + Math.sin(this.t * .4) * 9; o.rotation.z = Math.sin(this.t * .22 + 1.5) * -.06;
      if (Math.random() < dt * 22) for (const l of smoke) { const q = o.localToWorld(l.clone()); this.fx.flame(q, 3); if (Math.random() < .5) this.fx.puff(q, 3.4, 0x1b1917, .8, 1.5); }
      if ((gt -= dt) < 0) { gt = 11; if (this.en.filter(e => !e.child).length < 3) { this.attacker(-70, 10, -620); this.attacker(70, 0, -700); } } HUD.boss('Colossus', all.reduce((s, e) => s + Math.max(0, e.hp), 0) / all.reduce((s, e) => s + e.max, 0));
    };
    const end = () => { fall = 1; HUD.boss(); this.scene.remove(o); for (let i = 0; i < 9; i++) this.after(i * .28, () => { const w = this.wrecks.find(w => w.big); if (w) this.fx.boom(w.o.position.clone().add(V(rnd(-45, 45), rnd(-6, 6), rnd(-20, 20))), rnd(3, 6)); this.shake = .6; }); const c = o.clone(); this.scene.add(c); this.wrecks.push({ o: c, v: V(0, 0, 8), r: V(-.16, .05, .3), g: 7, t: 0, s: 7, big: 1 }); this.en.forEach(e => { if (!e.child) this.after(rnd(.5, 2), () => this.kill(e)); }); HUD.say('captain', 'It’s going down! Morgan, you magnificent lunatic!', 4); this.win(6); };
  }
  update(dt) {
    const k = this.hp < 30 ? .84 : 1, kx = (I.keys.KeyD || I.keys.ArrowRight ? 1 : 0) - (I.keys.KeyA || I.keys.ArrowLeft ? 1 : 0), ky = (I.keys.KeyS || I.keys.ArrowDown ? 1 : 0) - (I.keys.KeyW || I.keys.ArrowUp ? 1 : 0);
    const py = this.yaw; this.yaw = clamp(this.yaw - (I.dx + (kx + I.edge * .8) * dt * 1.1) * k, -.72, .72); this.pitch = clamp(this.pitch - (I.dy + ky * dt * .8) * k, -.42, .42); I.dx = I.dy = 0;
    this.roll = damp(this.roll, clamp((this.yaw - py) / Math.max(dt, .004) * .24 + this.yaw * .28, -.55, .55), 5, dt);
    this.pv.set(-Math.sin(this.yaw) * 62, Math.sin(this.pitch) * 62, 0); const ox = this.P.x; this.P.addScaledVector(this.pv, dt); this.P.x = clamp(this.P.x, -170, 170); this.P.y = clamp(this.P.y, 18, 120); if (this.P.x === ox) this.pv.x = 0;
    cam.position.copy(this.P); if (!calm) cam.position.y += Math.sin(this.t * 1.7) * .25; const w = this.hp < 30 ? Math.sin(this.t * 7) * .008 : 0; cam.rotation.set(this.pitch + w, this.yaw, this.roll); this.jolt(); cam.updateMatrixWorld();
    this.base(dt); this.runWaves(dt); this.aim(); const h = Math.tan(cam.fov * Math.PI / 360); this.gun(dt, .075, 640, [V(-1.5, -h * 1.1, -2.4), V(1.5, -h * 1.1, -2.4)]);
    this.dist += 95 * dt; this.sea.position.set(this.P.x, 0, 0); this.sea.material.uniforms.off.value.set(0, -this.dist); this.sea.material.uniforms.t.value = this.t; this.sky.material.uniforms.off.value.y = -this.dist * .0004;
    for (const m of this.land) { m.position.z += 95 * dt; if (m.position.z > 260) m.position.z -= 7 * 260; }
    if ((this.cl -= dt) < 0) { this.cl = .55; this.fx.smk.add(this.P.x + rnd(-260, 260), rnd(95, 170), -620, 0, 0, 60, 7, 70, 110, pick([0x8a6456, 0x6b5450, 0x4d4a4c]), .4); }
    if (this.flak > 0) { this.flak -= dt; if (Math.random() < dt * 5) { const p = V(this.P.x + rnd(-70, 70), this.P.y + rnd(-30, 35), rnd(-190, -35)); this.fx.fire.add(p.x, p.y, p.z, 0, 0, 0, .15, 12, 24, 0xffd090); for (let i = 0; i < 6; i++) this.fx.puff(p, 3.6, 0x17151a, .85, 2); this.fx.spark(p, 6, 1.5); S.boom(.3); if (p.distanceTo(this.P) < 48) this.shake = Math.max(this.shake, .5); } }
    const a = this.ally.position; a.set(damp(a.x, this.P.x + 34, 1.4, dt), damp(a.y, this.P.y - 7 + Math.sin(this.t) * 2, 1.6, dt), -62); this.ally.rotation.z = clamp((a.x - this.P.x - 34) * .03, -.7, .7) + Math.sin(this.t * .7) * .05;
    const u = this.ufo.position; u.set(damp(u.x, this.P.x - 44, 1.1, dt), damp(u.y, this.P.y + 9 + Math.sin(this.t * 1.4) * 3, 1.3, dt), -88); this.ufo.rotation.set(-.12, this.t * 1.2, .1);
    if ((this.allyT -= dt) < 0) { this.allyT = rnd(1.4, 3); const e = this.en.find(e => !e.locked && !e.dead); if (e && !this.won) for (let i = 0; i < 4; i++) this.after(i * .09, () => { const p = a.clone(); this.tr.fire(p, e.c.clone().add(V(rnd(-9, 9), rnd(-9, 9), 0)).sub(p).normalize().multiplyScalar(500), false, .4, 1, 0xbfe0ff); }); }
    this.tr.up(dt, b => b.foe ? segD2(b.o, b.p, this.P) < 10 && (this.hurt(b.dmg, b.src), true) : this.strike(b)); this.fx.up(dt);
    const v = this.view; v.position.set(this.roll * .03, Math.sin(this.t * 23) * .0015 - this.kick * .003, this.kick * .008); v.prop.rotation.z += dt * 40;
  }
}

// ================= LEVEL 2 =================
class SeaLevel extends Level {
  constructor(cp = 0, score = 0) {
    super({ top: 0x0f181b, mid: 0x34464a, fog: 0x66746e, glow: 0xd8c08a, sun: V(.5, .16, -1), sea: 0x0a1c20, near: 120, far: 900, hs: 0xa9bab8, hg: 0x1f2c2e, hi: 2, dl: 0xe8dcb8, di: 1.7 }, cp, score);
    this.id = 1; this.assist = .03; this.muzz = .3; this.flS = 1; this.shellR = 11; this.range = 460; this.amp = 1.35; this.sea = makeSea(this.pal, this.amp); this.scene.add(this.sea); this.dist = 0; this.fx.sz = 16; this.kit(makeDeckGun()); this.view.position.set(0, -.36, -.35); this.sx = 0;
    const b = this.boat = new THREE.Group(); this.scene.add(b);
    b.add(bake([[...hull(27, 7, 3.6, 0x465a66), 0, 2.2, 0], [Bx(5.6, .1, 20), 0x6d5a44, 0, 2.2, 2], [Bx(3.6, 1.5, .2), 0x5c707a, 0, 2.95, -4.6], [Bx(.2, 1.5, 2.6), 0x5c707a, -1.8, 2.95, -3.4], [Bx(.2, 1.5, 2.6), 0x5c707a, 1.8, 2.95, -3.4], [Cy(.42, .42, .08, 12), 0x3a2a1c, 0, 3.55, -4, PH - .5], [Cy(.45, .45, 5.4, 9), 0x2c383d, -2.8, 2.8, 2.6, PH], [Cy(.45, .45, 5.4, 9), 0x2c383d, 2.8, 2.8, 2.6, PH], [Bx(.9, .7, 1), 0x6b5a3c, 1.9, 2.55, -1], [Bx(.7, .5, .7), 0x6b5a3c, -2, 2.5, -1.6], [Cy(1.3, 1.5, 2, 12), 0x4d616b, 0, 3.1, 7], [Cy(.05, .07, 5, 5), 0x23282a, 0, 4.4, -9.6], [Bx(.02, .9, .55), 0x2b4a92, 0, 6.3, -9.3], [Bx(.02, .9, .55), 0xefe6d2, 0, 6.3, -8.75], [Bx(.02, .9, .55), 0xc83a2e, 0, 6.3, -8.2], [Bx(.06, .06, 14), 0x8c9a98, -3.1, 3.1, -1], [Bx(.06, .06, 14), 0x8c9a98, 3.1, 3.1, -1]]));
    this.crew = [['captain', 0, 2.25, -3.2, 0], ['zout', -1.9, 2.75, -1.6, .3], ['boulon', 1.3, 2.25, -7.2, -.2]].map(([k, x, y, z, r]) => { const f = FIG[k](); f.position.set(x, y, z); f.rotation.y = r; b.add(f); return f; });
    const n = this.rn = 320, rg = new THREE.BufferGeometry(); this.rp = new Float32Array(n * 6); this.rd = Array.from({ length: n }, () => V(rnd(-22, 22), rnd(-10, 16), rnd(-34, 4))); rg.setAttribute('position', new THREE.BufferAttribute(this.rp, 3)); this.rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0xc8d6d2, transparent: true, opacity: .28, fog: false })); this.rain.frustumCulled = false; this.scene.add(this.rain); this.th = 5; HUD.obj('Cross the Channel');
    this.waves = [
      () => { HUD.say('captain', 'Planes, dead ahead! Morgan, get on that gun!', 3.5); for (let i = 0; i < 3; i++) this.diver(-.35 + i * .35, i * 1.6); },
      () => { HUD.say('captain', 'Mines in the water! Shoot them before we hit them.', 4); for (let i = 0; i < 4; i++) this.mine(rnd(-12, 12), -240 - i * 75); this.after(5, () => this.tb(-1)); this.after(8, () => this.tb(1)); },
      () => { HUD.say('zout', 'The ones above are coming from both sides. Rude.', 3.5); for (let i = 0; i < 5; i++) this.diver(i % 2 ? 1.1 : -1.1, i * 1.9); this.mine(4, -330); },
      () => { HUD.say('captain', 'Torpedo boats, left and right. Hold on!', 3.5); this.tb(-1); this.tb(1); this.after(6, () => this.tb(-1, -60)); this.after(7, () => { this.diver(.2, 0); this.diver(-.5, 1.4); }); },
      () => { HUD.say('boulon', 'They are throwing everything. So will we.', 3.5); for (let i = 0; i < 5; i++) this.mine(rnd(-14, 14), -220 - i * 55); for (let i = 0; i < 4; i++) this.diver(rnd(-1, 1), 3 + i * 2); this.after(9, () => this.tb(pick([-1, 1]))); },
      () => this.boss()
    ];
    if (!cp) HUD.say('captain', 'I’ll drive, you shoot. Try not to hit the furniture.', 3.4);
  }
  h(x, z) { return seaH(x, z - this.dist, this.t, this.amp) / (1 + (x * x + z * z) * .00001); }
  diver(a, delay = 0) {
    this.after(delay + .01, () => {
      const o = makePlane('en', 1.7); let n = 0, ph = rnd(6); const set = () => { e.a = a; o.position.set(Math.sin(a) * 520, rnd(70, 110), -Math.cos(a) * 520); e.side = rnd(-16, 16); };
      const e = this.add({ o, hp: 7, r: 9, pts: 150, up: dt => { const p = o.position, d = V(e.side - p.x, 0, 6 - p.z); const l = d.length(); if (!e.past) { e.d = d.divideScalar(l); if (l < 40) { e.past = 1; S.noise(1, 900, 150, .35, 'bandpass'); this.shake = Math.max(this.shake, .3); } } p.addScaledVector(e.d, 84 * dt); p.y = damp(p.y, e.past ? 60 : 24 + l * .09 + Math.sin(this.t * 2 + ph) * 4, 1.5, dt); p.x += Math.cos(this.t * 1.2 + ph) * 12 * dt; o.rotation.set(e.past ? .25 : -.08, Math.atan2(-e.d.x, -e.d.z), Math.sin(this.t * 1.2 + ph) * .5); e.c.copy(p); if (!e.past) this.fireAt(e, dt, 1.9, 4, 3, 70, 340); else if (Math.hypot(p.x, p.z) > 300) { e.past = 0; if (++n > 2) return this.drop(e); a = clamp(-a + rnd(-.6, .6), -1.3, 1.3); set(); } }, die: () => this.downPlane(e, 2.2) }); set();
    });
  }
  fireAt(e, dt, every, n, dmg, lo, hi, from) { const d = e.c.distanceTo(this.P); e.ft = (e.ft ?? rnd(.4, every)) - dt; if (e.ft <= 0 && d > lo && d < hi) { e.bn = (e.bn || 0) + 1; if (e.bn >= n) { e.bn = 0; e.ft = every * rnd(.8, 1.4); } else e.ft = .12; this.shoot(from || e.c.clone(), 150, dmg, 7, e); } }
  mine(x, z) {
    const o = makeMine(); o.position.set(x, 0, z); o.scale.setScalar(1.35); const e = this.add({ o, hp: 3, r: 4, pts: 60, ch: 4, up: dt => { const p = o.position; p.z += 25 * dt; p.x = damp(p.x, 0, .12, dt); p.y = this.h(p.x, p.z) + .6; o.rotation.y += dt * .3; e.c.copy(p); if (p.z > -17) { this.fx.boom(p, 2.6); this.fx.splash(p, 2.5); this.hurt(18, p); this.shake = 1; e.dead = true; this.drop(e); } }, die: () => { if (!e.lifted) { this.fx.boom(e.c, 2.4); this.fx.splash(e.c, 2.6); } } });
  }
  tb(s, dz = 0) {
    const o = makeTorpBoat(); o.scale.setScalar(1.5); o.position.set(s * rnd(75, 105), 0, -380); const ph = rnd(6), bx = o.position.x; const e = this.add({ o, hp: 30, r: 11, pts: 350, ch: 16, up: dt => { const p = o.position; p.z = damp(p.z, -105 + dz + Math.sin(this.t * .3 + ph) * 60, .5, dt); p.x = bx + Math.sin(this.t * .5 + ph) * 22; p.y = this.h(p.x, p.z) - .6; o.rotation.set((this.h(p.x, p.z + 9) - this.h(p.x, p.z - 9)) * -.05, -Math.cos(this.t * .5 + ph) * .2, Math.sin(this.t * 1.4 + ph) * .08); e.c.copy(p); e.c.y += 4.5; this.fireAt(e, dt, 2.5, 4, 3, 20, 330); if (Math.random() < dt * 14) this.fx.smk.add(p.x, p.y + 1, p.z + 17, rnd(-2, 2), 3, 8, .9, 2, 5, 0xcfd2c6, .5, 5); if (e.hp < 16 && Math.random() < dt * 16) { this.fx.flame(e.c, 2); this.fx.puff(e.c, 2.4); } }, die: () => { if (e.lifted) return; this.fx.boom(e.c, 3.4); this.fx.splash(e.c, 2.5); const c = o.clone(); this.scene.add(c); this.wrecks.push({ o: c, v: V(0, 1, 12), r: V(.25, 0, .3), g: 2, t: 0, s: 3, floor: -12 }); } });
  }
  boss() {
    S.mus = 1; HUD.say('captain', 'Battleship! Knock out the turrets. Shoot its shells down!', 4.5); HUD.obj('Knock out the four main turrets');
    const o = new THREE.Group(); o.add(makeBattleship()); o.position.set(-330, 0, -330); o.rotation.y = -PH; this.scene.add(o); const all = [], smoke = []; let sink = 0, sh = 3, dv = 12;
    const tur = [[-66, 9], [-46, 14], [50, 14], [70, 9]].map(([z, y], i) => { const m = makeTurret(.95); m.position.set(0, y, z); o.add(m); if (y > 9) { const b = bake([[Cy(6, 7, 6, 10), 0x4a524f]]); b.position.set(0, 11, z); o.add(b); } const e = this.add({ o: m, child: true, fixed: true, hp: 44, r: 10, pts: 500, ch: 16, up: () => { m.localToWorld(e.c.set(0, 4, 0)); const l = o.worldToLocal(this.P.clone()).sub(m.position); m.rotation.y = Math.atan2(-l.x, -l.z); }, die: () => { this.fx.boom(e.c, 5); this.shake = .6; smoke.push(e.c.clone().sub(o.position)); m.rotation.x = .3; m.position.y -= 1.5; if (!tur.some(t => !t.dead)) { core.locked = false; HUD.say('captain', 'Turrets are gone. The bridge, Morgan. The bridge!', 3.5); HUD.obj('Destroy the bridge'); } } }); all.push(e); return e; });
    const aa = [-22, 30].map(z => { const l = V(0, 20, z), e = this.add({ o, child: true, fixed: true, noAim: false, hp: 24, r: 8, pts: 250, up: dt => { o.localToWorld(e.c.copy(l)); this.fireAt(e, dt, 3.4, 4, 3, 60, 460); }, die: () => { this.fx.boom(e.c, 3); smoke.push(e.c.clone().sub(o.position)); } }); all.push(e); return e; });
    const core = this.add({ o, child: true, fixed: true, locked: true, why: 'Armoured. Turrets first', hp: 130, r: 13, pts: 2000, up: dt => {
      const p = o.position; p.x = damp(p.x, Math.sin(this.t * .1) * 45, .35, dt); p.y = -1 + Math.sin(this.t * .5) * .8; o.localToWorld(core.c.set(0, 29, -9)); HUD.boss('Battleship', all.concat(core).reduce((s, e) => s + Math.max(0, e.hp), 0) / all.concat(core).reduce((s, e) => s + e.max, 0));
      if (Math.random() < dt * 18) for (const l of smoke) { const q = l.clone().add(p); this.fx.flame(q, 4); if (Math.random() < .4) this.fx.puff(q, 5, 0x161412, .85, 2.4); }
      if ((sh -= dt) < 0) { const live = tur.filter(t => !t.dead); sh = live.length ? 1.1 + live.length * .25 : 2.6; const e = live.length ? pick(live) : core; this.big(e.c.clone().add(V(0, 4, 8))); }
      if ((dv -= dt) < 0) { dv = 15; this.diver(rnd(-.8, .8), 0); this.diver(rnd(-.8, .8), 1.5); }
    }, die: () => {
      HUD.boss(); core.gone = true; aa.forEach(e => { e.dead = e.gone = true; }); this.en.forEach(e => { if (!e.child) this.after(rnd(.4, 2), () => this.kill(e)); }); for (let i = 0; i < 14; i++) this.after(i * .3, () => { this.fx.boom(o.position.clone().add(V(rnd(-95, 95), rnd(8, 34), rnd(-8, 10))), rnd(4, 8)); this.shake = .6; });
      this.wrecks.push({ o, v: V(0, .6, 0), r: V(0, 0, .05), g: .9, t: 0, s: 6, floor: -45 }); HUD.say('captain', 'She’s sinking! Next stop, France.', 4); this.win(6.5);
    } });
  }
  big(p) { // a battleship shell: slow, glowing, can be shot down
    const T0 = 3.6, miss = Math.random() < .4, to = V(miss ? rnd(12, 24) * pick([-1, 1]) : rnd(-2, 2), 3, miss ? rnd(-26, -8) : 0), o = new THREE.Group(); o.add(bake([[Sp(.9, 8, 6), 0x15110e, 0, 0, 0, 0, 0, 0, 1, 1, 2]])); const g = new THREE.Mesh(Sp(1.25, 8, 6), glowMat(0xff8a3a, .75)); o.add(g); S.boom(.5); this.fx.boom(p, 2, false); let t = 0;
    const e = this.add({ o, hp: 2, r: 5, pts: 40, ch: 3, up: dt => { t += dt / T0; o.position.lerpVectors(p, to, t); o.position.y += Math.sin(t * Math.PI) * 42; e.c.copy(o.position); if (Math.random() < .7) this.fx.puff(e.c, .9, 0x57504a, .5, .9); this.fx.flame(e.c, .9); if (t >= 1) { this.fx.splash(e.c.setY(1), 4); this.shake = Math.max(this.shake, .6); S.boom(.7); if (!miss) { this.fx.boom(to, 2); this.hurt(10, p); } e.dead = true; this.drop(e); } }, die: () => this.fx.boom(e.c, 1.8) });
  }
  update(dt) {
    const kx = (I.keys.KeyD || I.keys.ArrowRight ? 1 : 0) - (I.keys.KeyA || I.keys.ArrowLeft ? 1 : 0), ky = (I.keys.KeyS || I.keys.ArrowDown ? 1 : 0) - (I.keys.KeyW || I.keys.ArrowUp ? 1 : 0);
    this.yaw = clamp(this.yaw - I.dx - (kx + I.edge) * dt * 1.5, -1.75, 1.75); this.pitch = clamp(this.pitch - I.dy - ky * dt, -.32, .95); I.dx = I.dy = 0;
    this.dist += 24 * dt; const b = this.boat, hh = this.h(0, 0), hf = this.h(0, -11), hb = this.h(0, 11), hl = this.h(-4, 0), hr = this.h(4, 0); b.position.y = damp(b.position.y, hh * .85, 4, dt); b.rotation.x = damp(b.rotation.x, clamp((hf - hb) / 22 * .8 + .03, -.2, .2), 3, dt); b.rotation.z = damp(b.rotation.z, clamp((hr - hl) / 8 * .7, -.14, .14) + Math.cos(this.t * .5) * .03, 3, dt); b.updateMatrixWorld();
    if (hf - hb > 2 && !this.sl) { this.sl = 1; S.noise(.7, 900, 200, .3); for (let i = 0; i < 16; i++) this.fx.smk.add(rnd(-4, 4), b.position.y + 2, -13, rnd(-7, 7), rnd(4, 10), rnd(2, 9), 1, 1.4, 4, 0xd5d8cc, .6, 13); } if (hf - hb < .5) this.sl = 0;
    const s = calm ? .25 : 1; b.localToWorld(cam.position.set(0, 6.3, 7.4)); this.P.set(0, cam.position.y - 1.5, 2); cam.rotation.set(this.pitch + b.rotation.x * .6 * s, this.yaw, b.rotation.z * .8 * s); this.jolt(); cam.updateMatrixWorld();
    this.base(dt); this.runWaves(dt); this.aim(); this.gun(dt, .085, 640, [V(-.17, -.36, -2.35), V(.17, -.36, -2.35)]);
    this.sea.material.uniforms.off.value.set(0, -this.dist); this.sea.material.uniforms.t.value = this.t; this.sky.material.uniforms.off.value.y = -this.dist * .0004;
    this.crew.forEach((c, i) => { c.position.x += Math.sin(this.t * 1.1 + i) * .0009; c.rotation.z = -b.rotation.z * .8; });
    if (Math.random() < dt * 20) for (const x of [-3, 3]) this.fx.smk.add(x, b.position.y + .6, -8, x * 1.5, 3, 4, .8, .8, 2.6, 0xd5d8cc, .5, 9);
    this.rd.forEach((d, i) => { d.y -= 34 * dt; d.z += 12 * dt; if (d.y < -10) { d.y = 16; d.x = rnd(-22, 22); d.z = rnd(-34, 2); } const k = i * 6, c = cam.position, sn = Math.sin(this.yaw), cs = Math.cos(this.yaw), x = d.x * cs + d.z * sn, z = -d.x * sn + d.z * cs; this.rp[k] = c.x + x; this.rp[k + 1] = c.y + d.y; this.rp[k + 2] = c.z + z; this.rp[k + 3] = c.x + x; this.rp[k + 4] = c.y + d.y + .9; this.rp[k + 5] = c.z + z - .3; }); this.rain.geometry.attributes.position.needsUpdate = true;
    if ((this.th -= dt) < 0) { this.th = rnd(9, 18); if (!calm) this.sky.material.uniforms.fl.value = .8; setTimeout(() => S.thunder(), 900); }
    this.tr.up(dt, q => q.foe ? segD2(q.o, q.p, this.P) < 36 && (this.hurt(q.dmg, q.src), true) : this.strike(q)); this.fx.up(dt);
    this.view.position.set(0, -.36, -.35 + this.kick * .05);
  }
}
