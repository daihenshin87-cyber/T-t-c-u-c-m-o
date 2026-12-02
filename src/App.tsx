import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BreakthroughModal,
  CharacterStatsModal,
  DefeatModal,
  InventoryAndAlchemyModal,
  NpcDialogueModal,
  PauseModal,
  ShopModal,
  WorldMapModal,
} from './components/GameModals';
import { CharacterCreation, MainMenu } from './components/MenuAndCreation';
import { ALCHEMY_RECIPES, ITEMS, QUESTS, REALMS, WORLD_ZONES_META } from './game/data';
import { renderWorld } from './game/renderer';
import {
  addItemToPlayer,
  advanceKillQuests,
  audio,
  computeStats,
  getItemQty,
  loadGame,
  loadSettings,
  loadZone,
  removeItemFromPlayer,
  saveGame,
  saveSettings,
  syncCollectQuests,
} from './game/systems';
import {
  DialogueChoice,
  FloatingText,
  GameSettings,
  NpcEntity,
  Particle,
  PlayerData,
  ScreenState,
  ZoneId,
  ZoneRuntime,
} from './game/types';

type ActiveModal =
  | 'none'
  | 'stats'
  | 'bag'
  | 'alchemy'
  | 'quests'
  | 'map'
  | 'dialogue'
  | 'shop'
  | 'breakthrough'
  | 'pause'
  | 'defeat';

