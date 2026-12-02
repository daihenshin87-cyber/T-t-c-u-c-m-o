import {
  createEnemyTemplate,
  ITEMS,
  ORIGINS,
  QUESTS,
  REALMS,
  SPIRIT_ROOTS,
  TALENTS,
  TECHNIQUES,
  WORLD_ZONES_META,
} from './data';
import {
  Appearance,
  ComputedStats,
  GameSettings,
  Origin,
  PlayerData,
  SpiritRoot,
  Talent,
  ZoneId,
  ZoneRuntime,
} from './types';

// ==========================================
// 1. AUDIO SYNTHESIZER (WEB AUDIO API)
// ==========================================
class XianxiaAudio {
  private ctx: AudioContext | null = null;
  public enabled = true;
  public volume = 0.45;

  private ensureCtx(): AudioContext | null {
    if (!this.enabled) return null;
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  public playTone(freq: number, duration: number, type: OscillatorType = 'sine', gainScale = 0.25, slideTo?: number) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + duration);
      }
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(this.volume * gainScale, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // Ignore audio failures gracefully
    }
  }

  public click() {
    this.playTone(540, 0.07, 'triangle', 0.16, 420);
  }

  public slash() {
    this.playTone(320, 0.12, 'sawtooth', 0.14, 110);
  }

  public hit() {
    this.playTone(150, 0.11, 'square', 0.18, 65);
  }

  public skill() {
    this.playTone(440, 0.18, 'sine', 0.22, 880);
    setTimeout(() => this.playTone(660, 0.22, 'triangle', 0.18, 990), 50);
  }

  public dash() {
    this.playTone(260, 0.14, 'sine', 0.15, 520);
  }

  public pickup() {
    this.playTone(660, 0.1, 'sine', 0.18, 880);
  }

  public chime() {
    // Pentatonic Xianxia chime
    const notes = [523.25, 587.33, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      setTimeout(() => this.playTone(n, 0.28, 'sine', 0.18), i * 75);
    });
  }

  public fail() {
    this.playTone(220, 0.25, 'sawtooth', 0.2, 110);
  }
}

export const audio = new XianxiaAudio();

// ==========================================
// 2. SAVE / LOAD SYSTEM (localStorage)
// ==========================================
const SAVE_KEY = 'vandao_truongsinh_save_v1';
const SETTINGS_KEY = 'vandao_truongsinh_settings_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  soundEnabled: true,
  volume: 0.45,
  fontSize: 'vua',
  touchMode: 'auto',
};

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Safe fallback
  }
}

export function saveGame(player: PlayerData): boolean {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(player));
    return true;
  } catch {
    return false;
  }
}

export function loadGame(): PlayerData | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PlayerData;
    if (!parsed || !parsed.name || !parsed.spiritRoot || !parsed.origin) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearSave(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // Safe fallback
  }
}

// ==========================================
// 3. CHARACTER CREATION & STAT SYSTEM
// ==========================================
function pickWeighted<T>(entries: { item: T; weight: number }[]): T {
  const total = entries.reduce((acc, e) => acc + e.weight, 0);
  let r = Math.random() * total;
  for (const e of entries) {
    r -= e.weight;
    if (r <= 0) return e.item;
  }
  return entries[entries.length - 1].item;
}

export function rollDestiny(): { spiritRoot: SpiritRoot; talents: Talent[]; origin: Origin } {
  const spiritRoot = pickWeighted(SPIRIT_ROOTS);
  const talentCount = 2 + Math.floor(Math.random() * 3); // 2..4 talents
  const chosenTalents: Talent[] = [];
  const usedIds = new Set<string>();
  let guard = 0;
  while (chosenTalents.length < talentCount && guard < 40) {
    guard++;
    const t = pickWeighted(TALENTS);
    if (!usedIds.has(t.id)) {
      usedIds.add(t.id);
      chosenTalents.push(t);
    }
  }
  const origin = ORIGINS[Math.floor(Math.random() * ORIGINS.length)];
  return { spiritRoot, talents: chosenTalents, origin };
}

