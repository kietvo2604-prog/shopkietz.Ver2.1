import { useState, useEffect, useMemo } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import TopBar from "@/components/TopBar";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import AccountSidebar from "@/components/AccountSidebar";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useStorePrefs } from "@/contexts/StorePrefsContext";
import {
  ArrowLeft,
  ShoppingCart,
  Loader2,
  AlertCircle,
  Clock,
  Pencil,
  Save,
  X,
  ImagePlus,
  CheckCircle2,
  ImageOff,
  Search,
  Tag,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import PurchaseConfirmDialog from "@/components/PurchaseConfirmDialog";
import BoostPurchaseDialog from "@/components/BoostPurchaseDialog";

const IMAGE_URL_REGEX = /https?:\/\/[^\s]+\.(?:png|jpg|jpeg|gif|webp|svg)(?:\?[^\s]*)?/gi;
const ZALO_PENDING_MESSAGE = "Vui lòng liên hệ zalo ad 0987672604 kèm mã đơn để được duyệt";

type ProductAccountRow = {
  id: string;
  product_id: string;
  is_sold: boolean;
  created_at?: string;
  account_code: string;
};

const formatAccCode = (index: number) => `#${String(index + 1).padStart(3, "0")}`;

const ProductImage = ({ src, alt }: { src?: string | null; alt: string }) => {
  const { t } = useStorePrefs();
  const [loaded, setLoaded] = useState(false);
  const [errored, setErrored] = useState(false);
  useEffect(() => {
    setLoaded(false);
    setErrored(false);
  }, [src]);

  return (
    <div className="relative w-full aspect-square rounded-2xl overflow-hidden bg-slate-100 border border-slate-200">
      {!src || errored ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-slate-400">
          <ImageOff className="w-10 h-10" />
          <span className="text-xs font-medium">{t("Không có ảnh", "No image")}</span>
        </div>
      ) : (
        <>
          {!loaded && (
            <div className="absolute inset-0 animate-pulse bg-slate-200/70" />
          )}
          <img
            key={src}
            src={src}
            alt={alt}
            loading="eager"
            onLoad={() => setLoaded(true)}
            onError={() => setErrored(true)}
            className={`absolute inset-0 w-full h-full object-contain transition-opacity duration-300 ${
              loaded ? "opacity-100" : "opacity-0"
            }`}
          />
        </>
      )}
    </div>
  );
};

const DescriptionWithImages = ({ text }: { text: string }) => {
  const { t } = useStorePrefs();
  const tokens: Array<{ type: "text" | "image"; value: string }> = [];
  let lastIndex = 0;
  const regex = new RegExp(IMAGE_URL_REGEX.source, "gi");
  let m: RegExpExecArray | null;
  while ((m = regex.exec(text)) !== null) {
    if (m.index > lastIndex) tokens.push({ type: "text", value: text.slice(lastIndex, m.index) });
    tokens.push({ type: "image", value: m[0] });
    lastIndex = m.index + m[0].length;
  }
  if (lastIndex < text.length) tokens.push({ type: "text", value: text.slice(lastIndex) });

  return (
    <div className="space-y-2">
      {tokens.map((tok, i) => {
        if (tok.type === "image") {
          return (
            <a key={i} href={tok.value} target="_blank" rel="noopener noreferrer" className="block my-2">
              <img
                src={tok.value}
                alt={t("Ảnh sản phẩm", "Product image")}
                className="max-w-full rounded-xl border border-slate-200 max-h-72 object-contain"
              />
            </a>
          );
        }
        const lines = tok.value.split("\n").map((l) => l.trim()).filter(Boolean);
        if (!lines.length) return null;
        return (
          <ul key={i} className="space-y-1.5">
            {lines.map((line, j) => (
              <li key={j} className="flex items-start gap-2 text-sm text-slate-700">
                <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                <span className="leading-snug">{t(line)}</span>
              </li>
            ))}
          </ul>
        );
      })}
    </div>
  );
};

