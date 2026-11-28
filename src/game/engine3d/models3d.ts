import * as THREE from 'three';
import type { PlayerActionState, SlashStyle, WeaponId } from '../types';
import type { Enemy3DKind } from './stage3dData';
import type { TextureBundle3D } from './textures3d';

export interface RigPoseState {
  pelvisY: number;
  pelvisYRot: number;
  pelvisPitch: number;
  torsoX: number;
  torsoY: number;
  torsoZ: number;
  headX: number;
  headY: number;
  rShX: number;
  rShY: number;
  rShZ: number;
  rElX: number;
  rHandX: number;
  rHandY: number;
  rHandZ: number;
  lShX: number;
  lShY: number;
  lShZ: number;
  lElX: number;
  lHandX: number;
  lHandY: number;
  lHandZ: number;
  lHipX: number;
  lHipZ: number;
  lKneeX: number;
  rHipX: number;
  rHipZ: number;
  rKneeX: number;
  cloakX: number;
  cloakLowerX: number;
  cloakLZ: number;
  cloakRZ: number;
}

export interface ArticulatedRig {
  root: THREE.Group;
  pelvis: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  leftHand: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  rightHand: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  cloakBack?: THREE.Group;
  cloakBackLower?: THREE.Group;
  cloakLeft?: THREE.Group;
  cloakRight?: THREE.Group;
  wingsLeft?: THREE.Group;
  wingsRight?: THREE.Group;
  tail?: THREE.Group;
  orbitGroup?: THREE.Group;
  telegraphRing?: THREE.Mesh;
  telegraphMat?: THREE.MeshBasicMaterial;
  contactShadow?: THREE.Mesh;
  weaponMeshes?: Partial<Record<WeaponId, THREE.Group>>;
  leftWeaponMesh?: THREE.Group;
  leftPistolMesh?: THREE.Group;
  eclipseAura?: THREE.Mesh;
  hitFlashMaterials: THREE.MeshStandardMaterial[];
  baseEmissives: THREE.Color[];
  pose: RigPoseState;
  dispose: () => void;
}

function createInitialPose(pelvisY = 0.96): RigPoseState {
  return {
    pelvisY,
    pelvisYRot: 0,
    pelvisPitch: 0,
    torsoX: 0,
    torsoY: 0,
    torsoZ: 0,
    headX: 0,
    headY: 0,
    rShX: -0.25,
    rShY: 0,
    rShZ: -0.22,
    rElX: -0.55,
    rHandX: 0,
    rHandY: 0,
    rHandZ: 0,
    lShX: -0.15,
    lShY: 0,
    lShZ: 0.22,
    lElX: -0.45,
    lHandX: 0,
    lHandY: 0,
    lHandZ: 0,
    lHipX: 0,
    lHipZ: 0,
    lKneeX: 0,
    rHipX: 0,
    rHipZ: 0,
    rKneeX: 0,
    cloakX: 0.14,
    cloakLowerX: 0.08,
    cloakLZ: 0.12,
    cloakRZ: -0.12,
  };
}

function damp(current: number, target: number, speed: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-speed * Math.max(0.001, dt)));
}

function makeMat(
  color: string | number,
  roughness = 0.55,
  metalness = 0.25,
  emissive: string | number = 0x000000,
  emissiveIntensity = 0,
  map?: THREE.Texture
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    emissive,
    emissiveIntensity,
    map: map ?? null,
    envMapIntensity: 0.55,
  });
}

function makeLathe(
  profile: [number, number][],
  segments = 12
): THREE.LatheGeometry {
  const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(pts, segments);
  geo.computeVertexNormals();
  return geo;
}

