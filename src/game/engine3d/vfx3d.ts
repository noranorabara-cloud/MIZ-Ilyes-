import * as THREE from 'three';
import type { SlashStyle } from '../types';

interface SlashArcEffect {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  spinSpeed: number;
}

interface RingBurstEffect {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
}

interface AfterimageEffect {
  group: THREE.Group;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
}

interface WireBeamEffect {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
}

export interface Projectile3D {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  radius: number;
  damage: number;
  fromPlayer: boolean;
  parryable: boolean;
  piercing?: boolean;
  hitEnemyIds?: Set<number>;
  homingTargetId?: number;
  life: number;
}

export interface DropOrb3D {
  mesh: THREE.Group;
  coreMat: THREE.MeshStandardMaterial;
  ringMat: THREE.MeshBasicMaterial;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  kind: 'ore' | 'core';
  amount: number;
  life: number;
  bobPhase: number;
}

export interface MeteorPillar3D {
  warningMesh: THREE.Mesh;
  pillarMesh: THREE.Mesh;
  x: number;
  z: number;
  radius: number;
  damage: number;
  fuse: number;
  impacted: boolean;
  life: number;
}

export class VfxManager3D {
  private group = new THREE.Group();
  private slashGeo: THREE.RingGeometry;
  private slashCoreGeo: THREE.RingGeometry;
  private ringGeo: THREE.RingGeometry;
  private sparkGeo: THREE.OctahedronGeometry;
  private projGeo: THREE.SphereGeometry;
  private needleGeo: THREE.ConeGeometry;
  private bulletGeo: THREE.CylinderGeometry;
  private oreGeo: THREE.OctahedronGeometry;
  private coreGemGeo: THREE.IcosahedronGeometry;
  private orbRingGeo: THREE.RingGeometry;
  private pillarGeo: THREE.CylinderGeometry;
  private warnGeo: THREE.RingGeometry;
  private wireGeo: THREE.CylinderGeometry;
  private ghostTorsoGeo: THREE.CylinderGeometry;
  private ghostHeadGeo: THREE.SphereGeometry;
  private ghostCoatGeo: THREE.ConeGeometry;

  private combatLights: { light: THREE.PointLight; life: number; maxLife: number; baseIntensity: number }[] = [];
  private slashes: SlashArcEffect[] = [];
  private rings: RingBurstEffect[] = [];
  private afterimages: AfterimageEffect[] = [];
  private wires: WireBeamEffect[] = [];
  private sparks: {
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    vx: number;
    vy: number;
    vz: number;
    life: number;
    maxLife: number;
  }[] = [];
  public projectiles: Projectile3D[] = [];
  public dropOrbs: DropOrb3D[] = [];
  public meteors: MeteorPillar3D[] = [];
  public lockReticle: THREE.Group;

