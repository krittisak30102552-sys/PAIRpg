import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Static-scene batching.
 *
 * The world is assembled from thousands of tiny meshes (pillar rings, wall trims, debris, furniture...).
 * Every mesh costs one draw call in the main pass, one more in the shadow pass, plus a matrix update per
 * frame. That is what made the game stutter once the whole dungeon came into view.
 *
 * `batchStatic` bakes all non-animated meshes that share a material into a few chunked meshes. Chunking by
 * XZ cell keeps frustum culling effective (rooms behind walls are still skipped).
 * Anything flagged with `markDynamic` (or whose material type is not a plain lit/unlit surface) is left alone.
 */

/** Flag an object (and its whole subtree) as animated/mutated at runtime so it will never be merged. */
export function markDynamic<T extends THREE.Object3D>(o: T): T { o.userData.dyn = true; return o; }

type Mat = THREE.MeshStandardMaterial | THREE.MeshToonMaterial | THREE.MeshBasicMaterial;

const hex = (c?: THREE.Color) => (c ? c.getHexString() : '-');
const tid = (t?: THREE.Texture | null) => (t ? t.uuid : '-');

// Materials with identical look are interchangeable; sharing one instance lets their meshes batch together.
function materialKey(m: Mat): string {
  const s = m as THREE.MeshStandardMaterial;
  if ((m as any).isShaderMaterial) return 'shader:' + m.uuid;   // shared outline shell material
  return [
    m.type, hex((m as any).color), hex((m as any).emissive), (m as any).emissiveIntensity, tid((m as any).map), tid((m as any).emissiveMap), tid((m as any).normalMap),
    s.roughness ?? '-', s.metalness ?? '-', tid(s.roughnessMap), tid(s.metalnessMap), tid(s.aoMap),
    tid((m as THREE.MeshToonMaterial).gradientMap), m.side, (m as any).flatShading, m.opacity, m.transparent, m.alphaTest,
    (m as any).vertexColors, m.fog, m.toneMapped, m.depthWrite, m.depthTest, s.envMapIntensity ?? '-',
  ].join('|');
}

function isMergeable(mesh: THREE.Mesh): boolean {
  if ((mesh as any).isSkinnedMesh || (mesh as any).isInstancedMesh) return false;
  const mat = mesh.material as THREE.Material;
  if (Array.isArray(mat) || !mat) return false;
  const outline = mesh.userData.outline === true;
  if (!outline && !(mat as any).isMeshStandardMaterial && !(mat as any).isMeshToonMaterial && !(mat as any).isMeshBasicMaterial) return false;
  if (mat.transparent || (mat as any).wireframe || (mat as any).onBeforeCompile !== THREE.Material.prototype.onBeforeCompile) return false;
  if (mesh.children.length) return false;          // un-baked outline shells
  if (!mesh.frustumCulled || mesh.renderOrder !== 0) return false;
  const g = mesh.geometry;
  if (!g.attributes.position || !g.attributes.normal || !g.attributes.uv) return false;
  if (g.morphAttributes && Object.keys(g.morphAttributes).length) return false;
  // Box/Cylinder geometries ship with `groups`, but with a single material they are irrelevant (we rebuild the geometry).
  return true;
}

export interface BatchStats { before: number; after: number; merged: number; chunks: number }

export function batchStatic(root: THREE.Object3D, cell = 26): BatchStats {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const rel = new THREE.Matrix4();

  const cands: THREE.Mesh[] = [];
  let before = 0;
  const walk = (o: THREE.Object3D, hidden: boolean) => {
    if ((o as any).isMesh) before++;
    const dead = hidden || o.userData.dyn === true || o.userData.noMerge === true || !o.visible;
    if (!dead && (o as any).isMesh && isMergeable(o as THREE.Mesh)) {
      // mirrored transforms flip triangle winding; keep those as-is
      rel.multiplyMatrices(inv, o.matrixWorld);
      if (rel.determinant() > 0) cands.push(o as THREE.Mesh);
    }
    for (const c of o.children) walk(c, dead);
  };
  walk(root, false);

  // canonical (shared) materials
  const canon = new Map<string, Mat>();
  const buckets = new Map<string, { mat: Mat; cast: boolean; recv: boolean; list: THREE.Mesh[] }>();
  const pos = new THREE.Vector3();
  for (const m of cands) {
    const key = materialKey(m.material as Mat);
    let mat = canon.get(key); if (!mat) { mat = m.material as Mat; canon.set(key, mat); }
    m.getWorldPosition(pos);
    const bk = `${key}#${m.castShadow ? 1 : 0}${m.receiveShadow ? 1 : 0}${m.geometry.index ? 'i' : 'n'}#${Math.floor((pos.x - root.position.x) / cell)},${Math.floor((pos.z - root.position.z) / cell)}`;
    let b = buckets.get(bk); if (!b) { b = { mat, cast: m.castShadow, recv: m.receiveShadow, list: [] }; buckets.set(bk, b); }
    b.list.push(m);
  }

  let merged = 0, chunks = 0;
  for (const b of buckets.values()) {
    if (b.list.length < 2) continue;
    const geos: THREE.BufferGeometry[] = [];
    for (const m of b.list) {
      const src = m.geometry;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', src.attributes.position); g.setAttribute('normal', src.attributes.normal); g.setAttribute('uv', src.attributes.uv);
      if (src.index) g.setIndex(src.index);
      const baked = g.clone();           // never touch cached/shared source geometry
      rel.multiplyMatrices(inv, m.matrixWorld);
      baked.applyMatrix4(rel);
      geos.push(baked);
    }
    const geo = mergeGeometries(geos, false);
    for (const g of geos) g.dispose();
    if (!geo) continue;
    geo.computeBoundingSphere(); geo.computeBoundingBox();
    const mesh = new THREE.Mesh(geo, b.mat);
    mesh.castShadow = b.cast; mesh.receiveShadow = b.recv;
    if (b.mat.type === 'ShaderMaterial') mesh.userData.outline = true;
    mesh.matrixAutoUpdate = false; mesh.updateMatrix();
    mesh.name = 'batched';
    root.add(mesh);
    for (const m of b.list) m.parent?.remove(m);
    merged += b.list.length; chunks++;
  }

  let after = 0; root.traverse((o) => { if ((o as any).isMesh) after++; });
  return { before, after, merged, chunks };
}