export function createInitialPlayer(
  name: string,
  appearance: Appearance,
  spiritRoot: SpiritRoot,
  talents: Talent[],
  origin: Origin
): PlayerData {
  const startZone = origin.startZone;
  const spawn = WORLD_ZONES_META[startZone].defaultSpawn;

  let baseLifespan = 80;
  if (spiritRoot.modifiers.lifespanBonus) baseLifespan += spiritRoot.modifiers.lifespanBonus;
  for (const t of talents) {
    if (t.modifiers.lifespanBonus) baseLifespan += t.modifiers.lifespanBonus;
  }

  const knownTechniques = ['dan_khi_quyet', 'skill_kiem_khi', 'skill_chan_nhac', 'skill_phi_kiem'];
  let activeTech = 'dan_khi_quyet';
  if (origin.startTechniqueId) {
    knownTechniques.push(origin.startTechniqueId);
    activeTech = origin.startTechniqueId;
  }

  const inventory = origin.startItems.map((s) => ({ itemId: s.itemId, qty: s.qty }));
  let equippedWeaponId: string | null = null;
  let equippedArmorId: string | null = null;
  let equippedTreasureId: string | null = null;

  // Auto-equip starter gear if origin grants it
  for (const slot of inventory) {
    const def = ITEMS[slot.itemId];
    if (!def) continue;
    if (def.type === 'weapon' && !equippedWeaponId) equippedWeaponId = slot.itemId;
    if (def.type === 'armor' && !equippedArmorId) equippedArmorId = slot.itemId;
    if (def.type === 'treasure' && !equippedTreasureId) equippedTreasureId = slot.itemId;
  }

  const draft: PlayerData = {
    name: name.trim() || 'Lâm Phong',
    appearance,
    spiritRoot,
    talents,
    origin,
    realmIndex: 0,
    tuVi: 0,
    age: 18,
    lifespan: Math.max(45, baseLifespan),
    hp: 100,
    mp: 60,
    gold: origin.startGold,
    ngoTinh: 10,
    mayMan: 10,
    hocHoi: 10,
    nhanDuyen: 10,
    satKhi: 0,
    equippedWeaponId,
    equippedArmorId,
    equippedTreasureId,
    activeCultivationTechId: activeTech,
    knownTechniques,
    inventory,
    quests: [
      {
        questId: origin.startQuestId,
        progress: 0,
        completed: false,
        turnedIn: false,
      },
    ],
    discoveredZones: [startZone],
    currentZone: startZone,
    x: spawn.x,
    y: spawn.y,
    facingX: 0,
    facingY: 1,
  };

  const stats = computeStats(draft);
  draft.hp = stats.hpMax;
  draft.mp = stats.mpMax;
  return draft;
}

export function computeStats(player: PlayerData): ComputedStats {
  const realm = REALMS[player.realmIndex] || REALMS[0];
  let hpMax = 100 + realm.hpBonus;
  let mpMax = 60 + realm.mpBonus;
  let atk = 14 + realm.atkBonus;
  let def = 5 + realm.defBonus;
  let spd = 165 + realm.spdBonus;

  let ngoTinh = player.ngoTinh;
  let mayMan = player.mayMan;
  let hocHoi = player.hocHoi;
  let nhanDuyen = player.nhanDuyen;
  let satKhi = player.satKhi;

  let cultivationMult = 1;
  let breakthroughBonus = 0;
  let critChance = 0.1;
  let lifeSteal = 0;
  let swordDmgBonus = 0;

  const mods = [
    player.spiritRoot.modifiers,
    player.origin.modifiers,
    ...player.talents.map((t) => t.modifiers),
  ];

  for (const m of mods) {
    if (m.hpMax) hpMax += m.hpMax;
    if (m.mpMax) mpMax += m.mpMax;
    if (m.atk) atk += m.atk;
    if (m.def) def += m.def;
    if (m.spd) spd += m.spd;
    if (m.ngoTinh) ngoTinh += m.ngoTinh;
    if (m.mayMan) mayMan += m.mayMan;
    if (m.hocHoi) hocHoi += m.hocHoi;
    if (m.nhanDuyen) nhanDuyen += m.nhanDuyen;
    if (m.satKhi) satKhi += m.satKhi;
    if (m.cultivationMult) cultivationMult += m.cultivationMult;
    if (m.breakthroughBonus) breakthroughBonus += m.breakthroughBonus;
    if (m.critBonus) critChance += m.critBonus;
    if (m.lifeSteal) lifeSteal += m.lifeSteal;
    if (m.swordDmgBonus) swordDmgBonus += m.swordDmgBonus;
  }

  // Equipment
  const eqIds = [player.equippedWeaponId, player.equippedArmorId, player.equippedTreasureId];
  for (const id of eqIds) {
    if (!id) continue;
    const item = ITEMS[id];
    if (!item) continue;
    if (item.atkBonus) atk += item.atkBonus;
    if (item.defBonus) def += item.defBonus;
    if (item.spdBonus) spd += item.spdBonus;
    if (item.hpBonus) hpMax += item.hpBonus;
    if (item.mpBonus) mpMax += item.mpBonus;
  }

  // Active cultivation technique
  const tech = TECHNIQUES[player.activeCultivationTechId];
  if (tech) {
    cultivationMult += tech.cultivationBonus;
    atk += tech.atkBonus;
    def += tech.defBonus;
  }

  // Ngo tinh & Hoc hoi gently scale cultivation speed
  cultivationMult += Math.max(0, ngoTinh - 10) * 0.025;
  critChance += Math.max(0, mayMan - 10) * 0.008;

  return {
    hpMax: Math.max(45, Math.round(hpMax)),
    mpMax: Math.max(25, Math.round(mpMax)),
    atk: Math.max(6, Math.round(atk)),
    def: Math.max(1, Math.round(def)),
    spd: Math.max(115, Math.round(spd)),
    ngoTinh,
    mayMan,
    hocHoi,
    nhanDuyen,
    satKhi: Math.max(0, satKhi),
    cultivationMult: Math.max(0.45, cultivationMult),
    breakthroughBonus,
    critChance: Math.min(0.65, Math.max(0.05, critChance)),
    lifeSteal,
    swordDmgBonus,
  };
}

