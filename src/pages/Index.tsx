import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Header from "@/components/Header";
import ProductSection from "@/components/ProductSection";
import Footer from "@/components/Footer";
import WelcomePopup from "@/components/WelcomePopup";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useStorePrefs } from "@/contexts/StorePrefsContext";
import { useToast } from "@/hooks/use-toast";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Gift,
  KeyRound,
  Loader2,
  Package,
  ShieldAlert,
  Snowflake,
  Sparkles,
} from "lucide-react";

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

type ClaimedGift = {
  id: string;
  title: string;
  account_data: string;
  note: string | null;
  claimed_at: string;
};

type GiftSettings = {
  enabled: boolean;
  title: string;
  description: string;
  default_note: string;
  cooldown_minutes: number;
  max_claims_per_user: number;
  min_account_age_hours: number;
  starts_at: string | null;
  ends_at: string | null;
};

type GiftEventState = "ACTIVE" | "DISABLED" | "UPCOMING" | "ENDED";

type GiftStatusResponse = {
  is_logged_in: boolean;
  event_state: GiftEventState;
  available_count: number;
  remaining_seconds: number;
  next_claim_at: string | null;
  user_claim_count: number;
  age_remaining_seconds: number;
  my_claims: ClaimedGift[];
  settings?: GiftSettings;
};

type GiftClaimResponse = {
  ok: boolean;
  error?:
    | "NOT_AUTHENTICATED"
    | "DISABLED"
    | "NOT_STARTED"
    | "ENDED"
    | "ACCOUNT_TOO_NEW"
    | "MAX_CLAIMS_REACHED"
    | "COOLDOWN"
    | "OUT_OF_STOCK"
    | string;
  account?: ClaimedGift;
  remaining_seconds?: number;
  age_remaining_seconds?: number;
  next_claim_at?: string | null;
};

