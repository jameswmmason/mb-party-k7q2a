// Low-poly models, all facing -Z, each baked into one mesh. Portraits are SVG.
const FLAT = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
const Bx = (w, h, d) => new THREE.BoxGeometry(w, h, d), Cy = (a, b, h, n = 10) => new THREE.CylinderGeometry(a, b, h, n), Sp = (r, a = 10, b = 7) => new THREE.SphereGeometry(r, a, b), Co = (r, h, n = 8) => new THREE.ConeGeometry(r, h, n);
// part: [geometry, colour, x,y,z, rx,ry,rz, sx,sy,sz]
function bake(parts, mat = FLAT) {
  const P = [], C = [], U = [], c = new THREE.Color(), m = new THREE.Matrix4(), q = new THREE.Quaternion();
  for (const [g0, col, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1] of parts) {
    const g = g0.index ? g0.toNonIndexed() : g0.clone(); m.compose(V(x, y, z), q.setFromEuler(new THREE.Euler(rx, ry, rz)), V(sx, sy, sz)); g.applyMatrix4(m); c.set(col);
    const a = g.attributes.position; for (let i = 0; i < a.count; i++) { P.push(a.getX(i), a.getY(i), a.getZ(i)); C.push(c.r, c.g, c.b); } if (g.attributes.uv) U.push(...g.attributes.uv.array); else for (let i = 0; i < a.count; i++) U.push(0, 0);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.computeVertexNormals();
  return new THREE.Mesh(g, mat);
}
const cache = {}, once = (k, f) => { const m = cache[k] || (cache[k] = f()); return m.clone(); };
const glowMat = (c, o = 1) => new THREE.MeshBasicMaterial({ color: c, transparent: o < 1, opacity: o, fog: false, depthWrite: o >= 1, side: THREE.DoubleSide });
const PH = Math.PI / 2;
function wing(span, chord, thick) { const s = new THREE.Shape(); s.moveTo(0, -chord * .5); s.lineTo(span * .42, -chord * .36); s.quadraticCurveTo(span * .52, -chord * .2, span * .5, chord * .05); s.lineTo(span * .4, chord * .32); s.lineTo(0, chord * .5); s.lineTo(-span * .4, chord * .32); s.lineTo(-span * .5, chord * .05); s.quadraticCurveTo(-span * .52, -chord * .2, -span * .42, -chord * .36); const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false, curveSegments: 4 }); g.rotateX(PH); return g; }
function planeMesh(k) {
  return once('pl' + k, () => {
    const fr = k === 'fr', a = fr ? 0x5d7380 : 0x4a4f49, b = fr ? 0x7d6a4c : 0x33383a, nose = fr ? 0x2b4a72 : 0xd8a52a, L = [];
    L.push([Cy(.75, .95, 2.4, 10), a, 0, 0, -2.6, PH], [Cy(.95, .85, 3, 10), b, 0, 0, .1, PH], [Cy(.85, .25, 5, 10), a, 0, .05, 4.1, PH], [Co(.55, 1, 10), nose, 0, 0, -4.3, -PH], [Cy(.76, .8, .5, 10), nose, 0, 0, -3.6, PH]);
    L.push([wing(12, 2.4, .22), a, 0, -.35, -.3], [wing(4.6, 1.3, .14), a, 0, .3, 6], [Bx(.14, 1.9, 1.3), fr ? 0x2b4a72 : a, 0, 1.1, 6.1, -.25], [Sp(.62, 8, 6), 0x9fc0c4, 0, .85, .2, 0, 0, 0, .9, .9, 2], [Bx(.7, .4, 1.5), 0x23282a, 0, -1, 1.2]);
    if (fr) { for (const x of [-4, 4]) for (const [r, c, h] of [[.95, 0xc83a2e, 0], [.68, 0xf0ead8, .03], [.36, 0x2b4a92, .06]]) L.push([Cy(r, r, .05, 16), c, x, -.3 + h, -.3], [Cy(r, r, .05, 16), c, x, -.62 - h, -.3]); L.push([Bx(.17, 1.5, .3), 0xf0ead8, 0, 1.15, 6.5], [Bx(.17, 1.4, .3), 0xc83a2e, 0, 1.15, 6.85]); }
    else for (const x of [-5, 5]) L.push([Bx(1.1, .28, 1.6), 0xd8a52a, x, -.45, -.3]);
    return bake(L);
  });
}
function propDisc(r) { return new THREE.Mesh(new THREE.CircleGeometry(r, 20), glowMat(0xc8c4b0, .14)); }
function makePlane(k, s = 1) { const g = new THREE.Group(); g.add(planeMesh(k)); const p = propDisc(1.9); p.position.z = -4.5; g.add(p); g.scale.setScalar(s); return g; }
function makeBomber(big) {
  const g = new THREE.Group(), n = big ? 2 : 1, L = [], a = 0x4d534c, b = 0x353a3a, r = big ? 2.6 : 1.5, len = big ? 34 : 15, sp = big ? 62 : 26;
  L.push([Cy(r, r, len * .55, 12), a, 0, 0, -len * .1, PH], [Cy(r, r * .3, len * .45, 12), b, 0, .1, len * .4, PH], [Sp(r, 12, 8), 0x8fa9a8, 0, 0, -len * .375, 0, 0, 0, 1, 1, 1.4], [wing(sp, big ? 8 : 4.6, big ? .8 : .45), a, 0, .3, -len * .08], [wing(sp * .36, big ? 4.5 : 2.6, .35), b, 0, .8, len * .55]);
  for (const x of [-1, 1]) L.push([Bx(.35, big ? 5 : 2.8, big ? 4 : 2.2), a, x * sp * .17, big ? 2 : 1.4, len * .56], [Bx(sp * .08, .1, big ? 3 : 2), 0xd8a52a, x * sp * .4, .5, -len * .06]);
  for (let i = 1; i <= n; i++) for (const x of [-1, 1]) L.push([Cy(big ? 1.3 : .95, big ? 1 : .7, big ? 7 : 4, 10), b, x * sp * (big ? .12 + .14 * (i - 1) : .2), 0, -len * .08 - (big ? 3 : 1.6), PH]);
  for (let i = 0; i < 6; i++) L.push([Bx(r * 2.02, .3, .15), 0x23282a, 0, .4, -len * .28 + i * len * .08]);
  L.push([Sp(r * .55, 8, 6), 0x9fc0c4, 0, r * .95, len * .06], [Sp(r * .5, 8, 6), 0x9fc0c4, 0, .35, len * .62]);
  g.add(bake(L)); for (let i = 1; i <= n; i++) for (const x of [-1, 1]) { const p = propDisc(big ? 3.6 : 2.4); p.position.set(x * sp * (big ? .12 + .14 * (i - 1) : .2), 0, -len * .08 - (big ? 6.8 : 3.8)); g.add(p); }
  return g;
}
function makeSaucer() { // Zout and Boulon's battered ship
  const g = new THREE.Group(); g.add(bake([[Cy(2, 4.6, .9, 14), 0x5b6d68, 0, .3, 0], [Cy(4.6, 2.2, .9, 14), 0x36433f, 0, -.6, 0], [Sp(1.7, 12, 6), 0x86a89a, 0, .8, 0, 0, 0, 0, 1, .8, 1], [Bx(1.6, .2, 1.3), 0x7a5a3a, 2.4, .62, .6, 0, .4, -.33], [Bx(1.2, .2, 1), 0x8b8f86, -2.3, .66, -.9, 0, .2, .33]]));
  for (let i = 0; i < 7; i++) { const l = new THREE.Mesh(Sp(.28, 6, 5), glowMat(0xa9f0b4)); l.position.set(Math.cos(i / 7 * 6.28) * 4.2, -.2, Math.sin(i / 7 * 6.28) * 4.2); g.add(l); } return g;
}
function makeChute() { return once('chute', () => bake([[new THREE.SphereGeometry(3, 10, 4, 0, 6.3, 0, 1.3), 0xd9d3c0, 0, 5, 0], [Cy(.04, .04, 5, 3), 0xaaa390, -1.2, 3.4, 0, 0, 0, .45], [Cy(.04, .04, 5, 3), 0xaaa390, 1.2, 3.4, 0, 0, 0, -.45], [Bx(.6, 1.1, .4), 0x3a3f3a, 0, .8, 0], [Sp(.3, 6, 5), 0xc99a78, 0, 1.6, 0], [Bx(.5, .8, .35), 0x3a3f3a, 0, 0, .15, .3]])); }
function hull(l, w, h, col) { const s = new THREE.Shape(); s.moveTo(-w / 2, l / 2); s.lineTo(w / 2, l / 2); s.lineTo(w / 2, -l * .18); s.quadraticCurveTo(w * .42, -l * .4, 0, -l / 2); s.quadraticCurveTo(-w * .42, -l * .4, -w / 2, -l * .18); const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 5 }); g.rotateX(PH); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = -p.getY(i) / h; p.setX(i, p.getX(i) * (1 - k * .35)); p.setZ(i, p.getZ(i) * (1 - k * .08)); } return [g, col]; }
function makeTorpBoat() { return once('tb', () => bake([[...hull(24, 6, 3.4, 0x444b48), 0, 2.2, 0], [Bx(3.6, 2.4, 6), 0x5b625c, 0, 3.4, 1], [Bx(3.8, .8, .2), 0xd8a52a, 0, 3.9, -2.1], [Cy(.8, .9, 1.4, 8), 0x2f3535, 0, 2.9, -5.5], [Cy(.14, .14, 3.4, 6), 0x1b1f1f, 0, 3.4, -7.4, PH - .15], [Cy(.45, .45, 6, 8), 0x2f3535, -2.4, 2.8, 2, PH], [Cy(.45, .45, 6, 8), 0x2f3535, 2.4, 2.8, 2, PH], [Cy(.08, .1, 6, 5), 0x1b1f1f, 0, 6.6, 2]])); }
function makeMine() { return once('mine', () => { const L = [[Sp(1.7, 10, 8), 0x2a2622]]; for (let i = 0; i < 12; i++) { const a = V(rnd(-1, 1), rnd(-.2, 1), rnd(-1, 1)).normalize(); L.push([Cy(.16, .2, .8, 5), 0xc8412c, a.x * 1.9, a.y * 1.9, a.z * 1.9, Math.acos(a.y), Math.atan2(a.x, a.z), 0]); } return bake(L); }); }
function makeBattleship() {
  const L = [[...hull(210, 26, 14, 0x3d4544), 0, 9, 0], [Bx(20, 6, 70), 0x545c57, 0, 12, 6], [Bx(14, 9, 34), 0x5f6760, 0, 19, 0], [Bx(9, 14, 12), 0x545c57, 0, 28, -9], [Bx(13, 3, 9), 0x2f3535, 0, 34, -10], [Cy(3, 3.4, 15, 10), 0x2f3535, 0, 29, 8], [Cy(3, 3.4, 13, 10), 0x2f3535, 0, 28, 19], [Cy(.4, .7, 26, 6), 0x23282a, 0, 46, -8], [Bx(12, .4, .4), 0x23282a, 0, 50, -8]];
  for (let i = 0; i < 12; i++) L.push([Bx(.4, 1, 1.4), 0xe0b060, 13.1 - 26.2 * (i % 2), 4.5, -50 + i * 9]); return bake(L);
}
function makeTurret(s = 1) { const g = bake([[Cy(6, 6.6, 3, 10), 0x3a4140, 0, 1, 0], [Bx(11, 4.6, 11), 0x687069, 0, 4.4, 1], [Bx(10, 2.4, 3), 0x545c57, 0, 4, -5.6, .4], [Cy(.65, .8, 15, 8), 0x23282a, -2.4, 5, -12, PH - .08], [Cy(.65, .8, 15, 8), 0x23282a, 2.4, 5, -12, PH - .08]]); g.scale.setScalar(s); return g; }