export default function App() {
  const [settings, setSettings] = useState<GameSettings>(() => {
    const s = loadSettings();
    audio.enabled = s.soundEnabled;
    audio.volume = s.volume;
    return s;
  });

  const [savedPlayer, setSavedPlayer] = useState<PlayerData | null>(() => loadGame());
  const [screen, setScreen] = useState<ScreenState>('MENU');
  const [modal, setModal] = useState<ActiveModal>('none');
  const [dialogueNpc, setDialogueNpc] = useState<NpcEntity | null>(null);
  const [dialogueReply, setDialogueReply] = useState<string | null>(null);
  const [shopNpc, setShopNpc] = useState<NpcEntity | null>(null);
  const [zoneBanner, setZoneBanner] = useState<{ title: string; subtitle: string } | null>(null);
  const [nearestPrompt, setNearestPrompt] = useState<{ label: string; type: string } | null>(null);
  const [isTouchDevice, setIsTouchDevice] = useState<boolean>(false);

  // Synced snapshot for React HUD
  const [hudPlayer, setHudPlayer] = useState<PlayerData | null>(null);
  const [hudMeditating, setHudMeditating] = useState(false);
  const [skillCds, setSkillCds] = useState<[number, number, number, number]>([0, 0, 0, 0]); // s1, s2, s3, dash

  // Mutable Real-Time Game Refs for 60fps Canvas Loop
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const playerRef = useRef<PlayerData | null>(null);
  const zoneRef = useRef<ZoneRuntime | null>(null);
  const modalRef = useRef<ActiveModal>('none');
  const meditatingRef = useRef(false);
  const keysRef = useRef<Record<string, boolean>>({});
  const joystickVecRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const joystickPointerRef = useRef<number | null>(null);
  const [joyKnob, setJoyKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const joyBaseRef = useRef<HTMLDivElement | null>(null);

  // Combat & Visual FX refs
  const attackCdRef = useRef(0);
  const attackTimerRef = useRef(0);
  const skillCdRef = useRef<[number, number, number, number]>([0, 0, 0, 0]);
  const dashTimerRef = useRef(0);
  const dashDirRef = useRef<{ x: number; y: number }>({ x: 0, y: 1 });
  const invulnTimerRef = useRef(0);
  const cameraShakeRef = useRef(0);
  const dashGhostsRef = useRef<{ x: number; y: number; alpha: number }[]>([]);
  const slashArcsRef = useRef<{ x: number; y: number; angle: number; life: number; color: string }[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const floatingTextsRef = useRef<FloatingText[]>([]);

  useEffect(() => {
    modalRef.current = modal;
  }, [modal]);

  useEffect(() => {
    const checkTouch = () => {
      const hasTouch =
        'ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth < 860;
      setIsTouchDevice(hasTouch);
    };
    checkTouch();
    window.addEventListener('resize', checkTouch);
    return () => window.removeEventListener('resize', checkTouch);
  }, []);

  const handleUpdateSettings = (next: GameSettings) => {
    setSettings(next);
    audio.enabled = next.soundEnabled;
    audio.volume = next.volume;
    saveSettings(next);
  };

  const spawnFloatText = useCallback((x: number, y: number, text: string, color: string, big = false) => {
    floatingTextsRef.current.push({
      x,
      y,
      text,
      color,
      life: 1.0,
      maxLife: 1.0,
      big,
    });
    if (floatingTextsRef.current.length > 35) floatingTextsRef.current.shift();
  }, []);

  const spawnParticles = useCallback((x: number, y: number, color: string, count: number, speed = 80) => {
    for (let i = 0; i < count; i++) {
      if (particlesRef.current.length >= 110) particlesRef.current.shift();
      const a = Math.random() * Math.PI * 2;
      const s = (0.3 + Math.random() * 0.8) * speed;
      particlesRef.current.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        size: 2 + Math.random() * 2.5,
        color,
        alpha: 0.9,
        life: 0.4 + Math.random() * 0.4,
        maxLife: 0.8,
      });
    }
  }, []);

  const syncPlayerToHud = useCallback((p: PlayerData) => {
    playerRef.current = p;
    setHudPlayer({ ...p });
  }, []);

  // Zone Streaming: Unload old zone, load new zone, auto-save
  const transitionToZone = useCallback(
    (targetZoneId: ZoneId, spawnX?: number, spawnY?: number) => {
      const p = playerRef.current;
      if (!p) return;

      // Release old zone explicitly
      zoneRef.current = null;
      particlesRef.current = [];
      floatingTextsRef.current = [];
      slashArcsRef.current = [];
      dashGhostsRef.current = [];
      meditatingRef.current = false;
      setHudMeditating(false);

      const newZone = loadZone(targetZoneId);
      zoneRef.current = newZone;

      const meta = WORLD_ZONES_META[targetZoneId];
      const discovered = p.discoveredZones.includes(targetZoneId)
        ? p.discoveredZones
        : [...p.discoveredZones, targetZoneId];

      const nextPlayer: PlayerData = {
        ...p,
        currentZone: targetZoneId,
        discoveredZones: discovered,
        x: spawnX ?? meta.defaultSpawn.x,
        y: spawnY ?? meta.defaultSpawn.y,
      };
      syncPlayerToHud(nextPlayer);
      saveGame(nextPlayer);
      setSavedPlayer(nextPlayer);

      setZoneBanner({ title: newZone.name, subtitle: `${newZone.subtitle} · ${newZone.dangerLabel}` });
      setTimeout(() => setZoneBanner(null), 1600);
    },
    [syncPlayerToHud]
  );

  const enterGameWithPlayer = useCallback(
    (player: PlayerData) => {
      zoneRef.current = loadZone(player.currentZone);
      meditatingRef.current = false;
      setHudMeditating(false);
      setModal('none');
      syncPlayerToHud(player);
      saveGame(player);
      setSavedPlayer(player);
      setScreen('PLAYING');
      const meta = WORLD_ZONES_META[player.currentZone];
      setZoneBanner({ title: meta.name, subtitle: `${meta.dangerLabel}` });
      setTimeout(() => setZoneBanner(null), 1600);
    },
    [syncPlayerToHud]
  );

  // ==========================================
  // PLAYER ACTIONS (ATTACK, SKILLS, DASH, MEDITATE, INTERACT)
  // ==========================================
  const damageEnemy = useCallback(
    (enemyIdx: number, rawDamage: number, knockX: number, knockY: number, isSkill = false) => {
      const p = playerRef.current;
      const z = zoneRef.current;
      if (!p || !z) return;
      const e = z.enemies[enemyIdx];
      if (!e || e.dead) return;

      const stats = computeStats(p);
      const isCrit = Math.random() < stats.critChance;
      let dmg = Math.max(2, Math.round(rawDamage * (isCrit ? 1.65 : 1) - e.def * 0.6));
      if (isSkill && stats.swordDmgBonus > 0) {
        dmg = Math.round(dmg * (1 + stats.swordDmgBonus));
      }

      e.hp -= dmg;
      e.hitFlash = 0.14;
      e.x = Math.max(30, Math.min(z.width - 30, e.x + knockX));
      e.y = Math.max(30, Math.min(z.height - 30, e.y + knockY));
      if (e.state === 'idle') e.state = 'chase';

      audio.hit();
      spawnFloatText(e.x, e.y - e.radius - 10, isCrit ? `Bạo -${dmg}!` : `-${dmg}`, isCrit ? '#FBBF24' : '#F87171', isCrit);
      spawnParticles(e.x, e.y, '#F87171', 7, 90);

      // Lifesteal
      if (stats.lifeSteal > 0) {
        const heal = Math.max(1, Math.round(dmg * stats.lifeSteal));
        p.hp = Math.min(stats.hpMax, p.hp + heal);
      }

      if (e.hp <= 0) {
        e.dead = true;
        e.respawnTimer = e.isBoss ? 25 : 14;
        spawnParticles(e.x, e.y, '#5EEAD4', 18, 130);

        const realm = REALMS[p.realmIndex] || REALMS[0];
        const gainedTuVi = Math.round(e.tuViDrop * stats.cultivationMult);
        let updated: PlayerData = {
          ...p,
          tuVi: Math.min(realm.tuViRequired * 1.5, p.tuVi + gainedTuVi),
        };
        spawnFloatText(e.x, e.y - 28, `+${gainedTuVi} Tu vi`, '#5EEAD4', true);

        // Drop Spirit Stones & Items on ground
        z.drops.push({
          uid: `drop_g_${Date.now()}_${Math.random()}`,
          x: e.x + (Math.random() - 0.5) * 24,
          y: e.y + (Math.random() - 0.5) * 24,
          gold: e.goldDrop + Math.floor(Math.max(0, stats.mayMan - 10) * 0.6),
          label: `+${e.goldDrop} LT`,
          color: '#FBBF24',
          life: 35,
        });

        for (const d of e.drops) {
          if (Math.random() <= d.chance + Math.max(0, stats.mayMan - 10) * 0.015) {
            const def = ITEMS[d.itemId];
            if (def) {
              z.drops.push({
                uid: `drop_i_${Date.now()}_${Math.random()}`,
                x: e.x + (Math.random() - 0.5) * 32,
                y: e.y + (Math.random() - 0.5) * 32,
                itemId: d.itemId,
                label: def.name,
                color: def.color,
                life: 40,
              });
            }
          }
        }

        const qRes = advanceKillQuests(updated, e.templateId);
        updated = qRes.player;
        if (qRes.completedTitle) {
          audio.chime();
          spawnFloatText(updated.x, updated.y - 46, `Hoàn thành: ${qRes.completedTitle}!`, '#FDE68A', true);
        }
        syncPlayerToHud(updated);
      }
    },
    [spawnFloatText, spawnParticles, syncPlayerToHud]
  );

  const performBasicAttack = useCallback(() => {
    const p = playerRef.current;
    const z = zoneRef.current;
    if (!p || !z || modalRef.current !== 'none') return;
    if (attackCdRef.current > 0) return;

    meditatingRef.current = false;
    setHudMeditating(false);

    // Smart auto-aim toward closest enemy within 115px
    let fx = p.facingX;
    let fy = p.facingY;
    let bestDist = 115;
    for (const e of z.enemies) {
      if (e.dead) continue;
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d < bestDist) {
        bestDist = d;
        fx = (e.x - p.x) / (d || 1);
        fy = (e.y - p.y) / (d || 1);
      }
    }
    p.facingX = fx;
    p.facingY = fy;

    const angle = Math.atan2(fy, fx);
    attackCdRef.current = 0.36;
    attackTimerRef.current = 0.22;
    audio.slash();
    slashArcsRef.current.push({ x: p.x, y: p.y, angle, life: 0.22, color: '#5EEAD4' });

    const stats = computeStats(p);
    z.enemies.forEach((e, idx) => {
      if (e.dead) return;
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= 68 + e.radius) {
        const dot = (dx / (dist || 1)) * fx + (dy / (dist || 1)) * fy;
        if (dot > 0.1 || dist < 34) {
          damageEnemy(idx, stats.atk, fx * 18, fy * 18, false);
        }
      }
    });
  }, [damageEnemy]);

  const performSkill = useCallback(
    (slotIndex: 0 | 1 | 2) => {
      const p = playerRef.current;
      const z = zoneRef.current;
      if (!p || !z || modalRef.current !== 'none') return;
      if (skillCdRef.current[slotIndex] > 0) return;

      const stats = computeStats(p);
      meditatingRef.current = false;
      setHudMeditating(false);

      if (slotIndex === 0) {
        // Phi Kiếm Khí
        const cost = 12;
        if (p.mp < cost) {
          spawnFloatText(p.x, p.y - 30, 'Thiếu Linh Lực!', '#38BDF8');
          return;
        }
        p.mp -= cost;
        skillCdRef.current[0] = 2.2;
        audio.skill();

        // Aim toward nearest enemy in 280px if any
        let fx = p.facingX;
        let fy = p.facingY;
        let best = 280;
        for (const e of z.enemies) {
          if (e.dead) continue;
          const d = Math.hypot(e.x - p.x, e.y - p.y);
          if (d < best) {
            best = d;
            fx = (e.x - p.x) / (d || 1);
            fy = (e.y - p.y) / (d || 1);
          }
        }
        z.projectiles.push({
          uid: `p_${Date.now()}_${Math.random()}`,
          fromPlayer: true,
          x: p.x + fx * 18,
          y: p.y + fy * 18,
          vx: fx * 420,
          vy: fy * 420,
          radius: 14,
          damage: Math.round(stats.atk * 1.65),
          color: '#2DD4BF',
          life: 0.9,
          pierce: 2,
          hitUids: [],
          kind: 'sword_wave',
        });
      } else if (slotIndex === 1) {
        // Bát Quái Chấn
        const cost = 22;
        if (p.mp < cost) {
          spawnFloatText(p.x, p.y - 30, 'Thiếu Linh Lực!', '#38BDF8');
          return;
        }
        p.mp -= cost;
        skillCdRef.current[1] = 4.5;
        cameraShakeRef.current = 0.25;
        audio.skill();
        spawnParticles(p.x, p.y, '#FDE68A', 22, 175);
        spawnFloatText(p.x, p.y - 36, 'Bát Quái Chấn!', '#FDE68A', true);

        z.enemies.forEach((e, idx) => {
          if (e.dead) return;
          const dx = e.x - p.x;
          const dy = e.y - p.y;
          const dist = Math.hypot(dx, dy);
          if (dist <= 135 + e.radius) {
            const nx = dx / (dist || 1);
            const ny = dy / (dist || 1);
            damageEnemy(idx, Math.round(stats.atk * 1.9), nx * 42, ny * 42, true);
          }
        });
      } else {
        // Hồi Xuân Kiếm Vũ
        const cost = 28;
        if (p.mp < cost) {
          spawnFloatText(p.x, p.y - 30, 'Thiếu Linh Lực!', '#38BDF8');
          return;
        }
        p.mp -= cost;
        skillCdRef.current[2] = 7.5;
        audio.chime();

        const healAmt = Math.round(stats.hpMax * 0.12);
        p.hp = Math.min(stats.hpMax, p.hp + healAmt);
        spawnFloatText(p.x, p.y - 34, `+${healAmt} Khí Huyết`, '#34D399', true);

        for (let i = 0; i < 3; i++) {
          const a = Math.atan2(p.facingY, p.facingX) + (i - 1) * 0.55;
          z.projectiles.push({
            uid: `h_${Date.now()}_${i}_${Math.random()}`,
            fromPlayer: true,
            x: p.x + Math.cos(a) * 20,
            y: p.y + Math.sin(a) * 20,
            vx: Math.cos(a) * 300,
            vy: Math.sin(a) * 300,
            radius: 10,
            damage: Math.round(stats.atk * 1.2),
            color: '#FBBF24',
            life: 1.4,
            pierce: 1,
            hitUids: [],
            kind: 'homing',
          });
        }
      }
      syncPlayerToHud({ ...p });
    },
    [damageEnemy, spawnFloatText, spawnParticles, syncPlayerToHud]
  );

  const performDash = useCallback(() => {
    const p = playerRef.current;
    if (!p || modalRef.current !== 'none') return;
    if (skillCdRef.current[3] > 0) return;

    meditatingRef.current = false;
    setHudMeditating(false);
    skillCdRef.current[3] = 1.8;
    dashTimerRef.current = 0.2;
    invulnTimerRef.current = 0.28;
    dashDirRef.current = { x: p.facingX, y: p.facingY };
    audio.dash();
  }, []);

  const toggleMeditation = useCallback(() => {
    if (modalRef.current !== 'none') return;
    const next = !meditatingRef.current;
    meditatingRef.current = next;
    setHudMeditating(next);
    if (next) audio.chime();
  }, []);

  const useQuickPotion = useCallback(() => {
    const p = playerRef.current;
    if (!p || modalRef.current !== 'none') return;
    const stats = computeStats(p);

    const needHp = p.hp < stats.hpMax * 0.85;
    const hpQty = getItemQty(p, 'hoi_huyet_dan');
    const mpQty = getItemQty(p, 'hoi_linh_dan');

    if (needHp && hpQty > 0) {
      let next = removeItemFromPlayer(p, 'hoi_huyet_dan', 1);
      next = { ...next, hp: Math.min(stats.hpMax, next.hp + 60) };
      audio.pickup();
      spawnFloatText(p.x, p.y - 32, '+60 Khí Huyết', '#34D399');
      syncPlayerToHud(next);
      return;
    }
    if (p.mp < stats.mpMax * 0.8 && mpQty > 0) {
      let next = removeItemFromPlayer(p, 'hoi_linh_dan', 1);
      next = { ...next, mp: Math.min(stats.mpMax, next.mp + 55) };
      audio.pickup();
      spawnFloatText(p.x, p.y - 32, '+55 Linh Lực', '#38BDF8');
      syncPlayerToHud(next);
      return;
    }
    if (hpQty > 0) {
      let next = removeItemFromPlayer(p, 'hoi_huyet_dan', 1);
      next = { ...next, hp: Math.min(stats.hpMax, next.hp + 60) };
      audio.pickup();
      spawnFloatText(p.x, p.y - 32, '+60 Khí Huyết', '#34D399');
      syncPlayerToHud(next);
    } else {
      spawnFloatText(p.x, p.y - 30, 'Hết Đan Dược!', '#94A3B8');
    }
  }, [spawnFloatText, syncPlayerToHud]);

  const findNearestInteractable = useCallback((p: PlayerData, z: ZoneRuntime) => {
    for (const npc of z.npcs) {
      if (Math.hypot(npc.x - p.x, npc.y - p.y) < 76) {
        return { type: 'npc', label: `Trò chuyện · ${npc.name}`, npc };
      }
    }
    for (const res of z.resources) {
      if (!res.collected && Math.hypot(res.x - p.x, res.y - p.y) < 62) {
        return { type: 'resource', label: `Thu hái · ${res.name}`, res };
      }
    }
    for (const obs of z.obstacles) {
      const cx = obs.x + obs.w / 2;
      const cy = obs.y + obs.h / 2;
      if (obs.kind === 'teleport_stele' && Math.hypot(cx - p.x, cy - p.y) < 78) {
        return { type: 'map', label: 'Mở Bia Truyền Tống' };
      }
      if (obs.kind === 'alchemy_furnace' && Math.hypot(cx - p.x, cy - p.y) < 75) {
        return { type: 'alchemy', label: 'Khai Lò Luyện Đan' };
      }
    }
    return null;
  }, []);

  const performInteract = useCallback(() => {
    const p = playerRef.current;
    const z = zoneRef.current;
    if (!p || !z || modalRef.current !== 'none') return;

    const target = findNearestInteractable(p, z);
    if (!target) return;

    meditatingRef.current = false;
    setHudMeditating(false);

    if (target.type === 'npc' && target.npc) {
      audio.click();
      setDialogueNpc(target.npc);
      setDialogueReply(null);
      setModal('dialogue');
    } else if (target.type === 'resource' && target.res) {
      target.res.collected = true;
      target.res.respawnTimer = 22;
      audio.pickup();
      const updated = addItemToPlayer(p, target.res.itemId, 1);
      spawnParticles(target.res.x, target.res.y, target.res.color, 10, 80);
      spawnFloatText(target.res.x, target.res.y - 20, `+1 ${target.res.name}`, '#5EEAD4');
      syncPlayerToHud(updated);
    } else if (target.type === 'map') {
      audio.click();
      setModal('map');
    } else if (target.type === 'alchemy') {
      audio.click();
      setModal('alchemy');
    }
  }, [findNearestInteractable, spawnFloatText, spawnParticles, syncPlayerToHud]);

  // ==========================================
  // KEYBOARD CONTROLS (PC)
  // ==========================================
  useEffect(() => {
    if (screen !== 'PLAYING') return;

    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      keysRef.current[k] = true;

      if (k === 'escape') {
        if (modalRef.current === 'none') {
          setModal('pause');
        } else if (modalRef.current !== 'defeat') {
          setModal('none');
        }
        return;
      }

      if (modalRef.current !== 'none') return;

      if (k === ' ' || k === 'j') {
        e.preventDefault();
        performBasicAttack();
      } else if (k === 'shift' || k === 'k') {
        performDash();
      } else if (k === '1') {
        performSkill(0);
      } else if (k === '2') {
        performSkill(1);
      } else if (k === '3') {
        performSkill(2);
      } else if (k === 'e' || k === 'f') {
        performInteract();
      } else if (k === 't') {
        toggleMeditation();
      } else if (k === 'q') {
        useQuickPotion();
      } else if (k === 'c') {
        audio.click();
        setModal('stats');
      } else if (k === 'i') {
        audio.click();
        setModal('bag');
      } else if (k === 'm') {
        audio.click();
        setModal('map');
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.key.toLowerCase()] = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [screen, performBasicAttack, performDash, performInteract, performSkill, toggleMeditation, useQuickPotion]);

  // ==========================================
  // MAIN 60FPS GAME LOOP
  // ==========================================
  useEffect(() => {
    if (screen !== 'PLAYING') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    let last = performance.now();
    let hudSyncAcc = 0;
    let autoSaveAcc = 0;
    let meditateTickAcc = 0;
    let animId = 0;

    const collidesWithObstacles = (nx: number, ny: number, radius: number, z: ZoneRuntime) => {
      if (nx < radius || nx > z.width - radius || ny < radius || ny > z.height - radius) return true;
      for (const obs of z.obstacles) {
        if (obs.kind === 'spring') continue; // Player can walk close/over edge
        const closestX = Math.max(obs.x, Math.min(nx, obs.x + obs.w));
        const closestY = Math.max(obs.y, Math.min(ny, obs.y + obs.h));
        if (Math.hypot(nx - closestX, ny - closestY) < radius) return true;
      }
      return false;
    };

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      const p = playerRef.current;
      const z = zoneRef.current;
      if (p && z) {
        const stats = computeStats(p);
        let walking = false;

        if (modalRef.current === 'none') {
          // Cooldowns
          attackCdRef.current = Math.max(0, attackCdRef.current - dt);
          attackTimerRef.current = Math.max(0, attackTimerRef.current - dt);
          invulnTimerRef.current = Math.max(0, invulnTimerRef.current - dt);
          cameraShakeRef.current = Math.max(0, cameraShakeRef.current - dt);
          for (let i = 0; i < 4; i++) {
            skillCdRef.current[i] = Math.max(0, skillCdRef.current[i] - dt);
          }

          // Input vector
          let ix = joystickVecRef.current.x;
          let iy = joystickVecRef.current.y;
          const keys = keysRef.current;
          if (keys['w'] || keys['arrowup']) iy -= 1;
          if (keys['s'] || keys['arrowdown']) iy += 1;
          if (keys['a'] || keys['arrowleft']) ix -= 1;
          if (keys['d'] || keys['arrowright']) ix += 1;

          const mag = Math.hypot(ix, iy);
          if (mag > 1) {
            ix /= mag;
            iy /= mag;
          }

          if (dashTimerRef.current > 0) {
            dashTimerRef.current -= dt;
            const dashSpd = stats.spd * 3.1;
            const nx = p.x + dashDirRef.current.x * dashSpd * dt;
            const ny = p.y + dashDirRef.current.y * dashSpd * dt;
            if (!collidesWithObstacles(nx, p.y, 15, z)) p.x = nx;
            if (!collidesWithObstacles(p.x, ny, 15, z)) p.y = ny;
            dashGhostsRef.current.push({ x: p.x, y: p.y, alpha: 0.85 });
          } else if (mag > 0.08) {
            walking = true;
            if (meditatingRef.current) {
              meditatingRef.current = false;
              setHudMeditating(false);
            }
            p.facingX = ix / mag;
            p.facingY = iy / mag;
            const nx = p.x + ix * stats.spd * dt;
            const ny = p.y + iy * stats.spd * dt;
            if (!collidesWithObstacles(nx, p.y, 15, z)) p.x = nx;
            if (!collidesWithObstacles(p.x, ny, 15, z)) p.y = ny;
          }

          // Passive / Meditation Cultivation & Regen
          if (meditatingRef.current) {
            // Check proximity to Linh Tuyền spring
            let springMult = 1;
            for (const obs of z.obstacles) {
              if (obs.kind === 'spring') {
                const d = Math.hypot(obs.x + obs.w / 2 - p.x, obs.y + obs.h / 2 - p.y);
                if (d < 130) springMult = 1.4;
              }
            }
            p.hp = Math.min(stats.hpMax, p.hp + stats.hpMax * 0.055 * dt);
            p.mp = Math.min(stats.mpMax, p.mp + stats.mpMax * 0.1 * dt);

            meditateTickAcc += dt;
            if (meditateTickAcc >= 0.7) {
              meditateTickAcc = 0;
              const realm = REALMS[p.realmIndex] || REALMS[0];
              const gain = Math.max(2, Math.round(5.5 * stats.cultivationMult * z.qiBonus * springMult));
              p.tuVi = Math.min(realm.tuViRequired * 1.5, p.tuVi + gain);
              spawnFloatText(p.x, p.y - 34, `+${gain} Tu vi`, '#5EEAD4');
              // Inward qi particle
              const a = Math.random() * Math.PI * 2;
              particlesRef.current.push({
                x: p.x + Math.cos(a) * 42,
                y: p.y + Math.sin(a) * 42,
                vx: -Math.cos(a) * 65,
                vy: -Math.sin(a) * 65,
                size: 2.5,
                color: '#5EEAD4',
                alpha: 0.9,
                life: 0.6,
                maxLife: 0.6,
              });
            }
          } else {
            p.mp = Math.min(stats.mpMax, p.mp + 2.4 * dt);
          }

          // Check Portals
          for (const portal of z.portals) {
            if (
              p.x >= portal.x &&
              p.x <= portal.x + portal.w &&
              p.y >= portal.y &&
              p.y <= portal.y + portal.h
            ) {
              audio.dash();
              transitionToZone(portal.targetZone, portal.targetX, portal.targetY);
              break;
            }
          }

          // Pickup ground drops automatically on close range
          for (let i = z.drops.length - 1; i >= 0; i--) {
            const drop = z.drops[i];
            drop.life -= dt;
            if (drop.life <= 0) {
              z.drops.splice(i, 1);
              continue;
            }
            const dist = Math.hypot(drop.x - p.x, drop.y - p.y);
            if (dist < 85) {
              drop.x += ((p.x - drop.x) / (dist || 1)) * 220 * dt;
              drop.y += ((p.y - drop.y) / (dist || 1)) * 220 * dt;
            }
            if (dist < 24) {
              audio.pickup();
              if (drop.gold) {
                p.gold += drop.gold;
                spawnFloatText(p.x, p.y - 26, `+${drop.gold} Linh thạch`, '#FDE68A');
              } else if (drop.itemId) {
                const updated = addItemToPlayer(p, drop.itemId, 1);
                playerRef.current = updated;
                spawnFloatText(p.x, p.y - 26, `+1 ${drop.label}`, '#5EEAD4');
              }
              z.drops.splice(i, 1);
            }
          }

          // Resource respawns
          for (const res of z.resources) {
            if (res.collected) {
              res.respawnTimer -= dt;
              if (res.respawnTimer <= 0) res.collected = false;
            }
          }

          // Projectiles
          for (let i = z.projectiles.length - 1; i >= 0; i--) {
            const proj = z.projectiles[i];
            proj.life -= dt;
            if (proj.life <= 0) {
              z.projectiles.splice(i, 1);
              continue;
            }
            if (proj.kind === 'homing' && proj.fromPlayer) {
              let nearest = null;
              let best = 260;
              for (const e of z.enemies) {
                if (e.dead) continue;
                const d = Math.hypot(e.x - proj.x, e.y - proj.y);
                if (d < best) {
                  best = d;
                  nearest = e;
                }
              }
              if (nearest) {
                const d = Math.hypot(nearest.x - proj.x, nearest.y - proj.y) || 1;
                proj.vx += ((nearest.x - proj.x) / d) * 620 * dt;
                proj.vy += ((nearest.y - proj.y) / d) * 620 * dt;
                const sp = Math.hypot(proj.vx, proj.vy);
                if (sp > 320) {
                  proj.vx = (proj.vx / sp) * 320;
                  proj.vy = (proj.vy / sp) * 320;
                }
              }
            }

            proj.x += proj.vx * dt;
            proj.y += proj.vy * dt;

            if (proj.fromPlayer) {
              let removed = false;
              z.enemies.forEach((e, idx) => {
                if (removed || e.dead || proj.hitUids.includes(e.uid)) return;
                if (Math.hypot(e.x - proj.x, e.y - proj.y) < e.radius + proj.radius) {
                  proj.hitUids.push(e.uid);
                  const sp = Math.hypot(proj.vx, proj.vy) || 1;
                  damageEnemy(idx, proj.damage, (proj.vx / sp) * 16, (proj.vy / sp) * 16, true);
                  proj.pierce -= 1;
                  if (proj.pierce <= 0) {
                    z.projectiles.splice(i, 1);
                    removed = true;
                  }
                }
              });
            }
          }

          // Enemy AI
          for (const e of z.enemies) {
            e.hitFlash = Math.max(0, e.hitFlash - dt);
            if (e.dead) {
              e.respawnTimer -= dt;
              if (e.respawnTimer <= 0) {
                e.dead = false;
                e.hp = e.hpMax;
                e.x = e.spawnX;
                e.y = e.spawnY;
                e.state = 'idle';
              }
              continue;
            }

            const dx = p.x - e.x;
            const dy = p.y - e.y;
            const dist = Math.hypot(dx, dy);

            if (e.state === 'idle') {
              if (dist < (e.isBoss ? 270 : 210)) {
                e.state = 'chase';
              }
            } else if (e.state === 'chase') {
              if (dist > 390) {
                e.state = 'idle';
              } else if (dist <= e.radius + 26) {
                e.state = 'windup';
                e.stateTimer = 0.45;
              } else {
                const nx = e.x + (dx / (dist || 1)) * e.spd * dt;
                const ny = e.y + (dy / (dist || 1)) * e.spd * dt;
                if (!collidesWithObstacles(nx, e.y, e.radius, z)) e.x = nx;
                if (!collidesWithObstacles(e.x, ny, e.radius, z)) e.y = ny;
              }
            } else if (e.state === 'windup') {
              e.stateTimer -= dt;
              if (e.stateTimer <= 0) {
                if (dist <= e.radius + 42 && invulnTimerRef.current <= 0) {
                  const taken = Math.max(2, Math.round(e.atk - stats.def * 0.65));
                  p.hp = Math.max(0, p.hp - taken);
                  invulnTimerRef.current = 0.35;
                  cameraShakeRef.current = 0.22;
                  meditatingRef.current = false;
                  setHudMeditating(false);
                  audio.hit();
                  spawnFloatText(p.x, p.y - 30, `-${taken}`, '#EF4444', true);
                  if (p.hp <= 0) {
                    setModal('defeat');
                  }
                }
                e.state = 'cooldown';
                e.stateTimer = 0.85;
              }
            } else if (e.state === 'cooldown') {
              e.stateTimer -= dt;
              if (e.stateTimer <= 0) e.state = 'chase';
            }
          }
        }

        // Visual FX decay
        for (let i = dashGhostsRef.current.length - 1; i >= 0; i--) {
          dashGhostsRef.current[i].alpha -= dt * 3.5;
          if (dashGhostsRef.current[i].alpha <= 0) dashGhostsRef.current.splice(i, 1);
        }
        for (let i = slashArcsRef.current.length - 1; i >= 0; i--) {
          slashArcsRef.current[i].life -= dt;
          if (slashArcsRef.current[i].life <= 0) slashArcsRef.current.splice(i, 1);
        }
        for (let i = particlesRef.current.length - 1; i >= 0; i--) {
          const pt = particlesRef.current[i];
          pt.life -= dt;
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          if (pt.life <= 0) particlesRef.current.splice(i, 1);
        }
        for (let i = floatingTextsRef.current.length - 1; i >= 0; i--) {
          const ft = floatingTextsRef.current[i];
          ft.life -= dt;
          ft.y -= 28 * dt;
          if (ft.life <= 0) floatingTextsRef.current.splice(i, 1);
        }

        // Render Canvas
        renderWorld(ctx, window.innerWidth, window.innerHeight, z, p, now * 0.001, {
          meditating: meditatingRef.current,
          walking,
          attackTimer: attackTimerRef.current,
          dashGhosts: dashGhostsRef.current,
          slashArcs: slashArcsRef.current,
          particles: particlesRef.current,
          floatingTexts: floatingTextsRef.current,
          cameraShake: cameraShakeRef.current,
          nearestPrompt: null,
        });

        // Sync HUD every ~120ms
        hudSyncAcc += dt;
        if (hudSyncAcc >= 0.12) {
          hudSyncAcc = 0;
          setHudPlayer({ ...p });
          setSkillCds([
            Number(skillCdRef.current[0].toFixed(1)),
            Number(skillCdRef.current[1].toFixed(1)),
            Number(skillCdRef.current[2].toFixed(1)),
            Number(skillCdRef.current[3].toFixed(1)),
          ]);
          const near = findNearestInteractable(p, z);
          setNearestPrompt(near ? { label: near.label, type: near.type } : null);
        }

        // Auto-save every 15s
        autoSaveAcc += dt;
        if (autoSaveAcc >= 15) {
          autoSaveAcc = 0;
          saveGame(p);
        }
      }

      animId = requestAnimationFrame(frame);
    };

    animId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, [screen, damageEnemy, findNearestInteractable, spawnFloatText, transitionToZone]);

  // ==========================================
  // MODAL HANDLERS
  // ==========================================
  const handleDialogueChoice = (choice: DialogueChoice) => {
    const p = playerRef.current;
    if (!p || !dialogueNpc) return;

    let updated: PlayerData = {
      ...p,
      nhanDuyen: p.nhanDuyen + (choice.nhanDuyenDelta || 0),
      satKhi: Math.max(0, p.satKhi + (choice.satKhiDelta || 0)),
    };

    if (choice.action === 'heal') {
      const stats = computeStats(updated);
      updated.hp = stats.hpMax;
      updated.mp = stats.mpMax;
      audio.chime();
    }

    if (choice.action === 'accept_quest' && choice.questId) {
      const exists = updated.quests.find((q) => q.questId === choice.questId);
      if (!exists) {
        updated.quests = [
          ...updated.quests,
          { questId: choice.questId, progress: 0, completed: false, turnedIn: false },
        ];
        updated = syncCollectQuests(updated);
      } else if (exists.completed && !exists.turnedIn) {
        updated = turnInCompletedQuest(updated, exists.questId);
      }
    }

    if (choice.action === 'turn_in_quest') {
      const ready = updated.quests.find((q) => q.completed && !q.turnedIn);
      if (ready) {
        updated = turnInCompletedQuest(updated, ready.questId);
      }
    }

    syncPlayerToHud(updated);
    saveGame(updated);

    if (choice.action === 'open_shop') {
      setShopNpc(dialogueNpc);
      setModal('shop');
      return;
    }
    if (choice.action === 'open_alchemy') {
      setModal('alchemy');
      return;
    }
    setDialogueReply(choice.reply);
  };

  const turnInCompletedQuest = (p: PlayerData, questId: string): PlayerData => {
    const def = QUESTS[questId];
    if (!def) return p;
    let next: PlayerData = { ...p };
    if (def.objective.type === 'collect') {
      next = removeItemFromPlayer(next, def.objective.targetId, def.objective.required);
    }
    const realm = REALMS[next.realmIndex] || REALMS[0];
    next.gold += def.rewardGold;
    next.tuVi = Math.min(realm.tuViRequired * 1.5, next.tuVi + def.rewardTuVi);
    if (def.rewardItems) {
      for (const ri of def.rewardItems) {
        next = addItemToPlayer(next, ri.itemId, ri.qty);
      }
    }
    next.quests = next.quests.map((q) =>
      q.questId === questId ? { ...q, turnedIn: true } : q
    );
    if (def.nextQuestId && !next.quests.some((q) => q.questId === def.nextQuestId)) {
      next.quests.push({
        questId: def.nextQuestId,
        progress: 0,
        completed: false,
        turnedIn: false,
      });
    }
    audio.chime();
    spawnFloatText(next.x, next.y - 38, `Nhiệm vụ hoàn tất! +${def.rewardGold} LT`, '#FDE68A', true);
    return syncCollectQuests(next);
  };

  const handleUseOrEquip = (itemId: string) => {
    const p = playerRef.current;
    if (!p) return;
    const item = ITEMS[itemId];
    if (!item) return;

    const stats = computeStats(p);
    let next = { ...p };

    if (item.type === 'consumable') {
      next = removeItemFromPlayer(next, itemId, 1);
      if (item.hpRestore) next.hp = Math.min(stats.hpMax, next.hp + item.hpRestore);
      if (item.mpRestore) next.mp = Math.min(stats.mpMax, next.mp + item.mpRestore);
      if (item.tuViGain) {
        const realm = REALMS[next.realmIndex] || REALMS[0];
        next.tuVi = Math.min(realm.tuViRequired * 1.5, next.tuVi + item.tuViGain);
      }
      audio.pickup();
    } else if (item.type === 'weapon') {
      next.equippedWeaponId = itemId;
      audio.click();
    } else if (item.type === 'armor') {
      next.equippedArmorId = itemId;
      audio.click();
    } else if (item.type === 'treasure') {
      next.equippedTreasureId = itemId;
      audio.click();
    }
    syncPlayerToHud(next);
    saveGame(next);
  };

  const handleUnequip = (slot: 'weapon' | 'armor' | 'treasure') => {
    const p = playerRef.current;
    if (!p) return;
    const next = { ...p };
    if (slot === 'weapon') next.equippedWeaponId = null;
    if (slot === 'armor') next.equippedArmorId = null;
    if (slot === 'treasure') next.equippedTreasureId = null;
    audio.click();
    syncPlayerToHud(next);
  };

  const handleCraftPill = (recipeId: string): string => {
    const p = playerRef.current;
    const rec = ALCHEMY_RECIPES.find((r) => r.id === recipeId);
    if (!p || !rec) return 'Không tìm thấy công thức.';
    if (p.gold < rec.goldCost) return 'Không đủ Linh thạch.';
    for (const m of rec.materials) {
      if (getItemQty(p, m.itemId) < m.qty) return 'Chưa đủ linh thảo nguyên liệu.';
    }

    let next: PlayerData = { ...p, gold: p.gold - rec.goldCost };
    for (const m of rec.materials) {
      next = removeItemFromPlayer(next, m.itemId, m.qty);
    }

    const stats = computeStats(next);
    const chance = Math.min(0.96, rec.baseSuccess + (stats.hocHoi - 10) * 0.015 + (stats.mayMan - 10) * 0.01);
    if (Math.random() <= chance) {
      const bonus = Math.random() < 0.15 ? 2 : 1;
      next = addItemToPlayer(next, rec.resultItemId, bonus);
      audio.chime();
      syncPlayerToHud(next);
      saveGame(next);
      return `Luyện thành công ${bonus} viên ${ITEMS[rec.resultItemId]?.name}!`;
    } else {
      audio.fail();
      syncPlayerToHud(next);
      saveGame(next);
      return 'Hỏa hầu lệch nhịp, mẻ đan lần này thất bại!';
    }
  };

  const handleBreakthrough = (usePill: boolean): string => {
    const p = playerRef.current;
    if (!p) return '';
    const realm = REALMS[p.realmIndex];
    const nextRealm = REALMS[p.realmIndex + 1];
    if (!nextRealm || p.tuVi < realm.tuViRequired) return 'Tu vi chưa đủ.';

    let next = { ...p };
    if (usePill && getItemQty(next, 'truc_co_dan') > 0) {
      next = removeItemFromPlayer(next, 'truc_co_dan', 1);
    }

    const stats = computeStats(next);
    const rate = Math.max(
      0.15,
      Math.min(
        0.98,
        realm.baseBreakRate +
          stats.breakthroughBonus +
          (stats.ngoTinh - 10) * 0.01 +
          (stats.mayMan - 10) * 0.008 +
          (usePill ? 0.2 : 0)
      )
    );

    if (Math.random() <= rate) {
      next.realmIndex += 1;
      next.tuVi = Math.max(0, next.tuVi - realm.tuViRequired);
      next.lifespan += nextRealm.lifespanGain;
      next.age += 1;
      const newStats = computeStats(next);
      next.hp = newStats.hpMax;
      next.mp = newStats.mpMax;
      audio.chime();
      spawnParticles(next.x, next.y, '#FBBF24', 32, 180);
      syncPlayerToHud(next);
      saveGame(next);
      return `Đột phá thành công lên ${nextRealm.name}! Thọ nguyên tăng +${nextRealm.lifespanGain} năm.`;
    } else {
      next.tuVi = Math.round(next.tuVi * 0.65);
      next.hp = Math.max(15, Math.round(next.hp * 0.7));
      audio.fail();
      syncPlayerToHud(next);
      saveGame(next);
      return 'Đột phá thất bại! Kinh mạch chấn động nhẹ, hao tổn một phần tu vi.';
    }
  };

  // ==========================================
  // VIRTUAL ANALOG JOYSTICK HANDLERS
  // ==========================================
  const updateJoystickFromClient = (clientX: number, clientY: number) => {
    const el = joyBaseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.42;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setJoyKnob({ x: dx, y: dy });
    joystickVecRef.current = { x: dx / maxR, y: dy / maxR };
  };

  const resetJoystick = () => {
    joystickPointerRef.current = null;
    setJoyKnob({ x: 0, y: 0 });
    joystickVecRef.current = { x: 0, y: 0 };
  };

  // Font scale helper
  const fontScaleClass =
    settings.fontSize === 'nho'
      ? 'text-[13px]'
      : settings.fontSize === 'lon'
      ? 'text-[17px]'
      : 'text-[15px]';

  if (screen === 'MENU') {
    return (
      <div className={`w-full h-full ${fontScaleClass}`}>
        <MainMenu
          savedPlayer={savedPlayer}
          settings={settings}
          onUpdateSettings={handleUpdateSettings}
          onNewGame={() => setScreen('CREATE_CHAR')}
          onContinueGame={() => {
            if (savedPlayer) enterGameWithPlayer(savedPlayer);
          }}
        />
      </div>
    );
  }

  if (screen === 'CREATE_CHAR') {
    return (
      <div className={`w-full h-full ${fontScaleClass}`}>
        <CharacterCreation
          onBack={() => setScreen('MENU')}
          onComplete={(newPlayer) => enterGameWithPlayer(newPlayer)}
        />
      </div>
    );
  }

  // PLAYING SCREEN
  const p = hudPlayer;
  const stats = p ? computeStats(p) : null;
  const realm = p ? REALMS[p.realmIndex] || REALMS[0] : REALMS[0];
  const canBreak = !!p && !!REALMS[p.realmIndex + 1] && p.tuVi >= realm.tuViRequired;
  const activeQuest = p?.quests.find((q) => !q.turnedIn);
  const activeQuestDef = activeQuest ? QUESTS[activeQuest.questId] : null;
  const showTouch =
    settings.touchMode === 'luon_hien' || (settings.touchMode === 'auto' && isTouchDevice);
  const potionCount = p ? getItemQty(p, 'hoi_huyet_dan') + getItemQty(p, 'hoi_linh_dan') : 0;

  return (
    <div className={`relative w-full h-full overflow-hidden bg-[#071211] ${fontScaleClass}`}>
      <canvas ref={canvasRef} className="block w-full h-full touch-canvas" />

      {/* TOP COMPACT HUD (Respecting safe area & <15% height) */}
      {p && stats && (
        <div className="fixed top-0 left-0 right-0 z-20 pointer-events-none safe-top safe-x">
          <div className="flex items-start justify-between gap-2">
            {/* Left Player Vitals */}
            <div className="pointer-events-auto rounded-xl bg-[#0A1918]/85 backdrop-blur-md border border-[#D4AF37]/30 px-3 py-2 w-[210px] sm:w-[255px]">
              <div className="flex items-center justify-between gap-1 mb-1">
                <span className="font-semibold text-xs sm:text-sm text-[#FDE68A] truncate">
                  {p.name}
                </span>
                <span className="text-[11px] font-medium text-[#5EEAD4] whitespace-nowrap shrink-0">
                  {realm.name}
                </span>
              </div>
              <div className="space-y-1">
                <HudBar
                  label="Huyết"
                  current={p.hp}
                  max={stats.hpMax}
                  barColor="bg-[#EF4444]"
                />
                <HudBar
                  label="Linh"
                  current={p.mp}
                  max={stats.mpMax}
                  barColor="bg-[#38BDF8]"
                />
                <HudBar
                  label="Tu vi"
                  current={p.tuVi}
                  max={realm.tuViRequired}
                  barColor="bg-[#10B981]"
                />
              </div>
              {canBreak && (
                <button
                  onClick={() => {
                    audio.click();
                    setModal('breakthrough');
                  }}
                  className="mt-1.5 w-full min-h-[30px] rounded-lg bg-[#D97706] hover:bg-[#F59E0B] text-[#091514] font-bold text-xs cursor-pointer"
                >
                  Đủ Tu Vi · Đột Phá!
                </button>
              )}
            </div>

            {/* Right Quick Menu */}
            <div className="pointer-events-auto flex flex-col items-end gap-1.5">
              <div className="flex items-center gap-1.5 rounded-xl bg-[#0A1918]/85 backdrop-blur-md border border-[#D4AF37]/30 px-2.5 py-1.5">
                <span className="hidden sm:inline text-xs font-semibold text-[#5EEAD4] whitespace-nowrap pr-1">
                  {WORLD_ZONES_META[p.currentZone].name}
                </span>
                <span className="font-mono-num text-xs font-bold text-[#FDE68A] whitespace-nowrap">
                  {p.gold} LT
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => {
                    audio.click();
                    setModal('stats');
                  }}
                  className="min-h-[40px] px-2.5 sm:px-3 rounded-xl bg-[#0D2120]/90 hover:bg-[#163634] border border-[#D4AF37]/30 text-xs font-semibold text-[#E2E8F0] whitespace-nowrap cursor-pointer"
                >
                  Chỉ Số
                </button>
                <button
                  onClick={() => {
                    audio.click();
                    setModal('bag');
                  }}
                  className="min-h-[40px] px-2.5 sm:px-3 rounded-xl bg-[#0D2120]/90 hover:bg-[#163634] border border-[#D4AF37]/30 text-xs font-semibold text-[#E2E8F0] whitespace-nowrap cursor-pointer"
                >
                  Túi Đồ
                </button>
                <button
                  onClick={() => {
                    audio.click();
                    setModal('map');
                  }}
                  className="min-h-[40px] px-2.5 sm:px-3 rounded-xl bg-[#0D2120]/90 hover:bg-[#163634] border border-[#D4AF37]/30 text-xs font-semibold text-[#E2E8F0] whitespace-nowrap cursor-pointer"
                >
                  Bản Đồ
                </button>
                <button
                  onClick={() => {
                    audio.click();
                    setModal('pause');
                  }}
                  className="min-h-[40px] px-2.5 sm:px-3 rounded-xl bg-[#0D2120]/90 hover:bg-[#163634] border border-[#D4AF37]/35 text-xs font-semibold text-[#FDE68A] whitespace-nowrap cursor-pointer"
                >
                  Tạm Dừng
                </button>
              </div>
            </div>
          </div>

          {/* Compact Quest Strip */}
          {activeQuest && activeQuestDef && (
            <button
              onClick={() => {
                audio.click();
                setModal('quests');
              }}
              className="pointer-events-auto mt-1.5 max-w-[260px] rounded-lg bg-[#0A1918]/78 border border-white/10 px-2.5 py-1 text-left cursor-pointer"
            >
              <p className="text-[11px] font-semibold text-[#FDE68A] truncate">
                {activeQuestDef.title}
              </p>
              <p className="text-[11px] text-[#CBD5E1] truncate">
                {activeQuest.completed
                  ? 'Đã xong — Quay lại trả nhiệm vụ'
                  : `${activeQuestDef.objective.targetName}: ${activeQuest.progress}/${activeQuestDef.objective.required}`}
              </p>
            </button>
          )}
        </div>
      )}

      {/* ZONE TRANSITION BANNER */}
      {zoneBanner && (
        <div className="fixed inset-x-0 top-24 z-30 flex justify-center pointer-events-none px-4">
          <div className="rounded-2xl bg-[#091716]/90 border border-[#D4AF37]/50 px-6 py-3 text-center shadow-2xl">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#FDE68A]">
              {zoneBanner.title}
            </h2>
            <p className="text-xs text-[#5EEAD4] mt-0.5">{zoneBanner.subtitle}</p>
          </div>
        </div>
      )}

      {/* PC INTERACTION PROMPT & SKILL BAR */}
      {!showTouch && modal === 'none' && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-2 pointer-events-none">
          {nearestPrompt && (
            <button
              onClick={performInteract}
              className="pointer-events-auto min-h-[40px] px-4 rounded-xl bg-[#0F766E]/95 border border-[#FDE68A]/60 text-white text-xs font-semibold shadow-lg cursor-pointer"
            >
              [E] {nearestPrompt.label}
            </button>
          )}
          <div className="pointer-events-auto flex items-center gap-2 rounded-2xl bg-[#0A1918]/88 backdrop-blur-md border border-[#D4AF37]/30 px-3 py-2">
            <PcSkillBtn label="Đánh" hotkey="Space" onClick={performBasicAttack} cd={0} />
            <PcSkillBtn label="Kiếm Khí" hotkey="1" onClick={() => performSkill(0)} cd={skillCds[0]} />
            <PcSkillBtn label="Chấn Địa" hotkey="2" onClick={() => performSkill(1)} cd={skillCds[1]} />
            <PcSkillBtn label="Kiếm Vũ" hotkey="3" onClick={() => performSkill(2)} cd={skillCds[2]} />
            <PcSkillBtn label="Né" hotkey="Shift" onClick={performDash} cd={skillCds[3]} />
            <PcSkillBtn label={`Đan (${potionCount})`} hotkey="Q" onClick={useQuickPotion} cd={0} />
            <PcSkillBtn
              label={hudMeditating ? 'Dừng Thiền' : 'Thiền'}
              hotkey="T"
              onClick={toggleMeditation}
              cd={0}
              active={hudMeditating}
            />
          </div>
        </div>
      )}

      {/* MOBILE TOUCH CONTROLS (Virtual Analog Left + Action Cluster Right) */}
      {showTouch && modal === 'none' && (
        <>
          {/* Left Analog Stick */}
          <div
            ref={joyBaseRef}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              joystickPointerRef.current = e.pointerId;
              updateJoystickFromClient(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (joystickPointerRef.current === e.pointerId) {
                updateJoystickFromClient(e.clientX, e.clientY);
              }
            }}
            onPointerUp={resetJoystick}
            onPointerCancel={resetJoystick}
            className="fixed left-4 bottom-5 z-20 w-28 h-28 rounded-full bg-[#0B1E1D]/60 border-2 border-[#D4AF37]/40 backdrop-blur-xs flex items-center justify-center touch-canvas safe-bottom"
          >
            <div
              className="w-12 h-12 rounded-full bg-gradient-to-br from-[#2DD4BF] to-[#0F766E] border border-white/50 shadow-lg pointer-events-none"
              style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
            />
          </div>

          {/* Right Action Cluster */}
          <div className="fixed right-3 bottom-4 z-20 flex flex-col items-end gap-2 safe-bottom">
            {nearestPrompt && (
              <button
                onPointerDown={(e) => {
                  e.stopPropagation();
                  performInteract();
                }}
                className="min-h-[44px] px-4 rounded-xl bg-[#D97706] text-[#091514] font-bold text-xs shadow-lg border border-[#FEF3C7]/60"
              >
                {nearestPrompt.label}
              </button>
            )}

            <div className="flex items-end gap-2.5">
              {/* Secondary column: Meditate, Potion, Dash */}
              <div className="flex flex-col gap-2 items-end">
                <div className="flex gap-2">
                  <TouchBtn
                    label={hudMeditating ? 'Dừng' : 'Thiền'}
                    active={hudMeditating}
                    onPress={toggleMeditation}
                  />
                  <TouchBtn label={`Đan ${potionCount}`} onPress={useQuickPotion} />
                </div>
                <div className="flex gap-2">
                  <TouchBtn label="Chiêu 1" cd={skillCds[0]} onPress={() => performSkill(0)} />
                  <TouchBtn label="Chiêu 2" cd={skillCds[1]} onPress={() => performSkill(1)} />
                  <TouchBtn label="Chiêu 3" cd={skillCds[2]} onPress={() => performSkill(2)} />
                </div>
              </div>

              {/* Primary column: Dash + Attack */}
              <div className="flex flex-col gap-2 items-center">
                <TouchBtn label="Né" cd={skillCds[3]} onPress={performDash} />
                <button
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    performBasicAttack();
                  }}
                  className="w-16 h-16 rounded-full bg-gradient-to-br from-[#14B8A6] to-[#0F766E] active:scale-95 border-2 border-[#FDE68A]/70 text-white font-bold text-sm shadow-xl touch-canvas"
                >
                  Đánh
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* IN-GAME MODALS */}
      {modal === 'stats' && p && (
        <CharacterStatsModal
          player={p}
          onSelectTech={(techId) => {
            const next = { ...p, activeCultivationTechId: techId };
            syncPlayerToHud(next);
            saveGame(next);
          }}
          onOpenBreakthrough={() => setModal('breakthrough')}
          onClose={() => setModal('none')}
        />
      )}

      {(modal === 'bag' || modal === 'alchemy' || modal === 'quests') && p && (
        <InventoryAndAlchemyModal
          player={p}
          initialTab={modal === 'alchemy' ? 'alchemy' : modal === 'quests' ? 'quests' : 'bag'}
          onUseOrEquip={handleUseOrEquip}
          onUnequip={handleUnequip}
          onCraftPill={handleCraftPill}
          onClose={() => setModal('none')}
        />
      )}

      {modal === 'map' && p && (
        <WorldMapModal
          player={p}
          onFastTravel={(targetZone) => {
            setModal('none');
            transitionToZone(targetZone);
          }}
          onClose={() => setModal('none')}
        />
      )}

      {modal === 'dialogue' && dialogueNpc && (
        <NpcDialogueModal
          npc={dialogueNpc}
          replyText={dialogueReply}
          onSelectChoice={handleDialogueChoice}
          onClose={() => setModal('none')}
        />
      )}

      {modal === 'shop' && shopNpc && p && (
        <ShopModal
          npc={shopNpc}
          player={p}
          onBuy={(itemId, price) => {
            if (p.gold < price) return;
            let next: PlayerData = { ...p, gold: p.gold - price };
            next = addItemToPlayer(next, itemId, 1);
            audio.pickup();
            syncPlayerToHud(next);
            saveGame(next);
          }}
          onSell={(itemId, price) => {
            let next = removeItemFromPlayer(p, itemId, 1);
            next = { ...next, gold: next.gold + price };
            audio.pickup();
            syncPlayerToHud(next);
            saveGame(next);
          }}
          onClose={() => setModal('none')}
        />
      )}

      {modal === 'breakthrough' && p && (
        <BreakthroughModal
          player={p}
          onAttemptBreakthrough={handleBreakthrough}
          onClose={() => setModal('none')}
        />
      )}

      {modal === 'pause' && (
        <PauseModal
          settings={settings}
          onUpdateSettings={handleUpdateSettings}
          onResume={() => setModal('none')}
          onSaveManual={() => {
            if (playerRef.current) {
              saveGame(playerRef.current);
              setSavedPlayer(playerRef.current);
            }
          }}
          onExitToMenu={() => {
            if (playerRef.current) {
              saveGame(playerRef.current);
              setSavedPlayer(playerRef.current);
            }
            zoneRef.current = null;
            setModal('none');
            setScreen('MENU');
          }}
        />
      )}

      {modal === 'defeat' && p && (
        <DefeatModal
          onRecover={() => {
            const safeZone: ZoneId = p.discoveredZones.includes('thanh_khe')
              ? 'thanh_khe'
              : p.origin.startZone;
            const stats = computeStats(p);
            const recovered: PlayerData = {
              ...p,
              hp: stats.hpMax,
              mp: stats.mpMax,
            };
            syncPlayerToHud(recovered);
            setModal('none');
            transitionToZone(safeZone);
          }}
        />
      )}
    </div>
  );
}