function addPart(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0,
  castShadow = true
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = castShadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function createContactShadow(
  radius: number,
  shadowTex?: THREE.Texture
): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(radius * 2.3, radius * 2.3);
  const mat = new THREE.MeshBasicMaterial({
    map: shadowTex ?? null,
    color: 0x000000,
    transparent: true,
    opacity: shadowTex ? 0.88 : 0.48,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.025;
  return mesh;
}

// ============================================================================
// BEVELED GOTHIC WEAPONS (THREE.Shape + ExtrudeGeometry)
// ============================================================================
function buildWeaponClaymore(
  trackMat: (m: THREE.MeshStandardMaterial) => THREE.MeshStandardMaterial
): THREE.Group {
  const g = new THREE.Group();
  const darkSteel = trackMat(makeMat('#8e9aaf', 0.24, 0.9));
  const spineSteel = trackMat(makeMat('#27272a', 0.35, 0.82));
  const coreCrimson = trackMat(makeMat('#e11d48', 0.22, 0.45, '#e11d48', 1.6));
  const antiqueGold = trackMat(makeMat('#d4a32c', 0.26, 0.88));
  const gripLeather = trackMat(makeMat('#1c1414', 0.85, 0.12));

  // Contoured grip + faceted crimson pommel
  addPart(g, makeLathe([[0.024, -0.24], [0.032, -0.14], [0.027, -0.02], [0.034, 0.08]], 10), gripLeather, 0, 0, 0);
  addPart(g, new THREE.OctahedronGeometry(0.056, 0), antiqueGold, 0, -0.28, 0);
  addPart(g, new THREE.OctahedronGeometry(0.034, 0), coreCrimson, 0, -0.28, 0.02, 0, 0, 0, false);

  // Sculpted demon-wing crossguard
  const guardShape = new THREE.Shape();
  guardShape.moveTo(-0.26, 0.05);
  guardShape.quadraticCurveTo(-0.14, 0.01, 0, 0.04);
  guardShape.quadraticCurveTo(0.14, 0.01, 0.26, 0.05);
  guardShape.lineTo(0.19, -0.03);
  guardShape.lineTo(0, -0.05);
  guardShape.lineTo(-0.19, -0.03);
  guardShape.closePath();
  const guardGeo = new THREE.ExtrudeGeometry(guardShape, {
    depth: 0.055,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
  guardGeo.center();
  addPart(g, guardGeo, antiqueGold, 0, 0.11, 0);

  // Swept beveled broadsword blade silhouette
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(-0.058, 0);
  bladeShape.lineTo(-0.072, 0.12);
  bladeShape.lineTo(-0.058, 1.08);
  bladeShape.quadraticCurveTo(-0.045, 1.24, 0, 1.38);
  bladeShape.quadraticCurveTo(0.045, 1.24, 0.058, 1.08);
  bladeShape.lineTo(0.072, 0.12);
  bladeShape.lineTo(0.058, 0);
  bladeShape.closePath();
  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.014,
    bevelSegments: 2,
  });
  bladeGeo.translate(0, 0.12, -0.011);
  addPart(g, bladeGeo, darkSteel, 0, 0, 0);

  // Fuller blood-channel & spine
  addPart(g, new THREE.BoxGeometry(0.042, 0.96, 0.036), spineSteel, 0, 0.65, 0);
  addPart(g, new THREE.BoxGeometry(0.018, 0.92, 0.042), coreCrimson, 0, 0.66, 0, 0, 0, 0, false);

  g.rotation.x = Math.PI * 0.47;
  return g;
}

function buildWeaponScythe(
  trackMat: (m: THREE.MeshStandardMaterial) => THREE.MeshStandardMaterial
): THREE.Group {
  const g = new THREE.Group();
  const shaft = trackMat(makeMat('#14111e', 0.42, 0.68));
  const silver = trackMat(makeMat('#b8c4d4', 0.22, 0.92));
  const darkBlade = trackMat(makeMat('#281838', 0.28, 0.8));
  const soulEdge = trackMat(makeMat('#c084fc', 0.2, 0.45, '#a855f7', 1.85));

  // Tapered contoured polearm shaft with metallic ferrules
  addPart(
    g,
    makeLathe([
      [0.018, -0.58],
      [0.036, -0.35],
      [0.028, 0.3],
      [0.034, 0.95],
      [0.029, 1.48],
      [0.048, 1.58],
      [0.032, 1.66],
    ], 10),
    shaft,
    0,
    0,
    0
  );
  // Silver collar & bottom spike
  addPart(g, new THREE.CylinderGeometry(0.044, 0.044, 0.11, 10), silver, 0, 1.54, 0);
  addPart(g, new THREE.ConeGeometry(0.045, 0.24, 6), silver, 0, -0.66, 0, Math.PI, 0, 0);

  // True curved razor crescent scythe blade via ExtrudeGeometry
  const scytheShape = new THREE.Shape();
  scytheShape.moveTo(-0.04, 0.04);
  scytheShape.quadraticCurveTo(0.45, 0.26, 0.92, -0.08);
  scytheShape.quadraticCurveTo(1.16, -0.32, 1.18, -0.74);
  scytheShape.quadraticCurveTo(0.95, -0.36, 0.66, -0.14);
  scytheShape.quadraticCurveTo(0.35, 0.06, -0.04, -0.08);
  scytheShape.closePath();

  const scytheGeo = new THREE.ExtrudeGeometry(scytheShape, {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.014,
    bevelSegments: 2,
    curveSegments: 16,
  });
  scytheGeo.translate(0, 1.56, -0.011);
  addPart(g, scytheGeo, darkBlade, 0, 0, 0);

  // Glowing inner crescent edge
  const edgeShape = new THREE.Shape();
  edgeShape.moveTo(0.02, -0.04);
  edgeShape.quadraticCurveTo(0.4, 0.08, 0.7, -0.13);
  edgeShape.quadraticCurveTo(0.98, -0.36, 1.17, -0.73);
  edgeShape.quadraticCurveTo(0.92, -0.32, 0.62, -0.17);
  edgeShape.quadraticCurveTo(0.32, 0.0, 0.02, -0.08);
  edgeShape.closePath();
  const edgeGeo = new THREE.ExtrudeGeometry(edgeShape, {
    depth: 0.028,
    bevelEnabled: false,
    curveSegments: 16,
  });
  edgeGeo.translate(0, 1.56, -0.014);
  addPart(g, edgeGeo, soulEdge, 0, 0, 0, 0, 0, 0, false);

  // Back-spike of scythe socket
  addPart(g, new THREE.ConeGeometry(0.055, 0.26, 5), silver, -0.14, 1.62, 0, 0, 0, 1.35);

  g.rotation.x = Math.PI * 0.44;
  return g;
}

function buildWeaponDagger(
  trackMat: (m: THREE.MeshStandardMaterial) => THREE.MeshStandardMaterial
): THREE.Group {
  const g = new THREE.Group();
  const blade = trackMat(makeMat('#bae6fd', 0.18, 0.92));
  const edge = trackMat(makeMat('#38bdf8', 0.18, 0.45, '#38bdf8', 1.7));
  const guard = trackMat(makeMat('#27272a', 0.35, 0.85));

  addPart(g, new THREE.CylinderGeometry(0.022, 0.025, 0.22, 8), guard, 0, -0.03, 0);
  addPart(g, new THREE.BoxGeometry(0.2, 0.034, 0.05), guard, 0, 0.09, 0);

  // Curved kukri-style wicked twin fang blade
  const fangShape = new THREE.Shape();
  fangShape.moveTo(-0.025, 0);
  fangShape.quadraticCurveTo(-0.05, 0.28, 0.01, 0.64);
  fangShape.quadraticCurveTo(0.06, 0.32, 0.035, 0);
  fangShape.closePath();
  const fangGeo = new THREE.ExtrudeGeometry(fangShape, {
    depth: 0.014,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  fangGeo.translate(0, 0.1, -0.007);
  addPart(g, fangGeo, blade, 0, 0, 0);
  addPart(g, new THREE.BoxGeometry(0.018, 0.5, 0.022), edge, 0.012, 0.38, 0, 0, 0, -0.05, false);

  g.rotation.x = Math.PI * 0.48;
  return g;
}

function buildWeaponPistol(
  isIvory: boolean,
  trackMat: (m: THREE.MeshStandardMaterial) => THREE.MeshStandardMaterial
): THREE.Group {
  const g = new THREE.Group();
  const slideMat = trackMat(makeMat(isIvory ? '#e2e8f0' : '#18181f', 0.24, 0.88));
  const trimMat = trackMat(
    makeMat(isIvory ? '#fbbf24' : '#f43f5e', 0.2, 0.5, isIvory ? '#f59e0b' : '#e11d48', 1.2)
  );
  const gripMat = trackMat(makeMat(isIvory ? '#2e1065' : '#261414', 0.72, 0.15));

  // Ergonomic pistol grip
  addPart(g, new THREE.BoxGeometry(0.042, 0.16, 0.062), gripMat, 0, -0.05, -0.04, 0.26, 0, 0);
  // Receiver & extended long-slide compensator
  addPart(g, new THREE.BoxGeometry(0.05, 0.075, 0.44), slideMat, 0, 0.045, 0.14);
  // Decorative side engraving strip & muzzle glow bead
  addPart(g, new THREE.BoxGeometry(0.056, 0.022, 0.34), trimMat, 0, 0.048, 0.14, 0, 0, 0, false);
  addPart(g, new THREE.BoxGeometry(0.032, 0.032, 0.04), trimMat, 0, 0.045, 0.37, 0, 0, 0, false);
  // Trigger guard
  addPart(g, new THREE.BoxGeometry(0.026, 0.042, 0.075), slideMat, 0, -0.005, 0.04);

  return g;
}

// ============================================================================
// PROTAGONIST RIG (KAELEN NOCTIS — DMC5/PORTRAIT-ACCURATE SILHOUETTE)
// ============================================================================
export function buildPlayerRig(
  shadowTex?: THREE.Texture,
  textures?: TextureBundle3D
): ArticulatedRig {
  const hitFlashMaterials: THREE.MeshStandardMaterial[] = [];
  const baseEmissives: THREE.Color[] = [];
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const trackMat = (m: THREE.MeshStandardMaterial) => {
    mats.push(m);
    hitFlashMaterials.push(m);
    baseEmissives.push(m.emissive.clone());
    return m;
  };

  const root = new THREE.Group();
  const contactShadow = createContactShadow(0.75, shadowTex);
  root.add(contactShadow);

  const coatMat = trackMat(makeMat('#16141d', 0.62, 0.22, 0x000000, 0, textures?.leatherArmor));
  const coatInnerMat = trackMat(makeMat('#6e0f1c', 0.68, 0.14));
  const bandolierMat = trackMat(makeMat('#2b1814', 0.58, 0.25));
  const armorMat = trackMat(makeMat('#262833', 0.28, 0.85));
  const silverTrim = trackMat(makeMat('#b8c4d8', 0.25, 0.88));
  const trimCrimson = trackMat(makeMat('#e11d48', 0.32, 0.45, '#9f1239', 0.5));
  const skinMat = trackMat(makeMat('#cbb5ac', 0.62, 0.04));
  const hairDarkMat = trackMat(makeMat('#3b4252', 0.5, 0.22));
  const hairSilverMat = trackMat(makeMat('#cbd5e1', 0.4, 0.32));
  const eyeGlowMat = trackMat(makeMat('#fb7185', 0.15, 0.1, '#f43f5e', 2.4));
  const bootMat = trackMat(makeMat('#0e0c12', 0.42, 0.42));

  // Pelvis + sculpted belt + silver buckle
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 0.96, 0);
  root.add(pelvis);
  addPart(pelvis, makeLathe([[0.15, -0.1], [0.175, 0], [0.16, 0.12]], 12), armorMat, 0, 0, 0);
  addPart(pelvis, new THREE.BoxGeometry(0.36, 0.075, 0.25), bandolierMat, 0, 0.055, 0.005);
  addPart(pelvis, new THREE.BoxGeometry(0.09, 0.085, 0.04), silverTrim, 0, 0.055, 0.125);

  // Sculpted V-taper athletic torso
  const torso = new THREE.Group();
  torso.position.set(0, 0.11, 0);
  pelvis.add(torso);

  const chestLathe = makeLathe(
    [
      [0.15, 0.0],
      [0.165, 0.14],
      [0.215, 0.32],
      [0.235, 0.44],
      [0.19, 0.51],
    ],
    12
  );
  const chestMesh = addPart(torso, chestLathe, coatMat, 0, 0, 0);
  chestMesh.scale.set(1.06, 1, 0.82);

  // Sculpted coat lapels with silver filigree trim + crimson waistcoat underneath
  addPart(torso, new THREE.BoxGeometry(0.18, 0.42, 0.16), coatInnerMat, 0, 0.25, 0.07);
  addPart(torso, new THREE.BoxGeometry(0.07, 0.44, 0.04), silverTrim, -0.09, 0.26, 0.16, 0, 0.18, -0.14);
  addPart(torso, new THREE.BoxGeometry(0.07, 0.44, 0.04), silverTrim, 0.09, 0.26, 0.16, 0, -0.18, 0.14);

  // Diagonal leather chest bandolier strap + metallic buckle (matching portrait!)
  addPart(torso, new THREE.BoxGeometry(0.07, 0.54, 0.26), bandolierMat, 0, 0.27, 0.02, 0, 0, -0.68);
  addPart(torso, new THREE.BoxGeometry(0.09, 0.06, 0.05), silverTrim, -0.02, 0.3, 0.16, 0, 0, -0.68);

  // High gothic popped flared collar with silver edge
  const collarGeo = new THREE.CylinderGeometry(0.19, 0.145, 0.16, 12, 1, true, Math.PI * 0.22, Math.PI * 1.56);
  addPart(torso, collarGeo, coatMat, 0, 0.52, -0.02);
  addPart(
    torso,
    new THREE.TorusGeometry(0.188, 0.012, 6, 14, Math.PI * 1.56),
    silverTrim,
    0,
    0.59,
    -0.02,
    Math.PI / 2,
    0,
    Math.PI * 0.22
  );

  // Flowing multi-segment beveled split trenchcoat tails
  const tailPanelShape = new THREE.Shape();
  tailPanelShape.moveTo(-0.14, 0);
  tailPanelShape.lineTo(0.14, 0);
  tailPanelShape.lineTo(0.21, -0.42);
  tailPanelShape.lineTo(-0.21, -0.42);
  tailPanelShape.closePath();
  const tailPanelGeo = new THREE.ExtrudeGeometry(tailPanelShape, {
    depth: 0.024,
    bevelEnabled: false,
  });

  const cloakBack = new THREE.Group();
  cloakBack.position.set(0, 0.05, -0.14);
  pelvis.add(cloakBack);
  addPart(cloakBack, tailPanelGeo, coatMat, 0, 0, -0.01, 0.08, 0, 0);
  addPart(cloakBack, new THREE.BoxGeometry(0.32, 0.4, 0.014), coatInnerMat, 0, -0.2, 0.015, 0.08, 0, 0);

  const cloakBackLower = new THREE.Group();
  cloakBackLower.position.set(0, -0.4, -0.03);
  cloakBack.add(cloakBackLower);
  const lowerTailShape = new THREE.Shape();
  lowerTailShape.moveTo(-0.2, 0);
  lowerTailShape.lineTo(0.2, 0);
  lowerTailShape.lineTo(0.27, -0.38);
  lowerTailShape.lineTo(0.03, -0.32);
  lowerTailShape.lineTo(0, -0.24);
  lowerTailShape.lineTo(-0.03, -0.32);
  lowerTailShape.lineTo(-0.27, -0.38);
  lowerTailShape.closePath();
  const lowerTailGeo = new THREE.ExtrudeGeometry(lowerTailShape, { depth: 0.02, bevelEnabled: false });
  addPart(cloakBackLower, lowerTailGeo, coatMat, 0, 0, 0, 0.05, 0, 0);
  addPart(cloakBackLower, new THREE.BoxGeometry(0.42, 0.28, 0.012), coatInnerMat, 0, -0.15, 0.022, 0.05, 0, 0);

  const sideCoatShape = new THREE.Shape();
  sideCoatShape.moveTo(-0.11, 0);
  sideCoatShape.lineTo(0.11, 0);
  sideCoatShape.lineTo(0.17, -0.66);
  sideCoatShape.lineTo(-0.15, -0.62);
  sideCoatShape.closePath();
  const sideCoatGeo = new THREE.ExtrudeGeometry(sideCoatShape, { depth: 0.025, bevelEnabled: false });

  const cloakLeft = new THREE.Group();
  cloakLeft.position.set(-0.18, 0.04, -0.02);
  pelvis.add(cloakLeft);
  addPart(cloakLeft, sideCoatGeo, coatMat, 0, 0, 0, 0.06, Math.PI / 2, 0.14);

  const cloakRight = new THREE.Group();
  cloakRight.position.set(0.18, 0.04, -0.02);
  pelvis.add(cloakRight);
  addPart(cloakRight, sideCoatGeo, coatMat, 0, 0, 0, 0.06, -Math.PI / 2, -0.14);

  // Eclipse Trigger Demonic Wings (visible during Eclipse Awakening!)
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0);
  wingShape.quadraticCurveTo(0.65, 0.65, 1.32, 0.36);
  wingShape.quadraticCurveTo(0.95, 0.02, 1.08, -0.45);
  wingShape.quadraticCurveTo(0.62, -0.18, 0.45, -0.58);
  wingShape.quadraticCurveTo(0.22, -0.18, 0, -0.22);
  wingShape.closePath();
  const wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.018, bevelEnabled: false });
  const wingMat = trackMat(makeMat('#be123c', 0.25, 0.2, '#e11d48', 1.4));
  wingMat.transparent = true;
  wingMat.opacity = 0.82;

  const wingsLeft = new THREE.Group();
  wingsLeft.position.set(-0.12, 0.42, -0.16);
  wingsLeft.visible = false;
  torso.add(wingsLeft);
  addPart(wingsLeft, wingGeo, wingMat, 0, 0, 0, 0.15, Math.PI - 0.35, 0.18, false);

  const wingsRight = new THREE.Group();
  wingsRight.position.set(0.12, 0.42, -0.16);
  wingsRight.visible = false;
  torso.add(wingsRight);
  addPart(wingsRight, wingGeo, wingMat, 0, 0, 0, 0.15, 0.35, -0.18, false);

  // Sculpted Head: angular jaw, cheek structure, brow ridge, dark-rooted swept silver anime hair
  const head = new THREE.Group();
  head.position.set(0, 0.53, 0.01);
  torso.add(head);
  // Neck
  addPart(head, makeLathe([[0.072, -0.02], [0.06, 0.05], [0.066, 0.12]], 10), skinMat, 0, 0, 0);
  // Cranium + tapered sculpted jaw/chin
  const skull = addPart(head, new THREE.SphereGeometry(0.125, 14, 12), skinMat, 0, 0.2, 0);
  skull.scale.set(0.88, 1.05, 0.96);
  const jaw = addPart(head, new THREE.CylinderGeometry(0.105, 0.052, 0.12, 7), skinMat, 0, 0.125, 0.025);
  jaw.scale.set(0.86, 1, 1.05);
  // Subtle brow shadow ridge
  addPart(head, new THREE.BoxGeometry(0.15, 0.022, 0.05), hairDarkMat, 0, 0.215, 0.105, 0.15, 0, 0, false);

  // Glowing crimson vampire eyes facing +Z
  addPart(head, new THREE.BoxGeometry(0.036, 0.014, 0.022), eyeGlowMat, -0.044, 0.195, 0.118, 0, -0.14, -0.14, false);
  addPart(head, new THREE.BoxGeometry(0.036, 0.014, 0.022), eyeGlowMat, 0.044, 0.195, 0.118, 0, 0.14, 0.14, false);

  // Hair base dark roots cap + dramatic swept silver anime hair blades
  const hairCap = addPart(head, new THREE.SphereGeometry(0.135, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), hairDarkMat, 0, 0.215, -0.012);
  hairCap.scale.set(0.94, 1.0, 1.02);

  // Swept-back silver anime spikes (blade wedges instead of awkward cones)
  const spikeShape = new THREE.Shape();
  spikeShape.moveTo(-0.045, 0);
  spikeShape.quadraticCurveTo(-0.03, 0.14, 0, 0.25);
  spikeShape.quadraticCurveTo(0.035, 0.12, 0.045, 0);
  spikeShape.closePath();
  const spikeGeo = new THREE.ExtrudeGeometry(spikeShape, { depth: 0.022, bevelEnabled: false });
  spikeGeo.center();

  const spikeConfigs: [number, number, number, number, number, number, number][] = [
    [0, 0.31, -0.06, -0.95, 0, 0, 1.15],
    [-0.075, 0.29, -0.04, -0.82, -0.45, 0.25, 1.05],
    [0.075, 0.29, -0.04, -0.82, 0.45, -0.25, 1.05],
    [-0.11, 0.24, -0.02, -0.65, -0.95, 0.4, 0.95],
    [0.11, 0.24, -0.02, -0.65, 0.95, -0.4, 0.95],
    [-0.04, 0.32, -0.1, -1.25, -0.22, 0.1, 1.1],
    [0.04, 0.32, -0.1, -1.25, 0.22, -0.1, 1.1],
    // Forehead framing bangs
    [-0.07, 0.25, 0.085, 2.55, -0.35, 0.2, 0.72],
    [0.07, 0.25, 0.085, 2.55, 0.35, -0.2, 0.72],
    [0.01, 0.27, 0.1, 2.45, 0.1, -0.18, 0.64],
  ];
  for (const [sx, sy, sz, rx, ry, rz, sc] of spikeConfigs) {
    const sp = addPart(head, spikeGeo, hairSilverMat, sx, sy, sz, rx, ry, rz);
    sp.scale.setScalar(sc);
  }

  // Arms + Layered Gothic Armored Pauldrons + Leather Bracers
  const upperArmGeo = makeLathe([[0.052, -0.28], [0.062, -0.14], [0.068, 0]], 10);
  const forearmGeo = makeLathe([[0.042, -0.26], [0.056, -0.12], [0.054, 0]], 10);

  const leftShoulder = new THREE.Group();
  leftShoulder.position.set(-0.27, 0.44, 0);
  torso.add(leftShoulder);
  addPart(leftShoulder, new THREE.SphereGeometry(0.095, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.65), armorMat, -0.02, 0.02, 0, 0, 0, 0.35);
  addPart(leftShoulder, new THREE.TorusGeometry(0.082, 0.012, 6, 12), silverTrim, -0.02, -0.02, 0, Math.PI / 2, 0.3, 0);
  addPart(leftShoulder, upperArmGeo, coatMat, 0, 0, 0);

  const leftElbow = new THREE.Group();
  leftElbow.position.set(0, -0.28, 0);
  leftShoulder.add(leftElbow);
  addPart(leftElbow, forearmGeo, armorMat, 0, 0, 0);
  addPart(leftElbow, new THREE.CylinderGeometry(0.058, 0.054, 0.1, 8), bandolierMat, 0, -0.16, 0);
  addPart(leftElbow, new THREE.BoxGeometry(0.065, 0.09, 0.065), trimCrimson, 0, -0.16, 0.02);

  const leftHand = new THREE.Group();
  leftHand.position.set(0, -0.27, 0);
  leftElbow.add(leftHand);
  addPart(leftHand, new THREE.BoxGeometry(0.07, 0.085, 0.06), bootMat, 0, -0.02, 0);

  const rightShoulder = new THREE.Group();
  rightShoulder.position.set(0.27, 0.44, 0);
  torso.add(rightShoulder);
  addPart(rightShoulder, new THREE.SphereGeometry(0.095, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.65), armorMat, 0.02, 0.02, 0, 0, 0, -0.35);
  addPart(rightShoulder, new THREE.TorusGeometry(0.082, 0.012, 6, 12), silverTrim, 0.02, -0.02, 0, Math.PI / 2, -0.3, 0);
  addPart(rightShoulder, upperArmGeo, coatMat, 0, 0, 0);

  const rightElbow = new THREE.Group();
  rightElbow.position.set(0, -0.28, 0);
  rightShoulder.add(rightElbow);
  addPart(rightElbow, forearmGeo, armorMat, 0, 0, 0);
  addPart(rightElbow, new THREE.CylinderGeometry(0.058, 0.054, 0.1, 8), bandolierMat, 0, -0.16, 0);
  addPart(rightElbow, new THREE.BoxGeometry(0.065, 0.09, 0.065), trimCrimson, 0, -0.16, 0.02);

  const rightHand = new THREE.Group();
  rightHand.position.set(0, -0.27, 0);
  rightElbow.add(rightHand);
  addPart(rightHand, new THREE.BoxGeometry(0.07, 0.085, 0.06), bootMat, 0, -0.02, 0);

  // Weapons
  const swordMesh = buildWeaponClaymore(trackMat);
  const scytheMesh = buildWeaponScythe(trackMat);
  const rightDagger = buildWeaponDagger(trackMat);
  const leftDagger = buildWeaponDagger(trackMat);
  const rightPistol = buildWeaponPistol(false, trackMat);
  const leftPistol = buildWeaponPistol(true, trackMat);
  scytheMesh.visible = false;
  rightDagger.visible = false;
  leftDagger.visible = false;
  rightPistol.visible = false;
  leftPistol.visible = false;
  rightHand.add(swordMesh);
  rightHand.add(scytheMesh);
  rightHand.add(rightDagger);
  rightHand.add(rightPistol);
  leftHand.add(leftDagger);
  leftHand.add(leftPistol);

  // Sculpted Legs & Buckled Greave Boots
  const thighGeo = makeLathe([[0.062, -0.42], [0.078, -0.2], [0.086, 0]], 10);
  const calfGeo = makeLathe([[0.048, -0.4], [0.065, -0.18], [0.062, -0.02], [0.07, 0]], 10);

  const leftHip = new THREE.Group();
  leftHip.position.set(-0.105, -0.08, 0);
  pelvis.add(leftHip);
  addPart(leftHip, thighGeo, coatMat, 0, 0, 0);

  const leftKnee = new THREE.Group();
  leftKnee.position.set(0, -0.42, 0);
  leftHip.add(leftKnee);
  addPart(leftKnee, calfGeo, bootMat, 0, 0, 0);
  addPart(leftKnee, new THREE.CylinderGeometry(0.068, 0.068, 0.045, 10), silverTrim, 0, -0.06, 0);
  addPart(leftKnee, new THREE.BoxGeometry(0.11, 0.09, 0.23), bootMat, 0, -0.41, 0.045);

  const rightHip = new THREE.Group();
  rightHip.position.set(0.105, -0.08, 0);
  pelvis.add(rightHip);
  addPart(rightHip, thighGeo, coatMat, 0, 0, 0);

  const rightKnee = new THREE.Group();
  rightKnee.position.set(0, -0.42, 0);
  rightHip.add(rightKnee);
  addPart(rightKnee, calfGeo, bootMat, 0, 0, 0);
  addPart(rightKnee, new THREE.CylinderGeometry(0.068, 0.068, 0.045, 10), silverTrim, 0, -0.06, 0);
  addPart(rightKnee, new THREE.BoxGeometry(0.11, 0.09, 0.23), bootMat, 0, -0.41, 0.045);

  // Eclipse Awakening ground sigil ring
  const auraGeo = new THREE.RingGeometry(0.82, 1.04, 32);
  const auraMat = new THREE.MeshBasicMaterial({
    color: '#e11d48',
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.88,
  });
  const eclipseAura = new THREE.Mesh(auraGeo, auraMat);
  eclipseAura.rotation.x = -Math.PI / 2;
  eclipseAura.position.y = 0.04;
  eclipseAura.visible = false;
  root.add(eclipseAura);

  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) geos.push(obj.geometry);
  });

  return {
    root,
    pelvis,
    torso,
    head,
    leftShoulder,
    leftElbow,
    leftHand,
    rightShoulder,
    rightElbow,
    rightHand,
    leftHip,
    leftKnee,
    rightHip,
    rightKnee,
    cloakBack,
    cloakBackLower,
    cloakLeft,
    cloakRight,
    wingsLeft,
    wingsRight,
    contactShadow,
    weaponMeshes: {
      sword: swordMesh,
      scythe: scytheMesh,
      dual_blades: rightDagger,
      twin_pistols: rightPistol,
    },
    leftWeaponMesh: leftDagger,
    leftPistolMesh: leftPistol,
    eclipseAura,
    hitFlashMaterials,
    baseEmissives,
    pose: createInitialPose(0.96),
    dispose: () => {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
      auraMat.dispose();
      (contactShadow.material as THREE.Material).dispose();
    },
  };
}

