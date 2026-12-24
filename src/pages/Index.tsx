import React, { Fragment, useCallback, useEffect, useMemo, useState } from "react";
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
  formatGiftDateTimeVN as formatDateTimeVN,
  formatGiftHourVN as formatHourVN,
  parseGiftTimestampMs,
} from "@/lib/giftTime";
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
  formatGiftDateTimeVN as formatDateTimeVN,
  formatGiftHourVN as formatHourVN,
  parseGiftTimestampMs,
} from "@/lib/giftTime";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Gift,
  Globe,
  KeyRound,
  Layers,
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
  hourly_limit: number;
  cooldown_minutes: number;
  max_claims_per_user: number;
  min_account_age_hours: number;
  max_signups_per_ip?: number;
  signup_ip_window_hours?: number;
  max_claims_per_ip_daily: number;
  enforce_ip_cooldown: boolean;
  starts_at: string | null;
  ends_at: string | null;
};

type GiftEventState = "ACTIVE" | "DISABLED" | "UPCOMING" | "ENDED";

type GiftStatusResponse = {
  is_logged_in: boolean;
  server_now?: string;
  event_state: GiftEventState;
  starts_remaining_seconds?: number;
  available_count: number;
  hourly_limit?: number;
  hourly_claimed?: number;
  hourly_remaining?: number | null;
  current_hour_at?: string | null;
  next_hour_at?: string | null;
  next_hour_remaining_seconds?: number;
  next_day_remaining_seconds?: number;
  ip_daily_limit?: number;
  ip_daily_claimed?: number;
  ip_daily_remaining?: number | null;
  ip_remaining_seconds?: number;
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
    | "IP_DAILY_LIMIT_REACHED"
    | "IP_COOLDOWN"
    | "HOURLY_LIMIT_REACHED"
    | string;
  account?: ClaimedGift;
  hourly_limit?: number;
  hourly_claimed?: number;
  hourly_remaining?: number | null;
  next_hour_at?: string | null;
  next_hour_remaining_seconds?: number;
  ip_daily_limit?: number;
  ip_daily_claimed?: number;
  next_day_remaining_seconds?: number;
  ip_remaining_seconds?: number;
  remaining_seconds?: number;
  age_remaining_seconds?: number;
  next_claim_at?: string | null;
};

