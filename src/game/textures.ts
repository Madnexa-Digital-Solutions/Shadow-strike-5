import * as THREE from 'three';

export interface ProceduralTextureSet {
  stoneAlbedo: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  dojoCrest: THREE.CanvasTexture;
  woodAlbedo: THREE.CanvasTexture;
  roofTileAlbedo: THREE.CanvasTexture;
  roofTileBump: THREE.CanvasTexture;
  fabricBump: THREE.CanvasTexture;
  armorBump: THREE.CanvasTexture;
  lanternPaper: THREE.CanvasTexture;
  shojiScreen: THREE.CanvasTexture;
  petalTexture: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  glowSprite: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function createStoneTextures(maxAnisotropy: number): {
  albedo: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 512;
  const [cColor, ctx] = makeCanvas(size, size);
  const [cBump, bCtx] = makeCanvas(size, size);

  ctx.fillStyle = '#1b2231';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#707070';
  bCtx.fillRect(0, 0, size, size);

  // Ashlar Japanese courtyard flagstones with varied tonal warmth and beveled joints
  const rows = 4;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    const cols = r % 2 === 0 ? 4 : 3;
    const colW = size / cols;
    const offset = r % 2 === 0 ? 0 : colW * 0.42;
    for (let c = -1; c <= cols; c++) {
      const x = c * colW + offset;
      const y = r * rowH;
      const seed = (r * 31 + c * 53 + 17) & 31;
      const base = 36 + (seed % 19);
      const grad = ctx.createLinearGradient(x, y, x + colW, y + rowH);
      grad.addColorStop(0, `rgb(${base + 4}, ${base + 9}, ${base + 20})`);
      grad.addColorStop(1, `rgb(${base - 3}, ${base + 2}, ${base + 11})`);
      ctx.fillStyle = grad;
      ctx.fillRect(x + 3, y + 3, colW - 6, rowH - 6);

      // Subtle bevel rim highlight
      ctx.strokeStyle = 'rgba(165, 190, 230, 0.14)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 4.5, y + 4.5, colW - 9, rowH - 9);

      // Mortar seam + occasional mossy crevice
      ctx.strokeStyle = seed % 5 === 0 ? '#182423' : '#101521';
      ctx.lineWidth = 4.5;
      ctx.strokeRect(x + 1, y + 1, colW - 2, rowH - 2);

      // Bump relief
      bCtx.fillStyle = '#c4c4c4';
      bCtx.fillRect(x + 5, y + 5, colW - 10, rowH - 10);
      bCtx.strokeStyle = '#1c1c1c';
      bCtx.lineWidth = 6;
      bCtx.strokeRect(x + 1, y + 1, colW - 2, rowH - 2);

      // Weathering hairline crack on some slabs
      if (seed % 4 === 1) {
        ctx.strokeStyle = 'rgba(12, 16, 26, 0.55)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(x + colW * 0.25, y + 6);
        ctx.lineTo(x + colW * 0.48, y + rowH * 0.48);
        ctx.lineTo(x + colW * 0.62, y + rowH * 0.85);
        ctx.stroke();

        bCtx.strokeStyle = '#404040';
        bCtx.lineWidth = 1.5;
        bCtx.beginPath();
        bCtx.moveTo(x + colW * 0.25, y + 6);
        bCtx.lineTo(x + colW * 0.48, y + rowH * 0.48);
        bCtx.lineTo(x + colW * 0.62, y + rowH * 0.85);
        bCtx.stroke();
      }
    }
  }

  // Mineral speckle and moonlit dampness variation
  for (let i = 0; i < 4800; i++) {
    const x = (i * 73.13) % size;
    const y = (i * 197.37) % size;
    const r = 1 + (i % 3);
    const alpha = 0.035 + (i % 5) * 0.015;
    ctx.fillStyle =
      i % 13 === 0 ? `rgba(74, 122, 96, ${alpha * 1.6})` : `rgba(186, 206, 236, ${alpha})`;
    ctx.fillRect(x, y, r, r);

    const bVal = 105 + (i % 55);
    bCtx.fillStyle = `rgba(${bVal}, ${bVal}, ${bVal}, 0.28)`;
    bCtx.fillRect(x, y, r, r);
  }