export function setPlayerRigWeapon(rig: ArticulatedRig, weapon: WeaponId): void {
  if (!rig.weaponMeshes) return;
  if (rig.weaponMeshes.sword) rig.weaponMeshes.sword.visible = weapon === 'sword';
  if (rig.weaponMeshes.scythe) rig.weaponMeshes.scythe.visible = weapon === 'scythe';
  if (rig.weaponMeshes.dual_blades) rig.weaponMeshes.dual_blades.visible = weapon === 'dual_blades';
  if (rig.weaponMeshes.twin_pistols) rig.weaponMeshes.twin_pistols.visible = weapon === 'twin_pistols';
  if (rig.leftWeaponMesh) rig.leftWeaponMesh.visible = weapon === 'dual_blades';
  if (rig.leftPistolMesh) rig.leftPistolMesh.visible = weapon === 'twin_pistols';
}

// ============================================================================
// DMC4/5-INSPIRED ENEMY & BOSS RIGS
// ============================================================================
export function buildEnemyRig(
  kind: Enemy3DKind,
  primaryColor: string,
  accentColor: string,
  scale = 1,
  shadowTex?: THREE.Texture,
  textures?: TextureBundle3D
): ArticulatedRig {
  const hitFlashMaterials: THREE.MeshStandardMaterial[] = [];
  const baseEmissives: THREE.Color[] = [];
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const trackMat = (m: THREE.MeshStandardMaterial) => {
    mats.push(m);
    hitFlashMaterials.push(m);
    baseEmissives.push(m.emissive.clone());
    return m;
  };

  const root = new THREE.Group();
  const bodyScale = scale;
  const contactShadow = createContactShadow(0.72 * bodyScale, shadowTex);
  root.add(contactShadow);

  const modelRoot = new THREE.Group();
  modelRoot.scale.setScalar(bodyScale);
  root.add(modelRoot);

  const bodyMat = trackMat(makeMat(primaryColor, 0.52, 0.38, 0x000000, 0, textures?.leatherArmor));
  const darkMetal = trackMat(makeMat('#14141a', 0.3, 0.85));
  const steelMat = trackMat(makeMat('#94a3b8', 0.24, 0.9));
  const accentGlow = trackMat(makeMat(accentColor, 0.22, 0.4, accentColor, 1.7));
  const boneMat = trackMat(makeMat('#cec7bf', 0.65, 0.1));

  // Telegraph ring at feet (Gold = parryable, Red = unblockable)
  const teleGeo = new THREE.RingGeometry(0.86 * bodyScale, 1.08 * bodyScale, 28);
  const teleMat = new THREE.MeshBasicMaterial({
    color: '#fde047',
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.9,
  });
  const telegraphRing = new THREE.Mesh(teleGeo, teleMat);
  telegraphRing.rotation.x = -Math.PI / 2;
  telegraphRing.position.y = 0.05;
  telegraphRing.visible = false;
  root.add(telegraphRing);

  const pelvis = new THREE.Group();
  const torso = new THREE.Group();
  const head = new THREE.Group();
  const leftShoulder = new THREE.Group();
  const leftElbow = new THREE.Group();
  const leftHand = new THREE.Group();
  const rightShoulder = new THREE.Group();
  const rightElbow = new THREE.Group();
  const rightHand = new THREE.Group();
  const leftHip = new THREE.Group();
  const leftKnee = new THREE.Group();
  const rightHip = new THREE.Group();
  const rightKnee = new THREE.Group();

  let wingsLeft: THREE.Group | undefined;
  let wingsRight: THREE.Group | undefined;
  let tail: THREE.Group | undefined;
  let orbitGroup: THREE.Group | undefined;
  let cloakBack: THREE.Group | undefined;

  if (kind === 'blood_hound') {
    // Predator Abyssal Quadruped Beast (DMC Shadow/Hellhound silhouette)
    pelvis.position.set(0, 0.64, 0);
    modelRoot.add(pelvis);
    const bodyLathe = makeLathe([[0.14, -0.45], [0.22, -0.15], [0.17, 0.1], [0.23, 0.38], [0.16, 0.5]], 10);
    const torsoBody = addPart(pelvis, bodyLathe, bodyMat, 0, 0, 0, Math.PI / 2, 0, 0);
    torsoBody.scale.set(0.85, 1, 1.08);
    // Dorsal bone spine plates & ribs
    for (let i = -2; i <= 2; i++) {
      addPart(pelvis, new THREE.ConeGeometry(0.045, 0.2, 4), boneMat, 0, 0.22, i * 0.16, -0.35, 0, 0);
    }
    torso.position.set(0, 0.08, 0.44);
    pelvis.add(torso);
    head.position.set(0, 0.14, 0.1);
    torso.add(head);
    // Sculpted wolf-demon skull + snout + sweeping horns
    addPart(head, new THREE.CylinderGeometry(0.11, 0.15, 0.22, 7), boneMat, 0, 0.05, 0.06, Math.PI / 2, 0, 0);
    addPart(head, new THREE.ConeGeometry(0.09, 0.24, 6), boneMat, 0, 0.02, 0.24, Math.PI / 2, 0, 0);
    addPart(head, new THREE.ConeGeometry(0.048, 0.24, 5), darkMetal, -0.09, 0.19, -0.02, -0.55, 0, 0.22);
    addPart(head, new THREE.ConeGeometry(0.048, 0.24, 5), darkMetal, 0.09, 0.19, -0.02, -0.55, 0, -0.22);
    addPart(head, new THREE.BoxGeometry(0.045, 0.018, 0.03), accentGlow, -0.065, 0.09, 0.19, 0, 0, -0.2, false);
    addPart(head, new THREE.BoxGeometry(0.045, 0.018, 0.03), accentGlow, 0.065, 0.09, 0.19, 0, 0, 0.2, false);

    const legUpper = makeLathe([[0.042, -0.34], [0.068, 0]], 8);
    const legLower = makeLathe([[0.03, -0.28], [0.045, 0]], 8);
    for (const [grp, elb, xOff, zOff] of [
      [leftShoulder, leftElbow, -0.19, 0.3],
      [rightShoulder, rightElbow, 0.19, 0.3],
      [leftHip, leftKnee, -0.18, -0.32],
      [rightHip, rightKnee, 0.18, -0.32],
    ] as [THREE.Group, THREE.Group, number, number][]) {
      grp.position.set(xOff, -0.06, zOff);
      pelvis.add(grp);
      addPart(grp, legUpper, bodyMat, 0, 0, 0);
      elb.position.set(0, -0.34, 0);
      grp.add(elb);
      addPart(elb, legLower, darkMetal, 0, 0, 0);
    }

    tail = new THREE.Group();
    tail.position.set(0, 0.06, -0.44);
    pelvis.add(tail);
    addPart(tail, new THREE.ConeGeometry(0.05, 0.56, 5), bodyMat, 0, 0.14, -0.24, -1.1, 0, 0);
  } else {
    const isHunched = kind === 'thrall';
    const isHeavy = kind === 'executioner' || kind === 'warden' || kind === 'boss_vaelgor' || kind === 'boss_vaelen';
    const isRobed =
      kind === 'acolyte' || kind === 'shadow_weaver' || kind === 'boss_malakor' || kind === 'boss_carmilla';

    pelvis.position.set(0, 0.94, 0);
    modelRoot.add(pelvis);
    addPart(pelvis, makeLathe([[0.15, -0.1], [isHeavy ? 0.23 : 0.17, 0.12]], 10), darkMetal, 0, 0, 0);

    torso.position.set(0, 0.12, 0);
    pelvis.add(torso);

    // Sculpted Demon / Knight Torso
    const chestGeo = makeLathe(
      [
        [isHeavy ? 0.2 : 0.145, 0],
        [isHeavy ? 0.26 : 0.18, 0.22],
        [isHeavy ? 0.33 : 0.24, 0.44],
        [isHeavy ? 0.24 : 0.18, 0.52],
      ],
      10
    );
    const chest = addPart(torso, chestGeo, bodyMat, 0, 0, 0);
    chest.scale.set(1.06, 1, 0.84);
    // Glowing demonic core / chest ribcage armor
    addPart(torso, new THREE.OctahedronGeometry(0.085, 0), accentGlow, 0, 0.33, isHeavy ? 0.25 : 0.18, 0, 0, 0, false);

    if (kind === 'thrall') {
      // Exposed bone ribcage plates like DMC Hell Caina
      for (let r = 0; r < 3; r++) {
        addPart(torso, new THREE.TorusGeometry(0.165, 0.018, 5, 10, Math.PI * 1.2), boneMat, 0, 0.18 + r * 0.11, 0.04, Math.PI / 2, 0, -Math.PI * 0.1);
      }
    }

    // Flowing tattered gothic cloak / robe
    if (isRobed || kind === 'boss_vaelgor' || kind === 'boss_vaelen' || kind === 'warden') {
      cloakBack = new THREE.Group();
      cloakBack.position.set(0, 0.08, -0.15);
      pelvis.add(cloakBack);
      const capeShape = new THREE.Shape();
      capeShape.moveTo(-0.22, 0);
      capeShape.lineTo(0.22, 0);
      capeShape.lineTo(isRobed ? 0.42 : 0.34, -0.92);
      capeShape.lineTo(0.12, -0.78);
      capeShape.lineTo(0, -0.96);
      capeShape.lineTo(-0.12, -0.78);
      capeShape.lineTo(isRobed ? -0.42 : -0.34, -0.92);
      capeShape.closePath();
      const capeGeo = new THREE.ExtrudeGeometry(capeShape, { depth: 0.025, bevelEnabled: false });
      addPart(cloakBack, capeGeo, bodyMat, 0, 0, 0, 0.1, 0, 0);
    }

    // Sculpted Head & Headgear
    head.position.set(0, 0.56, isHunched ? 0.08 : 0);
    torso.add(head);
    const skull = addPart(head, new THREE.SphereGeometry(0.132, 12, 10), kind === 'thrall' ? boneMat : darkMetal, 0, 0.17, 0);
    skull.scale.set(0.88, 1.08, 0.98);
    addPart(head, new THREE.BoxGeometry(0.044, 0.018, 0.026), accentGlow, -0.05, 0.17, 0.125, 0, -0.15, -0.15, false);
    addPart(head, new THREE.BoxGeometry(0.044, 0.018, 0.026), accentGlow, 0.05, 0.17, 0.125, 0, 0.15, 0.15, false);

    if (kind === 'boss_malakor') {
      // Towering Cathedral Mitre + Glowing Halo Ring
      addPart(head, new THREE.ConeGeometry(0.16, 0.48, 6), bodyMat, 0, 0.4, 0);
      addPart(head, new THREE.TorusGeometry(0.48, 0.03, 8, 24), accentGlow, 0, 0.18, -0.2);
    } else if (kind === 'boss_carmilla') {
      // Crimson Vampire Empress Crown + Swept Hair
      addPart(head, new THREE.ConeGeometry(0.042, 0.24, 4), steelMat, -0.1, 0.34, 0.05, 0, 0, 0.25);
      addPart(head, new THREE.ConeGeometry(0.042, 0.24, 4), steelMat, 0.1, 0.34, 0.05, 0, 0, -0.25);
      addPart(head, new THREE.ConeGeometry(0.048, 0.3, 4), accentGlow, 0, 0.37, 0.07);
    } else if (kind === 'boss_vaelgor') {
      // Massive Sweeping Curved Demon Horns (DMC Cavaliere/Urizen feel)
      for (const side of [-1, 1]) {
        addPart(head, new THREE.ConeGeometry(0.075, 0.36, 6), darkMetal, side * 0.15, 0.28, 0, -0.15, 0, -side * 0.72);
        addPart(head, new THREE.ConeGeometry(0.052, 0.38, 6), accentGlow, side * 0.32, 0.48, -0.06, -0.35, 0, -side * 0.25);
      }
    } else if (kind === 'executioner') {
      // Spiked Iron Cage Greathelm
      addPart(head, new THREE.CylinderGeometry(0.165, 0.175, 0.32, 8), steelMat, 0, 0.17, 0);
      addPart(head, new THREE.ConeGeometry(0.04, 0.22, 4), steelMat, -0.12, 0.36, 0, 0, 0, 0.35);
      addPart(head, new THREE.ConeGeometry(0.04, 0.22, 4), steelMat, 0.12, 0.36, 0, 0, 0, -0.35);
    } else if (kind === 'acolyte') {
      // Pointed Occult Cowl + Glowing Blindfold
      addPart(head, new THREE.ConeGeometry(0.2, 0.44, 8), bodyMat, 0, 0.26, -0.03, -0.22, 0, 0);
      addPart(head, new THREE.BoxGeometry(0.24, 0.045, 0.24), accentGlow, 0, 0.17, 0.03);
    } else if (kind === 'shadow_weaver') {
      // Floating Arcane Crown + Orbiting Thorn Crystals
      addPart(head, new THREE.TorusGeometry(0.18, 0.024, 6, 14), accentGlow, 0, 0.3, 0, Math.PI / 2, 0, 0);
      orbitGroup = new THREE.Group();
      orbitGroup.position.set(0, 0.34, 0);
      torso.add(orbitGroup);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        addPart(orbitGroup, new THREE.OctahedronGeometry(0.09, 0), accentGlow, Math.cos(a) * 0.68, 0, Math.sin(a) * 0.68, 0, 0, 0, false);
      }
    } else if (kind === 'warden' || kind === 'boss_vaelen') {
      // DMC4 Alto/Bianco Angelo Plumed Knight Helm
      addPart(head, makeLathe([[0.17, 0], [0.16, 0.22], [0.1, 0.34]], 8), steelMat, 0, 0.02, 0);
      addPart(head, new THREE.BoxGeometry(0.055, 0.22, 0.3), accentGlow, 0, 0.36, -0.06);
    } else if (kind === 'thrall') {
      // Jagged Demon Mask Horns
      addPart(head, new THREE.ConeGeometry(0.038, 0.2, 4), darkMetal, -0.08, 0.28, 0.04, 0.25, 0, 0.3);
      addPart(head, new THREE.ConeGeometry(0.038, 0.2, 4), darkMetal, 0.08, 0.28, 0.04, 0.25, 0, -0.3);
    }

    // Sculpted Bat/Gargoyle/Demon Wings (ExtrudeGeometry)
    if (kind === 'gargoyle' || kind === 'boss_vaelgor') {
      const eWingShape = new THREE.Shape();
      eWingShape.moveTo(0, 0);
      eWingShape.quadraticCurveTo(0.58, 0.54, 1.18, 0.3);
      eWingShape.quadraticCurveTo(0.84, -0.02, 0.96, -0.4);
      eWingShape.quadraticCurveTo(0.55, -0.14, 0.4, -0.5);
      eWingShape.quadraticCurveTo(0.2, -0.15, 0, -0.18);
      eWingShape.closePath();
      const eWingGeo = new THREE.ExtrudeGeometry(eWingShape, { depth: 0.025, bevelEnabled: false });

      wingsLeft = new THREE.Group();
      wingsLeft.position.set(-0.18, 0.42, -0.16);
      torso.add(wingsLeft);
      addPart(wingsLeft, eWingGeo, bodyMat, 0, 0, 0, 0.12, Math.PI - 0.25, 0.2);

      wingsRight = new THREE.Group();
      wingsRight.position.set(0.18, 0.42, -0.16);
      torso.add(wingsRight);
      addPart(wingsRight, eWingGeo, bodyMat, 0, 0, 0, 0.12, 0.25, -0.2);
    }

    // Sculpted Arms & Signature Beveled Weapons
    const armOffX = isHeavy ? 0.36 : 0.27;
    const armUp = makeLathe([[0.05, -0.28], [0.07, 0]], 8);
    const armLow = makeLathe([[0.04, -0.28], [0.056, 0]], 8);

    leftShoulder.position.set(-armOffX, 0.45, 0);
    torso.add(leftShoulder);
    addPart(leftShoulder, new THREE.SphereGeometry(isHeavy ? 0.14 : 0.09, 8, 8), steelMat, 0, 0, 0);
    addPart(leftShoulder, armUp, bodyMat, 0, 0, 0);
    leftElbow.position.set(0, -0.28, 0);
    leftShoulder.add(leftElbow);
    addPart(leftElbow, armLow, darkMetal, 0, 0, 0);
    leftHand.position.set(0, -0.28, 0);
    leftElbow.add(leftHand);

    rightShoulder.position.set(armOffX, 0.45, 0);
    torso.add(rightShoulder);
    addPart(rightShoulder, new THREE.SphereGeometry(isHeavy ? 0.14 : 0.09, 8, 8), steelMat, 0, 0, 0);
    addPart(rightShoulder, armUp, bodyMat, 0, 0, 0);
    rightElbow.position.set(0, -0.28, 0);
    rightShoulder.add(rightElbow);
    addPart(rightElbow, armLow, darkMetal, 0, 0, 0);
    rightHand.position.set(0, -0.28, 0);
    rightElbow.add(rightHand);

    if (kind === 'thrall' || kind === 'gargoyle') {
      addPart(rightHand, new THREE.ConeGeometry(0.042, 0.38, 4), boneMat, 0, -0.12, 0.1, Math.PI * 0.58, 0, 0);
      addPart(leftHand, new THREE.ConeGeometry(0.042, 0.38, 4), boneMat, 0, -0.12, 0.1, Math.PI * 0.58, 0, 0);
    } else if (kind === 'acolyte') {
      addPart(rightHand, new THREE.CylinderGeometry(0.025, 0.025, 1.55, 6), darkMetal, 0, 0.35, 0.1, Math.PI * 0.42, 0, 0);
      addPart(rightHand, new THREE.ConeGeometry(0.15, 0.26, 8), accentGlow, 0, 0.85, 0.72);
    } else if (kind === 'executioner') {
      // Curved Executioner Greataxe
      addPart(rightHand, new THREE.CylinderGeometry(0.036, 0.036, 1.75, 8), darkMetal, 0, 0.4, 0.45, Math.PI * 0.42, 0, 0);
      const axeShape = new THREE.Shape();
      axeShape.moveTo(0, -0.25);
      axeShape.quadraticCurveTo(0.45, -0.38, 0.55, 0);
      axeShape.quadraticCurveTo(0.45, 0.38, 0, 0.25);
      axeShape.closePath();
      const axeGeo = new THREE.ExtrudeGeometry(axeShape, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01 });
      addPart(rightHand, axeGeo, steelMat, 0, 0.92, 0.95, Math.PI * 0.42, Math.PI / 2, 0);
    } else if (kind === 'blood_flagellant' || kind === 'boss_malakor') {
      addPart(rightHand, new THREE.CylinderGeometry(0.026, 0.026, 0.9, 6), darkMetal, 0, 0.12, 0.35, Math.PI * 0.45, 0, 0);
      addPart(rightHand, new THREE.CylinderGeometry(0.015, 0.015, 0.78, 5), steelMat, 0, -0.25, 0.72);
      addPart(rightHand, new THREE.DodecahedronGeometry(0.24, 0), accentGlow, 0, -0.66, 0.72);
    } else if (kind === 'warden' || kind === 'boss_vaelen') {
      // Sculpted Gothic Kite Tower Shield + Crimson Halberd
      const shShape = new THREE.Shape();
      shShape.moveTo(-0.34, 0.52);
      shShape.lineTo(0.34, 0.52);
      shShape.lineTo(0.3, -0.15);
      shShape.lineTo(0, -0.58);
      shShape.lineTo(-0.3, -0.15);
      shShape.closePath();
      const shGeo = new THREE.ExtrudeGeometry(shShape, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015 });
      addPart(leftHand, shGeo, darkMetal, -0.1, 0.05, 0.14, 0, Math.PI / 2, 0);
      addPart(leftHand, new THREE.BoxGeometry(0.11, 0.85, 0.08), accentGlow, -0.06, 0.05, 0.14);
      addPart(rightHand, new THREE.CylinderGeometry(0.032, 0.032, 2.0, 8), darkMetal, 0, 0.44, 0.44, Math.PI * 0.44, 0, 0);
      addPart(rightHand, new THREE.ConeGeometry(0.13, 0.52, 4), steelMat, 0, 1.15, 1.2, Math.PI * 0.44, 0, 0);
    } else if (kind === 'boss_carmilla') {
      addPart(rightHand, new THREE.SphereGeometry(0.09, 8, 8), steelMat, 0, 0, 0.06);
      addPart(rightHand, new THREE.ConeGeometry(0.038, 1.42, 6), accentGlow, 0, 0.25, 0.7, Math.PI * 0.48, 0, 0);
    } else if (kind === 'boss_vaelgor') {
      addPart(rightHand, new THREE.BoxGeometry(0.54, 0.08, 0.11), steelMat, 0, 0.05, 0.16, Math.PI * 0.44, 0, 0);
      addPart(rightHand, new THREE.BoxGeometry(0.22, 1.95, 0.055), darkMetal, 0, 0.65, 0.9, Math.PI * 0.44, 0, 0);
      addPart(rightHand, new THREE.BoxGeometry(0.065, 1.85, 0.07), accentGlow, 0, 0.65, 0.9, Math.PI * 0.44, 0, 0, false);
    }

    // Sculpted Tapered Legs
    const thigh = makeLathe([[0.06, -0.4], [0.085, 0]], 8);
    const shin = makeLathe([[0.048, -0.42], [0.068, 0]], 8);

    leftHip.position.set(-0.12, -0.08, 0);
    pelvis.add(leftHip);
    addPart(leftHip, thigh, darkMetal, 0, 0, 0);
    leftKnee.position.set(0, -0.4, 0);
    leftHip.add(leftKnee);
    addPart(leftKnee, shin, bodyMat, 0, 0, 0);

    rightHip.position.set(0.12, -0.08, 0);
    pelvis.add(rightHip);
    addPart(rightHip, thigh, darkMetal, 0, 0, 0);
    rightKnee.position.set(0, -0.4, 0);
    rightHip.add(rightKnee);
    addPart(rightKnee, shin, bodyMat, 0, 0, 0);
  }

  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) geos.push(obj.geometry);
  });

  return {
    root,
    pelvis,
    torso,
    head,
    leftShoulder,
    leftElbow,
    leftHand,
    rightShoulder,
    rightElbow,
    rightHand,
    leftHip,
    leftKnee,
    rightHip,
    rightKnee,
    cloakBack,
    wingsLeft,
    wingsRight,
    tail,
    orbitGroup,
    telegraphRing,
    telegraphMat: teleMat,
    contactShadow,
    hitFlashMaterials,
    baseEmissives,
    pose: createInitialPose(kind === 'blood_hound' ? 0.64 : 0.94),
    dispose: () => {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
      teleMat.dispose();
      (contactShadow.material as THREE.Material).dispose();
    },
  };
}

