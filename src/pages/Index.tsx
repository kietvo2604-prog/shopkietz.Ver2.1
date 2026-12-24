import { type CSSProperties, Fragment, useEffect, useMemo, useState } from "react";
import Header from "@/components/Header";
import ProductSection from "@/components/ProductSection";
import Footer from "@/components/Footer";
import WelcomePopup from "@/components/WelcomePopup";
import { supabase } from "@/integrations/supabase/client";
import { useStorePrefs } from "@/contexts/StorePrefsContext";
import { Gift, Loader2, Package, Snowflake, Sparkles } from "lucide-react";

type Category = { id: string; name: string; slug: string; image_url: string | null; sort_order: number };
type Product = {
  id: string;
  name: string;
  price: number;
  stock: number;
  description: string | null;
  category: string;
  image_url: string | null;
  product_type?: string;
  account_availability?: string | null;
};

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

const SNOWFLAKES: SnowflakeItem[] = Array.from({ length: 48 }, (_, i) => {
  const left = (i * 37 + 11) % 98;
  const isGlyph = i % 3 === 0;
  const size = isGlyph ? 11 + (i % 5) * 2.5 : 4 + (i % 4) * 1.6;
  const duration = 8 + (i % 7) * 1.8;
  const delay = -((i * 2.7) % 16);
  const direction = i % 2 === 0 ? 1 : -1;
  const sway = direction * (18 + (i % 5) * 8);
  const rot = direction * (160 + (i % 4) * 70);
  const opacity = isGlyph ? 0.62 + (i % 4) * 0.08 : 0.72 + (i % 3) * 0.09;
  const glyph = isGlyph ? (i % 6 === 0 ? "❄" : "❅") : null;
  return { id: i, left, size, duration, delay, sway, rot, opacity, glyph };
});

const BULB_COLORS = [
  { color: "#ef4444", glow: "rgba(239,68,68,0.75)" },
  { color: "#facc15", glow: "rgba(250,204,21,0.75)" },
  { color: "#22c55e", glow: "rgba(34,197,94,0.75)" },
  { color: "#38bdf8", glow: "rgba(56,189,248,0.75)" },
];

const LIGHT_BULBS = Array.from({ length: 18 }, (_, i) => ({
  id: i,
  ...BULB_COLORS[i % BULB_COLORS.length],
  delay: (i % 2) * 0.65 + (i % 3) * 0.15,
  drop: i % 2 === 0 ? 6 : 10,
}));

const extractSettingText = (raw: unknown): string => {
  if (raw == null) return "";
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return "";
    try {
      const parsed = JSON.parse(trimmed);
      if (typeof parsed === "string") return parsed.trim();
      if (parsed && typeof parsed === "object") {
        const obj = parsed as Record<string, unknown>;
        const candidate = obj.value ?? obj.text ?? obj.description ?? obj.content;
        if (typeof candidate === "string") return candidate.trim();
      }
    } catch {
      return trimmed;
    }
    return trimmed;
  }
  if (typeof raw === "object") {
    const obj = raw as Record<string, unknown>;
    const candidate = obj.value ?? obj.text ?? obj.description ?? obj.content;
    if (typeof candidate === "string") return candidate.trim();
  }
  return String(raw).trim();
};

const sanitizeHtml = (html: string): string => {
  return html
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/javascript:/gi, "");
};

const hasHtmlTags = (text: string): boolean => /<[a-z][\s\S]*>/i.test(text);

const renderFormattedLine = (line: string, t: (vi: string, en?: string) => string) => {
  const tokenRegex = /(\[[^\]]+\]\([^\s)]+\)|https?:\/\/[^\s]+)/g;
  const parts = line.split(tokenRegex);

  return parts.map((part, idx) => {
    const mdMatch = part.match(/^\[([^\]]+)\]\(([^\s)]+)\)$/);
    if (mdMatch) {
      const label = mdMatch[1];
      const href = mdMatch[2];
      const isExternal = /^https?:\/\//.test(href);
      return isExternal ? (
        <a
          key={idx}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary underline underline-offset-2"
        >
          {t(label)}
        </a>
      ) : (
        <a key={idx} href={href} className="text-primary underline underline-offset-2">
          {t(label)}
        </a>
      );
    }

    if (/^https?:\/\//.test(part)) {
      return (
        <a
          key={idx}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary underline underline-offset-2"
        >
          {part}
        </a>
      );
    }

    return <Fragment key={idx}>{t(part)}</Fragment>;
  });
};