const ProductDetail = () => {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { formatPrice, t } = useStorePrefs();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [product, setProduct] = useState<any>(null);
  const [accountItems, setAccountItems] = useState<ProductAccountRow[]>([]);
  const [soldCount, setSoldCount] = useState<number>(0);
  const [searchCode, setSearchCode] = useState("");
  const [statusFilter, setStatusFilter] = useState<"available" | "all">("available");
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState<any>({});
  const [saving, setSaving] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [showBoost, setShowBoost] = useState(false);
  const [buying, setBuying] = useState(false);
  const [selectedAccId, setSelectedAccId] = useState<string | null>(null);
  const [selectedAccCode, setSelectedAccCode] = useState<string | null>(null);
  const [activeImage, setActiveImage] = useState<string | null>(null);

  const isPreOrderAccount =
    product?.product_type !== "boost" && product?.account_availability === "pre_order";

  const gallery = useMemo<string[]>(() => {
    if (!product) return [];
    const urls: string[] = [];
    if (product.image_url) urls.push(product.image_url);
    const desc: string = product.description || "";
    const found = desc.match(IMAGE_URL_REGEX) || [];
    for (const u of found) if (!urls.includes(u)) urls.push(u);
    return urls;
  }, [product]);

  useEffect(() => {
    setActiveImage(gallery[0] || null);
  }, [gallery]);

  const descriptionText = useMemo(() => {
    if (!product?.description) return "";
    return product.description.replace(IMAGE_URL_REGEX, "").replace(/\n{2,}/g, "\n").trim();
  }, [product]);

  useEffect(() => {
    const fetchProduct = async () => {
      if (!id) return;
      setLoading(true);

      const [{ data }, { data: accRows }, { count }] = await Promise.all([
        supabase.from("products").select("*").eq("id", id).single(),
        supabase
          .from("product_accounts")
          .select("id, product_id, is_sold, created_at")
          .eq("product_id", id)
          .order("created_at", { ascending: true }),
        supabase
          .from("product_accounts")
          .select("*", { count: "exact", head: true })
          .eq("product_id", id)
          .eq("is_sold", true),
      ]);

      setProduct(data);
      if (data) setEditForm(data);
      setSoldCount(count || 0);

      const mappedRows: ProductAccountRow[] = (accRows || []).map((row: any, idx: number) => ({
        id: row.id,
        product_id: row.product_id,
        is_sold: Boolean(row.is_sold),
        created_at: row.created_at,
        account_code: formatAccCode(idx),
      }));
      setAccountItems(mappedRows);
      setLoading(false);
    };
    void fetchProduct();
  }, [id]);

  useEffect(() => {
    if (!user) return;
    supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .eq("role", "admin")
      .then(({ data }) => {
        if (data && data.length > 0) setIsAdmin(true);
      });
  }, [user]);

  const filteredAccounts = useMemo(() => {
    const kw = searchCode.trim().toLowerCase();
    return accountItems.filter((item) => {
      if (statusFilter === "available" && item.is_sold) return false;
      if (kw && !item.account_code.toLowerCase().includes(kw)) return false;
      return true;
    });
  }, [accountItems, searchCode, statusFilter]);

  const availableCount = useMemo(
    () => accountItems.filter((a) => !a.is_sold).length,
    [accountItems]
  );

  const handleSaveEdit = async () => {
    setSaving(true);
    const { error } = await supabase
      .from("products")
      .update({
        name: editForm.name,
        description: editForm.description,
        price: editForm.price,
        stock: editForm.stock,
        category: editForm.category,
        account_info: editForm.account_info,
        account_availability: editForm.account_availability ?? "ready",
      })
      .eq("id", product.id);
    setSaving(false);
    if (error) {
      toast({
        title: t("Lỗi", "Error"),
        description: t("Không thể cập nhật sản phẩm.", "Could not update product."),
        variant: "destructive",
      });
    } else {
      setProduct({ ...product, ...editForm });
      setEditing(false);
      toast({ title: t("Đã cập nhật sản phẩm!", "Product updated!") });
    }
  };

  const handleBuy = async (quantity: number = 1, discountCode?: string) => {
    if (!user) {
      toast({ title: t("Vui lòng đăng nhập", "Please sign in"), variant: "destructive" });
      return;
    }
    setBuying(true);

    const { data, error } = selectedAccId
      ? await supabase.rpc("purchase_single_account" as any, {
          p_user_id: user.id,
          p_product_id: product.id,
          p_account_id: selectedAccId,
          p_discount_code: discountCode || null,
        })
      : await supabase.rpc("purchase_product_batch", {
          p_user_id: user.id,
          p_product_id: product.id,
          p_quantity: quantity,
          p_discount_code: discountCode || null,
        } as any);

    if (error) {
      setBuying(false);
      toast({ title: t("Lỗi", "Error"), description: error.message, variant: "destructive" });
      return;
    }

    const result = data as any;
    if (!result?.success) {
      setBuying(false);
      toast({
        title: result?.error || t("Mua hàng thất bại", "Purchase failed"),
        variant: "destructive",
      });
      return;
    }

    if (isPreOrderAccount && result.order_id) {
      await supabase
        .from("orders")
        .update({ status: "pending", admin_note: ZALO_PENDING_MESSAGE } as any)
        .eq("id", result.order_id);
      setBuying(false);
      toast({
        title: t("Đơn đang chờ xử lý", "Order pending"),
        description: `${ZALO_PENDING_MESSAGE} (${t("Mã", "Code")}: ${result.order_code || result.order_id})`,
      });
      window.location.href = `/don-hang/${result.order_id}`;
      return;
    }

    setBuying(false);
    setSelectedAccId(null);
    setSelectedAccCode(null);
    toast({
      title: t("Mua hàng thành công!", "Purchase successful!"),
      description: `${t("Mã đơn", "Order ID")}: ${result.order_code}`,
    });
    window.location.href = `/don-hang/${result.order_id}`;
  };

  const handleBoostBuy = async (username: string, password: string, note: string) => {
    if (!user) return;
    if (!username.trim() || !password.trim()) {
      toast({
        title: t("Vui lòng nhập tài khoản và mật khẩu", "Please enter username and password"),
        variant: "destructive",
      });
      return;
    }
    setBuying(true);
    const { data, error } = await supabase.rpc("purchase_boost" as any, {
      p_user_id: user.id,
      p_product_id: product.id,
      p_username: username,
      p_password: password,
      p_note: note,
    });
    setBuying(false);
    if (error) {
      toast({ title: t("Lỗi", "Error"), description: error.message, variant: "destructive" });
      return;
    }
    const r = data as any;
    if (!r?.success) {
      toast({
        title: r?.error || t("Đặt thất bại", "Order failed"),
        variant: "destructive",
      });
      return;
    }
    setShowBoost(false);
    toast({
      title: t("Đã đặt dịch vụ cày thuê!", "Boosting order placed!"),
      description: `${t("Mã đơn", "Order ID")}: ${r.order_code}. Admin ${t(
        "sẽ xử lý sớm.",
        "will process soon."
      )}`,
    });
    navigate("/lich-su-cay-thue");
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f4f7fb] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-screen bg-[#f4f7fb]">
        <TopBar />
        <Header />
        <main className="container mx-auto px-4 py-16 text-center">
          <AlertCircle className="w-12 h-12 text-slate-400 mx-auto mb-4" />
          <p className="text-slate-500 mb-4">{t("Không tìm thấy sản phẩm.", "Product not found.")}</p>
          <Link
            to="/"
            className="inline-block px-6 py-3 bg-gradient-to-r from-sky-500 to-blue-600 text-white font-bold rounded-xl text-sm"
          >
            {t("Về trang chủ", "Back to Home")}
          </Link>
        </main>
        <Footer />
      </div>
    );
  }

  const displayStock =
    product.product_type === "boost"
      ? "∞"
      : (accountItems.length > 0 ? availableCount : product.stock).toLocaleString("vi-VN");

  return (
    <div className="min-h-screen bg-[#f4f7fb] text-slate-900">
      <TopBar />
      <Header />
      <main className="mx-auto max-w-7xl px-3 sm:px-4 py-6 space-y-6">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-blue-600 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> {t("Quay lại cửa hàng", "Back to store")}
        </Link>

        <div className="flex flex-col lg:flex-row gap-6 items-start">
          <AccountSidebar />

          <div className="flex-1 min-w-0 w-full space-y-6">
            {/* Thông tin chi tiết sản phẩm */}
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
              {isAdmin && !editing && (
                <div className="flex justify-end px-6 pt-4">
                  <button
                    onClick={() => setEditing(true)}
                    className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 transition-colors"
                    title={t("Chỉnh sửa", "Edit")}
                  >
                    <Pencil className="w-4 h-4 text-slate-700" />
                  </button>
                </div>
              )}

              <div className="p-5 sm:p-6 space-y-5">
                {editing ? (
                  <div className="space-y-4">
                    <div>
                      <label className="text-xs font-bold text-slate-600 mb-1 block">
                        {t("Tên sản phẩm", "Product name")}
                      </label>
                      <input
                        value={editForm.name}
                        onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-4 text-slate-900 text-sm focus:outline-none focus:border-blue-500"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="text-xs font-bold text-slate-600 mb-1 block">
                          {t("Giá (VNĐ)", "Price (VND)")}
                        </label>
                        <input
                          type="number"
                          value={editForm.price}
                          onChange={(e) => setEditForm({ ...editForm, price: Number(e.target.value) })}
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-4 text-slate-900 text-sm focus:outline-none focus:border-blue-500"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-bold text-slate-600 mb-1 block">
                          {t("Kho hàng", "Stock")}
                        </label>
                        <input
                          type="number"
                          value={editForm.stock}
                          onChange={(e) => setEditForm({ ...editForm, stock: Number(e.target.value) })}
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-4 text-slate-900 text-sm focus:outline-none focus:border-blue-500"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-600 mb-1 block">
                        {t("Danh mục", "Category")}
                      </label>
                      <select
                        value={editForm.category}
                        onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-4 text-slate-900 text-sm focus:outline-none focus:border-blue-500"
                      >
                        {["Blox Fruits", "Random", "Robux", "Gamepass", "Khác"].map((c) => (
                          <option key={c} value={c}>
                            {t(c)}
                          </option>
                        ))}
                      </select>
                    </div>
                    {editForm.product_type !== "boost" && (
                      <div>
                        <label className="text-xs font-bold text-slate-600 mb-1 block">
                          {t("Tình trạng kho tài khoản", "Account stock status")}
                        </label>
                        <select
                          value={editForm.account_availability || "ready"}
                          onChange={(e) =>
                            setEditForm({ ...editForm, account_availability: e.target.value })
                          }
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-4 text-slate-900 text-sm focus:outline-none focus:border-blue-500"
                        >
                          <option value="ready">{t("Tài khoản có sẵn", "Ready accounts")}</option>
                          <option value="pre_order">
                            {t("Tài khoản chưa có sẵn", "Pre-order accounts")}
                          </option>
                        </select>
                      </div>
                    )}
                    <div>
                      <label className="text-xs font-bold text-slate-600 mb-1 block">
                        {t("Mô tả", "Description")}
                      </label>
                      <textarea
                        value={editForm.description || ""}
                        onChange={(e) =>
                          setEditForm({ ...editForm, description: e.target.value })
                        }
                        rows={3}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-4 text-slate-900 text-sm focus:outline-none focus:border-blue-500 resize-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const url = prompt(t("Nhập link ảnh (URL):", "Enter image URL:"));
                          if (url && url.trim()) {
                            const current = editForm.description || "";
                            setEditForm({
                              ...editForm,
                              description: current + (current ? "\n" : "") + url.trim(),
                            });
                          }
                        }}
                        className="mt-1 flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
                      >
                        <ImagePlus className="w-3.5 h-3.5" /> {t("Chèn link ảnh", "Insert image URL")}
                      </button>
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-600 mb-1 block">
                        {t("Thông tin tài khoản (Tk:Mk)", "Account credentials (User:Pass)")}
                      </label>
                      <textarea
                        value={editForm.account_info || ""}
                        onChange={(e) =>
                          setEditForm({ ...editForm, account_info: e.target.value })
                        }
                        rows={3}
                        placeholder="VD: username:password"
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-4 text-slate-900 text-sm font-mono focus:outline-none focus:border-blue-500 resize-none"
                      />
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={handleSaveEdit}
                        disabled={saving}
                        className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-sky-500 to-blue-600 text-white rounded-xl text-sm font-bold disabled:opacity-50"
                      >
                        <Save className="w-4 h-4" />{" "}
                        {saving ? t("Đang lưu...", "Saving...") : t("Lưu thay đổi", "Save changes")}
                      </button>
                      <button
                        onClick={() => {
                          setEditing(false);
                          setEditForm(product);
                        }}
                        className="px-5 py-2.5 bg-slate-100 text-slate-700 rounded-xl text-sm font-bold hover:bg-slate-200"
                      >
                        <X className="w-4 h-4 inline mr-1" /> {t("Huỷ", "Cancel")}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
                    <div className="md:col-span-5 space-y-3">
                      <ProductImage src={activeImage} alt={product.name} />
                      {gallery.length > 1 && (
                        <div className="flex gap-2 overflow-x-auto pb-1">
                          {gallery.map((url) => {
                            const active = url === activeImage;
                            return (
                              <button
                                key={url}
                                type="button"
                                onClick={() => setActiveImage(url)}
                                className={`shrink-0 w-16 h-16 rounded-xl overflow-hidden border-2 transition-all bg-slate-50 ${
                                  active
                                    ? "border-blue-600"
                                    : "border-slate-200 opacity-75 hover:opacity-100"
                                }`}
                              >
                                <img
                                  src={url}
                                  alt="thumb"
                                  loading="lazy"
                                  className="w-full h-full object-contain"
                                />
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <div className="md:col-span-7 space-y-4">
                      <h1 className="text-xl sm:text-2xl font-black text-slate-900 leading-tight">
                        {t(product.name)}
                      </h1>

                      <div className="flex flex-wrap gap-2">
                        <span className="inline-flex items-center px-3 py-1 rounded-lg bg-blue-600 text-white text-xs font-bold">
                          {t("Kho còn:", "In stock:")} <span className="ml-1 font-black">{displayStock}</span>
                        </span>
                        <span className="inline-flex items-center px-3 py-1 rounded-lg bg-emerald-500 text-white text-xs font-bold">
                          {t("Đã bán:", "Sold:")} <span className="ml-1 font-black">{soldCount}</span>
                        </span>
                        <span className="inline-flex items-center px-3 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold border border-slate-200">
                          {t(product.category)}
                        </span>
                      </div>

                      {isPreOrderAccount && (
                        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
                          <b>{t("Tài khoản chưa có sẵn:", "Pre-order account:")}</b>{" "}
                          {t(ZALO_PENDING_MESSAGE)}.
                        </div>
                      )}

                      {user ? (
                        <div className="text-2xl sm:text-3xl font-black text-blue-600">
                          {formatPrice(product.price)}
                        </div>
                      ) : (
                        <Link
                          to="/dang-nhap"
                          className="inline-block text-sm font-bold text-blue-600 hover:underline"
                        >
                          {t("Đăng nhập để xem giá", "Sign in to view price")}
                        </Link>
                      )}

                      {descriptionText && <DescriptionWithImages text={descriptionText} />}

                      {product.created_at && (
                        <p className="text-xs text-slate-400 flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" /> {t("Ngày đăng:", "Posted:")}{" "}
                          {new Date(product.created_at).toLocaleString("vi-VN")}
                        </p>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                        {user ? (
                          product.product_type === "boost" ? (
                            <button
                              onClick={() => setShowBoost(true)}
                              disabled={buying}
                              className="w-full py-3 bg-gradient-to-r from-sky-500 to-blue-600 text-white rounded-xl text-sm font-black uppercase shadow-sm hover:opacity-95 disabled:opacity-50 flex items-center justify-center gap-2"
                            >
                              <ShoppingCart className="w-4 h-4" />{" "}
                              {t("ĐẶT CÀY THUÊ", "ORDER BOOSTING")}
                            </button>
                          ) : (
                            <button
                              onClick={() => {
                                setSelectedAccId(null);
                                setSelectedAccCode(null);
                                setShowConfirm(true);
                              }}
                              disabled={buying || Number(displayStock) <= 0}
                              className="w-full py-3 bg-gradient-to-r from-sky-500 to-blue-600 text-white rounded-xl text-sm font-black uppercase shadow-sm hover:opacity-95 disabled:opacity-50 flex items-center justify-center gap-2"
                            >
                              <ShoppingCart className="w-4 h-4" />
                              {Number(displayStock) <= 0
                                ? t("HẾT HÀNG", "SOLD OUT")
                                : isPreOrderAccount
                                ? t("ĐẶT TRƯỚC TÀI KHOẢN", "PRE-ORDER ACCOUNT")
                                : t("MUA NHANH", "BUY NOW")}
                            </button>
                          )
                        ) : (
                          <Link
                            to="/dang-nhap"
                            className="w-full py-3 bg-gradient-to-r from-sky-500 to-blue-600 text-white rounded-xl text-sm font-black uppercase shadow-sm flex items-center justify-center gap-2"
                          >
                            <ShoppingCart className="w-4 h-4" />{" "}
                            {t("ĐĂNG NHẬP ĐỂ MUA", "SIGN IN TO BUY")}
                          </Link>
                        )}
                        <Link
                          to="/"
                          className="w-full py-3 bg-slate-100 text-slate-700 rounded-xl text-sm font-bold hover:bg-slate-200 flex items-center justify-center gap-2 border border-slate-200"
                        >
                          <ArrowLeft className="w-4 h-4" /> {t("QUAY LẠI", "BACK")}
                        </Link>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* DANH SÁCH TỪNG ACC TRONG KHO (Mỗi acc có mã số riêng #001, #002...) */}
            {product.product_type !== "boost" && accountItems.length > 0 && (
              <section className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base sm:text-lg font-black uppercase text-slate-900">
                      Danh sách tài khoản trong kho ({filteredAccounts.length})
                    </h2>
                    <p className="text-xs text-slate-500">
                      Hiển thị đúng số lượng acc thực tế đã up ({availableCount} acc chưa bán,{" "}
                      {soldCount} acc đã bán).
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                    <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
                      <button
                        type="button"
                        onClick={() => setStatusFilter("available")}
                        className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                          statusFilter === "available"
                            ? "bg-blue-600 text-white"
                            : "text-slate-600 hover:text-blue-600"
                        }`}
                      >
                        Chưa bán ({availableCount})
                      </button>
                      <button
                        type="button"
                        onClick={() => setStatusFilter("all")}
                        className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                          statusFilter === "all"
                            ? "bg-blue-600 text-white"
                            : "text-slate-600 hover:text-blue-600"
                        }`}
                      >
                        Tất cả ({accountItems.length})
                      </button>
                    </div>

                    <div className="relative flex-1 sm:w-56">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                      <input
                        value={searchCode}
                        onChange={(e) => setSearchCode(e.target.value)}
                        placeholder="Tìm mã (vd: #005)..."
                        className="w-full h-9 rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                  </div>
                </div>

                {filteredAccounts.length === 0 ? (
                  <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center text-sm text-slate-500">
                    Không có acc nào khớp bộ lọc.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                    {filteredAccounts.map((acc) => (
                      <div
                        key={acc.id}
                        className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 transition-all ${
                          acc.is_sold
                            ? "bg-slate-50 border-slate-200 opacity-70"
                            : "bg-white border-slate-200 shadow-xs hover:border-blue-400 hover:shadow-md"
                        }`}
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1 rounded-lg bg-blue-50 border border-blue-200 px-2.5 py-1 text-xs font-black text-blue-700 font-mono">
                              <Tag className="w-3.5 h-3.5" />
                              <span>MÃ {acc.account_code}</span>
                            </span>
                            <span
                              className={`rounded-lg px-2 py-0.5 text-[10px] font-black uppercase ${
                                acc.is_sold
                                  ? "bg-slate-200 text-slate-600"
                                  : "bg-emerald-50 text-emerald-600"
                              }`}
                            >
                              {acc.is_sold ? "Đã bán" : "Sẵn sàng"}
                            </span>
                          </div>
                          <p className="text-xs font-bold text-slate-700 line-clamp-1">
                            {t(product.name)}
                          </p>
                        </div>

                        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                          <span className="text-sm font-black text-blue-600">
                            {user ? formatPrice(product.price) : "Liên hệ"}
                          </span>
                          <button
                            type="button"
                            disabled={acc.is_sold || buying}
                            onClick={() => {
                              if (!user) {
                                navigate("/dang-nhap");
                                return;
                              }
                              setSelectedAccId(acc.id);
                              setSelectedAccCode(acc.account_code);
                              setShowConfirm(true);
                            }}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 px-3.5 py-2 text-[11px] font-black uppercase text-white shadow-xs hover:opacity-95 disabled:opacity-40 transition"
                          >
                            <ShoppingCart className="w-3.5 h-3.5" />
                            <span>{acc.is_sold ? "Đã bán" : "Mua acc"}</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}
          </div>
        </div>
      </main>
      <Footer />

      <PurchaseConfirmDialog
        open={showConfirm}
        onOpenChange={(open) => {
          setShowConfirm(open);
          if (!open) {
            setSelectedAccId(null);
            setSelectedAccCode(null);
          }
        }}
        productName={
          selectedAccCode ? `${product.name} (${selectedAccCode})` : product.name
        }
        price={formatPrice(product.price)}
        numericPrice={product.price}
        stock={selectedAccId ? 1 : accountItems.length > 0 ? availableCount : product.stock}
        onConfirm={(qty, code) => handleBuy(qty, code)}
        buying={buying}
      />

      <BoostPurchaseDialog
        open={showBoost}
        onOpenChange={setShowBoost}
        productName={product.name}
        price={formatPrice(product.price)}
        onConfirm={handleBoostBuy}
        buying={buying}
      />
    </div>
  );
};

export default ProductDetail;