  constructor(scene: THREE.Scene) {
    scene.add(this.group);

    this.slashGeo = new THREE.RingGeometry(0.88, 1.98, 24, 1, -Math.PI * 0.52, Math.PI * 1.04);
    this.slashCoreGeo = new THREE.RingGeometry(1.42, 1.85, 24, 1, -Math.PI * 0.46, Math.PI * 0.92);
    this.ringGeo = new THREE.RingGeometry(0.65, 0.92, 28);
    this.sparkGeo = new THREE.OctahedronGeometry(0.12, 0);
    this.projGeo = new THREE.SphereGeometry(0.28, 10, 8);
    this.needleGeo = new THREE.ConeGeometry(0.11, 0.85, 5);
    this.needleGeo.rotateX(Math.PI / 2);
    this.bulletGeo = new THREE.CylinderGeometry(0.055, 0.045, 1.15, 6);
    this.bulletGeo.rotateX(Math.PI / 2);
    this.oreGeo = new THREE.OctahedronGeometry(0.24, 0);
    this.coreGemGeo = new THREE.IcosahedronGeometry(0.26, 0);
    this.orbRingGeo = new THREE.RingGeometry(0.32, 0.42, 18);
    this.pillarGeo = new THREE.CylinderGeometry(1.15, 1.5, 14, 12);
    this.warnGeo = new THREE.RingGeometry(1.75, 2.25, 24);
    this.wireGeo = new THREE.CylinderGeometry(0.032, 0.032, 1, 6);
    this.wireGeo.rotateX(Math.PI / 2);

    this.ghostTorsoGeo = new THREE.CylinderGeometry(0.2, 0.16, 0.72, 8);
    this.ghostHeadGeo = new THREE.SphereGeometry(0.13, 8, 8);
    this.ghostCoatGeo = new THREE.ConeGeometry(0.36, 0.85, 8, 1, true);

    // 3 reusable dynamic combat flash lights (zero shader recompiles during gameplay)
    for (let i = 0; i < 3; i++) {
      const light = new THREE.PointLight('#fb7185', 0, 12, 1.8);
      light.position.set(0, -50, 0);
      this.group.add(light);
      this.combatLights.push({ light, life: 0, maxLife: 0.2, baseIntensity: 0 });
    }

    // 3D Lock-on Reticle
    this.lockReticle = new THREE.Group();
    const lockMat = new THREE.MeshBasicMaterial({
      color: '#fde047',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    const inner = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.88, 24), lockMat);
    inner.rotation.x = -Math.PI / 2;
    const outer = new THREE.Mesh(new THREE.RingGeometry(1.02, 1.14, 4), lockMat);
    outer.rotation.x = -Math.PI / 2;
    this.lockReticle.add(inner, outer);
    this.lockReticle.visible = false;
    this.group.add(this.lockReticle);
  }

