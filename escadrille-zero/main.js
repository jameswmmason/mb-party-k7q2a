// Menu, HUD, cards and the main loop.
const HUD = {
  q: [], cur: null,
  say(who, text, dur = 3) { this.q.push({ who, text, dur }); if (this.q.length > 3) this.q.shift(); },
  obj(t) { $('obj').textContent = t; },
  boss(n, f) { const b = $('boss'); b.hidden = n === undefined; if (n) { b.children[0].textContent = n; b.querySelector('i').style.transform = `scaleX(${clamp(f, 0, 1)})`; } },
  hurt() { this.h = .6; }, hit() { this.ht = .06; }, flash(v) { this.f = calm ? v * .3 : v; },
  reset() { this.q = []; this.cur = null; this.h = this.f = this.ht = 0; this.boss(); $('radio').style.opacity = 0; },
  up(dt, g) {
    if (this.cur) { if ((this.cur.dur -= dt) <= 0) { this.cur = null; $('radio').style.opacity = 0; } }
    if (!this.cur && this.q.length) { const c = this.cur = this.q.shift(); $('radio').innerHTML = `${face(c.who)}<div><b>${NAME[c.who]}</b>${c.text}</div>`; $('radio').style.opacity = 1; S.radio(); }
    this.h = Math.max(0, (this.h || 0) - dt * 2.2); this.f = Math.max(0, (this.f || 0) - dt * 1.4); this.ht = Math.max(0, (this.ht || 0) - dt);
    $('hurt').style.opacity = this.h; $('flash').style.opacity = this.f; $('shd').style.opacity = g.shield > 0 ? (g.shield < 1.5 && g.t % .3 < .15 ? .3 : 1) : 0;
    $('score').textContent = g.score.toLocaleString('en-GB'); const H = $('hp'); H.querySelector('span').textContent = ['Aircraft', 'Boat', 'Morgan', 'Morgan'][g.id] + ' ' + Math.ceil(g.hp); const hi = H.querySelector('i'); hi.style.transform = `scaleX(${g.hp / 100})`; hi.style.background = g.hp < 30 ? 'var(--red)' : 'var(--bone)';
    for (const [id, v] of [['pz', g.cz], ['pb', g.shield > 0 ? g.shield / 7 * 100 : g.cb]]) { $(id).style.setProperty('--p', v); $(id).classList.toggle('rdy', v >= 100); }
    const W = innerWidth, Hh = innerHeight, r = $('ret'); r.className = (g.target ? 'on' : '') + (this.ht > 0 ? ' hit' : '');
    const proj = c => { const v = c.clone().applyMatrix4(cam.matrixWorldInverse), b = v.z > -.1, p = v.clone().applyMatrix4(cam.projectionMatrix); return { x: (p.x * .5 + .5) * W, y: (-p.y * .5 + .5) * Hh, b, vx: v.x, vy: v.y, z: -v.z }; };
    const lk = $('lock'); if (g.target) { const p = proj(g.target.c), s = clamp(g.target.r * 1.5 / p.z / Math.tan(cam.fov * Math.PI / 360) * Hh, 22, Hh * .6); lk.style.display = 'block'; lk.style.width = lk.style.height = s + 'px'; lk.style.transform = `translate(${p.x - s / 2}px,${p.y - s / 2}px)`; lk.className = ''; lk.textContent = ''; } else if (g.arm) { const p = proj(g.arm.c); lk.style.display = 'block'; lk.style.width = '190px'; lk.style.height = '54px'; lk.className = 'no'; lk.textContent = g.arm.why; lk.style.transform = `translate(${clamp(p.x - 95, 6, W - 196)}px,${p.y + 34}px)`; } else lk.style.display = 'none';
    const A = $('arrs'); while (A.children.length < 6) { const d = document.createElement('div'); d.className = 'arr'; A.append(d); } let k = 0;
    const edge = p => { let a = Math.atan2(-p.vy, p.vx); if (Math.abs(p.vx) + Math.abs(p.vy) < .01) a = PH; const m = Math.min(W, Hh) * .5 - 46; return { a, x: W / 2 + Math.cos(a) * Math.min(m * 1.5, W / 2 - 30), y: Hh / 2 + Math.sin(a) * m * .8 }; };
    for (const e of g.en) { if (k > 5) break; if (e.dead || e.locked || (g.id === 2 && !(g.t - (e.shot ?? -9) < 1.4))) continue; const p = proj(e.c); if (!p.b && p.x > 0 && p.x < W && p.y > 0 && p.y < Hh) continue; const q = edge(p); A.children[k].style.cssText = `display:block;transform:translate(${q.x}px,${q.y}px) rotate(${q.a + PH}rad)`; k++; } for (; k < 6; k++) A.children[k].style.display = 'none';
    const w = $('way'), go = g.goal && !g.won && g.goal(); if (go) { const p = proj(go); let x = p.x, y = p.y; if (p.b || x < 30 || x > W - 30 || y < 120 || y > Hh - 110) { const q = edge(p); x = clamp(q.x, 30, W - 30); y = clamp(q.y, 130, Hh - 120); } w.style.display = 'block'; w.textContent = Math.round(Math.hypot(go.x - g.P.x, go.z - g.P.z)) + ' m'; w.style.transform = `translate(${x}px,${y}px) translateX(-50%)`; } else w.style.display = 'none';
    const C = g.id === 0 ? g.hp : 100; document.querySelectorAll('.cr').forEach((c, i) => c.style.opacity = C < [75, 50, 28][i] ? .75 : 0); document.querySelectorAll('.oil').forEach((c, i) => c.style.opacity = C < [60, 40, 25][i % 3] ? .72 : 0);
  }
};
{ // cracked glass and oil, drawn once
  const crack = (x, y, n) => { let d = ''; for (let i = 0; i < n; i++) { let a = i / n * 6.28 + rnd(.4), px = x, py = y; d += `M${x} ${y}`; for (let j = 0; j < 4; j++) { a += rnd(-.35, .35); px += Math.cos(a) * rnd(2, 6); py += Math.sin(a) * rnd(3, 8); d += `L${px.toFixed(1)} ${py.toFixed(1)}`; } } return `<path class="cr" d="${d}" fill="none" stroke="#eef6f2" stroke-width="1.6" vector-effect="non-scaling-stroke"/>`; };
  let o = ''; for (let i = 0; i < 12; i++) { const x = rnd() < .5 ? rnd(3, 28) : rnd(72, 97), y = rnd(8, 62), r = rnd(.6, 2.4); o += `<path class="oil" d="M${x} ${y}m-${r} 0a${r} ${r * 1.6} 0 1 1 ${r * 2} 0q-${r * .4} ${r * 5} -${r} ${rnd(5, 16)}q-${r * .5} -${r * 4} -${r} -${rnd(4, 9)}z"/>`; }
  $('crack').innerHTML = crack(16, 30, 9) + crack(86, 22, 10) + crack(74, 62, 8) + o;
}