// ==========================================
// 4. INVENTORY & QUEST HELPERS
// ==========================================
export function addItemToPlayer(player: PlayerData, itemId: string, qty: number): PlayerData {
  const nextInv = [...player.inventory];
  const idx = nextInv.findIndex((s) => s.itemId === itemId);
  if (idx >= 0) {
    nextInv[idx] = { ...nextInv[idx], qty: nextInv[idx].qty + qty };
  } else {
    nextInv.push({ itemId, qty });
  }
  const updated = { ...player, inventory: nextInv };
  return syncCollectQuests(updated);
}

export function removeItemFromPlayer(player: PlayerData, itemId: string, qty: number): PlayerData {
  const nextInv = player.inventory
    .map((s) => (s.itemId === itemId ? { ...s, qty: s.qty - qty } : s))
    .filter((s) => s.qty > 0);
  return { ...player, inventory: nextInv };
}

export function getItemQty(player: PlayerData, itemId: string): number {
  return player.inventory.find((s) => s.itemId === itemId)?.qty || 0;
}

export function syncCollectQuests(player: PlayerData): PlayerData {
  const nextQuests = player.quests.map((aq) => {
    if (aq.turnedIn) return aq;
    const def = QUESTS[aq.questId];
    if (!def || def.objective.type !== 'collect') return aq;
    const count = getItemQty(player, def.objective.targetId);
    const progress = Math.min(def.objective.required, count);
    return {
      ...aq,
      progress,
      completed: progress >= def.objective.required,
    };
  });
  return { ...player, quests: nextQuests };
}

export function advanceKillQuests(player: PlayerData, enemyTemplateId: string): { player: PlayerData; completedTitle: string | null } {
  let completedTitle: string | null = null;
  const nextQuests = player.quests.map((aq) => {
    if (aq.turnedIn || aq.completed) return aq;
    const def = QUESTS[aq.questId];
    if (!def || def.objective.type !== 'kill' || def.objective.targetId !== enemyTemplateId) return aq;
    const progress = Math.min(def.objective.required, aq.progress + 1);
    const completed = progress >= def.objective.required;
    if (completed) completedTitle = def.title;
    return { ...aq, progress, completed };
  });
  return { player: { ...player, quests: nextQuests }, completedTitle };
}

