import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import {
  fromVnDateTimeLocalInput as fromLocalDateTimeInput,
  formatGiftDateTimeVN as formatDateTimeVN,
  formatGiftHourVN as formatHourVN,
  toVnDateTimeLocalInput as toLocalDateTimeInput,
} from "@/lib/giftTime";
import {
  Check,
  Copy,
  Edit3,
  Gift,
  Globe,
  Layers,
  Loader2,
  Package,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  ShieldAlert,
  Trash2,
  Upload,
  X,
} from "lucide-react";

type GiftSettingsRow = {
  id: number;
  enabled: boolean;
  title: string;
  description: string;
  default_note: string;
  hourly_limit: number;
  cooldown_minutes: number;
  max_claims_per_user: number;
  min_account_age_hours: number;
  max_signups_per_ip: number;
  signup_ip_window_hours: number;
  max_claims_per_ip_daily: number;
  enforce_ip_cooldown: boolean;
  starts_at: string | null;
  ends_at: string | null;
  updated_at?: string;
};

type GiftAccountRow = {
  id: string;
  title: string;
  account_data: string;
  note: string | null;
  is_claimed: boolean;
  claimed_by: string | null;
  claimed_at: string | null;
  claimed_ip: string | null;
  created_at: string;
};

type SignupIpLogRow = {
  id: string;
  ip_key: string;
  raw_ip: string | null;
  email: string | null;
  user_id: string | null;
  created_at: string;
};

const HOURLY_LIMIT_PRESETS = [
  { label: "Không GH", value: 0 },
  { label: "1 / giờ", value: 1 },
  { label: "2 / giờ", value: 2 },
  { label: "3 / giờ", value: 3 },
  { label: "5 / giờ", value: 5 },
  { label: "10 / giờ", value: 10 },
  { label: "20 / giờ", value: 20 },
];

const COOLDOWN_PRESETS = [
  { label: "15 phút", mins: 15 },
  { label: "30 phút", mins: 30 },
  { label: "1 giờ", mins: 60 },
  { label: "2 giờ", mins: 120 },
  { label: "6 giờ", mins: 360 },
  { label: "12 giờ", mins: 720 },
  { label: "24 giờ", mins: 1440 },
];

const formatCooldownHuman = (mins: number): string => {
  if (mins >= 1440 && mins % 1440 === 0) return `${mins / 1440} ngày`;
  if (mins >= 60 && mins % 60 === 0) return `${mins / 60} giờ`;
  if (mins > 60) {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return `${h}h ${m}p`;
  }
  return `${mins} phút`;
};

