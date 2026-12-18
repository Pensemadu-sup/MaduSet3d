import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { MODULE, COLORS, BASE_COLOR, FRACTIONS, ENGRAVING } from './config.js';
import { engraveArea, layoutText, measureMm, lumaOf } from './engrave.js';
import { loadModuleGeo, loadBase, loadPieceGeo } from './data.js';
import { layoutModule } from './compat.js';

const SEL = new THREE.Color('#7B75B1');
const TOP_Y = 27.5;
const MOD_Y = 6.45 + MODULE.h / 2;
const ease = (t) => 1 - Math.pow(1 - t, 3);

export class Viewer {
  constructor(el, { catalog, onPick }) {
    this.el = el; this.catalog = catalog; this.onPick = onPick;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    el.appendChild(this.renderer.domElement);
    this.renderer.domElement.style.touchAction = 'none';

    this.scene = new THREE.Scene();
    const pm = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    this.camera = new THREE.PerspectiveCamera(32, 1, 1, 6000);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true; this.controls.dampingFactor = 0.08;
    this.controls.maxPolarAngle = Math.PI * 0.495;
    this.controls.screenSpacePanning = true;
    this.controls.addEventListener('start', () => { this.tween = null; this.zoomGoal = null; });
    this.controls.zoomSpeed = 0.5;   // pinça no toque: mais lenta que o padrão
    this.zoomGoal = null;
    // Roda do mouse / trackpad: zoom proporcional e suavizado (distância-alvo que a câmera persegue no loop)
    el.addEventListener('wheel', (e) => {
      e.preventDefault(); e.stopPropagation(); if (!this.baseN) return;
      const k = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1;
      const dy = Math.max(-80, Math.min(80, e.deltaY * k)) * (e.ctrlKey ? 2.5 : 1);
      const cur = this.camera.position.distanceTo(this.controls.target);
      this.zoomGoal = Math.min(this.controls.maxDistance, Math.max(this.controls.minDistance, (this.zoomGoal ?? cur) * Math.exp(dy * 0.0009)));
      this.tween = null;
    }, { passive: false, capture: true });

    const key = new THREE.DirectionalLight('#fff4e6', 2.2);
    key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.6;
    this.key = key; this.scene.add(key, key.target);
    this.scene.add(new THREE.HemisphereLight('#ffffff', '#d9cfc7', 0.55));
    const fill = new THREE.DirectionalLight('#dfe6ff', 0.6); fill.position.set(-400, 300, -300); this.scene.add(fill);

    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.ShadowMaterial({ opacity: 0.2 }));
    this.ground.rotation.x = -Math.PI / 2; this.ground.position.y = 3.45; this.ground.receiveShadow = true;
    this.scene.add(this.ground);

