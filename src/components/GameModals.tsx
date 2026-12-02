import React, { useState } from 'react';
import {
  ALCHEMY_RECIPES,
  ITEMS,
  QUESTS,
  REALMS,
  TECHNIQUES,
  WORLD_ZONES_META,
} from '../game/data';
import { audio, computeStats, getItemQty } from '../game/systems';
import {
  DialogueChoice,
  GameSettings,
  NpcEntity,
  PlayerData,
  TalentCategory,
  ZoneId,
} from '../game/types';
import { SettingsModal } from './MenuAndCreation';

const TALENT_STYLES: Record<TalentCategory, string> = {
  tot: 'text-[#34D399] border-[#10B981]/35 bg-[#064E3B]/30',
  xau: 'text-[#F87171] border-[#EF4444]/35 bg-[#7F1D1D]/25',
  dac_biet: 'text-[#FBBF24] border-[#F59E0B]/45 bg-[#78350F]/30',
};

// ==========================================
// 1. CHARACTER STATS SHEET (C)
// ==========================================
export const CharacterStatsModal: React.FC<{
  player: PlayerData;
  onSelectTech: (techId: string) => void;
  onOpenBreakthrough: () => void;
  onClose: () => void;
}> = ({ player, onSelectTech, onOpenBreakthrough, onClose }) => {
  const stats = computeStats(player);
  const realm = REALMS[player.realmIndex] || REALMS[0];
  const nextRealm = REALMS[player.realmIndex + 1];
  const canBreak = !!nextRealm && player.tuVi >= realm.tuViRequired;

  const passiveTechs = player.knownTechniques
    .map((id) => TECHNIQUES[id])
    .filter((t) => t && t.skillType === 'passive');

  return (
    <div className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl bg-[#0D2120] border border-[#D4AF37]/40 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between bg-[#0A1918]">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#FDE68A]">
              {player.name}
            </h2>
            <p className="text-xs text-[#5EEAD4]">
              {realm.name} · Xuất thân: {player.origin.name} · Thọ nguyên:{' '}
              <span className="font-mono-num">{player.age}/{player.lifespan}</span> năm
            </p>
          </div>
          <button
            onClick={() => {
              audio.click();
              onClose();
            }}
            className="min-h-[40px] min-w-[40px] px-3 rounded-xl bg-[#163130] hover:bg-[#1E4442] text-[#E2E8F0] text-sm font-semibold cursor-pointer"
          >
            Đóng
          </button>
        </div>

        <div className="flex-1 overflow-y-auto xianxia-scroll p-5 space-y-5 text-sm">
          {/* Tu Vi Progress */}
          <div className="rounded-xl bg-[#0A1817] border border-white/10 p-4">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="font-semibold text-[#FDE68A]">Tiến Độ Tu Vi</span>
              <span className="font-mono-num text-xs text-[#5EEAD4]">
                {Math.floor(player.tuVi)} / {realm.tuViRequired}
              </span>
            </div>
            <div className="w-full h-3 rounded-full bg-[#132928] overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#0D9488] to-[#FBBF24] transition-all"
                style={{ width: `${Math.min(100, (player.tuVi / realm.tuViRequired) * 100)}%` }}
              />
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-[#CBD5E1]">
                Tốc độ hấp thụ: <strong className="text-[#5EEAD4]">{Math.round(stats.cultivationMult * 100)}%</strong>
                {nextRealm ? ` · Đột phá tiếp: ${nextRealm.name}` : ' · Đã đạt đỉnh cao hiện tại'}
              </span>
              {canBreak && (
                <button
                  onClick={() => {
                    audio.click();
                    onClose();
                    onOpenBreakthrough();
                  }}
                  className="min-h-[38px] px-4 rounded-lg bg-[#D97706] hover:bg-[#F59E0B] text-[#091514] font-bold text-xs cursor-pointer"
                >
                  Đột Phá Ngay
                </button>
              )}
            </div>
          </div>

          {/* Core Stats & Hidden Stats */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-xl bg-[#0A1817] border border-white/10 p-4 space-y-2">
              <h3 className="font-semibold text-[#FDE68A] mb-2">Chỉ Số Chiến Đấu</h3>
              <StatRow label="Khí Huyết" value={`${Math.ceil(player.hp)} / ${stats.hpMax}`} />
              <StatRow label="Linh Lực" value={`${Math.ceil(player.mp)} / ${stats.mpMax}`} />
              <StatRow label="Công Kích" value={`${stats.atk}`} />
              <StatRow label="Phòng Thủ" value={`${stats.def}`} />
              <StatRow label="Tốc Độ" value={`${stats.spd}`} />
              <StatRow label="Tỉ Lệ Bạo Kích" value={`${Math.round(stats.critChance * 100)}%`} />
            </div>

            <div className="rounded-xl bg-[#0A1817] border border-white/10 p-4 space-y-2">
              <h3 className="font-semibold text-[#FDE68A] mb-2">Tư Chất & Nhân Sinh</h3>
              <StatRow label="Ngộ Tính" value={`${stats.ngoTinh}`} />
              <StatRow label="May Mắn" value={`${stats.mayMan}`} />
              <StatRow label="Học Hỏi" value={`${stats.hocHoi}`} />
              <StatRow label="Nhân Duyên" value={`${stats.nhanDuyen}`} />
              <StatRow label="Sát Khí" value={`${stats.satKhi}`} />
              <StatRow label="Linh Thạch" value={`${player.gold}`} accent />
            </div>
          </div>

          {/* Spirit Root & Talents */}
          <div className="rounded-xl bg-[#0A1817] border border-white/10 p-4 space-y-3">
            <div>
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-[#FDE68A]">Căn Cốt: {player.spiritRoot.name}</h3>
                <span className="text-xs text-[#5EEAD4]">{player.spiritRoot.rarityLabel}</span>
              </div>
              <p className="text-xs text-[#CBD5E1] mt-1">{player.spiritRoot.description}</p>
            </div>
            <div className="pt-2 border-t border-white/10">
              <h3 className="font-semibold text-[#FDE68A] mb-2">Thiên Phú Mệnh Số</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {player.talents.map((t) => (
                  <div key={t.id} className={`rounded-lg border p-2.5 ${TALENT_STYLES[t.category]}`}>
                    <div className="flex justify-between items-center text-xs font-bold mb-0.5">
                      <span>{t.name}</span>
                      <span>{t.categoryLabel}</span>
                    </div>
                    <p className="text-xs text-[#E2E8F0]">{t.description}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Cultivation Techniques */}
          <div className="rounded-xl bg-[#0A1817] border border-white/10 p-4">
            <h3 className="font-semibold text-[#FDE68A] mb-2">Công Pháp Đang Tu Luyện</h3>
            <div className="space-y-2">
              {passiveTechs.map((tech) => {
                const active = player.activeCultivationTechId === tech.id;
                return (
                  <div
                    key={tech.id}
                    className={`rounded-lg border p-3 flex items-center justify-between gap-3 ${
                      active
                        ? 'bg-[#0F766E]/25 border-[#5EEAD4]/50'
                        : 'bg-[#102322] border-white/10'
                    }`}
                  >
                    <div>
                      <p className="font-semibold text-[#F8FAFC]">{tech.name}</p>
                      <p className="text-xs text-[#CBD5E1]">{tech.description}</p>
                    </div>
                    <button
                      disabled={active}
                      onClick={() => {
                        audio.click();
                        onSelectTech(tech.id);
                      }}
                      className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold shrink-0 ${
                        active
                          ? 'bg-[#0F766E] text-white'
                          : 'bg-[#183836] hover:bg-[#224E4B] text-[#5EEAD4] cursor-pointer'
                      }`}
                    >
                      {active ? 'Đang Vận' : 'Chuyển Tu'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const StatRow: React.FC<{ label: string; value: string; accent?: boolean }> = ({
  label,
  value,
  accent,
}) => (
  <div className="flex items-center justify-between text-xs sm:text-sm border-b border-white/5 pb-1">
    <span className="text-[#94A3B8]">{label}</span>
    <span className={`font-mono-num font-semibold ${accent ? 'text-[#FDE68A]' : 'text-[#F8FAFC]'}`}>
      {value}
    </span>
  </div>
);

// ==========================================
// 2. INVENTORY, EQUIPMENT, ALCHEMY & QUESTS (I)
// ==========================================
export const InventoryAndAlchemyModal: React.FC<{
  player: PlayerData;
  initialTab?: 'bag' | 'alchemy' | 'quests';
  onUseOrEquip: (itemId: string) => void;
  onUnequip: (slot: 'weapon' | 'armor' | 'treasure') => void;
  onCraftPill: (recipeId: string) => string;
  onClose: () => void;
}> = ({ player, initialTab = 'bag', onUseOrEquip, onUnequip, onCraftPill, onClose }) => {
  const [tab, setTab] = useState<'bag' | 'alchemy' | 'quests'>(initialTab);
  const [craftMessage, setCraftMessage] = useState<string | null>(null);

  return (
    <div className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl bg-[#0D2120] border border-[#D4AF37]/40 overflow-hidden">
        <div className="px-4 sm:px-5 py-3 border-b border-white/10 flex flex-wrap items-center justify-between gap-2 bg-[#0A1918]">
          <div className="flex items-center gap-1.5">
            {(
              [
                { id: 'bag', label: 'Túi Đồ & Trang Bị' },
                { id: 'alchemy', label: 'Luyện Đan' },
                { id: 'quests', label: 'Nhiệm Vụ' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                onClick={() => {
                  audio.click();
                  setTab(t.id);
                }}
                className={`min-h-[38px] px-3 rounded-lg text-xs sm:text-sm font-semibold cursor-pointer ${
                  tab === t.id
                    ? 'bg-[#0F766E] text-white'
                    : 'bg-[#132928] text-[#CBD5E1] hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3">
            <span className="font-mono-num text-xs sm:text-sm font-semibold text-[#FDE68A]">
              {player.gold} Linh thạch
            </span>
            <button
              onClick={() => {
                audio.click();
                onClose();
              }}
              className="min-h-[38px] px-3 rounded-lg bg-[#163130] text-[#E2E8F0] text-xs sm:text-sm font-semibold cursor-pointer"
            >
              Đóng
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto xianxia-scroll p-4 sm:p-5 space-y-4 text-sm">
          {tab === 'bag' && (
            <>
              {/* Equipped Slots */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {(
                  [
                    { key: 'weapon', label: 'Vũ Khí', id: player.equippedWeaponId },
                    { key: 'armor', label: 'Y Phục', id: player.equippedArmorId },
                    { key: 'treasure', label: 'Pháp Bảo', id: player.equippedTreasureId },
                  ] as const
                ).map((eq) => {
                  const def = eq.id ? ITEMS[eq.id] : null;
                  return (
                    <div key={eq.key} className="rounded-xl bg-[#0A1817] border border-[#D4AF37]/25 p-3">
                      <p className="text-xs text-[#94A3B8] mb-1">{eq.label}</p>
                      {def ? (
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-xs text-[#FDE68A] truncate">
                            {def.name}
                          </span>
                          <button
                            onClick={() => onUnequip(eq.key)}
                            className="text-xs text-[#5EEAD4] hover:underline shrink-0 cursor-pointer"
                          >
                            Tháo
                          </button>
                        </div>
                      ) : (
                        <p className="text-xs text-[#64748B]">Trống</p>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Inventory List */}
              {player.inventory.length === 0 ? (
                <div className="rounded-xl bg-[#0A1817] border border-white/10 p-6 text-center text-[#94A3B8]">
                  Túi trữ vật đang trống. Hãy thu hái linh thảo hoặc tiêu diệt yêu thú!
                </div>
              ) : (
                <div className="space-y-2">
                  {player.inventory.map((slot) => {
                    const item = ITEMS[slot.itemId];
                    if (!item) return null;
                    const canAction =
                      item.type === 'consumable' ||
                      item.type === 'weapon' ||
                      item.type === 'armor' ||
                      item.type === 'treasure';
                    return (
                      <div
                        key={slot.itemId}
                        className="rounded-xl bg-[#0A1817] border border-white/10 p-3 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className="inline-block w-3 h-3 rounded-full shrink-0"
                              style={{ backgroundColor: item.color }}
                            />
                            <span className="font-semibold text-[#F8FAFC] truncate">
                              {item.name}
                            </span>
                            <span className="font-mono-num text-xs text-[#5EEAD4]">
                              ×{slot.qty}
                            </span>
                          </div>
                          <p className="text-xs text-[#94A3B8] mt-1">{item.description}</p>
                        </div>

                        {canAction && (
                          <button
                            onClick={() => onUseOrEquip(item.id)}
                            className="min-h-[40px] px-3.5 rounded-lg bg-[#0F766E] hover:bg-[#14B8A6] text-white text-xs font-semibold shrink-0 cursor-pointer"
                          >
                            {item.type === 'consumable' ? 'Dùng' : 'Trang Bị'}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {tab === 'alchemy' && (
            <div className="space-y-3">
              <p className="text-xs text-[#CBD5E1]">
                Kết hợp linh thảo và linh thạch để luyện chế đan dược. Học hỏi và May mắn càng cao, tỉ lệ thành công càng lớn.
              </p>
              {craftMessage && (
                <div className="rounded-xl bg-[#102927] border border-[#5EEAD4]/40 px-4 py-2.5 text-xs sm:text-sm font-medium text-[#FDE68A]">
                  {craftMessage}
                </div>
              )}
              {ALCHEMY_RECIPES.map((rec) => {
                const enoughGold = player.gold >= rec.goldCost;
                const enoughMats = rec.materials.every((m) => getItemQty(player, m.itemId) >= m.qty);
                const canCraft = enoughGold && enoughMats;
                return (
                  <div
                    key={rec.id}
                    className="rounded-xl bg-[#0A1817] border border-white/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <p className="font-semibold text-[#FDE68A]">{rec.name}</p>
                      <p className="text-xs text-[#CBD5E1] mt-0.5">{rec.description}</p>
                      <div className="flex flex-wrap gap-x-3 gap-y-1 mt-1.5 text-xs">
                        {rec.materials.map((m) => {
                          const have = getItemQty(player, m.itemId);
                          return (
                            <span
                              key={m.itemId}
                              className={have >= m.qty ? 'text-[#34D399]' : 'text-[#F87171]'}
                            >
                              {ITEMS[m.itemId]?.name}: {have}/{m.qty}
                            </span>
                          );
                        })}
                        <span className={enoughGold ? 'text-[#FDE68A]' : 'text-[#F87171]'}>
                          Chi phí: {rec.goldCost} Linh thạch
                        </span>
                      </div>
                    </div>
                    <button
                      disabled={!canCraft}
                      onClick={() => {
                        const msg = onCraftPill(rec.id);
                        setCraftMessage(msg);
                      }}
                      className={`min-h-[42px] px-4 rounded-xl text-xs font-semibold shrink-0 ${
                        canCraft
                          ? 'bg-[#D97706] hover:bg-[#F59E0B] text-[#091514] cursor-pointer'
                          : 'bg-[#162726] text-[#64748B] cursor-not-allowed'
                      }`}
                    >
                      Khởi Lò Luyện
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'quests' && (
            <div className="space-y-3">
              {player.quests.length === 0 ? (
                <p className="text-[#94A3B8]">Chưa có nhiệm vụ nào.</p>
              ) : (
                player.quests.map((aq) => {
                  const def = QUESTS[aq.questId];
                  if (!def) return null;
                  return (
                    <div
                      key={aq.questId}
                      className={`rounded-xl border p-4 ${
                        aq.turnedIn
                          ? 'bg-[#091514] border-white/5 opacity-65'
                          : aq.completed
                          ? 'bg-[#0F2C27] border-[#34D399]/45'
                          : 'bg-[#0A1817] border-[#D4AF37]/25'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="font-semibold text-[#FDE68A]">
                          {def.isMain ? '[Chính Tuyến] ' : '[Phụ Tuyến] '}
                          {def.title}
                        </span>
                        <span className="text-xs font-semibold text-[#5EEAD4]">
                          {aq.turnedIn
                            ? 'Đã Hoàn Thành'
                            : aq.completed
                            ? 'Có Thể Trả'
                            : `${aq.progress}/${def.objective.required}`}
                        </span>
                      </div>
                      <p className="text-xs text-[#CBD5E1] mb-2">{def.description}</p>
                      <p className="text-xs text-[#94A3B8]">
                        Mục tiêu: {def.objective.targetName} ({aq.progress}/{def.objective.required}) · Thưởng: {def.rewardGold} Linh thạch, {def.rewardTuVi} Tu vi
                      </p>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ==========================================
// 3. WORLD MAP MODAL (M)
// ==========================================
export const WorldMapModal: React.FC<{
  player: PlayerData;
  onFastTravel: (zoneId: ZoneId) => void;
  onClose: () => void;
}> = ({ player, onFastTravel, onClose }) => {
  const [selectedZone, setSelectedZone] = useState<ZoneId>(player.currentZone);
  const zones = Object.values(WORLD_ZONES_META);
  const selectedMeta = WORLD_ZONES_META[selectedZone];
  const isDiscovered = player.discoveredZones.includes(selectedZone);

  return (
    <div className="fixed inset-0 z-40 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
      <div className="w-full max-w-3xl max-h-[92vh] flex flex-col rounded-2xl bg-[#0D2120] border border-[#D4AF37]/40 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between bg-[#0A1918]">
          <div>
            <h2 className="font-display text-xl font-bold text-[#FDE68A]">Bản Đồ Tu Tiên Giới</h2>
            <p className="text-xs text-[#94A3B8]">
              Vùng chưa đặt chân tới bị che mờ sương mù. Đi bộ qua cổng hoặc truyền tống đến vùng đã mở.
            </p>
          </div>
          <button
            onClick={() => {
              audio.click();
              onClose();
            }}
            className="min-h-[40px] px-3.5 rounded-xl bg-[#163130] text-[#E2E8F0] text-sm font-semibold cursor-pointer"
          >
            Đóng
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto xianxia-scroll">
          {/* Interactive Map Canvas / Diagram */}
          <div className="relative w-full h-64 sm:h-80 rounded-2xl bg-gradient-to-b from-[#0C2524] via-[#102E2C] to-[#081716] border border-[#D4AF37]/30 overflow-hidden">
            {/* SVG Connections */}
            <svg className="absolute inset-0 w-full h-full pointer-events-none">
              {zones.map((z) =>
                z.connections.map((targetId) => {
                  if (z.id > targetId) return null;
                  const target = WORLD_ZONES_META[targetId];
                  const bothKnown =
                    player.discoveredZones.includes(z.id) ||
                    player.discoveredZones.includes(targetId);
                  return (
                    <line
                      key={`${z.id}-${targetId}`}
                      x1={`${z.mapX}%`}
                      y1={`${z.mapY}%`}
                      x2={`${target.mapX}%`}
                      y2={`${target.mapY}%`}
                      stroke={bothKnown ? 'rgba(212, 175, 55, 0.55)' : 'rgba(148, 163, 184, 0.2)'}
                      strokeWidth="2"
                      strokeDasharray={bothKnown ? undefined : '5 5'}
                    />
                  );
                })
              )}
            </svg>

            {/* Zone Nodes */}
            {zones.map((z) => {
              const discovered = player.discoveredZones.includes(z.id);
              const isCurrent = player.currentZone === z.id;
              const isSel = selectedZone === z.id;
              return (
                <button
                  key={z.id}
                  onClick={() => {
                    audio.click();
                    setSelectedZone(z.id);
                  }}
                  style={{ left: `${z.mapX}%`, top: `${z.mapY}%` }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 min-h-[44px] px-3 py-2 rounded-xl border text-center transition-transform cursor-pointer ${
                    isCurrent
                      ? 'bg-[#0F766E] border-[#FDE68A] text-white scale-105 shadow-lg'
                      : discovered
                      ? isSel
                        ? 'bg-[#173A37] border-[#5EEAD4] text-[#F8FAFC]'
                        : 'bg-[#112927]/95 border-[#D4AF37]/40 text-[#E2E8F0]'
                      : 'bg-[#0A1615]/85 border-white/15 text-[#64748B]'
                  }`}
                >
                  <span className="block text-xs sm:text-sm font-bold whitespace-nowrap">
                    {discovered ? z.name : 'Vùng Sương Mù ???'}
                  </span>
                  {isCurrent && (
                    <span className="block text-[10px] text-[#FDE68A]">Vị trí hiện tại</span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Selected Zone Info */}
          <div className="rounded-xl bg-[#0A1817] border border-white/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-lg font-bold text-[#FDE68A]">
                {isDiscovered ? selectedMeta.name : 'Khu Vực Chưa Khám Phá'}
              </h3>
              <p className="text-xs text-[#5EEAD4] mt-0.5">
                {isDiscovered
                  ? `${selectedMeta.dangerLabel} · ${selectedMeta.resourcesText}`
                  : 'Hãy đi theo các lối mòn rìa bản đồ để khám phá vùng đất này.'}
              </p>
              {isDiscovered && (
                <p className="text-xs text-[#CBD5E1] mt-1.5">{selectedMeta.description}</p>
              )}
            </div>

            {isDiscovered && selectedZone !== player.currentZone && (
              <button
                onClick={() => {
                  audio.chime();
                  onFastTravel(selectedZone);
                }}
                className="min-h-[44px] px-4 rounded-xl bg-[#0F766E] hover:bg-[#14B8A6] text-white text-xs sm:text-sm font-semibold shrink-0 cursor-pointer"
              >
                Truyền Tống Tới Đây
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// ==========================================
// 4. NPC DIALOGUE MODAL
// ==========================================
export const NpcDialogueModal: React.FC<{
  npc: NpcEntity;
  replyText: string | null;
  onSelectChoice: (choice: DialogueChoice) => void;
  onClose: () => void;
}> = ({ npc, replyText, onSelectChoice, onClose }) => {
  return (
    <div className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-3 sm:p-5">
      <div className="w-full max-w-xl rounded-2xl bg-[#0D2120]/95 border border-[#D4AF37]/45 p-5 shadow-2xl">
        <div className="flex items-center justify-between mb-2">
          <div>
            <h3 className="font-display text-xl font-bold text-[#FDE68A]">{npc.name}</h3>
            <p className="text-xs text-[#5EEAD4]">{npc.title}</p>
          </div>
          <button
            onClick={() => {
              audio.click();
              onClose();
            }}
            className="min-h-[38px] px-3 rounded-lg bg-[#163130] text-[#CBD5E1] text-xs font-semibold cursor-pointer"
          >
            Rời Đi
          </button>
        </div>

        <p className="text-sm text-[#F8FAFC] leading-relaxed bg-[#091615] border border-white/10 rounded-xl p-3.5 mb-4">
          {replyText || npc.greeting}
        </p>

        {!replyText ? (
          <div className="space-y-2">
            {npc.choices.map((c, idx) => (
              <button
                key={idx}
                onClick={() => {
                  audio.click();
                  onSelectChoice(c);
                }}
                className="w-full min-h-[44px] text-left px-4 py-2.5 rounded-xl bg-[#132C2A] hover:bg-[#1B3E3B] border border-[#D4AF37]/25 text-xs sm:text-sm text-[#F8FAFC] font-medium cursor-pointer"
              >
                {c.label}
              </button>
            ))}
          </div>
        ) : (
          <button
            onClick={() => {
              audio.click();
              onClose();
            }}
            className="w-full min-h-[44px] rounded-xl bg-[#0F766E] hover:bg-[#14B8A6] text-white text-sm font-semibold cursor-pointer"
          >
            Đa Tạ · Kết Thúc
          </button>
        )}
      </div>
    </div>
  );
};

// ==========================================
// 5. SHOP MODAL
// ==========================================
export const ShopModal: React.FC<{
  npc: NpcEntity;
  player: PlayerData;
  onBuy: (itemId: string, price: number) => void;
  onSell: (itemId: string, price: number) => void;
  onClose: () => void;
}> = ({ npc, player, onBuy, onSell, onClose }) => {
  const [tab, setTab] = useState<'buy' | 'sell'>('buy');
  const stats = computeStats(player);
  // Nhan duyen gives up to 15% discount; low nhan duyen / high sat khi increases cost slightly
  const priceFactor = Math.max(0.85, Math.min(1.2, 1 - (stats.nhanDuyen - 10) * 0.01 + stats.satKhi * 0.005));

  return (
    <div className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
      <div className="w-full max-w-xl max-h-[88vh] flex flex-col rounded-2xl bg-[#0D2120] border border-[#D4AF37]/40 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between bg-[#0A1918]">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#FDE68A]">
              {npc.title} · {npc.name}
            </h2>
            <p className="text-xs text-[#5EEAD4]">
              Linh thạch hiện có: <span className="font-mono-num font-bold">{player.gold}</span>
            </p>
          </div>
          <button
            onClick={() => {
              audio.click();
              onClose();
            }}
            className="min-h-[38px] px-3 rounded-lg bg-[#163130] text-[#E2E8F0] text-xs font-semibold cursor-pointer"
          >
            Đóng
          </button>
        </div>

        <div className="px-5 pt-3 flex gap-2">
          <button
            onClick={() => setTab('buy')}
            className={`min-h-[38px] px-4 rounded-lg text-xs font-semibold cursor-pointer ${
              tab === 'buy' ? 'bg-[#0F766E] text-white' : 'bg-[#132928] text-[#CBD5E1]'
            }`}
          >
            Mua Vật Phẩm
          </button>
          <button
            onClick={() => setTab('sell')}
            className={`min-h-[38px] px-4 rounded-lg text-xs font-semibold cursor-pointer ${
              tab === 'sell' ? 'bg-[#0F766E] text-white' : 'bg-[#132928] text-[#CBD5E1]'
            }`}
          >
            Bán Đồ Trong Túi
          </button>
        </div>

        <div className="flex-1 overflow-y-auto xianxia-scroll p-4 sm:p-5 space-y-2.5">
          {tab === 'buy' ? (
            (npc.shopItems || []).map((id) => {
              const item = ITEMS[id];
              if (!item) return null;
              const finalPrice = Math.max(1, Math.round(item.price * priceFactor));
              const canAfford = player.gold >= finalPrice;
              return (
                <div
                  key={id}
                  className="rounded-xl bg-[#0A1817] border border-white/10 p-3 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="font-semibold text-sm text-[#F8FAFC]">{item.name}</p>
                    <p className="text-xs text-[#94A3B8]">{item.description}</p>
                  </div>
                  <button
                    disabled={!canAfford}
                    onClick={() => onBuy(id, finalPrice)}
                    className={`min-h-[40px] px-3.5 rounded-lg text-xs font-semibold shrink-0 font-mono-num ${
                      canAfford
                        ? 'bg-[#D97706] hover:bg-[#F59E0B] text-[#091514] cursor-pointer'
                        : 'bg-[#162726] text-[#64748B] cursor-not-allowed'
                    }`}
                  >
                    {finalPrice} LT
                  </button>
                </div>
              );
            })
          ) : player.inventory.length === 0 ? (
            <p className="text-sm text-[#94A3B8] text-center py-6">Không có vật phẩm để bán.</p>
          ) : (
            player.inventory.map((slot) => {
              const item = ITEMS[slot.itemId];
              if (!item) return null;
              const sellPrice = Math.max(1, Math.floor(item.price * 0.55));
              return (
                <div
                  key={slot.itemId}
                  className="rounded-xl bg-[#0A1817] border border-white/10 p-3 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="font-semibold text-sm text-[#F8FAFC]">
                      {item.name} ×{slot.qty}
                    </p>
                    <p className="text-xs text-[#94A3B8]">{item.description}</p>
                  </div>
                  <button
                    onClick={() => onSell(slot.itemId, sellPrice)}
                    className="min-h-[40px] px-3.5 rounded-lg bg-[#0F766E] hover:bg-[#14B8A6] text-white text-xs font-semibold shrink-0 font-mono-num cursor-pointer"
                  >
                    +{sellPrice} LT
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

// ==========================================
// 6. BREAKTHROUGH MODAL
// ==========================================
export const BreakthroughModal: React.FC<{
  player: PlayerData;
  onAttemptBreakthrough: (usePill: boolean) => string;
  onClose: () => void;
}> = ({ player, onAttemptBreakthrough, onClose }) => {
  const [usePill, setUsePill] = useState(false);
  const [resultMsg, setResultMsg] = useState<string | null>(null);
  const stats = computeStats(player);
  const realm = REALMS[player.realmIndex];
  const nextRealm = REALMS[player.realmIndex + 1];
  const pillCount = getItemQty(player, 'truc_co_dan');

  const rawRate = nextRealm
    ? realm.baseBreakRate +
      stats.breakthroughBonus +
      (stats.ngoTinh - 10) * 0.01 +
      (stats.mayMan - 10) * 0.008 +
      (usePill && pillCount > 0 ? 0.2 : 0)
    : 0;
  const finalRate = Math.max(0.15, Math.min(0.98, rawRate));

  return (
    <div className="fixed inset-0 z-40 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-[#0D2120] border border-[#D4AF37]/50 p-6">
        <h2 className="font-display text-2xl font-bold text-[#FDE68A] mb-2">Đột Phá Cảnh Giới</h2>
        {nextRealm ? (
          <div className="space-y-3 text-sm">
            <p className="text-[#CBD5E1]">
              Cảnh giới hiện tại: <strong className="text-white">{realm.name}</strong> → Tiến giai:{' '}
              <strong className="text-[#5EEAD4]">{nextRealm.name}</strong>
            </p>
            <div className="rounded-xl bg-[#0A1817] border border-white/10 p-3.5 space-y-1.5 text-xs">
              <p className="text-[#34D399]">
                Thành công: Tăng +{nextRealm.lifespanGain} năm thọ nguyên, tăng mạnh Khí huyết, Linh lực, Công, Thủ.
              </p>
              <p className="text-[#F87171]">
                Rủi ro thất bại: Tẩu hỏa nhẹ, mất 35% Tu vi hiện tại và 30% Khí huyết.
              </p>
            </div>

            <div className="flex items-center justify-between rounded-xl bg-[#102624] border border-white/10 p-3">
              <div>
                <p className="text-xs font-semibold text-[#FDE68A]">Dùng Trúc Cơ Đan (+20% tỉ lệ)</p>
                <p className="text-xs text-[#94A3B8]">Đang có: {pillCount} viên</p>
              </div>
              <button
                disabled={pillCount <= 0}
                onClick={() => setUsePill((v) => !v)}
                className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold ${
                  pillCount <= 0
                    ? 'bg-[#172726] text-[#64748B]'
                    : usePill
                    ? 'bg-[#0F766E] text-white cursor-pointer'
                    : 'bg-[#193A37] text-[#CBD5E1] cursor-pointer'
                }`}
              >
                {usePill && pillCount > 0 ? 'Đã Chọn' : 'Sử Dụng'}
              </button>
            </div>

            <p className="text-center font-mono-num text-base font-bold text-[#FDE68A] pt-1">
              Tỉ lệ thành công: {Math.round(finalRate * 100)}%
            </p>

            {resultMsg && (
              <div className="rounded-xl bg-[#091514] border border-[#D4AF37]/40 p-3 text-center font-semibold text-[#FDE68A]">
                {resultMsg}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                onClick={() => {
                  audio.click();
                  onClose();
                }}
                className="min-h-[44px] rounded-xl bg-[#163130] text-[#CBD5E1] font-medium cursor-pointer"
              >
                Đóng
              </button>
              {!resultMsg && (
                <button
                  disabled={player.tuVi < realm.tuViRequired}
                  onClick={() => {
                    const msg = onAttemptBreakthrough(usePill && pillCount > 0);
                    setResultMsg(msg);
                  }}
                  className={`min-h-[44px] rounded-xl font-bold ${
                    player.tuVi >= realm.tuViRequired
                      ? 'bg-[#D97706] hover:bg-[#F59E0B] text-[#091514] cursor-pointer'
                      : 'bg-[#162726] text-[#64748B] cursor-not-allowed'
                  }`}
                >
                  Vận Khí Đột Phá
                </button>
              )}
            </div>
          </div>
        ) : (
          <div>
            <p className="text-sm text-[#5EEAD4] mb-4">
              Đạo hữu đã tu luyện đến đỉnh cao Nguyên Anh Kỳ trong phiên bản hiện tại!
            </p>
            <button
              onClick={onClose}
              className="w-full min-h-[44px] rounded-xl bg-[#0F766E] text-white font-semibold cursor-pointer"
            >
              Đóng
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

// ==========================================
// 7. PAUSE & RECOVERY MODALS
// ==========================================
export const PauseModal: React.FC<{
  settings: GameSettings;
  onUpdateSettings: (s: GameSettings) => void;
  onResume: () => void;
  onSaveManual: () => void;
  onExitToMenu: () => void;
}> = ({ settings, onUpdateSettings, onResume, onSaveManual, onExitToMenu }) => {
  const [showSettings, setShowSettings] = useState(false);
  const [savedToast, setSavedToast] = useState(false);

  if (showSettings) {
    return (
      <SettingsModal
        settings={settings}
        onSave={(s) => {
          onUpdateSettings(s);
          setShowSettings(false);
        }}
        onClose={() => setShowSettings(false)}
      />
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-2xl bg-[#0D2120] border border-[#D4AF37]/40 p-6 text-center space-y-3">
        <h2 className="font-display text-2xl font-bold text-[#FDE68A] mb-2">Tạm Dừng</h2>
        {savedToast && (
          <p className="text-xs text-[#34D399] font-medium">Đã lưu tiến trình tu hành thành công!</p>
        )}
        <button
          onClick={() => {
            audio.click();
            onResume();
          }}
          className="w-full min-h-[46px] rounded-xl bg-[#0F766E] hover:bg-[#14B8A6] text-white font-semibold cursor-pointer"
        >
          Tiếp Tục Tu Hành
        </button>
        <button
          onClick={() => {
            audio.pickup();
            onSaveManual();
            setSavedToast(true);
          }}
          className="w-full min-h-[44px] rounded-xl bg-[#142F2D] hover:bg-[#1B3E3B] text-[#FDE68A] font-medium cursor-pointer"
        >
          Lưu Tiến Trình
        </button>
        <button
          onClick={() => {
            audio.click();
            setShowSettings(true);
          }}
          className="w-full min-h-[44px] rounded-xl bg-[#142F2D] hover:bg-[#1B3E3B] text-[#E2E8F0] font-medium cursor-pointer"
        >
          Cài Đặt
        </button>
        <button
          onClick={() => {
            audio.click();
            onExitToMenu();
          }}
          className="w-full min-h-[44px] rounded-xl bg-[#7F1D1D]/55 hover:bg-[#991B1B]/70 text-[#FECACA] font-medium cursor-pointer"
        >
          Quay Lại Menu Chính
        </button>
      </div>
    </div>
  );
};

export const DefeatModal: React.FC<{
  onRecover: () => void;
}> = ({ onRecover }) => (
  <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
    <div className="w-full max-w-sm rounded-2xl bg-[#160D0D] border border-[#EF4444]/45 p-6 text-center space-y-4">
      <h2 className="font-display text-2xl font-bold text-[#FCA5A5]">Trọng Thương Hôn Mê</h2>
      <p className="text-sm text-[#E2E8F0] leading-relaxed">
        Khí huyết cạn kiệt trước yêu thú, may mắn được đạo hữu qua đường đưa về nơi an toàn tĩnh dưỡng. Tu vi và vật phẩm vẫn được bảo toàn.
      </p>
      <button
        onClick={() => {
          audio.chime();
          onRecover();
        }}
        className="w-full min-h-[48px] rounded-xl bg-[#0F766E] hover:bg-[#14B8A6] text-white font-semibold cursor-pointer"
      >
        Tỉnh Lại & Hồi Phục
      </button>
    </div>
  </div>
);