// ==========================================
// 5. ZONE STREAMING LOADER (1 ZONE AT A TIME)
// ==========================================
export function loadZone(zoneId: ZoneId): ZoneRuntime {
  if (zoneId === 'thanh_khe') {
    return {
      id: 'thanh_khe',
      name: 'Thôn Thanh Khê',
      subtitle: 'Làng quê bình yên bên suối ngọc',
      dangerLabel: 'An Toàn',
      dangerLevel: 0,
      width: 1280,
      height: 920,
      groundColor: '#1B3A32',
      accentColor: '#34D399',
      qiBonus: 1.0,
      isSafe: true,
      decorPatches: [
        { x: 640, y: 480, r: 135, kind: 'plaza' },
        { x: 640, y: 480, r: 0, w: 620, h: 48, kind: 'path' },
        { x: 960, y: 480, r: 0, w: 320, h: 52, kind: 'path' },
        { x: 260, y: 260, r: 65, kind: 'flower' },
        { x: 350, y: 720, r: 70, kind: 'flower' },
      ],
      obstacles: [
        { x: 180, y: 150, w: 150, h: 110, kind: 'house', label: 'Nhà Trưởng Thôn' },
        { x: 740, y: 150, w: 150, h: 110, kind: 'house', label: 'Thảo Dược Đường' },
        { x: 0, y: 690, w: 380, h: 230, kind: 'water' },
        { x: 540, y: 220, w: 74, h: 74, kind: 'teleport_stele', label: 'Bia Truyền Tống' },
        { x: 90, y: 420, w: 56, h: 56, kind: 'tree' },
        { x: 110, y: 540, w: 56, h: 56, kind: 'tree' },
        { x: 420, y: 130, w: 52, h: 52, kind: 'tree' },
        { x: 990, y: 160, w: 58, h: 58, kind: 'tree' },
        { x: 1050, y: 730, w: 62, h: 62, kind: 'tree' },
        { x: 850, y: 770, w: 56, h: 56, kind: 'rock' },
      ],
      portals: [
        {
          id: 'p_tk_rtm',
          x: 1190,
          y: 410,
          w: 70,
          h: 140,
          targetZone: 'rung_thanh_moc',
          targetX: 115,
          targetY: 590,
          label: 'Sang Rừng Thanh Mộc →',
        },
      ],
      npcs: [
        {
          id: 'npc_truong_thon',
          name: 'Trưởng Thôn Lý',
          title: 'Người Đứng Đầu Thôn',
          x: 270,
          y: 300,
          robeColor: '#78350F',
          hairColor: '#CBD5E1',
          greeting: 'Lão hủ chào tiểu hữu. Gần đây yêu thú ở Rừng Thanh Mộc phía đông cứ rục rịch kéo ra, mong tiểu hữu ra tay giúp dân làng.',
          choices: [
            {
              label: 'Vãn bối nhất định hết lòng tương trợ (+2 Nhân duyên)',
              nhanDuyenDelta: 2,
              reply: 'Tốt lắm! Tâm địa lương thiện ắt gặp cơ duyên lớn trên con đường tu tiên.',
              action: 'turn_in_quest',
            },
            {
              label: 'Nhận thưởng / Kiểm tra nhiệm vụ thôn',
              reply: 'Đây là chút tâm ý của dân làng gửi đạo hữu.',
              action: 'turn_in_quest',
            },
            {
              label: 'Chuyện vặt thôn quê, tự lo lấy (+2 Sát khí, -2 Nhân duyên)',
              satKhiDelta: 2,
              nhanDuyenDelta: -2,
              reply: 'Thở dài... Người tu đạo sao lại lạnh nhạt với phàm nhân đến thế.',
              action: 'close',
            },
          ],
        },
        {
          id: 'npc_duoc_su',
          name: 'Dược Sư Mộc Lan',
          title: 'Thảo Dược Đường',
          x: 815,
          y: 305,
          robeColor: '#0F766E',
          hairColor: '#18181B',
          greeting: 'Đạo hữu cần mua đan dược trị thương hay muốn nhờ ta chỉ điểm luyện chế Thanh Tâm Thảo?',
          isMerchant: true,
          shopItems: ['hoi_huyet_dan', 'hoi_linh_dan', 'tu_linh_dan', 'thiet_kiem'],
          choices: [
            {
              label: 'Xin đa tạ Dược Sư, vãn bối muốn mua đan dược (+1 Nhân duyên)',
              nhanDuyenDelta: 1,
              reply: 'Mời đạo hữu xem qua các bình linh đan vừa ra lò.',
              action: 'open_shop',
            },
            {
              label: 'Nhận / Trả nhiệm vụ hái Thanh Tâm Thảo',
              reply: 'Thanh Tâm Thảo mọc ở bãi cỏ phía bắc và nam thôn rất nhiều.',
              action: 'accept_quest',
              questId: 'q_side_duoc_su',
            },
            {
              label: 'Mượn lò thuốc để luyện đan',
              reply: 'Lò thuốc đã nhóm lửa sẵn rồi, đạo hữu cứ tự nhiên.',
              action: 'open_alchemy',
            },
          ],
        },
      ],
      enemies: [],
      resources: [
        { uid: 'tk_herb_1', itemId: 'thanh_tam_thao', name: 'Thanh Tâm Thảo', kind: 'herb', x: 460, y: 260, collected: false, respawnTimer: 0, color: '#34D399' },
        { uid: 'tk_herb_2', itemId: 'thanh_tam_thao', name: 'Thanh Tâm Thảo', kind: 'herb', x: 520, y: 740, collected: false, respawnTimer: 0, color: '#34D399' },
        { uid: 'tk_herb_3', itemId: 'thanh_tam_thao', name: 'Thanh Tâm Thảo', kind: 'herb', x: 960, y: 690, collected: false, respawnTimer: 0, color: '#34D399' },
        { uid: 'tk_herb_4', itemId: 'thanh_tam_thao', name: 'Thanh Tâm Thảo', kind: 'herb', x: 1090, y: 260, collected: false, respawnTimer: 0, color: '#34D399' },
      ],
      drops: [],
      projectiles: [],
    };
  }

  if (zoneId === 'rung_thanh_moc') {
    return {
      id: 'rung_thanh_moc',
      name: 'Rừng Thanh Mộc',
      subtitle: 'Rừng trúc linh khí giao thoa tam giới',
      dangerLabel: 'Nguy Hiểm · Yêu Thú Cấp 1–3',
      dangerLevel: 2,
      width: 1620,
      height: 1200,
      groundColor: '#122922',
      accentColor: '#10B981',
      qiBonus: 1.15,
      isSafe: false,
      decorPatches: [
        { x: 800, y: 600, r: 0, w: 1450, h: 52, kind: 'path' },
        { x: 800, y: 600, r: 0, w: 54, h: 1050, kind: 'path' },
        { x: 800, y: 600, r: 120, kind: 'jade' },
        { x: 1280, y: 260, r: 110, kind: 'flower' },
      ],
      obstacles: [
        { x: 750, y: 520, w: 66, h: 66, kind: 'teleport_stele', label: 'Bia Truyền Tống' },
        { x: 260, y: 240, w: 68, h: 68, kind: 'tree' },
        { x: 430, y: 390, w: 64, h: 64, kind: 'tree' },
        { x: 290, y: 830, w: 72, h: 72, kind: 'tree' },
        { x: 580, y: 880, w: 68, h: 68, kind: 'rock' },
        { x: 1060, y: 240, w: 70, h: 70, kind: 'tree' },
        { x: 1180, y: 420, w: 66, h: 66, kind: 'rock' },
        { x: 1080, y: 850, w: 74, h: 74, kind: 'tree' },
        { x: 1320, y: 780, w: 68, h: 68, kind: 'tree' },
        { x: 1150, y: 920, w: 260, h: 150, kind: 'water' },
      ],
      portals: [
        {
          id: 'p_rtm_tk',
          x: 20,
          y: 530,
          w: 65,
          h: 140,
          targetZone: 'thanh_khe',
          targetX: 1120,
          targetY: 480,
          label: '← Về Thôn Thanh Khê',
        },
        {
          id: 'p_rtm_bnt',
          x: 1530,
          y: 530,
          w: 70,
          h: 140,
          targetZone: 'bach_ngoc_thanh',
          targetX: 115,
          targetY: 480,
          label: 'Sang Thương Thành →',
        },
        {
          id: 'p_rtm_tvt',
          x: 730,
          y: 20,
          w: 140,
          h: 65,
          targetZone: 'thanh_van_tong',
          targetX: 700,
          targetY: 850,
          label: '↑ Lên Thanh Vân Tông',
        },
      ],
      npcs: [
        {
          id: 'npc_liep_ho',
          name: 'Liệp Hộ Trương Tam',
          title: 'Thợ Săn Rừng Sâu',
          x: 680,
          y: 660,
          robeColor: '#92400E',
          hairColor: '#18181B',
          greeting: 'Cẩn thận đấy đạo hữu! Phía đông bắc rừng có Thanh Mộc Yêu Linh trấn giữ, còn bầy Hắc Lang thì lảng vảng khắp lối mòn.',
          choices: [
            {
              label: 'Đa tạ nhắc nhở, ta nhận lời săn bầy sói (+1 Nhân duyên)',
              nhanDuyenDelta: 1,
              reply: 'Rất sảng khoái! Hạ 4 con Hắc Lang Yêu rồi quay lại gặp ta.',
              action: 'accept_quest',
              questId: 'q_side_liep_ho',
            },
            {
              label: 'Trị thương nhẹ bằng thảo dược của ông',
              reply: 'Uống ngụm nước suối sắc thảo mộc này cho lại sức đi.',
              action: 'heal',
            },
            {
              label: 'Tạm biệt',
              reply: 'Bảo trọng nhé!',
              action: 'close',
            },
          ],
        },
      ],
      enemies: [
        createEnemyTemplate('linh_thu_tinh', 260, 480, 1),
        createEnemyTemplate('linh_thu_tinh', 360, 720, 2),
        createEnemyTemplate('linh_thu_tinh', 510, 310, 3),
        createEnemyTemplate('hac_lang_yeu', 960, 440, 4),
        createEnemyTemplate('hac_lang_yeu', 1120, 680, 5),
        createEnemyTemplate('hac_lang_yeu', 640, 960, 6),
        createEnemyTemplate('hac_lang_yeu', 980, 220, 7),
        createEnemyTemplate('moc_yeu_vuong', 1360, 260, 8),
      ],
      resources: [
        { uid: 'rtm_h1', itemId: 'tu_linh_thao', name: 'Tụ Linh Thảo', kind: 'herb', x: 220, y: 360, collected: false, respawnTimer: 0, color: '#2DD4BF' },
        { uid: 'rtm_h2', itemId: 'tu_linh_thao', name: 'Tụ Linh Thảo', kind: 'herb', x: 520, y: 800, collected: false, respawnTimer: 0, color: '#2DD4BF' },
        { uid: 'rtm_h3', itemId: 'tu_linh_thao', name: 'Tụ Linh Thảo', kind: 'herb', x: 1020, y: 690, collected: false, respawnTimer: 0, color: '#2DD4BF' },
        { uid: 'rtm_h4', itemId: 'huyet_ngoc_thao', name: 'Huyết Ngọc Thảo', kind: 'herb', x: 1410, y: 170, collected: false, respawnTimer: 0, color: '#F43F5E' },
        { uid: 'rtm_h5', itemId: 'huyet_ngoc_thao', name: 'Huyết Ngọc Thảo', kind: 'herb', x: 1270, y: 350, collected: false, respawnTimer: 0, color: '#F43F5E' },
        { uid: 'rtm_o1', itemId: 'huyen_thiet_khoang', name: 'Huyền Thiết Khoáng', kind: 'ore', x: 1210, y: 470, collected: false, respawnTimer: 0, color: '#94A3B8' },
        { uid: 'rtm_o2', itemId: 'huyen_thiet_khoang', name: 'Huyền Thiết Khoáng', kind: 'ore', x: 630, y: 920, collected: false, respawnTimer: 0, color: '#94A3B8' },
      ],
      drops: [],
      projectiles: [],
    };
  }

  if (zoneId === 'bach_ngoc_thanh') {
    return {
      id: 'bach_ngoc_thanh',
      name: 'Thương Thành Bạch Ngọc',
      subtitle: 'Phồn hoa đô hội bậc nhất vùng biên',
      dangerLabel: 'An Toàn · Giao Thương',
      dangerLevel: 0,
      width: 1320,
      height: 940,
      groundColor: '#252B33',
      accentColor: '#F59E0B',
      qiBonus: 1.05,
      isSafe: true,
      decorPatches: [
        { x: 660, y: 480, r: 220, kind: 'plaza' },
        { x: 400, y: 480, r: 0, w: 800, h: 62, kind: 'path' },
      ],
      obstacles: [
        { x: 260, y: 140, w: 180, h: 120, kind: 'house', label: 'Vạn Bảo Các' },
        { x: 840, y: 140, w: 180, h: 120, kind: 'house', label: 'Thiên Hương Đan Phòng' },
        { x: 880, y: 660, w: 160, h: 110, kind: 'house', label: 'Thương Hội Họ Lưu' },
        { x: 630, y: 430, w: 72, h: 72, kind: 'teleport_stele', label: 'Bia Truyền Tống' },
        { x: 960, y: 330, w: 62, h: 62, kind: 'alchemy_furnace', label: 'Lò Luyện Đan' },
        { x: 180, y: 740, w: 60, h: 60, kind: 'tree' },
        { x: 1140, y: 220, w: 60, h: 60, kind: 'tree' },
      ],
      portals: [
        {
          id: 'p_bnt_rtm',
          x: 20,
          y: 410,
          w: 65,
          h: 140,
          targetZone: 'rung_thanh_moc',
          targetX: 1445,
          targetY: 590,
          label: '← Ra Rừng Thanh Mộc',
        },
      ],
      npcs: [
        {
          id: 'npc_bao_cac',
          name: 'Chủ Tiệm Bảo Các',
          title: 'Vạn Bảo Các',
          x: 350,
          y: 300,
          robeColor: '#B45309',
          hairColor: '#18181B',
          greeting: 'Khách quý quang lâm! Vạn Bảo Các đủ cả linh kiếm, hộ giáp, đan dược thượng hạng.',
          isMerchant: true,
          shopItems: [
            'hoi_huyet_dan',
            'hoi_linh_dan',
            'tu_linh_dan',
            'truc_co_dan',
            'thanh_van_kiem',
            'han_bang_kiem',
            'thanh_van_bao',
            'kim_ty_giap',
            'ngoc_boi_gia_truyen',
          ],
          choices: [
            {
              label: 'Mở quầy giao dịch Bảo Các (+1 Nhân duyên)',
              nhanDuyenDelta: 1,
              reply: 'Mời đạo hữu chọn lựa bảo vật ưng ý.',
              action: 'open_shop',
            },
            {
              label: 'Xem hàng thôi, ta đi ngay',
              reply: 'Lúc nào cần bảo khí cứ ghé Vạn Bảo Các!',
              action: 'close',
            },
          ],
        },
        {
          id: 'npc_luyen_dan_su',
          name: 'Luyện Đan Sư Trần',
          title: 'Đan Đạo Đại Sư',
          x: 910,
          y: 310,
          robeColor: '#581C87',
          hairColor: '#CBD5E1',
          greeting: 'Luyện đan chú trọng hỏa hầu và tâm tĩnh. Đạo hữu muốn tự tay khai lò hay giúp ta tìm Tụ Linh Thảo?',
          isAlchemist: true,
          choices: [
            {
              label: 'Khai lò Luyện Đan',
              reply: 'Lò đan đã đạt nhiệt độ chuẩn, mời đạo hữu bỏ linh thảo vào!',
              action: 'open_alchemy',
            },
            {
              label: 'Nhận / Trả nhiệm vụ tìm Tụ Linh Thảo',
              reply: 'Tụ Linh Thảo mọc nhiều ở Rừng Thanh Mộc phía tây thành.',
              action: 'accept_quest',
              questId: 'q_side_luyen_dan',
            },
            {
              label: 'Thỉnh giáo đan đạo (+2 Nhân duyên)',
              nhanDuyenDelta: 2,
              reply: 'Học hỏi cao và tâm cảnh bình hòa sẽ tăng tỷ lệ ra đan dược thành công đấy.',
              action: 'close',
            },
          ],
        },
        {
          id: 'npc_thuong_nhan_luu',
          name: 'Thương Nhân Lưu',
          title: 'Đoàn Buôn Bạch Ngọc',
          x: 830,
          y: 710,
          robeColor: '#1E293B',
          hairColor: '#6B4423',
          greeting: 'Đoàn xe hàng của chúng tôi mới qua Rừng Thanh Mộc, may mà có các tu sĩ trẻ bảo vệ.',
          choices: [
            {
              label: 'Báo cáo tiến độ nhiệm vụ thương lộ',
              reply: 'Đa tạ thiếu hiệp đã dẹp loạn giúp thương hội!',
              action: 'turn_in_quest',
            },
            {
              label: 'Hỏi thăm tin tức các vùng đất',
              reply: 'Phía bắc Rừng Thanh Mộc là đường núi lên Thanh Vân Tông, linh khí trên đó cực kỳ dồi dào.',
              action: 'close',
            },
          ],
        },
      ],
      enemies: [],
      resources: [],
      drops: [],
      projectiles: [],
    };
  }

  // thanh_van_tong
  return {
    id: 'thanh_van_tong',
    name: 'Thanh Vân Tông',
    subtitle: 'Tiên tông mây phủ · Linh Tuyền hội tụ',
    dangerLabel: 'Thánh Địa · Linh Khí +45%',
    dangerLevel: 1,
    width: 1400,
    height: 1000,
    groundColor: '#152F33',
    accentColor: '#2DD4BF',
    qiBonus: 1.45,
    isSafe: false,
    decorPatches: [
      { x: 700, y: 420, r: 210, kind: 'plaza' },
      { x: 700, y: 650, r: 0, w: 72, h: 460, kind: 'path' },
      { x: 320, y: 430, r: 120, kind: 'jade' },
    ],
    obstacles: [
      { x: 580, y: 120, w: 240, h: 130, kind: 'house', label: 'Thanh Vân Đại Điện' },
      { x: 260, y: 370, w: 120, h: 120, kind: 'spring', label: 'Thái Cổ Linh Tuyền (+Tu Vi)' },
      { x: 668, y: 540, w: 66, h: 66, kind: 'teleport_stele', label: 'Bia Truyền Tống' },
      { x: 180, y: 190, w: 68, h: 68, kind: 'tree' },
      { x: 1120, y: 190, w: 68, h: 68, kind: 'tree' },
      { x: 1080, y: 740, w: 64, h: 64, kind: 'rock' },
      { x: 230, y: 760, w: 64, h: 64, kind: 'tree' },
    ],
    portals: [
      {
        id: 'p_tvt_rtm',
        x: 630,
        y: 915,
        w: 140,
        h: 65,
        targetZone: 'rung_thanh_moc',
        targetX: 800,
        targetY: 120,
        label: '↓ Xuống Rừng Thanh Mộc',
      },
    ],
    npcs: [
      {
        id: 'npc_chuong_mon',
        name: 'Chưởng Môn Thanh Vân',
        title: 'Chưởng Môn Nhân',
        x: 700,
        y: 295,
        robeColor: '#E2E8F0',
        hairColor: '#CBD5E1',
        greeting: 'Đỉnh Thanh Vân quanh năm mây phủ, rất hợp cho việc ngồi thiền tụ linh. Đạo hữu tu hành đến đâu rồi?',
        choices: [
          {
            label: 'Hành lễ thỉnh an & Báo cáo nhiệm vụ (+2 Nhân duyên)',
            nhanDuyenDelta: 2,
            reply: 'Đạo tâm kiên định, tiền đồ vô lượng!',
            action: 'turn_in_quest',
          },
          {
            label: 'Thỉnh giáo về Thái Cổ Linh Tuyền',
            reply: 'Ngồi thiền cạnh Linh Tuyền phía tây quảng trường sẽ giúp hấp thụ linh khí nhanh hơn hẳn.',
            action: 'close',
          },
        ],
      },
      {
        id: 'npc_su_huynh',
        name: 'Sư Huynh Triệu Vũ',
        title: 'Quản Lý Luận Võ Đài',
        x: 1040,
        y: 440,
        robeColor: '#0F766E',
        hairColor: '#1E3A5F',
        greeting: 'Khôi lỗi ở Luận Võ Đài phía đông rất thích hợp để thử nghiệm chiêu thức mới mà không sợ nguy hiểm tính mạng.',
        isSparMaster: true,
        choices: [
          {
            label: 'Xin được chữa thương phục hồi linh lực',
            reply: 'Vận chuyển chút thanh linh khí giúp sư đệ/sư muội điều tức ngay.',
            action: 'heal',
          },
          {
            label: 'Khiêu chiến Khôi Lỗi Luận Võ ngay phía sau',
            reply: 'Khôi Lỗi luôn sẵn sàng tiếp chiêu ở bãi đá phía đông!',
            action: 'close',
          },
        ],
      },
    ],
    enemies: [
      createEnemyTemplate('de_tu_luan_vo', 1120, 560, 1),
      createEnemyTemplate('de_tu_luan_vo', 1200, 390, 2),
    ],
    resources: [
      { uid: 'tvt_h1', itemId: 'tu_linh_thao', name: 'Tụ Linh Thảo', kind: 'herb', x: 240, y: 540, collected: false, respawnTimer: 0, color: '#2DD4BF' },
      { uid: 'tvt_h2', itemId: 'huyet_ngoc_thao', name: 'Huyết Ngọc Thảo', kind: 'herb', x: 420, y: 240, collected: false, respawnTimer: 0, color: '#F43F5E' },
    ],
    drops: [],
    projectiles: [],
  };
}
