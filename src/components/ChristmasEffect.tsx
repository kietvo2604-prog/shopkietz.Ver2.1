import { type CSSProperties, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { useStorePrefs } from "@/contexts/StorePrefsContext";
import { Snowflake } from "lucide-react";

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

type FlakeStyle = CSSProperties & {
  "--xmas-sway": string;
  "--xmas-rot": string;
};

const SNOW_STORAGE_KEY = "shopkietz_xmas_snow";

const SNOWFLAKES: SnowflakeItem[] = Array.from({ length: 45 }, (_, i) => {
  const left = (i * 37 + 11) % 98;
  const isGlyph = i % 3 === 0;
  const size = isGlyph ? 11 + (i % 5) * 2.5 : 4 + (i % 4) * 1.6;
  const duration = 8.5 + (i % 7) * 1.8;
  const delay = -((i * 2.7) % 16);
  const direction = i % 2 === 0 ? 1 : -1;
  const sway = direction * (18 + (i % 5) * 8);
  const rot = direction * (150 + (i % 4) * 70);
  const opacity = isGlyph ? 0.62 + (i % 4) * 0.08 : 0.72 + (i % 3) * 0.09;
  const glyph = isGlyph ? (i % 6 === 0 ? "❄" : "❅") : null;
  return { id: i, left, size, duration, delay, sway, rot, opacity, glyph };
});

const BULB_COLORS = [
  { color: "#ef4444", glow: "rgba(239,68,68,0.8)" },
  { color: "#facc15", glow: "rgba(250,204,21,0.8)" },
  { color: "#22c55e", glow: "rgba(34,197,94,0.8)" },
  { color: "#38bdf8", glow: "rgba(56,189,248,0.8)" },
];

const TOP_BULBS = Array.from({ length: 24 }, (_, i) => ({
  id: i,
  ...BULB_COLORS[i % BULB_COLORS.length],
  delay: (i % 2) * 0.65 + (i % 3) * 0.15,
  drop: i % 2 === 0 ? 2 : 5,
}));

const ChristmasEffect = () => {
  const { pathname } = useLocation();
  const { t } = useStorePrefs();
  const [snowEnabled, setSnowEnabled] = useState<boolean>(() => {
    if (typeof window === "undefined") return true;
    try {
      return window.localStorage.getItem(SNOW_STORAGE_KEY) !== "off";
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

  // Ẩn hiệu ứng ở trang quản trị Admin để dễ thao tác bảng dữ liệu
  if (pathname.startsWith("/admin")) {
    return null;
  }

  return (
    <>
      <style>{`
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
        @keyframes xmas-global-twinkle {
          0%, 100% {
            opacity: 1;
            transform: scale(1.12);
          }
          50% {
            opacity: 0.4;
            transform: scale(0.88);
          }
        }
        @keyframes xmas-global-santa {
          0% {
            transform: translate3d(110vw, 0px, 0);
            opacity: 0;
          }
          5% {
            opacity: 0.92;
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
            opacity: 0.92;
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
          background: radial-gradient(circle at 35% 35%, #ffffff 0%, #bae6fd 58%, #60a5fa 100%);
          box-shadow: 0 0 6px rgba(59, 130, 246, 0.42);
        }
        .xmas-global-glyph {
          color: #3b82f6;
          line-height: 1;
          text-shadow: 0 0 5px rgba(186, 230, 253, 0.95), 0 1px 2px rgba(30, 64, 175, 0.2);
        }
        .dark .xmas-global-glyph {
          color: #e0f2fe;
          text-shadow: 0 0 7px rgba(186, 230, 253, 0.9);
        }
        .xmas-global-bulb {
          animation: xmas-global-twinkle 1.4s ease-in-out infinite;
        }
        .xmas-global-santa {
          position: fixed;
          top: 108px;
          left: 0;
          z-index: 35;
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
          .xmas-global-spin {
            animation: none;
          }
        }
      `}</style>

      {snowEnabled && (
        <>
          {/* Dây đèn nháy mảnh sát mép trên màn hình */}
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-x-0 top-0 z-40 h-4 overflow-hidden"
          >
            <div className="h-[1.5px] w-full bg-emerald-800/60 dark:bg-emerald-400/50" />
            <div className="flex items-start justify-between px-2">
              {TOP_BULBS.map((bulb) => (
                <span
                  key={bulb.id}
                  className="xmas-global-bulb block rounded-full"
                  style={{
                    width: "6px",
                    height: "8px",
                    marginTop: `${bulb.drop}px`,
                    backgroundColor: bulb.color,
                    boxShadow: `0 0 7px 1px ${bulb.glow}`,
                    animationDelay: `${bulb.delay}s`,
                  }}
                />
              ))}
            </div>
          </div>

          {/* Lớp tuyết rơi toàn web (không cản click) */}
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-40 overflow-hidden"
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

          {/* Xe trượt tuyết ông già Noel bay ngang */}
          <div
            aria-hidden="true"
            className="xmas-global-santa hidden items-center gap-1 text-xl drop-shadow-md sm:flex md:text-2xl"
          >
            <span>🦌</span>
            <span>🦌</span>
            <span>🛷</span>
            <span>🎅</span>
            <span className="text-sm text-amber-400">✨</span>
          </div>
        </>
      )}

      {/* Nút bật/tắt hiệu ứng Noel ở góc dưới trái (né mascot và KietzBadge góc phải) */}
      <button
        type="button"
        onClick={() => setSnowEnabled((prev) => !prev)}
        aria-pressed={snowEnabled}
        className={`fixed bottom-4 left-4 z-50 inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold shadow-md backdrop-blur-sm transition ${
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
    </>
  );
};

export default ChristmasEffect;