const HudBar: React.FC<{ label: string; current: number; max: number; barColor: string }> = ({
  label,
  current,
  max,
  barColor,
}) => (
  <div className="flex items-center gap-1.5 text-[11px]">
    <span className="w-9 text-[#94A3B8] shrink-0">{label}</span>
    <div className="flex-1 h-2 rounded-full bg-[#132928] overflow-hidden">
      <div
        className={`h-full ${barColor} transition-all duration-150`}
        style={{ width: `${Math.min(100, Math.max(0, (current / Math.max(1, max)) * 100))}%` }}
      />
    </div>
    <span className="font-mono-num text-[10px] text-[#E2E8F0] w-14 text-right shrink-0">
      {Math.ceil(current)}/{Math.round(max)}
    </span>
  </div>
);

const PcSkillBtn: React.FC<{
  label: string;
  hotkey: string;
  cd: number;
  active?: boolean;
  onClick: () => void;
}> = ({ label, hotkey, cd, active, onClick }) => (
  <button
    onClick={onClick}
    className={`relative min-h-[42px] px-3 rounded-xl border text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
      active
        ? 'bg-[#0F766E] border-[#5EEAD4] text-white'
        : cd > 0
        ? 'bg-[#0D1E1D] border-white/10 text-[#64748B]'
        : 'bg-[#122B29] hover:bg-[#1A3B38] border-[#D4AF37]/30 text-[#F8FAFC]'
    }`}
  >
    <span>{cd > 0 ? `${cd}s` : label}</span>
    <span className="ml-1.5 text-[10px] text-[#94A3B8] font-mono-num">[{hotkey}]</span>
  </button>
);

const TouchBtn: React.FC<{
  label: string;
  cd?: number;
  active?: boolean;
  onPress: () => void;
}> = ({ label, cd = 0, active, onPress }) => (
  <button
    onPointerDown={(e) => {
      e.stopPropagation();
      onPress();
    }}
    className={`min-w-[50px] min-h-[46px] px-2.5 rounded-full border text-[11px] font-bold touch-canvas shadow-md ${
      active
        ? 'bg-[#0F766E] border-[#5EEAD4] text-white'
        : cd > 0
        ? 'bg-[#0C1D1C]/80 border-white/10 text-[#64748B]'
        : 'bg-[#0D2422]/85 active:scale-95 border-[#D4AF37]/45 text-[#F8FAFC]'
    }`}
  >
    {cd > 0 ? `${cd}s` : label}
  </button>
);
