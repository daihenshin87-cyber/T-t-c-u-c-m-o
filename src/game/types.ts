export type ScreenState = 'MENU' | 'CREATE_CHAR' | 'PLAYING';

export type Gender = 'nam' | 'nu';

export type FontSizeSetting = 'nho' | 'vua' | 'lon';
export type TouchControlMode = 'auto' | 'luon_hien' | 'an';

export interface GameSettings {
  soundEnabled: boolean;
  volume: number;
  fontSize: FontSizeSetting;
  touchMode: TouchControlMode;
}

export interface Appearance {
  gender: Gender;
  hairStyle: number; // 0..4
  hairColor: string;
  robeColor: string;
}

export type RarityTier = 'pham' | 'linh' | 'dia' | 'thien' | 'tien';

export interface StatModifiers {
  hpMax?: number;
  mpMax?: number;
  atk?: number;
  def?: number;
  spd?: number;
  ngoTinh?: number;
  mayMan?: number;
  hocHoi?: number;
  nhanDuyen?: number;
  satKhi?: number;
  cultivationMult?: number;
  breakthroughBonus?: number;
  lifespanBonus?: number;
  critBonus?: number;
  lifeSteal?: number;
  swordDmgBonus?: number;
}

export interface SpiritRoot {
  id: string;
  name: string;
  rarity: RarityTier;
  rarityLabel: string;
  description: string;
  modifiers: StatModifiers;
}

export type TalentCategory = 'tot' | 'xau' | 'dac_biet';

export interface Talent {
  id: string;
  name: string;
  category: TalentCategory;
  categoryLabel: string;
  description: string;
  modifiers: StatModifiers;
}

export type ZoneId = 'thanh_khe' | 'rung_thanh_moc' | 'bach_ngoc_thanh' | 'thanh_van_tong';

export interface Origin {
  id: string;
  name: string;
  description: string;
  startZone: ZoneId;
  startGold: number;
  startItems: { itemId: string; qty: number }[];
  startTechniqueId?: string;
  startQuestId: string;
  modifiers: StatModifiers;
}

export interface Realm {
  id: number;
  name: string;
  tuViRequired: number;
  hpBonus: number;
  mpBonus: number;
  atkBonus: number;
  defBonus: number;
  spdBonus: number;
  lifespanGain: number;
  baseBreakRate: number;
}

export type ItemType = 'consumable' | 'weapon' | 'armor' | 'treasure' | 'material' | 'pill_boost';

export interface GameItem {
  id: string;
  name: string;
  type: ItemType;
  rarity: RarityTier;
  description: string;
  price: number;
  hpRestore?: number;
  mpRestore?: number;
  tuViGain?: number;
  breakBonus?: number;
  atkBonus?: number;
  defBonus?: number;
  spdBonus?: number;
  hpBonus?: number;
  mpBonus?: number;
  color: string;
}

export interface InventorySlot {
  itemId: string;
  qty: number;
}

export interface Technique {
  id: string;
  name: string;
  description: string;
  cultivationBonus: number;
  atkBonus: number;
  defBonus: number;
  mpCost: number;
  cooldown: number;
  skillType: 'passive' | 'kiem_khi' | 'chan_nhac' | 'phi_kiem';
}

export interface QuestObjective {
  type: 'kill' | 'collect' | 'talk' | 'visit' | 'breakthrough';
  targetId: string;
  targetName: string;
  required: number;
}

export interface QuestDef {
  id: string;
  title: string;
  isMain: boolean;
  zoneId: ZoneId;
  giverNpcId?: string;
  description: string;
  objective: QuestObjective;
  rewardGold: number;
  rewardTuVi: number;
  rewardItems?: { itemId: string; qty: number }[];
  nextQuestId?: string;
}

export interface ActiveQuest {
  questId: string;
  progress: number;
  completed: boolean;
  turnedIn: boolean;
}

export interface AlchemyRecipe {
  id: string;
  resultItemId: string;
  name: string;
  description: string;
  materials: { itemId: string; qty: number }[];
  goldCost: number;
  baseSuccess: number;
}