// ============================================================================
// SMOOTH INTERPOLATED DMC5 ANIMATION SYSTEM
// ============================================================================
export function animatePlayerRig(
  rig: ArticulatedRig,
  time: number,
  state: PlayerActionState,
  moveSpeedNorm: number,
  attackProgress: number,
  slashStyle: SlashStyle,
  weapon: WeaponId,
  eclipseActive: boolean,
  dt = 0.016,
  moveId = ''
): void {
  const p = rig.pose;

  // Target values (DMC5 athletic combat stance by default)
  let tPelvisY = 0.94;
  let tPelvisYRot = 0;
  let tPelvisPitch = 0;
  let tTorsoX = 0.08;
  let tTorsoY = -0.32;
  let tTorsoZ = 0;
  let tHeadX = -0.05;
  let tHeadY = 0.28;
  let tRShX = -0.25;
  let tRShY = 0;
  let tRShZ = -0.3;
  let tRElX = -0.58;
  let tRHandX = 0;
  let tRHandY = 0;
  let tRHandZ = 0;
  let tLShX = -0.28;
  let tLShY = 0;
  let tLShZ = 0.3;
  let tLElX = -0.62;
  let tLHandX = 0;
  let tLHandY = 0;
  let tLHandZ = 0;
  let tLHipX = -0.18;
  let tLHipZ = -0.07;
  let tLKneeX = 0.28;
  let tRHipX = 0.18;
  let tRHipZ = 0.07;
  let tRKneeX = 0.18;

  // Eclipse wings & ground aura
  if (rig.eclipseAura) {
    rig.eclipseAura.visible = eclipseActive;
    if (eclipseActive) rig.eclipseAura.rotation.z = time * 2.4;
  }
  if (rig.wingsLeft && rig.wingsRight) {
    rig.wingsLeft.visible = eclipseActive;
    rig.wingsRight.visible = eclipseActive;
    if (eclipseActive) {
      const flap = Math.sin(time * 5.2) * 0.22;
      rig.wingsLeft.rotation.y = 0.18 + flap;
      rig.wingsRight.rotation.y = -0.18 - flap;
    }
  }

  let blendSpeed = 18;

  if (state === 'idle') {
    const breathe = Math.sin(time * 2.6);
    tPelvisY = 0.93 + breathe * 0.016;
    tTorsoX = 0.09 + breathe * 0.02;
    tTorsoY = weapon === 'dual_blades' ? -0.18 : -0.34;
    tHeadY = -tTorsoY * 0.85;
    if (weapon === 'scythe') {
      // Reaper diagonal polearm guard
      tRShX = -0.52 + breathe * 0.03;
      tRShZ = -0.44;
      tRElX = -0.68;
      tRHandZ = 0.28;
      tLShX = -0.58;
      tLShZ = 0.18;
      tLElX = -0.78;
    } else if (weapon === 'dual_blades') {
      // Twin crouched assassin ready stance
      tPelvisY = 0.89 + breathe * 0.016;
      tTorsoX = 0.16;
      tRShX = -0.38 + breathe * 0.04;
      tRShZ = -0.36;
      tRElX = -0.88;
      tRHandZ = -0.22;
      tLShX = -0.44 - breathe * 0.04;
      tLShZ = 0.36;
      tLElX = -0.92;
      tLHandZ = 0.22;
      tLHipX = -0.26;
      tLKneeX = 0.42;
      tRHipX = 0.24;
      tRKneeX = 0.28;
    } else if (weapon === 'twin_pistols') {
      // Dante Gunslinger ready stance: relaxed crossed barrels near shoulders/chest
      tPelvisY = 0.92 + breathe * 0.015;
      tTorsoY = -0.15;
      tHeadY = 0.14;
      tRShX = -0.58 + breathe * 0.03;
      tRShZ = -0.26;
      tRElX = -1.25;
      tRHandX = 0.35;
      tLShX = -0.54 - breathe * 0.03;
      tLShZ = 0.26;
      tLElX = -1.22;
      tLHandX = 0.35;
    } else {
      // Claymore relaxed low back-angled stance (Dante/Nero feel)
      tRShX = 0.26 + breathe * 0.03;
      tRShZ = -0.34;
      tRElX = -0.42;
      tRHandX = 0.18;
      tRHandZ = -0.14;
      tLShX = -0.28 - breathe * 0.03;
      tLElX = -0.68;
    }
    blendSpeed = 12;
  } else if (state === 'run') {
    const stride = time * 12.6;
    const s = Math.sin(stride);
    const c = Math.cos(stride);
    const spd = Math.max(0.45, moveSpeedNorm);
    tPelvisY = 0.9 + Math.abs(s) * 0.055;
    tTorsoX = 0.3;
    tTorsoY = c * 0.14;
    tHeadX = -0.22;
    tHeadY = -c * 0.1;
    if (weapon === 'twin_pistols') {
      tRShX = -0.45 + c * 0.22;
      tRShZ = -0.35;
      tRElX = -1.1;
      tLShX = -0.45 - c * 0.22;
      tLShZ = 0.35;
      tLElX = -1.1;
    } else {
      tRShX = weapon === 'scythe' ? 0.52 + c * 0.16 : 0.48 + c * 0.24;
      tRShZ = -0.36;
      tRElX = -0.48;
      tRHandX = 0.25;
      tLShX = -0.46 - c * 0.45;
      tLElX = -0.86;
    }
    tLHipX = s * 0.82 * spd;
    tRHipX = -s * 0.82 * spd;
    tLKneeX = Math.max(0.12, -s * 0.98 * spd);
    tRKneeX = Math.max(0.12, s * 0.98 * spd);
    tLHipZ = 0;
    tRHipZ = 0;
    blendSpeed = 20;
  } else if (state === 'jump' || state === 'fall') {
    tPelvisY = 0.96;
    tTorsoX = state === 'jump' ? -0.14 : 0.24;
    tTorsoY = -0.18;
    tRShX = -0.78;
    tRShZ = -0.58;
    tLShX = -0.75;
    tLShZ = 0.58;
    tLHipX = -0.56;
    tLKneeX = 0.92;
    tRHipX = 0.24;
    tRKneeX = 0.44;
    blendSpeed = 14;
  } else if (state === 'dodge') {
    tPelvisY = 0.78;
    tTorsoX = 0.6;
    tTorsoY = -0.48;
    tHeadX = -0.44;
    tHeadY = 0.42;
    tRShX = 0.95;
    tLShX = 0.78;
    tLHipX = -0.66;
    tLKneeX = 0.88;
    tRHipX = 0.48;
    tRKneeX = 0.26;
    blendSpeed = 30;
  } else if (state === 'parry') {
    tPelvisY = 0.88;
    tTorsoX = 0.16;
    tTorsoY = -0.58;
    tHeadY = 0.54;
    tRShX = -1.38;
    tRShZ = 0.45;
    tRElX = -1.08;
    tRHandX = -0.35;
    tRHandZ = 0.4;
    tLShX = -1.12;
    tLShZ = -0.24;
    tLElX = -0.95;
    tLHipX = -0.32;
    tLKneeX = 0.5;
    tRHipX = 0.3;
    tRKneeX = 0.32;
    blendSpeed = 34;
  } else if (state === 'hit') {
    tTorsoX = -0.46;
    tHeadX = -0.3;
    tRShX = 0.48;
    tLShX = 0.48;
    blendSpeed = 28;
  } else if (state === 'dead') {
    tPelvisY = 0.22;
    tPelvisPitch = 1.4;
    tTorsoX = 0.35;
    blendSpeed = 10;
  } else if (state === 'attack' || state === 'counter') {
    blendSpeed = 40;
    const rawP = Math.min(1, Math.max(0, attackProgress));

    // Three-phase DMC5 combat curve: crisp anticipation windup -> whip strike -> weighted follow-through
    const windPhase = Math.min(1, rawP / 0.2);
    const strikePhase = rawP < 0.2 ? 0 : Math.min(1, (rawP - 0.2) / 0.45);
    const strikeEase = 1 - Math.pow(1 - strikePhase, 3);
    const arcPulse = Math.sin(strikeEase * Math.PI);
    const isHeavyMove =
      moveId.includes('_h') || moveId.includes('finisher') || moveId.includes('execution');

    if (slashStyle === 'uppercut') {
      // High Time: crouch spring -> skyward rising launch
      if (rawP < 0.2) {
        tPelvisY = 0.78;
        tTorsoX = 0.42 * windPhase;
        tTorsoY = -0.65 * windPhase;
        tRShX = 0.85 * windPhase;
        tRShZ = -0.4;
        tRElX = -0.5;
        tLHipX = -0.55;
        tLKneeX = 0.92;
      } else {
        tPelvisY = 0.98 + arcPulse * 0.18;
        tTorsoX = 0.35 - strikeEase * 0.7;
        tTorsoY = -0.65 + strikeEase * 1.15;
        tPelvisYRot = strikeEase * 0.24;
        tRShX = 0.85 - strikeEase * 3.45;
        tRShZ = -0.35 + strikeEase * 0.28;
        tRElX = -0.14;
        tRHandX = -0.48 * strikeEase;
        tLShX = 0.45;
        tLShZ = 0.45;
        tLHipX = -0.35 + strikeEase * 0.18;
        tLKneeX = 0.35;
        tRHipX = 0.32;
        tRKneeX = 0.28;
      }
    } else if (slashStyle === 'dive_slam') {
      // Helm Breaker: overhead two-handed raise -> meteoric plunge -> impact squat
      tPelvisY = rawP > 0.75 ? 0.74 : 0.92;
      tTorsoX = 0.2 + strikeEase * 0.56;
      tTorsoY = -0.12;
      tHeadX = -0.35;
      tRShX = -2.55 + strikeEase * 3.15;
      tRShZ = -0.18;
      tRElX = -0.12;
      tRHandX = -0.25 + strikeEase * 0.78;
      tLShX = -2.25 + strikeEase * 2.75;
      tLShZ = 0.18;
      tLElX = -0.25;
      tLHipX = -0.58;
      tLKneeX = 0.92;
      tRHipX = 0.28;
      tRKneeX = 0.52;
    } else if (slashStyle === 'crescent_360' || slashStyle === 'void_sever') {
      if (slashStyle === 'void_sever') {
        // Iaido Eclipse / Judgement Sever: crouched sheath -> blinding flash cut
        if (rawP < 0.24) {
          tPelvisY = 0.74;
          tTorsoX = 0.42;
          tTorsoY = 0.92;
          tHeadY = -0.82;
          tRShX = -0.55;
          tRShZ = 0.65;
          tRElX = -1.15;
          tLShX = -0.78;
          tLShZ = 0.35;
          tLHipX = -0.62;
          tLKneeX = 0.95;
        } else {
          tPelvisY = 0.84;
          tTorsoX = 0.32;
          tPelvisYRot = -0.45 * strikeEase;
          tTorsoY = 0.92 - strikeEase * 2.35;
          tHeadY = -tTorsoY * 0.7;
          tRShX = -1.42;
          tRShZ = 0.85 - strikeEase * 2.15;
          tRElX = -0.08;
          tRHandX = 0.58;
          tRHandZ = -0.45;
          tLShX = 0.65;
          tLShZ = 0.62;
          tLHipX = -0.52;
          tLKneeX = 0.72;
          tRHipX = 0.46;
        }
      } else {
        // Full 360° tornado spin (two-handed if scythe)
        tPelvisY = 0.84;
        tPelvisYRot = strikeEase * Math.PI * 2;
        tTorsoX = 0.28;
        tTorsoY = 0.35;
        tRShX = -1.48;
        tRShZ = -1.1;
        tRElX = -0.1;
        tRHandX = 0.42;
        tLShX = weapon === 'scythe' ? -1.45 : -0.92;
        tLShZ = weapon === 'scythe' ? -0.35 : 0.85;
        tLElX = weapon === 'scythe' ? -0.45 : -0.25;
        tLHipX = -0.42;
        tLKneeX = 0.64;
        tRHipX = 0.35;
        tRKneeX = 0.42;
      }
    } else if (slashStyle === 'pull_hook') {
      // Soul Hook / Snatch: deep forward reach -> violent rip-back yank
      tPelvisY = 0.86;
      if (rawP < 0.38) {
        const reach = rawP / 0.38;
        tTorsoX = 0.46 * reach;
        tTorsoY = -0.45 * reach;
        tRShX = -1.68 * reach;
        tRShZ = 0.22;
        tRElX = -0.08;
        tRHandX = 0.65 * reach;
        tLShX = -0.95 * reach;
        tLHipX = -0.55 * reach;
        tLKneeX = 0.72 * reach;
      } else {
        const yank = (rawP - 0.38) / 0.62;
        tTorsoX = 0.46 - yank * 0.82;
        tTorsoY = -0.45 + yank * 1.1;
        tRShX = -1.68 + yank * 2.15;
        tRShZ = 0.22 - yank * 0.85;
        tRElX = -0.95 * yank;
        tLShX = -0.95 + yank * 1.45;
        tLHipX = 0.25;
        tRHipX = -0.42;
        tRKneeX = 0.68;
      }
    } else if (slashStyle === 'flurry') {
      // Million Stab / Viper Flurry / Phantom Barrage: rapid alternating multi-thrusts!
      const cyc = Math.sin(rawP * Math.PI * 6);
      const cycAlt = Math.cos(rawP * Math.PI * 6);
      tPelvisY = 0.82;
      tPelvisYRot = cyc * 0.16;
      tTorsoX = 0.38;
      tTorsoY = cyc * 0.48;
      tHeadX = -0.25;
      tHeadY = -cyc * 0.38;
      tRShX = -1.46 + cyc * 0.68;
      tRShZ = -0.24 + cycAlt * 0.34;
      tRElX = -0.22 - Math.max(0, -cyc) * 0.85;
      tRHandX = 0.72;
      tLShX = weapon === 'dual_blades' ? -1.46 - cyc * 0.68 : -0.65 - cyc * 0.32;
      tLShZ = weapon === 'dual_blades' ? 0.24 - cycAlt * 0.34 : 0.45;
      tLElX = weapon === 'dual_blades' ? -0.22 - Math.max(0, cyc) * 0.85 : -0.7;
      tLHandX = weapon === 'dual_blades' ? 0.72 : 0;
      tLHipX = -0.54;
      tLKneeX = 0.78;
      tRHipX = 0.48;
      tRKneeX = 0.22;
    } else if (slashStyle === 'x_rend') {
      // Twin Cross / X-Rend: converging inward slash -> wide outward X-rip!
      const secondCut = rawP >= 0.48;
      const pLocal = secondCut ? Math.min(1, (rawP - 0.48) / 0.42) : Math.min(1, rawP / 0.42);
      const eLocal = 1 - Math.pow(1 - pLocal, 3);
      tPelvisY = 0.84;
      tTorsoX = 0.32;
      if (!secondCut) {
        tTorsoY = -0.55 + eLocal * 0.85;
        tRShX = -1.85 + eLocal * 2.05;
        tRShZ = -0.85 + eLocal * 1.45;
        tLShX = -1.65 + eLocal * 1.85;
        tLShZ = 0.85 - eLocal * 1.45;
      } else {
        tTorsoY = 0.3 - eLocal * 0.65;
        tRShX = -0.85 - eLocal * 0.85;
        tRShZ = 0.55 - eLocal * 1.75;
        tLShX = -0.85 - eLocal * 0.85;
        tLShZ = -0.55 + eLocal * 1.75;
      }
      tRElX = -0.18;
      tLElX = -0.18;
      tRHandX = 0.48;
      tLHandX = 0.48;
      tLHipX = -0.48;
      tLKneeX = 0.72;
      tRHipX = 0.42;
    } else if (slashStyle === 'thrust') {
      // Stinger / Nightfall Piercer: aerodynamic full-extension spear lunge
      if (rawP < 0.16) {
        tPelvisY = 0.82;
        tTorsoX = 0.25;
        tTorsoY = -0.85;
        tRShX = -0.85;
        tRElX = -1.25;
        tRHandX = 0.85;
      } else {
        tPelvisY = 0.76;
        tPelvisYRot = -0.26;
        tTorsoX = 0.56;
        tTorsoY = -0.68;
        tHeadX = -0.38;
        tHeadY = 0.62;
        tRShX = -1.52;
        tRShZ = 0.12;
        tRElX = -0.04;
        tRHandX = 0.96; // Blade pointed dead straight forward!
        tLShX = 0.78;
        tLShZ = 0.52;
        tLElX = -0.35;
        tLHipX = -0.78;
        tLKneeX = 0.98;
        tRHipX = 0.65;
        tRKneeX = 0.14;
      }
    } else if (slashStyle === 'diagonal_up') {
      // Rising backhand diagonal slash
      tPelvisY = 0.88 + arcPulse * 0.06;
      if (rawP < 0.2) {
        tTorsoX = 0.28;
        tTorsoY = 0.72 * windPhase;
        tRShX = 0.75 * windPhase;
        tRShZ = 0.35;
        tRElX = -0.72;
      } else {
        tPelvisYRot = -0.22 + strikeEase * 0.45;
        tTorsoX = 0.25 - arcPulse * 0.38;
        tTorsoY = 0.72 - strikeEase * 1.65;
        tHeadY = -tTorsoY * 0.68;
        tRShX = 0.75 - strikeEase * 2.95;
        tRShZ = 0.35 - strikeEase * 1.15;
        tRElX = -0.18;
        tRHandX = 0.25 - strikeEase * 0.72;
        tRHandZ = -0.42;
        tLShX = 0.45;
        tLShZ = 0.55;
        tLHipX = -0.45;
        tLKneeX = 0.65;
        tRHipX = 0.38;
      }
    } else if (slashStyle === 'horizontal') {
      // Wide hip-driven horizontal crescent sweep
      tPelvisY = 0.85;
      if (rawP < 0.2) {
        tTorsoX = 0.2;
        tTorsoY = -0.88 * windPhase;
        tRShX = -1.35;
        tRShZ = -0.95 * windPhase;
        tRElX = -0.45;
      } else {
        tPelvisYRot = -0.25 + strikeEase * 0.55;
        tTorsoX = 0.28;
        tTorsoY = -0.88 + strikeEase * 1.88;
        tHeadY = -tTorsoY * 0.65;
        tRShX = -1.42;
        tRShZ = -0.95 + strikeEase * 2.1;
        tRElX = -0.12;
        tRHandX = 0.42;
        tRHandZ = -0.58 + strikeEase * 1.15;
        tLShX = weapon === 'scythe' ? -1.32 : 0.4;
        tLShZ = weapon === 'scythe' ? 0.25 : 0.52;
        tLHipX = -0.5;
        tLKneeX = 0.72;
        tRHipX = 0.4;
      }
    } else if (slashStyle === 'gunshot') {
      if (moveId === 'pistols_air_h') {
        // DMC Rainstorm upside-down spinning dual downward hail!
        tPelvisY = 1.05;
        tPelvisPitch = Math.PI;
        tPelvisYRot = rawP * Math.PI * 4;
        tTorsoX = 0;
        tRShX = -1.55;
        tRShZ = -0.42;
        tRElX = -0.08;
        tRHandX = 0.95;
        tLShX = -1.55;
        tLShZ = 0.42;
        tLElX = -0.08;
        tLHandX = 0.95;
      } else if (moveId === 'pistols_h2' || moveId === 'pistols_special') {
        // Dual extended Jackpot / Honeycomb barrage aim
        const recoil = Math.sin(rawP * Math.PI * 5) * 0.16;
        tPelvisY = 0.88;
        tTorsoX = -0.08;
        tTorsoY = 0;
        tRShX = -1.52 - recoil;
        tRShZ = -0.14;
        tRElX = -0.06;
        tRHandX = 0.95;
        tLShX = -1.52 + recoil;
        tLShZ = 0.14;
        tLElX = -0.06;
        tLHandX = 0.95;
        tLHipX = -0.4;
        tLKneeX = 0.55;
        tRHipX = 0.35;
      } else {
        // Stylish alternating dual-gun snap fire
        const alt = Math.floor(rawP * 6) % 2 === 0;
        const recoil = Math.sin(rawP * Math.PI * 6) * 0.2;
        tPelvisY = 0.9;
        tTorsoY = alt ? -0.35 : 0.35;
        tHeadY = -tTorsoY * 0.75;
        tRShX = alt ? -1.52 - recoil : -0.75;
        tRShZ = -0.18;
        tRElX = alt ? -0.08 : -1.1;
        tRHandX = 0.92;
        tLShX = alt ? -0.75 : -1.52 - recoil;
        tLShZ = 0.18;
        tLElX = alt ? -1.1 : -0.08;
        tLHandX = 0.92;
        tLHipX = -0.35;
        tLKneeX = 0.48;
        tRHipX = 0.3;
      }
    } else {
      // diagonal_down: Heavy overhead cleave (two-handed support on heavies & scythe!)
      const twoHanded = isHeavyMove || weapon === 'scythe';
      tPelvisY = 0.86;
      if (rawP < 0.2) {
        tTorsoX = -0.22 * windPhase;
        tTorsoY = -0.68 * windPhase;
        tRShX = -2.35 * windPhase;
        tRShZ = -0.42;
        tRElX = -0.42;
        tRHandX = -0.35;
        if (twoHanded) {
          tLShX = -1.85 * windPhase;
          tLShZ = -0.15;
          tLElX = -0.75;
        }
        tLHipX = -0.35;
        tLKneeX = 0.52;
      } else {
        tPelvisYRot = -0.18 + strikeEase * 0.42;
        tTorsoX = -0.22 + strikeEase * 0.68;
        tTorsoY = -0.68 + strikeEase * 1.68;
        tHeadX = -0.22;
        tHeadY = -tTorsoY * 0.62;
        tRShX = -2.35 + strikeEase * 2.95;
        tRShZ = -0.42 + strikeEase * 1.18;
        tRElX = -0.14;
        tRHandX = -0.25 + strikeEase * 0.82;
        tRHandZ = 0.35;
        if (twoHanded) {
          tLShX = -1.85 + strikeEase * 2.35;
          tLShZ = -0.15 + strikeEase * 0.55;
          tLElX = -0.42;
        } else {
          tLShX = 0.55;
          tLShZ = 0.52;
        }
        tLHipX = -0.58;
        tLKneeX = 0.82;
        tRHipX = 0.48;
        tRKneeX = 0.18;
      }
    }
  }

  // Smooth exponential damping across every joint
  p.pelvisY = damp(p.pelvisY, tPelvisY, blendSpeed, dt);
  p.pelvisYRot = damp(p.pelvisYRot, tPelvisYRot, blendSpeed, dt);
  p.pelvisPitch = damp(p.pelvisPitch, tPelvisPitch, blendSpeed, dt);
  p.torsoX = damp(p.torsoX, tTorsoX, blendSpeed, dt);
  p.torsoY = damp(p.torsoY, tTorsoY, blendSpeed, dt);
  p.torsoZ = damp(p.torsoZ, tTorsoZ, blendSpeed, dt);
  p.headX = damp(p.headX, tHeadX, blendSpeed, dt);
  p.headY = damp(p.headY, tHeadY, blendSpeed, dt);
  p.rShX = damp(p.rShX, tRShX, blendSpeed, dt);
  p.rShY = damp(p.rShY, tRShY, blendSpeed, dt);
  p.rShZ = damp(p.rShZ, tRShZ, blendSpeed, dt);
  p.rElX = damp(p.rElX, tRElX, blendSpeed, dt);
  p.rHandX = damp(p.rHandX, tRHandX, blendSpeed, dt);
  p.rHandY = damp(p.rHandY, tRHandY, blendSpeed, dt);
  p.rHandZ = damp(p.rHandZ, tRHandZ, blendSpeed, dt);
  p.lShX = damp(p.lShX, tLShX, blendSpeed, dt);
  p.lShY = damp(p.lShY, tLShY, blendSpeed, dt);
  p.lShZ = damp(p.lShZ, tLShZ, blendSpeed, dt);
  p.lElX = damp(p.lElX, tLElX, blendSpeed, dt);
  p.lHandX = damp(p.lHandX, tLHandX, blendSpeed, dt);
  p.lHandY = damp(p.lHandY, tLHandY, blendSpeed, dt);
  p.lHandZ = damp(p.lHandZ, tLHandZ, blendSpeed, dt);
  p.lHipX = damp(p.lHipX, tLHipX, blendSpeed, dt);
  p.lHipZ = damp(p.lHipZ, tLHipZ, blendSpeed, dt);
  p.lKneeX = damp(p.lKneeX, tLKneeX, blendSpeed, dt);
  p.rHipX = damp(p.rHipX, tRHipX, blendSpeed, dt);
  p.rHipZ = damp(p.rHipZ, tRHipZ, blendSpeed, dt);
  p.rKneeX = damp(p.rKneeX, tRKneeX, blendSpeed, dt);

  rig.pelvis.position.y = p.pelvisY;
  rig.pelvis.rotation.set(p.pelvisPitch, p.pelvisYRot, 0);
  rig.torso.rotation.set(p.torsoX, p.torsoY, p.torsoZ);
  rig.head.rotation.set(p.headX, p.headY, 0);
  rig.rightShoulder.rotation.set(p.rShX, p.rShY, p.rShZ);
  rig.rightElbow.rotation.set(p.rElX, 0, 0);
  rig.rightHand.rotation.set(p.rHandX, p.rHandY, p.rHandZ);
  rig.leftShoulder.rotation.set(p.lShX, p.lShY, p.lShZ);
  rig.leftElbow.rotation.set(p.lElX, 0, 0);
  rig.leftHand.rotation.set(p.lHandX, p.lHandY, p.lHandZ);

  rig.leftHip.rotation.set(p.lHipX, 0, p.lHipZ);
  rig.leftKnee.rotation.x = p.lKneeX;
  rig.rightHip.rotation.set(p.rHipX, 0, p.rHipZ);
  rig.rightKnee.rotation.x = p.rKneeX;

  // Flowing multi-segment coat-tails billow dynamically with velocity & attacks
  const dashBoost = state === 'dodge' || slashStyle === 'thrust' ? 0.58 : state === 'attack' ? 0.28 : 0;
  const flutter = Math.sin(time * 8.5) * (0.06 + moveSpeedNorm * 0.16);
  const flutterLag = Math.sin(time * 8.5 - 0.9) * (0.08 + moveSpeedNorm * 0.22);

  p.cloakX = damp(p.cloakX, 0.14 + moveSpeedNorm * 0.42 + dashBoost + flutter, 14, dt);
  p.cloakLowerX = damp(p.cloakLowerX, 0.08 + moveSpeedNorm * 0.28 + flutterLag, 12, dt);
  p.cloakLZ = damp(p.cloakLZ, 0.1 + moveSpeedNorm * 0.2 + flutter * 0.5, 14, dt);
  p.cloakRZ = damp(p.cloakRZ, -0.1 - moveSpeedNorm * 0.2 - flutter * 0.5, 14, dt);

  if (rig.cloakBack) rig.cloakBack.rotation.x = p.cloakX;
  if (rig.cloakBackLower) rig.cloakBackLower.rotation.x = p.cloakLowerX;
  if (rig.cloakLeft) rig.cloakLeft.rotation.z = p.cloakLZ;
  if (rig.cloakRight) rig.cloakRight.rotation.z = p.cloakRZ;
}