const DEFAULT_GIFT_SETTINGS: GiftSettings = {
  enabled: true,
  title: "Phát Acc Blox Fruits Miễn Phí Mỗi Giờ",
  description:
    "Chỉ phát giới hạn số lượng acc mỗi khung giờ. Canh đúng đầu giờ vào săn quà ngay nhé!",
  default_note: "Nhớ đổi mật khẩu ngay sau khi nhận nhé!",
  hourly_limit: 5,
  cooldown_minutes: 120,
  max_claims_per_user: 0,
  min_account_age_hours: 0,
  max_claims_per_ip_daily: 1,
  enforce_ip_cooldown: true,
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

const CategoryGiftIcon = ({
  imageUrl,
  alt,
  imgClassName,
  fallback,
}: {
  imageUrl: string | null;
  alt: string;
  imgClassName: string;
  fallback: React.ReactNode;
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [imageUrl]);

  if (!imageUrl || failed) {
    return <>{fallback}</>;
  }

  return (
    <img
      src={imageUrl}
      alt={alt}
      onError={() => setFailed(true)}
      className={imgClassName}
    />
  );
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

  const [giftSettings, setGiftSettings] = useState<GiftSettings>(DEFAULT_GIFT_SETTINGS);
  const [giftEventState, setGiftEventState] = useState<GiftEventState>("ACTIVE");
  const [giftAvailable, setGiftAvailable] = useState<number>(0);
  const [giftHourlyRemaining, setGiftHourlyRemaining] = useState<number | null>(5);
  const [giftCurrentHourAt, setGiftCurrentHourAt] = useState<string | null>(null);
  const [giftNextHourAt, setGiftNextHourAt] = useState<string | null>(null);
  const [giftNextHourMs, setGiftNextHourMs] = useState<number | null>(null);
  const [giftNextDayMs, setGiftNextDayMs] = useState<number | null>(null);
  const [giftIpDailyRemaining, setGiftIpDailyRemaining] = useState<number | null>(1);
  const [giftIpNextClaimMs, setGiftIpNextClaimMs] = useState<number | null>(null);
  const [giftUserClaimCount, setGiftUserClaimCount] = useState<number>(0);
  const [giftNextClaimMs, setGiftNextClaimMs] = useState<number | null>(null);
  const [giftAgeUnlockMs, setGiftAgeUnlockMs] = useState<number | null>(null);
  const [giftStartMs, setGiftStartMs] = useState<number | null>(null);
  const [clockSkewMs, setClockSkewMs] = useState<number>(0);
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
        setGiftIpNextClaimMs(null);
        setGiftAgeUnlockMs(null);
        setGiftStartMs(null);
        setGiftNextHourMs(null);
        setGiftNextDayMs(null);
        setGiftClaims([]);
        return;
      }

      const status = data as GiftStatusResponse;
      const clientNow = Date.now();
      const serverTs = parseGiftTimestampMs(status.server_now, true);
      const skew = serverTs !== null ? serverTs - clientNow : 0;
      const now = clientNow + skew;

      setClockSkewMs(skew);
      setGiftNowMs(now);
      setGiftSetupPending(false);
      setGiftAvailable(Number(status.available_count || 0));
      setGiftUserClaimCount(Number(status.user_claim_count || 0));
      setGiftClaims(Array.isArray(status.my_claims) ? status.my_claims : []);

      const nextSettings: GiftSettings = status.settings
        ? {
            ...DEFAULT_GIFT_SETTINGS,
            ...status.settings,
            hourly_limit:
              status.settings.hourly_limit != null
                ? Number(status.settings.hourly_limit)
                : status.hourly_limit != null
                ? Number(status.hourly_limit)
                : 0,
            max_claims_per_ip_daily:
              status.settings.max_claims_per_ip_daily != null
                ? Number(status.settings.max_claims_per_ip_daily)
                : status.ip_daily_limit != null
                ? Number(status.ip_daily_limit)
                : 0,
            enforce_ip_cooldown: status.settings.enforce_ip_cooldown !== false,
          }
        : DEFAULT_GIFT_SETTINGS;
      setGiftSettings(nextSettings);

      const startSec = Number(status.starts_remaining_seconds || 0);
      const startTs = parseGiftTimestampMs(nextSettings.starts_at, true);
      const endTs = parseGiftTimestampMs(nextSettings.ends_at, true);

      let effectiveState: GiftEventState = status.event_state || "ACTIVE";
      if (!nextSettings.enabled) {
        effectiveState = "DISABLED";
      } else if (startSec > 0 || (startTs !== null && now < startTs)) {
        effectiveState = "UPCOMING";
      } else if (endTs !== null && now > endTs) {
        effectiveState = "ENDED";
      } else {
        effectiveState = "ACTIVE";
      }
      setGiftEventState(effectiveState);

      if (effectiveState === "UPCOMING") {
        setGiftStartMs(startSec > 0 ? now + startSec * 1000 : startTs);
      } else {
        setGiftStartMs(null);
      }

      setGiftHourlyRemaining(
        status.hourly_remaining === null || status.hourly_remaining === undefined
          ? nextSettings.hourly_limit > 0
            ? Math.max(0, nextSettings.hourly_limit - Number(status.hourly_claimed ?? 0))
            : null
          : Number(status.hourly_remaining)
      );
      setGiftCurrentHourAt(status.current_hour_at || null);
      setGiftNextHourAt(status.next_hour_at || null);

      const nextHourSec = Number(status.next_hour_remaining_seconds || 0);
      setGiftNextHourMs(
        nextSettings.hourly_limit > 0 && nextHourSec > 0 ? now + nextHourSec * 1000 : null
      );

      const nextDaySec = Number(status.next_day_remaining_seconds || 0);
      setGiftNextDayMs(
        nextSettings.max_claims_per_ip_daily > 0 && nextDaySec > 0
          ? now + nextDaySec * 1000
          : null
      );

      setGiftIpDailyRemaining(
        status.ip_daily_remaining === null || status.ip_daily_remaining === undefined
          ? nextSettings.max_claims_per_ip_daily > 0
            ? Math.max(0, nextSettings.max_claims_per_ip_daily - Number(status.ip_daily_claimed ?? 0))
            : null
          : Number(status.ip_daily_remaining)
      );

      const ipRemaining = Number(status.ip_remaining_seconds || 0);
      setGiftIpNextClaimMs(
        nextSettings.enforce_ip_cooldown && ipRemaining > 0 ? now + ipRemaining * 1000 : null
      );

      const remaining = Number(status.remaining_seconds || 0);
      setGiftNextClaimMs(remaining > 0 ? now + remaining * 1000 : null);

      const ageRemaining = Number(status.age_remaining_seconds || 0);
      setGiftAgeUnlockMs(ageRemaining > 0 ? now + ageRemaining * 1000 : null);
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
    if (
      !giftNextClaimMs &&
      !giftIpNextClaimMs &&
      !giftAgeUnlockMs &&
      !giftStartMs &&
      !giftNextHourMs &&
      !giftNextDayMs
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      const now = Date.now() + clockSkewMs;
      setGiftNowMs(now);
      if (giftNextClaimMs && now >= giftNextClaimMs) setGiftNextClaimMs(null);
      if (giftIpNextClaimMs && now >= giftIpNextClaimMs) setGiftIpNextClaimMs(null);
      if (giftAgeUnlockMs && now >= giftAgeUnlockMs) setGiftAgeUnlockMs(null);
      if (giftStartMs && now >= giftStartMs) {
        setGiftStartMs(null);
        void fetchGiftStatus();
      }
      if (giftNextHourMs && now >= giftNextHourMs) {
        setGiftNextHourMs(null);
        void fetchGiftStatus();
      }
      if (giftNextDayMs && now >= giftNextDayMs) {
        setGiftNextDayMs(null);
        void fetchGiftStatus();
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [
    clockSkewMs,
    giftNextClaimMs,
    giftIpNextClaimMs,
    giftAgeUnlockMs,
    giftStartMs,
    giftNextHourMs,
    giftNextDayMs,
    fetchGiftStatus,
  ]);

  const giftRemainingSec = giftNextClaimMs
    ? Math.max(0, Math.ceil((giftNextClaimMs - giftNowMs) / 1000))
    : 0;
  const giftIpRemainingSec = giftIpNextClaimMs
    ? Math.max(0, Math.ceil((giftIpNextClaimMs - giftNowMs) / 1000))
    : 0;
  const giftAgeRemainingSec = giftAgeUnlockMs
    ? Math.max(0, Math.ceil((giftAgeUnlockMs - giftNowMs) / 1000))
    : 0;
  const giftStartRemainingSec = giftStartMs
    ? Math.max(0, Math.ceil((giftStartMs - giftNowMs) / 1000))
    : 0;
  const giftNextHourRemainingSec = giftNextHourMs
    ? Math.max(0, Math.ceil((giftNextHourMs - giftNowMs) / 1000))
    : 0;
  const giftNextDayRemainingSec = giftNextDayMs
    ? Math.max(0, Math.ceil((giftNextDayMs - giftNowMs) / 1000))
    : 0;

  const giftMaxReached =
    giftSettings.max_claims_per_user > 0 &&
    giftUserClaimCount >= giftSettings.max_claims_per_user;

  const giftHourlyLimitActive = giftSettings.hourly_limit > 0;
  const giftEffectiveHourlyLeft = giftHourlyLimitActive
    ? Math.max(0, giftHourlyRemaining ?? 0)
    : null;
  const giftHourlyExhausted =
    giftHourlyLimitActive && (giftEffectiveHourlyLeft ?? 0) <= 0;
  const giftCurrentHourLabel = formatHourVN(giftCurrentHourAt);
  const giftNextHourLabel = formatHourVN(giftNextHourAt);

  const giftIpDailyLimitActive = giftSettings.max_claims_per_ip_daily > 0;
  const giftIpDailyExhausted =
    giftIpDailyLimitActive && (giftIpDailyRemaining ?? 0) <= 0;

  const giftHourlyProgressPct = giftHourlyLimitActive
    ? Math.min(
        100,
        Math.max(0, Math.round(((giftEffectiveHourlyLeft ?? 0) / giftSettings.hourly_limit) * 100))
      )
    : 100;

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
      giftRemainingSec > 0 ||
      giftIpDailyExhausted ||
      giftIpRemainingSec > 0 ||
      giftHourlyExhausted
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

      if (res.error === "IP_DAILY_LIMIT_REACHED") {
        await fetchGiftStatus();
        const limitNum = Number(res.ip_daily_limit ?? giftSettings.max_claims_per_ip_daily);
        const waitSec = Number(res.next_day_remaining_seconds ?? 0);
        toast({
          title: t("Mạng này đã nhận đủ hôm nay!", "IP daily limit reached!"),
          description: t(
            `Mỗi IP chỉ nhận tối đa ${limitNum} acc/ngày. Mở lại lúc 00:00 (còn ${formatCountdown(waitSec)}).`,
            `Each IP can claim at most ${limitNum} account(s) per day.`
          ),
          variant: "destructive",
        });
      } else if (res.error === "IP_COOLDOWN") {
        const ipWait = Number(res.ip_remaining_seconds || 0);
        const now = Date.now() + clockSkewMs;
        setGiftNowMs(now);
        setGiftIpNextClaimMs(ipWait > 0 ? now + ipWait * 1000 : null);
        toast({
          title: t("IP của bạn đang trong thời gian chờ!", "IP cooldown active"),
          description: t(
            `Vui lòng chờ ${formatCountdown(ipWait)} trước khi nhận tiếp trên mạng này.`,
            `Please wait ${formatCountdown(ipWait)} on this network.`
          ),
          variant: "destructive",
        });
      } else if (res.error === "HOURLY_LIMIT_REACHED") {
        await fetchGiftStatus();
        const limitNum = Number(res.hourly_limit ?? giftSettings.hourly_limit);
        const waitSec = Number(res.next_hour_remaining_seconds ?? 0);
        const nextLabel = formatHourVN(res.next_hour_at || giftNextHourAt);
        toast({
          title: t("Đợt giờ này đã phát hết!", "Hourly drop sold out!"),
          description: t(
            `Khung giờ này chỉ phát ${limitNum} acc. Canh lại lúc ${nextLabel || "đầu giờ"} (còn ${formatCountdown(waitSec)}).`,
            `Only ${limitNum} accounts are dropped per hour. Next drop at ${nextLabel || "next hour"}.`
          ),
          variant: "destructive",
        });
      } else if (res.error === "COOLDOWN") {
        const remaining = Number(res.remaining_seconds || 0);
        const now = Date.now() + clockSkewMs;
        setGiftNowMs(now);
        setGiftNextClaimMs(remaining > 0 ? now + remaining * 1000 : null);
        toast({
          title: t("Chưa đủ thời gian hồi!", "Cooldown active"),
          description: `${t("Vui lòng quay lại sau", "Please wait")} ${formatCountdown(remaining)}.`,
          variant: "destructive",
        });
      } else if (res.error === "ACCOUNT_TOO_NEW") {
        const ageSec = Number(res.age_remaining_seconds || 0);
        const now = Date.now() + clockSkewMs;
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
      : giftLoading
      ? t("FREE/H", "FREE/H")
      : giftAvailable <= 0
      ? t("HẾT KHO", "EMPTY")
      : giftHourlyLimitActive
      ? giftHourlyExhausted
        ? t("HẾT ĐỢT", "WAIT")
        : `${giftEffectiveHourlyLeft}/${giftSettings.hourly_limit}/H`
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
        .xmas-mini-bulb { animation: xmas-mini-twinkle 1.4s ease-in-out infinite; }
        .xmas-gift-wiggle { animation: xmas-gift-wiggle 3.2s ease-in-out infinite; transform-origin: center; }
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
        .xmas-gift-tab:hover { filter: brightness(1.08); transform: translateY(-1px); }
        .xmas-gift-tab-active { box-shadow: 0 0 0 3px rgba(253, 224, 71, 0.85), 0 6px 20px rgba(220, 38, 38, 0.6) !important; }
        .xmas-gift-section {
          position: relative;
          overflow: hidden;
          background: linear-gradient(145deg, #fef2f2 0%, #fffbeb 48%, #ecfdf5 100%);
          border: 2px solid #facc15;
          animation: xmas-gift-glow 3s ease-in-out infinite;
        }
        .dark .xmas-gift-section, html.xmas-night .xmas-gift-section {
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
        .dark .xmas-free-box, html.xmas-night .xmas-free-box {
          background: linear-gradient(135deg, rgba(15, 23, 42, 0.92) 0%, rgba(69, 10, 10, 0.72) 60%, rgba(20, 83, 45, 0.6) 100%);
          border-color: rgba(253, 224, 71, 0.65);
          color: #f8fafc;
        }
        html.xmas-night .xmas-free-title { color: #fef08a !important; }
        html.xmas-night .xmas-free-sub { color: #e2e8f0 !important; }
        .xmas-free-btn {
          background: linear-gradient(95deg, #dc2626 0%, #ea580c 52%, #ca8a04 100%);
          box-shadow: 0 6px 20px rgba(220, 38, 38, 0.42), inset 0 0 0 1px rgba(254, 240, 138, 0.65);
        }
        .xmas-free-btn:hover:not(:disabled) { filter: brightness(1.08); transform: translateY(-1px); }
        .xmas-gift-product-wrap .brand-gradient {
          background: linear-gradient(90deg, #b91c1c 0%, #dc2626 55%, #d97706 100%) !important;
          border-color: rgba(253, 224, 71, 0.55) !important;
        }
      `}</style>

      <WelcomePopup />
      <Header />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 relative z-10">
        <section
          aria-label={t("Thông báo cửa hàng", "Store announcement")}
          className="storefront-announcement relative rounded-xl border-2 border-red-300/75 bg-card px-5 py-4 shadow-sm dark:border-red-500/40"
        >
          <div className="flex items-center justify-between gap-4">
            <div className="space-y-2.5 min-w-0 flex-1">
              <div className="inline-flex flex-wrap items-center gap-1.5 rounded-full bg-gradient-to-r from-red-600 via-rose-500 to-emerald-600 px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-wide text-white shadow-sm">
                <Gift className="h-3.5 w-3.5 shrink-0" />
                <span>{t("Giáng Sinh An Lành 2026 • Merry Christmas", "Merry Christmas 2026")}</span>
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
                </p>
              )}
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
                <CategoryGiftIcon
                  imageUrl={category.image_url}
                  alt=""
                  imgClassName={`relative z-10 h-5 w-5 shrink-0 object-contain ${isGift ? "xmas-gift-wiggle" : ""}`}
                  fallback={
                    isGift ? (
                      <Gift className="relative z-10 h-4 w-4 shrink-0 text-amber-200 xmas-gift-wiggle" />
                    ) : (
                      <Package className="h-4 w-4 shrink-0" />
                    )
                  }
                />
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

                if (!isGift) {
                  return (
                    <section key={category.id} id={`category-${category.slug}`}>
                      <ProductSection
                        title={t(category.name)}
                        imageUrl={category.image_url || undefined}
                        products={mappedProducts}
                      />
                    </section>
                  );
                }

                return (
                  <section key={category.id} id={`category-${category.slug}`} className="xmas-gift-section rounded-2xl">
                    <div aria-hidden="true" className="flex items-center justify-around bg-emerald-950/90 px-2 py-1 border-b border-amber-300/40">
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

                    <div className="xmas-gift-marquee flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-white">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-amber-300/80 bg-gradient-to-br from-amber-400 via-orange-500 to-red-600 shadow-md xmas-gift-wiggle overflow-hidden">
                          <CategoryGiftIcon
                            imageUrl={category.image_url}
                            alt={t(category.name)}
                            imgClassName="h-9 w-9 object-contain"
                            fallback={<Gift className="h-6 w-6 text-white" />}
                          />
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-amber-200">
                            <Sparkles className="h-3.5 w-3.5 shrink-0" />
                            <span>{t("Sự Kiện Giáng Sinh 2026", "Christmas Event 2026")}</span>
                          </div>
                          <h2 className="truncate text-base sm:text-lg font-black uppercase tracking-wide text-white">
                            {t(category.name)}
                          </h2>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {giftEventState === "ACTIVE" && giftHourlyLimitActive && (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-400/20 px-3 py-1 text-[11px] font-extrabold uppercase text-amber-100">
                            <Layers className="h-3.5 w-3.5" />
                            <span>
                              {giftLoading
                                ? t("Đang tải...", "Loading...")
                                : t(
                                    `Đợt ${giftCurrentHourLabel || "giờ này"}: còn ${giftEffectiveHourlyLeft}/${giftSettings.hourly_limit}`,
                                    `Hour ${giftCurrentHourLabel || "now"}: ${giftEffectiveHourlyLeft}/${giftSettings.hourly_limit}`
                                  )}
                            </span>
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/70 bg-emerald-950/60 px-3 py-1 text-[11px] font-extrabold uppercase text-emerald-200">
                          <Package className="h-3.5 w-3.5" />
                          <span>{t(`Tổng kho: ${giftAvailable}`, `Stock: ${giftAvailable}`)}</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-300/70 bg-slate-950/55 px-3 py-1 text-[11px] font-extrabold uppercase text-sky-200">
                          <Clock className="h-3.5 w-3.5" />
                          <span className="font-mono">
                            {giftEventState === "UPCOMING"
                              ? t(`Chờ mở (${formatCountdown(giftStartRemainingSec)})`, `Opens in ${formatCountdown(giftStartRemainingSec)}`)
                              : giftHourlyLimitActive && giftNextHourRemainingSec > 0
                              ? t(`Reset ${giftNextHourLabel} (${formatCountdown(giftNextHourRemainingSec)})`, `Next ${giftNextHourLabel}`)
                              : t(`Hồi ${formatCooldownText(giftSettings.cooldown_minutes, t)}/nick`, `${formatCooldownText(giftSettings.cooldown_minutes, t)}/user`)}
                          </span>
                        </span>
                      </div>
                    </div>

                    <div className="p-3 sm:p-4 space-y-4">
                      <div className="xmas-free-box rounded-xl p-4 sm:p-5 space-y-4 shadow-sm">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                          <div className="flex items-start gap-3.5 min-w-0 flex-1">
                            <div className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border-2 border-amber-300 bg-gradient-to-br from-red-500 to-rose-600 text-white shadow-md xmas-gift-wiggle overflow-hidden">
                              <CategoryGiftIcon
                                imageUrl={category.image_url}
                                alt={t(category.name)}
                                imgClassName="h-10 w-10 object-contain"
                                fallback={<Gift className="h-6 w-6" />}
                              />
                            </div>
                            <div className="space-y-1.5 min-w-0 flex-1">
                              <h3 className="xmas-free-title text-base sm:text-lg font-black text-red-600 dark:text-amber-300">
                                {t(giftSettings.title)}
                              </h3>
                              <p className="xmas-free-sub text-xs sm:text-sm text-muted-foreground leading-relaxed">
                                {giftEventState === "DISABLED"
                                  ? t("Chương trình hiện đang tạm dừng.", "Event is temporarily paused.")
                                  : giftEventState === "UPCOMING" && giftSettings.starts_at
                                  ? t(`Sự kiện mở nhận vào ${formatDateTimeVN(giftSettings.starts_at)}.`, `Opens at ${formatDateTimeVN(giftSettings.starts_at)}.`)
                                  : giftEventState === "ENDED"
                                  ? t("Chương trình đã kết thúc.", "Event has ended.")
                                  : t(giftSettings.description)}
                              </p>

                              {giftEventState === "ACTIVE" && giftHourlyLimitActive && !giftSetupPending && (
                                <div className="max-w-md pt-1 space-y-1">
                                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold">
                                    <span className="text-red-600 dark:text-amber-300">
                                      {giftHourlyExhausted
                                        ? t(`Đã phát hết ${giftSettings.hourly_limit}/${giftSettings.hourly_limit} khung ${giftCurrentHourLabel || "này"}`, `Sold out this hour`)
                                        : t(`Còn ${giftEffectiveHourlyLeft}/${giftSettings.hourly_limit} khung ${giftCurrentHourLabel || "này"}`, `${giftEffectiveHourlyLeft}/${giftSettings.hourly_limit} left`)}
                                    </span>
                                    {giftNextHourLabel && giftNextHourRemainingSec > 0 && (
                                      <span className="font-mono text-muted-foreground">
                                        {t("Mở đợt mới lúc", "Refills at")} {giftNextHourLabel}
                                      </span>
                                    )}
                                  </div>
                                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800 border border-amber-400/40">
                                    <div
                                      className={`h-full rounded-full transition-all duration-500 ${
                                        giftHourlyExhausted
                                          ? "bg-slate-400 dark:bg-slate-600"
                                          : "bg-gradient-to-r from-red-500 via-amber-400 to-emerald-500"
                                      }`}
                                      style={{ width: `${giftHourlyProgressPct}%` }}
                                    />
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="shrink-0 flex sm:flex-col items-stretch gap-2">
                            {giftSetupPending ? (
                              <button type="button" disabled className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-400/60 bg-slate-700/80 px-5 py-3 text-xs sm:text-sm font-extrabold text-amber-100 cursor-not-allowed">
                                <Snowflake className="h-4 w-4" />
                                <span>{t("Đang mở kho quà...", "Preparing pool...")}</span>
                              </button>
                            ) : giftEventState === "DISABLED" ? (
                              <button type="button" disabled className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-500/60 bg-slate-800/85 px-5 py-3 text-xs sm:text-sm font-bold text-slate-200 cursor-not-allowed">
                                <Snowflake className="h-4 w-4" />
                                <span>{t("Đang tạm dừng", "Paused")}</span>
                              </button>
                            ) : giftEventState === "UPCOMING" ? (
                              <button type="button" disabled className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-400/70 bg-slate-900/90 px-5 py-3 text-xs sm:text-sm font-black text-amber-300 cursor-not-allowed">
                                <Clock className="h-4 w-4" />
                                <span className="font-mono">
                                  {giftStartRemainingSec > 0 ? `${t("Mở sau", "Opens in")} ${formatCountdown(giftStartRemainingSec)}` : t("Sắp mở", "Soon")}
                                </span>
                              </button>
                            ) : giftEventState === "ENDED" ? (
                              <button type="button" disabled className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-500/60 bg-slate-800/85 px-5 py-3 text-xs sm:text-sm font-bold text-slate-200 cursor-not-allowed">
                                <Gift className="h-4 w-4" />
                                <span>{t("Đã kết thúc", "Ended")}</span>
                              </button>
                            ) : !user ? (
                              <Link to="/dang-nhap" className="xmas-free-btn inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-xs sm:text-sm font-black uppercase tracking-wide text-white transition">
                                <KeyRound className="h-4 w-4" />
                                <span>{t("Đăng nhập nhận quà", "Sign in to Claim")}</span>
                              </Link>
                            ) : giftMaxReached ? (
                              <button type="button" disabled className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-400/60 bg-slate-900/90 px-5 py-3 text-xs sm:text-sm font-bold text-amber-200 cursor-not-allowed">
                                <Check className="h-4 w-4" />
                                <span>{t("Đã nhận đủ", "Limit reached")}</span>
                              </button>
                            ) : giftAgeRemainingSec > 0 ? (
                              <button type="button" disabled className="inline-flex items-center justify-center gap-2 rounded-xl border border-sky-400/60 bg-slate-900/90 px-5 py-3 text-xs sm:text-sm font-black text-sky-300 cursor-not-allowed">
                                <ShieldAlert className="h-4 w-4" />
                                <span className="font-mono">{formatCountdown(giftAgeRemainingSec)}</span>
                              </button>
                            ) : giftRemainingSec > 0 ? (
                              <button type="button" disabled className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-400/70 bg-slate-900/90 px-5 py-3 text-xs sm:text-sm font-black text-amber-300 cursor-not-allowed">
                                <Clock className="h-4 w-4" />
                                <span className="font-mono">{formatCountdown(giftRemainingSec)}</span>
                              </button>
                            ) : giftAvailable <= 0 ? (
                              <button type="button" disabled className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-300/60 bg-red-950/70 px-5 py-3 text-xs sm:text-sm font-bold text-red-100 cursor-not-allowed">
                                <Package className="h-4 w-4" />
                                <span>{t("Đang hết acc", "Out of stock")}</span>
                              </button>
                            ) : giftIpDailyExhausted ? (
                              <button type="button" disabled className="inline-flex items-center justify-center gap-2 rounded-xl border border-sky-400/70 bg-slate-900/90 px-5 py-3 text-xs sm:text-sm font-black text-sky-300 cursor-not-allowed">
                                <Globe className="h-4 w-4" />
                                <span className="font-mono">{formatCountdown(giftNextDayRemainingSec)}</span>
                              </button>
                            ) : giftIpRemainingSec > 0 ? (
                              <button type="button" disabled className="inline-flex items-center justify-center gap-2 rounded-xl border border-sky-400/70 bg-slate-900/90 px-5 py-3 text-xs sm:text-sm font-black text-sky-300 cursor-not-allowed">
                                <Globe className="h-4 w-4" />
                                <span className="font-mono">{formatCountdown(giftIpRemainingSec)}</span>
                              </button>
                            ) : giftHourlyExhausted ? (
                              <button type="button" disabled className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-400/70 bg-slate-900/90 px-5 py-3 text-xs sm:text-sm font-black text-amber-300 cursor-not-allowed">
                                <Clock className="h-4 w-4" />
                                <span className="font-mono">{formatCountdown(giftNextHourRemainingSec)}</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={giftClaiming || giftLoading}
                                onClick={handleClaimGift}
                                className="xmas-free-btn inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3 text-xs sm:text-sm font-black uppercase tracking-wide text-white transition disabled:opacity-60"
                              >
                                {giftClaiming ? <Loader2 className="h-4 w-4 animate-spin" /> : <Gift className="h-4 w-4" />}
                                <span>{giftClaiming ? t("Đang mở quà...", "Claiming...") : t("Nhận Acc Miễn Phí Ngay", "Claim Free Account")}</span>
                              </button>
                            )}
                          </div>
                        </div>

                        {justClaimed && (
                          <div className="rounded-xl border-2 border-emerald-400 bg-emerald-50/95 dark:bg-emerald-950/75 p-4 space-y-2 shadow-sm">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase text-emerald-700 dark:text-emerald-300">
                                <Sparkles className="h-4 w-4" />
                                {t("Quà Noel vừa mở thành công!", "Gift Unlocked!")}
                              </span>
                              <span className="text-[11px] font-semibold text-emerald-700/80 dark:text-emerald-200/80">
                                {formatDateTimeVN(justClaimed.claimed_at)}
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
                                {copiedGiftId === justClaimed.id ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                                <span>{copiedGiftId === justClaimed.id ? t("Đã copy", "Copied") : t("Copy Acc", "Copy")}</span>
                              </button>
                            </div>
                            {justClaimed.note && (
                              <p className="text-xs font-medium text-emerald-800 dark:text-emerald-200">
                                {justClaimed.note}
                              </p>
                            )}
                          </div>
                        )}

                        {user && giftClaims.length > 0 && (
                          <div className="border-t border-amber-300/40 pt-3">
                            <button
                              type="button"
                              onClick={() => setShowClaimHistory((prev) => !prev)}
                              className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-700 dark:text-amber-300 hover:underline"
                            >
                              <KeyRound className="h-3.5 w-3.5" />
                              <span>{t(`Quà Noel bạn đã nhận (${giftClaims.length})`, `Your claimed gifts (${giftClaims.length})`)}</span>
                              {showClaimHistory ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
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
                                        <span className="font-bold text-red-600 dark:text-amber-300">{claim.title}</span>
                                        <span>•</span>
                                        <span>{formatDateTimeVN(claim.claimed_at)}</span>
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
                                      {copiedGiftId === claim.id ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                                      <span>{copiedGiftId === claim.id ? t("Đã copy", "Copied") : "Copy"}</span>
                                    </button>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>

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
              })}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
};

export default Index;
  formatGiftHourVN as formatHourVN,
  parseGiftTimestampMs,
} from "@/lib/giftTime";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Gift,
  Globe,
  KeyRound,
  Layers,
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
  hourly_limit: number;
  cooldown_minutes: number;
  max_claims_per_user: number;
  min_account_age_hours: number;
  max_signups_per_ip?: number;
  signup_ip_window_hours?: number;
  max_claims_per_ip_daily: number;
  enforce_ip_cooldown: boolean;
  starts_at: string | null;
  ends_at: string | null;
};

type GiftEventState = "ACTIVE" | "DISABLED" | "UPCOMING" | "ENDED";

type GiftStatusResponse = {
  is_logged_in: boolean;
  server_now?: string;
  event_state: GiftEventState;
  starts_remaining_seconds?: number;
  available_count: number;
  hourly_limit?: number;
  hourly_claimed?: number;
  hourly_remaining?: number | null;
  current_hour_at?: string | null;
  next_hour_at?: string | null;
  next_hour_remaining_seconds?: number;
  next_day_remaining_seconds?: number;
  ip_daily_limit?: number;
  ip_daily_claimed?: number;
  ip_daily_remaining?: number | null;
  ip_remaining_seconds?: number;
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
    | "IP_DAILY_LIMIT_REACHED"
    | "IP_COOLDOWN"
    | "HOURLY_LIMIT_REACHED"
    | string;
  account?: ClaimedGift;
  hourly_limit?: number;
  hourly_claimed?: number;
  hourly_remaining?: number | null;
  next_hour_at?: string | null;
  next_hour_remaining_seconds?: number;
  ip_daily_limit?: number;
  ip_daily_claimed?: number;
  next_day_remaining_seconds?: number;
  ip_remaining_seconds?: number;
  remaining_seconds?: number;
  age_remaining_seconds?: number;
  next_claim_at?: string | null;
};

const DEFAULT_GIFT_SETTINGS: GiftSettings = {
  enabled: true,
  title: "Phát Acc Blox Fruits Miễn Phí Mỗi Giờ",
  description:
    "Chỉ phát giới hạn số lượng acc mỗi khung giờ. Canh đúng đầu giờ vào săn quà ngay nhé!",
  default_note: "Nhớ đổi mật khẩu ngay sau khi nhận nhé!",
  hourly_limit: 5,
  cooldown_minutes: 120,
  max_claims_per_user: 0,
  min_account_age_hours: 0,
  max_claims_per_ip_daily: 1,
  enforce_ip_cooldown: true,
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

  const [giftSettings, setGiftSettings] = useState<GiftSettings>(DEFAULT_GIFT_SETTINGS);
  const [giftEventState, setGiftEventState] = useState<GiftEventState>("ACTIVE");
  const [giftAvailable, setGiftAvailable] = useState<number>(0);
  const [giftHourlyRemaining, setGiftHourlyRemaining] = useState<number | null>(5);
  const [giftCurrentHourAt, setGiftCurrentHourAt] = useState<string | null>(null);
  const [giftNextHourAt, setGiftNextHourAt] = useState<string | null>(null);
  const [giftNextHourMs, setGiftNextHourMs] = useState<number | null>(null);
  const [giftNextDayMs, setGiftNextDayMs] = useState<number | null>(null);
  const [giftIpDailyRemaining, setGiftIpDailyRemaining] = useState<number | null>(1);
  const [giftIpNextClaimMs, setGiftIpNextClaimMs] = useState<number | null>(null);
  const [giftUserClaimCount, setGiftUserClaimCount] = useState<number>(0);
  const [giftNextClaimMs, setGiftNextClaimMs] = useState<number | null>(null);
  const [giftAgeUnlockMs, setGiftAgeUnlockMs] = useState<number | null>(null);
  const [giftStartMs, setGiftStartMs] = useState<number | null>(null);
  const [clockSkewMs, setClockSkewMs] = useState<number>(0);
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
        setGiftIpNextClaimMs(null);
        setGiftAgeUnlockMs(null);
        setGiftStartMs(null);
        setGiftNextHourMs(null);
        setGiftNextDayMs(null);
        setGiftClaims([]);
        return;
      }

      const status = data as GiftStatusResponse;
      const clientNow = Date.now();
      const serverTs = parseGiftTimestampMs(status.server_now, true);
      const skew = serverTs !== null ? serverTs - clientNow : 0;
      const now = clientNow + skew;

      setClockSkewMs(skew);
      setGiftNowMs(now);
      setGiftSetupPending(false);
      setGiftAvailable(Number(status.available_count || 0));
      setGiftUserClaimCount(Number(status.user_claim_count || 0));
      setGiftClaims(Array.isArray(status.my_claims) ? status.my_claims : []);

      const nextSettings: GiftSettings = status.settings
        ? {
            ...DEFAULT_GIFT_SETTINGS,
            ...status.settings,
            hourly_limit:
              status.settings.hourly_limit != null
                ? Number(status.settings.hourly_limit)
                : status.hourly_limit != null
                ? Number(status.hourly_limit)
                : 0,
            max_claims_per_ip_daily:
              status.settings.max_claims_per_ip_daily != null
                ? Number(status.settings.max_claims_per_ip_daily)
                : status.ip_daily_limit != null
                ? Number(status.ip_daily_limit)
                : 0,
            enforce_ip_cooldown: status.settings.enforce_ip_cooldown !== false,
          }
        : DEFAULT_GIFT_SETTINGS;
      setGiftSettings(nextSettings);

      const startSec = Number(status.starts_remaining_seconds || 0);
      const startTs = parseGiftTimestampMs(nextSettings.starts_at, true);
      const endTs = parseGiftTimestampMs(nextSettings.ends_at, true);

      let effectiveState: GiftEventState = status.event_state || "ACTIVE";
      if (!nextSettings.enabled) {
        effectiveState = "DISABLED";
      } else if (startSec > 0 || (startTs !== null && now < startTs)) {
        effectiveState = "UPCOMING";
      } else if (endTs !== null && now > endTs) {
        effectiveState = "ENDED";
      } else {
        effectiveState = "ACTIVE";
      }
      setGiftEventState(effectiveState);

      if (effectiveState === "UPCOMING") {
        setGiftStartMs(startSec > 0 ? now + startSec * 1000 : startTs);
      } else {
        setGiftStartMs(null);
      }

      setGiftHourlyRemaining(
        status.hourly_remaining === null || status.hourly_remaining === undefined
          ? nextSettings.hourly_limit > 0
            ? Math.max(0, nextSettings.hourly_limit - Number(status.hourly_claimed ?? 0))
            : null
          : Number(status.hourly_remaining)
      );
      setGiftCurrentHourAt(status.current_hour_at || null);
      setGiftNextHourAt(status.next_hour_at || null);

      const nextHourSec = Number(status.next_hour_remaining_seconds || 0);
      setGiftNextHourMs(
        nextSettings.hourly_limit > 0 && nextHourSec > 0 ? now + nextHourSec * 1000 : null
      );

      const nextDaySec = Number(status.next_day_remaining_seconds || 0);
      setGiftNextDayMs(
        nextSettings.max_claims_per_ip_daily > 0 && nextDaySec > 0
          ? now + nextDaySec * 1000
          : null
      );

      setGiftIpDailyRemaining(
        status.ip_daily_remaining === null || status.ip_daily_remaining === undefined
          ? nextSettings.max_claims_per_ip_daily > 0
            ? Math.max(0, nextSettings.max_claims_per_ip_daily - Number(status.ip_daily_claimed ?? 0))
            : null
          : Number(status.ip_daily_remaining)
      );

      const ipRemaining = Number(status.ip_remaining_seconds || 0);
      setGiftIpNextClaimMs(
        nextSettings.enforce_ip_cooldown && ipRemaining > 0 ? now + ipRemaining * 1000 : null
      );

      const remaining = Number(status.remaining_seconds || 0);
      setGiftNextClaimMs(remaining > 0 ? now + remaining * 1000 : null);

      const ageRemaining = Number(status.age_remaining_seconds || 0);
      setGiftAgeUnlockMs(ageRemaining > 0 ? now + ageRemaining * 1000 : null);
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
    if (
      !giftNextClaimMs &&
      !giftIpNextClaimMs &&
      !giftAgeUnlockMs &&
      !giftStartMs &&
      !giftNextHourMs &&
      !giftNextDayMs
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      const now = Date.now() + clockSkewMs;
      setGiftNowMs(now);
      if (giftNextClaimMs && now >= giftNextClaimMs) setGiftNextClaimMs(null);
      if (giftIpNextClaimMs && now >= giftIpNextClaimMs) setGiftIpNextClaimMs(null);
      if (giftAgeUnlockMs && now >= giftAgeUnlockMs) setGiftAgeUnlockMs(null);
      if (giftStartMs && now >= giftStartMs) {
        setGiftStartMs(null);
        void fetchGiftStatus();
      }
      if (giftNextHourMs && now >= giftNextHourMs) {
        setGiftNextHourMs(null);
        void fetchGiftStatus();
      }
      if (giftNextDayMs && now >= giftNextDayMs) {
        setGiftNextDayMs(null);
        void fetchGiftStatus();
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [
    clockSkewMs,
    giftNextClaimMs,
    giftIpNextClaimMs,
    giftAgeUnlockMs,
    giftStartMs,
    giftNextHourMs,
    giftNextDayMs,
    fetchGiftStatus,
  ]);

  const giftRemainingSec = giftNextClaimMs
    ? Math.max(0, Math.ceil((giftNextClaimMs - giftNowMs) / 1000))
    : 0;
  const giftIpRemainingSec = giftIpNextClaimMs
    ? Math.max(0, Math.ceil((giftIpNextClaimMs - giftNowMs) / 1000))
    : 0;
  const giftAgeRemainingSec = giftAgeUnlockMs
    ? Math.max(0, Math.ceil((giftAgeUnlockMs - giftNowMs) / 1000))
    : 0;
  const giftStartRemainingSec = giftStartMs
    ? Math.max(0, Math.ceil((giftStartMs - giftNowMs) / 1000))
    : 0;
  const giftNextHourRemainingSec = giftNextHourMs
    ? Math.max(0, Math.ceil((giftNextHourMs - giftNowMs) / 1000))
    : 0;
  const giftNextDayRemainingSec = giftNextDayMs
    ? Math.max(0, Math.ceil((giftNextDayMs - giftNowMs) / 1000))
    : 0;

  const giftMaxReached =
    giftSettings.max_claims_per_user > 0 &&
    giftUserClaimCount >= giftSettings.max_claims_per_user;

  const giftHourlyLimitActive = giftSettings.hourly_limit > 0;
  const giftEffectiveHourlyLeft = giftHourlyLimitActive
    ? Math.max(0, giftHourlyRemaining ?? 0)
    : null;
  const giftHourlyExhausted =
    giftHourlyLimitActive && (giftEffectiveHourlyLeft ?? 0) <= 0;
  const giftCurrentHourLabel = formatHourVN(giftCurrentHourAt);
  const giftNextHourLabel = formatHourVN(giftNextHourAt);

  const giftIpDailyLimitActive = giftSettings.max_claims_per_ip_daily > 0;
  const giftIpDailyExhausted =
    giftIpDailyLimitActive && (giftIpDailyRemaining ?? 0) <= 0;

  const giftHourlyProgressPct = giftHourlyLimitActive
    ? Math.min(
        100,
        Math.max(0, Math.round(((giftEffectiveHourlyLeft ?? 0) / giftSettings.hourly_limit) * 100))
      )
    : 100;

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
      giftRemainingSec > 0 ||
      giftIpDailyExhausted ||
      giftIpRemainingSec > 0 ||
      giftHourlyExhausted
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

      if (res.error === "IP_DAILY_LIMIT_REACHED") {
        await fetchGiftStatus();
        const limitNum = Number(res.ip_daily_limit ?? giftSettings.max_claims_per_ip_daily);
        const waitSec = Number(res.next_day_remaining_seconds ?? 0);
        toast({
          title: t("Mạng này đã nhận đủ hôm nay!", "IP daily limit reached!"),
          description: t(
            `Mỗi IP chỉ nhận tối đa ${limitNum} acc/ngày. Mở lại lúc 00:00 (còn ${formatCountdown(waitSec)}).`,
            `Each IP can claim at most ${limitNum} account(s) per day.`
          ),
          variant: "destructive",
        });
      } else if (res.error === "IP_COOLDOWN") {
        const ipWait = Number(res.ip_remaining_seconds || 0);
        const now = Date.now() + clockSkewMs;
        setGiftNowMs(now);
        setGiftIpNextClaimMs(ipWait > 0 ? now + ipWait * 1000 : null);
        toast({
          title: t("IP của bạn đang trong thời gian chờ!", "IP cooldown active"),
          description: t(
            `Vui lòng chờ ${formatCountdown(ipWait)} trước khi nhận tiếp trên mạng này.`,
            `Please wait ${formatCountdown(ipWait)} on this network.`
          ),
          variant: "destructive",
        });
      } else if (res.error === "HOURLY_LIMIT_REACHED") {
        await fetchGiftStatus();
        const limitNum = Number(res.hourly_limit ?? giftSettings.hourly_limit);
        const waitSec = Number(res.next_hour_remaining_seconds ?? 0);
        const nextLabel = formatHourVN(res.next_hour_at || giftNextHourAt);
        toast({
          title: t("Đợt giờ này đã phát hết!", "Hourly drop sold out!"),
          description: t(
            `Khung giờ này chỉ phát ${limitNum} acc. Canh lại lúc ${nextLabel || "đầu giờ"} (còn ${formatCountdown(waitSec)}).`,
            `Only ${limitNum} accounts are dropped per hour. Next drop at ${nextLabel || "next hour"}.`
          ),
          variant: "destructive",
        });
      } else if (res.error === "COOLDOWN") {
        const remaining = Number(res.remaining_seconds || 0);
        const now = Date.now() + clockSkewMs;
        setGiftNowMs(now);
        setGiftNextClaimMs(remaining > 0 ? now + remaining * 1000 : null);
        toast({
          title: t("Chưa đủ thời gian hồi!", "Cooldown active"),
          description: `${t("Vui lòng quay lại sau", "Please wait")} ${formatCountdown(remaining)}.`,
          variant: "destructive",
        });
      } else if (res.error === "ACCOUNT_TOO_NEW") {
        const ageSec = Number(res.age_remaining_seconds || 0);
        const now = Date.now() + clockSkewMs;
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
      : giftLoading
      ? t("FREE/H", "FREE/H")
      : giftAvailable <= 0
      ? t("HẾT KHO", "EMPTY")
      : giftHourlyLimitActive
      ? giftHourlyExhausted
        ? t("HẾT ĐỢT", "WAIT")
        : `${giftEffectiveHourlyLeft}/${giftSettings.hourly_limit}/H`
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
        .xmas-mini-bulb { animation: xmas-mini-twinkle 1.4s ease-in-out infinite; }
        .xmas-gift-wiggle { animation: xmas-gift-wiggle 3.2s ease-in-out infinite; transform-origin: center; }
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
        .xmas-gift-tab:hover { filter: brightness(1.08); transform: translateY(-1px); }
        .xmas-gift-tab-active { box-shadow: 0 0 0 3px rgba(253, 224, 71, 0.85), 0 6px 20px rgba(220, 38, 38, 0.6) !important; }
        .xmas-gift-section {
          position: relative;
          overflow: hidden;
          background: linear-gradient(145deg, #fef2f2 0%, #fffbeb 48%, #ecfdf5 100%);
          border: 2px solid #facc15;
          animation: xmas-gift-glow 3s ease-in-out infinite;
        }
        .dark .xmas-gift-section, html.xmas-night .xmas-gift-section {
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
        .dark .xmas-free-box, html.xmas-night .xmas-free-box {
          background: linear-gradient(135deg, rgba(15, 23, 42, 0.92) 0%, rgba(69, 10, 10, 0.72) 60%, rgba(20, 83, 45, 0.6) 100%);
          border-color: rgba(253, 224, 71, 0.65);
          color: #f8fafc;
        }
        html.xmas-night .xmas-free-title { color: #fef08a !important; }
        html.xmas-night .xmas-free-sub { color: #e2e8f0 !important; }
        .xmas-free-btn {
          background: linear-gradient(95deg, #dc2626 0%, #ea580c 52%, #ca8a04 100%);
          box-shadow: 0 6px 20px rgba(220, 38, 38, 0.42), inset 0 0 0 1px rgba(254, 240, 138, 0.65);
        }
        .xmas-free-btn:hover:not(:disabled) { filter: brightness(1.08); transform: translateY(-1px); }
        .xmas-gift-product-wrap .brand-gradient {
          background: linear-gradient(90deg, #b91c1c 0%, #dc2626 55%, #d97706 100%) !important;
          border-color: rgba(253, 224, 71, 0.55) !important;
        }
      `}</style>

      <WelcomePopup />
      <Header />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 relative z-10">
        <section
          aria-label={t("Thông báo cửa hàng", "Store announcement")}
          className="storefront-announcement relative rounded-xl border-2 border-red-300/75 bg-card px-5 py-4 shadow-sm dark:border-red-500/40"
        >
          <div className="flex items-center justify-between gap-4">
            <div className="space-y-2.5 min-w-0 flex-1">
              <div className="inline-flex flex-wrap items-center gap-1.5 rounded-full bg-gradient-to-r from-red-600 via-rose-500 to-emerald-600 px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-wide text-white shadow-sm">
                <Gift className="h-3.5 w-3.5 shrink-0" />
                <span>{t("Giáng Sinh An Lành 2026 • Merry Christmas", "Merry Christmas 2026")}</span>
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
                </p>
              )}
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
                  <img src={category.image_url} alt="" className="relative z-10 h-5 w-5 shrink-0 object-contain" />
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

                if (!isGift) {
                  return (
                    <section key={category.id} id={`category-${category.slug}`}>
                      <ProductSection
                        title={t(category.name)}
                        imageUrl={category.image_url || undefined}
                        products={mappedProducts}
                      />
                    </section>
                  );
                }

                return (
                  <section key={category.id} id={`category-${category.slug}`} className="xmas-gift-section rounded-2xl">
                    <div aria-hidden="true" className="flex items-center justify-around bg-emerald-950/90 px-2 py-1 border-b border-amber-300/40">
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

                    <div className="xmas-gift-marquee flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-white">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-amber-300/80 bg-gradient-to-br from-amber-400 via-orange-500 to-red-600 shadow-md xmas-gift-wiggle">
                          <Gift className="h-6 w-6 text-white" />
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-amber-200">
                            <Sparkles className="h-3.5 w-3.5 shrink-0" />
                            <span>{t("Sự Kiện Giáng Sinh 2026", "Christmas Event 2026")}</span>
                          </div>
                          <h2 className="truncate text-base sm:text-lg font-black uppercase tracking-wide text-white">
                            {t(category.name)}
                          </h2>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {giftEventState === "ACTIVE" && giftHourlyLimitActive && (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-400/20 px-3 py-1 text-[11px] font-extrabold uppercase text-amber-100">
                            <Layers className="h-3.5 w-3.5" />
                            <span>
                              {giftLoading
                                ? t("Đang tải...", "Loading...")
                                : t(
                                    `Đợt ${giftCurrentHourLabel || "giờ này"}: còn ${giftEffectiveHourlyLeft}/${giftSettings.hourly_limit}`,
                                    `Hour ${giftCurrentHourLabel || "now"}: ${giftEffectiveHourlyLeft}/${giftSettings.hourly_limit}`
                                  )}
                            </span>
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/70 bg-emerald-950/60 px-3 py-1 text-[11px] font-extrabold uppercase text-emerald-200">
                          <Package className="h-3.5 w-3.5" />
                          <span>{t(`Tổng kho: ${giftAvailable}`, `Stock: ${giftAvailable}`)}</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-300/70 bg-slate-950/55 px-3 py-1 text-[11px] font-extrabold uppercase text-sky-200">
                          <Clock className="h-3.5 w-3.5" />
                          <span className="font-mono">
                            {giftEventState === "UPCOMING"
                              ? t(`Chờ mở (${formatCountdown(giftStartRemainingSec)})`, `Opens in ${formatCountdown(giftStartRemainingSec)}`)
                              : giftHourlyLimitActive && giftNextHourRemainingSec > 0
                              ? t(`Reset ${giftNextHourLabel} (${formatCountdown(giftNextHourRemainingSec)})`, `Next ${giftNextHourLabel}`)
                              : t(`Hồi ${formatCooldownText(giftSettings.cooldown_minutes, t)}/nick`, `${formatCooldownText(giftSettings.cooldown_minutes, t)}/user`)}
                          </span>
                        </span>
                      </div>
                    </div>

                    <div className="p-3 sm:p-4 space-y-4">
                      <div className="xmas-free-box rounded-xl p-4 sm:p-5 space-y-4 shadow-sm">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                          <div className="flex items-start gap-3.5 min-w-0 flex-1">
                            <div className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border-2 border-amber-300 bg-gradient-to-br from-red-500 to-rose-600 text-white shadow-md xmas-gift-wiggle">
                              <Gift className="h-6 w-6" />
                            </div>
                            <div className="space-y-1.5 min-w-0 flex-1">
                              <h3 className="xmas-free-title text-base sm:text-lg font-black text-red-600 dark:text-amber-300">
                                {t(giftSettings.title)}
                              </h3>
                              <p className="xmas-free-sub text-xs sm:text-sm text-muted-foreground leading-relaxed">
                                {giftEventState === "DISABLED"
                                  ? t("Chương trình hiện đang tạm dừng.", "Event is temporarily paused.")
                                  : giftEventState === "UPCOMING" && giftSettings.starts_at
                                  ? t(`Sự kiện mở nhận vào ${formatDateTimeVN(giftSettings.starts_at)}.`, `Opens at ${formatDateTimeVN(giftSettings.starts_at)}.`)
                                  : giftEventState === "ENDED"
                                  ? t("Chương trình đã kết thúc.", "Event has ended.")
                                  : t(giftSettings.description)}
                              </p>

                              {giftEventState === "ACTIVE" && giftHourlyLimitActive && !giftSetupPending && (
                                <div className="max-w-md pt-1 space-y-1">
                                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold">
                                    <span className="text-red-600 dark:text-amber-300">
                                      {giftHourlyExhausted
                                        ? t(`Đã phát hết ${giftSettings.hourly_limit}/${giftSettings.hourly_limit} khung ${giftCurrentHourLabel || "này"}`, `Sold out this hour`)
                                        : t(`Còn ${giftEffectiveHourlyLeft}/${giftSettings.hourly_limit} khung ${giftCurrentHourLabel || "này"}`, `${giftEffectiveHourlyLeft}/${giftSettings.hourly_limit} left`)}
                                    </span>
                                    {giftNextHourLabel && giftNextHourRemainingSec > 0 && (
                                      <span className="font-mono text-muted-foreground">
                                        {t("Mở đợt mới lúc", "Refills at")} {giftNextHourLabel}
                                      </span>
                                    )}
                                  </div>
                                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800 border border-amber-400/40">
                                    <div
                                      className={`h-full rounded-full transition-all duration-500 ${
                                        giftHourlyExhausted
                                          ? "bg-slate-400 dark:bg-slate-600"
                                          : "bg-gradient-to-r from-red-500 via-amber-400 to-emerald-500"
                                      }`}
                                      style={{ width: `${giftHourlyProgressPct}%` }}
                                    />
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="shrink-0 flex sm:flex-col items-stretch gap-2">
                            {giftSetupPending ? (
                              <button type="button" disabled className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-400/60 bg-slate-700/80 px-5 py-3 text-xs sm:text-sm font-extrabold text-amber-100 cursor-not-allowed">
                                <Snowflake className="h-4 w-4" />
                                <span>{t("Đang mở kho quà...", "Preparing pool...")}</span>
                              </button>
                            ) : giftEventState === "DISABLED" ? (
                              <button type="button" disabled className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-500/60 bg-slate-800/85 px-5 py-3 text-xs sm:text-sm font-bold text-slate-200 cursor-not-allowed">
                                <Snowflake className="h-4 w-4" />
                                <span>{t("Đang tạm dừng", "Paused")}</span>
                              </button>
                            ) : giftEventState === "UPCOMING" ? (
                              <button type="button" disabled className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-400/70 bg-slate-900/90 px-5 py-3 text-xs sm:text-sm font-black text-amber-300 cursor-not-allowed">
                                <Clock className="h-4 w-4" />
                                <span className="font-mono">
                                  {giftStartRemainingSec > 0 ? `${t("Mở sau", "Opens in")} ${formatCountdown(giftStartRemainingSec)}` : t("Sắp mở", "Soon")}
                                </span>
                              </button>
                            ) : giftEventState === "ENDED" ? (
                              <button type="button" disabled className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-500/60 bg-slate-800/85 px-5 py-3 text-xs sm:text-sm font-bold text-slate-200 cursor-not-allowed">
                                <Gift className="h-4 w-4" />
                                <span>{t("Đã kết thúc", "Ended")}</span>
                              </button>
                            ) : !user ? (
                              <Link to="/dang-nhap" className="xmas-free-btn inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-xs sm:text-sm font-black uppercase tracking-wide text-white transition">
                                <KeyRound className="h-4 w-4" />
                                <span>{t("Đăng nhập nhận quà", "Sign in to Claim")}</span>
                              </Link>
                            ) : giftMaxReached ? (
                              <button type="button" disabled className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-400/60 bg-slate-900/90 px-5 py-3 text-xs sm:text-sm font-bold text-amber-200 cursor-not-allowed">
                                <Check className="h-4 w-4" />
                                <span>{t("Đã nhận đủ", "Limit reached")}</span>
                              </button>
                            ) : giftAgeRemainingSec > 0 ? (
                              <button type="button" disabled className="inline-flex items-center justify-center gap-2 rounded-xl border border-sky-400/60 bg-slate-900/90 px-5 py-3 text-xs sm:text-sm font-black text-sky-300 cursor-not-allowed">
                                <ShieldAlert className="h-4 w-4" />
                                <span className="font-mono">{formatCountdown(giftAgeRemainingSec)}</span>
                              </button>
                            ) : giftRemainingSec > 0 ? (
                              <button type="button" disabled className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-400/70 bg-slate-900/90 px-5 py-3 text-xs sm:text-sm font-black text-amber-300 cursor-not-allowed">
                                <Clock className="h-4 w-4" />
                                <span className="font-mono">{formatCountdown(giftRemainingSec)}</span>
                              </button>
                            ) : giftAvailable <= 0 ? (
                              <button type="button" disabled className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-300/60 bg-red-950/70 px-5 py-3 text-xs sm:text-sm font-bold text-red-100 cursor-not-allowed">
                                <Package className="h-4 w-4" />
                                <span>{t("Đang hết acc", "Out of stock")}</span>
                              </button>
                            ) : giftIpDailyExhausted ? (
                              <button type="button" disabled className="inline-flex items-center justify-center gap-2 rounded-xl border border-sky-400/70 bg-slate-900/90 px-5 py-3 text-xs sm:text-sm font-black text-sky-300 cursor-not-allowed">
                                <Globe className="h-4 w-4" />
                                <span className="font-mono">{formatCountdown(giftNextDayRemainingSec)}</span>
                              </button>
                            ) : giftIpRemainingSec > 0 ? (
                              <button type="button" disabled className="inline-flex items-center justify-center gap-2 rounded-xl border border-sky-400/70 bg-slate-900/90 px-5 py-3 text-xs sm:text-sm font-black text-sky-300 cursor-not-allowed">
                                <Globe className="h-4 w-4" />
                                <span className="font-mono">{formatCountdown(giftIpRemainingSec)}</span>
                              </button>
                            ) : giftHourlyExhausted ? (
                              <button type="button" disabled className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-400/70 bg-slate-900/90 px-5 py-3 text-xs sm:text-sm font-black text-amber-300 cursor-not-allowed">
                                <Clock className="h-4 w-4" />
                                <span className="font-mono">{formatCountdown(giftNextHourRemainingSec)}</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={giftClaiming || giftLoading}
                                onClick={handleClaimGift}
                                className="xmas-free-btn inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3 text-xs sm:text-sm font-black uppercase tracking-wide text-white transition disabled:opacity-60"
                              >
                                {giftClaiming ? <Loader2 className="h-4 w-4 animate-spin" /> : <Gift className="h-4 w-4" />}
                                <span>{giftClaiming ? t("Đang mở quà...", "Claiming...") : t("Nhận Acc Miễn Phí Ngay", "Claim Free Account")}</span>
                              </button>
                            )}
                          </div>
                        </div>

                        {justClaimed && (
                          <div className="rounded-xl border-2 border-emerald-400 bg-emerald-50/95 dark:bg-emerald-950/75 p-4 space-y-2 shadow-sm">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase text-emerald-700 dark:text-emerald-300">
                                <Sparkles className="h-4 w-4" />
                                {t("Quà Noel vừa mở thành công!", "Gift Unlocked!")}
                              </span>
                              <span className="text-[11px] font-semibold text-emerald-700/80 dark:text-emerald-200/80">
                                {formatDateTimeVN(justClaimed.claimed_at)}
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
                                {copiedGiftId === justClaimed.id ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                                <span>{copiedGiftId === justClaimed.id ? t("Đã copy", "Copied") : t("Copy Acc", "Copy")}</span>
                              </button>
                            </div>
                            {justClaimed.note && (
                              <p className="text-xs font-medium text-emerald-800 dark:text-emerald-200">
                                {justClaimed.note}
                              </p>
                            )}
                          </div>
                        )}

                        {user && giftClaims.length > 0 && (
                          <div className="border-t border-amber-300/40 pt-3">
                            <button
                              type="button"
                              onClick={() => setShowClaimHistory((prev) => !prev)}
                              className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-700 dark:text-amber-300 hover:underline"
                            >
                              <KeyRound className="h-3.5 w-3.5" />
                              <span>{t(`Quà Noel bạn đã nhận (${giftClaims.length})`, `Your claimed gifts (${giftClaims.length})`)}</span>
                              {showClaimHistory ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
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
                                        <span className="font-bold text-red-600 dark:text-amber-300">{claim.title}</span>
                                        <span>•</span>
                                        <span>{formatDateTimeVN(claim.claimed_at)}</span>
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
                                      {copiedGiftId === claim.id ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                                      <span>{copiedGiftId === claim.id ? t("Đã copy", "Copied") : "Copy"}</span>
                                    </button>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>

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
              })}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
};

export default Index;
