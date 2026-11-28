import { BIOMES } from '../data/progression';
import { WEAPONS } from '../data/weapons';
import type { GameSettings, QualityPreset, WeaponId } from '../types';
import type {
  AfterimageGhost,
  EnemyEntity,
  GameWorldState,
  PlayerEntity,
  SlashArcEffect,
} from './worldTypes';

export const VIRTUAL_WIDTH = 1280;
export const VIRTUAL_HEIGHT = 720;

export class GameRenderer {
  private bgCache: Map<string, HTMLImageElement> = new Map();

  constructor() {
    for (const biome of BIOMES) {
      const img = new Image();
      img.src = biome.bgImagePath;
      this.bgCache.set(biome.id, img);
    }
  }

  public render(
    ctx: CanvasRenderingContext2D,
    canvasW: number,
    canvasH: number,
    world: GameWorldState,
    settings: GameSettings
  ): void {
    ctx.save();
    ctx.clearRect(0, 0, canvasW, canvasH);

    const scaleX = canvasW / VIRTUAL_WIDTH;
    const scaleY = canvasH / VIRTUAL_HEIGHT;
    const baseScale = Math.max(scaleX, scaleY);
    const zoom = world.cameraZoom || 1;
    const scale = baseScale * zoom;
    const offsetX = (canvasW - VIRTUAL_WIDTH * scale) * 0.5;
    const offsetY = (canvasH - VIRTUAL_HEIGHT * scale) * 0.5;

    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    let shakeX = 0;
    let shakeY = 0;
    if (world.shakeTimer > 0) {
      const mag = world.shakeIntensity * Math.min(1, world.shakeTimer * 8);
      shakeX = (Math.random() * 2 - 1) * mag;
      shakeY = (Math.random() * 2 - 1) * mag;
    }

    // 1. Parallax Backdrop, Volumetric Rays & Gothic Architecture
    this.drawEnvironment(ctx, world, settings, shakeX * 0.25, shakeY * 0.25);

    // World Space Transform
    ctx.save();
    ctx.translate(-world.cameraX + shakeX, -world.cameraY + shakeY);

    // 2. Sculpted Stone Floor, Ornate Gothic Platforms & Stage Obstacles
    this.drawArenaGeometry(ctx, world, settings);
    this.drawObstacles(ctx, world, settings);

    // 3. Afterimage Ghosts
    for (const ghost of world.ghosts) {
      this.drawAfterimage(ctx, ghost);
    }

    // 4. Multi-Polygon Enemies & Bosses
    for (const enemy of world.enemies) {
      this.drawEnemy(ctx, enemy, world.lockedTargetId === enemy.id);
    }

    // 5. Articulated Anime Protagonist (Kaelen Noctis)
    this.drawProtagonist(ctx, world.player, settings);

    // 6. Weapon Slash Ribbons & VFX
    for (const slash of world.slashes) {
      this.drawSlashArc(ctx, slash);
    }

    // 7. Distinct Animated Projectiles (Orbs, Alchemical Flasks, Skulls, Crescent Waves, Needles, Stars, Bullets)
    for (const proj of world.projectiles) {
      this.drawProjectile(ctx, proj, world.runTimeSec, settings.quality);
    }

    // 7.5. Forging Material Drops (Bloodsteel Ore & Eclipse Cores)
    this.drawMaterialDrops(ctx, world, settings.quality);

    // 8. Pooled Particles
    this.drawParticles(ctx, world, settings.quality);

    // 9. Additive Dynamic Lighting Blooms (Combat Impact / Awakening / Flickering Torches & Candles)
    if (settings.dynamicBloom && settings.quality !== 'low') {
      this.drawDynamicLights(ctx, world, settings);
    }

    // 10. Floating Damage Numbers
    for (const fn of world.floatingNumbers) {
      const alpha = Math.max(0, Math.min(1, fn.life / (fn.maxLife * 0.45)));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `700 ${Math.round(18 * fn.scale)}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#07080c';
      ctx.strokeText(fn.text, fn.x, fn.y);
      ctx.fillStyle = fn.color;
      ctx.fillText(fn.text, fn.x, fn.y);
      ctx.restore();
    }

    // 11. Optional Hitbox Debug
    if (settings.showHitboxes) {
      this.drawDebugHitboxes(ctx, world);
    }

    ctx.restore(); // end world space

    // 12. Low-Lying Mist, Cinematic Vignette & Slow-Mo Tint
    this.drawAtmosphericOverlay(ctx, world, settings);

    ctx.restore();
  }

  private drawEnvironment(
    ctx: CanvasRenderingContext2D,
    world: GameWorldState,
    settings: GameSettings,
    px: number,
    py: number
  ): void {
    const quality = settings.quality;
    const biome = BIOMES[world.biomeIndex] || BIOMES[0];
    const img = this.bgCache.get(biome.id);
    const t = world.runTimeSec;

    ctx.fillStyle = '#06050a';
    ctx.fillRect(0, 0, VIRTUAL_WIDTH, VIRTUAL_HEIGHT);

    if (img && img.complete && img.naturalWidth > 0) {
      const parallaxShift = -(world.cameraX * 0.16) + px;
      const drawW = VIRTUAL_WIDTH * 1.25;
      const drawH = VIRTUAL_HEIGHT;
      const clampedX = Math.max(-VIRTUAL_WIDTH * 0.25, Math.min(0, parallaxShift));
      ctx.drawImage(img, clampedX, py * 0.5, drawW, drawH);
    }

    // Nocturnal atmospheric color grading
    ctx.fillStyle = biome.fogColor;
    ctx.fillRect(0, 0, VIRTUAL_WIDTH, VIRTUAL_HEIGHT);

    // Vampire-Cinema Blood Moon / Silver Moon / Total Eclipse in Parallax Sky
    const moonX = VIRTUAL_WIDTH * 0.72 - world.cameraX * 0.04 + px * 0.4;
    const moonY = 138 + py * 0.3;
    const isBloodMoon =
      biome.id === 'castle' ||
      biome.id === 'belfry' ||
      biome.id === 'opera' ||
      biome.id === 'ballroom';
    const isEclipse = biome.id === 'temple';
    const isCrypt = biome.id === 'catacombs' || biome.id === 'ossuary';
    const moonRadius = isBloodMoon ? 78 : isEclipse ? 74 : 62;

    if (!isCrypt) {
      ctx.save();
      const moonCoreColor = isBloodMoon
        ? 'rgba(225, 29, 72, 0.32)'
        : isEclipse
          ? 'rgba(217, 70, 239, 0.28)'
          : 'rgba(196, 181, 253, 0.22)';
      const halo = ctx.createRadialGradient(moonX, moonY, moonRadius * 0.6, moonX, moonY, moonRadius * 2.8);
      halo.addColorStop(0, moonCoreColor);
      halo.addColorStop(0.55, this.hexWithAlpha(biome.ambientTint, 0.09));
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(moonX, moonY, moonRadius * 2.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = 0.72;
      if (isEclipse) {
        // Blazing crimson-violet corona ring around dark sun
        const corona = ctx.createRadialGradient(moonX, moonY, moonRadius * 0.88, moonX, moonY, moonRadius * 1.22);
        corona.addColorStop(0, '#fda4af');
        corona.addColorStop(0.5, '#e11d48');
        corona.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = corona;
        ctx.beginPath();
        ctx.arc(moonX, moonY, moonRadius * 1.22, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#05030a';
        ctx.beginPath();
        ctx.arc(moonX, moonY, moonRadius * 0.88, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const disc = ctx.createRadialGradient(
          moonX - moonRadius * 0.25,
          moonY - moonRadius * 0.25,
          moonRadius * 0.1,
          moonX,
          moonY,
          moonRadius
        );
        if (isBloodMoon) {
          disc.addColorStop(0, '#fda4af');
          disc.addColorStop(0.55, '#be123c');
          disc.addColorStop(1, '#4c0519');
        } else {
          disc.addColorStop(0, '#f8fafc');
          disc.addColorStop(0.65, '#cbd5e1');
          disc.addColorStop(1, '#475569');
        }
        ctx.fillStyle = disc;
        ctx.beginPath();
        ctx.arc(moonX, moonY, moonRadius, 0, Math.PI * 2);
        ctx.fill();

        // Subtle lunar mare craters
        ctx.fillStyle = isBloodMoon ? 'rgba(45, 5, 18, 0.26)' : 'rgba(30, 41, 59, 0.22)';
        ctx.beginPath();
        ctx.arc(moonX - 16, moonY - 12, moonRadius * 0.28, 0, Math.PI * 2);
        ctx.arc(moonX + 20, moonY + 14, moonRadius * 0.22, 0, Math.PI * 2);
        ctx.arc(moonX - 4, moonY + 24, moonRadius * 0.16, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Animated Vampire Bat Silhouettes gliding past the moon & spires
    if (settings.ambientParticles && quality !== 'low') {
      ctx.save();
      ctx.fillStyle = 'rgba(7, 5, 12, 0.86)';
      const batCount = quality === 'ultra' ? 10 : 7;
      for (let b = 0; b < batCount; b++) {
        const bx = ((b * 230 - t * (34 + (b % 3) * 14) - world.cameraX * 0.12) % 1560 + 1560) % 1560 - 120;
        const by = 68 + ((b * 41) % 135) + Math.sin(t * 2.8 + b * 1.9) * 12;
        const wing = Math.sin(t * 15 + b * 2.1);
        const s = 0.72 + (b % 3) * 0.22;
        ctx.save();
        ctx.translate(bx, by);
        ctx.scale(s, s);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(-7, -8 * wing - 4, -14, -2 * wing);
        ctx.quadraticCurveTo(-7, 2, -2, 3);
        ctx.lineTo(0, 5);
        ctx.lineTo(2, 3);
        ctx.quadraticCurveTo(7, 2, 14, -2 * wing);
        ctx.quadraticCurveTo(7, -8 * wing - 4, 0, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    // Far-Distance Foggy Graveyard Horizon Depth Haze & Silhouette Layer (0.24x Parallax)
    if (quality !== 'low') {
      ctx.save();
      const horizonHaze = ctx.createLinearGradient(0, 230, 0, VIRTUAL_HEIGHT - 110);
      horizonHaze.addColorStop(0, 'rgba(6, 5, 12, 0)');
      horizonHaze.addColorStop(0.58, this.hexWithAlpha(biome.ambientTint, 0.08));
      horizonHaze.addColorStop(0.84, 'rgba(11, 9, 18, 0.52)');
      horizonHaze.addColorStop(1, 'rgba(6, 5, 10, 0.85)');
      ctx.fillStyle = horizonHaze;
      ctx.fillRect(0, 230, VIRTUAL_WIDTH, VIRTUAL_HEIGHT - 340);

      // Distant crooked cemetery headstones, Celtic crosses & mausoleum spires in mist
      const graveShift = -(world.cameraX * 0.24) + px * 0.4;
      const graveBaseY = 584;
      ctx.fillStyle = 'rgba(10, 9, 17, 0.72)';
      for (let g = 0; g < 10; g++) {
        const gx = ((g * 210 + graveShift) % 2100 + 2100) % 2100 - 180;
        const variant = g % 3;
        if (variant === 0) {
          // Crooked gothic headstone
          ctx.save();
          ctx.translate(gx, graveBaseY);
          ctx.rotate(((g % 5) - 2) * 0.045);
          ctx.beginPath();
          ctx.moveTo(-14, 0);
          ctx.lineTo(-12, -52);
          ctx.arc(0, -52, 12, Math.PI, 0);
          ctx.lineTo(14, 0);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        } else if (variant === 1) {
          // Tall cemetery iron cross obelisk
          ctx.fillRect(gx - 4, graveBaseY - 82, 8, 82);
          ctx.fillRect(gx - 18, graveBaseY - 64, 36, 7);
          ctx.fillStyle = this.hexWithAlpha(biome.ambientTint, 0.14);
          ctx.fillRect(gx - 2, graveBaseY - 78, 4, 70);
          ctx.fillStyle = 'rgba(10, 9, 17, 0.72)';
        } else {
          // Distant mausoleum crypt arch
          ctx.beginPath();
          ctx.moveTo(gx - 26, graveBaseY);
          ctx.lineTo(gx - 26, graveBaseY - 62);
          ctx.lineTo(gx, graveBaseY - 94);
          ctx.lineTo(gx + 26, graveBaseY - 62);
          ctx.lineTo(gx + 26, graveBaseY);
          ctx.closePath();
          ctx.fill();
        }
      }

      // Deep background graveyard rolling fog bank
      const deepFogDrift = (t * 16) % 440;
      for (let f = -1; f < 5; f++) {
        const fx = f * 440 - deepFogDrift;
        const fy = 532 + Math.sin(t * 0.45 + f) * 8;
        const fg = ctx.createRadialGradient(fx + 220, fy, 12, fx + 220, fy, 260);
        fg.addColorStop(0, this.hexWithAlpha(biome.ambientTint, 0.14));
        fg.addColorStop(0.5, 'rgba(14, 12, 24, 0.28)');
        fg.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.ellipse(fx + 220, fy, 260, 56, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Volumetric Moonlit Cathedral & Stained-Glass Rays
    if (settings.volumetricRays && quality !== 'low') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const rayShift = -(world.cameraX * 0.28);
      for (let i = 0; i < 6; i++) {
        const rx = ((i * 320 + rayShift) % 1920) - 220;
        const pulse = 0.065 + Math.sin(t * 0.85 + i * 1.4) * 0.025;
        const rayTint =
          i % 2 === 0
            ? biome.ambientTint
            : isBloodMoon || biome.id === 'cathedral'
              ? '#e11d48'
              : biome.particleColor;
        const grad = ctx.createLinearGradient(rx, 0, rx + 180, VIRTUAL_HEIGHT);
        grad.addColorStop(0, this.hexWithAlpha(rayTint, pulse * 1.5));
        grad.addColorStop(0.58, this.hexWithAlpha(rayTint, pulse * 0.55));
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(rx, 0);
        ctx.lineTo(rx + 88, 0);
        ctx.lineTo(rx + 320, VIRTUAL_HEIGHT);
        ctx.lineTo(rx + 132, VIRTUAL_HEIGHT);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // Parallax Mid-Ground Vampire Gothic Architecture & Stage-Specific Relics
    ctx.save();
    const midShift = -(world.cameraX * 0.45);
    for (let i = 0; i < 6; i++) {
      const pillarX = ((i * 380 + midShift) % 2280) - 200;

      if (biome.id === 'forest') {
        // Gnarled Twisted Ironwood Trees & Crooked Cemetery Crosses
        ctx.fillStyle = 'rgba(10, 9, 16, 0.82)';
        ctx.beginPath();
        ctx.moveTo(pillarX - 18, VIRTUAL_HEIGHT);
        ctx.quadraticCurveTo(pillarX - 8, 360, pillarX - 2, 160);
        ctx.quadraticCurveTo(pillarX - 58, 70, pillarX - 108, 36);
        ctx.lineTo(pillarX - 100, 26);
        ctx.quadraticCurveTo(pillarX - 42, 62, pillarX + 12, 128);
        ctx.quadraticCurveTo(pillarX + 74, 62, pillarX + 130, 32);
        ctx.lineTo(pillarX + 136, 44);
        ctx.quadraticCurveTo(pillarX + 68, 86, pillarX + 26, 175);
        ctx.quadraticCurveTo(pillarX + 24, 380, pillarX + 44, VIRTUAL_HEIGHT);
        ctx.closePath();
        ctx.fill();

        // Hanging Wrought-Iron Graveyard Lantern on branch
        const lx = pillarX + 78;
        const swing = Math.sin(t * 1.8 + i) * 5;
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(lx, 88);
        ctx.lineTo(lx + swing, 166);
        ctx.stroke();

        ctx.fillStyle = '#1e1b24';
        ctx.fillRect(lx + swing - 7, 166, 14, 18);
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(lx + swing - 4, 170, 8, 10);
        if (quality !== 'low') {
          const lg = ctx.createRadialGradient(lx + swing, 175, 2, lx + swing, 175, 58);
          lg.addColorStop(0, 'rgba(251, 146, 60, 0.36)');
          lg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = lg;
          ctx.beginPath();
          ctx.arc(lx + swing, 175, 58, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Pointed Gothic Ribbed Archway connecting columns
        ctx.strokeStyle = 'rgba(14, 12, 24, 0.78)';
        ctx.lineWidth = 18;
        ctx.beginPath();
        ctx.moveTo(pillarX + 22, 180);
        ctx.quadraticCurveTo(pillarX + 115, 24, pillarX + 190, 12);
        ctx.quadraticCurveTo(pillarX + 265, 24, pillarX + 362, 180);
        ctx.stroke();

        // Sculpted Gothic Cluster Column
        ctx.fillStyle = 'rgba(10, 9, 17, 0.68)';
        ctx.fillRect(pillarX, 0, 44, VIRTUAL_HEIGHT);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
        ctx.fillRect(pillarX + 39, 0, 5, VIRTUAL_HEIGHT);
        // Column Ribbed Capital & Base
        ctx.fillStyle = 'rgba(16, 14, 27, 0.84)';
        ctx.fillRect(pillarX - 11, 86, 66, 16);
        ctx.fillRect(pillarX - 6, 102, 56, 10);

        if ((biome.id === 'cathedral' || biome.id === 'courtyard') && i % 2 === 0) {
          // Stained-Glass Rose Window Tracery between spires
          const rx = pillarX + 190;
          const ry = 132;
          ctx.save();
          ctx.globalAlpha = 0.24;
          const roseGrad = ctx.createRadialGradient(rx, ry, 6, rx, ry, 58);
          roseGrad.addColorStop(0, biome.id === 'courtyard' ? '#93c5fd' : '#fda4af');
          roseGrad.addColorStop(0.55, biome.id === 'courtyard' ? '#1d4ed8' : '#be123c');
          roseGrad.addColorStop(1, '#312e81');
          ctx.fillStyle = roseGrad;
          ctx.beginPath();
          ctx.arc(rx, ry, 58, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#09070f';
          ctx.lineWidth = 3;
          ctx.stroke();
          for (let sp = 0; sp < 8; sp++) {
            const a = (sp * Math.PI) / 4;
            ctx.beginPath();
            ctx.moveTo(rx, ry);
            ctx.lineTo(rx + Math.cos(a) * 58, ry + Math.sin(a) * 58);
            ctx.stroke();
          }
          ctx.restore();
        } else if (biome.id === 'catacombs' || biome.id === 'ossuary') {
          // Hanging Skull Censer with Ectoplasmic Ghostfire / Frostfire
          const cx = pillarX + 190;
          const sway = Math.sin(t * 1.4 + i) * 7;
          ctx.strokeStyle = this.hexWithAlpha(biome.ambientTint, 0.34);
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(cx, 0);
          ctx.lineTo(cx + sway, 152);
          ctx.stroke();
          ctx.fillStyle = 'rgba(12, 22, 24, 0.9)';
          ctx.fillRect(cx + sway - 14, 152, 28, 36);
          ctx.strokeRect(cx + sway - 14, 152, 28, 36);
          ctx.fillStyle = biome.ambientTint;
          ctx.beginPath();
          ctx.arc(cx + sway, 146, 5, 0, Math.PI * 2);
          ctx.fill();
        } else if (biome.id === 'castle' || biome.id === 'opera' || biome.id === 'ballroom') {
          // Swaying Crimson Velvet Vampire Court Banner + Chandelier glow in Opera/Ballroom
          const bx = pillarX + 190;
          const flutter = Math.sin(t * 2.4 + i * 1.5) * 6;
          ctx.fillStyle = biome.id === 'opera' ? 'rgba(131, 24, 67, 0.72)' : 'rgba(110, 14, 38, 0.72)';
          ctx.strokeStyle = 'rgba(251, 191, 36, 0.38)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(bx - 24, 52);
          ctx.lineTo(bx + 24, 52);
          ctx.lineTo(bx + 24 + flutter, 210);
          ctx.lineTo(bx + flutter * 0.6, 238);
          ctx.lineTo(bx - 24 + flutter, 210);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = 'rgba(251, 191, 36, 0.45)';
          ctx.beginPath();
          ctx.moveTo(bx + flutter * 0.3, 114);
          ctx.lineTo(bx + 10 + flutter * 0.3, 134);
          ctx.lineTo(bx + flutter * 0.3, 154);
          ctx.lineTo(bx - 10 + flutter * 0.3, 134);
          ctx.closePath();
          ctx.fill();
        } else if (biome.id === 'belfry') {
          // Ornate Gothic Clockwork Gears & Swinging Pendulum
          ctx.save();
          ctx.translate(pillarX + 190, 154);
          ctx.rotate(t * 0.22 + i);
          ctx.strokeStyle = 'rgba(244, 63, 94, 0.32)';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(0, 0, 72, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(0, 0, 36, 0, Math.PI * 2);
          ctx.stroke();
          for (let g = 0; g < 8; g++) {
            const a = (g * Math.PI) / 4;
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * 36, Math.sin(a) * 36);
            ctx.lineTo(Math.cos(a) * 86, Math.sin(a) * 86);
            ctx.stroke();
          }
          ctx.restore();

          if (i % 2 === 1) {
            const pAngle = Math.sin(t * 1.6 + i) * 0.28;
            ctx.save();
            ctx.translate(pillarX + 190, 18);
            ctx.rotate(pAngle);
            ctx.strokeStyle = 'rgba(251, 113, 133, 0.38)';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(0, 260);
            ctx.stroke();
            ctx.fillStyle = 'rgba(136, 19, 55, 0.65)';
            ctx.beginPath();
            ctx.moveTo(0, 240);
            ctx.lineTo(26, 268);
            ctx.lineTo(0, 294);
            ctx.lineTo(-26, 268);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }
        } else if (biome.id === 'temple') {
          // Rotating Celestial Eclipse Astrolabe
          ctx.save();
          ctx.translate(pillarX + 190, 148);
          ctx.rotate(-t * 0.25 + i);
          ctx.strokeStyle = 'rgba(217, 70, 239, 0.3)';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(0, 0, 56, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.ellipse(0, 0, 74, 24, t * 0.4, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Background Iron Brazier / Wall Torch Flame on every column (organic multi-harmonic flicker)
      if (quality !== 'low' && biome.id !== 'forest') {
        const flicker = this.getTorchFlicker(t, i * 2.17);
        const flameY = 258;
        const flameX = pillarX + 22;
        ctx.fillStyle = '#1e1b29';
        ctx.beginPath();
        ctx.moveTo(flameX - 11, flameY);
        ctx.lineTo(flameX + 11, flameY);
        ctx.lineTo(flameX + 5, flameY + 14);
        ctx.lineTo(flameX - 5, flameY + 14);
        ctx.closePath();
        ctx.fill();

        const glow = ctx.createRadialGradient(flameX, flameY - 8, 2, flameX, flameY - 8, 76 * flicker);
        glow.addColorStop(0, 'rgba(251, 146, 60, 0.42)');
        glow.addColorStop(0.45, this.hexWithAlpha(biome.particleColor, 0.24));
        glow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(flameX, flameY - 8, 76 * flicker, 0, Math.PI * 2);
        ctx.fill();

        this.drawFlameTear(ctx, flameX, flameY, 5.5, 22, flicker, '#fef08a', '#f97316');
      }
    }
    ctx.restore();
  }

  private drawArenaGeometry(
    ctx: CanvasRenderingContext2D,
    world: GameWorldState,
    settings: GameSettings
  ): void {
    const quality = settings.quality;
    const biome = BIOMES[world.biomeIndex] || BIOMES[0];
    const t = world.runTimeSec;

    // 1. Background Cemetery Fence / Gothic Balustrade / Floor-Level Vampire Props (behind combatants)
    ctx.save();
    for (let fx = 40; fx < world.arenaWidth - 40; fx += 260) {
      if (biome.id === 'forest' || biome.id === 'catacombs' || biome.id === 'courtyard' || biome.id === 'ossuary') {
        // Wrought-iron cemetery fence rail + spears
        ctx.strokeStyle = 'rgba(28, 25, 38, 0.85)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(fx, world.floorY - 46);
        ctx.lineTo(fx + 140, world.floorY - 46);
        ctx.moveTo(fx, world.floorY - 16);
        ctx.lineTo(fx + 140, world.floorY - 16);
        ctx.stroke();
        for (let px = fx + 12; px < fx + 136; px += 22) {
          ctx.beginPath();
          ctx.moveTo(px, world.floorY);
          ctx.lineTo(px, world.floorY - 58);
          ctx.stroke();
          ctx.fillStyle = 'rgba(51, 45, 68, 0.9)';
          ctx.beginPath();
          ctx.moveTo(px, world.floorY - 66);
          ctx.lineTo(px + 3.5, world.floorY - 56);
          ctx.lineTo(px - 3.5, world.floorY - 56);
          ctx.closePath();
          ctx.fill();
        }
        // Crooked tombstone behind iron fence
        ctx.fillStyle = 'rgba(20, 18, 28, 0.88)';
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(fx + 178, world.floorY);
        ctx.lineTo(fx + 180, world.floorY - 48);
        ctx.arc(fx + 196, world.floorY - 48, 16, Math.PI, 0);
        ctx.lineTo(fx + 212, world.floorY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        // Towering Gothic Iron Candelabra behind combat lane
        const cx = fx + 90;
        ctx.strokeStyle = 'rgba(30, 26, 42, 0.92)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx, world.floorY);
        ctx.lineTo(cx, world.floorY - 88);
        ctx.moveTo(cx - 16, world.floorY);
        ctx.lineTo(cx + 16, world.floorY);
        ctx.stroke();
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx - 18, world.floorY - 78);
        ctx.quadraticCurveTo(cx, world.floorY - 62, cx + 18, world.floorY - 78);
        ctx.stroke();
        for (const ox of [-18, 0, 18]) {
          const cy = ox === 0 ? world.floorY - 94 : world.floorY - 84;
          ctx.fillStyle = '#e2e8f0';
          ctx.fillRect(cx + ox - 2, cy, 4, 8);
          const flick = 0.85 + Math.sin(t * 13 + cx + ox) * 0.15;
          if (settings.dynamicBloom && quality !== 'low') {
            const cg = ctx.createRadialGradient(cx + ox, cy - 4, 1, cx + ox, cy - 4, 24 * flick);
            cg.addColorStop(0, this.hexWithAlpha(biome.particleColor, 0.34));
            cg.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = cg;
            ctx.beginPath();
            ctx.arc(cx + ox, cy - 4, 24 * flick, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = '#fde68a';
          ctx.beginPath();
          ctx.moveTo(cx + ox - 2.5, cy);
          ctx.quadraticCurveTo(cx + ox, cy - 10 * flick, cx + ox + 2.5, cy);
          ctx.closePath();
          ctx.fill();
        }
      }

      // Wrought-Iron Wall / Cemetery Torch Sconce with Dancing Multi-Layer Flame every 260px
      const torchX = fx + 218;
      const torchY = world.floorY - 126;
      const torchFlicker = this.getTorchFlicker(t, torchX * 0.13);
      ctx.fillStyle = '#14121d';
      ctx.fillRect(torchX - 3, torchY, 6, 26);
      ctx.beginPath();
      ctx.moveTo(torchX - 8, torchY);
      ctx.lineTo(torchX + 8, torchY);
      ctx.lineTo(torchX + 4, torchY + 8);
      ctx.lineTo(torchX - 4, torchY + 8);
      ctx.closePath();
      ctx.fill();
      this.drawFlameTear(
        ctx,
        torchX,
        torchY,
        6,
        24,
        torchFlicker,
        '#fef08a',
        biome.id === 'catacombs' || biome.id === 'ossuary' ? '#34d399' : '#f97316'
      );
    }
    ctx.restore();

    // 2. Sumptuous Vampire-Cinema Polished Marble / Obsidian Floor
    const floorGrad = ctx.createLinearGradient(0, world.floorY, 0, world.floorY + 150);
    floorGrad.addColorStop(0, biome.floorColor);
    floorGrad.addColorStop(0.35, '#0b0811');
    floorGrad.addColorStop(1, '#030206');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(-100, world.floorY, world.arenaWidth + 200, 320);

    // Ornate Crimson Velvet Runner / Ritual Band along upper floor ledge
    if (
      biome.id === 'cathedral' ||
      biome.id === 'castle' ||
      biome.id === 'belfry' ||
      biome.id === 'opera' ||
      biome.id === 'ballroom'
    ) {
      const carpetGrad = ctx.createLinearGradient(0, world.floorY + 10, 0, world.floorY + 34);
      carpetGrad.addColorStop(0, 'rgba(136, 19, 55, 0.62)');
      carpetGrad.addColorStop(1, 'rgba(76, 5, 25, 0.82)');
      ctx.fillStyle = carpetGrad;
      ctx.fillRect(-100, world.floorY + 10, world.arenaWidth + 200, 24);
      ctx.fillStyle = 'rgba(251, 191, 36, 0.42)';
      ctx.fillRect(-100, world.floorY + 11, world.arenaWidth + 200, 1.5);
      ctx.fillRect(-100, world.floorY + 32, world.arenaWidth + 200, 1.5);
    } else if (biome.id === 'catacombs' || biome.id === 'ossuary' || biome.id === 'temple') {
      ctx.fillStyle = this.hexWithAlpha(biome.ambientTint, 0.14);
      ctx.fillRect(-100, world.floorY + 14, world.arenaWidth + 200, 14);
    }

    // Beveled Carved Top Cornice + Silver-Moonlight Rim Reflection
    ctx.fillStyle = biome.floorTrimColor;
    ctx.fillRect(-100, world.floorY, world.arenaWidth + 200, 9);
    ctx.fillStyle = 'rgba(248, 250, 252, 0.28)';
    ctx.fillRect(-100, world.floorY, world.arenaWidth + 200, 2);
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillRect(-100, world.floorY + 9, world.arenaWidth + 200, 4);

    // Specular Moonlight Marble Reflections & Perspective Flagstone Seams + Inlaid Diamonds
    for (let x = 0; x < world.arenaWidth; x += 88) {
      if (settings.floorReflections && quality !== 'low' && Math.floor(x / 88) % 3 === 0) {
        const sheen = ctx.createLinearGradient(x, world.floorY + 9, x + 44, world.floorY + 95);
        sheen.addColorStop(0, this.hexWithAlpha(biome.ambientTint, 0.12));
        sheen.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = sheen;
        ctx.beginPath();
        ctx.moveTo(x, world.floorY + 9);
        ctx.lineTo(x + 56, world.floorY + 9);
        ctx.lineTo(x + 26, world.floorY + 95);
        ctx.lineTo(x - 24, world.floorY + 95);
        ctx.closePath();
        ctx.fill();
      }

      ctx.strokeStyle = 'rgba(0, 0, 0, 0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, world.floorY + 9);
      ctx.lineTo(x - 24, world.floorY + 86);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(x - 12, world.floorY + 38);
      ctx.lineTo(x + 76, world.floorY + 38);
      ctx.stroke();

      // Engraved gothic diamond medallion every 2nd slab
      if (Math.floor(x / 88) % 2 === 0) {
        ctx.fillStyle = this.hexWithAlpha(biome.ambientTint, 0.35);
        ctx.beginPath();
        ctx.moveTo(x + 44, world.floorY + 16);
        ctx.lineTo(x + 50, world.floorY + 22);
        ctx.lineTo(x + 44, world.floorY + 28);
        ctx.lineTo(x + 38, world.floorY + 22);
        ctx.closePath();
        ctx.fill();
      }

      // Jagged marble vein / moss / root crack
      ctx.strokeStyle =
        biome.id === 'forest' ? 'rgba(74, 222, 128, 0.16)' : 'rgba(225, 29, 72, 0.16)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x + 20, world.floorY + 42);
      ctx.lineTo(x + 32, world.floorY + 54);
      ctx.lineTo(x + 26, world.floorY + 68);
      ctx.stroke();
    }

    // Multi-Layer Volumetric Graveyard Ground Fog Shader skimming along the floor
    if (quality !== 'low') {
      ctx.save();
      const fogLayers = quality === 'ultra' ? 4 : 3;
      for (let m = 0; m < fogLayers; m++) {
        const speed = 18 + m * 11;
        const drift = (t * speed) % 460;
        const mistY = world.floorY - 8 + m * 5;
        const fogAlpha = m % 2 === 0 ? 0.085 : 0.055;
        for (let mx = -300; mx < world.arenaWidth + 300; mx += 460) {
          const cx = mx + drift;
          const cy = mistY + Math.sin(t * 0.9 + mx * 0.01 + m) * 3;
          const mg = ctx.createRadialGradient(cx, cy, 10, cx, cy, 210);
          mg.addColorStop(0, this.hexWithAlpha(biome.ambientTint, fogAlpha * 1.35));
          mg.addColorStop(0.55, this.hexWithAlpha(biome.particleColor, fogAlpha * 0.55));
          mg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = mg;
          ctx.beginPath();
          ctx.ellipse(cx, cy, 210, 22 + m * 4, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // 3. Ornate Vampire-Gothic Wrought-Iron & Stone Balconies (Platforms)
    for (let idx = 0; idx < world.platforms.length; idx++) {
      const plat = world.platforms[idx];

      // Drop shadow beneath balcony
      ctx.fillStyle = 'rgba(0,0,0,0.52)';
      ctx.fillRect(plat.x + 6, plat.y + plat.h, plat.w - 12, 10);

      // Wrought-iron filigree spiked railing behind ledge
      ctx.strokeStyle = 'rgba(38, 34, 54, 0.85)';
      ctx.lineWidth = 1.6;
      for (let rx = plat.x + 18; rx < plat.x + plat.w - 14; rx += 22) {
        ctx.beginPath();
        ctx.moveTo(rx, plat.y);
        ctx.lineTo(rx, plat.y - 14);
        ctx.stroke();
        ctx.fillStyle = biome.floorTrimColor;
        ctx.beginPath();
        ctx.moveTo(rx, plat.y - 18);
        ctx.lineTo(rx + 2.5, plat.y - 13);
        ctx.lineTo(rx - 2.5, plat.y - 13);
        ctx.closePath();
        ctx.fill();
      }
      ctx.beginPath();
      ctx.moveTo(plat.x + 12, plat.y - 8);
      ctx.lineTo(plat.x + plat.w - 12, plat.y - 8);
      ctx.stroke();

      // Main carved obsidian/stone beam
      const slabGrad = ctx.createLinearGradient(plat.x, plat.y, plat.x, plat.y + plat.h + 10);
      slabGrad.addColorStop(0, biome.floorColor);
      slabGrad.addColorStop(1, '#07060c');
      ctx.fillStyle = slabGrad;
      ctx.beginPath();
      ctx.moveTo(plat.x - 8, plat.y);
      ctx.lineTo(plat.x + plat.w + 8, plat.y);
      ctx.lineTo(plat.x + plat.w - 4, plat.y + plat.h + 5);
      ctx.lineTo(plat.x + 4, plat.y + plat.h + 5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#050408';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Ornate top cornice + moonlight highlight
      ctx.fillStyle = biome.floorTrimColor;
      ctx.fillRect(plat.x - 10, plat.y, plat.w + 20, 5);
      ctx.fillStyle = 'rgba(248, 250, 252, 0.28)';
      ctx.fillRect(plat.x - 10, plat.y, plat.w + 20, 1.5);

      // Carved stone brick joints
      ctx.strokeStyle = 'rgba(0,0,0,0.65)';
      ctx.lineWidth = 1.6;
      for (let bx = plat.x + 28; bx < plat.x + plat.w - 14; bx += 36) {
        ctx.beginPath();
        ctx.moveTo(bx, plat.y + 5);
        ctx.lineTo(bx, plat.y + plat.h + 4);
        ctx.stroke();
      }

      // Glowing vampire crest diamond inlay at center
      const midX = plat.x + plat.w * 0.5;
      ctx.fillStyle = biome.ambientTint;
      ctx.beginPath();
      ctx.moveTo(midX, plat.y + 7);
      ctx.lineTo(midX + 7, plat.y + 12.5);
      ctx.lineTo(midX, plat.y + 18);
      ctx.lineTo(midX - 7, plat.y + 12.5);
      ctx.closePath();
      ctx.fill();

      // Hanging Gothic Trefoil Arch Corbels & Crimson Velvet / Iron Filigree
      ctx.fillStyle = '#0a0811';
      ctx.strokeStyle = this.hexWithAlpha(biome.ambientTint, 0.32);
      ctx.lineWidth = 1.4;
      for (const sideX of [plat.x + 20, plat.x + plat.w - 20]) {
        const dir = sideX < midX ? 1 : -1;
        ctx.beginPath();
        ctx.moveTo(sideX - dir * 10, plat.y + plat.h + 4);
        ctx.lineTo(sideX + dir * 28, plat.y + plat.h + 4);
        ctx.quadraticCurveTo(sideX + dir * 5, plat.y + plat.h + 15, sideX - dir * 4, plat.y + plat.h + 32);
        ctx.lineTo(sideX - dir * 10, plat.y + plat.h + 20);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Flickering Gothic Candle Sconces on Balcony Ends
      for (const endX of [plat.x + 6, plat.x + plat.w - 6]) {
        ctx.fillStyle = '#272336';
        ctx.fillRect(endX - 2.5, plat.y - 14, 5, 14);
        if (quality !== 'low') {
          const flick = 0.8 + Math.sin(t * 14 + endX) * 0.2;
          const cg = ctx.createRadialGradient(endX, plat.y - 17, 1, endX, plat.y - 17, 32 * flick);
          cg.addColorStop(0, this.hexWithAlpha(biome.particleColor, 0.48));
          cg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = cg;
          ctx.beginPath();
          ctx.arc(endX, plat.y - 17, 32 * flick, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#fde68a';
        ctx.beginPath();
        ctx.moveTo(endX - 2.5, plat.y - 14);
        ctx.quadraticCurveTo(endX, plat.y - 24, endX + 2.5, plat.y - 14);
        ctx.closePath();
        ctx.fill();
      }
    }

    // 4. Arena Boundary Blood-Seal Obelisks
    ctx.save();
    for (const bx of [24, world.arenaWidth - 24]) {
      const grad = ctx.createLinearGradient(bx - 20, 0, bx + 20, 0);
      grad.addColorStop(0, 'rgba(225, 29, 72, 0)');
      grad.addColorStop(0.5, 'rgba(225, 29, 72, 0.45)');
      grad.addColorStop(1, 'rgba(225, 29, 72, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(bx - 20, world.floorY - 340, 40, 340);
    }
    ctx.restore();
  }

  private drawObstacles(
    ctx: CanvasRenderingContext2D,
    world: GameWorldState,
    settings: GameSettings
  ): void {
    const t = world.runTimeSec;
    for (const obs of world.obstacles) {
      if (obs.destroyed) continue;
      ctx.save();

      if (obs.type === 'crimson_spikes') {
        const halfW = obs.width * 0.5;
        ctx.fillStyle = '#09070e';
        ctx.fillRect(obs.x - halfW, obs.y - 4, obs.width, 6);
        const count = Math.max(4, Math.floor(obs.width / 16));
        const step = obs.width / count;
        for (let i = 0; i < count; i++) {
          const sx = obs.x - halfW + i * step + step * 0.5;
          const h = obs.height + (i % 2 === 0 ? 4 : -4);
          ctx.fillStyle = '#1f121b';
          ctx.strokeStyle = '#e11d48';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(sx - step * 0.42, obs.y);
          ctx.lineTo(sx, obs.y - h);
          ctx.lineTo(sx + step * 0.42, obs.y);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#fda4af';
          ctx.beginPath();
          ctx.moveTo(sx - 1.5, obs.y - h + 8);
          ctx.lineTo(sx, obs.y - h);
          ctx.lineTo(sx + 1.5, obs.y - h + 8);
          ctx.closePath();
          ctx.fill();
        }
      } else if (obs.type === 'cursed_pillar') {
        const flash = obs.hitFlash > 0;
        const hw = obs.width * 0.5;
        // Obsidian Relic Pillar + Glowing Crimson Core Rune (breakable cover)
        ctx.fillStyle = flash ? '#ffffff' : '#1b1d2b';
        ctx.strokeStyle = flash ? '#ffffff' : '#09090d';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(obs.x - hw, obs.y);
        ctx.lineTo(obs.x - hw + 6, obs.y - obs.height);
        ctx.lineTo(obs.x + hw - 6, obs.y - obs.height);
        ctx.lineTo(obs.x + hw, obs.y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Topped Gothic Urn Cap + Blood Crystal
        ctx.fillStyle = flash ? '#ffffff' : '#334155';
        ctx.fillRect(obs.x - hw - 2, obs.y - obs.height - 6, obs.width + 4, 8);
        ctx.fillStyle = flash ? '#ffffff' : '#e11d48';
        ctx.beginPath();
        ctx.moveTo(obs.x, obs.y - obs.height * 0.68);
        ctx.lineTo(obs.x + 8, obs.y - obs.height * 0.5);
        ctx.lineTo(obs.x, obs.y - obs.height * 0.32);
        ctx.lineTo(obs.x - 8, obs.y - obs.height * 0.5);
        ctx.closePath();
        ctx.fill();

        if (obs.hp < obs.maxHp) {
          ctx.fillStyle = 'rgba(0,0,0,0.8)';
          ctx.fillRect(obs.x - 20, obs.y - obs.height - 16, 40, 4);
          ctx.fillStyle = '#fb7185';
          ctx.fillRect(obs.x - 20, obs.y - obs.height - 16, 40 * (obs.hp / obs.maxHp), 4);
        }
      } else if (obs.type === 'swinging_pendulum') {
        ctx.translate(obs.x, obs.y);
        ctx.rotate(obs.angle);
        // Iron chain rod
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, 265);
        ctx.stroke();

        // Sweeping Crescent Guillotine Blade
        if (settings.dynamicBloom && settings.quality !== 'low') {
          ctx.shadowColor = '#f43f5e';
          ctx.shadowBlur = 12;
        }
        ctx.fillStyle = '#1e293b';
        ctx.strokeStyle = '#fb7185';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-36, 250);
        ctx.quadraticCurveTo(0, 296, 36, 250);
        ctx.quadraticCurveTo(0, 266, -36, 250);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#e11d48';
        ctx.beginPath();
        ctx.arc(0, 262, 6, 0, Math.PI * 2);
        ctx.fill();
      } else if (obs.type === 'blood_vent') {
        const cycle = obs.timer % 4.4;
        const warning = cycle >= 2.3 && cycle < 3.2;
        const erupting = obs.activeHazard;

        // Carved Grate
        ctx.fillStyle = '#130b14';
        ctx.strokeStyle = erupting ? '#fb7185' : warning ? '#f59e0b' : '#4c1d32';
        ctx.lineWidth = 2;
        ctx.fillRect(obs.x - obs.width * 0.45, obs.y - 8, obs.width * 0.9, 10);
        ctx.strokeRect(obs.x - obs.width * 0.45, obs.y - 8, obs.width * 0.9, 10);

        if (warning) {
          const pulse = 0.4 + Math.sin(t * 22) * 0.3;
          ctx.fillStyle = `rgba(251, 113, 133, ${pulse})`;
          ctx.fillRect(obs.x - obs.width * 0.35, obs.y - 24, obs.width * 0.7, 16);
        } else if (erupting) {
          const pillarGrad = ctx.createLinearGradient(obs.x, obs.y, obs.x, obs.y - obs.height);
          pillarGrad.addColorStop(0, 'rgba(225, 29, 72, 0.9)');
          pillarGrad.addColorStop(0.55, 'rgba(244, 63, 94, 0.65)');
          pillarGrad.addColorStop(1, 'rgba(253, 164, 175, 0)');
          ctx.fillStyle = pillarGrad;
          ctx.fillRect(obs.x - obs.width * 0.34, obs.y - obs.height, obs.width * 0.68, obs.height);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
          ctx.fillRect(obs.x - 6, obs.y - obs.height * 0.85, 12, obs.height * 0.85);
        }
      }

      ctx.restore();
    }
  }

  private drawProtagonist(
    ctx: CanvasRenderingContext2D,
    p: PlayerEntity,
    settings: GameSettings
  ): void {
    ctx.save();
    ctx.translate(p.x, p.y);

    // Ground contact shadow
    if (p.grounded) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
      ctx.beginPath();
      ctx.ellipse(0, 2, 28, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Eclipse Awakening Aura
    if (p.eclipseTriggerTimer > 0) {
      const pulse = 1 + Math.sin(p.animTime * 16) * 0.08;
      ctx.save();
      ctx.strokeStyle = 'rgba(225, 29, 72, 0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, -48, 38 * pulse, 58 * pulse, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(225, 29, 72, 0.16)';
      ctx.fill();
      ctx.restore();
    }

    if (p.dodgeIframes > 0) ctx.globalAlpha = 0.62;
    ctx.scale(p.facing * p.squashX, p.squashY);

    let torsoLean = 0.05;
    let bodyOffsetY = 0;
    let armAngle = 0.35;
    let offhandAngle = -0.35;
    let weaponSpin = 0;
    let legStride = 0;
    let kneeBend = 0;
    const isAttacking = p.action === 'attack' || p.action === 'counter';

    if (p.action === 'idle') {
      const breathe = Math.sin(p.animTime * 3.5);
      bodyOffsetY = breathe * 2.2;
      if (p.weapon === 'sword') {
        torsoLean = 0.04;
        armAngle = 0.44 + breathe * 0.05;
        offhandAngle = -0.18 + breathe * 0.04;
      } else if (p.weapon === 'scythe') {
        torsoLean = -0.04;
        armAngle = -0.78 + breathe * 0.04;
        offhandAngle = 0.25 - breathe * 0.04;
      } else if (p.weapon === 'twin_pistols') {
        // Gunslinger Dante-inspired crossed/ready dual pistol stance
        torsoLean = 0.06;
        bodyOffsetY = breathe * 2;
        armAngle = -0.35 + breathe * 0.05;
        offhandAngle = -0.82 - breathe * 0.05;
      } else {
        // Dual Blades crouched assassin ready stance
        torsoLean = 0.16;
        bodyOffsetY = 3 + breathe * 1.8;
        armAngle = 0.2 + breathe * 0.08;
        offhandAngle = -1.15 - breathe * 0.06;
      }
    } else if (p.action === 'run') {
      torsoLean = p.weapon === 'dual_blades' ? 0.38 : 0.28;
      bodyOffsetY = Math.abs(Math.sin(p.animTime * 14)) * -5;
      legStride = Math.sin(p.animTime * 14) * 19;
      kneeBend = Math.cos(p.animTime * 14) * 6;
      if (p.weapon === 'scythe') {
        armAngle = -1.9 + Math.sin(p.animTime * 14) * 0.14;
        offhandAngle = 0.45 - Math.sin(p.animTime * 14) * 0.2;
      } else if (p.weapon === 'dual_blades') {
        armAngle = -2.2 + Math.sin(p.animTime * 14) * 0.18;
        offhandAngle = -2.45 - Math.sin(p.animTime * 14) * 0.18;
      } else if (p.weapon === 'twin_pistols') {
        armAngle = -0.4 + Math.sin(p.animTime * 14) * 0.22;
        offhandAngle = -1.25 - Math.sin(p.animTime * 14) * 0.22;
      } else {
        armAngle = -0.42 + Math.sin(p.animTime * 14) * 0.28;
        offhandAngle = 0.5 - Math.sin(p.animTime * 14) * 0.28;
      }
    } else if (p.action === 'jump') {
      torsoLean = 0.16;
      legStride = 10;
      kneeBend = 11;
      armAngle = -0.65;
      offhandAngle = -1.2;
    } else if (p.action === 'fall') {
      torsoLean = -0.08;
      legStride = -6;
      kneeBend = 6;
      armAngle = -1.05;
      offhandAngle = 0.45;
    } else if (p.action === 'dodge') {
      torsoLean = 0.62;
      bodyOffsetY = 8;
      legStride = 17;
      armAngle = -1.45;
      offhandAngle = -2.2;
    } else if (p.action === 'parry') {
      torsoLean = -0.14;
      armAngle = p.weapon === 'scythe' ? -0.45 : -0.95;
      offhandAngle = 0.65;
    } else if (p.action === 'hit') {
      torsoLean = -0.35;
      armAngle = 0.7;
      offhandAngle = 0.9;
    } else if (p.action === 'dead') {
      ctx.rotate(-Math.PI * 0.46);
      bodyOffsetY = 18;
    } else if (isAttacking && p.currentMove) {
      const m = p.currentMove;
      const inStartup = p.moveElapsed < m.startup;
      const inActive = p.moveElapsed >= m.startup && p.moveElapsed <= m.startup + m.active;
      const startupT = Math.min(1, p.moveElapsed / Math.max(0.01, m.startup));
      const activeT = Math.max(0, Math.min(1, (p.moveElapsed - m.startup) / Math.max(0.01, m.active)));
      const recT = Math.max(
        0,
        Math.min(1, (p.moveElapsed - m.startup - m.active) / Math.max(0.01, m.recovery))
      );

      switch (m.slashStyle) {
        case 'diagonal_down': {
          if (inStartup) {
            torsoLean = -0.18 * startupT;
            armAngle = -1.95 - (m.isFinisher ? 0.35 : 0) * startupT;
            offhandAngle = -1.6;
            legStride = 5;
          } else if (inActive) {
            torsoLean = 0.48;
            armAngle = -1.85 + activeT * 2.85;
            offhandAngle = -1.4 + activeT * 2.2;
            legStride = 18;
            kneeBend = 9;
          } else {
            torsoLean = 0.42 * (1 - recT * 0.6);
            armAngle = 1.0 - recT * 0.4;
            offhandAngle = 0.8 - recT * 0.5;
            legStride = 15 * (1 - recT * 0.5);
          }
          break;
        }
        case 'diagonal_up': {
          if (inStartup) {
            torsoLean = 0.22;
            bodyOffsetY = 5;
            armAngle = 1.15;
            offhandAngle = 0.8;
          } else if (inActive) {
            torsoLean = -0.08;
            armAngle = 1.1 - activeT * 2.75;
            offhandAngle = 0.7 - activeT * 2.1;
            legStride = 15;
          } else {
            torsoLean = -0.05 * (1 - recT);
            armAngle = -1.65 + recT * 0.9;
            offhandAngle = -1.4 + recT * 0.8;
          }
          break;
        }
        case 'horizontal': {
          if (inStartup) {
            torsoLean = -0.12;
            armAngle = -1.15;
            offhandAngle = 0.55;
            legStride = 6;
          } else if (inActive) {
            torsoLean = 0.36;
            armAngle = -0.85 + activeT * 1.45;
            offhandAngle = 0.7 - activeT * 2.2;
            legStride = 17;
            kneeBend = 7;
          } else {
            torsoLean = 0.25 * (1 - recT * 0.7);
            armAngle = 0.6 - recT * 0.2;
            offhandAngle = -1.5 + recT * 0.9;
          }
          break;
        }
        case 'uppercut': {
          if (inStartup) {
            torsoLean = 0.28;
            bodyOffsetY = 9;
            armAngle = 1.25;
            offhandAngle = 1.1;
            kneeBend = 12;
          } else if (inActive) {
            torsoLean = -0.22;
            armAngle = 1.1 - activeT * 2.95;
            offhandAngle = 0.9 - activeT * 2.7;
            legStride = 12;
          } else {
            torsoLean = -0.12 * (1 - recT);
            armAngle = -1.85 + recT * 0.7;
            offhandAngle = -1.8 + recT * 0.8;
          }
          break;
        }
        case 'thrust': {
          if (inStartup) {
            torsoLean = 0.12;
            armAngle = -0.55;
            offhandAngle = -1.4;
            bodyOffsetY = 4;
          } else if (inActive) {
            torsoLean = 0.56;
            bodyOffsetY = 6;
            armAngle = 0.04;
            offhandAngle = -2.35;
            legStride = 22;
            kneeBend = 10;
          } else {
            torsoLean = 0.4 * (1 - recT * 0.75);
            armAngle = 0.04 + recT * 0.25;
            offhandAngle = -2.0 + recT * 1.2;
          }
          break;
        }
        case 'dive_slam': {
          torsoLean = 0.54;
          bodyOffsetY = 4;
          legStride = 12;
          kneeBend = 11;
          armAngle = inStartup ? -1.4 : 1.25;
          offhandAngle = inStartup ? -1.6 : 1.05;
          weaponSpin = inActive ? activeT * Math.PI * 0.4 : 0;
          break;
        }
        case 'crescent_360': {
          torsoLean = inActive ? 0.34 : 0.14;
          bodyOffsetY = inActive ? -3 : 2;
          legStride = inActive ? 16 : 8;
          armAngle = inStartup ? -1.6 : -0.35 + activeT * 1.2;
          offhandAngle = inStartup ? 1.0 : -2.1;
          weaponSpin = inActive ? activeT * Math.PI * 4 : 0;
          break;
        }
        case 'pull_hook': {
          if (inStartup) {
            torsoLean = 0.32;
            armAngle = -0.35;
            offhandAngle = -1.2;
            legStride = 14;
          } else if (inActive) {
            // Dramatic reaper yank lean-back!
            torsoLean = -0.26;
            armAngle = -0.1 - activeT * 1.45;
            offhandAngle = 0.65;
            legStride = 18;
          } else {
            torsoLean = -0.15 * (1 - recT);
            armAngle = -1.4 + recT * 0.8;
            offhandAngle = 0.4;
          }
          break;
        }
        case 'flurry': {
          const flutter = Math.sin(p.moveElapsed * 68);
          torsoLean = 0.38;
          bodyOffsetY = 4;
          legStride = 16;
          kneeBend = 8;
          armAngle = -0.15 + flutter * 0.85;
          offhandAngle = -0.25 - flutter * 0.95;
          break;
        }
        case 'x_rend': {
          if (inStartup) {
            torsoLean = 0.18;
            armAngle = -1.75;
            offhandAngle = 1.25;
          } else if (inActive) {
            torsoLean = 0.45;
            armAngle = -1.6 + activeT * 2.55;
            offhandAngle = 1.1 - activeT * 2.55;
            legStride = 19;
            kneeBend = 8;
          } else {
            torsoLean = 0.3 * (1 - recT * 0.7);
            armAngle = 0.95 - recT * 0.4;
            offhandAngle = -1.45 + recT * 0.7;
          }
          break;
        }
        case 'void_sever': {
          if (inStartup) {
            // Crouched iaido sheathe coil!
            torsoLean = 0.44;
            bodyOffsetY = 10;
            kneeBend = 14;
            armAngle = 1.45;
            offhandAngle = 0.6;
          } else if (inActive) {
            // Lightning dash sever extension!
            torsoLean = 0.62;
            bodyOffsetY = 6;
            legStride = 24;
            armAngle = -0.12;
            offhandAngle = -2.4;
          } else {
            // Stylish iaido blade flick recovery
            torsoLean = 0.2 * (1 - recT);
            armAngle = recT < 0.5 ? -0.35 : 0.85;
            offhandAngle = -1.2 + recT * 0.7;
          }
          break;
        }
        case 'gunshot': {
          if (m.id === 'pistols_air_h') {
            // Iconic DMC Rainstorm upside-down dual downward fire spin
            torsoLean = Math.PI + Math.sin(p.moveElapsed * 26) * 0.25;
            bodyOffsetY = -12;
            armAngle = 0.15 + Math.sin(p.moveElapsed * 35) * 0.32;
            offhandAngle = -0.15 - Math.sin(p.moveElapsed * 35) * 0.32;
            legStride = 8;
          } else if (m.id === 'pistols_h2' || m.id === 'pistols_special') {
            // Iconic Jackpot twin extended arm aim with kickback
            const kick = inActive ? Math.sin(activeT * Math.PI * 4) * 0.14 : 0;
            torsoLean = -0.06;
            armAngle = -0.05 - kick;
            offhandAngle = -0.02 + kick;
            legStride = 14;
          } else {
            // Alternating rapid gunslinger shot poses
            const alt = Math.floor(p.moveElapsed * 14) % 2 === 0;
            const recoil = inActive ? (1 - activeT) * 0.24 : 0;
            torsoLean = 0.1;
            armAngle = (alt ? -0.04 : -0.75) - recoil;
            offhandAngle = (alt ? -0.82 : 0.04) - recoil;
            legStride = 12;
          }
          break;
        }
      }
    }

    const flash = p.hitFlash > 0;
    const outline = flash ? '#ffffff' : '#09090d';
    const wDef = WEAPONS[p.weapon];

    // Flowing Victorian Coat Tails (multi-polygon inner crimson lining + outer obsidian tail)
    ctx.save();
    ctx.translate(-4, -46 + bodyOffsetY);
    const tailSwing = p.coatTrailAngle;
    if (!flash) {
      ctx.fillStyle = '#881337';
      ctx.beginPath();
      ctx.moveTo(-4, 4);
      ctx.quadraticCurveTo(-20 + tailSwing * 20, 22, -24 + tailSwing * 26, 44);
      ctx.lineTo(-4 + tailSwing * 14, 42);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = flash ? '#ffffff' : '#161822';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6, 0);
    ctx.quadraticCurveTo(-26 + tailSwing * 18, 22, -34 + tailSwing * 30, 44);
    ctx.lineTo(-10 + tailSwing * 14, 41);
    ctx.lineTo(4, 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (!flash) {
      ctx.strokeStyle = wDef.accentColor;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-32 + tailSwing * 28, 42);
      ctx.lineTo(-10 + tailSwing * 14, 39);
      ctx.stroke();
    }
    ctx.restore();

    // Articulated Multi-Segment Boots (thigh + knee + shin + armored boot)
    const drawArticulatedBoot = (stride: number, darker: boolean) => {
      ctx.save();
      ctx.translate(0, -34 + bodyOffsetY);
      const kneeX = stride * 0.55 + Math.abs(kneeBend) * 0.4;
      const kneeY = 16 - Math.abs(kneeBend) * 0.25;
      const footX = stride;
      const footY = 34;

      ctx.strokeStyle = outline;
      ctx.lineWidth = 1.8;
      ctx.fillStyle = flash ? '#ffffff' : darker ? '#11131a' : '#1f2433';

      ctx.beginPath();
      ctx.moveTo(-5, 0);
      ctx.lineTo(5, 0);
      ctx.lineTo(kneeX + 4.5, kneeY);
      ctx.lineTo(kneeX - 4.5, kneeY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = flash ? '#ffffff' : darker ? '#0b0d12' : '#141720';
      ctx.beginPath();
      ctx.moveTo(kneeX - 4, kneeY);
      ctx.lineTo(kneeX + 4, kneeY);
      ctx.lineTo(footX + 7, footY);
      ctx.lineTo(footX - 4, footY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (!flash) {
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(kneeX - 3, kneeY + 1, 6, 2.5);
      }
      ctx.restore();
    };
    drawArticulatedBoot(-legStride, true);
    drawArticulatedBoot(legStride, false);

    // Crimson Scarf Trail
    ctx.save();
    ctx.translate(-2, -68 + bodyOffsetY);
    ctx.fillStyle = flash ? '#ffffff' : '#be123c';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-24 + p.hairTrailAngle * 15, -5, -42 + p.hairTrailAngle * 26, 9);
    ctx.lineTo(-34 + p.hairTrailAngle * 22, 14);
    ctx.quadraticCurveTo(-18 + p.hairTrailAngle * 12, 10, -2, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Torso (Sculpted Victorian Combat Coat + Chest Harness + High Collar)
    ctx.save();
    ctx.translate(0, -35 + bodyOffsetY);
    ctx.rotate(torsoLean);

    // Helper: Articulated Hunter Arm (Upper Sleeve -> Elbow -> Silver/Leather Bracer -> Hand & Fingers)
    const drawHunterArm = (
      shoulderX: number,
      shoulderY: number,
      upperAngle: number,
      elbowBend: number,
      isLead: boolean,
      spinWeapon: number
    ) => {
      ctx.save();
      ctx.translate(shoulderX, shoulderY);
      ctx.rotate(upperAngle);

      const upperLen = 11.5;
      const foreLen = 11.5;

      // Upper sleeve + subtle shoulder pauldron trim
      ctx.fillStyle = flash ? '#ffffff' : isLead ? '#272b3a' : '#1b1f2c';
      ctx.strokeStyle = outline;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-3.5, -4);
      ctx.lineTo(upperLen, -3.4);
      ctx.lineTo(upperLen, 3.4);
      ctx.lineTo(-3.5, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (!flash) {
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(-2, -3.5);
        ctx.lineTo(2, -3.5);
        ctx.stroke();
      }

      // Forearm pivot at elbow
      ctx.translate(upperLen, 0);
      ctx.rotate(elbowBend);

      // Forearm Leather Hunter Bracer
      ctx.fillStyle = flash ? '#ffffff' : isLead ? '#1d2230' : '#161a24';
      ctx.strokeStyle = outline;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-2, -3.6);
      ctx.lineTo(foreLen, -2.9);
      ctx.lineTo(foreLen, 2.9);
      ctx.lineTo(-2, 3.6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Silver-trimmed Gauntlet Cuff near wrist
      if (!flash) {
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(foreLen - 4.5, -3.1, 2.6, 6.2);
        ctx.fillStyle = wDef.accentColor;
        ctx.fillRect(foreLen - 1.9, -2.9, 1.4, 5.8);
      }

      // Wrist / Hand Origin
      ctx.translate(foreLen, 0);
      if (spinWeapon !== 0) ctx.rotate(spinWeapon);

      const holdingWeapon = isLead || p.weapon === 'dual_blades' || p.weapon === 'twin_pistols';

      if (holdingWeapon) {
        // Palm & fingerless glove backing behind the weapon hilt
        ctx.fillStyle = flash ? '#ffffff' : '#262b3b';
        ctx.strokeStyle = outline;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(-2, -3.6, 7.5, 7.2, 2.2);
        ctx.fill();
        ctx.stroke();

        // Draw Weapon in Grip
        ctx.save();
        ctx.translate(3, 0);
        this.drawWeaponInHand(
          ctx,
          p.weapon,
          flash,
          !isLead,
          isAttacking,
          p.animTime,
          p.weaponLevel,
          settings
        );
        ctx.restore();

        // Visible Thumb & Wrapped Fingers OVER the weapon handle so grip reads clearly
        ctx.fillStyle = flash ? '#ffffff' : '#ead4c8';
        ctx.strokeStyle = outline;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.roundRect(0.2, -3.2, 5.8, 6.4, 2);
        ctx.fill();
        ctx.stroke();

        if (!flash) {
          // Dark fingerless leather knuckle wrap + finger crease lines
          ctx.fillStyle = '#1f2433';
          ctx.fillRect(-0.8, -3.1, 2.4, 6.2);
          ctx.strokeStyle = '#6b4f45';
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.moveTo(2.4, -1.2);
          ctx.lineTo(5.6, -1.2);
          ctx.moveTo(2.4, 0.8);
          ctx.lineTo(5.6, 0.8);
          ctx.stroke();
          // Thumb tucked over top of grip
          ctx.fillStyle = '#f2ded2';
          ctx.strokeStyle = outline;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.ellipse(2.6, -3.2, 2.6, 1.4, -0.15, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      } else {
        // Expressive Open/Poised Off-Hand Gauntlet (Palm + Thumb + Articulated Fingers)
        ctx.fillStyle = flash ? '#ffffff' : '#ead4c8';
        ctx.strokeStyle = outline;
        ctx.lineWidth = 1.4;

        // Palm + half-glove cuff
        ctx.beginPath();
        ctx.roundRect(-1, -3.4, 6.2, 6.8, 2);
        ctx.fill();
        ctx.stroke();

        if (!flash) {
          ctx.fillStyle = '#1f2433';
          ctx.fillRect(-1.2, -3.3, 3.0, 6.6);
        }

        // Thumb extending up-forward
        ctx.fillStyle = flash ? '#ffffff' : '#f0dcd0';
        ctx.beginPath();
        ctx.moveTo(2.2, -3.0);
        ctx.lineTo(6.4, -5.0);
        ctx.lineTo(7.1, -3.1);
        ctx.lineTo(4.0, -1.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Extended Hunter Fingers (slightly curved combat poise)
        const fingerOffsets = [-2.2, -0.5, 1.2, 2.7];
        for (let fi = 0; fi < fingerOffsets.length; fi++) {
          const fy = fingerOffsets[fi];
          const fLen = fi === 1 || fi === 2 ? 4.8 : 4.0;
          ctx.fillStyle = flash ? '#ffffff' : '#ead4c8';
          ctx.beginPath();
          ctx.roundRect(4.4, fy - 0.85, fLen, 1.7, 0.8);
          ctx.fill();
          ctx.stroke();
        }
      }

      ctx.restore();
    };

    const offElbowBend =
      p.action === 'idle'
        ? p.weapon === 'scythe'
          ? 0.28
          : -0.48
        : p.action === 'parry'
          ? -0.55
          : p.action === 'run'
            ? -0.42
            : isAttacking
              ? -0.25
              : -0.35;

    const leadElbowBend =
      p.action === 'idle'
        ? p.weapon === 'scythe'
          ? 0.25
          : 0.16
        : p.action === 'parry'
          ? -0.35
          : p.action === 'run'
            ? 0.35
            : isAttacking
              ? 0.08
              : 0.2;

    // Off-hand Articulated Arm (behind torso on standard back-swing, visible gauntlet & fingers)
    drawHunterArm(-3, -27, offhandAngle, offElbowBend, false, 0);

    ctx.fillStyle = flash ? '#ffffff' : '#1a1d2a';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-11, 2);
    ctx.lineTo(-15, -34);
    ctx.lineTo(0, -37);
    ctx.lineTo(14, -34);
    ctx.lineTo(10, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (!flash) {
      ctx.fillStyle = '#0c0d12';
      ctx.fillRect(-11, -5, 22, 5);
      ctx.fillStyle = wDef.secondaryColor;
      ctx.fillRect(1, -5, 5, 5);

      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-3, -35);
      ctx.lineTo(3, -12);
      ctx.lineTo(8, -34);
      ctx.stroke();

      ctx.fillStyle = '#0f1118';
      ctx.beginPath();
      ctx.moveTo(-14, -34);
      ctx.lineTo(-18, -46);
      ctx.lineTo(2, -39);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#94a3b8';
      ctx.stroke();

      ctx.fillStyle = '#272c3f';
      ctx.beginPath();
      ctx.moveTo(-12, -34);
      ctx.lineTo(8, -36);
      ctx.lineTo(10, -28);
      ctx.lineTo(-10, -27);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Sculpted Anime Head + Jawline + Layered Silver Hair
    ctx.save();
    ctx.translate(1, -45);

    ctx.fillStyle = flash ? '#ffffff' : '#d5b9ad';
    ctx.fillRect(-3, 4, 6, 8);

    ctx.fillStyle = flash ? '#ffffff' : '#ead4c8';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-8, -6);
    ctx.lineTo(8, -6);
    ctx.lineTo(10, 2);
    ctx.lineTo(5, 8.5);
    ctx.lineTo(-4, 8);
    ctx.lineTo(-9, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (!flash) {
      ctx.fillStyle = '#09090d';
      ctx.fillRect(3, -3, 6, 1.5);
      ctx.fillStyle = wDef.accentColor;
      ctx.fillRect(4.5, -1.5, 4.5, 2.5);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(7, -1.5, 1.8, 1.8);
    }

    ctx.fillStyle = flash ? '#ffffff' : '#dbe3ee';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-9, 4);
    ctx.lineTo(-17 + p.hairTrailAngle * 6, -3);
    ctx.lineTo(-11, -7);
    ctx.lineTo(-16 + p.hairTrailAngle * 5, -14);
    ctx.lineTo(-6, -12);
    ctx.lineTo(-2, -18);
    ctx.lineTo(4, -14);
    ctx.lineTo(10, -16);
    ctx.lineTo(8, -9);
    ctx.lineTo(13, -5);
    ctx.lineTo(6, -3);
    ctx.lineTo(2, -7);
    ctx.lineTo(-4, -1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore(); // end head

    // Lead Sword Arm + Sculpted Hand + Ornate Weapon (with spin kinematics on whirl attacks)
    drawHunterArm(4, -27, armAngle, leadElbowBend, true, weaponSpin);

    ctx.restore(); // end torso

    if (p.action === 'parry') {
      const isPerfectWindow = p.actionTimer <= p.perfectParryThreshold;
      ctx.save();
      ctx.translate(18, -48);
      ctx.strokeStyle = isPerfectWindow ? '#fde047' : wDef.accentColor;
      ctx.lineWidth = isPerfectWindow ? 4 : 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 34, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.stroke();
      ctx.restore();
    }

    if (p.counterWindow > 0) {
      ctx.save();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -48, 42, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  private drawWeaponInHand(
    ctx: CanvasRenderingContext2D,
    weapon: WeaponId,
    flash: boolean,
    isOffhand = false,
    activeGlow = false,
    time = 0,
    weaponLevel = 1,
    settings?: GameSettings
  ): void {
    ctx.save();

    // Progressive weapon scale & radiance across Ranks I..X
    const evoScale = 1 + Math.min(9, Math.max(1, weaponLevel) - 1) * 0.065;
    ctx.scale(evoScale, evoScale);
    const bloomEnabled = settings ? settings.dynamicBloom && settings.quality !== 'low' : true;
    const wDef = WEAPONS[weapon];

    if (bloomEnabled && !flash && (activeGlow || weaponLevel >= 2)) {
      ctx.shadowColor = wDef.accentColor;
      ctx.shadowBlur = activeGlow ? 12 + weaponLevel * 2.5 : 4 + weaponLevel * 2;
    }

    if (weapon === 'sword') {
      // Nocturne Edge — Crimson-Gold Winged Demon Greatsword
      ctx.fillStyle = flash ? '#ffffff' : '#334155';
      ctx.fillRect(-13, -2, 8, 4);
      ctx.fillStyle = flash ? '#ffffff' : '#fbbf24';
      ctx.beginPath();
      ctx.moveTo(-17, 0);
      ctx.lineTo(-12, -4);
      ctx.lineTo(-9, 0);
      ctx.lineTo(-12, 4);
      ctx.closePath();
      ctx.fill();

      // Demonic Bat-Winged Crossguard (grows twin flared spikes at Rank 3+)
      ctx.fillStyle = flash ? '#ffffff' : '#475569';
      ctx.strokeStyle = flash ? '#ffffff' : '#09090d';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      const wingSpan = weaponLevel >= 3 ? 20 : 15;
      ctx.moveTo(-6, -wingSpan);
      ctx.lineTo(1, -9);
      ctx.lineTo(2, -4);
      ctx.lineTo(2, 4);
      ctx.lineTo(1, 9);
      ctx.lineTo(-6, wingSpan);
      ctx.lineTo(-4, 5);
      ctx.lineTo(-9, 0);
      ctx.lineTo(-4, -5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (!flash) {
        ctx.fillStyle = '#f43f5e';
        ctx.beginPath();
        ctx.arc(-2, 0, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(-2, 0, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Broad Notched Obsidian Blade with Crimson Rim & Molten Gold Fuller
      ctx.fillStyle = flash ? '#ffffff' : weaponLevel >= 4 ? '#23131b' : '#18181f';
      ctx.strokeStyle = flash ? '#ffffff' : '#f43f5e';
      ctx.lineWidth = weaponLevel >= 3 ? 2.4 : 2;
      ctx.beginPath();
      ctx.moveTo(1, -5.5);
      ctx.lineTo(12, -5.5);
      ctx.lineTo(15, -3.5);
      ctx.lineTo(20, -5);
      ctx.lineTo(58, -2.5);
      ctx.lineTo(74, 0);
      ctx.lineTo(58, 4.2);
      ctx.lineTo(16, 5.2);
      ctx.lineTo(1, 5.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (!flash) {
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = weaponLevel >= 3 ? 2.1 : 1.6;
        ctx.beginPath();
        ctx.moveTo(5, 0);
        ctx.lineTo(60, 0);
        ctx.stroke();
      }
    } else if (weapon === 'scythe') {
      // Vespera Reaper — Abyssal Soulfire War Scythe with Dangling Cyan Censer
      ctx.fillStyle = flash ? '#ffffff' : '#1e1b2e';
      ctx.strokeStyle = flash ? '#ffffff' : '#09090d';
      ctx.lineWidth = 1.6;
      ctx.fillRect(-34, -2.5, 104, 5);
      ctx.strokeRect(-34, -2.5, 104, 5);

      ctx.fillStyle = flash ? '#ffffff' : '#a855f7';
      ctx.beginPath();
      ctx.moveTo(-34, -4);
      ctx.lineTo(-46, 0);
      ctx.lineTo(-34, 4);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = flash ? '#ffffff' : '#312e81';
      ctx.strokeStyle = flash ? '#ffffff' : '#c084fc';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(56, -8);
      ctx.lineTo(74, -4);
      ctx.lineTo(70, 6);
      ctx.lineTo(54, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (!flash) {
        const swing = Math.sin(time * 7) * 3;
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(54, 4);
        ctx.lineTo(51 + swing, 14);
        ctx.stroke();
        ctx.fillStyle = '#22d3ee';
        ctx.beginPath();
        ctx.arc(51 + swing, 17, 3.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Massive Double-Hooked Amethyst Crescent Reaper Blade
      ctx.fillStyle = flash ? '#ffffff' : '#2e1065';
      ctx.strokeStyle = flash ? '#ffffff' : '#e879f9';
      ctx.lineWidth = weaponLevel >= 3 ? 2.6 : 2.2;
      ctx.beginPath();
      ctx.moveTo(64, -6);
      ctx.quadraticCurveTo(weaponLevel >= 3 ? 104 : 96, 16, 40, 56);
      ctx.quadraticCurveTo(56, 30, 50, 18);
      ctx.lineTo(42, 26);
      ctx.quadraticCurveTo(58, 12, 56, 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (!flash) {
        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(64, -1);
        ctx.quadraticCurveTo(80, 16, 48, 44);
        ctx.stroke();
      }
    } else if (weapon === 'twin_pistols') {
      // Nocturne & Ivory — Paired Long-Slide Custom Vampire Sidearms
      const isIvory = isOffhand;
      const slideColor = flash ? '#ffffff' : isIvory ? '#e2e8f0' : '#18181f';
      const trimColor = flash ? '#ffffff' : isIvory ? '#fbbf24' : '#f43f5e';
      const gripColor = flash ? '#ffffff' : isIvory ? '#3b0764' : '#271a18';

      // Grip
      ctx.fillStyle = gripColor;
      ctx.strokeStyle = trimColor;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.lineTo(3, 0);
      ctx.lineTo(0, 11);
      ctx.lineTo(-7, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Extended custom compensator & slide
      ctx.fillStyle = slideColor;
      ctx.strokeStyle = trimColor;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-5, -6.5, 31, 7, 1.5);
      ctx.fill();
      ctx.stroke();

      // Trigger guard + sight bead
      if (!flash) {
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1.3;
        ctx.strokeRect(3, 0.5, 6, 4);
        ctx.fillStyle = trimColor;
        ctx.fillRect(22, -8, 2.5, 2);
        ctx.fillRect(3, -3.5, 16, 1.4);
      }

      // Muzzle flash star during attack
      if (activeGlow && !flash) {
        ctx.save();
        ctx.translate(29, -3);
        ctx.fillStyle = isIvory ? '#fef08a' : '#fb923c';
        ctx.beginPath();
        ctx.moveTo(0, -6);
        ctx.lineTo(3, -2);
        ctx.lineTo(13, 0);
        ctx.lineTo(3, 2);
        ctx.lineTo(0, 6);
        ctx.lineTo(-2, 2);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    } else {
      // Twin Dusk Fangs — Astral Frost Cyan & Electric Cobalt Paired Katars
      ctx.fillStyle = flash ? '#ffffff' : '#082f49';
      ctx.strokeStyle = flash ? '#ffffff' : isOffhand ? '#818cf8' : '#22d3ee';
      ctx.lineWidth = weaponLevel >= 3 ? 2.3 : 1.9;

      if (!isOffhand) {
        ctx.beginPath();
        ctx.moveTo(-4, -7);
        ctx.lineTo(6, -5);
        ctx.lineTo(42, -2);
        ctx.lineTo(52, 0.5);
        ctx.lineTo(36, 5.5);
        ctx.lineTo(26, 3.5);
        ctx.lineTo(22, 6);
        ctx.lineTo(0, 5.5);
        ctx.lineTo(-6, 9);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        if (!flash) {
          ctx.strokeStyle = '#e0f2fe';
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(6, 0.5);
          ctx.lineTo(44, 0.5);
          ctx.stroke();
        }
      } else {
        ctx.beginPath();
        ctx.moveTo(2, -3);
        ctx.lineTo(-34, 9);
        ctx.lineTo(-44, 5);
        ctx.lineTo(-26, -2.5);
        ctx.lineTo(-8, -4.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        if (!flash) {
          ctx.strokeStyle = '#22d3ee';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(-2, 0);
          ctx.lineTo(-35, 6);
          ctx.stroke();
        }
      }
    }

    // Evolved Tier VFX (Rank IV+: Floating Orbiting Runes; Rank V+: Radiant Edge Aura; Rank VIII+: Crown Halo)
    if (!flash && weaponLevel >= 4 && !isOffhand) {
      const orbitDist = 14;
      const orbX = weapon === 'scythe' ? 62 : weapon === 'twin_pistols' ? 14 : 18;
      const orbY = Math.sin(time * 5.2) * orbitDist;
      ctx.fillStyle = wDef.secondaryColor;
      ctx.beginPath();
      ctx.moveTo(orbX, orbY - 4);
      ctx.lineTo(orbX + 4, orbY);
      ctx.lineTo(orbX, orbY + 4);
      ctx.lineTo(orbX - 4, orbY);
      ctx.closePath();
      ctx.fill();

      if (weaponLevel >= 5) {
        const tipX = weapon === 'scythe' ? 56 : weapon === 'sword' ? 66 : weapon === 'twin_pistols' ? 25 : 44;
        const tipY = weapon === 'scythe' ? 32 : weapon === 'twin_pistols' ? -3 : 0;
        ctx.strokeStyle = weaponLevel >= 9 ? '#fde047' : wDef.accentColor;
        ctx.lineWidth = weaponLevel >= 8 ? 2.1 : 1.6;
        ctx.beginPath();
        ctx.arc(tipX, tipY, (weaponLevel >= 8 ? 9.5 : 7) + Math.sin(time * 12) * 2.5, 0, Math.PI * 2);
        ctx.stroke();

        if (weaponLevel >= 6) {
          ctx.strokeStyle = '#c9a66b';
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.arc(tipX, tipY, (weaponLevel >= 12 ? 15 : 12) - Math.sin(time * 9) * 1.8, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }

    ctx.restore();
  }

  private drawProjectile(
    ctx: CanvasRenderingContext2D,
    proj: GameWorldState['projectiles'][number],
    time: number,
    quality: QualityPreset
  ): void {
    ctx.save();
    ctx.translate(proj.x, proj.y);
    const velAngle = Math.atan2(proj.vy, proj.vx);
    ctx.shadowColor = proj.color;
    ctx.shadowBlur = quality === 'low' ? 0 : 14;

    if (proj.kind === 'flask') {
      ctx.rotate(time * 9);
      // Glowing green glass bottle
      ctx.fillStyle = '#14532d';
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 3, proj.radius * 0.78, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#4ade80';
      ctx.beginPath();
      ctx.arc(0, 4, proj.radius * 0.46, 0, Math.PI);
      ctx.fill();
      // Neck & cork
      ctx.fillStyle = '#78716c';
      ctx.fillRect(-3.5, -proj.radius * 0.95, 7, 7);
    } else if (proj.kind === 'wave') {
      ctx.rotate(velAngle);
      ctx.fillStyle = proj.color;
      ctx.beginPath();
      ctx.arc(0, 0, proj.radius * 1.15, -Math.PI * 0.42, Math.PI * 0.42);
      ctx.quadraticCurveTo(proj.radius * 0.3, 0, Math.cos(-Math.PI * 0.42) * proj.radius * 1.15, Math.sin(-Math.PI * 0.42) * proj.radius * 1.15);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (proj.kind === 'needle') {
      ctx.rotate(velAngle);
      ctx.fillStyle = proj.color;
      ctx.strokeStyle = '#fda4af';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(proj.radius * 1.45, 0);
      ctx.lineTo(-proj.radius * 0.85, -4.5);
      ctx.lineTo(-proj.radius * 1.2, 0);
      ctx.lineTo(-proj.radius * 0.85, 4.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (proj.kind === 'skull') {
      ctx.fillStyle = '#d6d3d1';
      ctx.strokeStyle = proj.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -1, proj.radius * 0.78, Math.PI * 0.85, Math.PI * 0.15);
      ctx.lineTo(5, proj.radius * 0.75);
      ctx.lineTo(-5, proj.radius * 0.75);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = proj.color;
      ctx.fillRect(-4, -2, 3, 3);
      ctx.fillRect(2, -2, 3, 3);
    } else if (proj.kind === 'star') {
      ctx.rotate(time * 7);
      ctx.fillStyle = proj.color;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const r = i % 2 === 0 ? proj.radius * 1.25 : proj.radius * 0.48;
        const a = (i * Math.PI) / 4;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (proj.kind === 'bullet') {
      ctx.rotate(velAngle);
      ctx.fillStyle = proj.color;
      ctx.fillRect(-proj.radius * 2.4, -2.2, proj.radius * 3.8, 4.4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-proj.radius * 0.8, -1.2, proj.radius * 2.2, 2.4);
    } else {
      // Rotating Occult Sigil Orb
      ctx.rotate(time * 6);
      ctx.fillStyle = proj.color;
      ctx.beginPath();
      ctx.arc(0, 0, proj.radius * 0.85, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(-proj.radius * 0.65, -proj.radius * 0.65, proj.radius * 1.3, proj.radius * 1.3);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, proj.radius * 0.36, 0, Math.PI * 2);
      ctx.fill();
    }

    if (proj.parryable) {
      ctx.rotate(-time * 6);
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, proj.radius + 5.5, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawMaterialDrops(
    ctx: CanvasRenderingContext2D,
    world: GameWorldState,
    quality: QualityPreset
  ): void {
    const t = world.runTimeSec;
    for (const drop of world.materialDrops) {
      const isCore = drop.kind === 'core';
      const bob = Math.sin(t * 5.2 + drop.bobPhase) * 4;
      const mainColor = isCore ? '#c084fc' : '#fb923c';
      const coreColor = isCore ? '#fde047' : '#fda4af';

      ctx.save();
      ctx.translate(drop.x, drop.y + bob);
      if (quality !== 'low') {
        ctx.shadowColor = mainColor;
        ctx.shadowBlur = 12;
      }
      ctx.fillStyle = mainColor;
      ctx.strokeStyle = coreColor;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(7, -1);
      ctx.lineTo(0, 9);
      ctx.lineTo(-7, -1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, -1, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawEnemy(ctx: CanvasRenderingContext2D, e: EnemyEntity, isLocked: boolean): void {
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.globalAlpha = Math.max(0, e.deathAlpha * (e.cloakAlpha ?? 1));

    // Contact shadow
    if (!e.def.flying) {
      ctx.fillStyle = 'rgba(0,0,0,0.48)';
      ctx.beginPath();
      ctx.ellipse(0, 2, e.def.width * 0.56, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Unblockable Shockwave Ground Hazard Indicator during windup
    if (e.aiState === 'windup' && e.activePattern?.isShockwave && !e.activePattern.parryable) {
      const progress = Math.max(0, 1 - e.stateTimer / e.activePattern.windup);
      const halfW = e.activePattern.hitboxW * 0.5;
      ctx.save();
      ctx.fillStyle = `rgba(239, 68, 68, ${0.14 + progress * 0.24})`;
      ctx.fillRect(-halfW, -8, e.activePattern.hitboxW, 10);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2;
      ctx.strokeRect(-halfW * progress, -8, e.activePattern.hitboxW * progress, 10);
      ctx.restore();
    }

    ctx.save();
    ctx.rotate(e.tumbleAngle || 0);
    ctx.scale(e.facing * e.squashX, e.squashY);

    const flash = e.hitFlash > 0;
    const h = e.def.height;
    const w = e.def.width;
    const id = e.def.id;
    const outline = flash ? '#ffffff' : '#07080c';
    const stride = e.aiState === 'chase' ? Math.sin(e.animTime * 9.5) * 12 : 0;
    const knee = e.aiState === 'chase' ? Math.cos(e.animTime * 9.5) * 5 : 0;
    const bob = Math.sin(e.animTime * 4.5) * (e.def.flying ? 8 : 2.2);

    // Posture lean + weapon kinematics based on AI state
    let bodyLean = 0;
    let weaponRot = -0.35;
    if (e.aiState === 'chase') {
      bodyLean = id === 'thrall' ? 0.24 : 0.08;
      weaponRot = -0.35 + Math.sin(e.animTime * 6) * 0.08;
    } else if (e.aiState === 'evade') {
      bodyLean = -0.32;
      weaponRot = -0.9;
    } else if (e.aiState === 'windup') {
      bodyLean = -0.22;
      weaponRot = -1.85;
    } else if (e.aiState === 'active') {
      bodyLean = 0.32;
      weaponRot = 0.92;
    } else if (e.aiState === 'staggered') {
      bodyLean = 0.38;
      weaponRot = 1.3;
    } else if (e.aiState === 'hit') {
      bodyLean = -0.28;
    }

    // Boss Phase 2 or Blood Frenzy Aura
    if ((e.def.isBoss && e.phase === 2 && !flash) || (e.isEnraged && !flash)) {
      ctx.save();
      ctx.strokeStyle = e.isEnraged ? '#fb923c' : e.def.accentColor;
      ctx.globalAlpha = (e.isEnraged ? 0.55 : 0.42) + Math.sin(e.animTime * 10) * 0.18;
      ctx.lineWidth = e.isEnraged ? 3.2 : 3;
      ctx.beginPath();
      ctx.arc(0, -h * 0.52, w * (e.isEnraged ? 0.88 : 0.96), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.rotate(bodyLean);

    // Custom Early Silhouette Branch for Quadruped Hound & Multi-Bat Vesper Swarm
    if (id === 'blood_hound') {
      const gallop = e.aiState === 'chase' ? Math.sin(e.animTime * 15) * 10 : Math.sin(e.animTime * 4) * 2;
      const crouch = e.aiState === 'windup' ? 8 : 0;
      ctx.save();
      // Tail whip
      ctx.strokeStyle = flash ? '#ffffff' : '#991b1b';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-w * 0.42, -26 + crouch);
      ctx.quadraticCurveTo(-w * 0.72, -40 + Math.sin(e.animTime * 10) * 7, -w * 0.82, -24);
      ctx.stroke();

      // 4 bounding beast legs
      const drawHoundLeg = (lx: number, phaseOff: number, dark: boolean) => {
        const swing = e.aiState === 'chase' ? Math.sin(e.animTime * 15 + phaseOff) * 11 : 0;
        ctx.strokeStyle = flash ? '#ffffff' : dark ? '#1f0808' : '#450a0a';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(lx, -22 + crouch);
        ctx.lineTo(lx + swing * 0.6, -11 + crouch * 0.5);
        ctx.lineTo(lx + swing + 3, 0);
        ctx.stroke();
      };
      drawHoundLeg(-18, 0, true);
      drawHoundLeg(-10, Math.PI, false);
      drawHoundLeg(14, Math.PI * 0.5, true);
      drawHoundLeg(21, Math.PI * 1.5, false);

      // Sleek muscular hound torso + dorsal bone spikes
      ctx.fillStyle = flash ? '#ffffff' : e.def.primaryColor;
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, -26 + crouch + gallop * 0.14, w * 0.48, 14, -0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (!flash) {
        ctx.fillStyle = e.def.accentColor;
        for (let sp = -2; sp <= 1; sp++) {
          ctx.beginPath();
          ctx.moveTo(sp * 9 - 3, -38 + crouch);
          ctx.lineTo(sp * 9 - 7, -50 + crouch);
          ctx.lineTo(sp * 9 + 4, -39 + crouch);
          ctx.closePath();
          ctx.fill();
        }
      }

      // Snarling horned wolf skull + glowing red fangs & eye
      ctx.fillStyle = flash ? '#ffffff' : '#1c0a0a';
      ctx.strokeStyle = flash ? '#ffffff' : e.def.accentColor;
      ctx.beginPath();
      ctx.moveTo(w * 0.25, -38 + crouch);
      ctx.lineTo(w * 0.66, -32 + crouch);
      ctx.lineTo(w * 0.58, -22 + crouch);
      ctx.lineTo(w * 0.3, -19 + crouch);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Swept ears/horns
      ctx.beginPath();
      ctx.moveTo(w * 0.24, -37 + crouch);
      ctx.lineTo(w * 0.08, -54 + crouch);
      ctx.lineTo(w * 0.36, -38 + crouch);
      ctx.fill();
      if (!flash) {
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(w * 0.44, -33 + crouch, 5, 3);
      }
      ctx.restore();
    } else if (id === 'nightmare_bat_swarm') {
      // Cluster of 3 jagged vampire bats orbiting a pulsing crimson eye-core
      const batFlap = Math.sin(e.animTime * 19) * 10;
      const batOffsets = [
        { ox: -14, oy: -36 + Math.sin(e.animTime * 6) * 6, s: 0.78 },
        { ox: 15, oy: -28 + Math.cos(e.animTime * 7) * 7, s: 0.85 },
        { ox: 0, oy: -22 + Math.sin(e.animTime * 5 + 1.4) * 5, s: 1.05 },
      ];
      for (const bat of batOffsets) {
        ctx.save();
        ctx.translate(bat.ox, bat.oy);
        ctx.scale(bat.s, bat.s);
        ctx.fillStyle = flash ? '#ffffff' : '#1f0b1d';
        ctx.strokeStyle = flash ? '#ffffff' : e.def.accentColor;
        ctx.lineWidth = 1.6;
        // Left & right jagged bat wings
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-20, -13 + batFlap);
        ctx.lineTo(-14, 2 + batFlap * 0.4);
        ctx.lineTo(-5, 4);
        ctx.lineTo(0, 7);
        ctx.lineTo(6, 4);
        ctx.lineTo(14, 2 - batFlap * 0.35);
        ctx.lineTo(20, -13 - batFlap);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        if (!flash) {
          ctx.fillStyle = '#f43f5e';
          ctx.fillRect(-3, -2, 2.5, 2.5);
          ctx.fillRect(2, -2, 2.5, 2.5);
        }
        ctx.restore();
      }
    } else {
    // === 1. BACK WINGS / HALO / CAPES / BANNERS (Gothic Vampire Silhouettes) ===
    if (
      e.def.flying ||
      id === 'boss_blood_duchess' ||
      id === 'boss_dread_knight' ||
      id === 'stalker' ||
      id === 'inquisitor' ||
      id === 'vampire_duelist' ||
      id === 'crimson_bat_lord' ||
      id === 'bone_lancer' ||
      id === 'harbinger_miniboss' ||
      id === 'boss_archbishop' ||
      id === 'acolyte' ||
      id === 'crimson_crossbowman' ||
      id === 'shadow_weaver'
    ) {
      const flap = Math.sin(e.animTime * 9) * 16;
      ctx.fillStyle = flash ? '#ffffff' : e.def.primaryColor;
      ctx.strokeStyle = flash ? '#ffffff' : e.def.accentColor;
      ctx.lineWidth = 1.8;

      if (id === 'boss_eclipse_seraph') {
        for (let wingIdx = 0; wingIdx < 3; wingIdx++) {
          ctx.fillStyle = flash ? '#ffffff' : wingIdx === 1 ? '#2e1065' : e.def.primaryColor;
          ctx.beginPath();
          ctx.moveTo(-4, -h * (0.66 - wingIdx * 0.1) + bob);
          ctx.lineTo(-w * (1.3 - wingIdx * 0.18), -h * (1.08 - wingIdx * 0.15) + flap + bob);
          ctx.lineTo(-w * 0.72, -h * (0.68 - wingIdx * 0.1) + flap * 0.4 + bob);
          ctx.lineTo(-w * 0.45, -h * (0.48 - wingIdx * 0.08) + bob);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        if (!flash) {
          ctx.save();
          ctx.translate(0, -h * 0.85 + bob);
          ctx.rotate(e.animTime * 0.85);
          ctx.strokeStyle = '#facc15';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, 0, 42, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = '#fb7185';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(0, 0, 30, 0, Math.PI * 2);
          ctx.stroke();
          for (let r = 0; r < 6; r++) {
            const a = (r * Math.PI) / 3;
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * 30, Math.sin(a) * 30);
            ctx.lineTo(Math.cos(a) * 48, Math.sin(a) * 48);
            ctx.stroke();
          }
          ctx.restore();
        }
      } else if (id === 'gargoyle' || id === 'boss_blood_duchess' || id === 'crimson_bat_lord') {
        // Multi-strut bat/vampire wings with crimson membrane ribs
        ctx.fillStyle = flash
          ? '#ffffff'
          : id === 'boss_blood_duchess' || id === 'crimson_bat_lord'
            ? '#3b071e'
            : '#181826';
        ctx.beginPath();
        ctx.moveTo(-6, -h * 0.62 + bob);
        ctx.lineTo(-w * 1.24, -h * 1.04 + flap + bob);
        ctx.lineTo(-w * 0.92, -h * 0.66 + flap * 0.65 + bob);
        ctx.lineTo(-w * 1.04, -h * 0.44 + flap * 0.42 + bob);
        ctx.lineTo(-w * 0.66, -h * 0.38 + flap * 0.2 + bob);
        ctx.lineTo(-w * 0.36, -h * 0.32 + bob);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        if (!flash) {
          ctx.strokeStyle =
            id === 'boss_blood_duchess' || id === 'crimson_bat_lord' ? '#fb7185' : '#64748b';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(-6, -h * 0.62 + bob);
          ctx.lineTo(-w * 0.92, -h * 0.66 + flap * 0.65 + bob);
          ctx.moveTo(-6, -h * 0.62 + bob);
          ctx.lineTo(-w * 1.04, -h * 0.44 + flap * 0.42 + bob);
          ctx.stroke();
        }
      } else if (id === 'void_wraith' || id === 'boss_necromancer' || id === 'shadow_weaver') {
        for (let orb = 0; orb < 3; orb++) {
          const oa = e.animTime * (id === 'shadow_weaver' ? -3.1 : 2.5) + (orb * Math.PI * 2) / 3;
          const ox = Math.cos(oa) * (w * 0.68);
          const oy = -h * 0.62 + Math.sin(oa) * 16 + bob;
          ctx.fillStyle = flash ? '#ffffff' : e.def.accentColor;
          ctx.beginPath();
          ctx.arc(ox, oy, id === 'shadow_weaver' ? 4.8 : 5.5, 0, Math.PI * 2);
          ctx.fill();
        }
        if (id === 'shadow_weaver' && !flash) {
          ctx.save();
          ctx.translate(-2, -h * 0.72 + bob);
          ctx.rotate(e.animTime * 1.4);
          ctx.strokeStyle = '#c084fc';
          ctx.lineWidth = 1.6;
          ctx.strokeRect(-14, -14, 28, 28);
          ctx.rotate(Math.PI / 4);
          ctx.strokeRect(-14, -14, 28, 28);
          ctx.restore();
        }
      } else if (id === 'bone_lancer') {
        ctx.fillStyle = flash ? '#ffffff' : '#7f1d1d';
        ctx.beginPath();
        ctx.moveTo(-w * 0.25, -h * 0.72 + bob);
        ctx.lineTo(-w * 0.74, -h * 1.2 + bob);
        ctx.lineTo(-w * 0.42, -h * 1.12 + bob);
        ctx.lineTo(-w * 0.5, -h * 0.76 + bob);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (id === 'harbinger_miniboss' || id === 'boss_archbishop') {
        if (!flash) {
          ctx.save();
          ctx.translate(-2, -h * 0.78 + bob);
          ctx.rotate(-e.animTime * 0.9);
          ctx.strokeStyle = e.def.accentColor;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.arc(0, 0, w * 0.54, 0.25, Math.PI * 1.85);
          ctx.stroke();
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(0, 0, w * 0.4, -0.4, Math.PI * 1.2);
          ctx.stroke();
          ctx.restore();
        }
      } else {
        // Layered gothic vampire cloak with crimson inner lining & high collar
        const sway = Math.sin(e.animTime * 5 + e.x * 0.02) * 5;
        ctx.fillStyle = flash ? '#ffffff' : id === 'inquisitor' || id === 'vampire_duelist' ? '#4c0519' : '#161122';
        ctx.beginPath();
        ctx.moveTo(-w * 0.2, -h * 0.74 + bob);
        ctx.quadraticCurveTo(-w * 1.05 - sway, -h * 0.42 + bob, -w * 0.94 - sway, -5);
        ctx.lineTo(-w * 0.52, -16);
        ctx.lineTo(-w * 0.28, -5);
        ctx.lineTo(w * 0.06, -26 + bob);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        if (!flash) {
          // Crimson inner lining
          ctx.fillStyle = 'rgba(159, 18, 57, 0.72)';
          ctx.beginPath();
          ctx.moveTo(-w * 0.2, -h * 0.68 + bob);
          ctx.lineTo(-w * 0.64 - sway * 0.5, -16);
          ctx.lineTo(-w * 0.24, -10);
          ctx.closePath();
          ctx.fill();
        }
      }

      // Aristocratic High Vampire Collar
      if (
        !flash &&
        (id === 'inquisitor' ||
          id === 'vampire_duelist' ||
          id === 'crimson_bat_lord' ||
          id === 'boss_blood_duchess' ||
          id === 'boss_archbishop' ||
          id === 'stalker' ||
          id === 'boss_dread_knight')
      ) {
        ctx.fillStyle = id === 'boss_archbishop' ? '#31102a' : '#240b18';
        ctx.strokeStyle = e.def.accentColor;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-w * 0.34, -h * 0.72 + bob);
        ctx.lineTo(-w * 0.46, -h * 0.94 + bob);
        ctx.lineTo(-w * 0.14, -h * 0.8 + bob);
        ctx.lineTo(w * 0.12, -h * 0.8 + bob);
        ctx.lineTo(w * 0.34, -h * 0.91 + bob);
        ctx.lineTo(w * 0.28, -h * 0.72 + bob);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }

    // === 2. BACK CLAW / OFF-HAND ARM ===
    ctx.save();
    ctx.translate(-w * 0.18, -h * 0.56 + bob);
    ctx.rotate(id === 'thrall' ? -0.55 + Math.sin(e.animTime * 8) * 0.16 : 0.25);
    ctx.fillStyle = flash ? '#ffffff' : '#14161f';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.6;
    ctx.fillRect(-3.5, 0, 7, h * 0.26);
    ctx.strokeRect(-3.5, 0, 7, h * 0.26);
    if ((id === 'thrall' || id === 'stalker' || id === 'inquisitor') && !flash) {
      ctx.fillStyle = e.def.accentColor;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.24);
      ctx.lineTo(15, h * 0.35);
      ctx.lineTo(-2, h * 0.31);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // === 3. ARTICULATED 2-SEGMENT LEGS / LOWER ROBE ===
    if (!e.def.flying && id !== 'acolyte' && id !== 'boss_archbishop' && id !== 'shadow_weaver') {
      const legTopY = -Math.round(h * 0.35);
      const drawEnemyLeg = (offX: number, s: number, dark: boolean) => {
        const kneeX = offX + s * 0.55 + Math.abs(knee) * 0.35;
        const kneeY = legTopY * 0.5;
        const footX = offX + s;
        ctx.fillStyle = flash ? '#ffffff' : dark ? '#0e1017' : '#1b202d';
        ctx.strokeStyle = outline;
        ctx.lineWidth = 1.7;
        ctx.beginPath();
        ctx.moveTo(offX - 4.8, legTopY + bob);
        ctx.lineTo(offX + 4.8, legTopY + bob);
        ctx.lineTo(kneeX + 4.2, kneeY + bob * 0.4);
        ctx.lineTo(kneeX - 4.2, kneeY + bob * 0.4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(kneeX - 4.2, kneeY + bob * 0.4);
        ctx.lineTo(kneeX + 4.2, kneeY + bob * 0.4);
        ctx.lineTo(footX + 7, 0);
        ctx.lineTo(footX - 4, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Knee spike trim on armoured enemies
        if (!flash && (id === 'executioner' || id === 'warden' || id === 'boss_dread_knight' || id === 'inquisitor')) {
          ctx.fillStyle = e.def.accentColor;
          ctx.beginPath();
          ctx.moveTo(kneeX + 3, kneeY - 3 + bob * 0.4);
          ctx.lineTo(kneeX + 9, kneeY - 1 + bob * 0.4);
          ctx.lineTo(kneeX + 3, kneeY + 4 + bob * 0.4);
          ctx.closePath();
          ctx.fill();
        }
      };
      drawEnemyLeg(-8, -stride, true);
      drawEnemyLeg(7, stride, false);
    }

    // === 4. SCULPTED TORSO & GOTHIC VAMPIRE VESTMENTS ===
    ctx.fillStyle = flash ? '#ffffff' : e.def.primaryColor;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.1;

    if (id === 'thrall') {
      ctx.beginPath();
      ctx.moveTo(-w * 0.36, -h * 0.32 + bob);
      ctx.lineTo(-w * 0.48, -h * 0.58 + bob);
      ctx.lineTo(w * 0.16, -h * 0.74 + bob);
      ctx.lineTo(w * 0.42, -h * 0.5 + bob);
      ctx.lineTo(w * 0.26, -h * 0.28 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (!flash) {
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 2;
        for (let sp = 0; sp < 4; sp++) {
          ctx.beginPath();
          ctx.moveTo(-w * 0.44 + sp * 5, -h * (0.54 + sp * 0.045) + bob);
          ctx.lineTo(-w * 0.65 + sp * 5, -h * (0.61 + sp * 0.045) + bob);
          ctx.stroke();
        }
      }
    } else if (
      id === 'executioner' ||
      id === 'boss_dread_knight' ||
      id === 'harbinger_miniboss' ||
      id === 'warden' ||
      id === 'blood_golem'
    ) {
      ctx.beginPath();
      ctx.moveTo(-w * 0.42, -h * 0.32 + bob);
      ctx.lineTo(-w * 0.52, -h * 0.74 + bob);
      ctx.lineTo(0, -h * 0.78 + bob);
      ctx.lineTo(w * 0.52, -h * 0.74 + bob);
      ctx.lineTo(w * 0.38, -h * 0.32 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (!flash) {
        // Gothic chest sigil + belt tassets
        ctx.strokeStyle = e.def.accentColor;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-w * 0.28, -h * 0.66 + bob);
        ctx.lineTo(0, -h * 0.44 + bob);
        ctx.lineTo(w * 0.28, -h * 0.66 + bob);
        ctx.stroke();

        ctx.fillStyle = '#7f1d1d';
        ctx.fillRect(-w * 0.4, -h * 0.36 + bob, w * 0.8, 6);

        // Twin spiked pauldrons
        ctx.fillStyle = '#1f2330';
        ctx.strokeStyle = outline;
        ctx.beginPath();
        ctx.moveTo(-w * 0.58, -h * 0.68 + bob);
        ctx.lineTo(-w * 0.78, -h * 0.9 + bob);
        ctx.lineTo(-w * 0.26, -h * 0.76 + bob);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(w * 0.58, -h * 0.68 + bob);
        ctx.lineTo(w * 0.76, -h * 0.88 + bob);
        ctx.lineTo(w * 0.26, -h * 0.76 + bob);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    } else if (id === 'bone_lancer') {
      ctx.beginPath();
      ctx.moveTo(-w * 0.3, -h * 0.34 + bob);
      ctx.lineTo(-w * 0.38, -h * 0.74 + bob);
      ctx.lineTo(w * 0.38, -h * 0.74 + bob);
      ctx.lineTo(w * 0.28, -h * 0.34 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (!flash) {
        ctx.strokeStyle = '#e7e5e4';
        ctx.lineWidth = 2.2;
        for (let r = 0; r < 3; r++) {
          ctx.beginPath();
          ctx.moveTo(-11, -h * (0.46 + r * 0.08) + bob);
          ctx.lineTo(11, -h * (0.46 + r * 0.08) + bob);
          ctx.stroke();
        }
      }
    } else if (id === 'void_wraith' || id === 'boss_necromancer' || id === 'shadow_weaver') {
      ctx.beginPath();
      ctx.moveTo(-w * 0.38, -h * 0.74 + bob);
      ctx.lineTo(w * 0.38, -h * 0.74 + bob);
      ctx.lineTo(w * 0.52, -10 + bob);
      ctx.lineTo(w * 0.18, -24 + bob);
      ctx.lineTo(0, -4 + bob);
      ctx.lineTo(-w * 0.2, -26 + bob);
      ctx.lineTo(-w * 0.5, -8 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (!flash) {
        ctx.strokeStyle = e.def.accentColor;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(0, -h * 0.68 + bob);
        ctx.lineTo(0, -18 + bob);
        ctx.moveTo(-8, -h * 0.56 + bob);
        ctx.lineTo(8, -h * 0.56 + bob);
        ctx.stroke();
      }
    } else if (id === 'blood_flagellant') {
      // Barbed penitent harness + crimson tattered scapular
      ctx.beginPath();
      ctx.moveTo(-w * 0.38, -h * 0.32 + bob);
      ctx.lineTo(-w * 0.46, -h * 0.75 + bob);
      ctx.lineTo(w * 0.46, -h * 0.75 + bob);
      ctx.lineTo(w * 0.36, -h * 0.32 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (!flash) {
        ctx.strokeStyle = '#fb923c';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-w * 0.38, -h * 0.7 + bob);
        ctx.lineTo(w * 0.32, -h * 0.4 + bob);
        ctx.moveTo(w * 0.38, -h * 0.7 + bob);
        ctx.lineTo(-w * 0.32, -h * 0.4 + bob);
        ctx.stroke();
      }
    } else if (id === 'acolyte' || id === 'boss_archbishop') {
      ctx.beginPath();
      ctx.moveTo(-w * 0.46, 0);
      ctx.lineTo(-w * 0.34, -h * 0.75 + bob);
      ctx.lineTo(w * 0.34, -h * 0.75 + bob);
      ctx.lineTo(w * 0.48, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (!flash) {
        ctx.strokeStyle = e.def.accentColor;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-5, -h * 0.74 + bob);
        ctx.lineTo(-5, -8);
        ctx.moveTo(5, -h * 0.74 + bob);
        ctx.lineTo(5, -8);
        ctx.stroke();
      }
    } else {
      // Vampire coat / corseted noble silhouette + sash
      ctx.beginPath();
      ctx.moveTo(-w * 0.34, -h * 0.32 + bob);
      ctx.lineTo(-w * 0.42, -h * 0.74 + bob);
      ctx.lineTo(w * 0.42, -h * 0.74 + bob);
      ctx.lineTo(w * 0.32, -h * 0.32 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (!flash) {
        ctx.strokeStyle = e.def.accentColor;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-w * 0.24, -h * 0.7 + bob);
        ctx.lineTo(0, -h * 0.46 + bob);
        ctx.lineTo(w * 0.24, -h * 0.7 + bob);
        ctx.stroke();
        ctx.fillStyle = '#881337';
        ctx.fillRect(-w * 0.33, -h * 0.37 + bob, w * 0.66, 5);
      }

      if (id === 'plague_bomber' && !flash) {
        ctx.fillStyle = '#0f291e';
        ctx.strokeStyle = '#a16207';
        ctx.lineWidth = 2;
        ctx.fillRect(-w * 0.56, -h * 0.7 + bob, 11, 26);
        ctx.strokeRect(-w * 0.56, -h * 0.7 + bob, 11, 26);
        ctx.fillStyle = '#4ade80';
        ctx.fillRect(-w * 0.52, -h * 0.56 + bob, 7, 13);

        ctx.strokeStyle = '#4ade80';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-w * 0.3, -h * 0.7 + bob);
        ctx.lineTo(w * 0.28, -h * 0.42 + bob);
        ctx.stroke();
      }
    }

    // === 5. SCULPTED ANIME / GOTHIC VAMPIRE HEADS, HELMS & MASKS ===
    const headY = -h * 0.83 + bob;
    ctx.fillStyle = flash ? '#ffffff' : '#12141c';
    ctx.strokeStyle = flash ? '#ffffff' : e.def.accentColor;
    ctx.lineWidth = 1.8;

    if (id === 'plague_bomber') {
      ctx.beginPath();
      ctx.moveTo(-12, headY + 10);
      ctx.lineTo(-14, headY - 8);
      ctx.lineTo(2, headY - 14);
      ctx.lineTo(14, headY - 5);
      ctx.lineTo(32, headY + 3);
      ctx.lineTo(12, headY + 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (!flash) {
        ctx.fillStyle = '#4ade80';
        ctx.beginPath();
        ctx.arc(5, headY - 2, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (id === 'inquisitor' || id === 'crimson_crossbowman') {
      ctx.beginPath();
      ctx.moveTo(-9, headY + 8);
      ctx.lineTo(-10, headY - 6);
      ctx.lineTo(10, headY - 6);
      ctx.lineTo(11, headY + 3);
      ctx.lineTo(4, headY + 9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = flash ? '#ffffff' : id === 'crimson_crossbowman' ? '#271222' : '#1f0c24';
      ctx.beginPath();
      ctx.moveTo(-w * 0.6, headY - 5);
      ctx.lineTo(w * 0.62, headY - 5);
      ctx.lineTo(w * 0.16, headY - 26);
      ctx.lineTo(-w * 0.24, headY - 24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (!flash) {
        ctx.fillStyle = id === 'crimson_crossbowman' ? '#fda4af' : '#f43f5e';
        ctx.fillRect(3, headY - 2, 6, 2.5);
      }
    } else if (id === 'blood_flagellant') {
      // Spiked iron penitent cage mask
      ctx.fillStyle = flash ? '#ffffff' : '#334155';
      ctx.beginPath();
      ctx.moveTo(-11, headY + 9);
      ctx.lineTo(-13, headY - 9);
      ctx.lineTo(0, headY - 22);
      ctx.lineTo(13, headY - 9);
      ctx.lineTo(10, headY + 9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (!flash) {
        ctx.strokeStyle = '#fb923c';
        ctx.lineWidth = 1.6;
        for (let bar = -6; bar <= 6; bar += 6) {
          ctx.beginPath();
          ctx.moveTo(bar, headY - 12);
          ctx.lineTo(bar, headY + 7);
          ctx.stroke();
        }
      }
    } else if (id === 'boss_archbishop') {
      ctx.beginPath();
      ctx.moveTo(-14, headY + 10);
      ctx.lineTo(-15, headY - 8);
      ctx.lineTo(0, headY - 40);
      ctx.lineTo(15, headY - 8);
      ctx.lineTo(12, headY + 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (!flash) {
        ctx.fillStyle = '#fb7185';
        ctx.beginPath();
        ctx.moveTo(2, headY - 3);
        ctx.lineTo(11, headY - 5);
        ctx.lineTo(9, headY);
        ctx.closePath();
        ctx.fill();
      }
    } else if (id === 'boss_blood_duchess') {
      ctx.fillStyle = flash ? '#ffffff' : '#e6d7d7';
      ctx.beginPath();
      ctx.moveTo(-8, headY - 6);
      ctx.lineTo(10, headY - 6);
      ctx.lineTo(11, headY + 3);
      ctx.lineTo(4, headY + 9);
      ctx.lineTo(-6, headY + 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (!flash) {
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath();
        ctx.moveTo(-12, headY + 14);
        ctx.lineTo(-20, headY - 2);
        ctx.lineTo(-8, headY - 15);
        ctx.lineTo(12, headY - 11);
        ctx.lineTo(6, headY - 4);
        ctx.lineTo(-6, headY + 4);
        ctx.closePath();
        ctx.fill();
        // Crimson noble tiara
        ctx.strokeStyle = '#fb7185';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-4, headY - 12);
        ctx.lineTo(3, headY - 20);
        ctx.lineTo(10, headY - 11);
        ctx.stroke();
        ctx.fillStyle = '#f43f5e';
        ctx.fillRect(4, headY - 2, 5, 2.5);
      }
    } else if (
      id === 'executioner' ||
      id === 'boss_dread_knight' ||
      id === 'harbinger_miniboss' ||
      id === 'warden' ||
      id === 'bone_lancer' ||
      id === 'gargoyle' ||
      id === 'blood_golem'
    ) {
      ctx.beginPath();
      ctx.moveTo(-11, headY + 9);
      ctx.lineTo(-13, headY - 8);
      ctx.lineTo(0, headY - 15);
      ctx.lineTo(13, headY - 7);
      ctx.lineTo(14, headY + 3);
      ctx.lineTo(6, headY + 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-6, headY - 12);
      ctx.lineTo(-20, headY - 30);
      ctx.lineTo(-1, headY - 15);
      ctx.moveTo(4, headY - 12);
      ctx.lineTo(20, headY - 30);
      ctx.lineTo(9, headY - 13);
      ctx.stroke();
      if (!flash) {
        ctx.fillStyle = e.def.accentColor;
        ctx.beginPath();
        ctx.moveTo(2, headY - 3);
        ctx.lineTo(12, headY - 5);
        ctx.lineTo(10, headY);
        ctx.lineTo(3, headY);
        ctx.closePath();
        ctx.fill();
      }
    } else {
      ctx.beginPath();
      ctx.moveTo(-11, headY + 9);
      ctx.lineTo(-14, headY - 6);
      ctx.lineTo(0, headY - 17);
      ctx.lineTo(13, headY - 6);
      ctx.lineTo(10, headY + 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (!flash) {
        ctx.fillStyle = e.def.accentColor;
        ctx.beginPath();
        ctx.moveTo(2, headY - 2);
        ctx.lineTo(10, headY - 4);
        ctx.lineTo(8, headY + 1);
        ctx.closePath();
        ctx.fill();
      }
    }

    // === 6. FRONT TOWER SHIELD FOR BASTION WARDEN ===
    if (e.def.hasFrontShield) {
      ctx.fillStyle = flash ? '#ffffff' : '#1e293b';
      ctx.strokeStyle = e.isGuarding ? '#38bdf8' : '#cbd5e1';
      ctx.lineWidth = e.isGuarding ? 3.2 : 2.2;
      ctx.beginPath();
      ctx.moveTo(w * 0.28, -h * 0.74 + bob);
      ctx.lineTo(w * 0.52, -h * 0.74 + bob);
      ctx.lineTo(w * 0.52, -h * 0.14 + bob);
      ctx.lineTo(w * 0.4, -h * 0.02 + bob);
      ctx.lineTo(w * 0.28, -h * 0.14 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (!flash) {
        ctx.strokeStyle = e.isGuarding ? '#fde047' : '#fb7185';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(w * 0.4, -h * 0.66 + bob);
        ctx.lineTo(w * 0.4, -h * 0.12 + bob);
        ctx.moveTo(w * 0.33, -h * 0.46 + bob);
        ctx.lineTo(w * 0.47, -h * 0.46 + bob);
        ctx.stroke();
      }
    }

    // === 7. CUSTOM ARTICULATED ARM + ORNATE GOTHIC WEAPONS ===
    ctx.save();
    ctx.translate(w * 0.2, -h * 0.58 + bob);
    ctx.rotate(weaponRot);
    ctx.fillStyle = flash ? '#ffffff' : e.def.accentColor;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.6;

    if (id === 'executioner' || id === 'boss_dread_knight') {
      ctx.fillStyle = flash ? '#ffffff' : '#334155';
      ctx.fillRect(-10, -3.5, 78, 7);
      ctx.fillStyle = flash ? '#ffffff' : e.def.accentColor;
      ctx.beginPath();
      ctx.moveTo(40, -26);
      ctx.quadraticCurveTo(72, 0, 40, 26);
      ctx.lineTo(30, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (id === 'bone_lancer' || id === 'warden') {
      ctx.fillStyle = flash ? '#ffffff' : '#78716c';
      ctx.fillRect(-18, -2.5, 82, 5);
      ctx.fillStyle = flash ? '#ffffff' : e.def.accentColor;
      ctx.beginPath();
      ctx.moveTo(60, -8);
      ctx.lineTo(88, 0);
      ctx.lineTo(60, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (id === 'plague_bomber') {
      ctx.fillStyle = flash ? '#ffffff' : '#22c55e';
      ctx.beginPath();
      ctx.arc(24, 6, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (id === 'void_wraith' || id === 'boss_necromancer') {
      ctx.fillStyle = flash ? '#ffffff' : '#1e293b';
      ctx.fillRect(-14, -2, 74, 4);
      ctx.fillStyle = flash ? '#ffffff' : e.def.accentColor;
      ctx.beginPath();
      ctx.moveTo(54, -3);
      ctx.quadraticCurveTo(76, 26, 36, 38);
      ctx.quadraticCurveTo(48, 16, 46, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (id === 'crimson_crossbowman') {
      // Mechanical Repeating Arbalest Crossbow + Glowing Scarlet Bolt
      ctx.fillStyle = flash ? '#ffffff' : '#3b1c2a';
      ctx.fillRect(-6, -3, 38, 6);
      ctx.strokeStyle = flash ? '#ffffff' : '#94a3b8';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(24, -18);
      ctx.quadraticCurveTo(36, 0, 24, 18);
      ctx.stroke();
      if (!flash) {
        ctx.strokeStyle = e.def.accentColor;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(10, -1);
        ctx.lineTo(44, -1);
        ctx.stroke();
      }
    } else if (id === 'blood_flagellant') {
      // Whirling Spiked Iron Censer-Flail
      const spinAngle =
        e.activePattern?.multiHitSpin && e.aiState === 'active'
          ? e.animTime * 22
          : Math.sin(e.animTime * 5) * 0.35;
      ctx.save();
      ctx.rotate(spinAngle);
      ctx.strokeStyle = flash ? '#ffffff' : '#94a3b8';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(54, 0);
      ctx.stroke();
      ctx.fillStyle = flash ? '#ffffff' : e.def.accentColor;
      ctx.beginPath();
      ctx.arc(58, 0, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else if (id === 'shadow_weaver') {
      // Arcane Blood-Rune Talismans
      ctx.fillStyle = flash ? '#ffffff' : '#c084fc';
      ctx.beginPath();
      ctx.moveTo(30, -10);
      ctx.lineTo(40, 0);
      ctx.lineTo(30, 10);
      ctx.lineTo(20, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (id === 'blood_golem') {
      // Massive Crimson Bone-Spiked Fist Club
      ctx.fillStyle = flash ? '#ffffff' : '#450a0a';
      ctx.beginPath();
      ctx.roundRect(-8, -8, 62, 16, 6);
      ctx.fill();
      ctx.stroke();
      if (!flash) {
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.moveTo(40, -14);
        ctx.lineTo(62, 0);
        ctx.lineTo(40, 14);
        ctx.closePath();
        ctx.fill();
      }
    } else if (id === 'acolyte' || id === 'boss_archbishop' || id === 'crimson_bat_lord') {
      ctx.fillStyle = flash ? '#ffffff' : '#475569';
      ctx.fillRect(-10, -2, 60, 4);
      ctx.fillStyle = flash ? '#ffffff' : e.def.accentColor;
      ctx.beginPath();
      ctx.arc(52, 0, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      const bladeLen = e.def.isBoss ? 76 : id === 'inquisitor' || id === 'vampire_duelist' ? 62 : 42;
      // Ornate crossguard
      if (!flash) {
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(-2, -9, 5, 18);
      }
      ctx.fillStyle = flash ? '#ffffff' : e.def.accentColor;
      ctx.beginPath();
      ctx.moveTo(2, -3.8);
      ctx.lineTo(bladeLen, -1.5);
      ctx.lineTo(bladeLen + 11, 0);
      ctx.lineTo(bladeLen, 3.8);
      ctx.lineTo(2, 3.8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
    } // end humanoid silhouette else

    ctx.restore(); // end scale/lean

    // Elemental Freeze / Burn Visual Overlays
    if (e.freezeTimer > 0 && e.aiState !== 'dead') {
      ctx.save();
      ctx.fillStyle = 'rgba(56, 189, 248, 0.24)';
      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-e.def.width * 0.52, 0);
      ctx.lineTo(-e.def.width * 0.58, -e.def.height * 0.65);
      ctx.lineTo(0, -e.def.height * 1.1);
      ctx.lineTo(e.def.width * 0.58, -e.def.height * 0.65);
      ctx.lineTo(e.def.width * 0.52, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Facet highlight prism lines
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, -e.def.height * 1.1);
      ctx.lineTo(-e.def.width * 0.14, -e.def.height * 0.35);
      ctx.lineTo(0, 0);
      ctx.stroke();
      ctx.restore();
    }
    if (e.burnTimer > 0 && e.aiState !== 'dead') {
      ctx.save();
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.78)';
      ctx.lineWidth = 2.4;
      const flicker = Math.sin(e.animTime * 18) * 4;
      ctx.beginPath();
      ctx.ellipse(0, -e.def.height * 0.48, e.def.width * 0.52 + flicker * 0.3, e.def.height * 0.52, 0, 0, Math.PI * 2);
      ctx.stroke();
      // Rising ember tongues
      ctx.fillStyle = '#fb923c';
      for (let i = 0; i < 3; i++) {
        const phase = (e.animTime * 4.5 + i * 2.1) % 1;
        const ex = Math.sin(e.animTime * 9 + i * 2) * e.def.width * 0.35;
        const ey = -phase * e.def.height * 1.05;
        ctx.globalAlpha = 1 - phase;
        ctx.beginPath();
        ctx.arc(ex, ey, 2.5 * (1 - phase * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // === ATTACK WINDUP TELEGRAPH GLINT (Gold = Parryable, Red = Unblockable) ===
    if (e.aiState === 'windup' && e.activePattern) {
      const progress = Math.max(0, 1 - e.stateTimer / e.activePattern.windup);
      const isParryable = e.activePattern.parryable;
      const glintColor = isParryable ? '#fde047' : '#ef4444';
      ctx.save();
      ctx.translate(0, -e.def.height * 0.88);
      ctx.strokeStyle = glintColor;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(e.facing * 18, 0, 8 + (1 - progress) * 24, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = glintColor;
      const starSize = 10 + progress * 10;
      ctx.beginPath();
      ctx.moveTo(e.facing * 18, -starSize);
      ctx.lineTo(e.facing * 18 + 3, -3);
      ctx.lineTo(e.facing * 18 + starSize, 0);
      ctx.lineTo(e.facing * 18 + 3, 3);
      ctx.lineTo(e.facing * 18, starSize);
      ctx.lineTo(e.facing * 18 - 3, 3);
      ctx.lineTo(e.facing * 18 - starSize, 0);
      ctx.lineTo(e.facing * 18 - 3, -3);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    if (e.aiState === 'staggered') {
      ctx.save();
      ctx.font = '700 12px "JetBrains Mono", monospace';
      ctx.fillStyle = '#fde047';
      ctx.textAlign = 'center';
      ctx.fillText('STAGGERED', 0, -e.def.height - 20);
      ctx.restore();
    }

    if (!e.def.isBoss && e.aiState !== 'dead' && e.hp < e.maxHp) {
      const barW = e.def.isMiniBoss ? 86 : 54;
      const barY = -e.def.height - 14;
      ctx.fillStyle = 'rgba(8, 9, 13, 0.88)';
      ctx.fillRect(-barW / 2 - 1, barY - 1, barW + 2, 7);
      ctx.fillStyle = '#e11d48';
      ctx.fillRect(-barW / 2, barY, barW * Math.max(0, e.hp / e.maxHp), 4);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-barW / 2, barY + 4, barW * Math.max(0, e.poise / e.maxPoise), 1.5);
    }

    if (isLocked && e.aiState !== 'dead') {
      ctx.save();
      ctx.translate(0, -e.def.height * 0.55);
      ctx.rotate(e.animTime * 2.2);
      const r = Math.max(24, e.def.width * 0.48);
      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r, 0);
      ctx.lineTo(0, r);
      ctx.lineTo(-r, 0);
      ctx.closePath();
      ctx.stroke();

      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  private drawDynamicLights(
    ctx: CanvasRenderingContext2D,
    world: GameWorldState,
    settings: GameSettings
  ): void {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const t = world.runTimeSec;
    const biome = BIOMES[world.biomeIndex] || BIOMES[0];
    const isCrypt = biome.id === 'catacombs' || biome.id === 'ossuary';
    const torchWarmColor = isCrypt ? '#34d399' : '#fb923c';
    const candleTint = isCrypt ? '#67e8f9' : '#f59e0b';

    // 1. Flickering Torch & Candle Additive Light Overlays (Arena Sconces + Floor Specular Reflections)
    for (let fx = 40; fx < world.arenaWidth - 40; fx += 260) {
      const torchX = fx + 218;
      if (torchX < world.cameraX - 240 || torchX > world.cameraX + VIRTUAL_WIDTH + 240) continue;

      const flick = this.getTorchFlicker(t, torchX * 0.13);
      const torchY = world.floorY - 134;
      const radius = 158 * flick;
      const tg = ctx.createRadialGradient(torchX, torchY, 4, torchX, torchY, radius);
      tg.addColorStop(0, this.hexWithAlpha(torchWarmColor, 0.24 * flick));
      tg.addColorStop(0.45, this.hexWithAlpha(biome.particleColor, 0.1 * flick));
      tg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = tg;
      ctx.beginPath();
      ctx.arc(torchX, torchY, radius, 0, Math.PI * 2);
      ctx.fill();

      // Warm candle/torch reflection pool across the polished gothic stone floor
      if (settings.floorReflections) {
        const floorPool = ctx.createRadialGradient(
          torchX,
          world.floorY + 26,
          4,
          torchX,
          world.floorY + 26,
          120 * flick
        );
        floorPool.addColorStop(0, this.hexWithAlpha(candleTint, 0.14 * flick));
        floorPool.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = floorPool;
        ctx.beginPath();
        ctx.ellipse(torchX, world.floorY + 24, 120 * flick, 26, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 2. Flickering Balcony Candle Sconce Light Cones
    for (const plat of world.platforms) {
      for (const endX of [plat.x + 6, plat.x + plat.w - 6]) {
        if (endX < world.cameraX - 150 || endX > world.cameraX + VIRTUAL_WIDTH + 150) continue;
        const flick = this.getTorchFlicker(t, endX * 0.29);
        const cg = ctx.createRadialGradient(endX, plat.y - 18, 2, endX, plat.y - 18, 72 * flick);
        cg.addColorStop(0, this.hexWithAlpha(candleTint, 0.22 * flick));
        cg.addColorStop(0.55, this.hexWithAlpha(biome.particleColor, 0.08 * flick));
        cg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.arc(endX, plat.y - 18, 72 * flick, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 3. Subtle hero lantern glow tinted by active weapon
    const p = world.player;
    const heroColor = p.eclipseTriggerTimer > 0 ? '#e11d48' : WEAPONS[p.weapon].accentColor;
    const heroRadius = p.eclipseTriggerTimer > 0 ? 185 : 112;
    const hg = ctx.createRadialGradient(p.x, p.y - 46, 4, p.x, p.y - 46, heroRadius);
    hg.addColorStop(0, this.hexWithAlpha(heroColor, p.eclipseTriggerTimer > 0 ? 0.25 : 0.11));
    hg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 46, heroRadius, 0, Math.PI * 2);
    ctx.fill();

    // 4. Dynamic combat impact / parry / awakening light blooms
    for (const b of world.lightBlooms) {
      const a = b.alpha * Math.max(0, b.life / b.maxLife);
      const grad = ctx.createRadialGradient(b.x, b.y, 2, b.x, b.y, b.radius);
      grad.addColorStop(0, this.hexWithAlpha(b.color, a));
      grad.addColorStop(0.5, this.hexWithAlpha(b.color, a * 0.38));
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawAfterimage(ctx: CanvasRenderingContext2D, g: AfterimageGhost): void {
    const alpha = (g.life / g.maxLife) * 0.45;
    ctx.save();
    ctx.translate(g.x, g.y);
    ctx.scale(g.facing, 1);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = g.color;
    ctx.beginPath();
    ctx.moveTo(-12, 0);
    ctx.lineTo(-16, -74);
    ctx.lineTo(14, -74);
    ctx.lineTo(12, 0);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(2, -84, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawSlashArc(ctx: CanvasRenderingContext2D, s: SlashArcEffect): void {
    const t = 1 - s.life / s.maxLife;
    const alpha = Math.max(0, 1 - t);
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.scale(s.facing, 1);
    ctx.globalAlpha = alpha;
    ctx.globalCompositeOperation = 'lighter';

    ctx.strokeStyle = s.color;
    ctx.fillStyle = s.color;
    ctx.lineCap = 'round';
    const sec = s.secondaryColor || '#fde047';

    if (s.style === 'crescent_360') {
      // Twin-orbit 2.5D whirlwind vortex ribbons
      ctx.lineWidth = 14 * (1 - t * 0.55);
      ctx.beginPath();
      ctx.ellipse(0, 0, s.radius * (0.9 + t * 0.25), s.radius * 0.4, t * 0.3, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = sec;
      ctx.lineWidth = 6 * (1 - t * 0.5);
      ctx.beginPath();
      ctx.ellipse(0, -6, s.radius * 0.85, s.radius * 0.28, -t * 0.45, Math.PI * 0.2, Math.PI * 1.85);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5 * (1 - t * 0.7);
      ctx.beginPath();
      ctx.ellipse(0, 0, s.radius * 0.96, s.radius * 0.36, 0, -0.5 + t * 5, Math.PI * 0.9 + t * 5);
      ctx.stroke();
    } else if (s.style === 'thrust') {
      // Supersonic lance cone + triple Mach rings
      ctx.lineWidth = 11 * (1 - t * 0.5);
      ctx.beginPath();
      ctx.moveTo(-12, 0);
      ctx.lineTo(s.radius * (1.25 + t * 0.45), 0);
      ctx.stroke();

      ctx.strokeStyle = sec;
      ctx.lineWidth = 3;
      for (let r = 0; r < 3; r++) {
        const rx = s.radius * (0.3 + r * 0.35 + t * 0.25);
        ctx.beginPath();
        ctx.ellipse(rx, 0, 5, (14 - r * 3) * (1 - t * 0.4), 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(8, 0);
      ctx.lineTo(s.radius * 1.55, 0);
      ctx.stroke();
    } else if (s.style === 'void_sever') {
      // DMC Vergil/Dante-style multi-angle dimensional tear slashes
      const cuts = s.isFinisher ? 5 : 3;
      for (let c = 0; c < cuts; c++) {
        const ang = -0.75 + c * 0.42;
        const len = s.radius * (1.15 + (c % 2) * 0.35);
        ctx.save();
        ctx.translate((c - 1) * 14, (c % 2 === 0 ? -1 : 1) * 10);
        ctx.rotate(ang);
        ctx.strokeStyle = c % 2 === 0 ? s.color : sec;
        ctx.lineWidth = (7 - c * 0.6) * (1 - t * 0.45);
        ctx.beginPath();
        ctx.moveTo(-len * 0.5, 0);
        ctx.lineTo(len, 0);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.2 * (1 - t * 0.6);
        ctx.beginPath();
        ctx.moveTo(-len * 0.35, 0);
        ctx.lineTo(len * 0.9, 0);
        ctx.stroke();
        ctx.restore();
      }
    } else if (s.style === 'x_rend') {
      const expand = 0.8 + t * 0.35;
      ctx.lineWidth = 9 * (1 - t * 0.5);
      ctx.beginPath();
      ctx.moveTo(-s.radius * 0.45 * expand, -s.radius * 0.55 * expand);
      ctx.lineTo(s.radius * 0.85 * expand, s.radius * 0.55 * expand);
      ctx.stroke();

      ctx.strokeStyle = sec;
      ctx.beginPath();
      ctx.moveTo(-s.radius * 0.45 * expand, s.radius * 0.55 * expand);
      ctx.lineTo(s.radius * 0.85 * expand, -s.radius * 0.55 * expand);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-s.radius * 0.35, -s.radius * 0.45);
      ctx.lineTo(s.radius * 0.75, s.radius * 0.45);
      ctx.moveTo(-s.radius * 0.35, s.radius * 0.45);
      ctx.lineTo(s.radius * 0.75, -s.radius * 0.45);
      ctx.stroke();
    } else if (s.style === 'flurry') {
      // Rapid crisscrossing blade needles & twin streaks
      for (let f = 0; f < 5; f++) {
        const oy = (f - 2) * 14;
        const ox = ((f * 19 + Math.floor(t * 20) * 11) % 28) - 10;
        ctx.strokeStyle = f % 2 === 0 ? s.color : sec;
        ctx.lineWidth = 4.5 * (1 - t * 0.4);
        ctx.beginPath();
        ctx.moveTo(ox - 14, oy - 7);
        ctx.lineTo(ox + s.radius * 1.12, oy + 7);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(ox, oy - 4);
        ctx.lineTo(ox + s.radius * 0.95, oy + 4);
        ctx.stroke();
      }
    } else if (s.style === 'pull_hook') {
      // Sweeping hook arc + taut glowing soul chain retracting inward
      ctx.lineWidth = 11 * (1 - t * 0.55);
      ctx.beginPath();
      ctx.arc(16, 0, s.radius * 0.92, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.stroke();

      ctx.strokeStyle = sec;
      ctx.lineWidth = 3.5;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.moveTo(s.radius * (1.15 - t * 0.75), 0);
      ctx.lineTo(-14, 0);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (s.style === 'dive_slam') {
      // Vertical meteor trail + expanding ground shatter spikes
      ctx.lineWidth = 11 * (1 - t * 0.5);
      ctx.beginPath();
      ctx.arc(0, 0, s.radius * (0.7 + t * 0.35), -0.25, Math.PI + 0.25);
      ctx.stroke();

      ctx.strokeStyle = sec;
      ctx.lineWidth = 4;
      for (let sp = -2; sp <= 2; sp++) {
        ctx.beginPath();
        ctx.moveTo(sp * 16, 10);
        ctx.lineTo(sp * (24 + t * 14), -26 - (2 - Math.abs(sp)) * 12);
        ctx.stroke();
      }
    } else if (s.style === 'uppercut') {
      // Rising vertical pillar slash + upward spiral rings
      ctx.lineWidth = 13 * (1 - t * 0.55);
      ctx.beginPath();
      ctx.arc(-6, 8, s.radius * 0.95, -Math.PI * 0.55, Math.PI * 0.15);
      ctx.stroke();

      ctx.strokeStyle = sec;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.ellipse(10, -t * s.radius * 0.8, 22, 7, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3.5 * (1 - t * 0.65);
      ctx.beginPath();
      ctx.arc(-6, 8, s.radius * 0.92, -Math.PI * 0.55, Math.PI * 0.15);
      ctx.stroke();
    } else if (s.style === 'gunshot') {
      // Muzzle flash star + high-velocity bullet tracer lines
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 3.5 * (1 - t * 0.5);
      for (let b = -1; b <= 1; b++) {
        ctx.beginPath();
        ctx.moveTo(8, b * 8);
        ctx.lineTo(s.radius * (1.2 + t * 0.4), b * 12);
        ctx.stroke();
      }
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(10, 0, 14 * (1 - t * 0.7), 0, Math.PI * 2);
      ctx.fill();
    } else if (s.style === 'horizontal') {
      // Wide 2.5D perspective flat bisecting arc
      ctx.lineWidth = 13 * (1 - t * 0.55);
      ctx.beginPath();
      ctx.ellipse(12, 0, s.radius * 1.18, s.radius * 0.26, 0, -Math.PI * 0.52, Math.PI * 0.52);
      ctx.stroke();

      ctx.strokeStyle = sec;
      ctx.lineWidth = 4.5 * (1 - t * 0.6);
      ctx.beginPath();
      ctx.ellipse(12, 0, s.radius * 1.24, s.radius * 0.3, 0, -Math.PI * 0.35, Math.PI * 0.35);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(12, 0, s.radius * 1.12, s.radius * 0.24, 0, -Math.PI * 0.42, Math.PI * 0.42);
      ctx.stroke();
    } else {
      // Tapered diagonal_down / diagonal_up dual-tone crescent ribbon
      const startA = s.style === 'diagonal_up' ? Math.PI * 0.35 : -Math.PI * 0.68;
      const endA = s.style === 'diagonal_up' ? -Math.PI * 0.65 : Math.PI * 0.38;
      const minA = Math.min(startA, endA);
      const maxA = Math.max(startA, endA);

      ctx.lineWidth = (s.isFinisher ? 17 : 13) * (1 - t * 0.6);
      ctx.beginPath();
      ctx.arc(0, 0, s.radius, minA, maxA);
      ctx.stroke();

      ctx.strokeStyle = sec;
      ctx.lineWidth = 5 * (1 - t * 0.6);
      ctx.beginPath();
      ctx.arc(0, 0, s.radius * 1.07, minA + 0.15, maxA - 0.15);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3.5 * (1 - t * 0.7);
      ctx.beginPath();
      ctx.arc(0, 0, s.radius * 0.96, minA, maxA);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawParticles(
    ctx: CanvasRenderingContext2D,
    world: GameWorldState,
    quality: QualityPreset
  ): void {
    const step = quality === 'low' ? 2 : 1;
    for (let i = 0; i < world.particles.length; i += step) {
      const pt = world.particles[i];
      if (!pt.active) continue;
      const alpha = pt.alpha * Math.max(0, pt.life / pt.maxLife);
      if (alpha <= 0.01) continue;

      ctx.save();
      ctx.globalAlpha = alpha;
      if (pt.kind === 'ring') {
        const progress = 1 - pt.life / pt.maxLife;
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = Math.max(1, 4 * (1 - progress));
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size * (0.4 + progress * 1.4), 0, Math.PI * 2);
        ctx.stroke();
      } else if (pt.kind === 'petal') {
        const flutter = world.runTimeSec * 3.2 + pt.x * 0.04;
        ctx.translate(pt.x + Math.sin(flutter) * 6, pt.y);
        ctx.rotate(flutter);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, pt.size * 0.9, pt.size * 0.48, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = pt.color;
        ctx.fillRect(pt.x - pt.size * 0.5, pt.y - pt.size * 0.5, pt.size, pt.size);
      }
      ctx.restore();
    }
  }

  private drawDebugHitboxes(ctx: CanvasRenderingContext2D, world: GameWorldState): void {
    const p = world.player;
    ctx.save();
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 2;
    ctx.strokeRect(p.x - p.width * 0.5, p.y - p.height, p.width, p.height);

    if (
      p.action === 'attack' &&
      p.currentMove &&
      p.moveElapsed >= p.currentMove.startup &&
      p.moveElapsed <= p.currentMove.startup + p.currentMove.active
    ) {
      const m = p.currentMove;
      const cx = p.x + p.facing * m.hitboxOffsetX;
      const cy = p.y + m.hitboxOffsetY;
      ctx.strokeStyle = '#38bdf8';
      ctx.strokeRect(cx - m.hitboxW * 0.5, cy - m.hitboxH * 0.5, m.hitboxW, m.hitboxH);
    }

    for (const e of world.enemies) {
      if (e.aiState === 'dead') continue;
      ctx.strokeStyle = '#f59e0b';
      ctx.strokeRect(e.x - e.def.width * 0.5, e.y - e.def.height, e.def.width, e.def.height);

      if (e.aiState === 'active' && e.activePattern && !e.activePattern.isRanged) {
        const pat = e.activePattern;
        const hx = e.x + e.facing * pat.hitboxOffsetX;
        const hy = e.y + pat.hitboxOffsetY;
        ctx.strokeStyle = '#ef4444';
        ctx.strokeRect(hx - pat.hitboxW * 0.5, hy - pat.hitboxH * 0.5, pat.hitboxW, pat.hitboxH);
      }
    }
    ctx.restore();
  }

  private drawAtmosphericOverlay(
    ctx: CanvasRenderingContext2D,
    world: GameWorldState,
    settings: GameSettings
  ): void {
    const quality = settings.quality;
    const biome = BIOMES[world.biomeIndex] || BIOMES[0];
    const t = world.runTimeSec;

    // 1. Foreground Foggy Graveyard Depth Veil (drifting multi-band mist across lower screen)
    if (quality !== 'low') {
      const mistGrad = ctx.createLinearGradient(0, VIRTUAL_HEIGHT - 210, 0, VIRTUAL_HEIGHT);
      mistGrad.addColorStop(0, 'rgba(0,0,0,0)');
      mistGrad.addColorStop(0.5, this.hexWithAlpha(biome.ambientTint, settings.floorReflections ? 0.12 : 0.07));
      mistGrad.addColorStop(1, 'rgba(4, 3, 9, 0.62)');
      ctx.fillStyle = mistGrad;
      ctx.fillRect(0, VIRTUAL_HEIGHT - 210, VIRTUAL_WIDTH, 210);

      // Slow foreground billowing fog banks
      ctx.save();
      const fgDrift = (t * 28 + world.cameraX * 0.55) % 520;
      for (let i = -1; i < 4; i++) {
        const fx = i * 520 - fgDrift;
        const fy = VIRTUAL_HEIGHT - 44 + Math.sin(t * 0.7 + i * 1.7) * 10;
        const fogBank = ctx.createRadialGradient(fx + 260, fy, 18, fx + 260, fy, 300);
        fogBank.addColorStop(0, this.hexWithAlpha(biome.ambientTint, 0.085));
        fogBank.addColorStop(0.6, 'rgba(18, 14, 28, 0.14)');
        fogBank.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = fogBank;
        ctx.beginPath();
        ctx.ellipse(fx + 260, fy, 300, 64, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 2. Subtle Warm Candle / Torchlight Screen Rim Pulse (Shader-style ambient flicker)
    if (settings.dynamicBloom && quality !== 'low') {
      const globalFlicker = 0.025 + (this.getTorchFlicker(t, 4.2) - 0.85) * 0.07;
      if (globalFlicker > 0.005) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const isCrypt = biome.id === 'catacombs' || biome.id === 'ossuary';
        const warmTint = isCrypt ? '#34d399' : '#f97316';
        const wash = ctx.createRadialGradient(
          VIRTUAL_WIDTH * 0.5,
          VIRTUAL_HEIGHT * 0.78,
          VIRTUAL_WIDTH * 0.15,
          VIRTUAL_WIDTH * 0.5,
          VIRTUAL_HEIGHT * 0.6,
          VIRTUAL_WIDTH * 0.65
        );
        wash.addColorStop(0, this.hexWithAlpha(warmTint, Math.max(0, globalFlicker)));
        wash.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = wash;
        ctx.fillRect(0, 0, VIRTUAL_WIDTH, VIRTUAL_HEIGHT);
        ctx.restore();
      }
    }

    // 3. Backlit Drifting Dusty Motes in Cathedral & Graveyard Mist
    if (settings.ambientParticles && (quality === 'high' || quality === 'ultra')) {
      ctx.save();
      const moteCount = quality === 'ultra' ? 24 : 14;
      for (let i = 0; i < moteCount; i++) {
        const mx = ((i * 197 + t * (14 + (i % 4) * 6)) % VIRTUAL_WIDTH);
        const my = ((i * 113 + Math.sin(t * 0.9 + i) * 32 - t * 9) % VIRTUAL_HEIGHT + VIRTUAL_HEIGHT) % VIRTUAL_HEIGHT;
        const alpha = 0.18 + Math.sin(t * 2.4 + i * 1.3) * 0.12;
        ctx.fillStyle = this.hexWithAlpha(i % 3 === 0 ? '#fde68a' : biome.ambientTint, Math.max(0.04, alpha));
        ctx.beginPath();
        ctx.arc(mx, my, 1.2 + (i % 3) * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 4. Nocturnal Cinema Vignette Framing
    const vigAlpha = Math.max(0.18, Math.min(1, settings.vignetteIntensity ?? 0.68));
    const grad = ctx.createRadialGradient(
      VIRTUAL_WIDTH * 0.5,
      VIRTUAL_HEIGHT * 0.46,
      VIRTUAL_WIDTH * 0.3,
      VIRTUAL_WIDTH * 0.5,
      VIRTUAL_HEIGHT * 0.5,
      VIRTUAL_WIDTH * 0.7
    );
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, `rgba(3, 2, 7, ${vigAlpha})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIRTUAL_WIDTH, VIRTUAL_HEIGHT);

    // 5. Slow-motion astral tint on Perfect Dodge / Parry
    if (world.slowMoTimer > 0) {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.1)';
      ctx.fillRect(0, 0, VIRTUAL_WIDTH, VIRTUAL_HEIGHT);
    }
  }

  private getTorchFlicker(time: number, seed: number): number {
    return (
      0.92 +
      Math.sin(time * 7.3 + seed) * 0.06 +
      Math.sin(time * 16.7 + seed * 2.1) * 0.04 +
      Math.cos(time * 29.1 + seed * 3.7) * 0.025
    );
  }

  private drawFlameTear(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    halfW: number,
    height: number,
    flicker: number,
    coreColor: string,
    outerColor: string
  ): void {
    const sway = (flicker - 0.92) * 18;
    const h = height * flicker;
    ctx.fillStyle = outerColor;
    ctx.beginPath();
    ctx.moveTo(x - halfW, y);
    ctx.quadraticCurveTo(x - halfW * 0.7, y - h * 0.55, x + sway, y - h);
    ctx.quadraticCurveTo(x + halfW * 0.7, y - h * 0.55, x + halfW, y);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = coreColor;
    ctx.beginPath();
    ctx.moveTo(x - halfW * 0.45, y);
    ctx.quadraticCurveTo(x - halfW * 0.25, y - h * 0.4, x + sway * 0.6, y - h * 0.68);
    ctx.quadraticCurveTo(x + halfW * 0.25, y - h * 0.4, x + halfW * 0.45, y);
    ctx.closePath();
    ctx.fill();
  }

  private hexWithAlpha(hex: string, alpha: number): string {
    const cleaned = hex.replace('#', '');
    if (cleaned.length !== 6) return `rgba(226, 232, 240, ${alpha})`;
    const r = parseInt(cleaned.slice(0, 2), 16);
    const g = parseInt(cleaned.slice(2, 4), 16);
    const b = parseInt(cleaned.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
}
