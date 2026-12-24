import { Fragment, useEffect, useMemo, useState } from "react";
import Header from "@/components/Header";
import ProductSection from "@/components/ProductSection";
import Footer from "@/components/Footer";
import WelcomePopup from "@/components/WelcomePopup";
import { supabase } from "@/integrations/supabase/client";
import { useStorePrefs } from "@/contexts/StorePrefsContext";
import { Gift, Loader2, Package, Snowflake, Sparkles } from "lucide-react";

type Category = {
  id: string;
  name: string;
  slug: string;
  image_url: string | null;
  sort_order: number;
};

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

const normalizeText = (text: string): string =>
  (text || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .trim();

const isChristmasGiftCategory = (category: Category): boolean => {
  const slug = normalizeText(category.slug);
  const name = normalizeText(category.name);
  return (
    slug === "qua-tang-giang-sinh" ||
    slug.includes("giang-sinh") ||
    slug.includes("noel") ||
    slug.includes("christmas") ||
    slug.includes("xmas") ||
    name.includes("giang sinh") ||
    name.includes("noel") ||
    name.includes("christmas") ||
    name.includes("xmas")
  );
};

const GIFT_BULB_COLORS = [
  { color: "#fde047", glow: "rgba(253, 224, 71, 0.95)" },
  { color: "#ff4d4f", glow: "rgba(255, 77, 79, 0.95)" },
  { color: "#4ade80", glow: "rgba(74, 222, 128, 0.95)" },
  { color: "#38bdf8", glow: "rgba(56, 189, 248, 0.95)" },
];

const GIFT_STRIP_BULBS = Array.from({ length: 16 }, (_, i) => ({
  id: i,
  ...GIFT_BULB_COLORS[i % GIFT_BULB_COLORS.length],
  delay: (i % 4) * 0.3,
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
    <div className="min-h-screen bg-background flex flex-col">
      <style>{`
        @keyframes xmas-gift-glow {
          0%, 100% {
            box-shadow: 0 8px 28px rgba(220, 38, 38, 0.34), 0 0 0 2px rgba(250, 204, 21, 0.72), inset 0 1px 0 rgba(255, 255, 255, 0.2);
          }
          50% {
            box-shadow: 0 10px 36px rgba(239, 68, 68, 0.56), 0 0 22px rgba(253, 224, 71, 0.52), 0 0 0 2.5px rgba(254, 240, 138, 0.95);
          }
        }
        @keyframes xmas-gift-shimmer {
          0% { transform: translateX(-130%); }
          60%, 100% { transform: translateX(130%); }
        }
        @keyframes xmas-gift-wiggle {
          0%, 82%, 100% { transform: rotate(0deg) scale(1); }
          86% { transform: rotate(-10deg) scale(1.1); }
          90% { transform: rotate(10deg) scale(1.1); }
          94% { transform: rotate(-6deg) scale(1.05); }
        }
        @keyframes xmas-mini-twinkle {
          0%, 100% { opacity: 1; transform: scale(1.14); }
          50% { opacity: 0.42; transform: scale(0.86); }
        }
        .xmas-mini-bulb {
          animation: xmas-mini-twinkle 1.4s ease-in-out infinite;
        }
        .xmas-gift-wiggle {
          animation: xmas-gift-wiggle 3.2s ease-in-out infinite;
          transform-origin: center;
        }
        .xmas-gift-tab {
          position: relative;
          overflow: hidden;
          background: linear-gradient(100deg, #b91c1c 0%, #ef4444 48%, #15803d 100%) !important;
          border: 2px solid #fde047 !important;
          color: #ffffff !important;
          box-shadow: 0 4px 14px rgba(220, 38, 38, 0.48), 0 0 12px rgba(250, 204, 21, 0.35);
        }
        .xmas-gift-tab::after {
          content: "";
          position: absolute;
          inset: 0;
          background: linear-gradient(110deg, transparent 22%, rgba(255, 255, 255, 0.4) 50%, transparent 78%);
          transform: translateX(-130%);
          animation: xmas-gift-shimmer 2.8s ease-in-out infinite;
          pointer-events: none;
        }
        .xmas-gift-tab:hover {
          filter: brightness(1.08);
          transform: translateY(-1px);
        }
        .xmas-gift-tab-active {
          box-shadow: 0 0 0 3px rgba(253, 224, 71, 0.85), 0 6px 20px rgba(220, 38, 38, 0.6) !important;
        }
        .xmas-gift-section {
          position: relative;
          overflow: hidden;
          background: linear-gradient(145deg, #fef2f2 0%, #fffbeb 48%, #ecfdf5 100%);
          border: 2px solid #facc15;
          animation: xmas-gift-glow 3s ease-in-out infinite;
        }
        .dark .xmas-gift-section,
        html.xmas-night .xmas-gift-section {
          background: linear-gradient(145deg, #450a0a 0%, #101f40 50%, #064e3b 100%);
          border-color: #fde047;
        }
        .xmas-gift-marquee {
          background: linear-gradient(90deg, #7f1d1d 0%, #dc2626 38%, #b91c1c 68%, #166534 100%);
          border-bottom: 1.5px solid rgba(253, 224, 71, 0.65);
        }
        .xmas-gift-empty {
          background: linear-gradient(180deg, rgba(255, 255, 255, 0.92) 0%, rgba(254, 242, 242, 0.92) 100%);
          border: 2px dashed rgba(220, 38, 38, 0.55);
        }
        .dark .xmas-gift-empty,
        html.xmas-night .xmas-gift-empty {
          background: linear-gradient(180deg, rgba(15, 23, 42, 0.88) 0%, rgba(69, 10, 10, 0.55) 100%);
          border-color: rgba(253, 224, 71, 0.65);
          color: #f8fafc;
        }
        html.xmas-night .xmas-gift-empty-title {
          color: #fef08a !important;
        }
        html.xmas-night .xmas-gift-empty-sub {
          color: #e2e8f0 !important;
        }
        /* Tự đổi thanh header/nút dùng brand-gradient bên trong ProductSection sang đỏ–vàng Noel */
        .xmas-gift-product-wrap .brand-gradient {
          background: linear-gradient(90deg, #b91c1c 0%, #dc2626 55%, #d97706 100%) !important;
          border-color: rgba(253, 224, 71, 0.55) !important;
        }
        @media (prefers-reduced-motion: reduce) {
          .xmas-mini-bulb,
          .xmas-gift-wiggle,
          .xmas-gift-tab::after,
          .xmas-gift-section {
            animation: none;
          }
        }
      `}</style>

      <WelcomePopup />
      <Header />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 relative z-10">
        {/* Khung thông báo cửa hàng kèm nhãn Noel & cây thông mini */}
        <section
          aria-label={t("Thông báo cửa hàng", "Store announcement")}
          className="storefront-announcement relative rounded-xl border-2 border-red-300/75 bg-card px-5 py-4 shadow-sm dark:border-red-500/40"
        >
          <div className="flex items-center justify-between gap-4">
            <div className="space-y-2.5 min-w-0 flex-1">
              <div className="inline-flex flex-wrap items-center gap-1.5 rounded-full bg-gradient-to-r from-red-600 via-rose-500 to-emerald-600 px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-wide text-white shadow-sm">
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

            <div aria-hidden="true" className="hidden sm:flex shrink-0 flex-col items-center justify-center pr-1">
              <svg viewBox="0 0 64 74" className="h-16 w-14 drop-shadow-sm">
                <polygon points="32,2 34.5,9 42,9 36,13.5 38,20.5 32,16 26,20.5 28,13.5 22,9 29.5,9" fill="#facc15" />
                <polygon points="32,12 16,32 48,32" fill="#16a34a" />
                <polygon points="32,25 11,48 53,48" fill="#15803d" />
                <polygon points="32,39 6,62 58,62" fill="#166534" />
                <rect x="26" y="62" width="12" height="10" rx="2" fill="#92400e" />
                <circle cx="27" cy="27" r="2.6" fill="#ef4444" className="xmas-mini-bulb" />
                <circle cx="38" cy="30" r="2.4" fill="#fde047" className="xmas-mini-bulb" style={{ animationDelay: "0.4s" }} />
                <circle cx="23" cy="43" r="2.8" fill="#38bdf8" className="xmas-mini-bulb" style={{ animationDelay: "0.7s" }} />
                <circle cx="35" cy="41" r="2.6" fill="#ef4444" className="xmas-mini-bulb" style={{ animationDelay: "0.2s" }} />
                <circle cx="43" cy="46" r="2.4" fill="#fde047" className="xmas-mini-bulb" style={{ animationDelay: "0.9s" }} />
                <circle cx="19" cy="57" r="2.7" fill="#facc15" className="xmas-mini-bulb" style={{ animationDelay: "0.5s" }} />
                <circle cx="33" cy="55" r="2.9" fill="#f43f5e" className="xmas-mini-bulb" style={{ animationDelay: "0.8s" }} />
                <circle cx="46" cy="57" r="2.7" fill="#38bdf8" className="xmas-mini-bulb" style={{ animationDelay: "0.3s" }} />
              </svg>
            </div>
          </div>
        </section>

        {/* Thanh lọc danh mục */}
        <nav aria-label={t("Lọc theo danh mục", "Filter by category")} className="flex flex-wrap gap-2">
          <button
            type="button"
            aria-pressed={selectedCategory === "all"}
            onClick={() => setSelectedCategory("all")}
            className={`inline-flex min-h-10 items-center gap-2 rounded-md border px-3 py-2 text-xs font-semibold transition-colors sm:text-sm ${
              selectedCategory === "all"
                ? "border-red-500 bg-red-600 text-white shadow-sm"
                : "border-border bg-card text-foreground hover:border-red-400 hover:text-red-500"
            }`}
          >
            <Package className="h-4 w-4 shrink-0" />
            <span>{t("Tất cả", "All")}</span>
          </button>
          {categories.map((category) => {
            const isSelected = selectedCategory === category.slug;
            const isGift = isChristmasGiftCategory(category);

            return (
              <button
                key={category.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setSelectedCategory(category.slug)}
                className={`inline-flex min-h-10 items-center gap-2 rounded-md border px-3 py-2 text-xs font-bold transition-all sm:text-sm ${
                  isGift
                    ? `xmas-gift-tab ${isSelected ? "xmas-gift-tab-active" : ""}`
                    : isSelected
                    ? "border-red-500 bg-red-600 text-white shadow-sm"
                    : "border-border bg-card text-foreground hover:border-red-400 hover:text-red-500"
                }`}
              >
                {category.image_url ? (
                  <img
                    src={category.image_url}
                    alt=""
                    className={`relative z-10 h-5 w-5 shrink-0 object-contain ${isGift ? "xmas-gift-wiggle" : ""}`}
                  />
                ) : isGift ? (
                  <Gift className="relative z-10 h-4 w-4 shrink-0 text-amber-200 xmas-gift-wiggle" />
                ) : (
                  <Package className="h-4 w-4 shrink-0" />
                )}
                <span className="relative z-10">{t(category.name)}</span>
                {isGift && (
                  <span className="relative z-10 rounded px-1.5 py-0.5 text-[10px] font-black uppercase leading-none bg-amber-300 text-red-900 shadow-sm">
                    NOEL
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Danh sách các mục sản phẩm */}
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
                const isGift = isChristmasGiftCategory(category);

                const mappedProducts = categoryProducts.map((product) => ({
                  id: product.id,
                  name: product.name,
                  price: formatPrice(product.price),
                  numericPrice: product.price,
                  stock: product.stock,
                  description: product.description || "",
                  product_type: product.product_type,
                  account_availability: product.account_availability,
                }));

                if (isGift) {
                  return (
                    <section
                      key={category.id}
                      id={`category-${category.slug}`}
                      className="xmas-gift-section rounded-2xl"
                    >
                      {/* Dải đèn nháy mini chạy dọc mép trên khung Noel */}
                      <div
                        aria-hidden="true"
                        className="flex items-center justify-around bg-emerald-950/90 px-2 py-1 border-b border-amber-300/40"
                      >
                        {GIFT_STRIP_BULBS.map((bulb) => (
                          <span
                            key={bulb.id}
                            className="xmas-mini-bulb block h-2.5 w-2.5 rounded-full"
                            style={{
                              backgroundColor: bulb.color,
                              boxShadow: `0 0 8px 2px ${bulb.glow}`,
                              animationDelay: `${bulb.delay}s`,
                            }}
                          />
                        ))}
                      </div>

                      {/* Banner tiêu đề Sự Kiện Giáng Sinh 2026 */}
                      <div className="xmas-gift-marquee flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-white">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-amber-300/80 bg-gradient-to-br from-amber-400 via-orange-500 to-red-600 shadow-md xmas-gift-wiggle">
                            {category.image_url ? (
                              <img src={category.image_url} alt="" className="h-8 w-8 object-contain" />
                            ) : (
                              <Gift className="h-6 w-6 text-white" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-amber-200">
                              <Sparkles className="h-3.5 w-3.5 shrink-0" />
                              <span>{t("Sự Kiện Giáng Sinh 2026", "Christmas Event 2026")}</span>
                            </div>
                            <h2 className="truncate text-base sm:text-lg font-black uppercase tracking-wide text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]">
                              {t(category.name)}
                            </h2>
                          </div>
                        </div>

                        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-300/15 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wide text-amber-200 shadow-sm backdrop-blur-sm">
                          <Snowflake className="h-3.5 w-3.5" />
                          <span>{t("Số lượng có hạn", "Limited Edition")}</span>
                        </span>
                      </div>

                      <div className="p-3 sm:p-4">
                        {mappedProducts.length > 0 ? (
                          <div className="xmas-gift-product-wrap">
                            <ProductSection
                              title={t(category.name)}
                              imageUrl={category.image_url || undefined}
                              products={mappedProducts}
                            />
                          </div>
                        ) : (
                          <div className="xmas-gift-empty flex flex-col items-center justify-center gap-2.5 rounded-xl px-4 py-8 text-center">
                            <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-amber-300 bg-gradient-to-br from-red-500 to-rose-600 text-white shadow-lg xmas-gift-wiggle">
                              <Gift className="h-7 w-7" />
                            </div>
                            <p className="xmas-gift-empty-title text-base font-extrabold text-red-600 dark:text-amber-300">
                              {t(
                                "Quà Tặng Giáng Sinh đang được cập nhật!",
                                "Christmas gifts are being updated!"
                              )}
                            </p>
                            <p className="xmas-gift-empty-sub max-w-md text-xs sm:text-sm text-muted-foreground">
                              {t(
                                "Sắp lên kệ những phần quà Noel giới hạn. Theo dõi Discord ShopKietZ để săn sớm nhất!",
                                "Limited Christmas drops coming soon. Follow Discord ShopKietZ for early access!"
                              )}
                            </p>
                          </div>
                        )}
                      </div>
                    </section>
                  );
                }

                return (
                  <section key={category.id} id={`category-${category.slug}`}>
                    <ProductSection
                      title={t(category.name)}
                      imageUrl={category.image_url || undefined}
                      products={mappedProducts}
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