const Index = () => {
  const { formatPrice, t } = useStorePrefs();
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [shopDescription, setShopDescription] = useState<string>("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [loading, setLoading] = useState(true);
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

  useEffect(() => {
    const fetchData = async () => {
      const [productResult, categoryResult, settingResult] = await Promise.all([
        supabase.from("products").select("*").eq("status", "active").order("price"),
        supabase
          .from("categories")
          .select("id, name, slug, image_url, sort_order")
          .order("sort_order", { ascending: true })
          .order("name", { ascending: true }),
        supabase
          .from("shop_settings")
          .select("value")
          .eq("key", "shop_description")
          .maybeSingle(),
      ]);

      setProducts((productResult.data as Product[]) || []);
      setCategories((categoryResult.data as Category[]) || []);

      if (!settingResult.error && settingResult.data) {
        setShopDescription(extractSettingText(settingResult.data.value));
      }

      setLoading(false);
    };
    fetchData();
  }, []);

  const productsByCategory = useMemo(() => {
    const grouped: Record<string, Product[]> = {};
    products.forEach((product) => {
      (grouped[product.category] ||= []).push(product);
    });
    return grouped;
  }, [products]);

  const isHtmlDescription = useMemo(() => hasHtmlTags(shopDescription), [shopDescription]);

  const descriptionLines = useMemo(
    () =>
      !isHtmlDescription && shopDescription
        ? shopDescription
            .split(/\r?\n/)
            .map((line) => line.trim())
            .filter(Boolean)
        : [],
    [shopDescription, isHtmlDescription]
  );

  return (
    <div className="min-h-screen bg-background flex flex-col relative">
      {/* Animation CSS Giáng Sinh - Tuyết rơi - Đèn nháy - Tuần lộc */}
      <style>{`
        @keyframes xmas-fall {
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
        @keyframes xmas-twinkle {
          0%, 100% {
            opacity: 1;
            transform: scale(1.12);
          }
          50% {
            opacity: 0.42;
            transform: scale(0.9);
          }
        }
        @keyframes xmas-santa-fly {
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
        @keyframes xmas-spin-slow {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        .xmas-flake {
          position: absolute;
          top: 0;
          will-change: transform;
          animation-name: xmas-fall;
          animation-timing-function: linear;
          animation-iteration-count: infinite;
          user-select: none;
        }
        .xmas-flake-dot {
          border-radius: 9999px;
          background: radial-gradient(circle at 35% 35%, #ffffff 0%, #bae6fd 58%, #60a5fa 100%);
          box-shadow: 0 0 6px rgba(59, 130, 246, 0.42);
        }
        .xmas-flake-glyph {
          color: #3b82f6;
          line-height: 1;
          text-shadow: 0 0 5px rgba(186, 230, 253, 0.95), 0 1px 2px rgba(30, 64, 175, 0.2);
        }
        .dark .xmas-flake-glyph {
          color: #e0f2fe;
          text-shadow: 0 0 7px rgba(186, 230, 253, 0.9);
        }
        .xmas-bulb {
          animation: xmas-twinkle 1.4s ease-in-out infinite;
        }
        .xmas-santa-track {
          position: fixed;
          top: 108px;
          left: 0;
          z-index: 35;
          pointer-events: none;
          animation: xmas-santa-fly 26s linear infinite;
          will-change: transform, opacity;
        }
        .xmas-spin-slow {
          animation: xmas-spin-slow 8s linear infinite;
        }
      `}</style>

      {/* Lớp tuyết rơi & xe trượt tuyết phủ toàn màn hình (không cản click) */}
      {snowEnabled && (
        <>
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
                  className={`xmas-flake ${flake.glyph ? "xmas-flake-glyph" : "xmas-flake-dot"}`}
                >
                  {flake.glyph ?? ""}
                </span>
              );
            })}
          </div>

          <div aria-hidden="true" className="xmas-santa-track hidden sm:flex items-center gap-1 text-xl md:text-2xl drop-shadow-md">
            <span>🦌</span>
            <span>🦌</span>
            <span>🛷</span>
            <span>🎅</span>
            <span className="text-sm text-amber-400">✨</span>
          </div>
        </>
      )}

      {/* Nút bật/tắt hiệu ứng Noel ở góc dưới trái (né mascot góc phải) */}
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
        <Snowflake className={`h-3.5 w-3.5 ${snowEnabled ? "xmas-spin-slow text-sky-500" : ""}`} />
        <span>{snowEnabled ? t("Tuyết: Bật", "Snow: On") : t("Tuyết: Tắt", "Snow: Off")}</span>
      </button>

      <WelcomePopup />
      <Header />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 relative z-10">
        {/* Khung thông báo cửa hàng được trang trí Noel + đèn nháy + cây thông */}
        <section
          aria-label={t("Thông báo cửa hàng", "Store announcement")}
          className="storefront-announcement relative mt-2 rounded-xl border-2 border-red-300/70 bg-gradient-to-br from-card via-card to-red-50/40 px-5 pt-7 pb-4 shadow-sm dark:border-red-500/40 dark:to-red-950/20"
        >
          {/* Dây đèn nháy Giáng Sinh dọc mép trên */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-2.5 inset-x-3 h-7 overflow-visible"
          >
            <svg
              viewBox="0 0 1000 22"
              preserveAspectRatio="none"
              className="w-full h-4 text-emerald-800/80 dark:text-emerald-400/70"
            >
              <path
                d="M0,4 Q125,20 250,6 T500,6 T750,6 T1000,4"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              />
            </svg>
            <div className="absolute inset-x-2 top-0 flex items-start justify-between">
              {LIGHT_BULBS.map((bulb) => (
                <span
                  key={bulb.id}
                  className="xmas-bulb block rounded-full"
                  style={{
                    width: "9px",
                    height: "11px",
                    marginTop: `${bulb.drop}px`,
                    backgroundColor: bulb.color,
                    boxShadow: `0 0 8px 1px ${bulb.glow}`,
                    animationDelay: `${bulb.delay}s`,
                  }}
                />
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-4">
            <div className="space-y-2.5 min-w-0 flex-1">
              {/* Nhãn chúc mừng Giáng Sinh */}
              <div className="inline-flex flex-wrap items-center gap-1.5 rounded-full border border-red-200 bg-gradient-to-r from-red-500 via-rose-500 to-emerald-600 px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-wide text-white shadow-sm">
                <Gift className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {t(
                    "Giáng Sinh An Lành 2026 • Merry Christmas",
                    "Merry Christmas 2026 • Happy Holidays"
                  )}
                </span>
                <Sparkles className="h-3 w-3 shrink-0 text-amber-200" />
              </div>

              {isHtmlDescription ? (
                <div
                  className="text-sm font-bold uppercase leading-relaxed text-foreground sm:text-base"
                  dangerouslySetInnerHTML={{ __html: sanitizeHtml(shopDescription) }}
                />
              ) : descriptionLines.length > 0 ? (
                <div className="space-y-1 text-sm font-bold uppercase leading-relaxed text-foreground sm:text-base">
                  {descriptionLines.map((line, idx) => (
                    <p key={idx}>{renderFormattedLine(line, t)}</p>
                  ))}
                </div>
              ) : (
                <p className="text-sm font-bold uppercase leading-relaxed text-foreground sm:text-base">
                  {t("Đọc", "Read")}{" "}
                  <a href="/quy-dinh-nap-the" className="text-primary underline underline-offset-2">
                    {t("chính sách", "policies")}
                  </a>{" "}
                  {t("trước khi mua hàng.", "before purchasing.")}
                  <br />
                  {t("Hỗ trợ khách hàng:", "Customer support:")}{" "}
                  <a
                    href="https://discord.gg/shopkietz"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary underline underline-offset-2"
                  >
                    Discord ShopKietZ
                  </a>
                </p>
              )}
            </div>

            {/* Cây thông Noel trang trí góc phải khung thông báo */}
            <div aria-hidden="true" className="hidden sm:flex shrink-0 flex-col items-center justify-center pr-1">
              <svg viewBox="0 0 64 74" className="h-16 w-14 drop-shadow-sm">
                <polygon points="32,2 34.5,9 42,9 36,13.5 38,20.5 32,16 26,20.5 28,13.5 22,9 29.5,9" fill="#facc15" />
                <polygon points="32,12 16,32 48,32" fill="#16a34a" />
                <polygon points="32,25 11,48 53,48" fill="#15803d" />
                <polygon points="32,39 6,62 58,62" fill="#166534" />
                <rect x="26" y="62" width="12" height="10" rx="2" fill="#92400e" />
                <circle cx="27" cy="27" r="2.6" fill="#ef4444" className="xmas-bulb" />
                <circle cx="38" cy="30" r="2.4" fill="#fde047" className="xmas-bulb" style={{ animationDelay: "0.4s" }} />
                <circle cx="23" cy="43" r="2.8" fill="#38bdf8" className="xmas-bulb" style={{ animationDelay: "0.7s" }} />
                <circle cx="35" cy="41" r="2.6" fill="#ef4444" className="xmas-bulb" style={{ animationDelay: "0.2s" }} />
                <circle cx="43" cy="46" r="2.4" fill="#fde047" className="xmas-bulb" style={{ animationDelay: "0.9s" }} />
                <circle cx="19" cy="57" r="2.7" fill="#facc15" className="xmas-bulb" style={{ animationDelay: "0.5s" }} />
                <circle cx="33" cy="55" r="2.9" fill="#f43f5e" className="xmas-bulb" style={{ animationDelay: "0.8s" }} />
                <circle cx="46" cy="57" r="2.7" fill="#38bdf8" className="xmas-bulb" style={{ animationDelay: "0.3s" }} />
              </svg>
            </div>
          </div>
        </section>

        <nav aria-label={t("Lọc theo danh mục", "Filter by category")} className="flex flex-wrap gap-2">
          <button
            type="button"
            aria-pressed={selectedCategory === "all"}
            onClick={() => setSelectedCategory("all")}
            className={`inline-flex min-h-10 items-center gap-2 rounded-md border px-3 py-2 text-xs font-semibold transition-colors sm:text-sm ${
              selectedCategory === "all"
                ? "border-red-500 bg-gradient-to-r from-red-500 to-rose-600 text-white shadow-sm"
                : "border-border bg-card text-foreground hover:border-red-400 hover:text-red-500"
            }`}
          >
            <Package className="h-4 w-4 shrink-0" />
            <span>{t("Tất cả", "All")}</span>
          </button>
          {categories.map((category) => {
            const isSelected = selectedCategory === category.slug;
            return (
              <button
                key={category.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setSelectedCategory(category.slug)}
                className={`inline-flex min-h-10 items-center gap-2 rounded-md border px-3 py-2 text-xs font-semibold transition-colors sm:text-sm ${
                  isSelected
                    ? "border-red-500 bg-gradient-to-r from-red-500 to-rose-600 text-white shadow-sm"
                    : "border-border bg-card text-foreground hover:border-red-400 hover:text-red-500"
                }`}
              >
                {category.image_url ? (
                  <img src={category.image_url} alt="" className="h-5 w-5 shrink-0 object-contain" />
                ) : (
                  <Package className="h-4 w-4 shrink-0" />
                )}
                <span>{t(category.name)}</span>
              </button>
            );
          })}
        </nav>

        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : categories.length === 0 ? (
          <p className="py-12 text-center text-muted-foreground">
            {t("Chưa có danh mục nào.", "No categories available.")}
          </p>
        ) : (
          <div className="space-y-6">
            {categories
              .filter((category) => selectedCategory === "all" || category.slug === selectedCategory)
              .map((category) => {
                const categoryProducts = productsByCategory[category.name] || [];
                return (
                  <section key={category.id} id={`category-${category.slug}`}>
                    <ProductSection
                      title={t(category.name)}
                      imageUrl={category.image_url || undefined}
                      products={categoryProducts.map((product) => ({
                        id: product.id,
                        name: product.name,
                        price: formatPrice(product.price),
                        numericPrice: product.price,
                        stock: product.stock,
                        description: product.description || "",
                        product_type: product.product_type,
                        account_availability: product.account_availability,
                      }))}
                    />
                  </section>
                );
              })}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
};

export default Index;
