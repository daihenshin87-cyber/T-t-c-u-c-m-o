import React, { useEffect, useRef, useState } from 'react';
import {
  HAIR_COLORS,
  HAIR_STYLES,
  RANDOM_NAMES,
  REALMS,
  ROBE_COLORS,
  WORLD_ZONES_META,
} from '../game/data';
import { drawCharacterSprite, renderMenuBackdrop } from '../game/renderer';
import { audio, createInitialPlayer, rollDestiny } from '../game/systems';
import {
  Appearance,
  GameSettings,
  Origin,
  PlayerData,
  RarityTier,
  SpiritRoot,
  Talent,
  TalentCategory,
} from '../game/types';

// ==========================================
// 1. MAIN MENU + SETTINGS + ABOUT
// ==========================================
interface MainMenuProps {
  savedPlayer: PlayerData | null;
  settings: GameSettings;
  onUpdateSettings: (s: GameSettings) => void;
  onNewGame: () => void;
  onContinueGame: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  savedPlayer,
  settings,
  onUpdateSettings,
  onNewGame,
  onContinueGame,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [modal, setModal] = useState<'none' | 'settings' | 'about'>('none');

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const loop = (now: number) => {
      renderMenuBackdrop(ctx, window.innerWidth, window.innerHeight, now * 0.001);
      animId = requestAnimationFrame(loop);
    };
    animId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div className="relative w-full h-full flex items-center justify-center overflow-hidden">
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" />

      <div className="relative z-10 w-full max-w-md mx-4 px-6 py-8 rounded-2xl bg-[#0B1C1B]/82 backdrop-blur-md border border-[#D4AF37]/35 shadow-2xl flex flex-col items-center text-center">
        <p className="text-xs tracking-widest text-[#5EEAD4] font-medium mb-2">
          Tu Tiên Nhập Vai 2D
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#F8F3E6] tracking-tight mb-2">
          Vấn Đạo Trường Sinh
        </h1>
        <p className="text-sm text-[#CBD5E1] leading-relaxed mb-7 max-w-xs">
          Từ phàm nhân bước vào tiên lộ, tụ linh khí, ngộ đại đạo, trừ yêu vệ đạo.
        </p>

