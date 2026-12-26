import {
  Search,
  ShoppingCart,
  Heart,
  MessageCircle,
  ChevronDown,
  LogOut,
  User,
  Shield,
  Package,
  CreditCard,
  Newspaper,
  Home,
  Phone,
  Mail,
  LayoutGrid,
  Menu,
  X,
  FileText,
  Gamepad2,
  Gift,
  History,
} from "lucide-react";
import { useState, useRef, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useStorePrefs } from "@/contexts/StorePrefsContext";
import { supabase } from "@/integrations/supabase/client";
import { TopRightControls } from "./TopRightControls";
import { useTheme } from "@/contexts/ThemeContext";

const DEFAULT_AVATAR_URL = "https://www.shopkietz.store/images/default-avatar.png";

type Category = { id: string; name: string; slug: string; image_url: string | null };

const SantaHat = ({ className = "" }: { className?: string }) => (
  <svg
    viewBox="0 0 64 52"
    aria-hidden="true"
    className={`pointer-events-none select-none drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)] ${className}`}
  >
    <path
      d="M10 38 C12 16, 28 4, 48 12 C54 14, 57 20, 56 27 C52 22, 46 21, 41 25 C38 28, 39 34, 40 38 Z"
      fill="#dc2626"
    />
    <path
      d="M36 10 C45 10, 54 16, 56 27 C52 21, 46 20, 41 24 C43 17, 41 12, 36 10 Z"
      fill="#991b1b"
    />
    <path
      d="M18 30 C21 18, 29 11, 39 11 C31 14, 24 21, 22 30 Z"
      fill="#f87171"
      opacity="0.6"
    />
    <rect x="6" y="34" width="38" height="12" rx="6" fill="#f8fafc" />
    <rect x="8" y="40" width="34" height="5" rx="2.5" fill="#e2e8f0" opacity="0.7" />
    <circle cx="56" cy="29" r="6.5" fill="#f8fafc" />
    <circle cx="57.5" cy="30.5" r="4" fill="#e2e8f0" opacity="0.45" />
  </svg>
);

