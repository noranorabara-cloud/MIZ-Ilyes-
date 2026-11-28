import * as THREE from 'three';
import type { Stage3DId } from '../types';
import { STAGES_3D } from './stage3dData';
import type { TextureBundle3D } from './textures3d';

export interface ColliderBox3D {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  maxY: number;
  blocksCamera: boolean;
  gateIndex?: number; // If set, active only while chamber gate is locked
}

export interface RampOrPlatform3D {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  yStart: number;
  yEnd: number;
  axis: 'z' | 'x' | 'flat';
}

export interface HazardZone3D {
  x: number;
  z: number;
  radius: number;
  kind: 'blood_vent' | 'crimson_spikes';
  phaseOffset: number;
  mesh: THREE.Mesh;
}

export interface Level3DInstance {
  root: THREE.Group;
  colliders: ColliderBox3D[];
  gates: { group: THREE.Group; colliderIndex: number; unlocked: boolean }[];
  hazards: HazardZone3D[];
  secretChest?: { group: THREE.Group; x: number; y: number; z: number; opened: boolean };
  heightAt: (x: number, z: number, currentY?: number) => number;
  unlockGate: (chamberIndex: number) => void;
  updateAtmosphere: (dt: number, elapsed: number) => void;
  dispose: () => void;
}

