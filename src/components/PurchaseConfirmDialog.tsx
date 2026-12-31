import { useEffect, useState } from "react";
import { ShoppingCart, Loader2, Minus, Plus, X, Tag, Heart } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useStorePrefs } from "@/contexts/StorePrefsContext";

interface PurchaseConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  productName: string;
  price: string;
  numericPrice: number;
  stock: number;
  onConfirm: (quantity: number, discountCode?: string) => void;
  buying: boolean;
  description?: string;
  soldCount?: number;
}

const PurchaseConfirmDialog = ({
  open,
  onOpenChange,
  productName,
  price,
  numericPrice,
  stock,
  onConfirm,
  buying,
  description,
  soldCount,
}: PurchaseConfirmDialogProps) => {
  const { user } = useAuth();
  const { formatPrice, t } = useStorePrefs();

  const [quantity, setQuantity] = useState(1);
  const [discountCode, setDiscountCode] = useState("");
  const [balance, setBalance] = useState<number | null>(null);

  useEffect(() => {
    if (!open) return;
    setQuantity(1);
    setDiscountCode("");

    if (user?.id) {
      supabase
        .from("profiles")
        .select("balance")
        .eq("id", user.id)
        .maybeSingle()
        .then(({ data }) => {
          setBalance(typeof data?.balance === "number" ? data.balance : 0);
        });
    }
  }, [open, user?.id]);

  const maxQty = Math.max(1, stock || 1);
  const totalAmount = numericPrice * quantity;
  const isInsufficient = balance !== null && totalAmount > balance;

  const handleDecrease = () => setQuantity((q) => Math.max(1, q - 1));
  const handleIncrease = () => setQuantity((q) => Math.min(maxQty, q + 1));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[780px] w-[calc(100%-1.5rem)] rounded-2xl bg-white border border-slate-200 p-0 shadow-2xl overflow-visible [&>button.absolute]:hidden">
        {/* Nút đóng X tròn nổi góc trên phải */}
        <button
          type="button"
          onClick={() => onOpenChange(false)}
          aria-label="Đóng"
          className="absolute -top-3 -right-3 z-20 flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-lg hover:bg-slate-50 hover:text-slate-900 transition-colors"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-12 divide-y md:divide-y-0 md:divide-x divide-slate-100">
          {/* CỘT TRÁI: Thông tin sản phẩm */}
          <div className="md:col-span-5 p-6 sm:p-7 flex flex-col justify-between gap-5">
            <div className="space-y-3.5">
              <DialogTitle className="text-lg sm:text-xl font-black text-slate-900 leading-snug">
                {t(productName)}
              </DialogTitle>

              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center rounded-lg bg-blue-600 px-2.5 py-1 text-[11px] font-black uppercase text-white">
                  {t("Kho hàng:", "Stock:")} {stock.toLocaleString("vi-VN")}
                </span>
                {typeof soldCount === "number" && (
                  <span className="inline-flex items-center rounded-lg bg-emerald-500 px-2.5 py-1 text-[11px] font-black uppercase text-white">
                    {t("Đã bán:", "Sold:")} {soldCount.toLocaleString("vi-VN")}
                  </span>
                )}
              </div>

              <div className="text-2xl sm:text-3xl font-black text-blue-600 pt-1">
                {price}
              </div>

              {description && (
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed line-clamp-4 whitespace-pre-line">
                  {description}
                </p>
              )}
            </div>

            <div className="pt-4 border-t border-slate-100 flex items-center gap-2 text-xs font-medium text-slate-500">
              <Tag className="w-3.5 h-3.5 text-blue-500" />
              <span>{t("Giao dịch tự động • Bảo mật 100%", "Instant delivery • 100% secure")}</span>
            </div>
          </div>

          {/* CỘT PHẢI: Thông tin mua hàng */}
          <div className="md:col-span-7 p-6 sm:p-7 bg-slate-50/60 space-y-4">
            <h3 className="text-center text-sm sm:text-base font-black uppercase tracking-wide text-slate-900">
              {t("THÔNG TIN MUA HÀNG", "ORDER SUMMARY")}
            </h3>

            <div className="space-y-3 text-sm">
              {/* Số dư */}
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-slate-600">{t("Số dư của tôi:", "My balance:")}</span>
                <span className="font-black text-rose-600 tabular-nums">
                  {balance !== null ? formatPrice(balance) : "..."}
                </span>
              </div>

              {/* Số lượng */}
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-slate-600">
                  {t("Số lượng cần mua:", "Quantity:")} <span className="text-rose-500">*</span>
                </span>
                <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
                  <button
                    type="button"
                    onClick={handleDecrease}
                    disabled={quantity <= 1 || buying}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 disabled:opacity-40 transition"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <input
                    type="number"
                    min={1}
                    max={maxQty}
                    value={quantity}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (!Number.isNaN(val)) {
                        setQuantity(Math.max(1, Math.min(maxQty, Math.floor(val))));
                      }
                    }}
                    className="w-12 bg-transparent text-center font-black text-slate-900 focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                  <button
                    type="button"
                    onClick={handleIncrease}
                    disabled={quantity >= maxQty || buying}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 disabled:opacity-40 transition"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Mã giảm giá */}
              <div className="flex items-center justify-between gap-3">
                <span className="font-medium text-slate-600 shrink-0">
                  {t("Mã giảm giá:", "Coupon:")}
                </span>
                <input
                  type="text"
                  value={discountCode}
                  onChange={(e) => setDiscountCode(e.target.value.toUpperCase())}
                  placeholder={t("Nhập mã giảm giá nếu có", "Enter coupon code")}
                  className="w-full max-w-[230px] h-9 rounded-xl border border-slate-200 bg-white px-3 text-center text-xs sm:text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="border-t border-slate-200/80 pt-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-slate-600">{t("Thành tiền:", "Subtotal:")}</span>
                  <span className="font-bold text-slate-900 tabular-nums">
                    {formatPrice(totalAmount)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">
                    {t("Tổng tiền thanh toán:", "Total:")}
                  </span>
                  <span className="text-lg sm:text-xl font-black text-blue-600 tabular-nums">
                    {formatPrice(totalAmount)}
                  </span>
                </div>
              </div>
            </div>

            {isInsufficient && (
              <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-center text-xs font-bold text-rose-600">
                {t("Số dư không đủ, vui lòng nạp thêm tiền!", "Insufficient balance, please top up!")}
              </p>
            )}

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                disabled={buying || stock <= 0}
                onClick={() => onConfirm(quantity, discountCode.trim() || undefined)}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 py-3.5 text-sm sm:text-base font-black uppercase text-white shadow-md hover:opacity-95 disabled:opacity-50 transition"
              >
                {buying ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <ShoppingCart className="h-5 w-5" />
                )}
                <span>{buying ? t("ĐANG XỬ LÝ...", "PROCESSING...") : t("THANH TOÁN", "CHECKOUT")}</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenChange(false)}
                className="w-full flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white py-2.5 text-xs sm:text-sm font-bold text-slate-700 hover:bg-slate-100 transition"
              >
                <Heart className="h-4 w-4 text-slate-400" />
                <span>{t("Đóng / Xem thêm sản phẩm khác", "Close / Continue shopping")}</span>
              </button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default PurchaseConfirmDialog;