// ---------- people and aliens ----------
function makeFigure(o) {
  const g = new THREE.Group(), leg = c => { const m = bake([[Bx(.2, .5, .22), c, 0, -.25, 0], [Bx(.19, .42, .2), o.boot || 0x1f1b18, 0, -.66, 0], [Bx(.2, .12, .34), o.boot || 0x1f1b18, 0, -.86, -.06]]); return m; };
  g.lL = leg(o.trs); g.lR = leg(o.trs); g.lL.position.set(-.13, .92, 0); g.lR.position.set(.13, .92, 0);
  const L = [[Bx(.52, .62, .3), o.coat, 0, 1.24, 0], [Bx(.56, .26, .34), o.coat, 0, .9, 0], [Bx(.54, .07, .34), 0x3a2a1c, 0, 1.0, 0], [Bx(.14, .1, .14), o.skin, 0, 1.6, 0], [Bx(.27, .3, .28), o.skin, 0, 1.78, 0], [Bx(.05, .06, .05), o.skin, 0, 1.76, -.16], [Bx(.05, .035, .02), 0x15110e, -.07, 1.81, -.145], [Bx(.05, .035, .02), 0x15110e, .07, 1.81, -.145]];
  if (o.helmet) L.push([new THREE.SphereGeometry(.235, 10, 5, 0, 6.3, 0, 1.6), o.helmet, 0, 1.84, .01, 0, 0, 0, 1, 1, 1.1], [Cy(.25, .28, .05, 10), o.helmet, 0, 1.84, .01]);
  if (o.hair) L.push([Bx(.31, .12, .32), o.hair, 0, 1.94, .01], [Bx(.31, .24, .1), o.hair, 0, 1.83, .12], [Bx(.04, .16, .2), o.hair, -.15, 1.85, .04], [Bx(.04, .16, .2), o.hair, .15, 1.85, .04], [Bx(.2, .06, .06), o.hair, -.04, 1.92, -.15, 0, 0, .15]);
  if (o.cap) L.push([Cy(.22, .18, .1, 10), o.cap, 0, 2.0, 0], [Bx(.24, .03, .12), 0x15110e, 0, 1.95, -.2], [Cy(.185, .185, .05, 10), 0xc9a13b, 0, 1.96, 0]);
  if (o.scarf) L.push([Bx(.36, .12, .36), o.scarf, 0, 1.56, 0], [Bx(.12, .4, .06), o.scarf, .1, 1.36, -.18]);
  if (o.collar) L.push([Bx(.4, .12, .36), o.collar, 0, 1.54, .02]);
  g.body = bake(L); g.add(g.body, g.lL, g.lR);
  const arms = [[Bx(.15, .15, .42), o.coat, -.28, 1.38, -.18, 0, -.35, 0], [Bx(.15, .15, .42), o.coat, .28, 1.32, -.16, 0, .2, 0], [Bx(.1, .1, .12), o.skin, -.13, 1.36, -.42], [Bx(.1, .1, .12), o.skin, .22, 1.3, -.36]];
  if (o.gun) arms.push([Bx(.07, .1, .75), 0x2a2320, .1, 1.38, -.5], [Bx(.03, .03, .4), 0x15110e, .1, 1.41, -1], [Bx(.05, .16, .08), 0x15110e, .1, 1.27, -.5]);
  g.arms = bake(arms); g.add(g.arms); g.scale.setScalar(o.s || 1); return g;
}
const FIG = {
  morgan: () => makeFigure({ coat: 0x6b4a2e, trs: 0x3b4650, skin: 0xe3b18f, hair: 0x5f4029, scarf: 0xefe6d2, collar: 0xb79a6b, s: .9, gun: true }),
  captain: (gun = true) => makeFigure({ coat: 0x23364a, trs: 0x1d2730, skin: 0xe6b796, hair: 0xd9b566, cap: 0x23364a, collar: 0x1a2836, gun }),
  soldier: () => makeFigure({ coat: pick([0x5c6458, 0x525a52, 0x666a5a]), trs: 0x434a44, skin: 0xc99a78, helmet: 0x3c433e, gun: true, s: 1.04 })
};
function makeZout() {
  const g = new THREE.Group(), s = 0x8fa897; g.body = bake([[Cy(.12, .2, .5, 7), 0x3d3a33, 0, .78, 0], [Bx(.3, .2, .26), 0x5a4a35, 0, .8, 0], [Sp(.3, 10, 8), s, 0, 1.3, 0, 0, 0, 0, 1, 1.1, .95], [Sp(.12, 8, 6), 0x080a0a, -.13, 1.28, -.22, 0, 0, -.5, .8, 1.25, .5], [Sp(.12, 8, 6), 0x080a0a, .13, 1.28, -.22, 0, 0, .5, .8, 1.25, .5], [Cy(.02, .03, .35, 4), s, -.12, 1.72, 0, 0, 0, .3], [Cy(.02, .03, .35, 4), s, .12, 1.72, 0, 0, 0, -.3], [Bx(.1, .12, .02), 0x6d8474, .15, 1.45, -.25, 0, 0, .7], [Cy(.035, .035, .5, 5), s, -.26, .8, -.12, .7, 0, -.4], [Cy(.035, .035, .5, 5), s, .26, .8, -.12, .7, 0, .4]]);
  const e = new THREE.Mesh(Sp(.07, 6, 5), glowMat(0xa9f0b4)); e.position.set(0, .86, -.17); g.add(e, g.body);
  g.lL = bake([[Cy(.04, .05, .52, 5), s, 0, -.26, 0]]); g.lR = g.lL.clone(); g.lL.position.set(-.09, .54, 0); g.lR.position.set(.09, .54, 0); g.add(g.lL, g.lR); return g;
}
function makeBoulon() {
  const g = new THREE.Group(), s = 0x566a78, p = 0x4a443c; g.body = bake([[Bx(1.2, 1, .75), s, 0, 1.75, 0], [Bx(.9, .5, .6), s, 0, 1.1, 0], [Bx(1.3, .4, .85), p, 0, 2.12, .02], [Bx(.5, .7, .1), p, 0, 1.6, -.4], [Sp(.27, 8, 7), s, 0, 2.5, -.12], [Bx(.12, .5, .05), 0x8597a2, .35, 1.75, -.39, 0, 0, .5], [Bx(.36, 1.1, .4), s, -.8, 1.5, -.05, 0, 0, -.12], [Bx(.36, 1.1, .4), s, .8, 1.5, -.05, 0, 0, .12], [Bx(.46, .5, .5), p, -.88, .95, -.08], [Bx(.46, .5, .5), p, .88, .95, -.08]]);
  g.add(g.body); for (const [x, y] of [[-.11, 2.55], [.11, 2.55], [0, 2.63], [0, 2.47]]) { const e = new THREE.Mesh(Sp(.04, 6, 5), glowMat(0x8fd0ff)); e.position.set(x, y, -.37); g.add(e); }
  g.lL = bake([[Bx(.38, .85, .42), s, 0, -.42, 0], [Bx(.46, .2, .6), p, 0, -.8, -.06]]); g.lR = g.lL.clone(); g.lL.position.set(-.28, .9, 0); g.lR.position.set(.28, .9, 0); g.add(g.lL, g.lR); return g;
}
FIG.zout = makeZout; FIG.boulon = makeBoulon;
const walk = (g, t, k) => { g.lL.rotation.x = Math.sin(t) * .7 * k; g.lR.rotation.x = -Math.sin(t) * .7 * k; };
function makeCar() { const g = new THREE.Group(), L = [[Bx(2.5, 1, 5), 0x4a5148, 0, 1.2, 0], [Bx(2.2, .8, 3.2), 0x5a6156, 0, 2, .4], [Bx(2.3, .7, 1.2), 0x5a6156, 0, 1.6, -2.2, .5], [Bx(1.4, .16, .05), 0x101212, 0, 2.15, -1.25]]; for (const x of [-1.25, 1.25]) for (const z of [-1.7, 0, 1.7]) L.push([Cy(.62, .62, .4, 10), 0x1a1a18, x, .62, z, 0, 0, PH]); g.add(bake(L)); g.tur = bake([[Cy(.9, 1.05, .8, 8), 0x687060, 0, 0, 0], [Cy(.11, .13, 2.4, 6), 0x1a1a18, 0, .05, -1.8, PH]]); g.tur.position.set(0, 2.8, .4); g.add(g.tur); return g; }

