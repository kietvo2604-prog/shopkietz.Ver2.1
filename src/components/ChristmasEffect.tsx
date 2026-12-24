import { type CSSProperties, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { useStorePrefs } from "@/contexts/StorePrefsContext";
import { Moon, Snowflake, Sun } from "lucide-react";

type SnowflakeItem = {
  id: number;
  left: number;
  size: number;
  duration: number;
  delay: number;
  sway: number;
  rot: number;
  opacity: number;
  glyph: string | null;
};

type StarItem = {
  id: number;
  left: number;
  top: number;
  size: number;
  delay: number;
  duration: number;
};

type StreetBulb = {
  id: number;
  leftPct: number;
  topPx: number;
  color: string;
  glow: string;
  delay: number;
};

type FlakeStyle = CSSProperties & {
  "--xmas-sway": string;
  "--xmas-rot": string;
};

const SNOW_STORAGE_KEY = "shopkietz_xmas_snow";
const NIGHT_STORAGE_KEY = "shopkietz_xmas_night";

const SNOWFLAKES: SnowflakeItem[] = Array.from({ length: 50 }, (_, i) => {
  const left = (i * 37 + 11) % 98;
  const isGlyph = i % 3 === 0;
  const size = isGlyph ? 12 + (i % 5) * 2.4 : 4 + (i % 4) * 1.6;
  const duration = 8.5 + (i % 7) * 1.8;
  const delay = -((i * 2.7) % 16);
  const direction = i % 2 === 0 ? 1 : -1;
  const sway = direction * (18 + (i % 5) * 8);
  const rot = direction * (150 + (i % 4) * 70);
  const opacity = isGlyph ? 0.78 + (i % 3) * 0.07 : 0.8 + (i % 3) * 0.06;
  const glyph = isGlyph ? (i % 6 === 0 ? "❄" : "❅") : null;
  return { id: i, left, size, duration, delay, sway, rot, opacity, glyph };
});

const SKY_STARS: StarItem[] = Array.from({ length: 42 }, (_, i) => ({
  id: i,
  left: (i * 29 + 5) % 96 + 2,
  top: (i * 19 + 7) % 86 + 6,
  size: i % 5 === 0 ? 3.5 : i % 3 === 0 ? 2.5 : 2,
  delay: (i * 0.43) % 3,
  duration: 1.8 + (i % 4) * 0.55,
}));

const BULB_PALETTE = [
  { color: "#fde047", glow: "rgba(253, 224, 71, 0.95)" },
  { color: "#ff4d4f", glow: "rgba(255, 77, 79, 0.92)" },
  { color: "#4ade80", glow: "rgba(74, 222, 128, 0.92)" },
  { color: "#fb923c", glow: "rgba(251, 146, 60, 0.92)" },
  { color: "#38bdf8", glow: "rgba(56, 189, 248, 0.92)" },
];

// Tính toán vị trí bóng đèn khớp khít đường cong Bezier bậc 2 (gọn dọc TopBar)
const SPAN_COUNT = 4;
const SPAN_WIDTH = 300;
const VIEW_W = 1200;
const Y_END = 2;
const Y_CTRL = 24;
const T_POSITIONS = [0.16, 0.33, 0.5, 0.67, 0.84];

const STREET_BULBS: StreetBulb[] = Array.from({ length: SPAN_COUNT }, (_, span) =>
  T_POSITIONS.map((t, idx) => {
    const x = span * SPAN_WIDTH + t * SPAN_WIDTH;
    const y = (1 - t) * (1 - t) * Y_END + 2 * (1 - t) * t * Y_CTRL + t * t * Y_END;
    const globalIndex = span * T_POSITIONS.length + idx;
    const palette = BULB_PALETTE[globalIndex % BULB_PALETTE.length];
    return {
      id: globalIndex,
      leftPct: (x / VIEW_W) * 100,
      topPx: y,
      color: palette.color,
      glow: palette.glow,
      delay: (globalIndex % 3) * 0.45 + (globalIndex % 2) * 0.25,
    };
  })
).flat();

const StreetLampPost = ({
  side,
  nightMode,
}: {
  side: "left" | "right";
  nightMode: boolean;
}) => {
  const isRight = side === "right";
  const idPrefix = `xmas-lamp-${side}`;

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed bottom-0 hidden md:block ${
        isRight ? "right-0 lg:right-1" : "left-0 lg:left-1"
      }`}
      style={{
        zIndex: 52,
        width: "120px",
        height: "430px",
        transform: isRight ? "scaleX(-1)" : undefined,
      }}
    >
      {/* Quầng sáng vàng ấm tỏa rộng xung quanh chụp đèn */}
      <div
        className="xmas-lamp-halo absolute rounded-full"
        style={{
          left: "-12px",
          top: "10px",
          width: "228px",
          height: "228px",
          marginLeft: "-28px",
          marginTop: "-18px",
          background: nightMode
            ? "radial-gradient(circle, rgba(254, 249, 195, 0.92) 0%, rgba(253, 224, 71, 0.56) 24%, rgba(245, 158, 11, 0.26) 48%, rgba(217, 119, 6, 0.08) 66%, transparent 78%)"
            : "radial-gradient(circle, rgba(254, 240, 138, 0.52) 0%, rgba(251, 191, 36, 0.24) 30%, rgba(245, 158, 11, 0.07) 56%, transparent 72%)",
        }}
      />

      {/* Luồng ánh sáng hắt xuống mặt tuyết */}
      <div
        className="absolute"
        style={{
          left: "12px",
          top: "124px",
          width: "136px",
          height: "294px",
          clipPath: "polygon(36% 0%, 64% 0%, 100% 100%, 0% 100%)",
          background: nightMode
            ? "linear-gradient(180deg, rgba(254, 240, 138, 0.42) 0%, rgba(251, 191, 36, 0.16) 52%, transparent 100%)"
            : "linear-gradient(180deg, rgba(253, 224, 71, 0.2) 0%, rgba(251, 191, 36, 0.06) 55%, transparent 100%)",
        }}
      />

      {/* Cột đèn đường cổ điển + viền sáng nổi bật trên trời đêm */}
      <svg
        viewBox="0 0 120 430"
        className="relative h-full w-full drop-shadow-[0_6px_16px_rgba(0,0,0,0.55)]"
      >
        <defs>
          <radialGradient id={`${idPrefix}-glass`} cx="50%" cy="42%" r="60%">
            <stop offset="0%" stopColor="#fffff5" />
            <stop offset="40%" stopColor="#fef08a" />
            <stop offset="78%" stopColor="#facc15" />
            <stop offset="100%" stopColor="#d97706" />
          </radialGradient>
          <linearGradient id={`${idPrefix}-pole`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#1e293b" />
            <stop offset="40%" stopColor={nightMode ? "#64748b" : "#475569"} />
            <stop offset="100%" stopColor="#0f172a" />
          </linearGradient>
        </defs>

        {/* Đụn tuyết nhỏ dưới chân cột đèn */}
        <ellipse cx="32" cy="424" rx="35" ry="11" fill={nightMode ? "#cbd5e1" : "#e2e8f0"} opacity="0.95" />
        <ellipse cx="30" cy="421" rx="26" ry="7" fill="#ffffff" />

        {/* Đế cột đèn gang cổ */}
        <path
          d="M14 422 L50 422 L45 384 L39 368 L25 368 L19 384 Z"
          fill={`url(#${idPrefix}-pole)`}
          stroke={nightMode ? "#475569" : "#1e293b"}
          strokeWidth="1"
        />
        <rect x="17" y="382" width="30" height="5" rx="2" fill="#64748b" />
        <rect x="22" y="365" width="20" height="5" rx="2" fill="#64748b" />

        {/* Thân cột */}
        <rect x="28" y="64" width="8" height="304" fill={`url(#${idPrefix}-pole)`} />
        <circle cx="32" cy="240" r="7" fill="#475569" />
        <circle cx="32" cy="60" r="6" fill="#475569" />
        <polygon points="32,36 28,56 36,56" fill="#334155" />

        {/* Vòng lá thông & nơ đỏ Noel */}
        <g transform="translate(32, 165)">
          <circle cx="0" cy="0" r="14" fill="none" stroke="#16a34a" strokeWidth="7" />
          <circle cx="0" cy="0" r="14" fill="none" stroke="#14532d" strokeWidth="3" strokeDasharray="3 4" />
          <circle cx="-11" cy="-4" r="2.2" fill="#ef4444" />
          <circle cx="10" cy="-6" r="2.2" fill="#fde047" />
          <circle cx="11" cy="7" r="2.2" fill="#ef4444" />
          <circle cx="-9" cy="9" r="2.2" fill="#fef08a" />
          <path d="M0 10 L-10 2 L-8 14 Z" fill="#dc2626" />
          <path d="M0 10 L10 2 L8 14 Z" fill="#ef4444" />
          <path d="M-2 11 L-7 26 L-2 22 Z" fill="#b91c1c" />
          <path d="M2 11 L7 26 L2 22 Z" fill="#dc2626" />
          <circle cx="0" cy="10" r="3" fill="#991b1b" />
        </g>

        {/* Tay đèn uốn cong */}
        <path
          d="M34 86 C46 56, 78 52, 82 76"
          fill="none"
          stroke={nightMode ? "#475569" : "#1e293b"}
          strokeWidth="5"
          strokeLinecap="round"
        />
        <path
          d="M34 114 C48 106, 56 88, 60 72"
          fill="none"
          stroke="#64748b"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <circle cx="64" cy="64" r="4" fill="#64748b" />

        {/* Đèn lồng lục giác treo */}
        <g transform="translate(82, 74)">
          <line x1="0" y1="0" x2="0" y2="9" stroke="#334155" strokeWidth="2.5" />
          <circle cx="0" cy="10" r="3.2" fill="#64748b" />
          <polygon points="0,11 -22,25 22,25" fill="#1e293b" stroke="#475569" strokeWidth="1" />
          {/* Tuyết đọng trên mái đèn */}
          <path
            d="M-20 24 Q-10 15 0 11 Q10 15 20 24 Q10 20 0 22 Q-10 20 -20 24 Z"
            fill="#f8fafc"
          />

          {/* Bóng kính phát sáng */}
          <polygon
            points="-17,25 17,25 12,56 -12,56"
            fill={`url(#${idPrefix}-glass)`}
            className="xmas-lamp-glass"
          />
          <circle cx="0" cy="40" r="7" fill="#ffffff" opacity="0.92" />

          {/* Khung sắt bảo vệ đèn */}
          <polygon
            points="-17,25 17,25 12,56 -12,56"
            fill="none"
            stroke="#0f172a"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <line x1="-6" y1="25" x2="-4" y2="56" stroke="#0f172a" strokeWidth="1.6" />
          <line x1="6" y1="25" x2="4" y2="56" stroke="#0f172a" strokeWidth="1.6" />
          <polygon points="-14,56 14,56 9,63 -9,63" fill="#1e293b" />
          <circle cx="0" cy="66" r="2.6" fill="#64748b" />
        </g>

        {/* Tuyết bám trên đầu cột */}
        <path d="M24 62 Q32 54 40 62 Z" fill="#f8fafc" opacity="0.95" />
      </svg>
    </div>
  );
};

const MobileCornerLantern = ({
  side,
  nightMode,
}: {
  side: "left" | "right";
  nightMode: boolean;
}) => (
  <div
    aria-hidden="true"
    className={`pointer-events-none fixed top-[32px] md:hidden ${
      side === "left" ? "left-1" : "right-1"
    }`}
    style={{ zIndex: 59 }}
  >
    <div
      className="xmas-lamp-halo absolute -left-5 -top-1 h-24 w-24 rounded-full"
      style={{
        background: nightMode
          ? "radial-gradient(circle, rgba(254, 240, 138, 0.82) 0%, rgba(251, 191, 36, 0.32) 45%, transparent 72%)"
          : "radial-gradient(circle, rgba(254, 240, 138, 0.45) 0%, transparent 70%)",
      }}
    />
    <svg viewBox="0 0 40 54" className="relative h-12 w-10 drop-shadow-md">
      <line x1="20" y1="0" x2="20" y2="10" stroke="#334155" strokeWidth="2.5" />
      <polygon points="20,10 6,21 34,21" fill="#1e293b" />
      <path d="M8 20 Q14 13 20 10 Q26 13 32 20 Z" fill="#f8fafc" />
      <polygon points="9,21 31,21 27,44 13,44" fill="#fde047" className="xmas-lamp-glass" />
      <circle cx="20" cy="32" r="5" fill="#ffffff" opacity="0.92" />
      <polygon points="9,21 31,21 27,44 13,44" fill="none" stroke="#0f172a" strokeWidth="2" />
      <polygon points="11,44 29,44 24,50 16,50" fill="#1e293b" />
    </svg>
  </div>
);

const ChristmasEffect = () => {
  const { pathname } = useLocation();
  const { t } = useStorePrefs();
  const isAdmin = pathname.startsWith("/admin");

  const [snowEnabled, setSnowEnabled] = useState<boolean>(() => {
    if (typeof window === "undefined") return true;
    try {
      return window.localStorage.getItem(SNOW_STORAGE_KEY) !== "off";
    } catch {
      return true;
    }
  });

  const [nightMode, setNightMode] = useState<boolean>(() => {
    if (typeof window === "undefined") return true;
    try {
      return window.localStorage.getItem(NIGHT_STORAGE_KEY) !== "off";
    } catch {
      return true;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(SNOW_STORAGE_KEY, snowEnabled ? "on" : "off");
    } catch {
      // Bỏ qua nếu trình duyệt chặn localStorage
    }
  }, [snowEnabled]);

  useEffect(() => {
    try {
      window.localStorage.setItem(NIGHT_STORAGE_KEY, nightMode ? "on" : "off");
    } catch {
      // Bỏ qua nếu trình duyệt chặn localStorage
    }
  }, [nightMode]);

  // Bật lớp bầu trời đêm ở nền body để không làm xỉn đục thẻ sản phẩm
  useEffect(() => {
    document.documentElement.classList.toggle("xmas-night", nightMode && !isAdmin);
    return () => {
      document.documentElement.classList.remove("xmas-night");
    };
  }, [nightMode, isAdmin]);

  // Ẩn hiệu ứng ở trang quản trị Admin để dễ thao tác bảng dữ liệu
  if (isAdmin) {
    return null;
  }

  return (
    <>
      <style>{`
        /* Nền trời đêm Giáng Sinh nằm sau các thẻ sản phẩm (không làm mờ/ám xám chữ & giá) */
        html.xmas-night,
        html.xmas-night body {
          background: radial-gradient(ellipse 90% 55% at 50% 0%, #1c3563 0%, #0e1a36 48%, #070d1e 100%) fixed !important;
        }
        html.xmas-night .min-h-screen.bg-background {
          background-color: transparent !important;
          background-image: none !important;
        }
        html.xmas-night main > p,
        html.xmas-night main > div.text-muted-foreground {
          color: #e2e8f0;
        }

        @keyframes xmas-global-fall {
          0% {
            transform: translate3d(0, -10vh, 0) rotate(0deg);
          }
          50% {
            transform: translate3d(var(--xmas-sway), 50vh, 0) rotate(calc(var(--xmas-rot) * 0.5));
          }
          100% {
            transform: translate3d(calc(var(--xmas-sway) * -0.4), 112vh, 0) rotate(var(--xmas-rot));
          }
        }
        @keyframes xmas-street-twinkle {
          0%, 100% {
            opacity: 1;
            transform: translateX(-50%) scale(1.1);
          }
          50% {
            opacity: 0.52;
            transform: translateX(-50%) scale(0.9);
          }
        }
        @keyframes xmas-lamp-breathe {
          0%, 100% {
            opacity: 1;
            transform: scale(1);
          }
          50% {
            opacity: 0.86;
            transform: scale(1.04);
          }
        }
        @keyframes xmas-star-twinkle {
          0%, 100% {
            opacity: 0.95;
            transform: scale(1.12);
          }
          50% {
            opacity: 0.25;
            transform: scale(0.75);
          }
        }
        @keyframes xmas-global-santa {
          0% {
            transform: translate3d(110vw, 0px, 0);
            opacity: 0;
          }
          5% {
            opacity: 0.98;
          }
          24% {
            transform: translate3d(68vw, -12px, 0);
          }
          48% {
            transform: translate3d(26vw, 7px, 0);
          }
          72% {
            transform: translate3d(-14vw, -9px, 0);
          }
          82% {
            opacity: 0.98;
          }
          88%, 100% {
            transform: translate3d(-32vw, 0px, 0);
            opacity: 0;
          }
        }
        @keyframes xmas-global-spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        .xmas-global-flake {
          position: absolute;
          top: 0;
          will-change: transform;
          animation-name: xmas-global-fall;
          animation-timing-function: linear;
          animation-iteration-count: infinite;
          user-select: none;
        }
        .xmas-global-dot {
          border-radius: 9999px;
          background: radial-gradient(circle at 35% 35%, #ffffff 0%, #e0f2fe 58%, #93c5fd 100%);
          box-shadow: 0 0 8px rgba(255, 255, 255, 0.95), 0 0 4px rgba(59, 130, 246, 0.5);
        }
        .xmas-global-glyph {
          color: #f0f9ff;
          line-height: 1;
          text-shadow: 0 0 6px rgba(255, 255, 255, 0.95), 0 1px 3px rgba(30, 64, 175, 0.55);
        }
        .xmas-street-bulb {
          animation: xmas-street-twinkle 1.6s ease-in-out infinite;
        }
        .xmas-lamp-halo {
          animation: xmas-lamp-breathe 3.2s ease-in-out infinite;
        }
        .xmas-lamp-glass {
          animation: xmas-lamp-breathe 2.6s ease-in-out infinite;
        }
        .xmas-star {
          animation: xmas-star-twinkle 2.4s ease-in-out infinite;
        }
        .xmas-global-santa {
          position: fixed;
          top: 158px;
          left: 0;
          pointer-events: none;
          animation: xmas-global-santa 26s linear infinite;
          will-change: transform, opacity;
        }
        .xmas-global-spin {
          animation: xmas-global-spin 8s linear infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .xmas-global-flake,
          .xmas-global-santa,
          .xmas-global-spin,
          .xmas-street-bulb,
          .xmas-lamp-halo,
          .xmas-lamp-glass,
          .xmas-star {
            animation: none;
          }
        }
      `}</style>

      {/* Lớp sao lấp lánh trên nền trời đêm (nằm sau thẻ sản phẩm) */}
      {nightMode && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 overflow-hidden"
          style={{ zIndex: 0 }}
        >
          {SKY_STARS.map((star) => (
            <span
              key={star.id}
              className="xmas-star absolute rounded-full bg-white"
              style={{
                left: `${star.left}%`,
                top: `${star.top}%`,
                width: `${star.size}px`,
                height: `${star.size}px`,
                boxShadow: "0 0 8px 1px rgba(255, 255, 255, 0.92)",
                animationDelay: `${star.delay}s`,
                animationDuration: `${star.duration}s`,
              }}
            />
          ))}
        </div>
      )}

      {/* 2 cột đèn đường Giáng Sinh cổ điển hai bên màn hình (PC / Tablet) */}
      <StreetLampPost side="left" nightMode={nightMode} />
      <StreetLampPost side="right" nightMode={nightMode} />

      {/* 2 đèn lồng treo gọn trên điện thoại */}
      <MobileCornerLantern side="left" nightMode={nightMode} />
      <MobileCornerLantern side="right" nightMode={nightMode} />

      {/* Dây đèn đường nháy đa màu nổi trên cùng TopBar (không cản click) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-[36px] overflow-visible"
        style={{ zIndex: 60 }}
      >
        <svg viewBox="0 0 1200 36" preserveAspectRatio="none" className="h-[36px] w-full">
          {/* Viền lá thông chạy theo dây */}
          <path
            d="M0,2 Q150,24 300,2 Q450,24 600,2 Q750,24 900,2 Q1050,24 1200,2"
            fill="none"
            stroke="#14532d"
            strokeWidth="5"
            strokeLinecap="round"
            opacity="0.82"
          />
          {/* Dây điện chính */}
          <path
            d="M0,2 Q150,24 300,2 Q450,24 600,2 Q750,24 900,2 Q1050,24 1200,2"
            fill="none"
            stroke="#0f172a"
            strokeWidth="2"
          />
        </svg>

        {STREET_BULBS.map((bulb) => (
          <div
            key={bulb.id}
            className="xmas-street-bulb absolute flex flex-col items-center"
            style={{
              left: `${bulb.leftPct}%`,
              top: `${bulb.topPx - 1}px`,
              animationDelay: `${bulb.delay}s`,
            }}
          >
            <span className="block h-[4px] w-[5px] rounded-t-[2px] bg-slate-900" />
            <span
              className="block h-[12px] w-[10px] rounded-b-full rounded-t-[4px]"
              style={{
                background: `radial-gradient(circle at 42% 35%, #ffffff 0%, ${bulb.color} 55%, ${bulb.color} 100%)`,
                boxShadow: `0 0 10px 3px ${bulb.glow}, 0 0 20px 6px ${bulb.glow}`,
              }}
            />
          </div>
        ))}
      </div>

      {snowEnabled && (
        <>
          {/* Lớp tuyết rơi xuyên suốt cả TopBar, Header và khu vực sản phẩm */}
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 overflow-hidden"
            style={{ zIndex: 58 }}
          >
            {SNOWFLAKES.map((flake) => {
              const style: FlakeStyle = {
                left: `${flake.left}%`,
                opacity: flake.opacity,
                animationDuration: `${flake.duration}s`,
                animationDelay: `${flake.delay}s`,
                "--xmas-sway": `${flake.sway}px`,
                "--xmas-rot": `${flake.rot}deg`,
                ...(flake.glyph
                  ? { fontSize: `${flake.size}px` }
                  : { width: `${flake.size}px`, height: `${flake.size}px` }),
              };

              return (
                <span
                  key={flake.id}
                  style={style}
                  className={`xmas-global-flake ${
                    flake.glyph ? "xmas-global-glyph" : "xmas-global-dot"
                  }`}
                >
                  {flake.glyph ?? ""}
                </span>
              );
            })}
          </div>

          {/* Xe trượt tuyết ông già Noel bay ngang phía dưới Header */}
          <div
            aria-hidden="true"
            className="xmas-global-santa hidden items-center gap-1 text-xl drop-shadow-[0_0_12px_rgba(253,224,71,0.75)] sm:flex md:text-2xl"
            style={{ zIndex: 56 }}
          >
            <span>🦌</span>
            <span>🦌</span>
            <span>🛷</span>
            <span>🎅</span>
            <span className="text-sm text-amber-300">✨</span>
          </div>
        </>
      )}

      {/* Cụm nút bật/tắt Tuyết & Đêm Noel ở góc dưới trái */}
      <div
        className="fixed bottom-4 left-4 flex flex-wrap items-center gap-1.5"
        style={{ zIndex: 65 }}
      >
        <button
          type="button"
          onClick={() => setSnowEnabled((prev) => !prev)}
          aria-pressed={snowEnabled}
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold shadow-md backdrop-blur-sm transition ${
            snowEnabled
              ? "border-red-300 bg-white/95 text-red-600 hover:bg-red-50 dark:border-red-500/50 dark:bg-slate-900/90 dark:text-red-300"
              : "border-border bg-card/95 text-muted-foreground hover:border-primary hover:text-foreground"
          }`}
        >
          <Snowflake
            className={`h-3.5 w-3.5 ${snowEnabled ? "xmas-global-spin text-sky-500" : ""}`}
          />
          <span>{snowEnabled ? t("Tuyết: Bật", "Snow: On") : t("Tuyết: Tắt", "Snow: Off")}</span>
        </button>

        <button
          type="button"
          onClick={() => setNightMode((prev) => !prev)}
          aria-pressed={nightMode}
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold shadow-md backdrop-blur-sm transition ${
            nightMode
              ? "border-amber-400/80 bg-slate-900/90 text-amber-300 hover:bg-slate-800"
              : "border-border bg-card/95 text-muted-foreground hover:border-primary hover:text-foreground"
          }`}
        >
          {nightMode ? (
            <Moon className="h-3.5 w-3.5 text-amber-300" />
          ) : (
            <Sun className="h-3.5 w-3.5 text-amber-500" />
          )}
          <span>{nightMode ? t("Đêm Noel: Bật", "Night: On") : t("Đêm Noel: Tắt", "Night: Off")}</span>
        </button>
      </div>
    </>
  );
};

export default ChristmasEffect;
