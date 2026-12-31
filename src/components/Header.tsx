import {
  Search,
  ShoppingCart,
  ChevronDown,
  LogOut,
  User,
  Shield,
  Package,
  CreditCard,
  Newspaper,
  Home,
  LayoutGrid,
  Menu,
  X,
  FileText,
  Gamepad2,
  Gift,
  History,
  Wallet,
} from "lucide-react";
import { useState, useRef, useEffect } from "react";
import { useLocation, useNavigate, Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useStorePrefs } from "@/contexts/StorePrefsContext";
import { supabase } from "@/integrations/supabase/client";

const DEFAULT_AVATAR_URL = "https://www.shopkietz.store/images/default-avatar.png";

type Category = { id: string; name: string; slug: string; image_url: string | null };

const Header = () => {
  const { user, signOut } = useAuth();
  const { formatPrice, t } = useStorePrefs();

  const location = useLocation();
  const navigate = useNavigate();
  const currentPath = location.pathname;

  const [searchQuery, setSearchQuery] = useState("");
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [mobileCatOpen, setMobileCatOpen] = useState(false);
  const [mobileTopupOpen, setMobileTopupOpen] = useState(false);
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [topupOpen, setTopupOpen] = useState(false);
  const [productOpen, setProductOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [balance, setBalance] = useState<number | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string>(DEFAULT_AVATAR_URL);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [profileDisplayName, setProfileDisplayName] = useState<string | null>(null);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [isTouch, setIsTouch] = useState(false);

  const userMenuRef = useRef<HTMLDivElement>(null);
  const topupRef = useRef<HTMLDivElement>(null);
  const productRef = useRef<HTMLDivElement>(null);
  const userMenuTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const topupTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const productTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearHoverTimer = (timer: React.MutableRefObject<ReturnType<typeof setTimeout> | null>) => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  };
  const delayClose = (
    timer: React.MutableRefObject<ReturnType<typeof setTimeout> | null>,
    setter: (v: boolean) => void
  ) => {
    clearHoverTimer(timer);
    timer.current = setTimeout(() => setter(false), 180);
  };

  useEffect(() => {
    setIsTouch(window.matchMedia("(pointer: coarse)").matches || "ontouchstart" in window);
    supabase
      .from("shop_settings")
      .select("key,value")
      .eq("key", "shop_logo_url")
      .maybeSingle()
      .then(({ data }) => {
        if (data?.value) setLogoUrl(data.value);
      });
    supabase
      .from("categories")
      .select("id,name,slug,image_url")
      .order("sort_order")
      .then(({ data }) => {
        setCategories((data as Category[]) || []);
      });
  }, []);

  useEffect(() => {
    setAvatarFailed(false);
    if (!user) {
      setIsAdmin(false);
      setBalance(null);
      setAvatarUrl(DEFAULT_AVATAR_URL);
      setProfileDisplayName(null);
      return;
    }
    supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .eq("role", "admin")
      .then(({ data }) => {
        setIsAdmin(!!(data && data.length > 0));
      });
    supabase
      .from("profiles")
      .select("balance, avatar_url, display_name")
      .eq("user_id", user.id)
      .single()
      .then(({ data }) => {
        setBalance(data?.balance ?? 0);
        const resolvedAvatar = data?.avatar_url?.trim() || DEFAULT_AVATAR_URL;
        setAvatarUrl(resolvedAvatar);
        setProfileDisplayName(data?.display_name || null);
      });
  }, [user]);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) setUserMenuOpen(false);
      if (topupRef.current && !topupRef.current.contains(e.target as Node)) setTopupOpen(false);
      if (productRef.current && !productRef.current.contains(e.target as Node)) setProductOpen(false);
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/?search=${encodeURIComponent(searchQuery.trim())}`);
      setMobileSearchOpen(false);
    }
  };

  const goMobile = (path: string) => {
    navigate(path);
    setMobileOpen(false);
  };

  const displayName =
    profileDisplayName || user?.user_metadata?.full_name || user?.email?.split("@")[0] || "User";
  const isTopupActive = ["/nap-tien", "/nap-the", "/nap-ngan-hang"].some((p) =>
    currentPath.startsWith(p)
  );
  const isHistoryActive = ["/lich-su-mua", "/lich-su-nap", "/bien-dong-so-du"].some((p) =>
    currentPath.startsWith(p)
  );

  const navLinkClass = (active: boolean) =>
    `inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-extrabold uppercase tracking-wide transition-colors whitespace-nowrap ${
      active
        ? "bg-blue-50 text-blue-600"
        : "text-slate-600 hover:bg-slate-100 hover:text-blue-600"
    }`;

  return (
    <>
      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-xs">
        {/* Mobile Header */}
        <div className="md:hidden h-14 px-3 flex items-center justify-between gap-2">
          <button
            type="button"
            aria-label={t("Mở menu", "Open menu")}
            onClick={() => setMobileOpen(true)}
            className="h-9 w-9 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 flex items-center justify-center text-slate-700"
          >
            <Menu className="w-4 h-4" />
          </button>

          <Link to="/" className="flex items-center gap-2 shrink-0">
            {logoUrl ? (
              <img
                src={logoUrl}
                alt="ShopKietZ"
                className="h-8 w-8 rounded-lg object-cover border border-slate-200"
                onError={() => setLogoUrl(null)}
              />
            ) : (
              <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-sky-500 to-blue-600 flex items-center justify-center text-white text-xs font-black">
                SK
              </div>
            )}
            <span className="text-base font-black tracking-tight text-slate-900">ShopKietZ</span>
          </Link>

          <button
            type="button"
            aria-label={t("Tìm kiếm", "Search")}
            onClick={() => setMobileSearchOpen((prev) => !prev)}
            className="h-9 w-9 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 flex items-center justify-center text-slate-700"
          >
            {mobileSearchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
          </button>
        </div>

        {mobileSearchOpen && (
          <form onSubmit={handleSearch} className="md:hidden px-3 pb-3">
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t("Tìm acc, dịch vụ...", "Search...")}
                autoFocus
                className="w-full h-10 bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-500"
              />
            </div>
          </form>
        )}

        {/* Desktop 1 tầng cố định giống video */}
        <div className="hidden md:flex mx-auto max-w-7xl px-4 h-16 items-center justify-between gap-4">
          {/* Logo trái */}
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            {logoUrl ? (
              <img
                src={logoUrl}
                alt="ShopKietZ"
                className="h-9 w-9 rounded-xl object-cover border border-slate-200"
                onError={() => setLogoUrl(null)}
              />
            ) : (
              <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-sky-500 to-blue-600 flex items-center justify-center text-white text-sm font-black shadow-xs">
                SK
              </div>
            )}
            <span className="text-lg font-black tracking-tight text-slate-900">ShopKietZ</span>
          </Link>

          {/* Menu ngang giữa */}
          <nav className="flex items-center gap-1">
            <button onClick={() => navigate("/")} className={navLinkClass(currentPath === "/")}>
              <Home className="w-3.5 h-3.5" />
              <span>Trang chủ</span>
            </button>

            <button
              onClick={() => navigate("/lich-su-mua")}
              className={navLinkClass(currentPath === "/lich-su-mua")}
            >
              <ShoppingCart className="w-3.5 h-3.5" />
              <span>Lịch sử mua</span>
            </button>

            {/* Dropdown Dịch vụ khác / Danh mục */}
            <div
              className="relative"
              ref={productRef}
              onMouseEnter={
                isTouch
                  ? undefined
                  : () => {
                      clearHoverTimer(productTimer);
                      setProductOpen(true);
                    }
              }
              onMouseLeave={isTouch ? undefined : () => delayClose(productTimer, setProductOpen)}
            >
              <button
                onClick={() => setProductOpen(!productOpen)}
                className={navLinkClass(currentPath.startsWith("/danh-muc"))}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Dịch vụ khác</span>
                <ChevronDown className={`w-3.5 h-3.5 transition-transform ${productOpen ? "rotate-180" : ""}`} />
              </button>
              {productOpen && (
                <div className="absolute top-full left-0 pt-2 z-50">
                  <div className="bg-white border border-slate-200 rounded-2xl shadow-lg py-2 min-w-[240px]">
                    <div className="px-3.5 pb-2 mb-1 border-b border-slate-100">
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-blue-600">
                        Danh mục dịch vụ
                      </span>
                    </div>
                    {categories.length === 0 ? (
                      <div className="px-4 py-2 text-xs text-slate-500">Chưa có danh mục nào.</div>
                    ) : (
                      <div className="max-h-[320px] overflow-y-auto px-1">
                        {categories.map((cat) => (
                          <button
                            key={cat.id}
                            onClick={() => {
                              navigate(`/danh-muc/${cat.slug}`);
                              setProductOpen(false);
                            }}
                            className="flex items-center gap-2.5 w-full px-3 py-2 text-xs font-bold text-slate-700 hover:bg-blue-50 hover:text-blue-600 rounded-xl text-left transition-colors"
                          >
                            {cat.image_url ? (
                              <img
                                src={cat.image_url}
                                alt={cat.name}
                                className="w-6 h-6 object-contain rounded"
                                onError={(e) => {
                                  e.currentTarget.style.display = "none";
                                }}
                              />
                            ) : (
                              <div className="w-6 h-6 rounded bg-blue-50 text-blue-600 flex items-center justify-center">
                                <Gamepad2 className="w-3.5 h-3.5" />
                              </div>
                            )}
                            <span className="truncate">{t(cat.name)}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={() => navigate("/trang-ca-nhan")}
              className={navLinkClass(currentPath === "/trang-ca-nhan")}
            >
              <User className="w-3.5 h-3.5" />
              <span>Hồ sơ</span>
            </button>

            {/* Dropdown Nạp tiền */}
            <div
              className="relative"
              ref={topupRef}
              onMouseEnter={
                isTouch
                  ? undefined
                  : () => {
                      clearHoverTimer(topupTimer);
                      setTopupOpen(true);
                    }
              }
              onMouseLeave={isTouch ? undefined : () => delayClose(topupTimer, setTopupOpen)}
            >
              <button onClick={() => setTopupOpen(!topupOpen)} className={navLinkClass(isTopupActive)}>
                <CreditCard className="w-3.5 h-3.5" />
                <span>Nạp tiền</span>
                <ChevronDown className={`w-3.5 h-3.5 transition-transform ${topupOpen ? "rotate-180" : ""}`} />
              </button>
              {topupOpen && (
                <div className="absolute top-full left-0 pt-2 z-50">
                  <div className="bg-white border border-slate-200 rounded-2xl shadow-lg p-1.5 min-w-[190px]">
                    <button
                      onClick={() => {
                        navigate("/nap-ngan-hang");
                        setTopupOpen(false);
                      }}
                      className="flex items-center gap-2.5 w-full px-3 py-2.5 text-xs font-bold text-slate-700 hover:bg-blue-50 hover:text-blue-600 rounded-xl transition-colors"
                    >
                      <Wallet className="w-4 h-4 text-blue-600" />
                      <span>Ngân hàng (QR Auto)</span>
                    </button>
                    <button
                      onClick={() => {
                        navigate("/nap-the");
                        setTopupOpen(false);
                      }}
                      className="flex items-center gap-2.5 w-full px-3 py-2.5 text-xs font-bold text-slate-700 hover:bg-blue-50 hover:text-blue-600 rounded-xl transition-colors"
                    >
                      <CreditCard className="w-4 h-4 text-sky-600" />
                      <span>Thẻ cào</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={() => navigate("/bien-dong-so-du")}
              className={navLinkClass(currentPath === "/bien-dong-so-du")}
            >
              <History className="w-3.5 h-3.5" />
              <span>Dòng tiền</span>
            </button>

            <button
              onClick={() => navigate("/faq")}
              className={navLinkClass(currentPath === "/faq")}
            >
              <Newspaper className="w-3.5 h-3.5" />
              <span>Tin tức</span>
            </button>
          </nav>

          {/* Avatar + Số dư phải */}
          <div className="shrink-0">
            {user ? (
              <div
                className="relative"
                ref={userMenuRef}
                onMouseEnter={
                  isTouch
                    ? undefined
                    : () => {
                        clearHoverTimer(userMenuTimer);
                        setUserMenuOpen(true);
                      }
                }
                onMouseLeave={isTouch ? undefined : () => delayClose(userMenuTimer, setUserMenuOpen)}
              >
                <button
                  onClick={() => setUserMenuOpen(!userMenuOpen)}
                  className="flex items-center gap-2.5 pl-1.5 pr-3 h-10 rounded-full border border-slate-200 bg-slate-50 hover:bg-slate-100 transition-colors"
                >
                  {!avatarFailed && avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt={displayName}
                      className="w-7 h-7 rounded-full object-cover shrink-0 border border-white shadow-xs"
                      onError={() => setAvatarFailed(true)}
                    />
                  ) : (
                    <div className="w-7 h-7 rounded-full bg-gradient-to-br from-sky-500 to-blue-600 flex items-center justify-center text-white text-xs font-bold shrink-0">
                      {displayName.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="flex flex-col items-start leading-tight">
                    <span className="text-[11px] font-extrabold text-slate-900 max-w-[100px] truncate uppercase">
                      {displayName}
                    </span>
                    <span className="text-[11px] font-bold text-blue-600">
                      {formatPrice(balance ?? 0)}
                    </span>
                  </div>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
                      userMenuOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {userMenuOpen && (
                  <div className="absolute top-full right-0 pt-2 z-50">
                    <div className="bg-white border border-slate-200 rounded-2xl shadow-lg p-1.5 min-w-[220px]">
                      <div className="px-3 py-2 border-b border-slate-100 mb-1">
                        <p className="text-xs font-extrabold text-slate-900">{displayName}</p>
                        <p className="text-[11px] text-slate-500 truncate">{user.email}</p>
                      </div>
                      <Link
                        to="/trang-ca-nhan"
                        className="flex items-center gap-2 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-blue-50 hover:text-blue-600 rounded-xl"
                      >
                        <User className="w-4 h-4" /> Hồ sơ cá nhân
                      </Link>
                      <Link
                        to="/lich-su-mua"
                        className="flex items-center gap-2 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-blue-50 hover:text-blue-600 rounded-xl"
                      >
                        <ShoppingCart className="w-4 h-4" /> Đơn hàng của tôi
                      </Link>
                      <Link
                        to="/gioi-thieu"
                        className="flex items-center gap-2 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-blue-50 hover:text-blue-600 rounded-xl"
                      >
                        <Gift className="w-4 h-4 text-blue-600" /> Giới thiệu (8% nạp)
                      </Link>
                      {isAdmin && (
                        <Link
                          to="/admin"
                          className="flex items-center gap-2 px-3 py-2 text-xs font-bold text-violet-600 hover:bg-violet-50 rounded-xl"
                        >
                          <Shield className="w-4 h-4" /> Admin Panel
                        </Link>
                      )}
                      <div className="border-t border-slate-100 mt-1 pt-1">
                        <button
                          onClick={() => {
                            signOut();
                            setUserMenuOpen(false);
                          }}
                          className="flex items-center gap-2 w-full px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-50 rounded-xl"
                        >
                          <LogOut className="w-4 h-4" /> Đăng xuất
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <Link
                to="/dang-nhap"
                className="inline-flex items-center gap-2 px-4 h-10 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 text-white text-xs font-extrabold uppercase tracking-wide shadow-xs hover:opacity-95 transition"
              >
                <User className="w-4 h-4" />
                <span>Đăng nhập</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-[9999] md:hidden isolate">
          <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs" onClick={() => setMobileOpen(false)} />

          <aside className="fixed top-0 left-0 bottom-0 z-[10000] w-[82vw] max-w-[320px] bg-white text-slate-900 shadow-2xl border-r border-slate-200 flex flex-col overflow-y-auto">
            <div className="px-4 py-3.5 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white z-10">
              <button type="button" onClick={() => goMobile("/")} className="flex items-center gap-2">
                {logoUrl ? (
                  <img src={logoUrl} alt="ShopKietZ" className="w-8 h-8 rounded-lg object-cover border border-slate-200" />
                ) : (
                  <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-sky-500 to-blue-600 flex items-center justify-center text-white text-xs font-black">
                    SK
                  </div>
                )}
                <span className="text-base font-black text-slate-900">ShopKietZ</span>
              </button>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="w-8 h-8 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 border-b border-slate-100 space-y-2.5 bg-slate-50/70">
              {user ? (
                <>
                  <button
                    type="button"
                    onClick={() => goMobile("/trang-ca-nhan")}
                    className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-xs"
                  >
                    <User className="w-4 h-4" />
                    <span className="truncate">{displayName}</span>
                  </button>
                  <div className="text-center text-xs font-bold text-slate-600">
                    Số dư: <span className="text-blue-600 font-black">{formatPrice(balance ?? 0)}</span>
                  </div>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => goMobile("/dang-nhap")}
                  className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-xs"
                >
                  <User className="w-4 h-4" />
                  <span>Đăng nhập / Đăng ký</span>
                </button>
              )}
            </div>

            <div className="flex-1 p-2 space-y-0.5 text-sm font-bold">
              <button
                type="button"
                onClick={() => goMobile("/")}
                className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl hover:bg-blue-50 hover:text-blue-600 text-left"
              >
                <Home className="w-4 h-4 text-slate-400" /> Trang chủ
              </button>

              <div>
                <button
                  type="button"
                  onClick={() => setMobileCatOpen((prev) => !prev)}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl hover:bg-blue-50 text-left"
                >
                  <span className="flex items-center gap-3">
                    <LayoutGrid className="w-4 h-4 text-slate-400" /> Dịch vụ khác
                  </span>
                  <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${mobileCatOpen ? "rotate-180" : ""}`} />
                </button>
                {mobileCatOpen && (
                  <div className="pl-10 pr-2 py-1 space-y-1">
                    {categories.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => goMobile(`/danh-muc/${cat.slug}`)}
                        className="w-full text-left py-1.5 px-2.5 rounded-lg text-xs text-slate-600 hover:bg-blue-50 hover:text-blue-600 truncate"
                      >
                        {t(cat.name)}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => setMobileTopupOpen((prev) => !prev)}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl hover:bg-blue-50 text-left"
                >
                  <span className="flex items-center gap-3">
                    <CreditCard className="w-4 h-4 text-slate-400" /> Nạp tiền
                  </span>
                  <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${mobileTopupOpen ? "rotate-180" : ""}`} />
                </button>
                {mobileTopupOpen && (
                  <div className="pl-10 pr-2 py-1 space-y-1">
                    <button
                      type="button"
                      onClick={() => goMobile("/nap-ngan-hang")}
                      className="w-full text-left py-1.5 px-2.5 rounded-lg text-xs text-slate-600 hover:bg-blue-50 hover:text-blue-600"
                    >
                      Ngân hàng (QR Auto)
                    </button>
                    <button
                      type="button"
                      onClick={() => goMobile("/nap-the")}
                      className="w-full text-left py-1.5 px-2.5 rounded-lg text-xs text-slate-600 hover:bg-blue-50 hover:text-blue-600"
                    >
                      Thẻ cào
                    </button>
                  </div>
                )}
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => setMobileHistoryOpen((prev) => !prev)}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl hover:bg-blue-50 text-left"
                >
                  <span className="flex items-center gap-3">
                    <History className="w-4 h-4 text-slate-400" /> Lịch sử & Dòng tiền
                  </span>
                  <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${mobileHistoryOpen ? "rotate-180" : ""}`} />
                </button>
                {mobileHistoryOpen && (
                  <div className="pl-10 pr-2 py-1 space-y-1">
                    <button
                      type="button"
                      onClick={() => goMobile("/lich-su-mua")}
                      className="w-full text-left py-1.5 px-2.5 rounded-lg text-xs text-slate-600 hover:bg-blue-50 hover:text-blue-600"
                    >
                      Lịch sử mua
                    </button>
                    <button
                      type="button"
                      onClick={() => goMobile("/lich-su-nap")}
                      className="w-full text-left py-1.5 px-2.5 rounded-lg text-xs text-slate-600 hover:bg-blue-50 hover:text-blue-600"
                    >
                      Lịch sử nạp
                    </button>
                    <button
                      type="button"
                      onClick={() => goMobile("/bien-dong-so-du")}
                      className="w-full text-left py-1.5 px-2.5 rounded-lg text-xs text-slate-600 hover:bg-blue-50 hover:text-blue-600"
                    >
                      Biến động số dư
                    </button>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => goMobile("/trang-ca-nhan")}
                className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl hover:bg-blue-50 hover:text-blue-600 text-left"
              >
                <User className="w-4 h-4 text-slate-400" /> Hồ sơ
              </button>

              <button
                type="button"
                onClick={() => goMobile("/faq")}
                className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl hover:bg-blue-50 hover:text-blue-600 text-left"
              >
                <Newspaper className="w-4 h-4 text-slate-400" /> Tin tức
              </button>

              <button
                type="button"
                onClick={() => goMobile("/quy-dinh-nap-the")}
                className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl hover:bg-blue-50 hover:text-blue-600 text-left"
              >
                <FileText className="w-4 h-4 text-slate-400" /> Quy định
              </button>

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => goMobile("/admin")}
                  className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl hover:bg-violet-50 text-violet-600 text-left"
                >
                  <Shield className="w-4 h-4" /> Admin Panel
                </button>
              )}

              {user && (
                <button
                  type="button"
                  onClick={async () => {
                    await signOut();
                    setMobileOpen(false);
                  }}
                  className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl hover:bg-red-50 text-red-600 text-left"
                >
                  <LogOut className="w-4 h-4" /> Đăng xuất
                </button>
              )}
            </div>
          </aside>
        </div>
      )}
    </>
  );
};

export default Header;