export function animateEnemyRig(
  rig: ArticulatedRig,
  kind: Enemy3DKind,
  time: number,
  aiState: 'chase' | 'windup' | 'attack' | 'recover' | 'staggered' | 'dead',
  stateProgress: number,
  isMoving: boolean,
  parryableTelegraph: boolean,
  showTelegraph: boolean,
  dt = 0.016
): void {
  if (rig.telegraphRing && rig.telegraphMat) {
    rig.telegraphRing.visible = showTelegraph && aiState === 'windup';
    if (rig.telegraphRing.visible) {
      rig.telegraphMat.color.set(parryableTelegraph ? '#fde047' : '#ef4444');
      const pulse = 1 + Math.sin(time * 24) * 0.12;
      rig.telegraphRing.scale.set(pulse, pulse, 1);
    }
  }

  if (rig.orbitGroup) {
    rig.orbitGroup.rotation.y = time * 2.8;
  }
  if (rig.wingsLeft && rig.wingsRight) {
    const flap = Math.sin(time * 6.5) * 0.35;
    rig.wingsLeft.rotation.y = 0.22 + flap;
    rig.wingsRight.rotation.y = -0.22 - flap;
  }
  if (rig.cloakBack) {
    rig.cloakBack.rotation.x = damp(
      rig.cloakBack.rotation.x,
      0.12 + (isMoving ? 0.24 : 0) + Math.sin(time * 5) * 0.06,
      12,
      dt
    );
  }

  const p = rig.pose;

  if (kind === 'blood_hound') {
    const stride = isMoving ? Math.sin(time * 14) * 0.72 : 0;
    p.lShX = damp(p.lShX, stride, 18, dt);
    p.rShX = damp(p.rShX, -stride, 18, dt);
    p.lHipX = damp(p.lHipX, -stride, 18, dt);
    p.rHipX = damp(p.rHipX, stride, 18, dt);
    p.pelvisY = damp(p.pelvisY, aiState === 'dead' ? 0.2 : 0.64 + Math.abs(stride) * 0.05, 16, dt);
    p.pelvisPitch = damp(p.pelvisPitch, aiState === 'windup' ? -0.28 : aiState === 'attack' ? 0.26 : 0, 18, dt);

    rig.leftShoulder.rotation.x = p.lShX;
    rig.rightShoulder.rotation.x = p.rShX;
    rig.leftHip.rotation.x = p.lHipX;
    rig.rightHip.rotation.x = p.rHipX;
    rig.pelvis.position.y = p.pelvisY;
    rig.pelvis.rotation.x = p.pelvisPitch;
    if (rig.tail) rig.tail.rotation.y = Math.sin(time * 8) * 0.35;
    return;
  }

  let tPelvisY = 0.94;
  let tTorsoX = kind === 'thrall' ? 0.3 : 0.06;
  let tTorsoY = 0;
  let tRShX = -0.3;
  let tRShZ = -0.22;
  let tLShX = -0.25;
  let tLShZ = 0.22;
  let tLHipX = 0;
  let tRHipX = 0;
  let speed = 15;

  if (aiState === 'dead') {
    tPelvisY = 0.22;
    tTorsoX = 1.38;
    speed = 10;
  } else if (aiState === 'staggered') {
    tTorsoX = -0.38;
    tTorsoY = Math.sin(time * 22) * 0.14;
    tRShX = -0.45;
    tRShZ = -0.55;
    tLShX = -0.45;
    tLShZ = 0.55;
    speed = 24;
  } else if (aiState === 'windup') {
    tTorsoX = -0.26;
    tTorsoY = -0.5 * stateProgress;
    tRShX = -2.2 * stateProgress;
    tRShZ = -0.38;
    tLShX = -0.65;
    speed = 18;
  } else if (aiState === 'attack') {
    tTorsoX = 0.36;
    tTorsoY = 0.72 * stateProgress;
    tRShX = -2.2 + stateProgress * 2.65;
    tRShZ = 0.22;
    tLShX = -0.35;
    speed = 28;
  } else if (isMoving) {
    const stride = Math.sin(time * 8.5) * 0.54;
    tLHipX = stride;
    tRHipX = -stride;
    tTorsoX = kind === 'thrall' ? 0.34 : 0.14;
    tTorsoY = Math.cos(time * 8.5) * 0.07;
    tRShX = -0.35 + stride * 0.32;
    tLShX = -0.35 - stride * 0.32;
  } else {
    tRShX = -0.3 + Math.sin(time * 3) * 0.05;
  }

  p.pelvisY = damp(p.pelvisY, tPelvisY, speed, dt);
  p.torsoX = damp(p.torsoX, tTorsoX, speed, dt);
  p.torsoY = damp(p.torsoY, tTorsoY, speed, dt);
  p.rShX = damp(p.rShX, tRShX, speed, dt);
  p.rShZ = damp(p.rShZ, tRShZ, speed, dt);
  p.lShX = damp(p.lShX, tLShX, speed, dt);
  p.lShZ = damp(p.lShZ, tLShZ, speed, dt);
  p.lHipX = damp(p.lHipX, tLHipX, speed, dt);
  p.rHipX = damp(p.rHipX, tRHipX, speed, dt);

  rig.pelvis.position.y = p.pelvisY;
  rig.torso.rotation.set(p.torsoX, p.torsoY, 0);
  rig.rightShoulder.rotation.set(p.rShX, 0, p.rShZ);
  rig.leftShoulder.rotation.set(p.lShX, 0, p.lShZ);
  rig.leftHip.rotation.x = p.lHipX;
  rig.rightHip.rotation.x = p.rHipX;
}