export interface PlayerData {
  name: string;
  appearance: Appearance;
  spiritRoot: SpiritRoot;
  talents: Talent[];
  origin: Origin;
  realmIndex: number;
  tuVi: number;
  age: number;
  lifespan: number;
  hp: number;
  mp: number;
  gold: number; // Linh thạch
  ngoTinh: number;
  mayMan: number;
  hocHoi: number;
  nhanDuyen: number;
  satKhi: number;
  equippedWeaponId: string | null;
  equippedArmorId: string | null;
  equippedTreasureId: string | null;
  activeCultivationTechId: string;
  knownTechniques: string[];
  inventory: InventorySlot[];
  quests: ActiveQuest[];
  discoveredZones: ZoneId[];
  currentZone: ZoneId;
  x: number;
  y: number;
  facingX: number;
  facingY: number;
}

export interface ComputedStats {
  hpMax: number;
  mpMax: number;
  atk: number;
  def: number;
  spd: number;
  ngoTinh: number;
  mayMan: number;
  hocHoi: number;
  nhanDuyen: number;
  satKhi: number;
  cultivationMult: number;
  breakthroughBonus: number;
  critChance: number;
  lifeSteal: number;
  swordDmgBonus: number;
}

export interface DialogueChoice {
  label: string;
  nhanDuyenDelta?: number;
  satKhiDelta?: number;
  reply: string;
  action?: 'open_shop' | 'open_alchemy' | 'accept_quest' | 'turn_in_quest' | 'spar' | 'heal' | 'close';
  questId?: string;
}

export interface NpcEntity {
  id: string;
  name: string;
  title: string;
  x: number;
  y: number;
  robeColor: string;
  hairColor: string;
  greeting: string;
  isMerchant?: boolean;
  isAlchemist?: boolean;
  isSparMaster?: boolean;
  shopItems?: string[];
  choices: DialogueChoice[];
}

export interface EnemyEntity {
  uid: string;
  templateId: string;
  name: string;
  level: number;
  isBoss?: boolean;
  x: number;
  y: number;
  spawnX: number;
  spawnY: number;
  radius: number;
  hp: number;
  hpMax: number;
  atk: number;
  def: number;
  spd: number;
  tuViDrop: number;
  goldDrop: number;
  drops: { itemId: string; chance: number }[];
  color: string;
  shape: 'rat' | 'wolf' | 'treant' | 'disciple';
  state: 'idle' | 'chase' | 'windup' | 'cooldown';
  stateTimer: number;
  hitFlash: number;
  respawnTimer: number;
  dead: boolean;
  vx: number;
  vy: number;
}

export interface ResourceNode {
  uid: string;
  itemId: string;
  name: string;
  kind: 'herb' | 'ore';
  x: number;
  y: number;
  collected: boolean;
  respawnTimer: number;
  color: string;
}

export interface PortalZone {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  targetZone: ZoneId;
  targetX: number;
  targetY: number;
  label: string;
}

export interface Obstacle {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'tree' | 'rock' | 'house' | 'water' | 'wall' | 'spring' | 'alchemy_furnace' | 'teleport_stele';
  label?: string;
  color?: string;
}

export interface GroundDrop {
  uid: string;
  x: number;
  y: number;
  itemId?: string;
  gold?: number;
  label: string;
  color: string;
  life: number;
}

export interface Projectile {
  uid: string;
  fromPlayer: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  color: string;
  life: number;
  pierce: number;
  hitUids: string[];
  kind: 'slash' | 'sword_wave' | 'homing' | 'enemy_bolt';
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  big?: boolean;
}

export interface ZoneRuntime {
  id: ZoneId;
  name: string;
  subtitle: string;
  dangerLabel: string;
  dangerLevel: number;
  width: number;
  height: number;
  groundColor: string;
  accentColor: string;
  qiBonus: number;
  isSafe: boolean;
  obstacles: Obstacle[];
  portals: PortalZone[];
  npcs: NpcEntity[];
  enemies: EnemyEntity[];
  resources: ResourceNode[];
  drops: GroundDrop[];
  projectiles: Projectile[];
  decorPatches: { x: number; y: number; r: number; kind: 'path' | 'flower' | 'jade' | 'plaza'; w?: number; h?: number }[];
}

export interface ZoneMapMeta {
  id: ZoneId;
  name: string;
  dangerLabel: string;
  resourcesText: string;
  description: string;
  mapX: number; // % on world map
  mapY: number; // % on world map
  connections: ZoneId[];
  defaultSpawn: { x: number; y: number };
}