  const albedo = new THREE.CanvasTexture(cColor);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.RepeatWrapping;
  albedo.repeat.set(5, 3.5);
  albedo.anisotropy = maxAnisotropy;

  const bump = new THREE.CanvasTexture(cBump);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(5, 3.5);
  bump.anisotropy = maxAnisotropy;

  return { albedo, bump };
}

function createDojoCrestTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = makeCanvas(size, size);
  ctx.clearRect(0, 0, size, size);

  const cx = size / 2;
  const cy = size / 2;

  // Outer carved stone ring & gold inlay
  ctx.strokeStyle = 'rgba(212, 168, 84, 0.52)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(cx, cy, 232, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 212, 0, Math.PI * 2);
  ctx.stroke();

  // 8 directional temple compass spokes
  ctx.strokeStyle = 'rgba(212, 168, 84, 0.28)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 112, cy + Math.sin(a) * 112);
    ctx.lineTo(cx + Math.cos(a) * 208, cy + Math.sin(a) * 208);
    ctx.stroke();
  }

  // Stylized Mitsudomoe / twin-crescent shinobi clan crest in center
  ctx.strokeStyle = 'rgba(220, 38, 38, 0.42)';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(cx, cy, 94, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3 - Math.PI / 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.fillStyle = 'rgba(212, 168, 84, 0.32)';
    ctx.beginPath();
    ctx.arc(0, -48, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(212, 168, 84, 0.38)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, 56, -Math.PI * 0.45, Math.PI * 0.15);
    ctx.stroke();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createWoodTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#2d1c17';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 120; i++) {
    const y = (i / 120) * 256;
    const tone = 24 + (i % 20);
    ctx.fillStyle = `rgba(${tone + 26}, ${tone + 7}, ${tone + 1}, 0.48)`;
    ctx.fillRect(0, y, 256, 1.5 + (i % 3));
  }

  // Subtle vertical plank join lines
  ctx.strokeStyle = 'rgba(12, 6, 4, 0.55)';
  ctx.lineWidth = 2;
  for (let x = 64; x < 256; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createRoofTileTextures(maxAnisotropy: number): {
  albedo: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const [cColor, ctx] = makeCanvas(256, 256);
  const [cBump, bCtx] = makeCanvas(256, 256);

  ctx.fillStyle = '#1b2334';
  ctx.fillRect(0, 0, 256, 256);
  bCtx.fillStyle = '#606060';
  bCtx.fillRect(0, 0, 256, 256);

  // Japanese kawara ribbed roof tiles
  const cols = 8;
  const rows = 8;
  const cw = 256 / cols;
  const rh = 256 / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * cw;
      const y = r * rh;
      const grad = ctx.createLinearGradient(x, y, x + cw, y);
      grad.addColorStop(0, '#131926');
      grad.addColorStop(0.5, '#2b364d');
      grad.addColorStop(1, '#131926');
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, cw, rh - 2);

      // Horizontal overlap shadow
      ctx.fillStyle = '#0c101a';
      ctx.fillRect(x, y + rh - 3, cw, 3);

      const bGrad = bCtx.createLinearGradient(x, y, x + cw, y);
      bGrad.addColorStop(0, '#303030');
      bGrad.addColorStop(0.5, '#e8e8e8');
      bGrad.addColorStop(1, '#303030');
      bCtx.fillStyle = bGrad;
      bCtx.fillRect(x, y, cw, rh - 2);
    }
  }

  const albedo = new THREE.CanvasTexture(cColor);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.RepeatWrapping;
  albedo.repeat.set(4, 2);
  albedo.anisotropy = maxAnisotropy;

  const bump = new THREE.CanvasTexture(cBump);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(4, 2);
  bump.anisotropy = maxAnisotropy;

  return { albedo, bump };
}

function createFabricBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 128, 128);

  // Subtle woven silk/cotton twill pattern
  for (let y = 0; y < 128; y += 4) {
    for (let x = 0; x < 128; x += 4) {
      const alt = ((x + y) / 4) % 2 === 0;
      ctx.fillStyle = alt ? '#9c9c9c' : '#666666';
      ctx.fillRect(x, y, 2, 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createArmorBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = '#787878';
  ctx.fillRect(0, 0, 128, 128);

  // Horizontal lamellar armor lacing ridges (kozane plates)
  for (let y = 0; y < 128; y += 16) {
    const grad = ctx.createLinearGradient(0, y, 0, y + 16);
    grad.addColorStop(0, '#c8c8c8');
    grad.addColorStop(0.75, '#8c8c8c');
    grad.addColorStop(1, '#343434');
    ctx.fillStyle = grad;
    ctx.fillRect(0, y, 128, 16);

    // Subtle vertical cord lacing indentations
    ctx.fillStyle = '#484848';
    for (let x = 12; x < 128; x += 24) {
      ctx.fillRect(x, y + 4, 4, 9);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createLanternPaperTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#ffe8bf');
  grad.addColorStop(0.5, '#ffba52');
  grad.addColorStop(1, '#e6781e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(72, 34, 10, 0.45)';
  ctx.lineWidth = 4;
  for (let y = 24; y < 256; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }

  // Stylized Kanji brush calligraphy ("Shadow / Flame")
  ctx.strokeStyle = 'rgba(38, 14, 10, 0.78)';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(104, 88);
  ctx.lineTo(154, 88);
  ctx.moveTo(128, 68);
  ctx.lineTo(128, 184);
  ctx.moveTo(102, 134);
  ctx.lineTo(156, 128);
  ctx.moveTo(98, 174);
  ctx.lineTo(160, 168);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createShojiTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  const grad = ctx.createRadialGradient(128, 148, 12, 128, 128, 168);
  grad.addColorStop(0, '#ffe7bc');
  grad.addColorStop(0.58, '#de9442');
  grad.addColorStop(1, '#63391a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#1b110d';
  ctx.lineWidth = 7;
  for (let x = 0; x <= 256; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  for (let y = 0; y <= 256; y += 42.6) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPetalTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(64, 64);
  ctx.clearRect(0, 0, 64, 64);

  const grad = ctx.createRadialGradient(32, 30, 3, 32, 32, 26);
  grad.addColorStop(0, '#fff5f8');
  grad.addColorStop(0.55, '#fbcfe8');
  grad.addColorStop(1, '#f472b6');
  ctx.fillStyle = grad;

  ctx.beginPath();
  ctx.moveTo(32, 56);
  ctx.bezierCurveTo(10, 44, 8, 18, 25, 10);
  ctx.lineTo(32, 19);
  ctx.lineTo(39, 10);
  ctx.bezierCurveTo(56, 18, 54, 44, 32, 56);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 10, 64, 64, 60);
  grad.addColorStop(0, 'rgba(3, 6, 14, 0.82)');
  grad.addColorStop(0.52, 'rgba(5, 8, 18, 0.38)');
  grad.addColorStop(1, 'rgba(5, 8, 18, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGlowSpriteTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.28, 'rgba(255, 232, 185, 0.58)');
  grad.addColorStop(0.65, 'rgba(255, 185, 90, 0.16)');
  grad.addColorStop(1, 'rgba(255, 160, 60, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const stone = createStoneTextures(maxAnisotropy);
  const dojoCrest = createDojoCrestTexture(maxAnisotropy);
  const woodAlbedo = createWoodTexture(maxAnisotropy);
  const roof = createRoofTileTextures(maxAnisotropy);
  const fabricBump = createFabricBumpTexture(maxAnisotropy);
  const armorBump = createArmorBumpTexture(maxAnisotropy);
  const lanternPaper = createLanternPaperTexture();
  const shojiScreen = createShojiTexture();
  const petalTexture = createPetalTexture();
  const contactShadow = createContactShadowTexture();
  const glowSprite = createGlowSpriteTexture();

  return {
    stoneAlbedo: stone.albedo,
    stoneBump: stone.bump,
    dojoCrest,
    woodAlbedo,
    roofTileAlbedo: roof.albedo,
    roofTileBump: roof.bump,
    fabricBump,
    armorBump,
    lanternPaper,
    shojiScreen,
    petalTexture,
    contactShadow,
    glowSprite,
    dispose: () => {
      stone.albedo.dispose();
      stone.bump.dispose();
      dojoCrest.dispose();
      woodAlbedo.dispose();
      roof.albedo.dispose();
      roof.bump.dispose();
      fabricBump.dispose();
      armorBump.dispose();
      lanternPaper.dispose();
      shojiScreen.dispose();
      petalTexture.dispose();
      contactShadow.dispose();
      glowSprite.dispose();
    },
  };
}