/**
 * Batches the parts of an animated character (rig). Parts are merged per parent joint: a joint's direct child
 * meshes that share a material are baked into one mesh in the joint's local space, so pose / secondary motion
 * (which only rotate joint groups) keep working. Outline shells are baked into one shell per joint too.
 * Materials are never swapped, so hit-flash / colour tinting that mutates materials still affects every part.
 */
export function batchRig(root: THREE.Object3D, outlineMat: THREE.Material): { before: number; after: number } {
  let before = 0, after = 0;
  const parents: THREE.Object3D[] = [];
  root.traverse((o) => { if ((o as any).isMesh) before++; if (!(o as any).isMesh && o.children.some((c) => (c as any).isMesh)) parents.push(o); });
  const bake = (src: THREE.BufferGeometry, m: THREE.Matrix4) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', src.attributes.position); g.setAttribute('normal', src.attributes.normal); g.setAttribute('uv', src.attributes.uv);
    if (src.index) g.setIndex(src.index);
    const c = g.clone(); c.applyMatrix4(m); return c;
  };
  for (const parent of parents) {
    const buckets = new Map<string, { mat: THREE.Material; cast: boolean; recv: boolean; outline: boolean; geos: THREE.BufferGeometry[]; src: THREE.Mesh[] }>();
    const add = (k: string, mat: THREE.Material, cast: boolean, recv: boolean, outline: boolean, geo: THREE.BufferGeometry, src: THREE.Mesh) => {
      let b = buckets.get(k); if (!b) { b = { mat, cast, recv, outline, geos: [], src: [] }; buckets.set(k, b); }
      b.geos.push(geo); b.src.push(src);
    };
    for (const m of parent.children.slice()) {
      if (!(m as any).isMesh || m.userData.dyn || m.userData.noMerge) continue;
      const mesh = m as THREE.Mesh; const mat = mesh.material as THREE.Material;
      if (Array.isArray(mat) || (mat as any).isShaderMaterial || mat.transparent || (mesh as any).isSkinnedMesh) continue;
      const g = mesh.geometry; if (!g.attributes.position || !g.attributes.normal || !g.attributes.uv) continue;
      if (!mesh.children.every((c) => c.userData.outline)) continue;
      mesh.updateMatrix(); if (mesh.matrix.determinant() <= 0) continue;
      const idx = g.index ? 'i' : 'n';
      add(`${mat.uuid}#${mesh.castShadow ? 1 : 0}${mesh.receiveShadow ? 1 : 0}${idx}`, mat, mesh.castShadow, mesh.receiveShadow, false, bake(g, mesh.matrix), mesh);
      if (mesh.children.length) add(`outline#${idx}`, outlineMat, false, false, true, bake(g, mesh.matrix), mesh);
    }
    for (const b of buckets.values()) {
      // every eligible body is re-created (even singletons) so its outline shell always moves with it
      const geo = mergeGeometries(b.geos, false); b.geos.forEach((g) => g.dispose()); if (!geo) continue;
      geo.computeBoundingSphere();
      const merged = new THREE.Mesh(geo, b.mat);
      merged.castShadow = b.cast; merged.receiveShadow = b.recv; merged.matrixAutoUpdate = false; merged.name = 'batched';
      if (b.outline) { merged.userData.outline = true; merged.frustumCulled = true; }
      parent.add(merged);
      if (!b.outline) for (const m of b.src) { for (const c of m.children.slice()) m.remove(c); parent.remove(m); }
    }
  }
  root.traverse((o) => { if ((o as any).isMesh) after++; });
  return { before, after };
}
