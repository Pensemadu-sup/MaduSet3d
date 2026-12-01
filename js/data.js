import * as THREE from 'three';

const cache = new Map();
const getJSON = (url) => {
  if (!cache.has(url)) cache.set(url, fetch(url).then((r) => { if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.json(); }));
  return cache.get(url);
};
const b64 = (s) => { const bin = atob(s); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u.buffer; };

/** Reconstrói a malha exatamente como extraída do GLB original (sem simplificar, sem alterar vértices). */
export function decodeGeometry(g, { yOffset = 0, uv = false } = {}) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(b64(g.p));
  if (yOffset) for (let i = 1; i < pos.length; i += 3) pos[i] += yOffset;
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  if (g.n) geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(b64(g.n)), 3));
  geo.setIndex(new THREE.BufferAttribute(new Uint32Array(b64(g.i)), 1));
  if (!g.n) geo.computeVertexNormals();
  if (uv) { // UV planar (X,Z) só para o padrão de listras
    const uvs = new Float32Array((pos.length / 3) * 2);
    for (let i = 0, j = 0; i < pos.length; i += 3, j += 2) { uvs[j] = pos[i] / 24; uvs[j + 1] = pos[i + 2] / 24; }
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  }
  geo.computeBoundingBox();
  return geo;
}

export const loadCatalog = async (root = 'data') => {
  const { pieces } = await getJSON(`${root}/catalog.json`);
  return Object.fromEntries(pieces.map((p) => [p.id, p]));
};
export const loadModuleGeo = async (root = 'data') => decodeGeometry(await getJSON(`${root}/module.json`).then((m) => m.geo));
export async function loadBase(n, root = 'data') {
  const b = await getJSON(`${root}/base_${n}.json`);
  const out = { ...b };
  if (b.fused) { out.fusedGeo = decodeGeometry(b.fused, { yOffset: b.yOffset || 0 }); }
  else out.plateGeo = decodeGeometry(b.plate);
  delete out.fused; delete out.plate;
  return out;
}
const pieceGeos = new Map();
export function loadPieceGeo(id, root = 'data') {
  if (!pieceGeos.has(id)) pieceGeos.set(id, getJSON(`${root}/piece_${id}.json`).then((g) => decodeGeometry(g, { uv: true })));
  return pieceGeos.get(id);
}