const DEFAULT_GIFT_SETTINGS: GiftSettings = {
  enabled: true,
  title: "Phát Acc Blox Fruits Miễn Phí Mỗi 2 Giờ",
  description:
    "Mỗi tài khoản shop được nhận miễn phí 1 acc ngẫu nhiên sau mỗi chu kỳ. Hết thời gian chờ quay lại bấm nhận tiếp!",
  default_note: "Nhớ đổi mật khẩu ngay sau khi nhận nhé!",
  cooldown_minutes: 120,
  max_claims_per_user: 0,
  min_account_age_hours: 0,
  starts_at: null,
  ends_at: null,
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

const formatCountdown = (totalSeconds: number): string => {
  const safe = Math.max(0, totalSeconds);
  const d = Math.floor(safe / 86400);
  const h = Math.floor((safe % 86400) / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  const hms = [h, m, s].map((v) => String(v).padStart(2, "0")).join(":");
  return d > 0 ? `${d}d ${hms}` : hms;
};

const formatCooldownShort = (mins: number): string => {
  if (mins >= 1440 && mins % 1440 === 0) return `FREE ${mins / 1440}D`;
  if (mins >= 60 && mins % 60 === 0) return `FREE ${mins / 60}H`;
  return `FREE ${mins}P`;
};

const formatCooldownText = (mins: number, t: (vi: string, en?: string) => string): string => {
  if (mins >= 1440 && mins % 1440 === 0) {
    const d = mins / 1440;
    return t(`${d} ngày`, `${d}d`);
  }
  if (mins >= 60 && mins % 60 === 0) {
    const h = mins / 60;
    return t(`${h} giờ`, `${h}h`);
  }
  return t(`${mins} phút`, `${mins}m`);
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
  const { user } = useAuth();
  const { formatPrice, t } = useStorePrefs();
  const { toast } = useToast();

  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [shopDescription, setShopDescription] = useState<string>("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [loading, setLoading] = useState(true);

  // State đồng bộ theo cấu hình trang Admin
  const [giftSettings, setGiftSettings] = useState<GiftSettings>(DEFAULT_GIFT_SETTINGS);
  const [giftEventState, setGiftEventState] = useState<GiftEventState>("ACTIVE");
  const [giftAvailable, setGiftAvailable] = useState<number>(0);
  const [giftUserClaimCount, setGiftUserClaimCount] = useState<number>(0);
  const [giftNextClaimMs, setGiftNextClaimMs] = useState<number | null>(null);
  const [giftAgeUnlockMs, setGiftAgeUnlockMs] = useState<number | null>(null);
  const [giftStartMs, setGiftStartMs] = useState<number | null>(null);
  const [giftNowMs, setGiftNowMs] = useState<number>(() => Date.now());
  const [giftClaims, setGiftClaims] = useState<ClaimedGift[]>([]);
  const [justClaimed, setJustClaimed] = useState<ClaimedGift | null>(null);
  const [giftLoading, setGiftLoading] = useState<boolean>(true);
  const [giftClaiming, setGiftClaiming] = useState<boolean>(false);
  const [giftSetupPending, setGiftSetupPending] = useState<boolean>(false);
  const [showClaimHistory, setShowClaimHistory] = useState<boolean>(false);
  const [copiedGiftId, setCopiedGiftId] = useState<string | null>(null);

  const fetchGiftStatus = useCallback(async () => {
    setGiftLoading(true);
    try {
      const { data, error } = await (supabase as any).rpc("get_christmas_gift_status");
      if (error || !data) {
        setGiftSetupPending(true);
        setGiftAvailable(0);
        setGiftNextClaimMs(null);
        setGiftAgeUnlockMs(null);
        setGiftStartMs(null);
        setGiftClaims([]);
        return;
      }

      const status = data as GiftStatusResponse;
      const now = Date.now();
      setGiftNowMs(now);
      setGiftSetupPending(false);
      setGiftEventState(status.event_state || "ACTIVE");
      setGiftAvailable(Number(status.available_count || 0));
      setGiftUserClaimCount(Number(status.user_claim_count || 0));
      setGiftClaims(Array.isArray(status.my_claims) ? status.my_claims : []);

      const nextSettings: GiftSettings = status.settings
        ? { ...DEFAULT_GIFT_SETTINGS, ...status.settings }
        : DEFAULT_GIFT_SETTINGS;
      setGiftSettings(nextSettings);

      const remaining = Number(status.remaining_seconds || 0);
      setGiftNextClaimMs(remaining > 0 ? now + remaining * 1000 : null);

      const ageRemaining = Number(status.age_remaining_seconds || 0);
      setGiftAgeUnlockMs(ageRemaining > 0 ? now + ageRemaining * 1000 : null);

      if (status.event_state === "UPCOMING" && nextSettings.starts_at) {
        const startTs = new Date(nextSettings.starts_at).getTime();
        setGiftStartMs(!Number.isNaN(startTs) && startTs > now ? startTs : null);
      } else {
        setGiftStartMs(null);
      }
    } catch {
      setGiftSetupPending(true);
    } finally {
      setGiftLoading(false);
    }
  }, []);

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

  useEffect(() => {
    setJustClaimed(null);
    void fetchGiftStatus();
  }, [user?.id, fetchGiftStatus]);

  useEffect(() => {
    if (!giftNextClaimMs && !giftAgeUnlockMs && !giftStartMs) return;
    const timer = window.setInterval(() => {
      const now = Date.now();
      setGiftNowMs(now);
      if (giftNextClaimMs && now >= giftNextClaimMs) {
        setGiftNextClaimMs(null);
      }
      if (giftAgeUnlockMs && now >= giftAgeUnlockMs) {
        setGiftAgeUnlockMs(null);
      }
      if (giftStartMs && now >= giftStartMs) {
        setGiftStartMs(null);
        void fetchGiftStatus();
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [giftNextClaimMs, giftAgeUnlockMs, giftStartMs, fetchGiftStatus]);

  const giftRemainingSec = giftNextClaimMs
    ? Math.max(0, Math.ceil((giftNextClaimMs - giftNowMs) / 1000))
    : 0;
  const giftAgeRemainingSec = giftAgeUnlockMs
    ? Math.max(0, Math.ceil((giftAgeUnlockMs - giftNowMs) / 1000))
    : 0;
  const giftStartRemainingSec = giftStartMs
    ? Math.max(0, Math.ceil((giftStartMs - giftNowMs) / 1000))
    : 0;
  const giftMaxReached =
    giftSettings.max_claims_per_user > 0 &&
    giftUserClaimCount >= giftSettings.max_claims_per_user;

  const handleCopyGift = (id: string, text: string) => {
    navigator.clipboard
      ?.writeText(text)
      .then(() => {
        setCopiedGiftId(id);
        toast({ title: t("Đã copy thông tin acc!", "Account copied!") });
        window.setTimeout(() => {
          setCopiedGiftId((curr) => (curr === id ? null : curr));
        }, 2000);
      })
      .catch(() => {
        toast({
          title: t("Không tự copy được", "Copy failed"),
          description: t("Hãy bôi đen và copy thủ công.", "Please select and copy manually."),
          variant: "destructive",
        });
      });
  };

  const handleClaimGift = async () => {
    if (
      !user ||
      giftClaiming ||
      giftEventState !== "ACTIVE" ||
      giftMaxReached ||
      giftAgeRemainingSec > 0 ||
      giftRemainingSec > 0
    ) {
      return;
    }

    setGiftClaiming(true);
    try {
      const { data, error } = await (supabase as any).rpc("claim_christmas_gift");
      if (error || !data) {
        toast({
          title: t("Không thể nhận quà lúc này", "Could not claim right now"),
          description: t(
            "Kho quà chưa sẵn sàng hoặc đang bảo trì. Vui lòng thử lại sau.",
            "Gift pool is unavailable. Please try again later."
          ),
          variant: "destructive",
        });
        return;
      }

      const res = data as GiftClaimResponse;
      if (res.ok && res.account) {
        setJustClaimed(res.account);
        setShowClaimHistory(true);
        toast({
          title: t("Nhận quà Noel thành công!", "Christmas gift claimed!"),
          description: t(
            `Thông tin tài khoản đã hiện bên dưới. Quay lại sau ${formatCooldownText(giftSettings.cooldown_minutes, t)}!`,
            `Account revealed below. Come back in ${formatCooldownText(giftSettings.cooldown_minutes, t)}!`
          ),
        });
        await fetchGiftStatus();
        return;
      }

      if (res.error === "COOLDOWN") {
        const remaining = Number(res.remaining_seconds || 0);
        const now = Date.now();
        setGiftNowMs(now);
        setGiftNextClaimMs(remaining > 0 ? now + remaining * 1000 : null);
        toast({
          title: t("Chưa đủ thời gian hồi!", "Cooldown active"),
          description: `${t("Vui lòng quay lại sau", "Please wait")} ${formatCountdown(remaining)}.`,
          variant: "destructive",
        });
      } else if (res.error === "ACCOUNT_TOO_NEW") {
        const ageSec = Number(res.age_remaining_seconds || 0);
        const now = Date.now();
        setGiftNowMs(now);
        setGiftAgeUnlockMs(ageSec > 0 ? now + ageSec * 1000 : null);
        toast({
          title: t("Tài khoản shop chưa đủ tuổi", "Account too new"),
          description: `${t("Cần chờ thêm", "Wait")} ${formatCountdown(ageSec)} ${t("để nhận quà.", "before claiming.")}`,
          variant: "destructive",
        });
      } else if (res.error === "MAX_CLAIMS_REACHED") {
        await fetchGiftStatus();
        toast({
          title: t("Đã đạt giới hạn nhận quà", "Claim limit reached"),
          description: t(
            `Mỗi tài khoản chỉ được nhận tối đa ${giftSettings.max_claims_per_user} lần.`,
            `Limit is ${giftSettings.max_claims_per_user} claims per account.`
          ),
          variant: "destructive",
        });
      } else if (
        res.error === "DISABLED" ||
        res.error === "NOT_STARTED" ||
        res.error === "ENDED"
      ) {
        await fetchGiftStatus();
        toast({
          title: t("Chương trình hiện không mở nhận", "Event is not active"),
          variant: "destructive",
        });
      } else if (res.error === "OUT_OF_STOCK") {
        setGiftAvailable(0);
        toast({
          title: t("Kho quà đang tạm hết acc", "Out of free accounts"),
          description: t(
            "Admin đang bổ sung thêm acc Noel, bạn quay lại sau ít phút nhé!",
            "Admin is restocking soon, please check back shortly!"
          ),
          variant: "destructive",
        });
      } else if (res.error === "NOT_AUTHENTICATED") {
        toast({
          title: t("Vui lòng đăng nhập", "Please sign in"),
          description: t("Đăng nhập tài khoản shop để nhận quà miễn phí.", "Sign in to claim."),
          variant: "destructive",
        });
      }
    } finally {
      setGiftClaiming(false);
    }
  };

  const giftTabBadge =
    giftEventState === "DISABLED"
      ? t("TẠM ĐÓNG", "PAUSED")
      : giftEventState === "ENDED"
      ? t("ĐÃ HẾT", "ENDED")
      : giftEventState === "UPCOMING"
      ? t("SẮP MỞ", "SOON")
      : formatCooldownShort(giftSettings.cooldown_minutes);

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
        .xmas-free-box {
          background: linear-gradient(135deg, rgba(255, 255, 255, 0.96) 0%, rgba(254, 242, 242, 0.96) 60%, rgba(254, 249, 195, 0.9) 100%);
          border: 2px solid rgba(234, 179, 8, 0.72);
        }
        .dark .xmas-free-box,
        html.xmas-night .xmas-free-box {
          background: linear-gradient(135deg, rgba(15, 23, 42, 0.92) 0%, rgba(69, 10, 10, 0.72) 60%, rgba(20, 83, 45, 0.6) 100%);
          border-color: rgba(253, 224, 71, 0.65);
          color: #f8fafc;
        }
        html.xmas-night .xmas-free-title {
          color: #fef08a !important;
        }
        html.xmas-night .xmas-free-sub {
          color: #e2e8f0 !important;
        }
        .xmas-free-btn {
          background: linear-gradient(95deg, #dc2626 0%, #ea580c 52%, #ca8a04 100%);
          box-shadow: 0 6px 20px rgba(220, 38, 38, 0.42), inset 0 0 0 1px rgba(254, 240, 138, 0.65);
        }
        .xmas-free-btn:hover:not(:disabled) {
          filter: brightness(1.08);
          transform: translateY(-1px);
        }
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
                    {giftTabBadge}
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
                      {/* Dải đèn nháy mini chạy dọc mép trên */}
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

                      {/* Banner tiêu đề sự kiện */}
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

                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/70 bg-emerald-950/60 px-3 py-1 text-[11px] font-extrabold uppercase text-emerald-200">
                            <Package className="h-3.5 w-3.5" />
                            <span>
                              {giftLoading
                                ? t("Đang tải kho...", "Loading...")
                                : t(`Còn ${giftAvailable} acc free`, `${giftAvailable} free left`)}
                            </span>
                          </span>
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-300/15 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wide text-amber-200 shadow-sm backdrop-blur-sm">
                            <Clock className="h-3.5 w-3.5" />
                            <span>
                              {t(
                                `Free mỗi ${formatCooldownText(giftSettings.cooldown_minutes, t)} / nick`,
                                `1 Free / ${formatCooldownText(giftSettings.cooldown_minutes, t)}`
                              )}
                            </span>
                          </span>
                        </div>
                      </div>

                      <div className="p-3 sm:p-4 space-y-4">
                        {/* Hộp Nhận Acc Miễn Phí theo cấu hình Admin */}
                        <div className="xmas-free-box rounded-xl p-4 sm:p-5 space-y-4 shadow-sm">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div className="flex items-start gap-3.5 min-w-0">
                              <div className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border-2 border-amber-300 bg-gradient-to-br from-red-500 to-rose-600 text-white shadow-md xmas-gift-wiggle">
                                <Gift className="h-6 w-6" />
                              </div>
                              <div className="space-y-1 min-w-0">
                                <h3 className="xmas-free-title text-base sm:text-lg font-black text-red-600 dark:text-amber-300">
                                  {t(giftSettings.title)}
                                </h3>
                                <p className="xmas-free-sub text-xs sm:text-sm text-muted-foreground leading-relaxed">
                                  {giftEventState === "DISABLED"
                                    ? t(
                                        "Chương trình nhận acc miễn phí hiện đang tạm dừng. Bạn quay lại sau nhé!",
                                        "The free gift event is temporarily paused."
                                      )
                                    : giftEventState === "UPCOMING" && giftSettings.starts_at
                                    ? t(
                                        `Sự kiện mở nhận vào ${new Date(giftSettings.starts_at).toLocaleString("vi-VN")}.`,
                                        `Event opens at ${new Date(giftSettings.starts_at).toLocaleString("vi-VN")}.`
                                      )
                                    : giftEventState === "ENDED"
                                    ? t(
                                        "Chương trình phát acc miễn phí đã kết thúc. Cảm ơn bạn đã tham gia!",
                                        "The free gift event has ended. Thanks for joining!"
                                      )
                                    : t(giftSettings.description)}
                                </p>

                                {giftEventState === "ACTIVE" &&
                                  (giftSettings.max_claims_per_user > 0 ||
                                    giftSettings.min_account_age_hours > 0) && (
                                    <div className="flex flex-wrap gap-1.5 pt-1">
                                      {giftSettings.max_claims_per_user > 0 && (
                                        <span className="inline-flex items-center gap-1 rounded-md border border-amber-400/50 bg-amber-500/10 px-2 py-0.5 text-[11px] font-bold text-amber-700 dark:text-amber-200">
                                          {t(
                                            `Đã nhận: ${giftUserClaimCount}/${giftSettings.max_claims_per_user} lượt`,
                                            `Claimed: ${giftUserClaimCount}/${giftSettings.max_claims_per_user}`
                                          )}
                                        </span>
                                      )}
                                      {giftSettings.min_account_age_hours > 0 && (
                                        <span className="inline-flex items-center gap-1 rounded-md border border-sky-400/50 bg-sky-500/10 px-2 py-0.5 text-[11px] font-bold text-sky-700 dark:text-sky-200">
                                          <ShieldAlert className="h-3 w-3" />
                                          {t(
                                            `Yêu cầu nick tạo ≥ ${giftSettings.min_account_age_hours}h`,
                                            `Account age ≥ ${giftSettings.min_account_age_hours}h`
                                          )}
                                        </span>
                                      )}
                                    </div>
                                  )}
                              </div>
                            </div>

                            <div className="shrink-0 flex sm:flex-col items-stretch gap-2">
                              {giftSetupPending ? (
                                <button
                                  type="button"
                                  disabled
                                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-400/60 bg-slate-700/80 px-5 py-3 text-xs sm:text-sm font-extrabold text-amber-100 opacity-90 cursor-not-allowed"
                                >
                                  <Snowflake className="h-4 w-4" />
                                  <span>{t("Đang mở kho quà...", "Preparing pool...")}</span>
                                </button>
                              ) : giftEventState === "DISABLED" ? (
                                <button
                                  type="button"
                                  disabled
                                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-500/60 bg-slate-800/85 px-5 py-3 text-xs sm:text-sm font-bold text-slate-200 cursor-not-allowed"
                                >
                                  <Snowflake className="h-4 w-4" />
                                  <span>{t("Đang tạm dừng", "Temporarily paused")}</span>
                                </button>
                              ) : giftEventState === "UPCOMING" ? (
                                <button
                                  type="button"
                                  disabled
                                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-400/70 bg-slate-900/90 px-5 py-3 text-xs sm:text-sm font-black text-amber-300 cursor-not-allowed"
                                >
                                  <Clock className="h-4 w-4" />
                                  <span className="font-mono">
                                    {giftStartRemainingSec > 0
                                      ? `${t("Mở sau", "Opens in")} ${formatCountdown(giftStartRemainingSec)}`
                                      : t("Sắp mở", "Coming soon")}
                                  </span>
                                </button>
                              ) : giftEventState === "ENDED" ? (
                                <button
                                  type="button"
                                  disabled
                                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-500/60 bg-slate-800/85 px-5 py-3 text-xs sm:text-sm font-bold text-slate-200 cursor-not-allowed"
                                >
                                  <Gift className="h-4 w-4" />
                                  <span>{t("Đã kết thúc", "Event ended")}</span>
                                </button>
                              ) : !user ? (
                                <Link
                                  to="/dang-nhap"
                                  className="xmas-free-btn inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-xs sm:text-sm font-black uppercase tracking-wide text-white transition"
                                >
                                  <KeyRound className="h-4 w-4" />
                                  <span>{t("Đăng nhập nhận quà", "Sign in to Claim")}</span>
                                </Link>
                              ) : giftMaxReached ? (
                                <button
                                  type="button"
                                  disabled
                                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-400/60 bg-slate-900/90 px-5 py-3 text-xs sm:text-sm font-bold text-amber-200 cursor-not-allowed"
                                >
                                  <Check className="h-4 w-4" />
                                  <span>
                                    {t(
                                      `Đã nhận đủ (${giftUserClaimCount}/${giftSettings.max_claims_per_user})`,
                                      `Limit reached (${giftUserClaimCount}/${giftSettings.max_claims_per_user})`
                                    )}
                                  </span>
                                </button>
                              ) : giftAgeRemainingSec > 0 ? (
                                <button
                                  type="button"
                                  disabled
                                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-sky-400/60 bg-slate-900/90 px-5 py-3 text-xs sm:text-sm font-black text-sky-300 cursor-not-allowed"
                                >
                                  <ShieldAlert className="h-4 w-4" />
                                  <span className="font-mono">
                                    {t("Đủ tuổi sau", "Eligible in")} {formatCountdown(giftAgeRemainingSec)}
                                  </span>
                                </button>
                              ) : giftRemainingSec > 0 ? (
                                <button
                                  type="button"
                                  disabled
                                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-400/70 bg-slate-900/90 px-5 py-3 text-xs sm:text-sm font-black text-amber-300 cursor-not-allowed"
                                >
                                  <Clock className="h-4 w-4" />
                                  <span className="font-mono">
                                    {t("Nhận lại sau", "Next in")} {formatCountdown(giftRemainingSec)}
                                  </span>
                                </button>
                              ) : giftAvailable <= 0 ? (
                                <button
                                  type="button"
                                  disabled
                                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-300/60 bg-red-950/70 px-5 py-3 text-xs sm:text-sm font-bold text-red-100 cursor-not-allowed"
                                >
                                  <Package className="h-4 w-4" />
                                  <span>{t("Đang hết acc — chờ bổ sung", "Out of stock")}</span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={giftClaiming || giftLoading}
                                  onClick={handleClaimGift}
                                  className="xmas-free-btn inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3 text-xs sm:text-sm font-black uppercase tracking-wide text-white transition disabled:opacity-60"
                                >
                                  {giftClaiming ? (
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                  ) : (
                                    <Gift className="h-4 w-4" />
                                  )}
                                  <span>
                                    {giftClaiming
                                      ? t("Đang mở quà...", "Claiming...")
                                      : t("Nhận Acc Miễn Phí Ngay", "Claim Free Account")}
                                  </span>
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Hiển thị acc vừa nhận */}
                          {justClaimed && (
                            <div className="rounded-xl border-2 border-emerald-400 bg-emerald-50/95 dark:bg-emerald-950/75 p-4 space-y-2 shadow-sm">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase text-emerald-700 dark:text-emerald-300">
                                  <Sparkles className="h-4 w-4" />
                                  {t("Quà Noel vừa mở thành công!", "Gift Unlocked!")}
                                </span>
                                <span className="text-[11px] font-semibold text-emerald-700/80 dark:text-emerald-200/80">
                                  {new Date(justClaimed.claimed_at).toLocaleString("vi-VN")}
                                </span>
                              </div>
                              <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                                <code className="flex-1 break-all rounded-lg border border-emerald-300 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-bold text-slate-900 dark:text-amber-300">
                                  {justClaimed.account_data}
                                </code>
                                <button
                                  type="button"
                                  onClick={() => handleCopyGift(justClaimed.id, justClaimed.account_data)}
                                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 transition"
                                >
                                  {copiedGiftId === justClaimed.id ? (
                                    <Check className="h-3.5 w-3.5" />
                                  ) : (
                                    <Copy className="h-3.5 w-3.5" />
                                  )}
                                  <span>
                                    {copiedGiftId === justClaimed.id
                                      ? t("Đã copy", "Copied")
                                      : t("Copy Acc", "Copy")}
                                  </span>
                                </button>
                              </div>
                              {justClaimed.note && (
                                <p className="text-xs font-medium text-emerald-800 dark:text-emerald-200">
                                  {justClaimed.note}
                                </p>
                              )}
                            </div>
                          )}

                          {/* Lịch sử quà đã nhận */}
                          {user && giftClaims.length > 0 && (
                            <div className="border-t border-amber-300/40 pt-3">
                              <button
                                type="button"
                                onClick={() => setShowClaimHistory((prev) => !prev)}
                                className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-700 dark:text-amber-300 hover:underline"
                              >
                                <KeyRound className="h-3.5 w-3.5" />
                                <span>
                                  {t(
                                    `Quà Noel bạn đã nhận (${giftClaims.length})`,
                                    `Your claimed gifts (${giftClaims.length})`
                                  )}
                                </span>
                                {showClaimHistory ? (
                                  <ChevronUp className="h-3.5 w-3.5" />
                                ) : (
                                  <ChevronDown className="h-3.5 w-3.5" />
                                )}
                              </button>

                              {showClaimHistory && (
                                <div className="mt-2.5 space-y-2 max-h-60 overflow-y-auto pr-1">
                                  {giftClaims.map((claim) => (
                                    <div
                                      key={claim.id}
                                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border border-amber-300/40 bg-white/90 dark:bg-slate-900/80 px-3 py-2"
                                    >
                                      <div className="min-w-0 space-y-0.5">
                                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-muted-foreground">
                                          <span className="font-bold text-red-600 dark:text-amber-300">
                                            {claim.title}
                                          </span>
                                          <span>•</span>
                                          <span>{new Date(claim.claimed_at).toLocaleString("vi-VN")}</span>
                                        </div>
                                        <code className="block break-all text-xs font-bold text-slate-900 dark:text-white">
                                          {claim.account_data}
                                        </code>
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() => handleCopyGift(claim.id, claim.account_data)}
                                        className="inline-flex shrink-0 items-center justify-center gap-1 rounded-md border border-border bg-muted/60 px-2.5 py-1.5 text-[11px] font-bold text-foreground hover:bg-muted transition"
                                      >
                                        {copiedGiftId === claim.id ? (
                                          <Check className="h-3 w-3 text-emerald-500" />
                                        ) : (
                                          <Copy className="h-3 w-3" />
                                        )}
                                        <span>{copiedGiftId === claim.id ? t("Đã copy", "Copied") : "Copy"}</span>
                                      </button>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Sản phẩm trả phí nếu có thêm trong danh mục Quà Tặng Giáng Sinh */}
                        {mappedProducts.length > 0 && (
                          <div className="xmas-gift-product-wrap">
                            <ProductSection
                              title={t(category.name)}
                              imageUrl={category.image_url || undefined}
                              products={mappedProducts}
                            />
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
