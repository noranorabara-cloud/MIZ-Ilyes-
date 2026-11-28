import * as THREE from 'three';

export interface TextureBundle3D {
  cathedralFloor: THREE.CanvasTexture;
  cathedralFloorRoughness: THREE.CanvasTexture;
  castleMarbleFloor: THREE.CanvasTexture;
  obsidianFloor: THREE.CanvasTexture;
  ashenEarth: THREE.CanvasTexture;
  gothicWall: THREE.CanvasTexture;
  crimsonCarpet: THREE.CanvasTexture;
  stainedGlass: THREE.CanvasTexture;
  ironwoodBark: THREE.CanvasTexture;
  runeStoneEmissive: THREE.CanvasTexture;
  leatherArmor: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  softGlow: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  isColor: boolean,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

export function createTextureBundle3D(maxAnisotropy = 4): TextureBundle3D {
  const all: THREE.Texture[] = [];
  const track = (t: THREE.CanvasTexture) => {
    all.push(t);
    return t;
  };

  // 1. Dark Moody Cathedral Flagstone Floor + Wet Roughness Map
  const [catC, catCtx] = makeCanvas(512, 512);
  const [catRC, catRCtx] = makeCanvas(256, 256);
  catCtx.fillStyle = '#09070d';
  catCtx.fillRect(0, 0, 512, 512);
  catRCtx.fillStyle = '#484848';
  catRCtx.fillRect(0, 0, 256, 256);
  const rand1 = seededRand(101);
  for (let row = 0; row < 8; row++) {
    const offset = (row % 2) * 32;
    for (let col = -1; col < 9; col++) {
      const x = col * 64 + offset;
      const y = row * 64;
      const shade = 14 + Math.floor(rand1() * 14);
      catCtx.fillStyle = `rgb(${shade + 2}, ${shade}, ${shade + 7})`;
      catCtx.fillRect(x + 2, y + 2, 60, 60);
      catCtx.strokeStyle = 'rgba(180,170,210,0.04)';
      catCtx.strokeRect(x + 3, y + 3, 58, 58);
      if (rand1() > 0.68) {
        catCtx.fillStyle = 'rgba(120,14,42,0.14)';
        catCtx.fillRect(x + 10 + rand1() * 22, y + 10 + rand1() * 22, 18, 10);
      }
      // Subtle wet puddle patches in roughness map (darker = glossier reflection)
      const rVal = rand1() > 0.62 ? 26 : 95 + Math.floor(rand1() * 55);
      catRCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
      catRCtx.fillRect((x + 2) * 0.5, (y + 2) * 0.5, 30, 30);
    }
  }
  const cathedralFloor = track(finalizeTexture(catC, 6, 18, true, maxAnisotropy));
  const cathedralFloorRoughness = track(finalizeTexture(catRC, 6, 18, false, maxAnisotropy));

  // 2. Dark Checkered Gothic Marble Floor
  const [marC, marCtx] = makeCanvas(256, 256);
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      const dark = (x + y) % 2 === 0;
      marCtx.fillStyle = dark ? '#08060c' : '#140f1a';
      marCtx.fillRect(x * 64, y * 64, 64, 64);
      marCtx.strokeStyle = dark ? '#1f1828' : '#2a2035';
      marCtx.lineWidth = 1.2;
      marCtx.beginPath();
      marCtx.moveTo(x * 64 + 6, y * 64 + 14);
      marCtx.lineTo(x * 64 + 54, y * 64 + 48);
      marCtx.stroke();
      marCtx.strokeStyle = 'rgba(202,138,4,0.08)';
      marCtx.strokeRect(x * 64 + 1, y * 64 + 1, 62, 62);
    }
  }
  const castleMarbleFloor = track(finalizeTexture(marC, 8, 20, true, maxAnisotropy));

  // 3. Obsidian Abyssal Stone Floor
  const [obsC, obsCtx] = makeCanvas(256, 256);
  obsCtx.fillStyle = '#07050e';
  obsCtx.fillRect(0, 0, 256, 256);
  const rand2 = seededRand(202);
  for (let i = 0; i < 42; i++) {
    obsCtx.strokeStyle =
      i % 4 === 0 ? 'rgba(168,85,247,0.34)' : 'rgba(148,163,184,0.06)';
    obsCtx.lineWidth = i % 4 === 0 ? 1.6 : 1;
    obsCtx.beginPath();
    const sx = rand2() * 256;
    const sy = rand2() * 256;
    obsCtx.moveTo(sx, sy);
    obsCtx.lineTo(sx + (rand2() - 0.5) * 90, sy + (rand2() - 0.5) * 90);
    obsCtx.stroke();
  }
  const obsidianFloor = track(finalizeTexture(obsC, 6, 16, true, maxAnisotropy));

  // 4. Ashen Forest Soil & Blood Ash Patches
  const [ashC, ashCtx] = makeCanvas(256, 256);
  ashCtx.fillStyle = '#0c0a0d';
  ashCtx.fillRect(0, 0, 256, 256);
  const rand3 = seededRand(303);
  for (let i = 0; i < 240; i++) {
    const r = 10 + Math.floor(rand3() * 18);
    ashCtx.fillStyle =
      rand3() > 0.85
        ? 'rgba(105, 16, 24, 0.28)'
        : `rgba(${r + 4}, ${r + 2}, ${r + 5}, 0.58)`;
    ashCtx.beginPath();
    ashCtx.arc(rand3() * 256, rand3() * 256, 3 + rand3() * 14, 0, Math.PI * 2);
    ashCtx.fill();
  }
  const ashenEarth = track(finalizeTexture(ashC, 14, 24, true, maxAnisotropy));

  // 5. Deep Gothic Ashlar Masonry Wall
  const [walC, walCtx] = makeCanvas(256, 256);
  walCtx.fillStyle = '#0d0b12';
  walCtx.fillRect(0, 0, 256, 256);
  const rand4 = seededRand(404);
  for (let r = 0; r < 8; r++) {
    const off = (r % 2) * 32;
    for (let c = -1; c < 5; c++) {
      const b = 14 + Math.floor(rand4() * 11);
      walCtx.fillStyle = `rgb(${b + 2}, ${b}, ${b + 5})`;
      walCtx.fillRect(c * 64 + off + 2, r * 32 + 2, 60, 28);
      walCtx.fillStyle = 'rgba(255,255,255,0.02)';
      walCtx.fillRect(c * 64 + off + 2, r * 32 + 2, 60, 3);
    }
  }
  const gothicWall = track(finalizeTexture(walC, 3, 2, true, maxAnisotropy));

  // 6. Deep Velvet Crimson Carpet (rich dark burgundy — zero washed-out pink)
  const [carC, carCtx] = makeCanvas(256, 256);
  carCtx.fillStyle = '#1b040c';
  carCtx.fillRect(0, 0, 256, 256);
  carCtx.fillStyle = '#380614';
  carCtx.fillRect(26, 0, 204, 256);
  carCtx.fillStyle = '#8a6214';
  carCtx.fillRect(10, 0, 9, 256);
  carCtx.fillRect(237, 0, 9, 256);
  carCtx.strokeStyle = 'rgba(212,165,58,0.28)';
  carCtx.lineWidth = 2;
  for (let y = 0; y < 256; y += 64) {
    carCtx.strokeRect(42, y + 8, 172, 48);
    carCtx.beginPath();
    carCtx.arc(128, y + 32, 16, 0, Math.PI * 2);
    carCtx.stroke();
  }
  const crimsonCarpet = track(finalizeTexture(carC, 1, 14, true, maxAnisotropy));

  // 7. Gothic Stained Glass Rose / Lancet Window
  const [stgC, stgCtx] = makeCanvas(256, 512);
  const grad = stgCtx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#9f1239');
  grad.addColorStop(0.45, '#4c1d95');
  grad.addColorStop(0.75, '#1e3a8a');
  grad.addColorStop(1, '#6b0f26');
  stgCtx.fillStyle = grad;
  stgCtx.fillRect(0, 0, 256, 512);
  stgCtx.strokeStyle = '#06040a';
  stgCtx.lineWidth = 9;
  stgCtx.strokeRect(8, 8, 240, 496);
  for (let y = 64; y < 512; y += 64) {
    stgCtx.beginPath();
    stgCtx.moveTo(0, y);
    stgCtx.lineTo(256, y);
    stgCtx.stroke();
  }
  stgCtx.beginPath();
  stgCtx.moveTo(128, 0);
  stgCtx.lineTo(128, 512);
  stgCtx.stroke();
  stgCtx.fillStyle = 'rgba(253,224,71,0.38)';
  stgCtx.beginPath();
  stgCtx.arc(128, 128, 42, 0, Math.PI * 2);
  stgCtx.fill();
  stgCtx.stroke();
  const stainedGlass = track(finalizeTexture(stgC, 1, 1, true, maxAnisotropy));

  // 8. Ironwood Bark
  const [brkC, brkCtx] = makeCanvas(128, 256);
  brkCtx.fillStyle = '#120f11';
  brkCtx.fillRect(0, 0, 128, 256);
  const rand5 = seededRand(505);
  for (let i = 0; i < 45; i++) {
    brkCtx.fillStyle = rand5() > 0.5 ? '#1c171a' : '#090708';
    brkCtx.fillRect(rand5() * 124, 0, 3 + rand5() * 5, 256);
  }
  const ironwoodBark = track(finalizeTexture(brkC, 2, 3, true, maxAnisotropy));

  // 9. Abyssal Glowing Rune Ring Emissive Map
  const [runC, runCtx] = makeCanvas(256, 256);
  runCtx.fillStyle = '#000000';
  runCtx.fillRect(0, 0, 256, 256);
  runCtx.strokeStyle = '#c084fc';
  runCtx.lineWidth = 4;
  runCtx.beginPath();
  runCtx.arc(128, 128, 108, 0, Math.PI * 2);
  runCtx.stroke();
  runCtx.strokeStyle = '#e11d48';
  runCtx.lineWidth = 3;
  runCtx.beginPath();
  runCtx.arc(128, 128, 76, 0, Math.PI * 2);
  runCtx.stroke();
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2;
    runCtx.beginPath();
    runCtx.moveTo(128 + Math.cos(ang) * 76, 128 + Math.sin(ang) * 76);
    runCtx.lineTo(128 + Math.cos(ang) * 108, 128 + Math.sin(ang) * 108);
    runCtx.stroke();
  }
  const runeStoneEmissive = track(finalizeTexture(runC, 1, 1, true, maxAnisotropy));

  // 10. Gothic Engraved Leather & Silver Coat Texture for Protagonist/Armor
  const [leaC, leaCtx] = makeCanvas(256, 256);
  leaCtx.fillStyle = '#121118';
  leaCtx.fillRect(0, 0, 256, 256);
  const rand6 = seededRand(606);
  for (let i = 0; i < 400; i++) {
    const g = 14 + Math.floor(rand6() * 14);
    leaCtx.fillStyle = `rgb(${g},${g},${g + 4})`;
    leaCtx.fillRect(rand6() * 256, rand6() * 256, 3, 2);
  }
  // Subtle silver gothic filigree trim & seam lines
  leaCtx.strokeStyle = 'rgba(180,192,215,0.22)';
  leaCtx.lineWidth = 2;
  leaCtx.strokeRect(10, 10, 236, 236);
  leaCtx.beginPath();
  leaCtx.moveTo(128, 0);
  leaCtx.lineTo(128, 256);
  leaCtx.stroke();
  const leatherArmor = track(finalizeTexture(leaC, 1, 1, true, maxAnisotropy));

  // 11. Ground Contact Shadow Blob
  const [shC, shCtx] = makeCanvas(128, 128);
  const shGrad = shCtx.createRadialGradient(64, 64, 8, 64, 64, 60);
  shGrad.addColorStop(0, 'rgba(0,0,0,0.82)');
  shGrad.addColorStop(0.6, 'rgba(0,0,0,0.38)');
  shGrad.addColorStop(1, 'rgba(0,0,0,0)');
  shCtx.fillStyle = shGrad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadow = track(finalizeTexture(shC, 1, 1, false, 1));
  contactShadow.wrapS = THREE.ClampToEdgeWrapping;
  contactShadow.wrapT = THREE.ClampToEdgeWrapping;

  // 12. Soft Glow Sprite
  const [glC, glCtx] = makeCanvas(64, 64);
  const glGrad = glCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
  glGrad.addColorStop(0, 'rgba(255,255,255,1)');
  glGrad.addColorStop(0.35, 'rgba(255,255,255,0.6)');
  glGrad.addColorStop(1, 'rgba(255,255,255,0)');
  glCtx.fillStyle = glGrad;
  glCtx.fillRect(0, 0, 64, 64);
  const softGlow = track(finalizeTexture(glC, 1, 1, true, 1));
  softGlow.wrapS = THREE.ClampToEdgeWrapping;
  softGlow.wrapT = THREE.ClampToEdgeWrapping;

  return {
    cathedralFloor,
    cathedralFloorRoughness,
    castleMarbleFloor,
    obsidianFloor,
    ashenEarth,
    gothicWall,
    crimsonCarpet,
    stainedGlass,
    ironwoodBark,
    runeStoneEmissive,
    leatherArmor,
    contactShadow,
    softGlow,
    dispose: () => {
      for (const tex of all) tex.dispose();
    },
  };
}