// ---------- first-person kit ----------
function makeCockpit() {
  const g = new THREE.Group(), d = 0x1b2122, L = [[Bx(3.4, .7, .3), d, 0, -.36, 0], [Bx(3.4, .05, .34), 0x3a2f26, 0, 0, .02], [Bx(.7, .12, .2), 0x2a3133, 0, .03, 0]];
  const gauges = [-.74, -.5, -.26, 0, .26, .5, .74]; for (const x of gauges) L.push([Cy(.095, .095, .03, 16), 0x5a5448, x, -.15, .16, PH], [Cy(.08, .08, .035, 16), 0x0c0f0f, x, -.15, .165, PH], [Bx(.008, .06, .01), 0xefe6d2, x + .012, -.13, .187, 0, 0, rnd(-1, 1)]);
  g.dash = bake(L); g.add(g.dash);
  g.fr = bake([[Bx(.07, 2.6, .07), d, -1, .2, 0, 0, 0, .22], [Bx(.07, 2.6, .07), d, 1, .2, 0, 0, 0, -.22], [Bx(1.6, .06, .07), d, 0, .97, 0]]); g.add(g.fr);
  g.sight = new THREE.Group(); const ring = new THREE.Mesh(new THREE.RingGeometry(.07, .073, 32), glowMat(0xffb060, .6)); g.sight.add(ring, bake([[Bx(.005, .2, .005), d, -.075, -.14, 0], [Bx(.005, .2, .005), d, .075, -.14, 0], [Bx(.1, .035, .03), d, 0, -.22, 0]])); g.add(g.sight);
  g.nose = bake([[Cy(.62, .8, 3, 12), 0x4b6070, 0, 0, 0, PH], [Bx(.2, .1, 2.6), 0x34464f, 0, .7, 0]]); g.add(g.nose); g.prop = propDisc(2); g.prop.position.z = -4.6; g.add(g.prop);
  g.fit = (th, as) => { g.dash.position.set(0, -.9 * th * .62, -.9); g.fr.position.set(0, 0, -.95); g.fr.scale.set(Math.max(.5, th * as * .84), th, 1); g.sight.position.set(0, 0, -.62); g.nose.position.set(0, -.62 - th * 1.5, -3.2); g.prop.position.y = -.5 - th * 1.5; }; return g;
}
function makeDeckGun() {
  const g = new THREE.Group(), d = 0x23292a, L = []; for (const x of [-.17, .17]) L.push([Cy(.032, .04, 1.7, 8), d, x, 0, -1.1, PH], [Cy(.055, .05, .16, 8), 0x101414, x, 0, -1.95, PH], [Bx(.13, .17, .6), 0x3a4242, x, 0, -.1]);
  for (const x of [-1, 1]) L.push([Bx(.3, .3, .03), 0x566063, x * .42, -.2, -.62, 0, -x * .22, 0], [Bx(.3, .02, .04), 0x7d8582, x * .42, -.045, -.62, 0, -x * .22, 0]); L.push([Bx(.6, .1, .2), d, 0, -.13, -.2], [Cy(.07, .1, .8, 8), d, 0, -.55, -.2]); g.add(bake(L));
  const r = new THREE.Mesh(new THREE.RingGeometry(.085, .092, 28), glowMat(0x15191a)); r.position.set(0, .23, -.7); g.add(r, bake([[Cy(.006, .006, .16, 4), d, 0, .1, -.7]])); return g;
}
function makeSMG() { const s = 0x6b4a2e; return bake([[Bx(.075, .1, .55), 0x262b2c, 0, 0, -.3], [Cy(.022, .022, .4, 8), 0x15191a, 0, .02, -.75, PH], [Cy(.034, .034, .22, 8), 0x343b3c, 0, .02, -.68, PH], [Bx(.05, .26, .08), 0x15191a, 0, -.16, -.42, .12], [Bx(.06, .15, .07), 0x59402a, 0, -.11, -.1, -.3], [Bx(.065, .1, .3), 0x59402a, 0, -.04, .12, -.1], [Bx(.02, .05, .02), 0x15191a, 0, .08, -.52], [Bx(.11, .1, .14), 0xe3b18f, 0, -.09, -.1], [Bx(.13, .13, .5), s, .06, -.15, .2, -.25, .18], [Bx(.11, .1, .13), 0xe3b18f, -.03, -.09, -.56], [Bx(.13, .13, .6), s, -.17, -.2, -.22, -.25, -.55]]); }

