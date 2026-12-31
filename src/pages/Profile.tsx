import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import TopBar from "@/components/TopBar";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { useAuth } from "@/contexts/AuthContext";
import {
  Mail,
  Phone,
  ShieldOff,
  Loader2,
  Facebook,
  Twitter,
  Youtube,
  KeyRound,
  Wallet,
  TrendingUp,
  ShoppingBag,
  Award,
  CheckCircle2,
  User,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const formatVND = (n: number) => (n || 0).toLocaleString("vi-VN") + "đ";
const fmtDate = (d?: string | null) =>
  d ? new Date(d).toLocaleString("vi-VN", { hour12: false }).replace(",", "") : "—";

const VIP_TIERS = [
  { name: "Thành viên", min: 0, bar: "from-slate-400 to-slate-500", badge: "bg-slate-100 text-slate-700" },
  { name: "Đồng", min: 100000, bar: "from-amber-500 to-orange-600", badge: "bg-amber-100 text-amber-800" },
  { name: "Bạc", min: 500000, bar: "from-sky-400 to-blue-500", badge: "bg-sky-100 text-sky-800" },
  { name: "Vàng", min: 2000000, bar: "from-yellow-400 to-amber-500", badge: "bg-yellow-100 text-yellow-800" },
  { name: "Kim Cương", min: 5000000, bar: "from-violet-500 to-blue-600", badge: "bg-violet-100 text-violet-800" },
];

const getVipInfo = (totalTopup: number) => {
  let idx = 0;
  for (let i = VIP_TIERS.length - 1; i >= 0; i--) {
    if (totalTopup >= VIP_TIERS[i].min) {
      idx = i;
      break;
    }
  }
  const current = VIP_TIERS[idx];
  const next = VIP_TIERS[idx + 1] || null;
  const progress = next
    ? Math.min(100, Math.max(0, Math.round(((totalTopup - current.min) / (next.min - current.min)) * 100)))
    : 100;
  return { current, next, progress };
};

const Profile = () => {
  const { user, loading: authLoading } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<Database["public"]["Tables"]["profiles"]["Row"] | null>(null);
  const [totalTopup, setTotalTopup] = useState(0);
  const [totalSpent, setTotalSpent] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      navigate("/dang-nhap");
      return;
    }
    (async () => {
      const { data: p } = await supabase.from("profiles").select("*").eq("user_id", user.id).single();
      setProfile(p);
      setFullName(p?.full_name || "");
      setPhone(p?.phone || "");

      const { data: topups } = await supabase
        .from("topup_requests")
        .select("amount")
        .eq("user_id", user.id)
        .eq("status", "approved");
      setTotalTopup(topups?.reduce((sum, topup) => sum + (topup.amount || 0), 0) ?? 0);

      const { data: orders } = await supabase
        .from("orders")
        .select("price")
        .eq("user_id", user.id);
      setTotalSpent(orders?.reduce((sum, order) => sum + (order.price || 0), 0) ?? 0);

      setLoading(false);
    })();
  }, [user, authLoading, navigate]);

  const handleSave = async () => {
    if (!user) return;
    setSaving(true);
    const { error } = await supabase
      .from("profiles")
      .update({ full_name: fullName, phone, display_name: fullName || profile?.display_name })
      .eq("user_id", user.id);
    setSaving(false);
    if (error) toast({ title: "Lỗi", description: error.message, variant: "destructive" });
    else toast({ title: "Đã lưu thay đổi" });
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-[#f4f7fb] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }
  if (!user) return null;

  const username = profile?.username || user.email?.split("@")[0] || "user";
  const balance = profile?.balance || 0;
  const { current: vipCurrent, next: vipNext, progress: vipProgress } = getVipInfo(totalTopup);

  return (
    <div className="min-h-screen bg-[#f4f7fb] text-slate-900 flex flex-col">
      <TopBar />
      <Header />

      <main className="container mx-auto px-3 sm:px-4 py-5 sm:py-8 max-w-6xl flex-1">
        <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-5">
          {/* LEFT — User card */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm h-fit">
            <div className="bg-gradient-to-br from-sky-500 via-blue-600 to-indigo-600 p-6 text-center relative">
              <div className="w-22 h-22 sm:w-24 sm:h-24 rounded-full bg-white mx-auto overflow-hidden border-4 border-white/40 shadow-md">
                <img
                  src={profile?.avatar_url || "/images/default-avatar.png"}
                  alt={`Ảnh đại diện của ${username}`}
                  className="w-full h-full object-cover"
                />
              </div>
              <h2 className="mt-3.5 text-white text-xl font-extrabold tracking-tight truncate">
                {fullName || username}
              </h2>
              <p className="text-sky-100 text-xs font-medium mt-0.5">@{username}</p>
              <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/20 backdrop-blur-sm px-3.5 py-1 text-xs font-bold text-white border border-white/25">
                <Award className="w-3.5 h-3.5 text-amber-300" />
                <span>Hạng {vipCurrent.name}</span>
              </div>
            </div>

            <div className="p-5 space-y-4">
              {/* Tiến độ lên cấp */}
              <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 space-y-2">
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span className="text-slate-600 uppercase tracking-wide">Tiến độ thành viên</span>
                  <span className="text-blue-600">{vipProgress}%</span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className={`h-full rounded-full bg-gradient-to-r ${vipCurrent.bar} transition-all duration-500`}
                    style={{ width: `${vipProgress}%` }}
                  />
                </div>
                <p className="text-[11px] text-slate-500">
                  {vipNext
                    ? `Nạp thêm ${formatVND(Math.max(0, vipNext.min - totalTopup))} để lên ${vipNext.name}.`
                    : "Đã đạt hạng thành viên cao nhất!"}
                </p>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="w-8 h-8 rounded-lg bg-sky-100 text-sky-600 flex items-center justify-center shrink-0">
                    <Mail className="w-4 h-4" />
                  </div>
                  <span className="text-sm text-slate-700 font-medium truncate">{user.email}</span>
                </div>
                <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center shrink-0">
                    <Phone className="w-4 h-4" />
                  </div>
                  <span className="text-sm text-slate-600">{phone || "Chưa cập nhật"}</span>
                </div>
                <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
                    <ShieldOff className="w-4 h-4" />
                  </div>
                  <span className="text-sm text-slate-600">Đang tắt bảo mật 2FA</span>
                </div>
              </div>

              <div className="flex items-center justify-center gap-3 pt-3 border-t border-slate-100">
                <a
                  href="#"
                  className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 hover:bg-blue-50 hover:border-blue-200 transition-colors"
                >
                  <Facebook className="w-4 h-4 text-blue-600" />
                </a>
                <a
                  href="#"
                  className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 hover:bg-sky-50 hover:border-sky-200 transition-colors"
                >
                  <Twitter className="w-4 h-4 text-sky-500" />
                </a>
                <a
                  href="#"
                  className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 hover:bg-red-50 hover:border-red-200 transition-colors"
                >
                  <Youtube className="w-4 h-4 text-red-500" />
                </a>
              </div>

              <Link
                to="/doi-mat-khau"
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 text-white hover:opacity-95 transition-opacity text-sm font-bold shadow-sm"
              >
                <KeyRound className="w-4 h-4" />
                <span>Đổi mật khẩu</span>
              </Link>
            </div>
          </div>

          {/* RIGHT */}
          <div className="space-y-5">
            {/* Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-sky-100 text-sky-600 flex items-center justify-center shrink-0">
                  <TrendingUp className="w-6 h-6" />
                </div>
                <div className="min-w-0">
                  <p className="text-lg sm:text-xl font-black text-blue-600 truncate">
                    {formatVND(totalTopup)}
                  </p>
                  <p className="text-xs font-semibold text-slate-500 mt-0.5">Tổng tiền nạp</p>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
                  <ShoppingBag className="w-6 h-6" />
                </div>
                <div className="min-w-0">
                  <p className="text-lg sm:text-xl font-black text-emerald-600 truncate">
                    {formatVND(totalSpent)}
                  </p>
                  <p className="text-xs font-semibold text-slate-500 mt-0.5">Số dư sử dụng</p>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
                  <Wallet className="w-6 h-6" />
                </div>
                <div className="min-w-0">
                  <p className="text-lg sm:text-xl font-black text-slate-900 truncate">
                    {formatVND(balance)}
                  </p>
                  <p className="text-xs font-semibold text-slate-500 mt-0.5">Số dư hiện tại</p>
                </div>
              </div>
            </div>

            {/* Info form */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-7 shadow-sm">
              <div className="flex items-center gap-3 pb-4 mb-5 border-b border-slate-100">
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                  <User className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
                    Thông Tin Cá Nhân
                  </h3>
                  <p className="text-xs text-slate-500">
                    Cập nhật họ tên và số điện thoại liên hệ của bạn
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                {[
                  { label: "Họ và Tên", value: fullName, onChange: setFullName, placeholder: "Nhập họ và tên" },
                  { label: "Tên đăng nhập", value: username, disabled: true },
                  { label: "Số điện thoại", value: phone, onChange: setPhone, placeholder: "Nhập số điện thoại" },
                  { label: "Địa chỉ Email (*)", value: user.email, disabled: true },
                  { label: "Thời gian đăng ký", value: fmtDate(user.created_at), disabled: true },
                  { label: "Đăng nhập gần đây", value: fmtDate(user.last_sign_in_at), disabled: true },
                ].map((f, i) => (
                  <div key={i} className="grid grid-cols-1 sm:grid-cols-[180px_1fr] items-center gap-1.5 sm:gap-4">
                    <label className="text-sm font-semibold text-slate-600">{f.label}</label>
                    <input
                      value={f.value || ""}
                      onChange={(e) => f.onChange?.(e.target.value)}
                      placeholder={f.placeholder}
                      disabled={f.disabled}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 px-4 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 transition-all disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
                    />
                  </div>
                ))}
              </div>

              <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 mt-7 pt-5 border-t border-slate-100">
                <button
                  onClick={() => navigate("/")}
                  className="px-6 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-bold transition-colors"
                >
                  Đóng
                </button>
                <button
                  onClick={handleSave}
                  disabled={saving}
                  className="inline-flex items-center justify-center gap-2 px-7 py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:opacity-95 text-white text-sm font-bold shadow-sm disabled:opacity-50 transition-opacity"
                >
                  {saving ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  <span>{saving ? "Đang lưu..." : "Lưu Thay Đổi"}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default Profile;