  public spawnSlashArc(
    x: number,
    y: number,
    z: number,
    yaw: number,
    style: SlashStyle,
    color: string,
    scale = 1.0
  ): void {
    const mat = new THREE.MeshBasicMaterial({
      color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const mesh = new THREE.Mesh(this.slashGeo, mat);
    mesh.position.set(x, y + 1.08, z);
    mesh.rotation.order = 'YXZ';
    mesh.rotation.y = yaw - Math.PI / 2;

    if (style === 'diagonal_down') {
      mesh.rotation.x = Math.PI / 2 - 0.55;
      mesh.rotation.z = 0.4;
    } else if (style === 'diagonal_up') {
      mesh.rotation.x = Math.PI / 2 + 0.55;
      mesh.rotation.z = -0.35;
    } else if (style === 'uppercut') {
      mesh.rotation.z = Math.PI / 2;
      mesh.rotation.x = 0;
    } else if (style === 'crescent_360' || style === 'void_sever') {
      mesh.rotation.x = -Math.PI / 2;
      scale *= 1.38;
    } else if (style === 'thrust') {
      mesh.rotation.x = -Math.PI / 2;
      mesh.scale.set(scale * 1.45, scale * 0.72, scale);
    } else if (style === 'gunshot') {
      mesh.rotation.x = 0;
      mesh.rotation.y = yaw;
      scale *= 0.42;
      mesh.scale.setScalar(scale);
    } else {
      mesh.rotation.x = -Math.PI / 2 + (Math.random() - 0.5) * 0.28;
    }

    if (style !== 'thrust' && style !== 'gunshot') mesh.scale.setScalar(scale);
    this.group.add(mesh);
    this.slashes.push({
      mesh,
      mat,
      life: 0.25,
      maxLife: 0.25,
      spinSpeed: style === 'crescent_360' || style === 'void_sever' ? 15 : 7,
    });

    // Crisp white-hot razor core edge
    const coreMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const coreMesh = new THREE.Mesh(this.slashCoreGeo, coreMat);
    coreMesh.position.copy(mesh.position);
    coreMesh.rotation.copy(mesh.rotation);
    coreMesh.scale.copy(mesh.scale);
    this.group.add(coreMesh);
    this.slashes.push({
      mesh: coreMesh,
      mat: coreMat,
      life: 0.16,
      maxLife: 0.16,
      spinSpeed: style === 'crescent_360' ? 16 : 8,
    });

    if (style === 'x_rend') {
      const m2 = new THREE.Mesh(this.slashGeo, mat.clone());
      m2.position.copy(mesh.position);
      m2.rotation.copy(mesh.rotation);
      m2.rotation.x = Math.PI / 2 + 0.6;
      m2.scale.setScalar(scale * 0.95);
      this.group.add(m2);
      this.slashes.push({
        mesh: m2,
        mat: m2.material as THREE.MeshBasicMaterial,
        life: 0.24,
        maxLife: 0.24,
        spinSpeed: -8,
      });
    }
  }

  public spawnAfterimage(x: number, y: number, z: number, yaw: number, color = '#7dd3fc'): void {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = yaw;

    const torso = new THREE.Mesh(this.ghostTorsoGeo, mat);
    torso.position.y = 1.15;
    torso.rotation.x = 0.28;
    const head = new THREE.Mesh(this.ghostHeadGeo, mat);
    head.position.set(0, 1.68, 0.12);
    const coat = new THREE.Mesh(this.ghostCoatGeo, mat);
    coat.position.set(0, 0.72, -0.08);
    coat.rotation.x = 0.24;
    g.add(torso, head, coat);

    this.group.add(g);
    this.afterimages.push({
      group: g,
      mat,
      life: 0.24,
      maxLife: 0.24,
    });
  }

  public spawnSnatchWire(
    x1: number,
    y1: number,
    z1: number,
    x2: number,
    y2: number,
    z2: number,
    color = '#f43f5e'
  ): void {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dz = z2 - z1;
    const len = Math.max(0.2, Math.hypot(dx, dy, dz));

    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const mesh = new THREE.Mesh(this.wireGeo, mat);
    mesh.position.set((x1 + x2) * 0.5, (y1 + y2) * 0.5, (z1 + z2) * 0.5);
    mesh.scale.set(1, 1, len);
    mesh.lookAt(x2, y2, z2);
    this.group.add(mesh);
    this.wires.push({
      mesh,
      mat,
      life: 0.24,
      maxLife: 0.24,
    });
  }

  public spawnRing(
    x: number,
    y: number,
    z: number,
    color: string,
    startScale: number,
    endScale: number,
    duration = 0.36
  ): void {
    const mat = new THREE.MeshBasicMaterial({
      color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const mesh = new THREE.Mesh(this.ringGeo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y + 0.08, z);
    mesh.scale.setScalar(startScale);
    this.group.add(mesh);
    this.rings.push({
      mesh,
      mat,
      life: duration,
      maxLife: duration,
      startScale,
      endScale,
    });
  }

  public spawnHitBurst(x: number, y: number, z: number, color: string, count = 8): void {
    const capped = Math.min(12, count);
    for (let i = 0; i < capped; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 1,
        blending: THREE.AdditiveBlending,
      });
      const mesh = new THREE.Mesh(this.sparkGeo, mat);
      mesh.position.set(x, y, z);
      const ang = (i / capped) * Math.PI * 2 + Math.random() * 0.4;
      const spd = 4.5 + Math.random() * 6.5;
      this.group.add(mesh);
      this.sparks.push({
        mesh,
        mat,
        vx: Math.cos(ang) * spd,
        vy: 1.5 + Math.random() * 4.5,
        vz: Math.sin(ang) * spd,
        life: 0.34,
        maxLife: 0.34,
      });
    }
  }

  public spawnCombatLight(
    x: number,
    y: number,
    z: number,
    color: string,
    intensity = 6.5,
    distance = 11,
    duration = 0.24
  ): void {
    let slot = this.combatLights.find((c) => c.life <= 0);
    if (!slot) {
      slot = this.combatLights.reduce((a, b) => (a.life < b.life ? a : b));
    }
    slot.light.position.set(x, y, z);
    slot.light.color.set(color);
    slot.light.distance = distance;
    slot.light.intensity = intensity;
    slot.baseIntensity = intensity;
    slot.life = duration;
    slot.maxLife = Math.max(0.05, duration);
  }

  public spawnDropOrb(
    x: number,
    y: number,
    z: number,
    kind: 'ore' | 'core',
    amount: number
  ): void {
    const color = kind === 'ore' ? '#fb923c' : '#c084fc';
    const coreMat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: kind === 'core' ? 1.5 : 1.15,
      roughness: 0.22,
      metalness: 0.72,
    });
    const ringMat = new THREE.MeshBasicMaterial({
      color: kind === 'ore' ? '#fde68a' : '#f3e8ff',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    const container = new THREE.Group();
    const gem = new THREE.Mesh(kind === 'ore' ? this.oreGeo : this.coreGemGeo, coreMat);
    const halo = new THREE.Mesh(this.orbRingGeo, ringMat);
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = -0.18;
    container.add(gem, halo);
    container.position.set(x, y + 0.55, z);
    this.group.add(container);

    const ang = Math.random() * Math.PI * 2;
    const horiz = 2.0 + Math.random() * 2.4;
    this.dropOrbs.push({
      mesh: container,
      coreMat,
      ringMat,
      x,
      y: y + 0.55,
      z,
      vx: Math.cos(ang) * horiz,
      vy: 6.2 + Math.random() * 2.6,
      vz: Math.sin(ang) * horiz,
      kind,
      amount,
      life: kind === 'core' ? 24 : 20,
      bobPhase: Math.random() * Math.PI * 2,
    });
  }

  public spawnProjectile(opts: {
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    radius: number;
    damage: number;
    color: string;
    fromPlayer: boolean;
    parryable: boolean;
    isNeedle?: boolean;
    isBullet?: boolean;
    piercing?: boolean;
    homingTargetId?: number;
    life?: number;
  }): void {
    const mat = new THREE.MeshBasicMaterial({
      color: opts.color,
      transparent: true,
      opacity: 0.96,
    });
    const geo = opts.isBullet ? this.bulletGeo : opts.isNeedle ? this.needleGeo : this.projGeo;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(opts.x, opts.y, opts.z);
    if (opts.isNeedle || opts.isBullet) {
      mesh.lookAt(opts.x + opts.vx, opts.y + opts.vy, opts.z + opts.vz);
    } else {
      mesh.scale.setScalar(Math.max(0.7, opts.radius * 2.2));
    }
    this.group.add(mesh);
    this.projectiles.push({
      mesh,
      mat,
      x: opts.x,
      y: opts.y,
      z: opts.z,
      vx: opts.vx,
      vy: opts.vy,
      vz: opts.vz,
      radius: opts.radius,
      damage: opts.damage,
      fromPlayer: opts.fromPlayer,
      parryable: opts.parryable,
      piercing: opts.piercing,
      hitEnemyIds: opts.piercing ? new Set<number>() : undefined,
      homingTargetId: opts.homingTargetId,
      life: opts.life ?? 2.8,
    });
  }

  public spawnMeteorPillar(x: number, z: number, damage: number, fuse = 1.0): void {
    const warnMat = new THREE.MeshBasicMaterial({
      color: '#e11d48',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    const warningMesh = new THREE.Mesh(this.warnGeo, warnMat);
    warningMesh.rotation.x = -Math.PI / 2;
    warningMesh.position.set(x, 0.06, z);

    const pillarMat = new THREE.MeshBasicMaterial({
      color: '#a855f7',
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
    });
    const pillarMesh = new THREE.Mesh(this.pillarGeo, pillarMat);
    pillarMesh.position.set(x, 22, z);
    pillarMesh.visible = false;

    this.group.add(warningMesh, pillarMesh);
    this.meteors.push({
      warningMesh,
      pillarMesh,
      x,
      z,
      radius: 2.35,
      damage,
      fuse,
      impacted: false,
      life: fuse + 0.55,
    });
  }

  public update(
    dt: number,
    onMeteorImpact: (x: number, z: number, radius: number, damage: number) => void
  ): void {
    if (this.lockReticle.visible) {
      this.lockReticle.rotation.y += dt * 3.4;
    }

    for (const c of this.combatLights) {
      if (c.life > 0) {
        c.life -= dt;
        if (c.life <= 0) {
          c.light.intensity = 0;
        } else {
          c.light.intensity = c.baseIntensity * (c.life / c.maxLife);
        }
      }
    }

    for (let i = this.slashes.length - 1; i >= 0; i--) {
      const s = this.slashes[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.group.remove(s.mesh);
        s.mat.dispose();
        this.slashes.splice(i, 1);
      } else {
        const t = 1 - s.life / s.maxLife;
        s.mesh.rotation.z += s.spinSpeed * dt;
        s.mesh.scale.multiplyScalar(1 + dt * 1.45);
        s.mat.opacity = 0.92 * (1 - t);
      }
    }

    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      const a = this.afterimages[i];
      a.life -= dt;
      if (a.life <= 0) {
        this.group.remove(a.group);
        a.mat.dispose();
        this.afterimages.splice(i, 1);
      } else {
        a.mat.opacity = 0.42 * (a.life / a.maxLife);
      }
    }

    for (let i = this.wires.length - 1; i >= 0; i--) {
      const w = this.wires[i];
      w.life -= dt;
      if (w.life <= 0) {
        this.group.remove(w.mesh);
        w.mat.dispose();
        this.wires.splice(i, 1);
      } else {
        w.mat.opacity = 0.92 * (w.life / w.maxLife);
      }
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.group.remove(r.mesh);
        r.mat.dispose();
        this.rings.splice(i, 1);
      } else {
        const t = 1 - r.life / r.maxLife;
        const sc = r.startScale + (r.endScale - r.startScale) * t;
        r.mesh.scale.setScalar(sc);
        r.mat.opacity = 0.9 * (1 - t);
      }
    }

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.life -= dt;
      if (sp.life <= 0) {
        this.group.remove(sp.mesh);
        sp.mat.dispose();
        this.sparks.splice(i, 1);
      } else {
        sp.vy -= 14 * dt;
        sp.mesh.position.x += sp.vx * dt;
        sp.mesh.position.y += sp.vy * dt;
        sp.mesh.position.z += sp.vz * dt;
        sp.mat.opacity = sp.life / sp.maxLife;
      }
    }

    for (let i = this.meteors.length - 1; i >= 0; i--) {
      const m = this.meteors[i];
      m.life -= dt;
      m.fuse -= dt;
      if (!m.impacted) {
        const pulse = 0.8 + Math.abs(Math.sin(m.fuse * 14)) * 0.35;
        m.warningMesh.scale.setScalar(pulse);
        if (m.fuse <= 0.12) {
          m.pillarMesh.visible = true;
          m.pillarMesh.position.y = Math.max(7, (m.fuse / 0.12) * 16 + 7);
        }
        if (m.fuse <= 0) {
          m.impacted = true;
          m.pillarMesh.position.y = 7;
          onMeteorImpact(m.x, m.z, m.radius, m.damage);
          this.spawnRing(m.x, 0.05, m.z, '#c084fc', 0.6, 3.6, 0.35);
        }
      } else {
        const pMat = m.pillarMesh.material as THREE.MeshBasicMaterial;
        pMat.opacity = Math.max(0, m.life / 0.55);
      }

      if (m.life <= 0) {
        this.group.remove(m.warningMesh, m.pillarMesh);
        (m.warningMesh.material as THREE.Material).dispose();
        (m.pillarMesh.material as THREE.Material).dispose();
        this.meteors.splice(i, 1);
      }
    }
  }

  public updateDropOrbs(
    dt: number,
    px: number,
    py: number,
    pz: number,
    heightAt: (x: number, z: number, curY: number) => number,
    onCollect: (kind: 'ore' | 'core', amount: number, x: number, y: number, z: number) => void
  ): void {
    const targetY = py + 0.9;
    for (let i = this.dropOrbs.length - 1; i >= 0; i--) {
      const orb = this.dropOrbs[i];
      orb.life -= dt;
      orb.bobPhase += dt * 4.5;
      if (orb.life <= 0) {
        this.group.remove(orb.mesh);
        orb.coreMat.dispose();
        orb.ringMat.dispose();
        this.dropOrbs.splice(i, 1);
        continue;
      }

      const dx = px - orb.x;
      const dy = targetY - orb.y;
      const dz = pz - orb.z;
      const dist = Math.hypot(dx, dy, dz);

      if (dist <= 0.95) {
        onCollect(orb.kind, orb.amount, orb.x, orb.y, orb.z);
        this.group.remove(orb.mesh);
        orb.coreMat.dispose();
        orb.ringMat.dispose();
        this.dropOrbs.splice(i, 1);
        continue;
      }

      if (dist < 5.5) {
        const pull = 13.5;
        orb.vx += ((dx / Math.max(0.01, dist)) * pull - orb.vx) * Math.min(1, dt * 8);
        orb.vy += ((dy / Math.max(0.01, dist)) * pull - orb.vy) * Math.min(1, dt * 8);
        orb.vz += ((dz / Math.max(0.01, dist)) * pull - orb.vz) * Math.min(1, dt * 8);
      } else {
        orb.vy -= 18 * dt;
        orb.vx *= Math.pow(0.18, dt);
        orb.vz *= Math.pow(0.18, dt);
      }

      orb.x += orb.vx * dt;
      orb.y += orb.vy * dt;
      orb.z += orb.vz * dt;

      const floorY = heightAt(orb.x, orb.z, orb.y) + 0.35;
      if (orb.y < floorY && dist >= 5.5) {
        orb.y = floorY;
        orb.vy = orb.vy < -2.2 ? -orb.vy * 0.38 : 0;
      }

      orb.mesh.position.set(orb.x, orb.y + Math.sin(orb.bobPhase) * 0.1, orb.z);
      orb.mesh.rotation.y += dt * 2.8;
    }
  }

  public removeProjectile(index: number): void {
    const p = this.projectiles[index];
    if (!p) return;
    this.group.remove(p.mesh);
    p.mat.dispose();
    this.projectiles.splice(index, 1);
  }

  public clearTransient(): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      this.removeProjectile(i);
    }
    for (const orb of this.dropOrbs) {
      this.group.remove(orb.mesh);
      orb.coreMat.dispose();
      orb.ringMat.dispose();
    }
    this.dropOrbs = [];
    for (const c of this.combatLights) {
      c.life = 0;
      c.light.intensity = 0;
    }
    for (const m of this.meteors) {
      this.group.remove(m.warningMesh, m.pillarMesh);
      (m.warningMesh.material as THREE.Material).dispose();
      (m.pillarMesh.material as THREE.Material).dispose();
    }
    this.meteors = [];
    this.lockReticle.visible = false;
  }

  public dispose(): void {
    this.clearTransient();
    for (const s of this.slashes) {
      this.group.remove(s.mesh);
      s.mat.dispose();
    }
    for (const a of this.afterimages) {
      this.group.remove(a.group);
      a.mat.dispose();
    }
    for (const w of this.wires) {
      this.group.remove(w.mesh);
      w.mat.dispose();
    }
    for (const r of this.rings) {
      this.group.remove(r.mesh);
      r.mat.dispose();
    }
    for (const sp of this.sparks) {
      this.group.remove(sp.mesh);
      sp.mat.dispose();
    }
    this.slashes = [];
    this.afterimages = [];
    this.wires = [];
    this.rings = [];
    this.sparks = [];
    this.slashGeo.dispose();
    this.slashCoreGeo.dispose();
    this.ringGeo.dispose();
    this.sparkGeo.dispose();
    this.projGeo.dispose();
    this.needleGeo.dispose();
    this.bulletGeo.dispose();
    this.oreGeo.dispose();
    this.coreGemGeo.dispose();
    this.orbRingGeo.dispose();
    this.pillarGeo.dispose();
    this.warnGeo.dispose();
    this.wireGeo.dispose();
    this.ghostTorsoGeo.dispose();
    this.ghostHeadGeo.dispose();
    this.ghostCoatGeo.dispose();
    this.lockReticle.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        if (o.material instanceof THREE.Material) o.material.dispose();
      }
    });
  }
}