export function buildLevel3D(
  stageId: Stage3DId,
  textures: TextureBundle3D,
  enableParticles: boolean,
  enableVolumetrics: boolean
): Level3DInstance {
  const def = STAGES_3D[stageId];
  const root = new THREE.Group();
  const colliders: ColliderBox3D[] = [];
  const gates: { group: THREE.Group; colliderIndex: number; unlocked: boolean }[] = [];
  const platforms: RampOrPlatform3D[] = [];
  const hazards: HazardZone3D[] = [];
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const addWallCollider = (
    cx: number,
    cz: number,
    w: number,
    d: number,
    maxY = 14,
    blocksCamera = true,
    gateIndex?: number
  ): number => {
    colliders.push({
      minX: cx - w * 0.5,
      maxX: cx + w * 0.5,
      minZ: cz - d * 0.5,
      maxZ: cz + d * 0.5,
      maxY,
      blocksCamera,
      gateIndex,
    });
    return colliders.length - 1;
  };

  // Shared materials (tuned envMapIntensity for deep DMC4/5 chiaroscuro contrast)
  const wallMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.gothicWall,
      color: '#464054',
      roughness: 0.84,
      metalness: 0.12,
      envMapIntensity: 0.35,
    })
  );
  const darkStoneMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#15111d',
      roughness: 0.78,
      metalness: 0.22,
      envMapIntensity: 0.38,
    })
  );
  const goldTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#b48216',
      roughness: 0.34,
      metalness: 0.85,
      envMapIntensity: 0.65,
    })
  );
  const gateBarrierMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: def.accentColor,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );

  // Helper to build glowing chamber gate at lockGateZ
  const buildChamberGates = (halfSpanX: number) => {
    def.chambers.forEach((ch, idx) => {
      if (ch.lockGateZ === null) return;
      const gGroup = new THREE.Group();
      gGroup.position.set(0, 0, ch.lockGateZ);
      const barrierGeo = trackGeo(new THREE.PlaneGeometry(halfSpanX * 2, 5.2));
      const barrierMesh = new THREE.Mesh(barrierGeo, gateBarrierMat);
      barrierMesh.position.y = 2.6;
      gGroup.add(barrierMesh);

      // Ornate rune frame posts
      const postGeo = trackGeo(new THREE.BoxGeometry(0.45, 5.5, 0.45));
      const pL = new THREE.Mesh(postGeo, darkStoneMat);
      pL.position.set(-halfSpanX + 0.3, 2.75, 0);
      const pR = new THREE.Mesh(postGeo, darkStoneMat);
      pR.position.set(halfSpanX - 0.3, 2.75, 0);
      gGroup.add(pL, pR);

      root.add(gGroup);
      const cIdx = addWallCollider(0, ch.lockGateZ, halfSpanX * 2, 0.9, 6, false, idx);
      gates.push({ group: gGroup, colliderIndex: cIdx, unlocked: false });
    });
  };

  // Torch/Brazier helper (with limited point lights so mobile GPU stays 60fps)
  const flameMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: stageId === 'temple' ? '#c084fc' : '#fb7185',
    })
  );
  const addBrazier = (x: number, y: number, z: number, addLight = false) => {
    const base = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.32, 0.45, 1.1, 8)),
      darkStoneMat
    );
    base.position.set(x, y + 0.55, z);
    base.castShadow = true;
    root.add(base);

    const flame = new THREE.Mesh(
      trackGeo(new THREE.OctahedronGeometry(0.24, 0)),
      flameMat
    );
    flame.position.set(x, y + 1.32, z);
    root.add(flame);

    if (addLight) {
      const pt = new THREE.PointLight(
        stageId === 'temple' ? '#a855f7' : '#f97316',
        9.5,
        20,
        1.55
      );
      pt.position.set(x, y + 1.85, z);
      root.add(pt);
    }
  };

  const addChandelier = (x: number, y: number, z: number) => {
    const chGroup = new THREE.Group();
    chGroup.position.set(x, y, z);
    const chain = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 4.2, 6)), darkStoneMat);
    chain.position.y = 2.1;
    const ring = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(1.55, 0.09, 6, 16)), goldTrimMat);
    ring.rotation.x = Math.PI / 2;
    chGroup.add(chain, ring);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const candle = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.14, 0)), flameMat);
      candle.position.set(Math.cos(a) * 1.55, 0.2, Math.sin(a) * 1.55);
      chGroup.add(candle);
    }
    root.add(chGroup);
  };

  let secretChest: Level3DInstance['secretChest'];
  const rotatingMeshes: THREE.Object3D[] = [];

  // =========================================================================
  // 1. FORGOTTEN CATHEDRAL
  // =========================================================================
  if (stageId === 'cathedral') {
    const floorMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.cathedralFloor,
        roughnessMap: textures.cathedralFloorRoughness,
        roughness: 0.82,
        metalness: 0.28,
        envMapIntensity: 0.42,
      })
    );
    const floor = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(26, 98)), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, -6);
    floor.receiveShadow = true;
    root.add(floor);

    // Central dark velvet crimson carpet aisle
    const carpetMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.crimsonCarpet,
        roughness: 0.92,
        metalness: 0.04,
        envMapIntensity: 0.2,
      })
    );
    const carpet = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(5.2, 88)), carpetMat);
    carpet.rotation.x = -Math.PI / 2;
    carpet.position.set(0, 0.015, -6);
    carpet.receiveShadow = true;
    root.add(carpet);

    // Cathedral nave walls + stained glass windows
    const sideWallGeo = trackGeo(new THREE.BoxGeometry(1.6, 15, 98));
    const wallL = new THREE.Mesh(sideWallGeo, wallMat);
    wallL.position.set(-13.4, 7.5, -6);
    wallL.receiveShadow = true;
    const wallR = new THREE.Mesh(sideWallGeo, wallMat);
    wallR.position.set(13.4, 7.5, -6);
    wallR.receiveShadow = true;
    root.add(wallL, wallR);

    const endBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(28, 15, 1.8)), wallMat);
    endBack.position.set(0, 7.5, 42);
    const endFront = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(28, 16, 1.8)), wallMat);
    endFront.position.set(0, 8, -54);
    root.add(endBack, endFront);

    // Ceiling vaulted beams
    const roof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(27, 1.2, 98)), darkStoneMat);
    roof.position.set(0, 15.4, -6);
    root.add(roof);

    // Colliders for nave walls
    addWallCollider(-13.4, -6, 1.8, 98, 15);
    addWallCollider(13.4, -6, 1.8, 98, 15);
    addWallCollider(0, 42, 28, 2, 15);
    addWallCollider(0, -54, 28, 2, 16);

    // Instanced Gothic Pillars & Arches along nave
    const pillarZPositions = [32, 20, 8, -4, -16, -28, -40];
    const pillarGeo = trackGeo(new THREE.CylinderGeometry(0.68, 0.85, 14.5, 10));
    const instPillars = new THREE.InstancedMesh(pillarGeo, wallMat, pillarZPositions.length * 2);
    instPillars.castShadow = true;
    instPillars.receiveShadow = true;
    const dummy = new THREE.Object3D();
    let idx = 0;
    const glassMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.stainedGlass,
        emissiveMap: textures.stainedGlass,
        emissive: '#ffffff',
        emissiveIntensity: 0.95,
        roughness: 0.25,
      })
    );
    const shaftMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: '#fb7185',
        transparent: true,
        opacity: 0.09,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    const winGeo = trackGeo(new THREE.PlaneGeometry(3.4, 7.5));
    const shaftGeo = trackGeo(new THREE.PlaneGeometry(3.6, 13));

    for (const pz of pillarZPositions) {
      for (const side of [-1, 1]) {
        const px = side * 7.8;
        dummy.position.set(px, 7.25, pz);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        instPillars.setMatrixAt(idx++, dummy.matrix);
        addWallCollider(px, pz, 1.65, 1.65, 14);

        // Stained-glass windows on outer walls
        const win = new THREE.Mesh(winGeo, glassMat);
        win.position.set(side * 12.45, 7.6, pz);
        win.rotation.y = side === -1 ? Math.PI / 2 : -Math.PI / 2;
        root.add(win);

        if (enableVolumetrics) {
          const shaft = new THREE.Mesh(shaftGeo, shaftMat);
          shaft.position.set(side * 8.4, 4.2, pz);
          shaft.rotation.set(0, side === -1 ? Math.PI / 2 : -Math.PI / 2, side * 0.45);
          root.add(shaft);
        }
      }
      // Overhead gothic rib arch
      const arch = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(7.8, 0.38, 6, 14, Math.PI)),
        darkStoneMat
      );
      arch.position.set(0, 10.5, pz);
      root.add(arch);
    }
    instPillars.instanceMatrix.needsUpdate = true;
    instPillars.computeBoundingSphere();
    root.add(instPillars);

    // Side Choir Balconies + Sloped Stairs (z = 2..-14, x = ±10.5)
    for (const side of [-1, 1]) {
      const bx = side * 10.4;
      const deck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.8, 0.45, 14)), darkStoneMat);
      deck.position.set(bx, 2.3, -6);
      deck.receiveShadow = true;
      root.add(deck);
      platforms.push({
        minX: bx - 1.9,
        maxX: bx + 1.9,
        minZ: -13,
        maxZ: 1,
        yStart: 2.52,
        yEnd: 2.52,
        axis: 'flat',
      });
      // Ramp stairs up from z = 6 to z = 1
      const ramp = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.4, 0.35, 6)), darkStoneMat);
      ramp.position.set(bx, 1.25, 3.6);
      ramp.rotation.x = 0.44;
      root.add(ramp);
      platforms.push({
        minX: bx - 1.7,
        maxX: bx + 1.7,
        minZ: 1,
        maxZ: 6.5,
        yStart: 2.52,
        yEnd: 0,
        axis: 'z',
      });
    }

    // Rose Window behind Archbishop Malakor's altar
    const rose = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(4.4, 24)), glassMat);
    rose.position.set(0, 8.2, -52.8);
    root.add(rose);

    // Altar dais + Braziers
    const dais = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(5.5, 6.2, 0.45, 12)), darkStoneMat);
    dais.position.set(0, 0.22, -40);
    dais.receiveShadow = true;
    root.add(dais);
    platforms.push({ minX: -5.4, maxX: 5.4, minZ: -45.4, maxZ: -34.6, yStart: 0.45, yEnd: 0.45, axis: 'flat' });

    addBrazier(-5.6, 0, 26, true);
    addBrazier(5.6, 0, 26, false);
    addBrazier(-5.6, 0, -4, true);
    addBrazier(5.6, 0, -4, false);
    addBrazier(-6.5, 0, -37, true);
    addBrazier(6.5, 0, -37, true);
    addChandelier(0, 11.4, 22);
    addChandelier(0, 11.4, -4);
    addChandelier(0, 11.4, -36);

    buildChamberGates(12.2);
  }

  // =========================================================================
  // 2. ASHEN FOREST (Extended Terrain + Instanced Ironwood Trees + Crypt)
  // =========================================================================
  else if (stageId === 'forest') {
    const earthMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.ashenEarth,
        roughness: 0.9,
        metalness: 0.05,
      })
    );
    const ground = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(110, 145, 24, 28)), earthMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, 0, -8);
    ground.receiveShadow = true;
    // Slight organic undulation outside center path
    const posAttr = ground.geometry.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const gx = posAttr.getX(i);
      const gy = posAttr.getY(i);
      const distFromPath = Math.max(0, Math.abs(gx) - 11);
      if (distFromPath > 0) {
        const mound = Math.min(2.8, distFromPath * 0.12) + Math.sin(gx * 0.3 + gy * 0.25) * 0.45;
        posAttr.setZ(i, mound);
      }
    }
    ground.geometry.computeVertexNormals();
    root.add(ground);

    // Stone cemetery walkway
    const pathMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.cathedralFloor,
        color: '#47434d',
        roughness: 0.72,
      })
    );
    const path = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(6.8, 92)), pathMat);
    path.rotation.x = -Math.PI / 2;
    path.position.set(0, 0.02, -4);
    path.receiveShadow = true;
    root.add(path);

    // Playable perimeter cliffs / fence barriers
    addWallCollider(-15.5, -6, 2, 102, 10);
    addWallCollider(15.5, -6, 2, 102, 10);
    addWallCollider(0, 44, 34, 2, 10);
    addWallCollider(0, -56, 34, 2, 10);

    // Instanced Ironwood Trees across extended forest
    const treeCount = 46;
    const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.32, 0.62, 11, 7));
    const trunkMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.ironwoodBark,
        roughness: 0.92,
      })
    );
    const canopyGeo = trackGeo(new THREE.DodecahedronGeometry(2.6, 0));
    const canopyMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#1b141a',
        roughness: 0.95,
      })
    );
    const instTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    const instCanopy = new THREE.InstancedMesh(canopyGeo, canopyMat, treeCount);
    instTrunks.castShadow = true;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < treeCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const lane = 15 + ((i * 7) % 24);
      const tz = 42 - Math.floor(i / 2) * 4.4;
      const scale = 0.85 + ((i * 13) % 10) * 0.06;
      dummy.position.set(side * lane, 5.2 * scale, tz);
      dummy.rotation.set(0, i * 0.9, side * 0.04);
      dummy.scale.set(scale, scale, scale);
      dummy.updateMatrix();
      instTrunks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(side * lane, 10.6 * scale, tz);
      dummy.scale.set(scale * 1.2, scale * 0.8, scale * 1.2);
      dummy.updateMatrix();
      instCanopy.setMatrixAt(i, dummy.matrix);
    }
    instTrunks.instanceMatrix.needsUpdate = true;
    instCanopy.instanceMatrix.needsUpdate = true;
    instTrunks.computeBoundingSphere();
    instCanopy.computeBoundingSphere();
    root.add(instTrunks, instCanopy);

    // Gravestones + Ruined Crypt Arches
    const graveGeo = trackGeo(new THREE.BoxGeometry(0.8, 1.5, 0.28));
    const instGraves = new THREE.InstancedMesh(graveGeo, wallMat, 14);
    for (let i = 0; i < 14; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      dummy.position.set(side * (6.2 + (i % 3) * 2.1), 0.72, 34 - i * 5.2);
      dummy.rotation.set((i % 3 - 1) * 0.08, side * 0.2, (i % 2 - 0.5) * 0.1);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      instGraves.setMatrixAt(i, dummy.matrix);
    }
    instGraves.instanceMatrix.needsUpdate = true;
    instGraves.computeBoundingSphere();
    root.add(instGraves);

    // Ruined Crypt Archway at z = 12
    const archL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.2, 6.2, 2.2)), wallMat);
    archL.position.set(-5.8, 3.1, 12);
    const archR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.2, 6.2, 2.2)), wallMat);
    archR.position.set(5.8, 3.1, 12);
    const archTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(14, 1.6, 2.4)), wallMat);
    archTop.position.set(0, 6.6, 12);
    root.add(archL, archR, archTop);
    addWallCollider(-5.8, 12, 2.2, 2.2, 6);
    addWallCollider(5.8, 12, 2.2, 2.2, 6);

    // Interactive Blood Vents in clearing
    const ventGeo = trackGeo(new THREE.CylinderGeometry(1.4, 1.6, 0.14, 16));
    const ventCoords: [number, number][] = [
      [-4.2, 2],
      [4.5, -8],
      [0, -14],
    ];
    ventCoords.forEach(([vx, vz], i) => {
      const vMat = trackMat(
        new THREE.MeshBasicMaterial({ color: '#991b1b', transparent: true, opacity: 0.75 })
      );
      const m = new THREE.Mesh(ventGeo, vMat);
      m.position.set(vx, 0.08, vz);
      root.add(m);
      hazards.push({ x: vx, z: vz, radius: 1.5, kind: 'blood_vent', phaseOffset: i * 1.4, mesh: m });
    });

    addBrazier(-4.6, 0, 28, true);
    addBrazier(4.6, 0, 28, false);
    addBrazier(-6.5, 0, -4, true);
    addBrazier(6.5, 0, -4, false);
    addBrazier(-7, 0, -39, true);
    addBrazier(7, 0, -39, true);

    buildChamberGates(13.8);
  }

  // =========================================================================
  // 3. CURSED CASTLE (Marble Hall + Twin Staircases + Secret Passage + Throne)
  // =========================================================================
  else if (stageId === 'castle') {
    const marbleMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.castleMarbleFloor,
        roughnessMap: textures.cathedralFloorRoughness,
        roughness: 0.65,
        metalness: 0.28,
        envMapIntensity: 0.42,
      })
    );
    const floor = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(34, 102)), marbleMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, -6);
    floor.receiveShadow = true;
    root.add(floor);

    const carpetMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.crimsonCarpet,
        roughness: 0.92,
        metalness: 0.04,
        envMapIntensity: 0.2,
      })
    );
    const carpet = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(5.6, 90)), carpetMat);
    carpet.rotation.x = -Math.PI / 2;
    carpet.position.set(0, 0.015, -6);
    carpet.receiveShadow = true;
    root.add(carpet);

    // Grand Walls + Secret Alcove Opening on East side (x > 13, z = 2..10)
    const westWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.8, 16, 102)), wallMat);
    westWall.position.set(-16.2, 8, -6);
    root.add(westWall);
    addWallCollider(-16.2, -6, 1.8, 102, 16);

    // Split East wall leaving doorway into secret shard alcove at x = 15.5, z = 6
    const eastWallSouth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.8, 16, 32)), wallMat);
    eastWallSouth.position.set(16.2, 8, 28);
    const eastWallNorth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.8, 16, 56)), wallMat);
    eastWallNorth.position.set(16.2, 8, -28);
    const alcoveBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.6, 10, 14)), wallMat);
    alcoveBack.position.set(20.5, 5, 6);
    const alcoveRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7, 1, 14)), darkStoneMat);
    alcoveRoof.position.set(17.5, 6.2, 6);
    root.add(eastWallSouth, eastWallNorth, alcoveBack, alcoveRoof);
    addWallCollider(16.2, 28, 1.8, 32, 16);
    addWallCollider(16.2, -28, 1.8, 56, 16);
    addWallCollider(20.5, 6, 1.6, 14, 10);

    // End Walls & Ceiling
    const backWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(36, 16, 1.8)), wallMat);
    backWall.position.set(0, 8, 44);
    const frontWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(36, 16, 1.8)), wallMat);
    frontWall.position.set(0, 8, -56);
    const ceiling = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(35, 1.2, 102)), darkStoneMat);
    ceiling.position.set(0, 16, -6);
    root.add(backWall, frontWall, ceiling);
    addWallCollider(0, 44, 36, 2, 16);
    addWallCollider(0, -56, 36, 2, 16);

    // Secret Crimson Relic Chest in east alcove (x = 17.5, z = 6)
    const chestGroup = new THREE.Group();
    chestGroup.position.set(17.5, 0, 6);
    const chestBody = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.3, 0.8, 0.9)),
      darkStoneMat
    );
    chestBody.position.y = 0.4;
    const chestGlow = new THREE.Mesh(
      trackGeo(new THREE.OctahedronGeometry(0.32, 0)),
      flameMat
    );
    chestGlow.position.y = 1.15;
    chestGroup.add(chestBody, chestGlow);
    rotatingMeshes.push(chestGlow);
    root.add(chestGroup);
    secretChest = { group: chestGroup, x: 17.5, y: 0, z: 6, opened: false };

    // Twin Grand Gothic Staircases + Upper Balcony Overlook (z = 2..-14)
    for (const side of [-1, 1]) {
      const sx = side * 10.8;
      const stairRamp = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.2, 0.5, 8.2)), darkStoneMat);
      stairRamp.position.set(sx, 1.4, 2);
      stairRamp.rotation.x = 0.36;
      root.add(stairRamp);
      platforms.push({
        minX: sx - 2.1,
        maxX: sx + 2.1,
        minZ: -2,
        maxZ: 6,
        yStart: 2.8,
        yEnd: 0,
        axis: 'z',
      });

      const gallery = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.6, 0.5, 13)), darkStoneMat);
      gallery.position.set(sx, 2.55, -8.5);
      gallery.receiveShadow = true;
      root.add(gallery);
      platforms.push({
        minX: sx - 2.3,
        maxX: sx + 2.3,
        minZ: -15,
        maxZ: -2,
        yStart: 2.8,
        yEnd: 2.8,
        axis: 'flat',
      });

      // Gold balustrade railing on inner edge
      const rail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.2, 0.9, 13)), goldTrimMat);
      rail.position.set(sx - side * 2.1, 3.25, -8.5);
      root.add(rail);
    }

    // Instanced Marble Pillars
    const pZ = [34, 22, 10, -2, -16, -28, -42];
    const pGeo = trackGeo(new THREE.CylinderGeometry(0.65, 0.78, 15.5, 10));
    const instP = new THREE.InstancedMesh(pGeo, wallMat, pZ.length * 2);
    const dummy = new THREE.Object3D();
    let idx = 0;
    for (const z of pZ) {
      for (const s of [-1, 1]) {
        const px = s * 7.4;
        dummy.position.set(px, 7.75, z);
        dummy.updateMatrix();
        instP.setMatrixAt(idx++, dummy.matrix);
        addWallCollider(px, z, 1.5, 1.5, 15);
      }
    }
    instP.instanceMatrix.needsUpdate = true;
    instP.computeBoundingSphere();
    root.add(instP);

    // Royal Throne Dais at z = -49
    const throneBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8, 0.7, 5)), darkStoneMat);
    throneBase.position.set(0, 0.35, -49);
    const throneSeat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.2, 3.8, 1.8)), goldTrimMat);
    throneSeat.position.set(0, 2.4, -50.2);
    root.add(throneBase, throneSeat);
    platforms.push({ minX: -4, maxX: 4, minZ: -51.5, maxZ: -46.5, yStart: 0.7, yEnd: 0.7, axis: 'flat' });

    addBrazier(-6, 0, 28, true);
    addBrazier(6, 0, 28, false);
    addBrazier(-6, 0, -6, true);
    addBrazier(6, 0, -6, false);
    addBrazier(-7, 0, -42, true);
    addBrazier(7, 0, -42, true);
    addChandelier(0, 12.2, 24);
    addChandelier(0, 12.2, -6);
    addChandelier(0, 12.2, -40);

    buildChamberGates(15.2);
  }

  // =========================================================================
  // 4. ABYSSAL TEMPLE (Sunken Chasm + Suspended Bridges + Monolith Sanctum)
  // =========================================================================
  else {
    const obsMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.obsidianFloor,
        roughnessMap: textures.cathedralFloorRoughness,
        roughness: 0.55,
        metalness: 0.42,
        envMapIntensity: 0.4,
      })
    );
    const runeMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.runeStoneEmissive,
        emissiveMap: textures.runeStoneEmissive,
        emissive: '#c084fc',
        emissiveIntensity: 1.25,
        roughness: 0.4,
      })
    );

    // Entry Plaza (z = 44..12)
    const entryDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(24, 2, 32)), obsMat);
    entryDeck.position.set(0, -1, 28);
    entryDeck.receiveShadow = true;
    root.add(entryDeck);

    // Suspended Bridges + Monolith Island (z = 12..-22)
    const bridgeCenter = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10, 1.5, 34)), obsMat);
    bridgeCenter.position.set(0, -0.75, -5);
    bridgeCenter.receiveShadow = true;
    const islandL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7, 1.5, 16)), obsMat);
    islandL.position.set(-10.5, 0.25, -6);
    const islandR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7, 1.5, 16)), obsMat);
    islandR.position.set(10.5, 0.25, -6);
    root.add(bridgeCenter, islandL, islandR);
    platforms.push({ minX: -14, maxX: -7, minZ: -14, maxZ: 2, yStart: 1.0, yEnd: 1.0, axis: 'flat' });
    platforms.push({ minX: 7, maxX: 14, minZ: -14, maxZ: 2, yStart: 1.0, yEnd: 1.0, axis: 'flat' });

    // Colossal Eclipse Altar Arena (z = -22..-60)
    const altarFloor = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(18, 16, 2.2, 24)), obsMat);
    altarFloor.position.set(0, -1.1, -42);
    altarFloor.receiveShadow = true;
    root.add(altarFloor);

    const runeSeal = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(10.5, 32)), runeMat);
    runeSeal.rotation.x = -Math.PI / 2;
    runeSeal.position.set(0, 0.03, -44);
    root.add(runeSeal);
    rotatingMeshes.push(runeSeal);

    // Chasm boundary colliders (prevent walking off abyssal edge)
    addWallCollider(-14.5, -6, 2, 108, 12);
    addWallCollider(14.5, -6, 2, 108, 12);
    addWallCollider(0, 44, 30, 2, 12);
    addWallCollider(0, -58, 32, 2, 12);

    // Giant Floating & Grounded Obsidian Monoliths (InstancedMesh)
    const monoGeo = trackGeo(new THREE.CylinderGeometry(0.9, 1.4, 16, 5));
    const instMono = new THREE.InstancedMesh(monoGeo, darkStoneMat, 14);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 14; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const z = 36 - Math.floor(i / 2) * 14;
      const x = side * 12.2;
      dummy.position.set(x, 7.5, z);
      dummy.rotation.set(0, i * 0.7, side * -0.05);
      dummy.updateMatrix();
      instMono.setMatrixAt(i, dummy.matrix);
      addWallCollider(x, z, 2.4, 2.4, 15);
    }
    instMono.instanceMatrix.needsUpdate = true;
    instMono.computeBoundingSphere();
    root.add(instMono);

    addBrazier(-6, 0, 28, true);
    addBrazier(6, 0, 28, false);
    addBrazier(-6, 0, -6, true);
    addBrazier(6, 0, -6, false);
    addBrazier(-8, 0, -44, true);
    addBrazier(8, 0, -44, true);

    buildChamberGates(13.2);
  }

  // Atmospheric floating embers/void dust (zero per-frame alloc)
  let particlePoints: THREE.Points | null = null;
  let particlePos: Float32Array | null = null;
  if (enableParticles) {
    const count = 220;
    particlePos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      particlePos[i * 3] = (Math.random() - 0.5) * 26;
      particlePos[i * 3 + 1] = 0.5 + Math.random() * 11;
      particlePos[i * 3 + 2] = -52 + Math.random() * 94;
    }
    const pGeo = trackGeo(new THREE.BufferGeometry());
    pGeo.setAttribute('position', new THREE.BufferAttribute(particlePos, 3));
    const pMat = trackMat(
      new THREE.PointsMaterial({
        map: textures.softGlow,
        color: def.accentColor,
        size: 0.28,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    particlePoints = new THREE.Points(pGeo, pMat);
    root.add(particlePoints);
  }

  const heightAt = (x: number, z: number, currentY = 0): number => {
    let bestH = 0;
    for (const p of platforms) {
      if (x >= p.minX && x <= p.maxX && z >= p.minZ && z <= p.maxZ) {
        let h = p.yStart;
        if (p.axis === 'z') {
          const t = (z - p.minZ) / Math.max(0.01, p.maxZ - p.minZ);
          h = p.yStart + (p.yEnd - p.yStart) * t;
        } else if (p.axis === 'x') {
          const t = (x - p.minX) / Math.max(0.01, p.maxX - p.minX);
          h = p.yStart + (p.yEnd - p.yStart) * t;
        }
        // Only snap up onto elevated deck if player is near/above or on ramp
        if (h <= currentY + 1.05 && h > bestH) {
          bestH = h;
        }
      }
    }
    return bestH;
  };

  const unlockGate = (chamberIndex: number) => {
    const gate = gates.find((g) => colliders[g.colliderIndex]?.gateIndex === chamberIndex);
    if (!gate || gate.unlocked) return;
    gate.unlocked = true;
    gate.group.visible = false;
    // Deactivate gate collider
    const col = colliders[gate.colliderIndex];
    if (col) {
      col.minX = 9999;
      col.maxX = 9999;
    }
  };

  const updateAtmosphere = (dt: number, elapsed: number) => {
    for (const m of rotatingMeshes) {
      m.rotation.y += dt * 0.45;
      if (m.rotation.x < -1) {
        m.rotation.z += dt * 0.25;
      }
    }
    for (const hz of hazards) {
      const pulse = Math.sin(elapsed * 2.2 + hz.phaseOffset);
      const scale = pulse > 0.55 ? 1.45 : 0.9;
      hz.mesh.scale.set(scale, 1, scale);
    }
    if (particlePoints && particlePos) {
      const attr = particlePoints.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < attr.count; i++) {
        let py = particlePos[i * 3 + 1] + dt * 0.55;
        if (py > 12) py = 0.5;
        particlePos[i * 3 + 1] = py;
      }
      attr.needsUpdate = true;
    }
  };

  return {
    root,
    colliders,
    gates,
    hazards,
    secretChest,
    heightAt,
    unlockGate,
    updateAtmosphere,
    dispose: () => {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}
