import { useState } from "react";
import { ShoppingCart, Eye, Loader2, AlertTriangle, Sparkles, Package } from "lucide-react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useStorePrefs } from "@/contexts/StorePrefsContext";
import { useTheme } from "@/contexts/ThemeContext";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import PurchaseConfirmDialog from "./PurchaseConfirmDialog";
import BoostPurchaseDialog from "./BoostPurchaseDialog";

const ZALO_PENDING_MESSAGE = "Vui lòng liên hệ zalo ad 0987672604 kèm mã đơn để được duyệt";

interface ProductCardProps {
  id?: string;
  name: string;
  price: string;
  numericPrice?: number;
  stock: number;
  description: string;
  product_type?: string;
  account_availability?: string | null;
}

const ProductCard = ({
  id,
  name,
  price,
  numericPrice,
  stock,
  description,
  product_type,
  account_availability,
}: ProductCardProps) => {
  const { user } = useAuth();
  const { t } = useStorePrefs();
  const { layout } = useTheme();
  const { toast } = useToast();
  const [buying, setBuying] = useState(false);
  const [showAccDialog, setShowAccDialog] = useState(false);
  const [purchasedQuantity, setPurchasedQuantity] = useState(0);
  const [purchasedOrderCode, setPurchasedOrderCode] = useState("");
  const [purchasedOrderId, setPurchasedOrderId] = useState("");
  const [purchasedIsPreOrder, setPurchasedIsPreOrder] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [showBoost, setShowBoost] = useState(false);
  const [showInsufficientBalance, setShowInsufficientBalance] = useState(false);

  const isBoost = product_type === "boost";
  const isPreOrderAccount = !isBoost && account_availability === "pre_order";
  const cardStyle = layout?.card_style || "compact-dark";

  const tags = description
    .split("\n")
    .map((l) => l.trim())
    .filter((line) => Boolean(line) && !/^https?:\/\//i.test(line))
    .slice(0, 1);

  const handleInsufficientBalance = (errorMsg: string) => {
    if (errorMsg.includes("không đủ") || errorMsg.includes("Số dư")) {
      setShowInsufficientBalance(true);
      return true;
    }
    return false;
  };

  const handleBoostBuy = async (username: string, password: string, note: string) => {
    if (!user || !id) return;
    if (!username || !password) {
      toast({
        title: t("Vui lòng nhập tài khoản và mật khẩu", "Please enter username and password"),
        variant: "destructive",
      });
      return;
    }
    setBuying(true);
    const { data, error } = await supabase.rpc("purchase_boost" as any, {
      p_user_id: user.id,
      p_product_id: id,
      p_username: username,
      p_password: password,
      p_note: note,
    });
    setBuying(false);
    if (error) {
      if (handleInsufficientBalance(error.message)) return;
      toast({ title: t("Lỗi", "Error"), description: error.message, variant: "destructive" });
      return;
    }
    const r = data as any;
    if (!r?.success) {
      if (r?.error && handleInsufficientBalance(r.error)) return;
      toast({ title: r?.error || t("Đặt thất bại", "Order failed"), variant: "destructive" });
      return;
    }
    setShowBoost(false);
    toast({
      title: t("Đã đặt dịch vụ cày thuê!", "Boosting order placed!"),
      description: `${t("Mã đơn", "Order ID")}: ${r.order_code}`,
    });
    window.location.href = "/lich-su-cay-thue";
  };

  const handleBuy = async (quantity: number, discountCode?: string) => {
    if (!user) {
      toast({ title: t("Vui lòng đăng nhập", "Please sign in"), variant: "destructive" });
      return;
    }
    if (!id) {
      toast({ title: t("Lỗi sản phẩm", "Product error"), variant: "destructive" });
      return;
    }
    if (stock <= 0) {
      toast({ title: t("Hết hàng", "Out of stock"), variant: "destructive" });
      return;
    }
    setBuying(true);
    setShowConfirm(false);

    const { data, error } = await supabase.rpc("purchase_product_batch", {
      p_user_id: user.id,
      p_product_id: id,
      p_quantity: quantity,
      p_discount_code: discountCode || null,
    });

    if (error) {
      if (handleInsufficientBalance(error.message)) {
        setBuying(false);
        return;
      }
      toast({ title: t("Lỗi", "Error"), description: error.message, variant: "destructive" });
      setBuying(false);
      return;
    }

    const result = data as any;
    if (!result.success) {
      if (result.error && handleInsufficientBalance(result.error)) {
        setBuying(false);
        return;
      }
      toast({
        title: result.error || t("Mua hàng thất bại", "Purchase failed"),
        variant: "destructive",
      });
      setBuying(false);
      return;
    }

    if (isPreOrderAccount && result.order_id) {
      await supabase
        .from("orders")
        .update({ status: "pending", admin_note: ZALO_PENDING_MESSAGE } as any)
        .eq("id", result.order_id);
    }

    setBuying(false);
    setPurchasedQuantity(result.quantity || quantity);
    setPurchasedOrderCode(result.order_code);
    setPurchasedOrderId(result.order_id);
    setPurchasedIsPreOrder(isPreOrderAccount);
    setShowAccDialog(true);
  };

  const renderCard = () => {
    // 1. Giao diện Compact (tối giản, mua 1 chạm)
    if (cardStyle === "compact-dark") {
      return (
        <div
          className="group tm-card flex min-h-[168px] flex-col rounded-2xl border p-4 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
          style={{
            backgroundColor: "var(--tm-card)",
            borderColor: isBoost ? "var(--tm-accent)" : "var(--tm-border)",
          }}
        >
          <div className="flex items-start justify-between gap-2">
            <h3
              className="line-clamp-2 text-sm font-extrabold leading-snug"
              style={{ color: "var(--tm-text)" }}
            >
              {t(name)}
            </h3>
            <span
              className="shrink-0 rounded-lg px-2 py-0.5 text-[10px] font-black uppercase"
              style={{
                backgroundColor:
                  !isBoost && stock <= 0
                    ? "rgba(239,68,68,0.14)"
                    : "rgba(56,189,248,0.14)",
                color: !isBoost && stock <= 0 ? "#ef4444" : "var(--tm-primary)",
              }}
            >
              {isBoost
                ? t("Cày thuê", "Boost")
                : stock > 0
                ? `${t("Còn", "Stock")} ${stock.toLocaleString("vi-VN")}`
                : t("Hết", "Out")}
            </span>
          </div>

          {tags.length > 0 && (
            <p className="mt-1.5 line-clamp-1 text-xs" style={{ color: "var(--tm-text-muted)" }}>
              {t(tags[0])}
            </p>
          )}

          {!isBoost && stock > 0 && isPreOrderAccount && (
            <span className="mt-2 inline-flex w-fit items-center rounded-md border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-bold text-amber-500">
              {t("Đợi giao", "Pre-order")}
            </span>
          )}

          <div
            className="mt-auto flex items-center justify-between gap-2 border-t pt-3"
            style={{ borderColor: "var(--tm-border)" }}
          >
            <div className="min-w-0">
              <p
                className="truncate font-mono text-base font-black tabular-nums"
                style={{ color: "var(--tm-primary)" }}
              >
                {user ? price : t("Đăng nhập", "Sign In")}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              {id && (
                <Link
                  to={`/san-pham/${id}`}
                  title={t("Chi tiết", "Details")}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-xl border transition-colors hover:opacity-90"
                  style={{ borderColor: "var(--tm-border)", color: "var(--tm-text-muted)" }}
                >
                  <Eye className="h-3.5 w-3.5" />
                </Link>
              )}
              {user ? (
                <button
                  type="button"
                  onClick={() => (isBoost ? setShowBoost(true) : setShowConfirm(true))}
                  disabled={buying || (!isBoost && stock <= 0)}
                  className="tm-btn-primary inline-flex h-8 items-center gap-1.5 rounded-xl px-3 text-xs font-extrabold disabled:opacity-50"
                >
                  {buying ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <ShoppingCart className="h-3.5 w-3.5" />
                  )}
                  {buying
                    ? "..."
                    : !isBoost && stock <= 0
                    ? t("Hết", "Sold Out")
                    : isBoost
                    ? t("Đặt", "Order")
                    : isPreOrderAccount
                    ? t("Đặt trước", "Pre-Order")
                    : t("Mua", "Buy")}
                </button>
              ) : (
                <Link
                  to="/dang-nhap"
                  className="tm-btn-primary inline-flex h-8 items-center gap-1 rounded-xl px-3 text-xs font-extrabold"
                >
                  {t("Đăng nhập", "Sign In")}
                </Link>
              )}
            </div>
          </div>
        </div>
      );
    }

    // 2. Giao diện Neon Glow
    if (cardStyle === "neon-glow") {
      return (
        <div
          className="group flex min-h-48 flex-col rounded-2xl border p-4 transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_0_24px_rgba(0,245,160,0.22)]"
          style={{
            backgroundColor: "var(--tm-card)",
            borderColor: "var(--tm-border)",
          }}
        >
          <div className="flex flex-col gap-2.5">
            <h3
              className="line-clamp-2 text-sm font-extrabold leading-relaxed"
              style={{ color: "var(--tm-text)" }}
            >
              {t(name)}
            </h3>
            <div className="flex flex-wrap gap-1.5">
              <span
                className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                style={{
                  backgroundColor: "rgba(168,85,247,0.2)",
                  color: "#e9d5ff",
                  border: "1px solid rgba(168,85,247,0.45)",
                }}
              >
                {isBoost
                  ? t("Cày thuê", "Boost")
                  : `${t("Kho:", "Stock:")} ${stock.toLocaleString("vi-VN")}`}
              </span>
            </div>
            <p className="font-mono text-lg font-black" style={{ color: "var(--tm-primary)" }}>
              {user ? price : t("Đăng nhập", "Sign In")}
            </p>
            {tags.length > 0 && (
              <p className="line-clamp-1 text-xs" style={{ color: "var(--tm-text-muted)" }}>
                &raquo; {t(tags[0])}
              </p>
            )}
          </div>
          <div className="mt-auto grid grid-cols-2 gap-2 pt-3">
            {id ? (
              <Link
                to={`/san-pham/${id}`}
                className="flex items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-xs font-semibold transition-colors hover:opacity-90"
                style={{ borderColor: "var(--tm-border)", color: "var(--tm-text)" }}
              >
                <Eye className="w-3.5 h-3.5" /> {t("Chi tiết", "Details")}
              </Link>
            ) : (
              <span />
            )}
            {user ? (
              <button
                type="button"
                onClick={() => (isBoost ? setShowBoost(true) : setShowConfirm(true))}
                disabled={buying || (!isBoost && stock <= 0)}
                className="tm-btn-primary flex items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs font-extrabold disabled:opacity-50"
              >
                {buying ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <ShoppingCart className="w-3.5 h-3.5" />
                )}
                {buying
                  ? "..."
                  : !isBoost && stock <= 0
                  ? t("Hết", "Sold Out")
                  : isBoost
                  ? t("Đặt cày", "Order")
                  : t("Mua ngay", "Buy Now")}
              </button>
            ) : (
              <Link
                to="/dang-nhap"
                className="tm-btn-primary flex items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs font-extrabold"
              >
                {t("Đăng nhập", "Sign In")}
              </Link>
            )}
          </div>
        </div>
      );
    }

    // 3. Giao diện ShopKietZ Classic (đồng bộ Light Mode trắng - xanh dương)
    return (
      <div
        className={`group flex min-h-48 flex-col rounded-2xl border bg-white p-4 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
          isBoost ? "border-blue-300 ring-1 ring-blue-100" : "border-slate-200 hover:border-blue-400"
        }`}
      >
        <div className="flex flex-col gap-2.5">
          <h3 className="line-clamp-2 text-sm font-black leading-snug text-slate-900 transition-colors group-hover:text-blue-600">
            {t(name)}
          </h3>
          <div className="flex flex-wrap gap-1.5">
            <span
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10px] font-black uppercase ${
                isBoost
                  ? "bg-blue-600 text-white"
                  : stock > 0
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : "bg-slate-100 text-slate-500 border border-slate-200"
              }`}
            >
              {isBoost ? (
                <>
                  <Sparkles className="w-3 h-3" />
                  <span>{t("Cày thuê", "Boosting")}</span>
                </>
              ) : (
                <>
                  <Package className="w-3 h-3" />
                  <span>
                    {t("Kho:", "Stock:")} {stock.toLocaleString("vi-VN")}
                  </span>
                </>
              )}
            </span>

            {!isBoost && stock > 0 && (
              <span
                className={`inline-flex items-center rounded-lg px-2 py-0.5 text-[10px] font-bold border ${
                  isPreOrderAccount
                    ? "bg-amber-50 text-amber-700 border-amber-200"
                    : "bg-blue-50 text-blue-700 border-blue-200"
                }`}
              >
                {isPreOrderAccount ? t("Đợi giao", "Pre-order") : t("Có sẵn", "Ready")}
              </span>
            )}
          </div>

          <p className="text-lg font-black leading-tight text-blue-600">
            {user ? price : t("Đăng nhập", "Sign In")}
          </p>

          {tags.length > 0 && (
            <p className="line-clamp-1 text-xs font-medium text-slate-500">
              &raquo; {t(tags[0])}
            </p>
          )}
        </div>

        <div className="mt-auto grid grid-cols-2 gap-2 pt-3 border-t border-slate-100">
          {id ? (
            <Link
              to={`/san-pham/${id}`}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 transition-colors"
            >
              <Eye className="w-3.5 h-3.5" /> {t("Chi tiết", "Details")}
            </Link>
          ) : (
            <span />
          )}
          {user ? (
            <button
              type="button"
              onClick={() => (isBoost ? setShowBoost(true) : setShowConfirm(true))}
              disabled={buying || (!isBoost && stock <= 0)}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 px-2 py-2 text-xs font-black uppercase text-white shadow-xs hover:opacity-95 transition-opacity disabled:opacity-50"
            >
              {buying ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <ShoppingCart className="w-3.5 h-3.5" />
              )}
              {buying
                ? "..."
                : !isBoost && stock <= 0
                ? t("Hết", "Sold Out")
                : isBoost
                ? t("Đặt cày", "Order")
                : isPreOrderAccount
                ? t("Đặt trước", "Pre-Order")
                : t("Mua ngay", "Buy Now")}
            </button>
          ) : (
            <Link
              to="/dang-nhap"
              className="flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 px-2 py-2 text-xs font-black uppercase text-white shadow-xs hover:opacity-95 transition-opacity"
            >
              <ShoppingCart className="w-3.5 h-3.5" /> {t("Đăng nhập", "Sign In")}
            </Link>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      {renderCard()}

      <PurchaseConfirmDialog
        open={showConfirm}
        onOpenChange={setShowConfirm}
        productName={name}
        price={price}
        numericPrice={numericPrice || 0}
        stock={stock}
        onConfirm={handleBuy}
        buying={buying}
      />

      <BoostPurchaseDialog
        open={showBoost}
        onOpenChange={setShowBoost}
        productName={name}
        price={price}
        onConfirm={handleBoostBuy}
        buying={buying}
      />

      {showAccDialog && (
        <Dialog open={showAccDialog} onOpenChange={setShowAccDialog}>
          <DialogContent
            className="sm:max-w-md rounded-2xl bg-white border-slate-200"
            onPointerDownOutside={(e) => e.preventDefault()}
          >
            <DialogHeader>
              <DialogTitle className="text-blue-600 flex items-center gap-2 font-black">
                {purchasedIsPreOrder
                  ? t("Đơn hàng đang chờ xử lý", "Order pending")
                  : t("Mua hàng thành công!", "Purchase successful!")}
              </DialogTitle>
              <DialogDescription className="text-slate-500">
                {purchasedIsPreOrder
                  ? t(ZALO_PENDING_MESSAGE)
                  : t(
                      "Đơn hàng đã được tạo. Xem chi tiết đơn hàng để lấy thông tin tài khoản.",
                      "Order created. View order details to get account info."
                    )}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                <p className="text-xs text-slate-500 mb-1 font-semibold">
                  {t("Sản phẩm:", "Product:")}
                </p>
                <p className="text-sm text-slate-900 font-bold">
                  {t(name)} (x{purchasedQuantity})
                </p>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                <p className="text-xs text-slate-500 mb-1 font-semibold">
                  {t("Mã đơn:", "Order ID:")}
                </p>
                <p className="text-sm text-blue-600 font-mono font-black">{purchasedOrderCode}</p>
              </div>
              {purchasedIsPreOrder ? (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-1.5">
                  <p className="text-xs font-bold text-amber-700">
                    {t("Hướng dẫn nhận tài khoản:", "Account delivery guide:")}
                  </p>
                  <p className="text-xs text-slate-700">{t(ZALO_PENDING_MESSAGE)}.</p>
                  <a
                    href="https://zalo.me/0987672604"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block pt-1 text-xs font-bold text-blue-600 underline"
                  >
                    {t("Mở Zalo Admin (0987672604)", "Open Zalo Admin (0987672604)")} &rarr;
                  </a>
                </div>
              ) : (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                  <p className="text-xs text-slate-500 mb-1 font-semibold">
                    {t("Thông tin tài khoản:", "Account info:")}
                  </p>
                  <p className="text-sm text-slate-400">●●●●●●●● ({t("đã ẩn", "hidden")})</p>
                  <p className="text-xs text-slate-500 mt-1">
                    {t(
                      'Bấm "Xem chi tiết" để xem thông tin tài khoản đầy đủ.',
                      'Click "View details" to see full account info.'
                    )}
                  </p>
                </div>
              )}
            </div>
            <DialogFooter className="flex flex-col sm:flex-row gap-2">
              <Link
                to={`/don-hang/${purchasedOrderId}`}
                onClick={() => setShowAccDialog(false)}
                className="flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-sky-500 to-blue-600 text-white rounded-xl text-sm font-bold hover:opacity-95 transition-opacity"
              >
                <Eye className="w-4 h-4" /> {t("Xem chi tiết", "View details")}
              </Link>
              <button
                type="button"
                onClick={() => {
                  setShowAccDialog(false);
                  window.location.reload();
                }}
                className="px-4 py-2.5 bg-blue-50 text-blue-700 border border-blue-200 rounded-xl text-sm font-bold hover:bg-blue-100 transition-colors"
              >
                {t("Mua thêm", "Buy more")}
              </button>
              <Link
                to="/lich-su-mua"
                onClick={() => setShowAccDialog(false)}
                className="px-4 py-2.5 bg-slate-100 text-slate-700 rounded-xl text-sm font-bold hover:bg-slate-200 transition-colors text-center"
              >
                {t("Lịch sử giao dịch", "Order history")}
              </Link>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      <Dialog open={showInsufficientBalance} onOpenChange={setShowInsufficientBalance}>
        <DialogContent className="sm:max-w-sm max-w-[90%] rounded-2xl p-6 text-center bg-white border-0 shadow-2xl">
          <div className="flex flex-col items-center gap-4 py-4">
            <div className="w-16 h-16 rounded-full bg-red-100 flex items-center justify-center">
              <AlertTriangle className="w-8 h-8 text-red-500" />
            </div>
            <DialogTitle className="text-lg font-bold text-slate-900">
              {t("Số dư không đủ, vui lòng nạp thêm", "Insufficient balance, please top up")}
            </DialogTitle>
            <button
              type="button"
              onClick={() => setShowInsufficientBalance(false)}
              className="w-full py-3 bg-gradient-to-r from-sky-500 to-blue-600 text-white rounded-xl text-base font-bold hover:opacity-95 transition-opacity"
            >
              OK
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default ProductCard;