    this.root = new THREE.Group(); this.scene.add(this.root);
    this.matCache = new Map(); this.texCache = new Map();
    this.baseMat = new THREE.MeshStandardMaterial({ color: BASE_COLOR, roughness: 0.6, metalness: 0 });
    this.pieces = new Map();     // "mod:slot" -> Mesh
    this.pickers = [];           // caixas invisíveis, uma por módulo
    this.ghosts = new THREE.Group(); this.root.add(this.ghosts);
    this.outline = null; this.baseN = null; this.bounds = { w: 300, d: 200, cx: 0, cz: 0 };

    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(el); this.resize();
    this.bindPointer();
    this.loop = this.loop.bind(this); this.clock = new THREE.Clock(); requestAnimationFrame(this.loop);
  }

  resize() {
    const w = this.el.clientWidth || 300, h = this.el.clientHeight || 300;
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = '100%'; this.renderer.domElement.style.height = '100%';
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    if (this.baseN && !this.userMoved) this.setView(this.currentView || 'persp', false);
  }

  /* ---------- base ---------- */
  async setBase(n) {
    if (this.baseN === n) return;
    const [base, modGeo] = await Promise.all([loadBase(n), this.modGeo ? this.modGeo : (this.modGeo = loadModuleGeo())]);
    const mg = await modGeo;
    const prev = this.baseN; this.clearAll(true);
    this.baseN = n; this.layout = base.centers;
    if (base.fusedGeo) {
      const m = new THREE.Mesh(base.fusedGeo, this.baseMat); m.castShadow = m.receiveShadow = true; this.root.add(m);
    } else {
      const plate = new THREE.Mesh(base.plateGeo, this.baseMat); plate.castShadow = plate.receiveShadow = true; this.root.add(plate);
      for (const [x, z] of base.centers) {
        const m = new THREE.Mesh(mg, this.baseMat); m.position.set(x, 0, z); m.castShadow = m.receiveShadow = true; this.root.add(m);
      }
    }
    const inv = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
    base.centers.forEach(([x, z], i) => {
      const p = new THREE.Mesh(new THREE.BoxGeometry(MODULE.outerW, MODULE.h, MODULE.outerD), inv);
      p.position.set(x, MOD_Y, z); p.userData.mod = i; this.root.add(p); this.pickers.push(p);
    });
    const xs = base.centers.map((c) => c[0]), zs = base.centers.map((c) => c[1]);
    const w = Math.max(...xs) - Math.min(...xs) + MODULE.outerW, d = Math.max(...zs) - Math.min(...zs) + MODULE.outerD;
    this.bounds = { w, d, cx: (Math.max(...xs) + Math.min(...xs)) / 2, cz: (Math.max(...zs) + Math.min(...zs)) / 2 };
    const r = Math.max(w, d) * 0.75;
    Object.assign(this.key.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 10, far: 2500 });
    this.key.shadow.camera.updateProjectionMatrix();
    this.key.position.set(this.bounds.cx - r * 0.6, 900, this.bounds.cz + r * 0.9); this.key.target.position.set(this.bounds.cx, 0, this.bounds.cz);
    this.controls.minDistance = r * 0.5; this.controls.maxDistance = r * 6;
    if (prev) { this.setView(this.currentView || 'persp', true, true); }   // expansão: câmera acompanha com suavidade
    else { this.userMoved = false; this.setView('persp', false); }
  }
  /** Base em formato livre (ex.: L): `cells` = [coluna, fileira] de cada módulo. Usa as placas de 1 a 4 módulos, fileira por fileira. */
  async setCells(cells) {
    const key = `cells:${JSON.stringify(cells)}`; if (this.baseN === key) return;
    const PX = 72.4, PZ = 193.12, rows = new Map(), chunks = [];
    cells.forEach(([c, r]) => { if (!rows.has(r)) rows.set(r, []); rows.get(r).push(c); });
    for (const [r, cs] of rows) {
      cs.sort((a, b) => a - b);
      for (let i = 0; i < cs.length;) { let j = i; while (j + 1 < cs.length && cs[j + 1] === cs[j] + 1) j++;
        let left = j - i + 1, c = cs[i]; while (left > 0) { const k = Math.min(left, 4); chunks.push({ n: k, c0: c, r }); c += k; left -= k; } i = j + 1; }
    }
    const need = [...new Set(chunks.map((x) => x.n))];
    const [mg, ...loaded] = await Promise.all([this.modGeo ? this.modGeo : (this.modGeo = loadModuleGeo()), ...need.map((n) => loadBase(n))]);
    const byN = new Map(need.map((n, i) => [n, loaded[i]]));
    const prev = this.baseN; this.clearAll(true);
    this.baseN = key; const centers = cells.map(([c, r]) => [c * PX, r * PZ]); this.layout = centers;
    for (const ch of chunks) {
      const plate = new THREE.Mesh(byN.get(ch.n).plateGeo, this.baseMat); plate.position.set((ch.c0 + (ch.n - 1) / 2) * PX, 0, ch.r * PZ);
      plate.castShadow = plate.receiveShadow = true; this.root.add(plate);
    }
    for (const [x, z] of centers) { const m = new THREE.Mesh(mg, this.baseMat); m.position.set(x, 0, z); m.castShadow = m.receiveShadow = true; this.root.add(m); }
    const inv = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
    centers.forEach(([x, z], i) => {
      const p = new THREE.Mesh(new THREE.BoxGeometry(MODULE.outerW, MODULE.h, MODULE.outerD), inv);
      p.position.set(x, MOD_Y, z); p.userData.mod = i; this.root.add(p); this.pickers.push(p);
    });
    const xs = centers.map((c) => c[0]), zs = centers.map((c) => c[1]);
    const w = Math.max(...xs) - Math.min(...xs) + MODULE.outerW, d = Math.max(...zs) - Math.min(...zs) + MODULE.outerD;
    this.bounds = { w, d, cx: (Math.max(...xs) + Math.min(...xs)) / 2, cz: (Math.max(...zs) + Math.min(...zs)) / 2 };
    const r = Math.max(w, d) * 0.75;
    Object.assign(this.key.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 10, far: 2500 });
    this.key.shadow.camera.updateProjectionMatrix();
    this.key.position.set(this.bounds.cx - r * 0.6, 900, this.bounds.cz + r * 0.9); this.key.target.position.set(this.bounds.cx, 0, this.bounds.cz);
    this.controls.minDistance = r * 0.5; this.controls.maxDistance = r * 6;
    if (prev) { this.setView(this.currentView || 'persp', true, true); } else { this.userMoved = false; this.setView('persp', false); }
  }
  clearAll(keepPieces = false) {
    const keep = new Set([this.ghosts, ...(keepPieces ? this.pieces.values() : [])]);
    for (const c of [...this.root.children]) if (!keep.has(c)) this.root.remove(c);
    if (!keepPieces) this.pieces.clear();
    this.pickers = []; this.clearGhosts(); this.engrave = null; this.outline = null;
  }

  /* ---------- peças ---------- */
  colorMat(colorId, selected) {
    const k = colorId + (selected ? ':s' : '');
    if (this.matCache.has(k)) return this.matCache.get(k);
    const c = COLORS.find((x) => x.id === colorId) || COLORS[0];
    const m = new THREE.MeshStandardMaterial({ color: c.hex, roughness: 0.42, metalness: 0, envMapIntensity: 0.8 });
    if (c.stripe) m.map = this.stripeTex(c);
    if (selected) { m.emissive = SEL.clone(); m.emissiveIntensity = 0.38; }
    this.matCache.set(k, m); return m;
  }
  stripeTex(c) {
    if (this.texCache.has(c.id)) return this.texCache.get(c.id);
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d');
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 128, 128);          // cor base vem do material (hex)
    g.strokeStyle = c.stripe; g.lineWidth = 9; g.globalAlpha = 0.9;
    for (let i = -128; i < 256; i += 32) { g.beginPath(); g.moveTo(i, 128); g.lineTo(i + 128, 0); g.stroke(); }
    const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    this.texCache.set(c.id, t); return t;
  }
  /** Sincroniza o estado (módulos/slots/cores/seleção) com a cena. */
  async sync(state) {
    if (!this.baseN) return;
    const want = new Map();
    state.modules.forEach((m, mi) => m.slots.forEach((id, si) => { if (id) want.set(`${mi}:${si}`, { id, color: m.colors[si], mi, si, frac: m.frac, text: m.texts?.[si] || '' }); }));
    for (const [k, mesh] of this.pieces) {
      const w = want.get(k);
      if (!w || mesh.userData.id !== w.id) { this.root.remove(mesh); this.pieces.delete(k); }
    }
    const jobs = [];
    for (const [k, w] of want) {
      let mesh = this.pieces.get(k);
      if (!mesh) {
        jobs.push(loadPieceGeo(w.id).then((geo) => {
          if (this.pieces.has(k)) return;
          const m = new THREE.Mesh(geo, this.colorMat(w.color, false));
          m.castShadow = m.receiveShadow = true; m.userData = { id: w.id, mod: w.mi, slot: w.si, born: performance.now() };
          const [cx, cz] = this.layout[w.mi]; const off = layoutModule(state.modules[w.mi], this.catalog).offs[w.si] ?? 0; m.position.set(cx, 0, cz + off);
          m.userData.tx = m.position.x; m.userData.tz = m.position.z;
          this.root.add(m); this.pieces.set(k, m); this.paint(m, w, state);
        }));
      } else this.paint(mesh, w, state);
    }
    await Promise.all(jobs);
    const lays = state.modules.map((mm) => layoutModule(mm, this.catalog));
    for (const [k, m] of this.pieces) { // reposiciona (a base pode ter mudado de layout) e repinta
      const w = want.get(k); if (!w) continue;
      const [cx, cz] = this.layout[w.mi]; m.userData.tx = cx; m.userData.tz = cz + (lays[w.mi].offs[w.si] ?? 0);
      this.paint(m, w, state);
    }
    this.updateSelection(state);
  }
  paint(mesh, w, state) {
    const s = state.selection; const sel = s && s.mod === w.mi && s.slot === w.si;
    mesh.material = this.colorMat(w.color, sel);
    this.applyText(mesh, w);
  }

  /* ---------- seleção e guias ---------- */
  clearGhosts() { while (this.ghosts.children.length) { const c = this.ghosts.children.pop(); c.geometry.dispose(); } }
  updateSelection(state) {
    const s = state.selection; this.clearGhosts();
    if (this.outline) { this.root.remove(this.outline); this.outline.geometry.dispose(); this.outline = null; }
    if (!s || !this.layout) return;
    const [cx, cz] = this.layout[s.mod];
    const eg = new THREE.EdgesGeometry(new THREE.BoxGeometry(MODULE.outerW + 0.8, MODULE.h + 0.8, MODULE.outerD + 0.8));
    this.outline = new THREE.LineSegments(eg, new THREE.LineBasicMaterial({ color: SEL, transparent: true, opacity: 0.95 }));
    this.outline.position.set(cx, MOD_Y, cz); this.root.add(this.outline);
    const lay = layoutModule(state.modules[s.mod], this.catalog);
    const minD = Math.min(...Object.values(FRACTIONS).map((f) => f.depth));
    if (lay.to - lay.from >= minD - 0.1) {   // guia pontilhada do espaço livre do módulo
      const hw = 69.41 / 2 - 0.6, hd = (lay.to - lay.from) / 2 - 0.6;
      const pts = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd], [-hw, -hd]].map(([x, z]) => new THREE.Vector3(x, 0, z));
      const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineDashedMaterial({ color: SEL, dashSize: 3, gapSize: 2.2 }));
      l.computeLineDistances(); l.position.set(cx, TOP_Y - 3, cz + (lay.from + lay.to) / 2); this.ghosts.add(l);
    }
  }

  /* ---------- gravação (texto na faixa superior de cada peça, vista de cima) ---------- */
  invalidateText(state) { this.fontRev = (this.fontRev || 0) + 1; return this.sync(state); }
  applyText(mesh, w) {
    const key = `${(w.text || '').trim()}|${w.color}|${this.fontRev || 0}`;
    if (mesh.userData.txtKey === key) return; mesh.userData.txtKey = key;
    if (mesh.userData.txt) { const o = mesh.userData.txt; mesh.remove(o); o.geometry.dispose(); o.material.map?.dispose(); o.material.dispose(); mesh.userData.txt = null; }
    const p = this.catalog[w.id], area = engraveArea(p), L = area && layoutText(w.text, area, measureMm); if (!L) return;
    const PX = 28, cw = Math.round(area.w * PX), ch = Math.round(area.h * PX), cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
    const g = cv.getContext('2d'), c = COLORS.find((x) => x.id === w.color) || COLORS[0];
    g.font = `700 ${L.fs * PX}px Poppins, system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = lumaOf(c.hex) < 0.5 ? 'rgba(255,255,255,0.93)' : 'rgba(35,30,36,0.88)';
    const lh = L.fs * ENGRAVING.lineGap * PX, y0 = ch / 2 - ((L.lines.length - 1) * lh) / 2;
    L.lines.forEach((s, i) => g.fillText(s, cw / 2, y0 + i * lh + L.fs * PX * 0.04));
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(area.w, area.h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    plane.rotation.x = -Math.PI / 2; plane.position.set(0, mesh.geometry.boundingBox.max.y + 0.05, area.cz); plane.raycast = () => {};
    mesh.add(plane); mesh.userData.txt = plane;
  }

  /* ---------- câmera ---------- */
  setView(name, animate = true, refit = false) {
    this.currentView = name; this.zoomGoal = null; const b = this.bounds; const fov = this.camera.fov * Math.PI / 180;
    const r = Math.hypot(b.w, b.d) / 2;
    const hfov = 2 * Math.atan(Math.tan(fov / 2) * this.camera.aspect);
    const dist = (r * 1.12) / Math.tan(Math.min(fov, hfov) / 2);
    const dirs = { persp: [0.62, 0.78, 1.0], top: [0, 1, 0.02], front: [0, 0.16, 1], side: [1, 0.16, 0] };
    const v = new THREE.Vector3(...dirs[name]).normalize().multiplyScalar(name === 'top' ? dist * 0.92 : name === 'front' ? dist * 0.78 : dist * (name === 'persp' ? 0.86 : 0.78));
    const target = new THREE.Vector3(b.cx, 15, b.cz);
    const toPos = target.clone().add(v);
    if (!animate) { this.camera.position.copy(toPos); this.controls.target.copy(target); this.camera.lookAt(target); this.controls.update(); this.tween = null; return; }
    this.tween = { t0: performance.now(), dur: 650, fromP: this.camera.position.clone(), toP: toPos, fromT: this.controls.target.clone(), toT: target };
  }
  /* ---------- modo mesa (Mover módulos): módulos soltos, cada um com posição própria ---------- */
  async enterMesa(mods) {
    const [b1, mg] = await Promise.all([loadBase(1), this.modGeo ? this.modGeo : (this.modGeo = loadModuleGeo())]);
    this.clearAll(false); this.baseN = 'mesa'; this.userMoved = false;
    this.mesa = { mods, groups: new Map(), mg, plateGeo: b1.plateGeo, decor: new THREE.Group(), labelTex: new Map() };
    this.root.add(this.mesa.decor);
    const xs = mods.map((m) => m.x), zs = mods.map((m) => m.z);   // bounds com folga para "brincar" em volta
    const px = MODULE.outerW * 2, pz = MODULE.outerD * 0.95;
    const w = Math.max(...xs) - Math.min(...xs) + MODULE.outerW + 2 * px, d = Math.max(...zs) - Math.min(...zs) + MODULE.outerD + 2 * pz;
    this.bounds = { w, d, cx: (Math.max(...xs) + Math.min(...xs)) / 2, cz: (Math.max(...zs) + Math.min(...zs)) / 2 };
    const r = Math.max(w, d) * 0.75;
    Object.assign(this.key.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 10, far: 2500 });
    this.key.shadow.camera.updateProjectionMatrix();
    this.key.position.set(this.bounds.cx - r * 0.6, 900, this.bounds.cz + r * 0.9); this.key.target.position.set(this.bounds.cx, 0, this.bounds.cz);
    this.controls.minDistance = r * 0.3; this.controls.maxDistance = r * 6;
    this.controls.enableRotate = false; this.controls.mouseButtons.LEFT = null;   // botão esquerdo é do modo mover (nem girar nem mover a câmera com Ctrl)
    this.setView('top', true);
  }
  /** Posiciona/cria os módulos da mesa, desenha as peças e os destaques. view: { selected:Set, labels:[{text,x,z}], ghosts:[{x,z}], instant } */
  async setMesa(mods, view = {}) {
    const M = this.mesa; if (!M) return; M.mods = mods;
    const alive = new Set(mods.map((m) => m.id));
    for (const [id, g] of M.groups) if (!alive.has(id)) { this.root.remove(g); M.groups.delete(id); }
    this.mesaInv = this.mesaInv || new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
    mods.forEach((m, i) => {
      let g = M.groups.get(m.id);
      if (!g) {
        g = new THREE.Group();
        const plate = new THREE.Mesh(M.plateGeo, this.baseMat), mod = new THREE.Mesh(M.mg, this.baseMat);
        plate.castShadow = plate.receiveShadow = mod.castShadow = mod.receiveShadow = true;
        const pk = new THREE.Mesh(new THREE.BoxGeometry(MODULE.outerW, MODULE.h, MODULE.outerD), this.mesaInv); pk.position.y = MOD_Y;
        g.add(plate, mod, pk); g.userData.picker = pk; this.root.add(g); M.groups.set(m.id, g);
      }
      g.position.set(m.x, 0, m.z); g.userData.picker.userData.mod = i;
    });
    this.pickers = mods.map((m) => M.groups.get(m.id).userData.picker);
    this.layout = mods.map((m) => [m.x, m.z]);
    await this.sync({ modules: mods.map((m) => m.data), selection: null });
    if (view.instant) for (const pc of this.pieces.values()) { pc.position.x = pc.userData.tx; pc.position.z = pc.userData.tz; }
    this.mesaDecor(mods, view);
  }
  mesaDecor(mods, view) {
    const M = this.mesa, d = M.decor, byId = new Map(mods.map((m) => [m.id, m]));
    for (const c of [...d.children]) { d.remove(c); if (!c.isSprite) c.geometry.dispose(); c.material.dispose(); }
    for (const id of view.selected || []) {
      const m = byId.get(id); if (!m) continue;
      const l = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(MODULE.outerW + 1.6, MODULE.h + 1.6, MODULE.outerD + 1.6)), new THREE.LineBasicMaterial({ color: SEL }));
      l.position.set(m.x, MOD_Y, m.z); d.add(l);
    }
    for (const g of view.ghosts || []) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(MODULE.outerW, MODULE.h, MODULE.outerD), new THREE.MeshBasicMaterial({ color: SEL, transparent: true, opacity: 0.28, depthWrite: false }));
      b.position.set(g.x, MOD_Y, g.z); d.add(b);
    }
    M.handleSprites = []; M.handles = view.handles || [];
    if (M.handles.length && !M.plusTex) {
      const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d');
      g.fillStyle = '#7B75B1'; g.beginPath(); g.arc(32, 32, 28, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#fff'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(32, 18); g.lineTo(32, 46); g.moveTo(18, 32); g.lineTo(46, 32); g.stroke();
      M.plusTex = new THREE.CanvasTexture(cv); M.plusTex.colorSpace = THREE.SRGBColorSpace;
    }
    M.handles.forEach((h, i) => {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: M.plusTex, depthTest: false, toneMapped: false, transparent: true, opacity: 0.92 }));
      sp.scale.set(46, 46, 1); sp.position.set(h.x, TOP_Y + 2, h.z); sp.renderOrder = 11; sp.userData.handle = i; d.add(sp); M.handleSprites.push(sp);
    });
    for (const lb of view.labels || []) {
      let tex = M.labelTex.get(lb.text);
      if (!tex) {
        const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const g = cv.getContext('2d');
        g.fillStyle = '#1E1B1F'; g.beginPath(); g.roundRect(4, 4, 248, 56, 28); g.fill();
        g.fillStyle = '#fff'; g.font = '700 34px Poppins, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(lb.text, 128, 34);
        tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; M.labelTex.set(lb.text, tex);
      }
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, toneMapped: false }));
      sp.scale.set(100, 25, 1); sp.position.set(lb.x, TOP_Y + 4, lb.z); sp.renderOrder = 10; d.add(sp);
    }
  }
  /** Índice do botão "+" sob o ponteiro (ou null). */
  pickHandle(e) {
    if (!this.mesa?.handleSprites?.length) return null;
    const r = this.renderer.domElement.getBoundingClientRect();
    const rc = new THREE.Raycaster(); rc.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), this.camera);
    const h = rc.intersectObjects(this.mesa.handleSprites, false)[0];
    return h ? h.object.userData.handle : null;
  }
  exitMesa() {
    this.clearAll(false); this.mesa = null; this.baseN = null; this.pickers = []; this.controls.enableRotate = true; this.controls.mouseButtons.LEFT = THREE.MOUSE.ROTATE;
  }
  /** id do módulo da mesa sob o ponteiro (ou null). */
  pickMod(e) {
    if (!this.mesa) return null;
    const r = this.renderer.domElement.getBoundingClientRect();
    const rc = new THREE.Raycaster(); rc.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), this.camera);
    const h = rc.intersectObjects(this.pickers, false)[0];
    return h ? this.mesa.mods[h.object.userData.mod]?.id ?? null : null;
  }
  /** Ponto do plano dos módulos (y = meia altura) sob o ponteiro, em mm. */
  groundPoint(e) {
    const r = this.renderer.domElement.getBoundingClientRect();
    const rc = new THREE.Raycaster(); rc.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), this.camera);
    const p = new THREE.Vector3(); return rc.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -MOD_Y), p) ? { x: p.x, z: p.z } : null;
  }
  /** Posição (x, z em mm) na tela, em coordenadas de cliente. */
  toScreen(x, z) {
    const r = this.renderer.domElement.getBoundingClientRect(), v = new THREE.Vector3(x, MOD_Y, z).project(this.camera);
    return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
  }

  /* ---------- interação ---------- */
  bindPointer() {
    const dom = this.renderer.domElement; let down = null;
    dom.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
    dom.addEventListener('pointerup', (e) => {
      if (!down || this.mesa) { down = null; return; } const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y); const dt = performance.now() - down.t; down = null;
      if (moved < 6 && dt < 600) this.onPick?.(this.pick(e));
      else this.userMoved = true;
    });
    dom.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch' || e.buttons || this.mesa) return; dom.style.cursor = this.pick(e) ? 'pointer' : 'grab';
    });
  }
  pick(e) {
    const r = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    const rc = new THREE.Raycaster(); rc.setFromCamera(ndc, this.camera);
    const hp = rc.intersectObjects([...this.pieces.values()], false)[0];
    if (hp) return { mod: hp.object.userData.mod, slot: hp.object.userData.slot };
    const hm = rc.intersectObjects(this.pickers, false)[0];
    return hm ? { mod: hm.object.userData.mod, slot: null } : null;
  }
  snapshot() { this.renderer.render(this.scene, this.camera); return this.renderer.domElement.toDataURL('image/png'); }

  loop() {
    requestAnimationFrame(this.loop);
    const now = performance.now();
    if (this.tween) {
      const k = Math.min(1, (now - this.tween.t0) / this.tween.dur), e = ease(k);
      this.camera.position.lerpVectors(this.tween.fromP, this.tween.toP, e); this.controls.target.lerpVectors(this.tween.fromT, this.tween.toT, e);
      if (k >= 1) this.tween = null;
    }
    if (this.zoomGoal != null && !this.tween) {
      const off = this.camera.position.clone().sub(this.controls.target), d = off.length(), nd = d + (this.zoomGoal - d) * 0.12;
      if (Math.abs(this.zoomGoal - nd) < 0.05) this.zoomGoal = null;
      off.setLength(nd); this.camera.position.copy(this.controls.target).add(off);
    }
    for (const m of this.pieces.values()) { // entrada suave da peça e deslizamento ao reorganizar
      const age = (now - m.userData.born) / 380;
      m.position.y = age < 1 ? (1 - ease(age)) * 14 : 0;
      const u = m.userData;
      if (u.tx !== undefined) { m.position.x += (u.tx - m.position.x) * 0.2; m.position.z += (u.tz - m.position.z) * 0.2;
        if (Math.abs(u.tx - m.position.x) < 0.01 && Math.abs(u.tz - m.position.z) < 0.01) { m.position.x = u.tx; m.position.z = u.tz; } }
    }
    this.controls.update(); this.renderer.render(this.scene, this.camera);
  }
}