const Header = () => {
  const { user, signOut } = useAuth();
  const { formatPrice, t } = useStorePrefs();
  const { layout } = useTheme();
  const headerStyle = layout?.header_style || "clean-sticky";
  const isCleanHeader = headerStyle === "clean-sticky";
  const isNeonHeader = headerStyle === "neon-floating";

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
  const [isScrolled, setIsScrolled] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [balance, setBalance] = useState<number | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string>(DEFAULT_AVATAR_URL);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [profileDisplayName, setProfileDisplayName] = useState<string | null>(null);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [hotline, setHotline] = useState("0987672604");
  const [email, setEmail] = useState("voanhkietcskh@gmail.com");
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
    const handleScroll = () => setIsScrolled(window.scrollY > 36);
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    setIsTouch(window.matchMedia("(pointer: coarse)").matches || "ontouchstart" in window);
    supabase
      .from("shop_settings")
      .select("key,value")
      .in("key", ["shop_logo_url", "shop_hotline", "shop_email"])
      .then(({ data }) => {
        data?.forEach((r) => {
          if (r.key === "shop_logo_url" && r.value) setLogoUrl(r.value);
          if (r.key === "shop_hotline" && r.value) setHotline(r.value);
          if (r.key === "shop_email" && r.value) setEmail(r.value);
        });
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

  const NavPill = ({ icon: Icon, label, path, badge, active, onClick }: any) => (
    <button
      onClick={onClick || (() => navigate(path))}
      className={`xmas-nav-item flex items-center gap-2 px-4 py-2.5 rounded-full text-sm font-semibold transition-all ${
        active
          ? "xmas-nav-item-active bg-primary/10 text-primary"
          : "text-foreground/80 hover:bg-primary/5 hover:text-primary"
      }`}
    >
      <Icon className="w-4 h-4" />
      <span>{label}</span>
      {badge && (
        <span className="ml-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-gradient-to-r from-orange-500 to-red-500 text-white leading-none">
          {badge}
        </span>
      )}
    </button>
  );

  const renderUserMenu = () =>
    user ? (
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
          className="xmas-user-btn flex items-center gap-2.5 pl-1.5 pr-3 h-10 rounded-full border border-border bg-card hover:bg-muted transition-colors"
        >
          {!avatarFailed && avatarUrl ? (
            <img
              src={avatarUrl}
              alt={displayName}
              className="w-7 h-7 rounded-full object-cover shrink-0"
              onError={() => setAvatarFailed(true)}
            />
          ) : (
            <div className="xmas-accent-btn w-7 h-7 rounded-full brand-gradient flex items-center justify-center text-white text-xs font-bold shrink-0">
              {displayName.charAt(0).toUpperCase()}
            </div>
          )}
          <div className="flex flex-col items-start leading-tight">
            <span className="xmas-user-name text-[11px] font-bold text-foreground max-w-[100px] truncate uppercase">
              {displayName}
            </span>
            <span
              className="xmas-user-balance text-[11px] font-bold"
              style={isCleanHeader ? { color: "var(--tm-primary)" } : undefined}
            >
              {formatPrice(balance ?? 0)}
            </span>
          </div>
          <ChevronDown
            className={`w-3.5 h-3.5 text-muted-foreground transition-transform ${
              userMenuOpen ? "rotate-180" : ""
            }`}
          />
        </button>
        {userMenuOpen && (
          <div className="absolute top-full right-0 pt-2 z-50">
            <div className="xmas-dropdown bg-card border border-border rounded-xl shadow-lg py-1 min-w-[220px] animate-fade-in">
              <div className="px-4 py-2.5 border-b border-border">
                <p className="text-sm font-semibold text-foreground">{displayName}</p>
                <p className="text-xs text-muted-foreground truncate">{user.email}</p>
              </div>
              <a href="/trang-ca-nhan" className="flex items-center gap-2 px-4 py-2.5 text-sm text-foreground hover:bg-muted">
                <User className="w-4 h-4" /> {t("Trang cá nhân", "Profile")}
              </a>
              <a href="/lich-su-mua" className="flex items-center gap-2 px-4 py-2.5 text-sm text-foreground hover:bg-muted">
                <ShoppingCart className="w-4 h-4" /> {t("Đơn hàng của tôi", "My Orders")}
              </a>
              <a href="/gioi-thieu" className="flex items-center gap-2 px-4 py-2.5 text-sm text-foreground hover:bg-muted">
                <Gift className="w-4 h-4 text-primary" /> {t("Giới thiệu (8% nạp)", "Referrals (8% top-up)")}
              </a>
              {isAdmin && (
                <a href="/admin" className="flex items-center gap-2 px-4 py-2.5 text-sm text-primary hover:bg-muted">
                  <Shield className="w-4 h-4" /> Admin Panel
                </a>
              )}
              <div className="border-t border-border mt-1">
                <button
                  onClick={() => {
                    signOut();
                    setUserMenuOpen(false);
                  }}
                  className="flex items-center gap-2 w-full px-4 py-2.5 text-sm text-destructive hover:bg-muted"
                >
                  <LogOut className="w-4 h-4" /> {t("Đăng xuất", "Sign Out")}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    ) : (
      <a
        href="/dang-nhap"
        className={
          isCleanHeader
            ? "tm-btn-primary flex items-center gap-2 px-4 h-10 rounded-xl font-bold text-xs hover:opacity-90"
            : "xmas-accent-btn flex items-center gap-2 px-4 h-11 brand-gradient rounded-xl font-semibold text-sm text-white hover:opacity-90 shadow-md"
        }
      >
        <User className="w-4 h-4" />
        <span>{t("Đăng nhập", "Sign In")}</span>
      </a>
    );

  return (
    <>
      <style>{`
        html.xmas-night .xmas-header {
          background: #0b1834 !important;
          box-shadow: 0 8px 26px rgba(0, 0, 0, 0.48) !important;
        }
        html.xmas-night .xmas-topbar {
          background: linear-gradient(90deg, #7f1d1d 0%, #b91c1c 35%, #991b1b 68%, #7f1d1d 100%) !important;
          border-bottom: 1px solid rgba(253, 224, 71, 0.45) !important;
          box-shadow: inset 0 -1px 12px rgba(253, 224, 71, 0.14);
        }
        html.xmas-night .xmas-topbar a:hover { color: #fef08a !important; }
        html.xmas-night .xmas-header-row {
          background: linear-gradient(180deg, rgba(13, 29, 61, 0.98) 0%, rgba(10, 22, 48, 0.98) 100%) !important;
          border-color: rgba(148, 163, 184, 0.22) !important;
        }
        html.xmas-night .xmas-nav-row {
          background: rgba(8, 18, 40, 0.98) !important;
          border-color: rgba(253, 224, 71, 0.24) !important;
        }
        html.xmas-night .xmas-search-input {
          background: rgba(15, 34, 71, 0.92) !important;
          color: #f8fafc !important;
          border: 1px solid rgba(148, 163, 184, 0.28) !important;
        }
        html.xmas-night .xmas-search-input::placeholder { color: rgba(203, 213, 225, 0.72) !important; }
        html.xmas-night .xmas-accent-btn {
          background: linear-gradient(135deg, #dc2626 0%, #991b1b 100%) !important;
          color: #ffffff !important;
        }
        html.xmas-night .xmas-icon-btn {
          background: rgba(20, 39, 77, 0.92) !important;
          border-color: rgba(148, 163, 184, 0.3) !important;
          color: #e2e8f0 !important;
        }
        html.xmas-night .xmas-icon-btn svg { color: #e2e8f0 !important; }
        html.xmas-night .xmas-user-btn {
          background: rgba(20, 39, 77, 0.92) !important;
          border-color: rgba(253, 224, 71, 0.38) !important;
        }
        html.xmas-night .xmas-user-name { color: #f8fafc !important; }
        html.xmas-night .xmas-user-balance { color: #fde047 !important; }
        html.xmas-night .xmas-nav-item { color: #e2e8f0 !important; }
        html.xmas-night .xmas-nav-item:hover { background: rgba(255, 255, 255, 0.1) !important; color: #fde047 !important; }
        html.xmas-night .xmas-nav-item-active {
          background: linear-gradient(135deg, rgba(220, 38, 38, 0.34), rgba(185, 28, 28, 0.42)) !important;
          color: #fde047 !important;
        }
        html.xmas-night .xmas-dropdown {
          background: #0f2042 !important;
          border-color: rgba(148, 163, 184, 0.28) !important;
          color: #f1f5f9 !important;
        }
        html.xmas-night .xmas-mobile-drawer,
        html.xmas-night .xmas-mobile-drawer .bg-card {
          background: #0d1b38 !important;
          color: #f1f5f9 !important;
        }
      `}</style>

      <header
        data-header-style={headerStyle}
        className={`xmas-header sticky top-0 z-50 transition-all duration-200 ${
          isCleanHeader
            ? "border-b backdrop-blur-md shadow-none"
            : isNeonHeader
            ? "border-b backdrop-blur-md shadow-[0_0_24px_rgba(0,245,160,0.18)]"
            : "bg-background shadow-sm"
        }`}
        style={
          isCleanHeader || isNeonHeader
            ? {
                backgroundColor: "color-mix(in srgb, var(--tm-bg) 92%, transparent)",
                borderColor: "var(--tm-border)",
              }
            : undefined
        }
      >
        {/* Topbar chỉ hiện ở ShopKietZ Classic */}
        {!isCleanHeader && !isNeonHeader && (
          <div className="xmas-topbar brand-gradient text-white transition-colors duration-300">
            <div
              className={`container mx-auto px-3 sm:px-4 flex items-center justify-between transition-all duration-200 ${
                isScrolled ? "min-h-[50px] md:min-h-[56px] pt-3.5 pb-1" : "min-h-[56px] md:min-h-[62px] pt-4 pb-1.5"
              }`}
            >
              <nav className="hidden sm:flex items-center gap-1 sm:gap-2 text-sm font-medium">
                <a href="/quy-dinh-nap-the" className="px-3 py-1.5 hover:bg-white/15 rounded-md transition-colors">
                  {t("Chính sách", "Policies")}
                </a>
                <a href="/faq" className="px-3 py-1.5 hover:bg-white/15 rounded-md transition-colors">
                  FAQ
                </a>
                <a href="/faq" className="px-3 py-1.5 hover:bg-white/15 rounded-md transition-colors">
                  {t("Liên Hệ", "Contact")}
                </a>
              </nav>
              <div className="flex items-center justify-end w-full sm:w-auto">
                <TopRightControls />
              </div>
            </div>
          </div>
        )}

        {/* Mobile header */}
        <div className="xmas-header-row md:hidden border-b border-border/60 transition-colors duration-300">
          <div className={`px-3 flex items-center justify-between transition-all duration-200 ${isScrolled ? "h-12" : "h-14"}`}>
            <button
              type="button"
              aria-label={t("Mở menu", "Open menu")}
              onClick={() => setMobileOpen(true)}
              className="xmas-icon-btn h-9 w-9 rounded-full border border-border bg-card hover:bg-muted flex items-center justify-center text-foreground transition-colors"
            >
              <Menu className="w-4 h-4" />
            </button>

            <a href="/" className="relative flex items-center justify-center shrink-0">
              {!isCleanHeader && <SantaHat className="absolute -top-2.5 -left-2.5 z-10 h-6 w-8 -rotate-[16deg]" />}
              {logoUrl ? (
                <img
                  src={logoUrl}
                  alt="ShopKietZ"
                  className={`rounded-xl object-cover transition-all duration-200 ${isScrolled ? "h-8 w-8" : "h-9 w-9"}`}
                  onError={() => setLogoUrl(null)}
                />
              ) : (
                <span
                  className="xmas-logo-text font-display text-lg font-extrabold tracking-wide"
                  style={{ color: isCleanHeader ? "var(--tm-primary)" : undefined }}
                >
                  ShopKietZ
                </span>
              )}
            </a>

            <button
              type="button"
              aria-label={t("Tìm kiếm", "Search")}
              onClick={() => setMobileSearchOpen((prev) => !prev)}
              className="xmas-icon-btn h-9 w-9 rounded-full border border-border bg-card hover:bg-muted flex items-center justify-center text-foreground transition-colors"
            >
              {mobileSearchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
            </button>
          </div>

          {mobileSearchOpen && (
            <form onSubmit={handleSearch} className="px-3 pb-2.5">
              <div className="relative">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t("Tìm kiếm sản phẩm...", "Search products...")}
                  autoFocus
                  className="xmas-search-input w-full h-9 bg-muted/70 rounded-full pl-4 pr-10 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
                />
                <button
                  type="submit"
                  aria-label={t("Gửi tìm kiếm", "Submit search")}
                  className="xmas-accent-btn absolute right-1 top-1 h-7 w-7 rounded-full brand-gradient flex items-center justify-center"
                >
                  <Search className="w-3.5 h-3.5 text-white" />
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Desktop: 1 tầng gọn (Bears Dark & Neon Roblox) */}
        {isCleanHeader || isNeonHeader ? (
          <div className="hidden md:flex container mx-auto px-4 h-16 items-center gap-4">
            <a href="/" className="flex items-center gap-2.5 shrink-0">
              {logoUrl ? (
                <img
                  src={logoUrl}
                  alt="ShopKietZ"
                  className="h-9 w-9 rounded-xl object-cover border"
                  style={{ borderColor: "var(--tm-border)" }}
                  onError={() => setLogoUrl(null)}
                />
              ) : (
                <div
                  className="h-9 w-9 rounded-xl flex items-center justify-center font-display text-sm font-black"
                  style={{ backgroundColor: "var(--tm-primary)", color: "#04101f" }}
                >
                  SK
                </div>
              )}
              <span className="font-display text-base font-extrabold tracking-tight" style={{ color: "var(--tm-text)" }}>
                ShopKietZ
              </span>
            </a>

            <nav className="flex items-center gap-1 text-xs font-semibold">
              <button
                onClick={() => navigate("/")}
                className="px-3 py-2 rounded-lg transition-colors hover:bg-white/5"
                style={{ color: currentPath === "/" ? "var(--tm-primary)" : "var(--tm-text)" }}
              >
                {t("Trang chủ", "Home")}
              </button>
              <button
                onClick={() => navigate("/nap-ngan-hang")}
                className="px-3 py-2 rounded-lg transition-colors hover:bg-white/5"
                style={{ color: isTopupActive ? "var(--tm-primary)" : "var(--tm-text)" }}
              >
                {t("Nạp tiền", "Top Up")}
              </button>
              <button
                onClick={() => navigate("/lich-su-mua")}
                className="px-3 py-2 rounded-lg transition-colors hover:bg-white/5"
                style={{ color: currentPath.startsWith("/lich-su") ? "var(--tm-primary)" : "var(--tm-text)" }}
              >
                {t("Đơn hàng", "Orders")}
              </button>
              <button
                onClick={() => navigate("/faq")}
                className="px-3 py-2 rounded-lg transition-colors hover:bg-white/5"
                style={{ color: currentPath === "/faq" ? "var(--tm-primary)" : "var(--tm-text)" }}
              >
                FAQ
              </button>
            </nav>

            <form onSubmit={handleSearch} className="flex-1 max-w-sm ml-auto">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5" style={{ color: "var(--tm-text-muted)" }} />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t("Tìm acc, dịch vụ...", "Search...")}
                  className="w-full h-9 rounded-lg border pl-9 pr-3 text-xs focus:outline-none"
                  style={{
                    backgroundColor: "var(--tm-card)",
                    borderColor: "var(--tm-border)",
                    color: "var(--tm-text)",
                  }}
                />
              </div>
            </form>

            <div className="flex items-center gap-2 shrink-0">
              {renderUserMenu()}
            </div>
          </div>
        ) : (
          <>
            {/* Desktop middle row (ShopKietZ Classic) */}
            <div className="xmas-header-row hidden md:block bg-background border-b border-border/50 transition-colors duration-300">
              <div className="container mx-auto px-4 py-4 flex items-center gap-4">
                <a href="/" className="relative shrink-0 inline-block">
                  <SantaHat className="absolute -top-3.5 -left-2.5 z-10 h-9 w-11 -rotate-[16deg]" />
                  {logoUrl ? (
                    <img
                      src={logoUrl}
                      alt="Logo"
                      className="h-16 w-16 rounded-xl object-cover shadow-md"
                      onError={() => setLogoUrl(null)}
                    />
                  ) : (
                    <div className="xmas-accent-btn h-16 w-16 rounded-xl brand-gradient flex items-center justify-center text-white font-display text-xl shadow-md">
                      SK
                    </div>
                  )}
                </a>

                <form onSubmit={handleSearch} className="flex-1">
                  <div className="relative">
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={t("Tìm kiếm sản phẩm...", "Search products...")}
                      className="xmas-search-input w-full h-12 bg-muted/60 rounded-full pl-6 pr-14 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 transition-all"
                    />
                    <button
                      type="submit"
                      aria-label={t("Tìm kiếm", "Search")}
                      className="xmas-accent-btn absolute right-1.5 top-1.5 h-9 w-9 rounded-full brand-gradient flex items-center justify-center hover:opacity-90"
                    >
                      <Search className="w-4 h-4 text-white" />
                    </button>
                  </div>
                </form>

                <div className="flex items-center gap-2 ml-auto">
                  <button
                    onClick={() => navigate("/lich-su-mua")}
                    title={t("Đơn hàng", "Orders")}
                    className="xmas-icon-btn h-11 w-11 rounded-xl border border-border bg-card hover:bg-muted flex items-center justify-center transition-colors"
                  >
                    <ShoppingCart className="w-5 h-5 text-foreground/70" />
                  </button>
                  <button
                    onClick={() => navigate("/trang-ca-nhan")}
                    title={t("Yêu thích", "Favorites")}
                    className="xmas-icon-btn h-11 w-11 rounded-xl border border-border bg-card hover:bg-muted flex items-center justify-center transition-colors"
                  >
                    <Heart className="w-5 h-5 text-foreground/70" />
                  </button>
                  <a
                    href="https://discord.gg/shopkietz"
                    target="_blank"
                    rel="noopener noreferrer"
                    title={t("Hỗ trợ", "Support")}
                    className="xmas-icon-btn h-11 w-11 rounded-xl border border-border bg-card hover:bg-muted flex items-center justify-center transition-colors"
                  >
                    <MessageCircle className="w-5 h-5 text-foreground/70" />
                  </a>
                  {renderUserMenu()}
                </div>
              </div>
            </div>

            {/* Desktop bottom nav row (ShopKietZ Classic) */}
            <div className="xmas-nav-row hidden md:block bg-background border-b border-border transition-colors duration-300">
              <div className="container mx-auto px-4 py-3 flex items-center justify-between gap-4 flex-wrap">
                <nav className="flex items-center gap-1">
                  <NavPill icon={Home} label={t("Trang chủ", "Home")} path="/" active={currentPath === "/"} />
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
                      className={`xmas-nav-item flex items-center gap-2 px-4 py-2.5 rounded-full text-sm font-semibold transition-all ${
                        currentPath === "/" && new URLSearchParams(location.search).get("cat") === "all"
                          ? "xmas-nav-item-active bg-primary/10 text-primary"
                          : "text-foreground/80 hover:bg-primary/5 hover:text-primary"
                      }`}
                    >
                      <LayoutGrid className="w-4 h-4" /> {t("Sản phẩm", "Products")}
                      <ChevronDown className={`w-3 h-3 transition-transform ${productOpen ? "rotate-180" : ""}`} />
                    </button>
                    {productOpen && (
                      <div className="absolute top-full left-0 pt-2 z-50">
                        <div className="xmas-dropdown bg-card border border-border rounded-xl shadow-lg py-2 min-w-[260px] max-w-[320px] animate-fade-in">
                          <div className="px-3 pb-2 border-b border-border mb-1">
                            <span className="text-xs font-bold uppercase tracking-wider text-primary">
                              {t("Danh mục sản phẩm", "Product Categories")}
                            </span>
                          </div>
                          {categories.length === 0 ? (
                            <div className="px-4 py-3 text-sm text-muted-foreground">
                              {t("Chưa có danh mục nào.", "No categories available.")}
                            </div>
                          ) : (
                            <div className="grid grid-cols-1 gap-0.5 max-h-[360px] overflow-y-auto">
                              {categories.map((cat) => (
                                <button
                                  key={cat.id}
                                  onClick={() => {
                                    navigate(`/danh-muc/${cat.slug}`);
                                    setProductOpen(false);
                                  }}
                                  className="flex items-center gap-3 w-full px-3 py-2 text-sm text-foreground hover:bg-muted rounded-lg text-left"
                                >
                                  {cat.image_url ? (
                                    <img
                                      src={cat.image_url}
                                      alt={cat.name}
                                      className="w-7 h-7 object-contain rounded"
                                      onError={(e) => {
                                        e.currentTarget.style.display = "none";
                                      }}
                                    />
                                  ) : (
                                    <div className="xmas-cat-fallback w-7 h-7 rounded bg-primary/10 flex items-center justify-center">
                                      <Gamepad2 className="w-4 h-4 text-primary" />
                                    </div>
                                  )}
                                  <span className="font-medium truncate">{t(cat.name)}</span>
                                </button>
                              ))}
                            </div>
                          )}
                          <div className="border-t border-border mt-1 pt-1">
                            <button
                              onClick={() => {
                                navigate("/");
                                setProductOpen(false);
                              }}
                              className="flex items-center gap-2 w-full px-3 py-2 text-sm font-semibold text-primary hover:bg-muted rounded-lg"
                            >
                              <LayoutGrid className="w-4 h-4" /> {t("Xem tất cả sản phẩm", "View all products")}
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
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
                    <button
                      onClick={() => setTopupOpen(!topupOpen)}
                      className={`xmas-nav-item flex items-center gap-2 px-4 py-2.5 rounded-full text-sm font-semibold transition-all ${
                        isTopupActive
                          ? "xmas-nav-item-active bg-primary/10 text-primary"
                          : "text-foreground/80 hover:bg-primary/5 hover:text-primary"
                      }`}
                    >
                      <CreditCard className="w-4 h-4" /> {t("Nạp tiền", "Top Up")}
                      <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-gradient-to-r from-orange-500 to-red-500 text-white leading-none">
                        HOT
                      </span>
                      <ChevronDown className={`w-3 h-3 transition-transform ${topupOpen ? "rotate-180" : ""}`} />
                    </button>
                    {topupOpen && (
                      <div className="absolute top-full left-0 pt-2 z-50">
                        <div className="xmas-dropdown bg-card border border-border rounded-xl shadow-lg py-1 min-w-[200px]">
                          <button
                            onClick={() => {
                              navigate("/nap-ngan-hang");
                              setTopupOpen(false);
                            }}
                            className="flex items-center gap-2 w-full px-4 py-2.5 text-sm text-foreground hover:bg-muted"
                          >
                            <CreditCard className="w-4 h-4 text-primary" /> {t("Ngân hàng", "Bank Transfer")}
                          </button>
                          <button
                            onClick={() => {
                              navigate("/nap-the");
                              setTopupOpen(false);
                            }}
                            className="flex items-center gap-2 w-full px-4 py-2.5 text-sm text-foreground hover:bg-muted"
                          >
                            <CreditCard className="w-4 h-4 text-primary" /> {t("Thẻ cào", "Scratch Card")}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                  <NavPill icon={Package} label={t("Đơn hàng", "Orders")} path="/lich-su-mua" active={currentPath.startsWith("/lich-su")} />
                  <NavPill icon={Newspaper} label="Blogs" path="/faq" active={currentPath === "/faq"} />
                  <NavPill icon={FileText} label={t("Quy định", "Rules")} path="/quy-dinh-nap-the" active={currentPath.startsWith("/quy-dinh")} />
                </nav>

                <div className="hidden lg:flex items-center gap-6">
                  <div className="flex items-center gap-3">
                    <div className="xmas-accent-btn h-11 w-11 rounded-full brand-gradient flex items-center justify-center text-white shadow-md">
                      <Phone className="w-5 h-5" />
                    </div>
                    <div className="leading-tight">
                      <div className="xmas-contact-label text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                        Hotline 24/7
                      </div>
                      <div className="xmas-contact-value text-sm font-bold text-foreground">{hotline}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="xmas-accent-btn h-11 w-11 rounded-full brand-gradient flex items-center justify-center text-white shadow-md">
                      <Mail className="w-5 h-5" />
                    </div>
                    <div className="leading-tight">
                      <div className="xmas-contact-label text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                        Email
                      </div>
                      <div className="xmas-contact-value text-sm font-bold text-foreground">{email}</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </header>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-[9999] md:hidden isolate">
          <div className="fixed inset-0 z-[9999] bg-black/55" onClick={() => setMobileOpen(false)} />

          <aside className="xmas-mobile-drawer fixed top-0 left-0 bottom-0 z-[10000] w-[82vw] max-w-[330px] bg-card text-foreground shadow-2xl border-r border-border flex flex-col overflow-y-auto">
            <div className="px-4 py-3.5 border-b border-border flex items-center justify-between bg-card sticky top-0 z-10">
              <button type="button" onClick={() => goMobile("/")} className="flex items-center gap-2 text-left">
                <span className="relative inline-flex shrink-0">
                  {!isCleanHeader && <SantaHat className="absolute -top-2 -left-2 z-10 h-5 w-6 -rotate-[16deg]" />}
                  {logoUrl ? (
                    <img src={logoUrl} alt="ShopKietZ" className="w-8 h-8 rounded-lg object-cover" />
                  ) : (
                    <div className="xmas-accent-btn w-8 h-8 rounded-lg brand-gradient flex items-center justify-center text-white font-display text-sm font-bold">
                      SK
                    </div>
                  )}
                </span>
                <span className="xmas-logo-text font-display text-base font-extrabold text-primary">ShopKietZ</span>
              </button>

              <button
                type="button"
                aria-label={t("Đóng menu", "Close menu")}
                onClick={() => setMobileOpen(false)}
                className="w-8 h-8 rounded-full border border-border bg-background hover:bg-muted flex items-center justify-center text-foreground"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 border-b border-border space-y-3 bg-card">
              {user ? (
                <>
                  <button
                    type="button"
                    onClick={() => goMobile("/trang-ca-nhan")}
                    className="xmas-accent-btn w-full py-2.5 px-4 rounded-xl brand-gradient text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-sm"
                  >
                    <User className="w-4 h-4" />
                    <span className="truncate">{displayName}</span>
                  </button>
                  <div className="text-center text-sm font-semibold text-foreground">
                    {t("Số dư của tôi:", "My Balance:")}{" "}
                    <span className="font-mono font-extrabold text-primary">{formatPrice(balance ?? 0)}</span>
                  </div>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => goMobile("/dang-nhap")}
                  className="xmas-accent-btn w-full py-2.5 px-4 rounded-xl brand-gradient text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-sm"
                >
                  <User className="w-4 h-4" />
                  <span>{t("Đăng nhập / Đăng ký", "Sign In / Sign Up")}</span>
                </button>
              )}
            </div>

            <div className="flex-1 px-2 py-2 space-y-0.5 text-sm font-semibold bg-card">
              <button
                type="button"
                onClick={() => goMobile("/")}
                className="w-full flex items-center gap-3 px-3.5 py-3 rounded-xl hover:bg-muted text-left"
              >
                <Home className="w-4 h-4 text-muted-foreground" />
                <span>{t("Trang chủ", "Home")}</span>
              </button>

              <div>
                <button
                  type="button"
                  onClick={() => setMobileCatOpen((prev) => !prev)}
                  className="w-full flex items-center justify-between px-3.5 py-3 rounded-xl hover:bg-muted text-left"
                >
                  <span className="flex items-center gap-3">
                    <ShoppingCart className="w-4 h-4 text-muted-foreground" />
                    <span>{t("Sản phẩm", "Products")}</span>
                  </span>
                  <ChevronDown className={`w-4 h-4 text-muted-foreground transition-transform ${mobileCatOpen ? "rotate-180" : ""}`} />
                </button>
                {mobileCatOpen && (
                  <div className="pl-10 pr-2 py-1 space-y-1">
                    <button
                      type="button"
                      onClick={() => goMobile("/")}
                      className="w-full text-left py-1.5 px-2.5 rounded-lg text-xs text-primary font-semibold hover:bg-muted"
                    >
                      {t("Tất cả sản phẩm", "All products")}
                    </button>
                    {categories.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => goMobile(`/danh-muc/${cat.slug}`)}
                        className="w-full text-left py-1.5 px-2.5 rounded-lg text-xs text-foreground hover:bg-muted truncate"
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
                  className="w-full flex items-center justify-between px-3.5 py-3 rounded-xl hover:bg-muted text-left"
                >
                  <span className="flex items-center gap-3">
                    <CreditCard className="w-4 h-4 text-muted-foreground" />
                    <span>{t("Nạp tiền", "Top Up")}</span>
                  </span>
                  <ChevronDown className={`w-4 h-4 text-muted-foreground transition-transform ${mobileTopupOpen ? "rotate-180" : ""}`} />
                </button>
                {mobileTopupOpen && (
                  <div className="pl-10 pr-2 py-1 space-y-1">
                    <button
                      type="button"
                      onClick={() => goMobile("/nap-ngan-hang")}
                      className="w-full text-left py-1.5 px-2.5 rounded-lg text-xs hover:bg-muted"
                    >
                      {t("Ngân hàng (Auto)", "Bank (Auto)")}
                    </button>
                    <button
                      type="button"
                      onClick={() => goMobile("/nap-the")}
                      className="w-full text-left py-1.5 px-2.5 rounded-lg text-xs hover:bg-muted"
                    >
                      {t("Thẻ cào", "Scratch Card")}
                    </button>
                  </div>
                )}
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => setMobileHistoryOpen((prev) => !prev)}
                  className="w-full flex items-center justify-between px-3.5 py-3 rounded-xl hover:bg-muted text-left"
                >
                  <span className="flex items-center gap-3">
                    <History className="w-4 h-4 text-muted-foreground" />
                    <span>{t("Lịch sử", "History")}</span>
                  </span>
                  <ChevronDown className={`w-4 h-4 text-muted-foreground transition-transform ${mobileHistoryOpen ? "rotate-180" : ""}`} />
                </button>
                {mobileHistoryOpen && (
                  <div className="pl-10 pr-2 py-1 space-y-1">
                    <button
                      type="button"
                      onClick={() => goMobile("/lich-su-mua")}
                      className="w-full text-left py-1.5 px-2.5 rounded-lg text-xs hover:bg-muted"
                    >
                      {t("Đơn hàng đã mua", "Purchased Orders")}
                    </button>
                    <button
                      type="button"
                      onClick={() => goMobile("/lich-su-nap")}
                      className="w-full text-left py-1.5 px-2.5 rounded-lg text-xs hover:bg-muted"
                    >
                      {t("Lịch sử nạp tiền", "Top-Up History")}
                    </button>
                    <button
                      type="button"
                      onClick={() => goMobile("/bien-dong-so-du")}
                      className="w-full text-left py-1.5 px-2.5 rounded-lg text-xs hover:bg-muted"
                    >
                      {t("Biến động số dư", "Balance History")}
                    </button>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => goMobile("/gioi-thieu")}
                className="w-full flex items-center gap-3 px-3.5 py-3 rounded-xl hover:bg-muted text-left"
              >
                <Gift className="w-4 h-4 text-primary" />
                <span>{t("Giới thiệu (8% nạp)", "Referrals (8% top-up)")}</span>
              </button>

              <button
                type="button"
                onClick={() => goMobile("/faq")}
                className="w-full flex items-center gap-3 px-3.5 py-3 rounded-xl hover:bg-muted text-left"
              >
                <Newspaper className="w-4 h-4 text-muted-foreground" />
                <span>Blogs</span>
              </button>

              <button
                type="button"
                onClick={() => goMobile("/quy-dinh-nap-the")}
                className="w-full flex items-center gap-3 px-3.5 py-3 rounded-xl hover:bg-muted text-left"
              >
                <FileText className="w-4 h-4 text-muted-foreground" />
                <span>{t("Quy định", "Rules")}</span>
              </button>

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => goMobile("/admin")}
                  className="w-full flex items-center gap-3 px-3.5 py-3 rounded-xl hover:bg-muted text-left text-primary"
                >
                  <Shield className="w-4 h-4" />
                  <span>Admin Panel</span>
                </button>
              )}

              {user && (
                <button
                  type="button"
                  onClick={async () => {
                    await signOut();
                    setMobileOpen(false);
                  }}
                  className="w-full flex items-center gap-3 px-3.5 py-3 rounded-xl hover:bg-destructive/10 text-left text-destructive"
                >
                  <LogOut className="w-4 h-4" />
                  <span>{t("Đăng xuất", "Sign Out")}</span>
                </button>
              )}
            </div>

            <div className="p-4 border-t border-border bg-card space-y-2 text-xs">
              <div className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-primary shrink-0" />
                <span className="font-bold text-foreground">{hotline}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-primary shrink-0" />
                <span className="font-medium text-muted-foreground truncate">{email}</span>
              </div>
            </div>
          </aside>
        </div>
      )}
    </>
  );
};

export default Header;
