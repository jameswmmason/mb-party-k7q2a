// Level 3: the Resistance raid, on foot. One map cell is 4 m.
// # building  c crates  w low wall  N gun nest  L searchlight  G generator  R radar  F fire  ~ water  P start  1-4 soldiers
const MAP = `##############################
####......................####
###..G.......RR........G...###
###..........RR............###
###....c..........c........###
###...........G.......c....###
###..4...c..........4......###
###........4....4..........###
###....L.....ww......L..F..###
########....#####....#########
########.3..#####..3.#########
########....#####..F.#########
########..c.#####....#########
####........#####..c......####
####.3......#####.......3.####
####....w.................####
####.F........N...........####
####...c......w....c......####
####.....2.........2......####
###########...####...#########
###########...####..F#########
###########.2.####..2#########
###########...####...#########
########......####....########
########.c............########
########....1....w....########
########F.....1.......########
########..c.......1...########
##########..........##########
##########....P.....##########
~~~~~~~~~~..........~~~~~~~~~~
~~~~~~~~~~..........~~~~~~~~~~
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~`.split('\n');
const MW = 30, MH = MAP.length, CS = 4;
const cellAt = (x, z) => { const c = Math.floor(x / CS + MW / 2), r = Math.floor(z / CS); return r < 0 || c < 0 || r >= MH || c >= MW ? '#' : MAP[r][c]; };
const cx = c => (c - MW / 2 + .5) * CS, cz = r => (r + .5) * CS;
const SOLID = '#cwNLGR~F';
function tex(w, h, f, rx = 1, ry = 1) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
const grime = (g, w, h, n, a) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${pick(['0,0,0', '60,45,30', '255,245,220'])},${rnd(a)})`; g.fillRect(rnd(w), rnd(h), rnd(2, 26), rnd(1, 14)); } };

class RaidLevel extends Level {
  constructor(cp = 0, score = 0) {
    super({ top: 0x0b1418, mid: 0x27363a, fog: 0x3a3a34, glow: 0xff7a3a, sun: V(-.5, .12, -1), sea: 0x081316, near: 14, far: 125, hs: 0x9fb4bc, hg: 0x3a3028, hi: 1.55, dl: 0xc8dce4, di: 1.1, tw: .035, tl: 1.7 }, cp, score);
    this.id = 2; this.assist = .02; this.muzz = .16; this.flS = .28; this.range = 70; this.shellR = 3.2; this.fx.floor = 0; this.scene.children.find(o => o.isDirectionalLight).position.set(.4, 1, .5);
    this.sea = makeSea(this.pal, .16); this.sea.position.set(0, -1.1, 125); this.scene.add(this.sea); this.solid = {}; this.fires = []; this.lamps = []; this.gens = []; this.grid = new Int16Array(MW * MH); this.fT = 0; this.build(); this.kit(new THREE.Group()); this.smg = makeSMG(); this.smg.scale.setScalar(.4); this.view.add(this.smg); this.bob = 0;
    this.pts = [0, 1, 2, 3].map(() => { const l = new THREE.PointLight(0xff8a3a, 45, 20, 1.7); this.scene.add(l); return l; }); this.mz = new THREE.PointLight(0xffc070, 0, 14, 1.6); cam.add(this.mz); this.mz.position.set(0, 0, -1);
    this.stage = cp; const st = [[14.5, 29], [11, 23], [14, 18], [11, 11], [14.5, 7], [14.5, 7]][cp]; this.P.set(cx(st[0]), 1.62, cz(st[1])); this.squad();
    for (let i = 0; i < cp; i++) if (i === 3) this.gens.slice().forEach(g => this.genDown(g, true)); if (cp >= 4) this.nogens();
    if (cp <= 1) this.nest(); this.lights(); if (cp === 0) { HUD.say('captain', 'Stay close. Three generators power that radar. We cut them all.', 4.4); this.group(1); } this.begin(cp); S.mus = .7;
  }
  build() {
    const s = this.scene, fac = tex(512, 512, (g, w, h) => { // four window bays, two storeys
      g.fillStyle = '#b9ad98'; g.fillRect(0, 0, w, h); grime(g, w, h, 420, .13); for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const x = i * 128 + 40, y = j * 256 + 60, lit = i === 2 && j === 0, bo = i === 1 && j === 1; g.fillStyle = '#8f8472'; g.fillRect(x - 6, y - 10, 60, 138); g.fillStyle = lit ? '#ffbf62' : '#14191a'; g.fillRect(x, y, 48, 118); g.fillStyle = '#4c4336'; g.fillRect(x + 22, y, 4, 118); g.fillRect(x, y + 56, 48, 4); g.fillStyle = ['#4c6068', '#6a4a3a', '#4c6068', '#56604a'][i]; if (!bo) { g.fillRect(x - 32, y - 2, 25, 122); g.fillRect(x + 55, y - 2, 25, 122); g.fillStyle = '#0003'; for (let k = 0; k < 11; k++) { g.fillRect(x - 32, y + k * 11, 25, 3); g.fillRect(x + 55, y + k * 11, 25, 3); } } else { g.fillStyle = '#5a4632'; g.fillRect(x - 8, y + 20, 64, 14); g.fillRect(x - 8, y + 66, 64, 14); } } g.fillStyle = '#857a68'; g.fillRect(0, 244, w, 9); g.fillRect(0, 500, w, 12); g.fillStyle = '#7a4a38'; for (let k = 0; k < 26; k++) g.fillRect(300 + (k % 5) * 15 + rnd(4), 420 + Math.floor(k / 5) * 9, 13, 7); });
    const cob = tex(256, 256, (g, w, h) => { g.fillStyle = '#23262a'; g.fillRect(0, 0, w, h); for (let y = 0; y < 16; y++) for (let x = 0; x < 11; x++) { const v = rnd(62, 100) | 0; g.fillStyle = `rgb(${v},${v},${v * .96 | 0})`; g.beginPath(); g.ellipse((x + (y % 2) * .5) * 24 + 4, y * 16 + 8, 10.5, 6.6, 0, 0, 7); g.fill(); } grime(g, w, h, 60, .12); }, 30, 33);
    const gr = new THREE.Mesh(new THREE.PlaneGeometry(MW * CS, 32 * CS), new THREE.MeshLambertMaterial({ map: cob })); gr.rotation.x = -PH; gr.position.set(0, 0, 16 * CS); s.add(gr);
    const L = [], R = [], D = [], ht = (c, r) => 7 + ((Math.sin(Math.floor(c / 2) * 12.9 + Math.floor(r / 2) * 78.2) * 43758.5) % 1 + 1) % 1 * 8; const tint = [0xffffff, 0xe8d8c0, 0xc8d0d0, 0xe0c4b0, 0xb8b4a8];
    const at = (c, r) => r < 0 || c < 0 || r >= MH || c >= MW ? '#' : MAP[r][c];
    for (let r = 0; r < MH; r++) for (let c = 0; c < MW; c++) {
      const k = MAP[r][c], x = cx(c), z = cz(r);
      if (k === '#') { let near = 0; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) if (at(c + i, r + j) !== '#') near = 1; if (!near) continue; const h = ht(c, r), g = Bx(CS, h, CS), u = g.attributes.uv, seed = Math.floor(c / 2) * 7 + Math.floor(r / 2) * 3; for (let i = 0; i < u.count; i++) { const f = Math.floor(i / 4); if (f === 2 || f === 3) u.setXY(i, .02, .97); else u.setXY(i, u.getX(i) * .25 + (f < 2 ? r : c) * .25, u.getY(i) * h / 7.6); } L.push([g, tint[seed % 5], x, h / 2, z]); if (seed % 3) R.push([Bx(CS + .3, .3, CS + .3), 0x3a3a3c, x, h, z]); if (seed % 4 === 0) R.push([Bx(.9, 1.8, .9), 0x6a4436, x + .8, h + .8, z]); if (seed % 5 === 1) for (let i = 0; i < 4; i++) R.push([Bx(rnd(.8, 2), rnd(.5, 1.8), rnd(.8, 2)), 0x857a68, x + rnd(-1.4, 1.4), h + .4, z + rnd(-1.4, 1.4), 0, rnd(3), rnd(-.2, .2)]); }
      if (k === 'c') { D.push([Bx(2, 1.7, 1.9), 0x7a6240, x - .7, .85, z + .3, 0, .1], [Bx(1.6, 1.4, 1.6), 0x665034, x + 1, .7, z - .5, 0, -.2], [Bx(1.5, 1.2, 1.5), 0x8a7048, x - .3, 2.3, z, 0, .4], [Bx(2.05, .12, 1.95), 0x4a3a26, x - .7, .5, z + .3, 0, .1]); }
      if (k === 'w') for (let i = 0; i < 9; i++) D.push([Bx(rnd(.8, 1.6), rnd(.4, 1), rnd(.6, 1.1)), pick([0x8f8472, 0x77705f, 0x7a4a38]), x + rnd(-1.5, 1.5), rnd(.2, .6), z + rnd(-1, 1), rnd(-.3, .3), rnd(3), 0]);
      if (k === 'F') { D.push([Cy(.5, .45, 1.2, 9), 0x3a2a20, x, .6, z]); this.fires.push(V(x, 1.4, z)); }
      if (k === 'G') { const o = new THREE.Group(); o.add(bake([[Bx(2.8, 1.8, 1.8), 0x5a6156, 0, 1.1, 0], [Bx(3.1, .2, 2.1), 0x23282a, 0, .15, 0], [Cy(.16, .16, 1.4, 6), 0x23282a, -.9, 2.6, 0], [Bx(.8, .7, .1), 0xd8a52a, .5, 1.2, .92], [Bx(.8, .7, .1), 0xd8a52a, .5, 1.2, -.92]])); const li = new THREE.Mesh(Sp(.2, 6, 5), glowMat(0xff4a2a)); li.position.set(.9, 2.15, 0); o.add(li); o.position.set(x, 0, z); s.add(o); this.gens.push({ o, x, z, li }); }
    }
    s.add(bake(L, new THREE.MeshLambertMaterial({ map: fac, vertexColors: true })), bake(R), bake(D));
    for (let r = 22; r < 32; r += 4) for (const c of [9.4, 19.6]) { const o = bake([[Cy(.2, .24, 1, 7), 0x23282a, 0, .5, 0], [Cy(.3, .3, .16, 7), 0x23282a, 0, 1, 0]]); if (r > 28) { o.position.set(cx(c === 9.4 ? 10 : 19), 0, cz(r)); s.add(o); } }
    const b = this.dock = bake([[...hull(20, 6, 3, 0x465a66), 0, 1, 0], [Bx(3, 1.6, 4), 0x5c707a, 0, 1.8, 0], [Cy(.05, .07, 5, 5), 0x23282a, 0, 4, 2]]); b.rotation.y = PH; b.position.set(0, 0, cz(33)); s.add(b);
    const rad = this.radar = new THREE.Group(); rad.add(bake([[Bx(5, 3, 5), 0x6d6a5e, 0, 1.5, 0], [Cy(.5, .9, 7, 8), 0x3a4140, 0, 6, 0], [Bx(1.2, 2, .2), 0x23282a, 0, 1, 2.55]])); const dish = this.dish = new THREE.Group(), dl = []; for (let i = -4; i <= 4; i++) dl.push([Bx(.1, 6, .1), 0x9aa39a, i * .9, 0, Math.abs(i) * -.12], [Bx(7.4, .1, .1), 0x9aa39a, 0, i * .72, -.2]); dish.add(bake(dl)); dish.position.y = 10.5; rad.add(dish); rad.position.set(cx(13.5), 0, cz(2.5)); s.add(rad);
  }
  block(x, z, low) { const k = cellAt(x, z); if (k === 'G' || k === 'N' || k === 'L') return true; return SOLID.includes(k) && !(this.car && k === 'c' && this.solid[this.key(x, z)]); }
  key(x, z) { return Math.floor(x / CS + MW / 2) + ',' + Math.floor(z / CS); }
  opaque(x, y, z) { const k = cellAt(x, z); if (k === '#') return y < 7; if (k === 'c') { const u = Math.abs((x / CS + 100) % 1 - .5), v = Math.abs((z / CS + 100) % 1 - .5); return y < 2.4 && u < .42 && v < .36; } if (k === 'R') return y < 3; return false; }
  los(a, b) { const d = a.distanceTo(b), n = Math.ceil(d / .7); for (let i = 1; i < n; i++) { const t = i / n; if (this.opaque(lerp(a.x, b.x, t), lerp(a.y, b.y, t), lerp(a.z, b.z, t))) return false; } return true; }
  canSee(e) { return this.los(cam.position, e.c); }
  beamOK(e) { return e.c.distanceTo(this.P) < 55; }
  move(p, vx, vz, dt, r) { const nx = p.x + vx * dt, nz = p.z + vz * dt; const hit = (x, z) => this.block(x - r, z - r) || this.block(x + r, z - r) || this.block(x - r, z + r) || this.block(x + r, z + r); const a = hit(nx, p.z); if (!a) p.x = nx; const b = hit(p.x, nz); if (!b) p.z = nz; return a || b; }
  field() { // walking distance from every cell to the player
    const g = this.grid; g.fill(999); const c = Math.floor(this.P.x / CS + MW / 2), r = Math.floor(this.P.z / CS), q = [[c, r]]; g[r * MW + c] = 0; for (let i = 0; i < q.length; i++) { const [a, b] = q[i], d = g[b * MW + a] + 1; for (const [x, y] of [[a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]]) if (x >= 0 && y >= 0 && x < MW && y < MH && !SOLID.includes(MAP[y][x]) && g[y * MW + x] > d) { g[y * MW + x] = d; q.push([x, y]); } }
  }
  toward(p) { const c = Math.floor(p.x / CS + MW / 2), r = Math.floor(p.z / CS), f = (x, y) => x < 0 || y < 0 || x >= MW || y >= MH ? 999 : this.grid[y * MW + x]; let b = f(c, r), t = null; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { if (i && j && (f(c + i, r) > 900 || f(c, r + j) > 900)) continue; const v = f(c + i, r + j) + (i && j ? .4 : 0); if (v < b) { b = v; t = [c + i, r + j]; } } return t ? V(cx(t[0]) - p.x, 0, cz(t[1]) - p.z).normalize() : V(this.P.x - p.x, 0, this.P.z - p.z).normalize(); }
  squad() { this.mates = [['captain', 3.3, -4.6, 1], ['zout', -2.7, -3.8, .9], ['boulon', -5.6, -7, 1]].map(([k, x, z, sp], i) => { const o = FIG[k](); o.position.set(this.P.x + x, 0, this.P.z + 1 + i * .4); this.scene.add(o); return { k, o, x, z, sp, t: rnd(1, 2), w: 0 }; }); }
  soldier(x, z, hunt) {
    const o = FIG.soldier(); o.position.set(x + rnd(-.8, .8), 0, z + rnd(-.8, .8)); let w = rnd(6), mode = 'go', mt = rnd(.5, 1.5), side = pick([-1, 1]), n = 0, ft = 0, see = false, st = 0; const keep = rnd(8, 19);
    const e = this.add({ o, hp: 4, r: .62, pts: 100, ch: 6, keep: true, up: dt => {
      const p = o.position, dx = this.P.x - p.x, dz = this.P.z - p.z, d = Math.hypot(dx, dz); e.c.set(p.x, 1.35, p.z); if ((st -= dt) < 0) { st = .22; see = d < 60 && this.los(e.c, this.P); } mt -= dt; let vx = 0, vz = 0;
      if (mode === 'shoot') { ft -= dt; if (ft <= 0) { if (see && !this.over) { const m = p.clone().add(V(dx / d * .9, 1.4, dz / d * .9)); this.shoot(m, 46, 6, .55 + d * .035 - (this.lit > 0 ? .4 : 0), e); } if (++n >= 3) { mode = 'side'; mt = rnd(.8, 2); side = pick([-1, 1]); } ft = .17; } }
      else if (see && d < 34) { if (mode === 'go' && d < keep) { mode = 'side'; mt = rnd(.3, 1); } if (mt <= 0 && this.en.filter(q => q.sh).length < 3) { mode = 'shoot'; n = 0; ft = .55; } else if (mode === 'side') { vx = -dz / d * side * 2.6; vz = dx / d * side * 2.6; } else { const t = this.toward(p); vx = t.x * 3.7; vz = t.z * 3.7; } }
      else { mode = 'go'; const t = this.toward(p); vx = t.x * 3.9; vz = t.z * 3.9; } e.sh = mode === 'shoot';
      for (const q of this.en) if (q !== e && q.sol) { const ax = p.x - q.o.position.x, az = p.z - q.o.position.z, l = ax * ax + az * az; if (l < 1.6 && l > .001) { vx += ax * 2; vz += az * 2; } } if (this.move(p, vx, vz, dt, .45) && mode === 'side') side = -side;
      const sp = Math.hypot(vx, vz); w += dt * sp * 2.6; walk(o, w, sp > .5 ? 1 : 0); let ry = Math.atan2(-dx, -dz); if (!see && sp > .5) ry = Math.atan2(-vx, -vz); let q = ry - o.rotation.y; q = Math.atan2(Math.sin(q), Math.cos(q)); o.rotation.y += q * Math.min(1, dt * 9); o.arms.rotation.x = mode === 'shoot' ? .02 : -.22;
    }, die: () => { if (e.lifted) { this.scene.remove(o); return; } this.fx.puff(e.c, .4, 0x8a8478, .5, .5); this.fall = this.fall || []; this.fall.push({ o, t: 0, s: pick([-1, 1]) }); } }); e.sol = 1; return e;
  }
  group(n, extra = 1) { for (let r = 0; r < MH; r++) for (let c = 0; c < MW; c++) if (MAP[r][c] === '' + n) for (let i = 0; i <= extra; i++) this.after(i * rnd(1, 4) + .01, () => { let x = cx(c), z = cz(r); if (i && Math.hypot(x - this.P.x, z - this.P.z) < 14) { x = cx(14); z = cz(n > 2 ? 15 : 24); } this.soldier(x, z); }); }
  nest() { const r = MAP.findIndex(l => l.includes('N')), c = MAP[r].indexOf('N'), o = new THREE.Group(), L = []; for (let j = 0; j < 3; j++) for (let i = 0; i < 12; i++) { const a = i / 12 * 6.28 + j * .26; L.push([Bx(.95, .32, .5), pick([0x7a6d50, 0x6b6046, 0x857757]), Math.cos(a) * 1.6, .18 + j * .33, Math.sin(a) * 1.6, 0, -a + PH]); } o.add(bake(L)); const m = FIG.soldier(); o.add(m); o.position.set(cx(c), 0, cz(r)); this.scene.add(o); const e = this.add({ o: m, child: true, fixed: true, hp: 12, r: .75, pts: 250, ch: 14, up: dt => { e.c.set(o.position.x, 1.45, o.position.z); const d = e.c.distanceTo(this.P); m.rotation.y = Math.atan2(o.position.x - this.P.x, o.position.z - this.P.z); e.ft = (e.ft ?? 1) - dt; if (e.ft < 0 && d < 40) { if (this.los(e.c, this.P)) { this.shoot(e.c.clone().add(V((this.P.x - e.c.x) / d, 0, (this.P.z - e.c.z) / d)), 48, 5, 1.3, e); e.n = (e.n || 0) + 1; e.ft = e.n % 9 ? .11 : 2; } else e.ft = .5; } }, die: () => { this.fx.boom(e.c, 1); o.remove(m); } }); }
  lights() { this.beamsL = []; MAP.forEach((l, r) => [...l].forEach((k, c) => { if (k !== 'L') return; const o = bake([[Cy(.15, .5, 6, 4), 0x3a4140, 0, 3, 0], [Bx(1.6, .2, 1.6), 0x3a4140, 0, 6, 0]]); o.position.set(cx(c), 0, cz(r)); const h = new THREE.Group(); h.position.y = 6.7; h.add(bake([[Cy(.6, .5, .9, 10), 0x23282a, 0, 0, 0, PH]])); const g = new THREE.CylinderGeometry(.5, 3.4, 26, 18, 1, true); g.translate(0, -13, 0); g.rotateX(PH); const b = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xfff2c8, transparent: true, opacity: .085, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); h.add(b); const lamp = new THREE.Mesh(new THREE.CircleGeometry(.5, 14), glowMat(0xfff6da)); lamp.position.z = -.47; h.add(lamp); o.add(h); this.scene.add(o); const sp = new THREE.SpotLight(0xfff0c8, 420, 40, .16, .5, 1.3); sp.position.copy(o.position).setY(6.7); this.scene.add(sp, sp.target); const ph = c; const e = this.add({ o, child: true, fixed: true, free: true, hp: 5, r: .9, pts: 150, up: () => { e.c.set(o.position.x, 6.7, o.position.z); const a = Math.sin(this.t * .45 + ph) * 1.5 + Math.PI, d = 15 + Math.sin(this.t * .7 + ph) * 6, x = o.position.x + Math.sin(a) * -d, z = o.position.z - Math.cos(a) * d; sp.target.position.set(x, 0, z); h.rotation.order = 'YXZ'; h.rotation.y = Math.atan2(o.position.x - x, o.position.z - z); h.rotation.x = -Math.atan2(6.7, d); if (Math.hypot(this.P.x - x, this.P.z - z) < 3.2) { if (!(this.lit > 0) && this.stage < 4) { HUD.say('captain', 'You’re in the light! Shoot it out or move!', 2.6); S.tone(500, 520, .5, .1, 'square'); } this.lit = 2.5; } }, die: () => { this.fx.boom(e.c, .8); h.remove(b, lamp); this.scene.remove(sp); } }); })); }
  genE() { for (const g of this.gens) if (!g.e && !g.down) g.e = this.add({ o: g.o, child: true, fixed: true, free: true, hp: 26, r: 1.5, pts: 500, ch: 20, up: () => g.e.c.set(g.x, 1.3, g.z), die: () => this.genDown(g) }); }
  genDown(g, quiet) { g.down = true; g.li.visible = false; if (quiet) return; this.fx.boom(V(g.x, 1.5, g.z), 1.7); this.shake = .8; this.fires.push(V(g.x, 1.8, g.z)); const n = this.gens.filter(q => !q.down).length; if (n) { HUD.say('captain', n === 2 ? 'One down. Two to go!' : 'Last one, Morgan!', 2.6); this.reinforce(2); } else this.begin(4); }
  nogens() { this.gens.forEach(g => { g.down = true; g.li.visible = false; this.fires.push(V(g.x, 1.8, g.z)); }); }
  reinforce(n) { const S0 = [[9, 9], [19, 9], [4, 1], [25, 1], [9, 13], [20, 13], [12, 20], [19, 20], [9, 23], [20, 24]].map(([c, r]) => V(cx(c), 1.3, cz(r))).filter(p => p.distanceTo(this.P) > 16 && !this.los(p, this.P)).sort((a, b) => a.distanceTo(this.P) - b.distanceTo(this.P)); for (let i = 0; i < n; i++) { const p = S0[i % Math.min(3, S0.length)]; if (p) this.soldier(p.x, p.z); } }
  begin(n) {
    this.stage = n; this.cp = n; this.cpScore = this.score; const T = ['Fight off the docks', 'Push up the street', 'Take the square', 'Destroy the three generators', 'Destroy the armoured car', 'Get back to the boat']; HUD.obj(T[n]);
    if (n === 1) { this.group(2); HUD.say('zout', 'I smell oil and fear. The oil is ahead.', 3); } if (n === 2) { this.group(3); HUD.say('captain', 'Machine gun in the square! Use the crates.', 3.2); if (this.cp0 === undefined) this.cp0 = 1; }
    if (n === 3) { this.group(4); this.genE(); HUD.say('captain', 'There’s the radar. Hit the generators, the yellow panels.', 4); }
    if (n === 4) { S.mus = 1; for (let i = 0; i < 7; i++) this.after(.4 + i * .3, () => this.fx.boom(this.radar.position.clone().add(V(rnd(-3, 3), rnd(2, 12), rnd(-2, 3))), rnd(1.5, 3))); this.fallR = .001; HUD.say('captain', 'Radar’s finished! Wait, do you hear an engine?', 3.5); this.after(4, () => this.spawnCar()); }
    if (n === 5) { S.mus = 1; HUD.say('captain', 'The whole town’s awake. Back to the boat, run!', 4); this.fires.push(V(cx(12), 1, cz(17)), V(cx(20), 1, cz(12))); this.after(1, () => this.reinforce(3)); this.rT = 6; }
  }
  spawnCar() {
    const o = makeCar(), far = [[5, 3], [24, 6], [10, 11]].map(([c, r]) => V(cx(c), 0, cz(r))).sort((a, b) => b.distanceTo(this.P) - a.distanceTo(this.P))[0]; o.position.copy(far); o.scale.setScalar(1.15); this.car = o; this.fx.boom(far.clone().setY(2), 3); this.shake = .9; let bt = 2, bn = 0, ct = 5, aim = null; HUD.say('boulon', 'Armoured car. Stay behind something solid.', 3.2);
    const e = this.add({ o, fixed: true, hp: 160, r: 2, pts: 2500, ch: 30, up: dt => {
      const p = o.position, d = Math.hypot(this.P.x - p.x, this.P.z - p.z); e.c.set(p.x, 1.9, p.z); const see = this.los(V(p.x, 2.9, p.z), this.P); HUD.boss('Armoured car', e.hp / e.max);
      if (d > 13 || !see) { const t = this.toward(p); let q = Math.atan2(-t.x, -t.z) - o.rotation.y; q = Math.atan2(Math.sin(q), Math.cos(q)); o.rotation.y += clamp(q, -1.6 * dt, 1.6 * dt); if (Math.abs(q) < .9) this.move(p, t.x * 3.8, t.z * 3.8, dt, 1.2); }
      o.tur.rotation.y = Math.atan2(p.x - this.P.x, p.z - this.P.z) - o.rotation.y; const m = V(p.x, 3.1, p.z).add(V(this.P.x - p.x, 0, this.P.z - p.z).setLength(2.6));
      bt -= dt; if (bt < 0 && see) { this.shoot(m, 48, 3, 1.5, e); bt = ++bn % 7 ? .12 : 1.9; }
      ct -= dt; if (ct < 0 && see && !aim) { aim = V(this.P.x, .1, this.P.z); aim.t = 1.25; aim.m = new THREE.Mesh(new THREE.RingGeometry(2.2, 2.6, 28), glowMat(0xff3a20, .8)); aim.m.rotation.x = -PH; aim.m.position.copy(aim); this.scene.add(aim.m); S.tone(420, 900, 1.1, .1, 'square'); } if (aim && (aim.t -= dt) < 0) { this.fx.boom(aim, 1.8); this.fx.fire.add(m.x, m.y, m.z, 0, 0, 0, .15, 3, 5, 0xffd080); this.shake = Math.max(this.shake, .7); if (Math.hypot(this.P.x - aim.x, this.P.z - aim.z) < 3) this.hurt(24, p); this.scene.remove(aim.m); aim = null; ct = 4; }
      if (e.hp < 90 && Math.random() < dt * 14) { this.fx.flame(e.c, .8); this.fx.puff(e.c, 1); }
      if (e.hp < 100 && !e.rf) { e.rf = 1; this.reinforce(2); }
    }, die: () => { HUD.boss(); if (aim) this.scene.remove(aim.m); this.fires.push(o.position.clone().setY(1.8)); for (let i = 0; i < 5; i++) this.after(i * .25, () => this.fx.boom(e.c.clone().add(V(rnd(-1, 1), rnd(1), rnd(-1, 1))), 2)); this.shake = 1; this.after(1.8, () => this.begin(5)); } }); e.keep = true;
  }
  goal() { // where the yellow marker points
    if (this.stage === 5) return V(0, 1.5, cz(30.5)); if (this.stage === 4) return null; if (this.stage === 3) { const g = this.gens.filter(g => !g.down).sort((a, b) => Math.hypot(a.x - this.P.x, a.z - this.P.z) - Math.hypot(b.x - this.P.x, b.z - this.P.z))[0]; return g ? V(g.x, 3.2, g.z) : null; } const r = [22, 17, 7][this.stage]; return V(cx(this.stage === 0 ? 13 : this.stage === 1 ? 12 : 10), 1.8, cz(r));
  }
  update(dt) {
    const K = I.keys, kx = (K.KeyD ? 1 : 0) - (K.KeyA ? 1 : 0) + I.mx, kz = (K.KeyS || K.ArrowDown ? 1 : 0) - (K.KeyW || K.ArrowUp ? 1 : 0) + I.my, tn = (K.ArrowRight ? 1 : 0) - (K.ArrowLeft ? 1 : 0);
    const drag = this.target && document.body.classList.contains('touch') ? .72 : 1; this.yaw -= I.dx * drag + (tn * 2 + I.edge * 2.2) * dt; this.pitch = clamp(this.pitch - I.dy * drag, -1, 1); I.dx = I.dy = 0;
    const l = Math.max(1, Math.hypot(kx, kz)), sp = 6.4 * (this.over || this.won ? 0 : 1), sn = Math.sin(this.yaw), cs = Math.cos(this.yaw), vx = (kx * cs + kz * sn) / l * sp, vz = (kz * cs - kx * sn) / l * sp, ox = this.P.x, oz = this.P.z; this.move(this.P, vx, vz, dt, .5); this.pv.set((this.P.x - ox) / Math.max(dt, .001), 0, (this.P.z - oz) / Math.max(dt, .001)); const mv = Math.hypot(this.pv.x, this.pv.z); const pb = this.bob; this.bob += mv * dt * 1.5; if (Math.floor(pb / Math.PI) !== Math.floor(this.bob / Math.PI) && mv > 1) S.noise(.05, 500, 200, .07);
    const bk = calm ? 0 : Math.min(1, mv / 6); cam.position.set(this.P.x, 1.62 + Math.sin(this.bob * 2) * .035 * bk, this.P.z); cam.rotation.set(this.pitch, this.yaw, -kx * .012); this.jolt(); cam.updateMatrixWorld();
    if ((this.fT -= dt) < 0) { this.fT = .35; this.field(); } this.lit = Math.max(0, (this.lit || 0) - dt); this.base(dt); if (this.t - (this.lastHurt || -9) > 3.5 && !this.over) this.hp = Math.min(100, this.hp + 16 * dt);
    this.aim(); const h = Math.tan(cam.fov * Math.PI / 360), a = Math.min(cam.aspect, 1.6); this.gx = .05 + .055 * h * a; this.gy = -.07 - .055 * h; this.gun(dt, .1, 130, [V(this.gx, this.gy + .02, -.56)]); this.mz.intensity = this.kick > .7 ? 14 : 0;
    this.smg.position.set(this.gx + Math.cos(this.bob) * .006 * bk, this.gy + Math.abs(Math.sin(this.bob)) * .007 * bk + this.kick * .004, -.2 + this.kick * .022); this.smg.rotation.set(this.kick * .03, .045, 0);
    const row = this.P.z / CS; if (!this.over) { if (this.stage === 0 && row < 24) this.begin(1); else if (this.stage === 1 && row < 18.6) this.begin(2); else if (this.stage === 2 && row < 9) this.begin(3); }
    if (this.stage === 5 && !this.won) { if ((this.rT -= dt) < 0) { this.rT = 7; if (this.en.filter(e => e.sol).length < 5) this.reinforce(2); } if (row > 29.8) { HUD.say('captain', 'Everyone aboard! Morgan, you did it.', 4); this.win(2.5); } }
    for (const m of this.mates) { // allies flank the player and pick off what they can see
      const p = m.o.position, tx = this.P.x + m.x * cs + m.z * sn, tz = this.P.z + m.z * cs - m.x * sn, ok = !this.block(tx, tz) && this.los(V(tx, 1.5, tz), this.P), gx = ok ? tx : this.P.x + (p.x - this.P.x) * .4, gz = ok ? tz : this.P.z + (p.z - this.P.z) * .4; let dx = gx - p.x, dz = gz - p.z, d = Math.hypot(dx, dz); const far = p.distanceTo(this.P) > 9 || !this.los(V(p.x, 1.5, p.z), this.P); if (far) { const t = this.toward(p); dx = t.x; dz = t.z; d = 3; const q = Math.hypot(dx, dz) || 1; dx = dx / q * 3; dz = dz / q * 3; }
      const s = d > .7 ? Math.min(7.5, d * 2.6) : 0; if (s) this.move(p, dx / d * s, dz / d * s, dt, .4); if (p.distanceTo(this.P) > 34 || this.block(p.x, p.z)) p.set(this.P.x + sn * .8, 0, this.P.z + cs * .8); m.w += s * dt * 2.4; walk(m.o, m.w, s > .6 ? 1 : 0); let ry = s > 2 ? Math.atan2(-dx, -dz) : this.yaw; if (m.look > 0) { m.look -= dt; ry = m.ry; } let q = ry - m.o.rotation.y; m.o.rotation.y += Math.atan2(Math.sin(q), Math.cos(q)) * Math.min(1, dt * 8);
      if ((m.t -= dt) < 0) { m.t = rnd(1.1, 2.2); const f = V(p.x, 1.3, p.z), e = this.en.find(e => e.sol && !e.dead && e.c.distanceTo(f) < 26 && this.los(f, e.c)); if (e) { m.look = .7; m.ry = Math.atan2(p.x - e.c.x, p.z - e.c.z); const n = m.k === 'captain' ? 3 : 1; for (let i = 0; i < n; i++) this.after(i * .12, () => { const s0 = V(p.x, m.k === 'zout' ? 1 : 1.4, p.z); this.tr.fire(s0, e.c.clone().add(V(rnd(-.7, .7), rnd(-.4, .4), rnd(-.7, .7))).sub(s0).normalize().multiplyScalar(90), false, m.k === 'captain' ? .7 : 1.5, .6, m.k === 'zout' ? 0x9cffb0 : m.k === 'boulon' ? 0x8fd0ff : 0xffe9a0); S.foe(.7); }); } }
    }
    for (const f of this.fall || []) { f.t += dt; const u = Math.min(1, f.t / .45); f.o.rotation.x = u * u * 1.5 * f.s; f.o.position.y = f.t > 1.4 ? -(f.t - 1.4) * .5 : f.s < 0 ? u * .1 : u * .14; if (f.t > 2.6) { f.d = 1; this.scene.remove(f.o); } } if (this.fall) this.fall = this.fall.filter(f => !f.d);
    if (this.fallR) { this.fallR = Math.min(1.35, this.fallR + this.fallR * dt * 1.6 + dt * .05); this.radar.children[0].rotation.z = 0; this.dish.rotation.z = this.fallR; this.dish.position.set(-this.fallR * 4, 10.5 - this.fallR * 5, 0); if (Math.random() < dt * 14) { this.fx.flame(this.radar.position.clone().setY(3.4), 2.2); this.fx.puff(this.radar.position.clone().setY(5), 2.6, 0x191614, .8, 2.5); } } else this.dish.rotation.y += dt * .7;
    const F = this.fires.slice().sort((a, b) => a.distanceToSquared(this.P) - b.distanceToSquared(this.P)); this.pts.forEach((l, i) => { const f = F[i]; l.visible = true; if (f) { l.position.copy(f).setY(2.4); l.intensity = 40 + Math.sin(this.t * 13 + i * 2) * 7 + rnd(-5, 5); if (Math.random() < dt * 22 && f.distanceTo(this.P) < 60) { this.fx.flame(f, .55); if (Math.random() < .3) this.fx.puff(f.clone().setY(2.6), .8, 0x1c1916, .55, 2.6); } } else l.intensity = 0; });
    if (Math.random() < dt * 5) this.fx.fire.add(this.P.x + rnd(-14, 14), rnd(0, 6), this.P.z + rnd(-16, 6), rnd(-1, 1), rnd(.4, 1.6), rnd(-1, 1), 2.5, .06, .03, 0xff8a40, 1);
    this.sea.material.uniforms.t.value = this.t;
    this.tr.up(dt, b => { if (b.foe) { if (segD2(b.o, b.p, V(this.P.x, 1.4, this.P.z)) < .3) { this.hurt(b.dmg, b.src); return true; } } else if (this.strike(b)) return true; const n = 3; for (let i = 1; i <= n; i++) { const x = lerp(b.o.x, b.p.x, i / n), y = lerp(b.o.y, b.p.y, i / n), z = lerp(b.o.z, b.p.z, i / n); if (y < 0 || this.opaque(x, y, z)) { const q = V(x, Math.max(y, .05), z).addScaledVector(b.v, -.004); this.fx.spark(q, 2, .2); if (Math.random() < .5) this.fx.puff(q, .18, 0x9a9484, .5, .4); return true; } } return false; }); this.fx.up(dt);
  }
}