const AdminChristmasGifts = () => {
  const { toast } = useToast();

  const [loadingSettings, setLoadingSettings] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [enabled, setEnabled] = useState(true);
  const [title, setTitle] = useState("Phát Acc Blox Fruits Miễn Phí Mỗi Giờ");
  const [description, setDescription] = useState(
    "Chỉ phát giới hạn số lượng acc mỗi khung giờ. Canh đúng đầu giờ vào săn quà ngay nhé!"
  );
  const [defaultNote, setDefaultNote] = useState("Nhớ đổi mật khẩu ngay sau khi nhận nhé!");
  const [hourlyLimit, setHourlyLimit] = useState(5);
  const [cooldownMinutes, setCooldownMinutes] = useState(120);
  const [maxClaimsPerUser, setMaxClaimsPerUser] = useState(0);
  const [minAccountAgeHours, setMinAccountAgeHours] = useState(0);
  const [maxSignupsPerIp, setMaxSignupsPerIp] = useState(2);
  const [signupIpWindowHours, setSignupIpWindowHours] = useState(24);
  const [maxClaimsPerIpDaily, setMaxClaimsPerIpDaily] = useState(1);
  const [enforceIpCooldown, setEnforceIpCooldown] = useState(true);
  const [startsAtInput, setStartsAtInput] = useState("");
  const [endsAtInput, setEndsAtInput] = useState("");

  const [hourlyClaimed, setHourlyClaimed] = useState(0);
  const [currentHourLabel, setCurrentHourLabel] = useState("");
  const [nextHourLabel, setNextHourLabel] = useState("");

  const [bulkTitle, setBulkTitle] = useState("Acc Blox Fruits Random Noel");
  const [bulkNote, setBulkNote] = useState("");
  const [bulkLines, setBulkLines] = useState("");
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [importing, setImporting] = useState(false);

  const [loadingAccounts, setLoadingAccounts] = useState(true);
  const [accounts, setAccounts] = useState<GiftAccountRow[]>([]);
  const [profileNames, setProfileNames] = useState<Record<string, string>>({});
  const [totalCount, setTotalCount] = useState(0);
  const [unclaimedCount, setUnclaimedCount] = useState(0);
  const [claimedCount, setClaimedCount] = useState(0);

  const [filterMode, setFilterMode] = useState<"all" | "unclaimed" | "claimed">("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [clearingClaimed, setClearingClaimed] = useState(false);

  const [signupLogs, setSignupLogs] = useState<SignupIpLogRow[]>([]);
  const [loadingSignupLogs, setLoadingSignupLogs] = useState(false);
  const [deletingLogId, setDeletingLogId] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editData, setEditData] = useState("");
  const [editNote, setEditNote] = useState("");

  const applyStatusStats = useCallback((statusData: any) => {
    if (!statusData) return;
    setHourlyClaimed(Number(statusData.hourly_claimed ?? 0));
    setCurrentHourLabel(formatHourVN(statusData.current_hour_at || null));
    setNextHourLabel(formatHourVN(statusData.next_hour_at || null));
  }, []);

  const fetchSettings = useCallback(async () => {
    setLoadingSettings(true);
    try {
      const { data, error } = await (supabase as any)
        .from("christmas_gift_settings")
        .select("*")
        .eq("id", 1)
        .maybeSingle();

      if (error) {
        toast({
          title: "Chưa tải được cấu hình",
          description: "Kiểm tra bảng christmas_gift_settings trên Supabase.",
          variant: "destructive",
        });
        return;
      }

      if (data) {
        const row = data as GiftSettingsRow;
        setEnabled(Boolean(row.enabled));
        setTitle(row.title || "");
        setDescription(row.description || "");
        setDefaultNote(row.default_note || "");
        setHourlyLimit(row.hourly_limit != null ? Math.max(0, Number(row.hourly_limit)) : 5);
        setCooldownMinutes(row.cooldown_minutes != null ? Math.max(1, Number(row.cooldown_minutes)) : 120);
        setMaxClaimsPerUser(row.max_claims_per_user != null ? Math.max(0, Number(row.max_claims_per_user)) : 0);
        setMinAccountAgeHours(row.min_account_age_hours != null ? Math.max(0, Number(row.min_account_age_hours)) : 0);
        setMaxSignupsPerIp(row.max_signups_per_ip != null ? Math.max(0, Number(row.max_signups_per_ip)) : 2);
        setSignupIpWindowHours(
          row.signup_ip_window_hours != null ? Math.max(1, Number(row.signup_ip_window_hours)) : 24
        );
        setMaxClaimsPerIpDaily(
          row.max_claims_per_ip_daily != null ? Math.max(0, Number(row.max_claims_per_ip_daily)) : 1
        );
        setEnforceIpCooldown(row.enforce_ip_cooldown !== false);
        setStartsAtInput(toLocalDateTimeInput(row.starts_at));
        setEndsAtInput(toLocalDateTimeInput(row.ends_at));
      }
    } finally {
      setLoadingSettings(false);
    }
  }, [toast]);

  const fetchAccounts = useCallback(async () => {
    setLoadingAccounts(true);
    try {
      const [totalRes, unclaimedRes, claimedRes, listRes, statusRes] = await Promise.all([
        (supabase as any).from("christmas_free_accounts").select("id", { count: "exact", head: true }),
        (supabase as any)
          .from("christmas_free_accounts")
          .select("id", { count: "exact", head: true })
          .eq("is_claimed", false),
        (supabase as any)
          .from("christmas_free_accounts")
          .select("id", { count: "exact", head: true })
          .eq("is_claimed", true),
        (supabase as any)
          .from("christmas_free_accounts")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(500),
        (supabase as any).rpc("get_christmas_gift_status"),
      ]);

      setTotalCount(Number(totalRes.count || 0));
      setUnclaimedCount(Number(unclaimedRes.count || 0));
      setClaimedCount(Number(claimedRes.count || 0));

      if (!statusRes.error && statusRes.data) {
        applyStatusStats(statusRes.data);
      }

      const rows = (listRes.data as GiftAccountRow[]) || [];
      setAccounts(rows);

      const userIds = Array.from(
        new Set(rows.map((r) => r.claimed_by).filter((id): id is string => Boolean(id)))
      );
      if (userIds.length > 0) {
        const { data: profData } = await (supabase as any)
          .from("profiles")
          .select("user_id, display_name")
          .in("user_id", userIds);
        if (Array.isArray(profData)) {
          const map: Record<string, string> = {};
          profData.forEach((p: any) => {
            if (p.user_id && p.display_name) map[p.user_id] = p.display_name;
          });
          setProfileNames(map);
        }
      } else {
        setProfileNames({});
      }
    } finally {
      setLoadingAccounts(false);
    }
  }, [applyStatusStats]);

  const fetchSignupLogs = useCallback(async () => {
    setLoadingSignupLogs(true);
    try {
      const { data, error } = await (supabase as any)
        .from("signup_ip_logs")
        .select("id, ip_key, raw_ip, email, user_id, created_at")
        .order("created_at", { ascending: false })
        .limit(50);

      setSignupLogs(!error && Array.isArray(data) ? (data as SignupIpLogRow[]) : []);
    } finally {
      setLoadingSignupLogs(false);
    }
  }, []);

  useEffect(() => {
    void fetchSettings();
    void fetchAccounts();
    void fetchSignupLogs();
  }, [fetchSettings, fetchAccounts, fetchSignupLogs]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanHourlyLimit = Math.max(0, Math.round(Number(hourlyLimit)));
    const cleanCooldown = Math.max(1, Math.round(Number(cooldownMinutes)));
    const cleanMax = Math.max(0, Math.round(Number(maxClaimsPerUser)));
    const cleanAge = Math.max(0, Math.round(Number(minAccountAgeHours)));
    const cleanMaxSignups = Math.max(0, Math.round(Number(maxSignupsPerIp)));
    const cleanWindowHours = Math.max(1, Math.round(Number(signupIpWindowHours)));
    const cleanIpDaily = Math.max(0, Math.round(Number(maxClaimsPerIpDaily)));

    const startsIso = fromLocalDateTimeInput(startsAtInput);
    const endsIso = fromLocalDateTimeInput(endsAtInput);
    if (startsIso && endsIso && new Date(startsIso) >= new Date(endsIso)) {
      toast({
        title: "Mốc thời gian chưa hợp lý",
        description: "Thời gian kết thúc phải lớn hơn thời gian bắt đầu.",
        variant: "destructive",
      });
      return;
    }

    setSavingSettings(true);
    try {
      const payload: GiftSettingsRow = {
        id: 1,
        enabled,
        title: title.trim() || "Phát Acc Blox Fruits Miễn Phí Mỗi Giờ",
        description:
          description.trim() ||
          "Chỉ phát giới hạn số lượng acc mỗi khung giờ. Canh đúng đầu giờ vào săn quà ngay nhé!",
        default_note: defaultNote.trim() || "Nhớ đổi mật khẩu ngay sau khi nhận nhé!",
        hourly_limit: cleanHourlyLimit,
        cooldown_minutes: cleanCooldown,
        max_claims_per_user: cleanMax,
        min_account_age_hours: cleanAge,
        max_signups_per_ip: cleanMaxSignups,
        signup_ip_window_hours: cleanWindowHours,
        max_claims_per_ip_daily: cleanIpDaily,
        enforce_ip_cooldown: enforceIpCooldown,
        starts_at: startsIso,
        ends_at: endsIso,
        updated_at: new Date().toISOString(),
      };

      const { error } = await (supabase as any)
        .from("christmas_gift_settings")
        .upsert(payload, { onConflict: "id" });

      if (error) {
        toast({ title: "Lưu cấu hình thất bại", description: error.message, variant: "destructive" });
        return;
      }

      toast({ title: "Đã lưu cấu hình Quà Giáng Sinh!" });
      await fetchSettings();
      await fetchAccounts();
    } finally {
      setSavingSettings(false);
    }
  };

  const parsedBulkLines = useMemo(
    () =>
      bulkLines
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean),
    [bulkLines]
  );

  const handleBulkImport = async () => {
    if (parsedBulkLines.length === 0) return;

    const existingSet = new Set(accounts.map((a) => a.account_data.trim()));
    const seenBatch = new Set<string>();
    const rowsToInsert: { title: string; account_data: string; note: string | null }[] = [];
    let skipped = 0;

    for (const line of parsedBulkLines) {
      if (skipDuplicates && (existingSet.has(line) || seenBatch.has(line))) {
        skipped += 1;
        continue;
      }
      seenBatch.add(line);
      rowsToInsert.push({
        title: bulkTitle.trim() || "Acc Blox Fruits Random Noel",
        account_data: line,
        note: bulkNote.trim() || null,
      });
    }

    if (rowsToInsert.length === 0) {
      toast({ title: "Không có acc mới", description: `Bỏ qua ${skipped} dòng trùng.`, variant: "destructive" });
      return;
    }

    setImporting(true);
    try {
      const { error } = await (supabase as any).from("christmas_free_accounts").insert(rowsToInsert);
      if (error) {
        toast({ title: "Thêm acc thất bại", description: error.message, variant: "destructive" });
        return;
      }
      setBulkLines("");
      toast({ title: `Đã thêm ${rowsToInsert.length} acc vào kho!` });
      await fetchAccounts();
    } finally {
      setImporting(false);
    }
  };

  const handleStartEdit = (row: GiftAccountRow) => {
    setEditingId(row.id);
    setEditTitle(row.title);
    setEditData(row.account_data);
    setEditNote(row.note || "");
  };

  const handleSaveEdit = async (id: string) => {
    if (!editData.trim()) return;
    setBusyId(id);
    try {
      const { error } = await (supabase as any)
        .from("christmas_free_accounts")
        .update({
          title: editTitle.trim() || "Acc Blox Fruits Random Noel",
          account_data: editData.trim(),
          note: editNote.trim() || null,
        })
        .eq("id", id);

      if (error) {
        toast({ title: "Cập nhật thất bại", description: error.message, variant: "destructive" });
        return;
      }
      setEditingId(null);
      toast({ title: "Đã cập nhật acc!" });
      await fetchAccounts();
    } finally {
      setBusyId(null);
    }
  };

  const handleReleaseAccount = async (row: GiftAccountRow) => {
    if (!window.confirm(`Trả acc "${row.account_data}" về kho chưa phát?`)) return;
    setBusyId(row.id);
    try {
      const { error } = await (supabase as any)
        .from("christmas_free_accounts")
        .update({
          is_claimed: false,
          claimed_by: null,
          claimed_at: null,
          claimed_ip: null,
          claimed_ip_key: null,
        })
        .eq("id", row.id);

      if (error) {
        toast({ title: "Trả kho thất bại", description: error.message, variant: "destructive" });
        return;
      }
      toast({ title: "Đã trả acc về kho!" });
      await fetchAccounts();
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteAccount = async (row: GiftAccountRow) => {
    if (!window.confirm(`Xóa vĩnh viễn acc "${row.account_data}"?`)) return;
    setBusyId(row.id);
    try {
      const { error } = await (supabase as any).from("christmas_free_accounts").delete().eq("id", row.id);
      if (error) {
        toast({ title: "Xóa thất bại", description: error.message, variant: "destructive" });
        return;
      }
      toast({ title: "Đã xóa acc!" });
      await fetchAccounts();
    } finally {
      setBusyId(null);
    }
  };

  const handleClearClaimed = async () => {
    if (claimedCount <= 0) return;
    if (!window.confirm(`Xóa toàn bộ ${claimedCount} acc đã phát?`)) return;
    setClearingClaimed(true);
    try {
      const { error } = await (supabase as any)
        .from("christmas_free_accounts")
        .delete()
        .eq("is_claimed", true);
      if (error) {
        toast({ title: "Dọn kho thất bại", description: error.message, variant: "destructive" });
        return;
      }
      toast({ title: `Đã dọn ${claimedCount} acc đã phát.` });
      await fetchAccounts();
    } finally {
      setClearingClaimed(false);
    }
  };

  const handleDeleteSignupLog = async (log: SignupIpLogRow) => {
    if (!window.confirm(`Gỡ lượt IP "${log.raw_ip || log.ip_key}"?`)) return;
    setDeletingLogId(log.id);
    try {
      const { error } = await (supabase as any).from("signup_ip_logs").delete().eq("id", log.id);
      if (error) {
        toast({ title: "Gỡ IP thất bại", description: error.message, variant: "destructive" });
        return;
      }
      toast({ title: "Đã gỡ lượt IP." });
      await fetchSignupLogs();
    } finally {
      setDeletingLogId(null);
    }
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard?.writeText(text).then(() => {
      setCopiedId(id);
      toast({ title: "Đã copy!" });
      window.setTimeout(() => setCopiedId((c) => (c === id ? null : c)), 1800);
    });
  };

  const filteredAccounts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return accounts.filter((acc) => {
      if (filterMode === "unclaimed" && acc.is_claimed) return false;
      if (filterMode === "claimed" && !acc.is_claimed) return false;
      if (!q) return true;
      const claimer = acc.claimed_by ? profileNames[acc.claimed_by] || acc.claimed_by : "";
      return (
        acc.account_data.toLowerCase().includes(q) ||
        acc.title.toLowerCase().includes(q) ||
        claimer.toLowerCase().includes(q) ||
        (acc.claimed_ip || "").toLowerCase().includes(q)
      );
    });
  }, [accounts, filterMode, searchTerm, profileNames]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-red-600 to-amber-500 text-white shadow-sm">
            <Gift className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-foreground">Quản lý Quà Giáng Sinh & Chống Clone IP</h2>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                  enabled
                    ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                    : "bg-red-500/15 text-red-600 dark:text-red-400"
                }`}
              >
                {enabled ? "Đang bật" : "Tạm tắt"}
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              Mốc giờ lưu chuẩn UTC, hiển thị & chỉnh theo giờ VN.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            void fetchSettings();
            void fetchAccounts();
            void fetchSignupLogs();
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-xs font-semibold text-foreground hover:bg-muted transition"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${
              loadingAccounts || loadingSettings || loadingSignupLogs ? "animate-spin" : ""
            }`}
          />
          Làm mới
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
            <Package className="h-3.5 w-3.5" /> Tổng trong kho
          </div>
          <div className="mt-1 text-2xl font-black text-foreground">{totalCount}</div>
        </div>
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/5 p-4">
          <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
            <Gift className="h-3.5 w-3.5" /> Còn chưa phát
          </div>
          <div className="mt-1 text-2xl font-black text-emerald-600 dark:text-emerald-400">{unclaimedCount}</div>
        </div>
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/5 p-4">
          <div className="text-xs font-semibold text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
            <Check className="h-3.5 w-3.5" /> Đã phát tổng
          </div>
          <div className="mt-1 text-2xl font-black text-amber-600 dark:text-amber-400">{claimedCount}</div>
        </div>
        <div className="rounded-xl border border-red-500/40 bg-red-500/5 p-4">
          <div className="text-xs font-semibold text-red-700 dark:text-red-400 flex items-center gap-1.5">
            <Layers className="h-3.5 w-3.5" /> Đợt {currentHourLabel || "giờ này"}
          </div>
          <div className="mt-1 text-2xl font-black text-red-600 dark:text-red-400">
            {hourlyLimit > 0 ? `${hourlyClaimed}/${hourlyLimit}` : `${hourlyClaimed}/∞`}
          </div>
          {nextHourLabel && <div className="mt-0.5 text-[10px] text-muted-foreground">Reset {nextHourLabel}</div>}
        </div>
        <div className="rounded-xl border border-sky-500/40 bg-sky-500/5 p-4">
          <div className="text-xs font-semibold text-sky-700 dark:text-sky-400 flex items-center gap-1.5">
            <Globe className="h-3.5 w-3.5" /> Giới hạn IP
          </div>
          <div className="mt-1 text-sm font-black text-sky-700 dark:text-sky-300 leading-snug">
            <div>ĐK: {maxSignupsPerIp > 0 ? `${maxSignupsPerIp}/${signupIpWindowHours}h` : "∞"}</div>
            <div>Quà: {maxClaimsPerIpDaily > 0 ? `${maxClaimsPerIpDaily}/ngày` : "∞"}</div>
          </div>
        </div>
      </div>

      <form onSubmit={handleSaveSettings} className="rounded-xl border border-border bg-card p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
          <h3 className="text-sm font-bold uppercase tracking-wide text-foreground">
            1. Cấu hình chương trình & chống clone IP
          </h3>
          <button
            type="button"
            onClick={() => setEnabled((prev) => !prev)}
            className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-bold transition border ${
              enabled ? "border-emerald-500 bg-emerald-600 text-white" : "border-border bg-muted text-muted-foreground"
            }`}
          >
            {enabled ? "Chương trình: BẬT" : "Chương trình: TẮT"}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2 rounded-xl border border-red-500/35 bg-red-500/5 p-3.5 md:col-span-2">
            <label className="text-xs sm:text-sm font-bold text-red-700 dark:text-amber-300 flex items-center gap-1.5">
              <Layers className="h-4 w-4" /> Số lượng acc tối đa phát mỗi giờ (toàn shop)
            </label>
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <input
                type="number"
                min={0}
                max={1000}
                value={hourlyLimit}
                onChange={(e) => setHourlyLimit(Number(e.target.value))}
                className="w-full sm:w-40 rounded-lg border border-red-400/50 bg-background px-3 py-2 text-sm font-bold text-foreground"
              />
              <div className="flex flex-wrap gap-1.5">
                {HOURLY_LIMIT_PRESETS.map((p) => (
                  <button
                    key={p.value}
                    type="button"
                    onClick={() => setHourlyLimit(p.value)}
                    className={`rounded-md border px-2.5 py-1.5 text-[11px] font-bold ${
                      hourlyLimit === p.value
                        ? "border-red-600 bg-red-600 text-white"
                        : "border-border bg-background text-foreground hover:bg-muted"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-sky-500/35 bg-sky-500/5 p-3.5 md:col-span-2">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">Acc đăng ký / IP</label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={maxSignupsPerIp}
                  onChange={(e) => setMaxSignupsPerIp(Number(e.target.value))}
                  className="w-full rounded-lg border border-sky-400/40 bg-background px-3 py-2 text-sm font-semibold"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">Khung giờ IP (giờ)</label>
                <input
                  type="number"
                  min={1}
                  max={720}
                  value={signupIpWindowHours}
                  onChange={(e) => setSignupIpWindowHours(Number(e.target.value))}
                  className="w-full rounded-lg border border-sky-400/40 bg-background px-3 py-2 text-sm font-semibold"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">Acc quà / IP / ngày (VN)</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={maxClaimsPerIpDaily}
                  onChange={(e) => setMaxClaimsPerIpDaily(Number(e.target.value))}
                  className="w-full rounded-lg border border-sky-400/40 bg-background px-3 py-2 text-sm font-semibold"
                />
              </div>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={enforceIpCooldown}
                onChange={(e) => setEnforceIpCooldown(e.target.checked)}
              />
              Áp dụng thời gian chờ ({formatCooldownHuman(cooldownMinutes)}) theo cả IP
            </label>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold">Tiêu đề</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold">Ghi chú mặc định</label>
            <input
              type="text"
              value={defaultNote}
              onChange={(e) => setDefaultNote(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
            />
          </div>
          <div className="space-y-1.5 md:col-span-2">
            <label className="text-xs font-semibold">Mô tả</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold">Thời gian hồi (phút)</label>
            <input
              type="number"
              min={1}
              max={10080}
              value={cooldownMinutes}
              onChange={(e) => setCooldownMinutes(Number(e.target.value))}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
            />
            <div className="flex flex-wrap gap-1.5">
              {COOLDOWN_PRESETS.map((p) => (
                <button
                  key={p.mins}
                  type="button"
                  onClick={() => setCooldownMinutes(p.mins)}
                  className={`rounded-md border px-2 py-1 text-[11px] font-semibold ${
                    cooldownMinutes === p.mins ? "border-primary bg-primary text-primary-foreground" : "border-border bg-muted/50"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold">Tối đa / nick</label>
              <input
                type="number"
                min={0}
                value={maxClaimsPerUser}
                onChange={(e) => setMaxClaimsPerUser(Number(e.target.value))}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold flex items-center gap-1">
                <ShieldAlert className="h-3.5 w-3.5 text-amber-500" /> Tuổi nick (giờ)
              </label>
              <input
                type="number"
                min={0}
                value={minAccountAgeHours}
                onChange={(e) => setMinAccountAgeHours(Number(e.target.value))}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold">Bắt đầu (giờ VN)</label>
              {startsAtInput && (
                <button type="button" onClick={() => setStartsAtInput("")} className="text-[11px] text-red-500 hover:underline">
                  Xóa mốc
                </button>
              )}
            </div>
            <input
              type="datetime-local"
              value={startsAtInput}
              onChange={(e) => setStartsAtInput(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold">Kết thúc (giờ VN)</label>
              {endsAtInput && (
                <button type="button" onClick={() => setEndsAtInput("")} className="text-[11px] text-red-500 hover:underline">
                  Xóa mốc
                </button>
              )}
            </div>
            <input
              type="datetime-local"
              value={endsAtInput}
              onChange={(e) => setEndsAtInput(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={savingSettings || loadingSettings}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground disabled:opacity-60"
          >
            {savingSettings ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            <span>Lưu cấu hình</span>
          </button>
        </div>
      </form>

      <div className="rounded-xl border border-border bg-card p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
          <h3 className="text-sm font-bold uppercase tracking-wide">2. Nhập thêm acc vào kho</h3>
          <span className="text-xs text-muted-foreground">{parsedBulkLines.length} dòng</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <input
            type="text"
            value={bulkTitle}
            onChange={(e) => setBulkTitle(e.target.value)}
            className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
          />
          <input
            type="text"
            value={bulkNote}
            onChange={(e) => setBulkNote(e.target.value)}
            placeholder="Ghi chú riêng"
            className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
          />
        </div>
        <textarea
          rows={5}
          value={bulkLines}
          onChange={(e) => setBulkLines(e.target.value)}
          placeholder={"taikhoan1|matkhau1\ntaikhoan2|matkhau2"}
          className="w-full rounded-lg border border-border bg-background px-3 py-2 font-mono text-sm"
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
            <input type="checkbox" checked={skipDuplicates} onChange={(e) => setSkipDuplicates(e.target.checked)} />
            Bỏ qua dòng trùng lặp
          </label>
          <button
            type="button"
            disabled={importing || parsedBulkLines.length === 0}
            onClick={handleBulkImport}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white disabled:opacity-60"
          >
            {importing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            <span>Thêm {parsedBulkLines.length || ""} acc</span>
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
          <h3 className="text-sm font-bold uppercase tracking-wide">3. Danh sách kho acc ({filteredAccounts.length})</h3>
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: "all", label: `Tất cả (${accounts.length})` },
                { id: "unclaimed", label: `Chưa phát (${unclaimedCount})` },
                { id: "claimed", label: `Đã phát (${claimedCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterMode(tab.id)}
                className={`rounded-md border px-2.5 py-1 text-xs font-semibold ${
                  filterMode === tab.id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background"
                }`}
              >
                {tab.label}
              </button>
            ))}
            {claimedCount > 0 && (
              <button
                type="button"
                disabled={clearingClaimed}
                onClick={handleClearClaimed}
                className="inline-flex items-center gap-1 rounded-md border border-red-500/40 bg-red-500/10 px-2.5 py-1 text-xs font-semibold text-red-600"
              >
                <Trash2 className="h-3 w-3" /> Dọn acc đã phát
              </button>
            )}
          </div>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Tìm acc, gói quà, người nhận, IP..."
            className="w-full rounded-lg border border-border bg-background pl-9 pr-3 py-2 text-sm"
          />
        </div>

        {loadingAccounts ? (
          <div className="flex justify-center py-10">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : filteredAccounts.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">Không có tài khoản khớp.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-border text-xs uppercase text-muted-foreground">
                  <th className="py-2 pr-3">Trạng thái</th>
                  <th className="py-2 pr-3">Gói quà & Tài khoản</th>
                  <th className="py-2 pr-3">Người nhận / Thời gian</th>
                  <th className="py-2 pr-3">IP nhận</th>
                  <th className="py-2 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {filteredAccounts.map((row) => {
                  const isEditing = editingId === row.id;
                  const claimerLabel = row.claimed_by ? profileNames[row.claimed_by] || `${row.claimed_by.slice(0, 8)}...` : "—";
                  return (
                    <tr key={row.id} className="align-top hover:bg-muted/30">
                      <td className="py-3 pr-3 whitespace-nowrap">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-bold ${
                            row.is_claimed
                              ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                              : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                          }`}
                        >
                          {row.is_claimed ? "Đã phát" : "Chưa phát"}
                        </span>
                      </td>
                      <td className="py-3 pr-3 min-w-[240px]">
                        {isEditing ? (
                          <div className="space-y-1.5">
                            <input type="text" value={editTitle} onChange={(e) => setEditTitle(e.target.value)} className="w-full rounded border border-border bg-background px-2 py-1 text-xs" />
                            <input type="text" value={editData} onChange={(e) => setEditData(e.target.value)} className="w-full rounded border border-border bg-background px-2 py-1 font-mono text-xs" />
                            <input type="text" value={editNote} onChange={(e) => setEditNote(e.target.value)} className="w-full rounded border border-border bg-background px-2 py-1 text-xs" />
                          </div>
                        ) : (
                          <div className="space-y-0.5">
                            <div className="text-[11px] font-semibold text-muted-foreground">{row.title}</div>
                            <code className="block break-all font-mono text-xs font-bold">{row.account_data}</code>
                            {row.note && <div className="text-[11px] text-muted-foreground">{row.note}</div>}
                          </div>
                        )}
                      </td>
                      <td className="py-3 pr-3 whitespace-nowrap text-xs text-muted-foreground">
                        {row.is_claimed ? (
                          <div>
                            <div className="font-semibold text-foreground">{claimerLabel}</div>
                            <div>{formatDateTimeVN(row.claimed_at)}</div>
                          </div>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="py-3 pr-3 whitespace-nowrap">
                        {row.claimed_ip ? <code className="rounded bg-muted px-2 py-0.5 font-mono text-[11px]">{row.claimed_ip}</code> : "—"}
                      </td>
                      <td className="py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {isEditing ? (
                            <>
                              <button type="button" disabled={busyId === row.id} onClick={() => handleSaveEdit(row.id)} className="rounded-md bg-emerald-600 p-1.5 text-white">
                                <Check className="h-3.5 w-3.5" />
                              </button>
                              <button type="button" onClick={() => setEditingId(null)} className="rounded-md border border-border bg-background p-1.5">
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </>
                          ) : (
                            <>
                              <button type="button" onClick={() => handleCopy(row.id, row.account_data)} className="rounded-md border border-border bg-background p-1.5">
                                {copiedId === row.id ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                              </button>
                              <button type="button" onClick={() => handleStartEdit(row)} className="rounded-md border border-border bg-background p-1.5">
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                              {row.is_claimed && (
                                <button type="button" disabled={busyId === row.id} onClick={() => handleReleaseAccount(row)} className="rounded-md border border-amber-500/40 bg-amber-500/10 p-1.5 text-amber-600">
                                  <RotateCcw className="h-3.5 w-3.5" />
                                </button>
                              )}
                              <button type="button" disabled={busyId === row.id} onClick={() => handleDeleteAccount(row)} className="rounded-md border border-red-500/40 bg-red-500/10 p-1.5 text-red-600">
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="rounded-xl border border-border bg-card p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
          <h3 className="text-sm font-bold uppercase tracking-wide">4. Nhật ký đăng ký theo IP ({signupLogs.length})</h3>
        </div>
        {loadingSignupLogs ? (
          <div className="flex justify-center py-6">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
          </div>
        ) : signupLogs.length === 0 ? (
          <p className="py-6 text-center text-xs text-muted-foreground">Chưa có log IP.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-xs">
              <thead>
                <tr className="border-b border-border uppercase text-muted-foreground">
                  <th className="py-2 pr-3">IP</th>
                  <th className="py-2 pr-3">Khóa</th>
                  <th className="py-2 pr-3">Email</th>
                  <th className="py-2 pr-3">Thời gian</th>
                  <th className="py-2 text-right">Gỡ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {signupLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-muted/30">
                    <td className="py-2.5 pr-3 font-mono font-semibold">{log.raw_ip || "—"}</td>
                    <td className="py-2.5 pr-3 font-mono text-muted-foreground">{log.ip_key}</td>
                    <td className="py-2.5 pr-3">{log.email || "—"}</td>
                    <td className="py-2.5 pr-3 text-muted-foreground whitespace-nowrap">{formatDateTimeVN(log.created_at)}</td>
                    <td className="py-2.5 text-right">
                      <button type="button" disabled={deletingLogId === log.id} onClick={() => handleDeleteSignupLog(log)} className="rounded-md border border-red-500/40 bg-red-500/10 p-1.5 text-red-600">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminChristmasGifts;