// ---------- portraits ----------
const human = (skin, hair, coat, x) => `<rect width="80" height="80" fill="#33464b"/><path d="M8 80q4-24 32-24t32 24z" fill="${coat}"/><path d="M32 48h16v14q-8 6-16 0z" fill="${skin}"/><path d="M23 30q0-16 17-16t17 16v10q-2 18-17 18T23 40z" fill="${skin}"/><path d="M40 14q17 0 17 16v10q-2 18-17 18 8-20 0-44z" fill="#0002"/>${hair}<path d="M29 34h8M43 34h8" stroke="#3a2718" stroke-width="2.4"/><circle cx="33" cy="39" r="2.2" fill="#1a1410"/><circle cx="47" cy="39" r="2.2" fill="#1a1410"/><path d="M40 40l-2 7h3" stroke="#0004" stroke-width="1.6" fill="none"/><path d="M35 52h10" stroke="#8a4a3a" stroke-width="2.2"/>${x}`;
const FACE = {
  morgan: human('#e3b18f', '<path d="M20 34q-2-24 20-25 22 1 20 25l-4-9q-6-2-10-6-10 6-20 6z" fill="#5f4029"/>', '#6b4a2e', '<path d="M22 62l18 8 18-8-4-6H26z" fill="#efe6d2"/>'),
  captain: human('#e6b796', '<path d="M20 44q-3-20 4-24h32q7 4 4 24l-4-14H24z" fill="#d9b566"/><path d="M17 20q4-14 23-14t23 14l-6 5H23z" fill="#23364a"/><path d="M22 24h36l2 5q-20-5-40 0z" fill="#11161a"/><circle cx="40" cy="15" r="3.6" fill="#d8ae45"/>', '#23364a', '<path d="M26 60l14 12 14-12" stroke="#d8ae45" stroke-width="2.5" fill="none"/>'),
  zout: `<rect width="80" height="80" fill="#22362f"/><path d="M28 80q0-18 12-18t12 18z" fill="#4a4335"/><path d="M28 18L22 4M52 18L58 4" stroke="#8fa897" stroke-width="3"/><path d="M14 34q0-22 26-22t26 22q0 18-26 34Q14 52 14 34z" fill="#8fa897"/><path d="M40 12q26 0 26 22 0 18-26 34z" fill="#0002"/><ellipse cx="28" cy="38" rx="8" ry="12" transform="rotate(-24 28 38)" fill="#070909"/><ellipse cx="52" cy="38" rx="8" ry="12" transform="rotate(24 52 38)" fill="#070909"/><circle cx="26" cy="33" r="2" fill="#a9f0b4"/><circle cx="50" cy="33" r="2" fill="#a9f0b4"/><path d="M36 58h8" stroke="#3b4a40" stroke-width="2"/><path d="M50 18l8 10" stroke="#5f7566" stroke-width="2.5"/>`,
  boulon: `<rect width="80" height="80" fill="#1e2d38"/><path d="M0 80V56q14-12 40-12t40 12v24z" fill="#4a443c"/><path d="M22 34q0-20 18-20t18 20v12q-4 12-18 12T22 46z" fill="#566a78"/><path d="M40 14q18 0 18 20v12q-4 12-18 12z" fill="#0002"/><g fill="#8fd0ff"><circle cx="32" cy="34" r="3.4"/><circle cx="48" cy="34" r="3.4"/><circle cx="40" cy="27" r="2.6"/><circle cx="40" cy="41" r="2.6"/></g><path d="M32 51h16" stroke="#2f3d47" stroke-width="3"/><path d="M50 20l-6 24" stroke="#8597a2" stroke-width="2.4"/><path d="M8 62h12M60 62h12" stroke="#6d6558" stroke-width="4"/>`
};
const NAME = { morgan: 'Morgan', captain: 'Captain', zout: 'Zout', boulon: 'Boulon' };
const face = k => `<svg viewBox="0 0 80 80" aria-hidden="true">${FACE[k]}</svg>`;