        <div className="w-full flex flex-col gap-3">
          <button
            onClick={() => {
              audio.click();
              onNewGame();
            }}
            className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-gradient-to-r from-[#0F766E] to-[#115E59] hover:from-[#14B8A6] hover:to-[#0F766E] text-[#F8FAFC] font-semibold text-base border border-[#5EEAD4]/40 transition-colors cursor-pointer"
          >
            Bắt Đầu Mới
          </button>

          <button
            disabled={!savedPlayer}
            onClick={() => {
              audio.click();
              onContinueGame();
            }}
            className={`w-full min-h-[48px] px-5 py-3 rounded-xl font-semibold text-base border transition-colors ${
              savedPlayer
                ? 'bg-[#142D2B] hover:bg-[#1A3B38] text-[#FDE68A] border-[#D4AF37]/45 cursor-pointer'
                : 'bg-[#0F201F]/60 text-[#64748B] border-[#334155]/40 cursor-not-allowed'
            }`}
          >
            <span>Tiếp Tục</span>
            {savedPlayer && (
              <span className="block text-xs font-normal text-[#CBD5E1] mt-0.5">
                {savedPlayer.name} · {REALMS[savedPlayer.realmIndex]?.name} ·{' '}
                {WORLD_ZONES_META[savedPlayer.currentZone]?.name}
              </span>
            )}
          </button>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <button
              onClick={() => {
                audio.click();
                setModal('settings');
              }}
              className="min-h-[46px] px-4 py-2.5 rounded-xl bg-[#102423] hover:bg-[#173331] text-[#E2E8F0] font-medium text-sm border border-[#D4AF37]/25 transition-colors cursor-pointer"
            >
              Cài Đặt
            </button>
            <button
              onClick={() => {
                audio.click();
                setModal('about');
              }}
              className="min-h-[46px] px-4 py-2.5 rounded-xl bg-[#102423] hover:bg-[#173331] text-[#E2E8F0] font-medium text-sm border border-[#D4AF37]/25 transition-colors cursor-pointer"
            >
              Giới Thiệu
            </button>
          </div>
        </div>
      </div>

      {modal === 'settings' && (
        <SettingsModal
          settings={settings}
          onSave={(next) => {
            onUpdateSettings(next);
            setModal('none');
          }}
          onClose={() => setModal('none')}
        />
      )}

      {modal === 'about' && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg max-h-[88vh] overflow-y-auto xianxia-scroll rounded-2xl bg-[#0D2120] border border-[#D4AF37]/40 p-6 text-left">
            <h2 className="font-display text-2xl font-bold text-[#FDE68A] mb-3">
              Giới Thiệu Thế Giới Tu Tiên
            </h2>
            <div className="space-y-3 text-sm text-[#E2E8F0] leading-relaxed">
              <p>
                <strong className="text-[#5EEAD4]">Vấn Đạo Trường Sinh</strong> là trò chơi nhập vai hành động 2D góc nhìn từ trên xuống. Bạn khởi đầu bằng việc định hình ngoại hình và khai mở Mệnh Cách gồm Căn Cốt, Thiên Phú và Xuất Thân.
              </p>
              <div className="pt-2 border-t border-white/10">
                <p className="font-semibold text-[#FDE68A] mb-1">Điều khiển trên Máy Tính (PC):</p>
                <p className="text-[#CBD5E1]">
                  WASD hoặc Phím mũi tên: Di chuyển · Space / J: Đánh thường · Shift / K: Né tránh · 1, 2, 3: Chiêu thức · E / F: Trò chuyện & Nhặt · T: Ngồi thiền · Q: Uống thuốc · M: Bản đồ · C: Chỉ số · I: Túi đồ · Esc: Tạm dừng.
                </p>
              </div>
              <div className="pt-2 border-t border-white/10">
                <p className="font-semibold text-[#FDE68A] mb-1">Điều khiển trên Điện Thoại:</p>
                <p className="text-[#CBD5E1]">
                  Dùng cần analog ảo bên trái để di chuyển, các nút bên phải để đánh, tung chiêu, né tránh, dùng đan dược và tương tác với NPC hoặc thảo dược.
                </p>
              </div>
              <div className="pt-2 border-t border-white/10">
                <p className="font-semibold text-[#FDE68A] mb-1">Cảnh Giới Tu Luyện:</p>
                <p className="text-[#CBD5E1]">
                  Phàm Nhân → Luyện Khí (Sơ / Trung / Hậu kỳ) → Trúc Cơ (Sơ / Trung) → Kim Đan → Nguyên Anh. Ngồi thiền tụ linh khí để tăng Tu Vi, đủ Tu Vi có thể Đột Phá để tăng thọ nguyên và thực lực.
                </p>
              </div>
            </div>
            <button
              onClick={() => {
                audio.click();
                setModal('none');
              }}
              className="mt-5 w-full min-h-[44px] rounded-xl bg-[#0F766E] hover:bg-[#14B8A6] text-white font-semibold text-sm cursor-pointer"
            >
              Đóng
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

// ==========================================
// SETTINGS MODAL (SHARED)
// ==========================================
export const SettingsModal: React.FC<{
  settings: GameSettings;
  onSave: (s: GameSettings) => void;
  onClose: () => void;
}> = ({ settings, onSave, onClose }) => {
  const [draft, setDraft] = useState<GameSettings>(settings);

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-[#0D2120] border border-[#D4AF37]/40 p-6">
        <h2 className="font-display text-2xl font-bold text-[#FDE68A] mb-4">Cài Đặt</h2>

        <div className="space-y-4 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-[#E2E8F0] font-medium">Âm thanh hiệu ứng</span>
            <button
              onClick={() => setDraft({ ...draft, soundEnabled: !draft.soundEnabled })}
              className={`min-h-[40px] px-4 rounded-lg font-semibold cursor-pointer ${
                draft.soundEnabled
                  ? 'bg-[#0F766E] text-white'
                  : 'bg-[#1E293B] text-[#94A3B8]'
              }`}
            >
              {draft.soundEnabled ? 'Đang Bật' : 'Đang Tắt'}
            </button>
          </div>

          <div>
            <div className="flex justify-between text-[#CBD5E1] mb-1.5">
              <span>Âm lượng</span>
              <span className="font-mono-num">{Math.round(draft.volume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(draft.volume * 100)}
              onChange={(e) => setDraft({ ...draft, volume: Number(e.target.value) / 100 })}
              className="w-full accent-[#2DD4BF]"
            />
          </div>

          <div>
            <p className="text-[#E2E8F0] font-medium mb-2">Cỡ chữ giao diện</p>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'nho', label: 'Nhỏ' },
                  { id: 'vua', label: 'Vừa' },
                  { id: 'lon', label: 'Lớn' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => setDraft({ ...draft, fontSize: opt.id })}
                  className={`min-h-[42px] rounded-lg font-medium cursor-pointer border ${
                    draft.fontSize === opt.id
                      ? 'bg-[#0F766E] border-[#5EEAD4] text-white'
                      : 'bg-[#132928] border-white/10 text-[#CBD5E1]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-[#E2E8F0] font-medium mb-2">Nút điều khiển cảm ứng</p>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'auto', label: 'Tự Động' },
                  { id: 'luon_hien', label: 'Luôn Hiện' },
                  { id: 'an', label: 'Ẩn' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => setDraft({ ...draft, touchMode: opt.id })}
                  className={`min-h-[42px] rounded-lg font-medium cursor-pointer border ${
                    draft.touchMode === opt.id
                      ? 'bg-[#0F766E] border-[#5EEAD4] text-white'
                      : 'bg-[#132928] border-white/10 text-[#CBD5E1]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 mt-6">
          <button
            onClick={() => {
              audio.click();
              onClose();
            }}
            className="min-h-[44px] rounded-xl bg-[#182E2D] text-[#CBD5E1] font-medium cursor-pointer"
          >
            Hủy
          </button>
          <button
            onClick={() => {
              audio.click();
              onSave(draft);
            }}
            className="min-h-[44px] rounded-xl bg-[#0F766E] hover:bg-[#14B8A6] text-white font-semibold cursor-pointer"
          >
            Lưu Cài Đặt
          </button>
        </div>
      </div>
    </div>
  );
};

// ==========================================
// 2. CHARACTER CREATION (2 STEPS)
// ==========================================
interface CharacterCreationProps {
  onBack: () => void;
  onComplete: (player: PlayerData) => void;
}

const RARITY_COLORS: Record<RarityTier, string> = {
  pham: 'text-[#CBD5E1]',
  linh: 'text-[#34D399]',
  dia: 'text-[#38BDF8]',
  thien: 'text-[#C084FC]',
  tien: 'text-[#FBBF24]',
};

const TALENT_COLORS: Record<TalentCategory, { text: string; border: string; bg: string }> = {
  tot: { text: 'text-[#34D399]', border: 'border-[#10B981]/40', bg: 'bg-[#064E3B]/35' },
  xau: { text: 'text-[#F87171]', border: 'border-[#EF4444]/40', bg: 'bg-[#7F1D1D]/30' },
  dac_biet: { text: 'text-[#FBBF24]', border: 'border-[#F59E0B]/50', bg: 'bg-[#78350F]/35' },
};

export const CharacterCreation: React.FC<CharacterCreationProps> = ({ onBack, onComplete }) => {
  const [step, setStep] = useState<1 | 2>(1);
  const [name, setName] = useState(() => RANDOM_NAMES[Math.floor(Math.random() * RANDOM_NAMES.length)]);
  const [appearance, setAppearance] = useState<Appearance>({
    gender: 'nam',
    hairStyle: 0,
    hairColor: HAIR_COLORS[0].hex,
    robeColor: ROBE_COLORS[0].hex,
  });
  const [previewAngle, setPreviewAngle] = useState(0); // 0=down, 1=right, 2=up, 3=left
  const [previewMeditate, setPreviewMeditate] = useState(false);

  // Step 2 states
  const [destiny, setDestiny] = useState<{
    spiritRoot: SpiritRoot;
    talents: Talent[];
    origin: Origin;
  } | null>(null);
  const [revealStage, setRevealStage] = useState<0 | 1 | 2 | 3>(0);
  const [rollingLabel, setRollingLabel] = useState('');
  const [rerollsLeft, setRerollsLeft] = useState(3);

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Live Character Preview Loop
  useEffect(() => {
    if (step !== 1) return;
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    const dirs = [
      [0, 1],
      [1, 0],
      [0, -1],
      [-1, 0],
    ];

    const render = (now: number) => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Jade aura backdrop
      const grad = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w * 0.55);
      grad.addColorStop(0, 'rgba(45, 212, 191, 0.22)');
      grad.addColorStop(1, 'rgba(11, 28, 27, 0.95)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      const [fx, fy] = dirs[previewAngle % 4];
      drawCharacterSprite(ctx, w / 2, h / 2 + 12, appearance, fx, fy, now * 0.001, {
        scale: 2.35,
        meditating: previewMeditate,
      });

      animId = requestAnimationFrame(render);
    };
    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, [step, appearance, previewAngle, previewMeditate]);

  // Sequential Roll Animation for Step 2
  const startSequentialRoll = (consumeReroll: boolean) => {
    if (consumeReroll && rerollsLeft <= 0) return;
    if (consumeReroll) setRerollsLeft((r) => r - 1);

    const rolled = rollDestiny();
    setDestiny(rolled);
    setRevealStage(0);
    setRollingLabel('Đang cảm ứng Căn Cốt tiên thiên...');
    audio.skill();

    const t1 = setTimeout(() => {
      setRevealStage(1);
      setRollingLabel('Đang thức tỉnh Thiên Phú mệnh số...');
      audio.pickup();
    }, 650);

    const t2 = setTimeout(() => {
      setRevealStage(2);
      setRollingLabel('Đang truy nguyên Xuất Thân thế gian...');
      audio.pickup();
    }, 1350);

    const t3 = setTimeout(() => {
      setRevealStage(3);
      setRollingLabel('');
      audio.chime();
    }, 2050);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  };

  useEffect(() => {
    if (step === 2 && !destiny) {
      const cleanup = startSequentialRoll(false);
      return cleanup;
    }
  }, [step]);

  return (
    <div className="w-full h-full bg-[#091514] flex flex-col overflow-hidden safe-top safe-bottom">
      {/* Header */}
      <div className="px-4 sm:px-8 py-3 border-b border-[#D4AF37]/25 bg-[#0C1D1C] flex items-center justify-between shrink-0">
        <button
          onClick={() => {
            audio.click();
            if (step === 2) {
              setStep(1);
            } else {
              onBack();
            }
          }}
          className="min-h-[42px] px-4 rounded-xl bg-[#132928] hover:bg-[#1A3836] text-[#E2E8F0] text-sm font-medium cursor-pointer"
        >
          ← Quay Lại
        </button>
        <h1 className="font-display text-lg sm:text-2xl font-bold text-[#FDE68A]">
          {step === 1 ? 'Bước 1 · Tạo Hình Đạo Hữu' : 'Bước 2 · Khai Mở Mệnh Cách'}
        </h1>
        <div className="text-xs text-[#94A3B8] font-mono-num">
          {step}/2
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto xianxia-scroll p-4 sm:p-6">
        {step === 1 ? (
          <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
            {/* Preview Panel */}
            <div className="md:col-span-5 rounded-2xl bg-[#0E2221] border border-[#D4AF37]/30 p-4 flex flex-col items-center">
              <canvas
                ref={previewCanvasRef}
                width={260}
                height={230}
                className="rounded-xl border border-white/10 w-full max-w-[260px]"
              />
              <div className="flex items-center gap-2 mt-3 w-full max-w-[260px]">
                <button
                  onClick={() => setPreviewAngle((a) => (a + 3) % 4)}
                  className="flex-1 min-h-[40px] rounded-lg bg-[#142F2D] hover:bg-[#1C403D] text-xs font-medium text-[#E2E8F0] cursor-pointer"
                >
                  Xoay Trái
                </button>
                <button
                  onClick={() => setPreviewMeditate((m) => !m)}
                  className={`flex-1 min-h-[40px] rounded-lg text-xs font-medium cursor-pointer ${
                    previewMeditate
                      ? 'bg-[#0F766E] text-white'
                      : 'bg-[#142F2D] text-[#E2E8F0]'
                  }`}
                >
                  {previewMeditate ? 'Đang Thiền' : 'Thử Thiền'}
                </button>
                <button
                  onClick={() => setPreviewAngle((a) => (a + 1) % 4)}
                  className="flex-1 min-h-[40px] rounded-lg bg-[#142F2D] hover:bg-[#1C403D] text-xs font-medium text-[#E2E8F0] cursor-pointer"
                >
                  Xoay Phải
                </button>
              </div>
              <p className="text-xs text-[#94A3B8] mt-3">
                {name.trim() || 'Lâm Phong'} · {appearance.gender === 'nam' ? 'Nam Tu Sĩ' : 'Nữ Tu Sĩ'} · {HAIR_STYLES[appearance.hairStyle]}
              </p>
            </div>

            {/* Customization Form */}
            <div className="md:col-span-7 rounded-2xl bg-[#0E2221] border border-[#D4AF37]/30 p-5 space-y-5">
              <div>
                <label className="block text-sm font-semibold text-[#FDE68A] mb-2">
                  Đạo Hiệu / Tên Nhân Vật
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={20}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Nhập tên nhân vật..."
                    className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-[#091716] border border-[#D4AF37]/35 text-[#F8FAFC] text-sm focus:outline-none focus:border-[#2DD4BF]"
                  />
                  <button
                    onClick={() => {
                      audio.click();
                      setName(RANDOM_NAMES[Math.floor(Math.random() * RANDOM_NAMES.length)]);
                    }}
                    className="min-h-[44px] px-4 rounded-xl bg-[#163634] hover:bg-[#1E4744] text-[#5EEAD4] text-sm font-medium shrink-0 cursor-pointer"
                  >
                    Ngẫu Nhiên
                  </button>
                </div>
              </div>

              <div>
                <p className="text-sm font-semibold text-[#FDE68A] mb-2">Giới Tính</p>
                <div className="grid grid-cols-2 gap-3">
                  {(
                    [
                      { id: 'nam', label: 'Nam' },
                      { id: 'nu', label: 'Nữ' },
                    ] as const
                  ).map((g) => (
                    <button
                      key={g.id}
                      onClick={() => setAppearance({ ...appearance, gender: g.id })}
                      className={`min-h-[44px] rounded-xl font-medium text-sm border cursor-pointer ${
                        appearance.gender === g.id
                          ? 'bg-[#0F766E] border-[#5EEAD4] text-white'
                          : 'bg-[#091716] border-white/10 text-[#CBD5E1]'
                      }`}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-sm font-semibold text-[#FDE68A] mb-2">Kiểu Tóc</p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {HAIR_STYLES.map((hs, idx) => (
                    <button
                      key={hs}
                      onClick={() => setAppearance({ ...appearance, hairStyle: idx })}
                      className={`min-h-[42px] px-3 rounded-xl text-xs font-medium border cursor-pointer ${
                        appearance.hairStyle === idx
                          ? 'bg-[#0F766E] border-[#5EEAD4] text-white'
                          : 'bg-[#091716] border-white/10 text-[#CBD5E1]'
                      }`}
                    >
                      {hs}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <p className="text-sm font-semibold text-[#FDE68A] mb-2">Màu Tóc</p>
                  <div className="flex flex-wrap gap-2.5">
                    {HAIR_COLORS.map((c) => (
                      <button
                        key={c.hex}
                        title={c.name}
                        onClick={() => setAppearance({ ...appearance, hairColor: c.hex })}
                        className={`w-10 h-10 rounded-full border-2 cursor-pointer transition-transform ${
                          appearance.hairColor === c.hex
                            ? 'border-[#FDE68A] scale-110'
                            : 'border-white/25'
                        }`}
                        style={{ backgroundColor: c.hex }}
                      />
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-sm font-semibold text-[#FDE68A] mb-2">Màu Y Phục</p>
                  <div className="flex flex-wrap gap-2.5">
                    {ROBE_COLORS.map((c) => (
                      <button
                        key={c.hex}
                        title={c.name}
                        onClick={() => setAppearance({ ...appearance, robeColor: c.hex })}
                        className={`w-10 h-10 rounded-full border-2 cursor-pointer transition-transform ${
                          appearance.robeColor === c.hex
                            ? 'border-[#FDE68A] scale-110'
                            : 'border-white/25'
                        }`}
                        style={{ backgroundColor: c.hex }}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <button
                onClick={() => {
                  audio.click();
                  setStep(2);
                }}
                className="w-full min-h-[48px] rounded-xl bg-gradient-to-r from-[#0F766E] to-[#115E59] hover:from-[#14B8A6] hover:to-[#0F766E] text-white font-semibold text-base border border-[#5EEAD4]/45 cursor-pointer"
              >
                Xác Nhận Ngoại Hình · Khai Mở Mệnh Cách →
              </button>
            </div>
          </div>
        ) : (
          <div className="max-w-3xl mx-auto space-y-4">
            {rollingLabel && (
              <div className="rounded-xl bg-[#102927] border border-[#2DD4BF]/40 px-4 py-3 text-center text-sm font-medium text-[#5EEAD4]">
                {rollingLabel}
              </div>
            )}

            {/* 1. Căn Cốt */}
            <div className="rounded-2xl bg-[#0E2221] border border-[#D4AF37]/30 p-5">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-sm font-semibold text-[#94A3B8]">01. Căn Cốt Tiên Thiên</h2>
                {revealStage >= 1 && destiny && (
                  <span className={`text-sm font-bold ${RARITY_COLORS[destiny.spiritRoot.rarity]}`}>
                    {destiny.spiritRoot.rarityLabel}
                  </span>
                )}
              </div>
              {revealStage >= 1 && destiny ? (
                <div>
                  <p className={`font-display text-2xl font-bold mb-1 ${RARITY_COLORS[destiny.spiritRoot.rarity]}`}>
                    {destiny.spiritRoot.name}
                  </p>
                  <p className="text-sm text-[#CBD5E1]">{destiny.spiritRoot.description}</p>
                </div>
              ) : (
                <p className="text-sm text-[#64748B]">Đang xoay chuyển linh khí...</p>
              )}
            </div>

            {/* 2. Thiên Phú */}
            <div className="rounded-2xl bg-[#0E2221] border border-[#D4AF37]/30 p-5">
              <h2 className="text-sm font-semibold text-[#94A3B8] mb-3">
                02. Thiên Phú Mệnh Số (2–4 Thiên Phú)
              </h2>
              {revealStage >= 2 && destiny ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {destiny.talents.map((tal) => {
                    const style = TALENT_COLORS[tal.category];
                    return (
                      <div
                        key={tal.id}
                        className={`rounded-xl border p-3.5 ${style.border} ${style.bg}`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className={`font-semibold text-base ${style.text}`}>
                            {tal.name}
                          </span>
                          <span className={`text-xs font-semibold ${style.text}`}>
                            {tal.categoryLabel}
                          </span>
                        </div>
                        <p className="text-xs text-[#E2E8F0] leading-relaxed">{tal.description}</p>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-sm text-[#64748B]">Chờ định hình thiên phú...</p>
              )}
            </div>

            {/* 3. Xuất Thân */}
            <div className="rounded-2xl bg-[#0E2221] border border-[#D4AF37]/30 p-5">
              <h2 className="text-sm font-semibold text-[#94A3B8] mb-2">03. Xuất Thân Thế Gian</h2>
              {revealStage >= 3 && destiny ? (
                <div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mb-1.5">
                    <span className="font-display text-2xl font-bold text-[#FDE68A]">
                      {destiny.origin.name}
                    </span>
                    <span className="text-xs text-[#5EEAD4]">
                      Khởi đầu: {WORLD_ZONES_META[destiny.origin.startZone].name} · {destiny.origin.startGold} Linh thạch
                    </span>
                  </div>
                  <p className="text-sm text-[#CBD5E1]">{destiny.origin.description}</p>
                </div>
              ) : (
                <p className="text-sm text-[#64748B]">Chờ hiển lộ xuất thân...</p>
              )}
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <button
                disabled={revealStage < 3 || rerollsLeft <= 0}
                onClick={() => startSequentialRoll(true)}
                className={`flex-1 min-h-[48px] px-4 rounded-xl font-semibold text-sm border transition-colors ${
                  revealStage >= 3 && rerollsLeft > 0
                    ? 'bg-[#142D2B] hover:bg-[#1D403D] text-[#FDE68A] border-[#D4AF37]/45 cursor-pointer'
                    : 'bg-[#0E1E1D] text-[#64748B] border-white/10 cursor-not-allowed'
                }`}
              >
                Quay Lại Mệnh Cách (Còn {rerollsLeft}/3 lượt)
              </button>

              <button
                disabled={revealStage < 3 || !destiny}
                onClick={() => {
                  if (!destiny) return;
                  audio.chime();
                  const player = createInitialPlayer(
                    name,
                    appearance,
                    destiny.spiritRoot,
                    destiny.talents,
                    destiny.origin
                  );
                  onComplete(player);
                }}
                className={`flex-1 min-h-[48px] px-5 rounded-xl font-semibold text-base transition-colors ${
                  revealStage >= 3
                    ? 'bg-gradient-to-r from-[#0F766E] to-[#115E59] hover:from-[#14B8A6] hover:to-[#0F766E] text-white border border-[#5EEAD4]/50 cursor-pointer'
                    : 'bg-[#102221] text-[#64748B] cursor-not-allowed'
                }`}
              >
                Chốt Mệnh Cách · Nhập Thế
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
