import { ITEMS } from './data';
import {
  Appearance,
  EnemyEntity,
  FloatingText,
  Particle,
  PlayerData,
  ZoneRuntime,
} from './types';

// ==========================================
// 1. MENU XIANXIA BACKDROP RENDERER
// ==========================================
export function renderMenuBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number
) {
  // Deep jade night-dawn gradient
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#071314');
  grad.addColorStop(0.45, '#0F2928');
  grad.addColorStop(0.85, '#193E39');
  grad.addColorStop(1, '#091716');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Distant celestial sun / spirit moon glow
  const moonX = w * 0.72;
  const moonY = h * 0.24;
  const moonGlow = ctx.createRadialGradient(moonX, moonY, 8, moonX, moonY, Math.min(w, h) * 0.34);
  moonGlow.addColorStop(0, 'rgba(244, 224, 155, 0.36)');
  moonGlow.addColorStop(0.35, 'rgba(45, 212, 191, 0.12)');
  moonGlow.addColorStop(1, 'rgba(15, 41, 40, 0)');
  ctx.fillStyle = moonGlow;
  ctx.fillRect(0, 0, w, h);

  ctx.beginPath();
  ctx.arc(moonX, moonY, Math.max(24, Math.min(w, h) * 0.055), 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(248, 240, 214, 0.82)';
  ctx.fill();

  // Layered Xianxia mountain peaks
  const drawMountainLayer = (baseY: number, amp: number, freq: number, speed: number, color: string) => {
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w + 24; x += 24) {
      const y =
        baseY -
        Math.sin(x * freq + speed) * amp -
        Math.cos(x * freq * 1.9 - 1.2) * (amp * 0.45);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  };

  drawMountainLayer(h * 0.62, h * 0.12, 0.0035, 0.4, '#0D2422');
  drawMountainLayer(h * 0.72, h * 0.1, 0.0048, 2.1, '#0B1D1C');
  drawMountainLayer(h * 0.84, h * 0.08, 0.0065, 3.8, '#071312');

  // Subtle Pavilion silhouette on peak
  const pavX = w * 0.22;
  const pavY = h * 0.56;
  ctx.fillStyle = '#091817';
  ctx.fillRect(pavX - 18, pavY - 12, 36, 16);
  ctx.beginPath();
  ctx.moveTo(pavX - 28, pavY - 12);
  ctx.lineTo(pavX, pavY - 28);
  ctx.lineTo(pavX + 28, pavY - 12);
  ctx.closePath();
  ctx.fill();

  // Drifting misty clouds
  ctx.fillStyle = 'rgba(236, 253, 245, 0.06)';
  for (let i = 0; i < 6; i++) {
    const cx = ((t * (10 + i * 3) + i * 260) % (w + 360)) - 180;
    const cy = h * (0.48 + (i % 3) * 0.13);
    ctx.beginPath();
    ctx.ellipse(cx, cy, 150 + i * 18, 24 + (i % 2) * 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rising Spirit Qi motes (jade & gold)
  for (let i = 0; i < 28; i++) {
    const px = ((i * 137.5 + Math.sin(t * 0.7 + i) * 28) % w + w) % w;
    const py = h - (((t * (18 + (i % 5) * 6) + i * 67) % (h + 40)));
    const r = 1.5 + (i % 3) * 0.8;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(229, 193, 88, 0.55)' : 'rgba(94, 234, 212, 0.45)';
    ctx.fill();
  }
}

// ==========================================
// 2. TOP-DOWN CHARACTER & NPC SPRITE
// ==========================================
export function drawCharacterSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  appearance: Appearance,
  facingX: number,
  facingY: number,
  t: number,
  opts?: {
    scale?: number;
    meditating?: boolean;
    walking?: boolean;
    swordColor?: string;
    alpha?: number;
    attackProgress?: number;
    isNpc?: boolean;
  }
) {
  const scale = opts?.scale ?? 1;
  const meditating = opts?.meditating ?? false;
  const walking = opts?.walking ?? false;
  const alpha = opts?.alpha ?? 1;
  const bob = meditating ? Math.sin(t * 2.5) * 2 : walking ? Math.abs(Math.sin(t * 11)) * 2.5 : Math.sin(t * 2.2) * 0.8;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Meditation Bagua Aura Ring
  if (meditating) {
    ctx.save();
    ctx.rotate(t * 0.85);
    ctx.strokeStyle = 'rgba(45, 212, 191, 0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 4, 30, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(229, 193, 88, 0.7)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 22, 4 + Math.sin(a) * 22);
      ctx.lineTo(Math.cos(a) * 33, 4 + Math.sin(a) * 33);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Soft ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
  ctx.beginPath();
  ctx.ellipse(0, 14, 15, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  const bodyY = -bob;

  // Flowing robe hem / skirt
  ctx.fillStyle = appearance.robeColor;
  ctx.beginPath();
  if (appearance.gender === 'nu') {
    ctx.moveTo(-12, bodyY + 12);
    ctx.lineTo(12, bodyY + 12);
    ctx.lineTo(9, bodyY - 5);
    ctx.lineTo(-9, bodyY - 5);
  } else {
    ctx.moveTo(-10, bodyY + 11);
    ctx.lineTo(10, bodyY + 11);
    ctx.lineTo(10, bodyY - 5);
    ctx.lineTo(-10, bodyY - 5);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Gold waist sash
  ctx.fillStyle = '#D4AF37';
  ctx.fillRect(-9, bodyY + 1, 18, 3);

  // Shoulders / sleeves
  ctx.fillStyle = appearance.robeColor;
  ctx.beginPath();
  ctx.ellipse(0, bodyY - 2, 12, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Sword on back or in hand (skip for peaceful NPC)
  if (!opts?.isNpc) {
    const angle = Math.atan2(facingY, facingX);
    const swingOffset = opts?.attackProgress ? Math.sin(opts.attackProgress * Math.PI) * 1.4 : 0;
    ctx.save();
    ctx.translate(0, bodyY - 1);
    ctx.rotate(angle + swingOffset);
    ctx.fillStyle = opts?.swordColor || '#CBD5E1';
    ctx.fillRect(10, -1.6, 17, 3.2);
    ctx.fillStyle = '#D4AF37';
    ctx.fillRect(8, -4.5, 3, 9);
    ctx.restore();
  }

  // Head
  ctx.fillStyle = '#F5D6B8';
  ctx.beginPath();
  ctx.arc(0, bodyY - 11, 8.5, 0, Math.PI * 2);
  ctx.fill();

  // Eyes oriented toward facing direction
  const eyeOffsetX = Math.max(-2.5, Math.min(2.5, facingX * 2.5));
  const eyeOffsetY = Math.max(-2, Math.min(2, facingY * 2));
  if (facingY > -0.65) {
    ctx.fillStyle = '#18181B';
    ctx.beginPath();
    ctx.arc(-2.6 + eyeOffsetX, bodyY - 10 + eyeOffsetY, 1.15, 0, Math.PI * 2);
    ctx.arc(2.6 + eyeOffsetX, bodyY - 10 + eyeOffsetY, 1.15, 0, Math.PI * 2);
    ctx.fill();
  }

  // Hair styles (0..4)
  ctx.fillStyle = appearance.hairColor;
  const hs = appearance.hairStyle % 5;
  // Base hair cap
  ctx.beginPath();
  ctx.arc(0, bodyY - 12.5, 8.9, Math.PI * 0.92, Math.PI * 2.08);
  ctx.fill();

  if (hs === 0) {
    // Búi Đạo Sĩ (topknot)
    ctx.beginPath();
    ctx.arc(0, bodyY - 21.5, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#D4AF37';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-5, bodyY - 21);
    ctx.lineTo(5, bodyY - 21);
    ctx.stroke();
  } else if (hs === 1) {
    // Tóc Xõa Phiêu Dật (long flowing hair behind)
    ctx.beginPath();
    ctx.moveTo(-8, bodyY - 12);
    ctx.lineTo(-10, bodyY + 1);
    ctx.lineTo(10, bodyY + 1);
    ctx.lineTo(8, bodyY - 12);
    ctx.closePath();
    ctx.fill();
  } else if (hs === 2) {
    // Buộc Cao Kiếm Khách (high ponytail)
    ctx.beginPath();
    ctx.arc(0, bodyY - 20, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-2, bodyY - 20);
    ctx.quadraticCurveTo(-11, bodyY - 16, -9, bodyY - 5);
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = appearance.hairColor;
    ctx.stroke();
  } else if (hs === 3) {
    // Cài Trâm Ngọc (ornate hairpins)
    ctx.beginPath();
    ctx.arc(-4.5, bodyY - 18.5, 3, 0, Math.PI * 2);
    ctx.arc(4.5, bodyY - 18.5, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2DD4BF';
    ctx.beginPath();
    ctx.arc(0, bodyY - 19, 2.2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Gọn Gàng Du Hiệp
    ctx.beginPath();
    ctx.arc(0, bodyY - 13, 9, Math.PI, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

// ==========================================
// 3. TOP-DOWN WORLD RENDERER
// ==========================================
export interface RenderWorldExtras {
  meditating: boolean;
  walking: boolean;
  attackTimer: number;
  dashGhosts: { x: number; y: number; alpha: number }[];
  slashArcs: { x: number; y: number; angle: number; life: number; color: string }[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  cameraShake: number;
  nearestPrompt: string | null;
}

export function renderWorld(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  zone: ZoneRuntime,
  player: PlayerData,
  t: number,
  extras: RenderWorldExtras
) {
  ctx.save();
  ctx.fillStyle = '#071211';
  ctx.fillRect(0, 0, viewW, viewH);

  // Camera centered on player, clamped within zone bounds if smaller/larger
  let camX = player.x - viewW / 2;
  let camY = player.y - viewH / 2;
  camX = Math.max(-40, Math.min(zone.width - viewW + 40, camX));
  camY = Math.max(-40, Math.min(zone.height - viewH + 40, camY));

  if (extras.cameraShake > 0) {
    camX += (Math.random() - 0.5) * extras.cameraShake * 8;
    camY += (Math.random() - 0.5) * extras.cameraShake * 8;
  }

  ctx.translate(-camX, -camY);

  // Zone ground
  ctx.fillStyle = zone.groundColor;
  ctx.fillRect(0, 0, zone.width, zone.height);

  // Subtle tile grid lines for movement clarity
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
  ctx.lineWidth = 1;
  const tile = 64;
  const startX = Math.max(0, Math.floor(camX / tile) * tile);
  const endX = Math.min(zone.width, camX + viewW + tile);
  const startY = Math.max(0, Math.floor(camY / tile) * tile);
  const endY = Math.min(zone.height, camY + viewH + tile);
  ctx.beginPath();
  for (let gx = startX; gx <= endX; gx += tile) {
    ctx.moveTo(gx, startY);
    ctx.lineTo(gx, endY);
  }
  for (let gy = startY; gy <= endY; gy += tile) {
    ctx.moveTo(startX, gy);
    ctx.lineTo(endX, gy);
  }
  ctx.stroke();

  // Decor patches (paths, stone plazas, flower fields, jade circles)
  for (const d of zone.decorPatches) {
    if (d.kind === 'path') {
      ctx.fillStyle = 'rgba(180, 168, 138, 0.16)';
      ctx.fillRect(d.x - (d.w || 60) / 2, d.y - (d.h || 60) / 2, d.w || 60, d.h || 60);
    } else if (d.kind === 'plaza') {
      ctx.fillStyle = 'rgba(226, 232, 240, 0.14)';
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(212, 175, 55, 0.25)';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (d.kind === 'jade') {
      ctx.fillStyle = 'rgba(45, 212, 191, 0.1)';
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
    } else if (d.kind === 'flower') {
      ctx.fillStyle = 'rgba(244, 114, 182, 0.12)';
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Zone Border Frame
  ctx.strokeStyle = 'rgba(212, 175, 55, 0.35)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, zone.width - 4, zone.height - 4);

  // Portals
  for (const p of zone.portals) {
    const pulse = 0.45 + Math.sin(t * 3.2) * 0.2;
    ctx.fillStyle = `rgba(45, 212, 191, ${pulse * 0.35})`;
    ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.strokeStyle = `rgba(212, 175, 55, ${pulse + 0.25})`;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(p.x, p.y, p.w, p.h);

    ctx.fillStyle = '#FDE68A';
    ctx.font = '600 13px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(p.label, p.x + p.w / 2, p.y + p.h / 2 + 4);
  }

  // Obstacles
  for (const obs of zone.obstacles) {
    if (obs.kind === 'water') {
      ctx.fillStyle = '#0F4C5C';
      ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.35)';
      ctx.lineWidth = 2;
      ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);
      // Animated ripples
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.25)';
      const rx = obs.x + obs.w * 0.35;
      const ry = obs.y + obs.h * 0.45;
      ctx.beginPath();
      ctx.ellipse(rx, ry, 24 + Math.sin(t * 2) * 5, 10, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (obs.kind === 'house') {
      // Xianxia tiled-roof building
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.fillRect(obs.x + 8, obs.y + 10, obs.w, obs.h);
      ctx.fillStyle = '#3B2F2F';
      ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
      // Jade/Slate roof overhang
      ctx.fillStyle = '#134E4A';
      ctx.fillRect(obs.x - 8, obs.y - 8, obs.w + 16, obs.h * 0.62);
      ctx.strokeStyle = '#D4AF37';
      ctx.lineWidth = 2;
      ctx.strokeRect(obs.x - 8, obs.y - 8, obs.w + 16, obs.h * 0.62);
      if (obs.label) {
        ctx.fillStyle = '#F4F1EA';
        ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(obs.label, obs.x + obs.w / 2, obs.y + obs.h * 0.33);
      }
    } else if (obs.kind === 'tree') {
      const cx = obs.x + obs.w / 2;
      const cy = obs.y + obs.h / 2;
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.beginPath();
      ctx.arc(cx + 4, cy + 8, obs.w * 0.46, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#064E3B';
      ctx.beginPath();
      ctx.arc(cx, cy, obs.w * 0.48, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#059669';
      ctx.beginPath();
      ctx.arc(cx - 5, cy - 6, obs.w * 0.3, 0, Math.PI * 2);
      ctx.fill();
    } else if (obs.kind === 'rock') {
      const cx = obs.x + obs.w / 2;
      const cy = obs.y + obs.h / 2;
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.ellipse(cx, cy, obs.w * 0.46, obs.h * 0.38, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#64748B';
      ctx.beginPath();
      ctx.ellipse(cx - 4, cy - 4, obs.w * 0.28, obs.h * 0.2, 0.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (obs.kind === 'spring') {
      const cx = obs.x + obs.w / 2;
      const cy = obs.y + obs.h / 2;
      const grad = ctx.createRadialGradient(cx, cy, 8, cx, cy, obs.w * 0.6);
      grad.addColorStop(0, '#5EEAD4');
      grad.addColorStop(0.65, '#0F766E');
      grad.addColorStop(1, 'rgba(15, 118, 110, 0.15)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, obs.w * 0.52, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(212, 175, 55, 0.65)';
      ctx.lineWidth = 2;
      ctx.stroke();
      if (obs.label) {
        ctx.fillStyle = '#CCFBF1';
        ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(obs.label, cx, obs.y - 8);
      }
    } else if (obs.kind === 'teleport_stele' || obs.kind === 'alchemy_furnace') {
      const cx = obs.x + obs.w / 2;
      const cy = obs.y + obs.h / 2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t * 0.6);
      ctx.strokeStyle = obs.kind === 'teleport_stele' ? 'rgba(45, 212, 191, 0.65)' : 'rgba(245, 158, 11, 0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, obs.w * 0.56, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = obs.kind === 'teleport_stele' ? '#1E293B' : '#78350F';
      ctx.beginPath();
      ctx.arc(cx, cy, obs.w * 0.36, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#D4AF37';
      ctx.lineWidth = 2;
      ctx.stroke();

      if (obs.label) {
        ctx.fillStyle = '#FDE68A';
        ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(obs.label, cx, obs.y - 10);
      }
    }
  }

  // Resource nodes (herbs & ores)
  for (const res of zone.resources) {
    if (res.collected) continue;
    const pulse = Math.sin(t * 3 + res.x) * 2;
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.arc(res.x, res.y, 15 + pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = res.color;
    if (res.kind === 'herb') {
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.ellipse(res.x + i * 5, res.y - Math.abs(i) * 2, 4, 8, i * 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.beginPath();
      ctx.moveTo(res.x, res.y - 11);
      ctx.lineTo(res.x + 10, res.y + 5);
      ctx.lineTo(res.x - 10, res.y + 7);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#E2E8F0';
    ctx.font = '500 11px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(res.name, res.x, res.y + 24);
  }

  // Ground drops
  for (const drop of zone.drops) {
    const bob = Math.sin(t * 4 + drop.x) * 3;
    ctx.fillStyle = drop.color;
    ctx.beginPath();
    ctx.arc(drop.x, drop.y + bob, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FEF3C7';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#FEF3C7';
    ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(drop.label, drop.x, drop.y - 12 + bob);
  }

  // NPCs
  for (const npc of zone.npcs) {
    drawCharacterSprite(
      ctx,
      npc.x,
      npc.y,
      {
        gender: npc.id === 'npc_duoc_su' ? 'nu' : 'nam',
        hairStyle: npc.id === 'npc_duoc_su' ? 3 : 0,
        hairColor: npc.hairColor,
        robeColor: npc.robeColor,
      },
      0,
      1,
      t,
      { isNpc: true }
    );
    ctx.fillStyle = '#FDE68A';
    ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(npc.name, npc.x, npc.y - 28);
  }

  // Enemies
  for (const e of zone.enemies) {
    if (e.dead) continue;
    drawEnemy(ctx, e, t);
  }

  // Dash ghosts
  for (const g of extras.dashGhosts) {
    drawCharacterSprite(ctx, g.x, g.y, player.appearance, player.facingX, player.facingY, t, {
      alpha: g.alpha * 0.45,
    });
  }

  // Player
  const eqWeapon = player.equippedWeaponId ? ITEMS[player.equippedWeaponId] : null;
  drawCharacterSprite(ctx, player.x, player.y, player.appearance, player.facingX, player.facingY, t, {
    meditating: extras.meditating,
    walking: extras.walking,
    swordColor: eqWeapon?.color || '#CBD5E1',
    attackProgress: extras.attackTimer > 0 ? extras.attackTimer / 0.22 : 0,
  });

  // Slash arcs
  for (const arc of extras.slashArcs) {
    ctx.save();
    ctx.translate(arc.x, arc.y);
    ctx.rotate(arc.angle);
    ctx.strokeStyle = arc.color;
    ctx.globalAlpha = Math.max(0, arc.life / 0.22);
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(0, 0, 44, -0.95, 0.95);
    ctx.stroke();
    ctx.restore();
  }

  // Projectiles
  for (const proj of zone.projectiles) {
    ctx.save();
    ctx.translate(proj.x, proj.y);
    const angle = Math.atan2(proj.vy, proj.vx);
    ctx.rotate(angle);
    ctx.fillStyle = proj.color;
    if (proj.kind === 'sword_wave') {
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(-8, -9);
      ctx.lineTo(-3, 0);
      ctx.lineTo(-8, 9);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, proj.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Particles
  for (const pt of extras.particles) {
    ctx.globalAlpha = Math.max(0, (pt.life / pt.maxLife) * pt.alpha);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Floating combat / cultivation texts
  for (const ft of extras.floatingTexts) {
    ctx.globalAlpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
    ctx.fillStyle = ft.color;
    ctx.font = ft.big ? '700 16px "Plus Jakarta Sans", sans-serif' : '700 13px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(ft.text, ft.x, ft.y);
  }
  ctx.globalAlpha = 1;

  ctx.restore();
}

function drawEnemy(ctx: CanvasRenderingContext2D, e: EnemyEntity, t: number) {
  ctx.save();
  ctx.translate(e.x, e.y);

  // Windup danger indicator so players can dodge
  if (e.state === 'windup') {
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.85)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, e.radius + 12, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.36)';
  ctx.beginPath();
  ctx.ellipse(0, e.radius * 0.65, e.radius * 0.9, e.radius * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();

  const fill = e.hitFlash > 0 ? '#FFFFFF' : e.color;
  ctx.fillStyle = fill;

  if (e.shape === 'rat') {
    ctx.beginPath();
    ctx.ellipse(0, 0, e.radius, e.radius * 0.78, 0, 0, Math.PI * 2);
    ctx.fill();
    // Ears
    ctx.fillStyle = '#F472B6';
    ctx.beginPath();
    ctx.arc(-8, -10, 4.5, 0, Math.PI * 2);
    ctx.arc(8, -10, 4.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.shape === 'wolf') {
    ctx.beginPath();
    ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
    ctx.fill();
    // Sharp ears & red eyes
    ctx.beginPath();
    ctx.moveTo(-14, -8);
    ctx.lineTo(-8, -22);
    ctx.lineTo(-2, -12);
    ctx.moveTo(14, -8);
    ctx.lineTo(8, -22);
    ctx.lineTo(2, -12);
    ctx.fill();
    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.arc(-6, -2, 2.3, 0, Math.PI * 2);
    ctx.arc(6, -2, 2.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.shape === 'treant') {
    const pulse = Math.sin(t * 3) * 2;
    ctx.beginPath();
    ctx.arc(0, 0, e.radius + pulse * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#34D399';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.arc(-9, -4, 3.5, 0, Math.PI * 2);
    ctx.arc(9, -4, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Khôi Lỗi Luận Võ
    ctx.beginPath();
    ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#D4AF37';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Name & HP bar
  const barW = e.isBoss ? 68 : 44;
  const hpRatio = Math.max(0, e.hp / e.hpMax);
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.fillRect(-barW / 2, -e.radius - 15, barW, 5);
  ctx.fillStyle = e.isBoss ? '#F59E0B' : '#EF4444';
  ctx.fillRect(-barW / 2, -e.radius - 15, barW * hpRatio, 5);

  ctx.fillStyle = e.isBoss ? '#FDE68A' : '#E2E8F0';
  ctx.font = e.isBoss ? '700 12px "Plus Jakarta Sans", sans-serif' : '500 11px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(e.name, 0, -e.radius - 20);

  ctx.restore();
}
