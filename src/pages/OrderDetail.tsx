import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import TopBar from "@/components/TopBar";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { useAuth } from "@/contexts/AuthContext";
import {
  ArrowLeft,
  Copy,
  Check,
  Loader2,
  AlertCircle,
  Clock,
  Lock,
  Calendar,
  CreditCard,
  Package,
  FileText,
  Download,
  ExternalLink,
  CheckCircle2,
  XCircle,
  ShieldCheck,
  MessageCircle,
} from "lucide-react";

const formatVND = (n: number) => n.toLocaleString("vi-VN") + "đ";
const ZALO_PHONE = "0987672604";
const ZALO_URL = `https://zalo.me/${ZALO_PHONE}`;
const ZALO_PENDING_MESSAGE = "Vui lòng liên hệ zalo ad 0987672604 kèm mã đơn để được duyệt";

type Order = Database["public"]["Tables"]["orders"]["Row"] & {
  admin_note?: string | null;
};

const OrderDetail = () => {
  const { id } = useParams<{ id: string }>();
  const { user, loading: authLoading } = useAuth();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    if (!user || !id) return;
    const fetchOrder = async () => {
      setLoading(true);
      const { data } = await supabase
        .from("orders")
        .select("*")
        .eq("id", id)
        .eq("user_id", user.id)
        .single();
      setOrder(data as Order | null);
      setLoading(false);
    };
    void fetchOrder();
  }, [user, id]);

  const handleCopy = async (text: string, index?: number) => {
    await navigator.clipboard.writeText(text);
    if (index !== undefined) {
      setCopiedIndex(index);
      setTimeout(() => setCopiedIndex(null), 2000);
    } else {
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 2000);
    }
  };

  const handleCopyOrderCode = async (code: string) => {
    await navigator.clipboard.writeText(code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleDownloadFile = (type: "txt" | "csv", content: string, orderCode: string) => {
    const fileContent =
      type === "csv"
        ? "STT,Thong_tin_tai_khoan\n" +
          content
            .split("\n")
            .filter((l) => l.trim())
            .map((line, idx) => `${idx + 1},"${line.replace(/"/g, '""')}"`)
            .join("\n")
        : content;
    const blob = new Blob([fileContent], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${orderCode || "tai-khoan"}.${type}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-[#f4f7fb] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#f4f7fb] flex flex-col">
        <TopBar />
        <Header />
        <main className="mx-auto max-w-4xl flex-1 px-4 py-16 text-center space-y-4">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
            <AlertCircle className="w-7 h-7" />
          </div>
          <p className="text-slate-600 text-sm">Vui lòng đăng nhập để xem chi tiết đơn hàng.</p>
          <a
            href="/dang-nhap"
            className="inline-block px-6 py-2.5 bg-gradient-to-r from-sky-500 to-blue-600 text-white font-bold rounded-xl text-sm"
          >
            Đăng nhập
          </a>
        </main>
        <Footer />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-screen bg-[#f4f7fb] flex flex-col">
        <TopBar />
        <Header />
        <main className="mx-auto max-w-4xl flex-1 px-4 py-16 text-center space-y-4">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
            <AlertCircle className="w-7 h-7" />
          </div>
          <p className="text-slate-600 text-sm">Không tìm thấy đơn hàng.</p>
          <Link
            to="/lich-su-mua"
            className="inline-flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-sky-500 to-blue-600 text-white font-bold rounded-xl text-sm"
          >
            <ArrowLeft className="w-4 h-4" />
            Quay lại lịch sử
          </Link>
        </main>
        <Footer />
      </div>
    );
  }

  const displayOrderCode = order.order_code || order.id.slice(0, 10).toUpperCase();
  const accountInfo = order.account_info || "";
  const lines = accountInfo.split("\n").filter((l: string) => l.trim());
  const quantity = lines.length || 1;
  const isPending = order.status === "pending";
  const isProcessing = order.status === "processing";
  const isCancelled = order.status === "cancelled";
  const isCompleted = order.status === "completed";

  const steps = [
    { label: "Đã tạo đơn", done: true },
    {
      label: isCancelled ? "Đã hủy" : isProcessing ? "Đang xử lý" : "Chờ xử lý",
      done: isPending || isProcessing || isCompleted || isCancelled,
    },
    { label: "Hoàn thành", done: isCompleted },
  ];

  return (
    <div className="min-h-screen bg-[#f4f7fb] text-slate-900 flex flex-col">
      <TopBar />
      <Header />

      <main className="mx-auto w-full max-w-6xl flex-1 px-3 sm:px-4 py-6 space-y-5">
        {/* Thanh điều hướng */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/lich-su-mua"
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-blue-600 transition-colors group"
          >
            <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
            Quay lại danh sách
          </Link>
          <span className="text-xs font-medium text-slate-400">
            Đặt lúc {new Date(order.created_at).toLocaleString("vi-VN")}
          </span>
        </div>

        {/* Header đơn hàng + Thanh tiến trình */}
        <section className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
          <div className="bg-gradient-to-r from-sky-50 via-blue-50/60 to-white px-5 py-4 border-b border-slate-100">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-sky-500 to-blue-600 text-white flex items-center justify-center shadow-xs shrink-0">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h1 className="font-black text-base sm:text-lg text-slate-900">
                    Chi tiết đơn hàng
                  </h1>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-0.5">
                    <button
                      type="button"
                      onClick={() => void handleCopyOrderCode(displayOrderCode)}
                      className="inline-flex items-center gap-1 font-mono font-bold text-blue-600 hover:underline"
                      title="Sao chép mã đơn"
                    >
                      <span>#{displayOrderCode}</span>
                      {copiedCode ? (
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <span className="w-1 h-1 rounded-full bg-slate-300" />
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {new Date(order.created_at).toLocaleDateString("vi-VN")}
                    </span>
                    <span className="w-1 h-1 rounded-full bg-slate-300" />
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {new Date(order.created_at).toLocaleTimeString("vi-VN")}
                    </span>
                  </div>
                </div>
              </div>

              {isCompleted && (
                <div className="px-3.5 py-1.5 rounded-full bg-emerald-50 border border-emerald-200">
                  <span className="text-xs font-black uppercase text-emerald-700 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    Hoàn thành
                  </span>
                </div>
              )}
              {isPending && (
                <div className="px-3.5 py-1.5 rounded-full bg-amber-50 border border-amber-200">
                  <span className="text-xs font-black uppercase text-amber-700 flex items-center gap-1.5">
                    <Clock className="w-4 h-4" />
                    Chờ xử lý
                  </span>
                </div>
              )}
              {isProcessing && (
                <div className="px-3.5 py-1.5 rounded-full bg-blue-50 border border-blue-200">
                  <span className="text-xs font-black uppercase text-blue-700 flex items-center gap-1.5">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Đang xử lý
                  </span>
                </div>
              )}
              {isCancelled && (
                <div className="px-3.5 py-1.5 rounded-full bg-red-50 border border-red-200">
                  <span className="text-xs font-black uppercase text-red-700 flex items-center gap-1.5">
                    <XCircle className="w-4 h-4" />
                    Đã hủy
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Stepper */}
          <div className="px-5 py-4 bg-white">
            <div className="grid grid-cols-3 gap-2 sm:gap-4">
              {steps.map((step, idx) => (
                <div key={step.label} className="flex items-center gap-2.5">
                  <div
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-black shrink-0 ${
                      isCancelled && idx === 1
                        ? "bg-red-100 text-red-600"
                        : step.done
                        ? "bg-blue-600 text-white"
                        : "bg-slate-100 text-slate-400"
                    }`}
                  >
                    {idx + 1}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-xs font-extrabold truncate ${
                        step.done ? "text-slate-900" : "text-slate-400"
                      }`}
                    >
                      {step.label}
                    </p>
                    <div
                      className={`h-1 rounded-full mt-1 ${
                        isCancelled && idx === 1
                          ? "bg-red-400"
                          : step.done
                          ? "bg-blue-600"
                          : "bg-slate-200"
                      }`}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Bố cục 2 cột */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Cột trái: Thông tin tài khoản + Thông tin sản phẩm */}
          <div className="lg:col-span-8 space-y-5">
            {/* Thông tin tài khoản */}
            <section className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 bg-slate-50/70">
                <h2 className="text-xs font-black text-slate-800 uppercase tracking-wide flex items-center gap-2">
                  <Lock className="w-4 h-4 text-blue-600" />
                  Thông tin tài khoản
                </h2>
                <span className="text-xs font-bold text-slate-500">
                  {accountInfo ? `${quantity} tài khoản` : "Đang cập nhật"}
                </span>
              </div>

              <div className="p-5">
                {accountInfo ? (
                  <div className="space-y-3">
                    <div className="space-y-2">
                      {lines.map((line: string, i: number) => (
                        <div
                          key={i}
                          className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex items-start justify-between gap-3 hover:border-blue-300 transition-colors"
                        >
                          <div className="flex items-start gap-3 min-w-0 flex-1">
                            <span className="text-xs font-black text-blue-600 shrink-0 w-7 pt-1 font-mono">
                              #{i + 1}
                            </span>
                            <span className="text-sm font-mono font-semibold leading-relaxed text-slate-900 whitespace-pre-wrap [overflow-wrap:anywhere] min-w-0 flex-1 pt-0.5">
                              {line}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleCopy(line, i)}
                            className="inline-flex size-9 items-center justify-center rounded-lg bg-white border border-slate-200 hover:border-blue-400 hover:bg-blue-50 transition-colors shrink-0"
                            aria-label={`Sao chép thông tin tài khoản ${i + 1}`}
                            title="Sao chép"
                          >
                            {copiedIndex === i ? (
                              <Check className="w-4 h-4 text-emerald-500" />
                            ) : (
                              <Copy className="w-4 h-4 text-slate-500" />
                            )}
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-wrap gap-2 pt-3 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => void handleCopy(accountInfo)}
                        className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-sky-500 to-blue-600 text-white rounded-xl text-xs font-black uppercase hover:opacity-95 transition-opacity"
                      >
                        {copiedAll ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                        {copiedAll ? "Đã sao chép tất cả!" : "Sao chép tất cả"}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownloadFile("txt", accountInfo, displayOrderCode)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 border border-slate-200 text-slate-700 rounded-xl text-xs font-bold hover:bg-slate-200 transition-colors"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Xuất TXT
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownloadFile("csv", accountInfo, displayOrderCode)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 border border-slate-200 text-slate-700 rounded-xl text-xs font-bold hover:bg-slate-200 transition-colors"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Xuất CSV
                      </button>
                    </div>
                  </div>
                ) : isPending ? (
                  <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-5 text-center space-y-3">
                    <div className="mx-auto w-11 h-11 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center">
                      <Clock className="w-5 h-5" />
                    </div>
                    <div className="space-y-1">
                      <p className="text-sm font-black text-slate-900">
                        Đơn hàng đang chờ Admin duyệt
                      </p>
                      <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
                        {order.admin_note || ZALO_PENDING_MESSAGE} (Mã đơn:{" "}
                        <span className="font-mono font-bold text-slate-900">#{displayOrderCode}</span>).
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => void handleCopyOrderCode(displayOrderCode)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-amber-300 text-xs font-bold text-slate-800 hover:bg-amber-100/50 transition-colors"
                      >
                        {copiedCode ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5 text-amber-600" />
                        )}
                        {copiedCode ? "Đã sao chép!" : `Copy mã: ${displayOrderCode}`}
                      </button>
                      <a
                        href={ZALO_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 text-white text-xs font-black uppercase hover:opacity-95 transition-opacity"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Liên hệ Zalo ({ZALO_PHONE})
                      </a>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center space-y-2">
                    <AlertCircle className="w-8 h-8 text-slate-400 mx-auto" />
                    <p className="text-sm font-bold text-slate-800">Chưa có thông tin tài khoản</p>
                    <p className="text-xs text-slate-500">
                      Vui lòng liên hệ admin để được hỗ trợ kiểm tra đơn hàng.
                    </p>
                  </div>
                )}
              </div>
            </section>

            {/* Thông tin sản phẩm */}
            <section className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
              <div className="flex items-center gap-2 px-5 py-3.5 border-b border-slate-100 bg-slate-50/70">
                <Package className="w-4 h-4 text-blue-600" />
                <h2 className="text-xs font-black text-slate-800 uppercase tracking-wide">
                  Thông tin sản phẩm
                </h2>
              </div>

              <div className="p-5 flex items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <p className="font-black text-slate-900 text-base">{order.product_name}</p>
                  <div className="flex flex-wrap items-center gap-2">
                    {order.product_category && (
                      <span className="text-[11px] font-bold bg-slate-100 border border-slate-200 text-slate-600 px-2.5 py-0.5 rounded-lg">
                        {order.product_category}
                      </span>
                    )}
                    {isPending ? (
                      <span className="text-[11px] font-bold bg-amber-50 border border-amber-200 text-amber-700 px-2.5 py-0.5 rounded-lg">
                        Chờ xử lý
                      </span>
                    ) : isCancelled ? (
                      <span className="text-[11px] font-bold bg-red-50 border border-red-200 text-red-700 px-2.5 py-0.5 rounded-lg">
                        Đơn đã hủy
                      </span>
                    ) : (
                      <span className="text-[11px] font-bold bg-emerald-50 border border-emerald-200 text-emerald-700 px-2.5 py-0.5 rounded-lg">
                        Giao ngay
                      </span>
                    )}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-xs font-semibold text-slate-500">Số lượng</p>
                  <p className="font-black text-lg text-slate-900">x{quantity}</p>
                </div>
              </div>
            </section>
          </div>

          {/* Cột phải: Tóm tắt thanh toán + Hỗ trợ */}
          <div className="lg:col-span-4 space-y-5 lg:sticky lg:top-20">
            <section className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
              <div className="flex items-center gap-2 px-5 py-3.5 border-b border-slate-100 bg-slate-50/70">
                <CreditCard className="w-4 h-4 text-blue-600" />
                <h2 className="text-xs font-black text-slate-800 uppercase tracking-wide">
                  Thông tin thanh toán
                </h2>
              </div>

              <div className="p-5 space-y-3 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Giá gốc</span>
                  <span className="font-bold text-slate-900">{formatVND(order.price)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Số lượng</span>
                  <span className="font-bold text-slate-900">x{quantity}</span>
                </div>
                <div className="flex justify-between items-center pt-3 border-t border-slate-100">
                  <span className="font-black text-slate-900">Tổng thanh toán</span>
                  <span className="text-xl font-black text-blue-600">
                    {formatVND(order.price)}
                  </span>
                </div>
              </div>
            </section>

            <section className="rounded-2xl bg-white border border-slate-200 shadow-sm p-5 space-y-3">
              <div className="flex items-center gap-2 text-emerald-700">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span className="text-xs font-black uppercase">Lưu ý bảo hành</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Quay màn hình từ lúc nhận acc đến lúc đăng nhập lần đầu và đổi mật khẩu ngay sau khi kiểm tra để được hỗ trợ bảo hành tốt nhất.
              </p>
              <a
                href={ZALO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 py-2.5 text-xs font-black text-blue-700 hover:bg-blue-100 transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                Hỗ trợ qua Zalo Admin
              </a>
            </section>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default OrderDetail;