const BED = [[.2, .16, 0], [.13, .1, .28], [0, .05, .05], [0, .35, 0]];
const save = (() => { let d = { best: [0, 0, 0], mute: false }; try { d = { ...d, ...JSON.parse(localStorage.getItem('escadrille-zero') || '{}') }; } catch (_) {} for (let i = 0; i < 4; i++) d.best[i] = d.best[i] || 0; return { d, put() { try { localStorage.setItem('escadrille-zero', JSON.stringify(d)); } catch (_) {} } }; })();
const LV = [['The Channel sky', 'Fly the Dewoitine. Bring down the Colossus.', SkyLevel], ['The crossing', 'Man the deck gun. Sink the battleship.', SeaLevel], ['The raid', 'On foot by night. Cut the radar and get out.', RaidLevel], ['The drop', 'Jump out of a plane. Steal back a spaceship.', DropLevel]];

let ren; try { ren = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' }); } catch (e) { $('load').textContent = 'This browser can’t show 3D graphics. Try another browser or device.'; throw e; } let pr = Math.min(devicePixelRatio || 1, 1.75);
const Main = {
  g: null, state: 'menu', scene: null, clock: 0, played: 0,
  menuScene(end) { // the four of them on the quay
    const p = end ? { top: 0x31434a, mid: 0xa07a5c, fog: 0xe2a56e, glow: 0xffd08a } : { top: 0x141f24, mid: 0x5a4a46, fog: 0xa8644a, glow: 0xff9a58 }, s = new THREE.Scene(), sun = V(-.3, .1, -1); s.fog = new THREE.Fog(rgb(raw(p.fog)), 60, 700); const sk = makeSky({ ...p, sun }), sea = makeSea({ ...p, sun, sea: 0x0d2024, far: 700 }, .5); sea.position.y = -2.4; s.add(sk, sea, new THREE.HemisphereLight(0xc4b0a0, 0x3a4246, end ? 2.4 : 1.9)); const d = new THREE.DirectionalLight(0xffc090, 2.4); d.position.set(-.9, .9, 1.3); s.add(d);
    const L = [[Bx(40, 2, 9), 0x6b655a, 0, -1, -1]]; for (let i = 0; i < 14; i++) L.push([Bx(2.7, .06, 8.6), pick([0x7a7366, 0x6f695d, 0x837b6c]), -18.5 + i * 2.84, .02, -1]); L.push([Bx(1.6, 1.2, 1.4), 0x7a6240, 3.6, .6, -1.6, 0, .3], [Bx(1.2, .9, 1.1), 0x665034, 3.4, 1.6, -1.6, 0, .7], [Cy(.4, .4, 1.1, 10), 0x3d4a4e, -3.6, .55, -1.2], [Cy(.4, .4, 1.1, 10), 0x5a3a30, -4.3, .55, -.8]); s.add(bake(L));
    const cast = [['boulon', -2.35, -.7, .25], ['captain', .95, -.2, -.18], ['morgan', -.35, .7, .05], ['zout', 1.95, .6, -.35]].map(([k, x, z, r]) => { const f = FIG[k](); f.position.set(x, 0, z); f.rotation.y = Math.PI + r; s.add(f); return f; });
    const pl = [0, 1, 2].map(() => { const o = makePlane('fr', 1.2); s.add(o); return o; }), fx = new FX(s); fx.up(.01); return { s, sk, sea, cast, pl, fx, end, t: 0 };
  },
  menuUp(dt) {
    const m = this.m; m.t += dt; const wide = cam.aspect > 1, z = wide ? 6.3 : 9.4; cam.position.set(calm ? 0 : Math.sin(m.t * .15) * .7, 1.5, z); cam.rotation.set(wide ? -.07 : -.03, calm ? 0 : Math.sin(m.t * .15) * .1, 0); m.sk.position.copy(cam.position); m.sk.material.uniforms.t.value = m.sea.material.uniforms.t.value = m.t; m.cast.forEach((c, i) => { c.body.scale.y = 1 + Math.sin(m.t * 1.6 + i) * .006; });
    m.pl.forEach((p, i) => { const u = (m.t * .06 + .2) % 1; p.position.set(-190 + u * 380 - i * 13, 44 + i * 5 + u * 9, -120 - i * 12); p.rotation.set(0, -PH, .12); }); if (Math.random() < dt * 9) { m.fx.smk.add(-120, -2, -260, 2, 13, 0, 6, 9, 40, 0x1a1614, .8); m.fx.flame(V(-120, 0, -260), 7); m.fx.smk.add(90, -2, -330, 2, 12, 0, 6, 8, 36, 0x1f1a17, .7); m.fx.flame(V(90, 0, -330), 6); } m.fx.up(dt);
  },
  menu() {
    this.clear(); this.state = 'menu'; this.m = this.menuScene(); this.scene = this.m.s; $('menu').hidden = false; $('card').hidden = true; $('hud').hidden = true; I.on = false; S.mus = .4; S.bed(0, .05, .12);
    $('lv').innerHTML = LV.map((l, i) => `<button data-l="${i}"><b>${l[0]}</b><span>${l[1]}${save.d.best[i] ? ' Best ' + save.d.best[i].toLocaleString('en-GB') + '.' : ''}</span></button>`).join('');
  },
  clear() { if (this.g) { this.g.dispose(); if (this.g.mz) cam.remove(this.g.mz); this.g = null; } if (cam.parent) cam.parent.remove(cam); HUD.reset(); clearInput(); },
  start(i, cp = 0, score = 0) {
    S.init(); this.clear(); $('menu').hidden = true; $('card').hidden = true; $('card').className = 'screen'; $('hud').hidden = false; I.on = true; I.split = i === 2; if (!cp) this.played = 0; S.mus = .6;
    this.g = new LV[i][2](cp, score); this.lv = i; this.scene = this.g.scene; this.state = 'play'; size(); S.bed(...(this.g.bed || BED[i])); if (!document.body.classList.contains('touch')) lockMouse();
  },
  card(html, cls = '') { const c = $('card'); c.className = 'screen ' + cls; c.innerHTML = html; c.hidden = false; I.on = false; clearInput(); try { document.exitPointerLock(); } catch (_) {} const b = c.querySelector('button'); if (b) b.focus({ preventScroll: true }); },
  pause() { if (this.state !== 'play' || this.g.over) return; this.state = 'pause'; S.bed(0, 0, 0); S.mus = 0; this.card(`<h2>Paused</h2><div class="row"><button class="big" data-a="resume">Resume</button><button class="alt" data-a="mute">Sound ${save.d.mute ? 'on' : 'off'}</button><button class="alt" data-a="menu">Quit to menu</button></div>`); },
  resume() { this.state = 'play'; $('card').hidden = true; I.on = true; const i = this.lv; S.mus = .7; S.bed(...(this.g.bed || BED[i])); if (!document.body.classList.contains('touch')) lockMouse(); },
  lose() { S.mus = 0; S.bed(0, .04, 0); setTimeout(() => { if (!this.g || !this.g.over) return; this.state = 'lost'; $('hud').hidden = true; this.card(`<h2>Radio silence</h2><p>${['Your plane is out of the fight.', 'The boat can’t go on.', 'You’re pinned down.', 'You’ve been driven off course.'][this.lv]} Pick it up from the last checkpoint.</p><div class="row"><button class="big" data-a="retry">Try again</button><button class="alt" data-a="menu">Menu</button></div>`, 'black'); }, 250); },
  win() {
    const g = this.g, i = this.lv, acc = g.shots ? Math.min(100, Math.round(g.hits / (g.shots * (i < 2 ? 2 : 1)) * 100)) : 0, tot = g.score + acc * 10, best = tot > save.d.best[i]; if (best) { save.d.best[i] = tot; save.put(); } this.state = 'won'; $('hud').hidden = true; S.mus = .4; S.bed(0, .05, .1);
    const st = `<div class="stats"><div><b>${tot.toLocaleString('en-GB')}</b>${best ? 'New best' : 'Score'}</div><div><b>${acc}%</b>Accuracy</div><div><b>${Math.floor(this.played / 60)}:${String(Math.floor(this.played % 60)).padStart(2, '0')}</b>Time</div></div>`;
    if (i < 3) this.card(`<h2>${['The sky is yours', 'France, dead ahead', 'The radar is dark'][i]}</h2>${st}<div class="row"><button class="big" data-a="next">Next: ${LV[i + 1][0]}</button><button class="alt" data-a="menu">Menu</button></div>`);
    else { this.clear(); this.m = this.menuScene(true); this.scene = this.m.s; this.state = 'end'; size(); this.card(`<div><h2>Mission complete</h2><p>The aliens have their ship back, and nobody can agree who gets to drive. By morning, all of France has heard of Morgan and Escadrille Zéro.</p></div><div>${st}<div class="row"><button class="big" data-a="menu">Back to base</button></div></div>`, 'end'); }
  },
  step(dt) { if (this.state === 'menu' || this.state === 'end') this.menuUp(dt); else if (this.g && this.state === 'play') { this.played += dt; this.g.update(dt); if (this.g) HUD.up(dt, this.g); } },
  draw() { if (this.scene) ren.render(this.scene, cam); }
};
function size() {
  const w = innerWidth, h = innerHeight; ren.setPixelRatio(pr); ren.setSize(w, h, false); cam.aspect = w / h; const base = Main.g && Main.g.id >= 2 ? 68 : 60, hm = Math.tan((Main.g ? 27 : 21) * Math.PI / 180);
  cam.fov = w >= h ? base : clamp(2 * Math.atan(hm / cam.aspect) * 180 / Math.PI, base, 88); cam.updateProjectionMatrix(); const th = Math.tan(cam.fov * Math.PI / 360), sc = h * pr / (2 * th);
  if (Main.scene) Main.scene.traverse(o => { if (o.isPoints) o.material.uniforms.sc.value = sc; }); if (Main.g && Main.g.view.fit) Main.g.view.fit(th, cam.aspect);
}
addEventListener('resize', size);
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; if (b.dataset.l) return Main.start(+b.dataset.l); const a = b.dataset.a, g = Main.g; if (a === 'menu') { Main.menu(); size(); }
  if (a === 'retry') Main.start(Main.lv, g.cp, g.cpScore || 0); if (a === 'next') Main.start(Main.lv + 1); if (a === 'resume') Main.resume(); if (a === 'mute') { save.d.mute = !save.d.mute; S.setMute(save.d.mute); save.put(); b.textContent = 'Sound ' + (save.d.mute ? 'on' : 'off'); }
});
$('pz').addEventListener('pointerdown', () => Main.g && Main.g.zout()); $('pb').addEventListener('pointerdown', () => Main.g && Main.g.boulon()); $('pause').addEventListener('click', () => Main.pause());
addEventListener('gamekey', e => { if (e.detail === 'Escape' || e.detail === 'KeyP') { if (Main.state === 'pause') Main.resume(); else Main.pause(); } });
document.addEventListener('pointerlockchange', () => { const was = I.locked; I.locked = !!document.pointerLockElement; if (was && !I.locked && Main.state === 'play') Main.pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) Main.pause(); });
S.mute = save.d.mute; $('load').remove(); Main.menu(); size();
{ // loop, dropping resolution if the device struggles
  let last = performance.now(), slow = 0, n = 0; const loop = now => { requestAnimationFrame(loop); if (window.HOLD) { last = now; return; } const ms = now - last; last = now; Main.step(clamp(ms / 1000, .001, .045)); Main.draw(); if (ms < 200) { slow += ms; if (++n >= 90) { if (slow / n > 25 && pr > .8 && Main.state === 'play') { pr = Math.max(.8, pr * .82); size(); } slow = n = 0; } } }; requestAnimationFrame(loop);
}
