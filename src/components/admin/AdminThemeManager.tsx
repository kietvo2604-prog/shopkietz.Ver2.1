import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useTheme } from "@/contexts/ThemeContext";
import {
  DEFAULT_VAR_LABELS,
  FALLBACK_THEME,
  ThemeRecord,
} from "@/lib/theme/defaults";
import {
  Check,
  ExternalLink,
  Loader2,
  Palette,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  X,
} from "lucide-react";

export default function AdminThemeManager() {
  const { toast } = useToast();
  const { refreshTheme } = useTheme();

  const [themes, setThemes] = useState<ThemeRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<ThemeRecord | null>(null);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [cssVars, setCssVars] = useState<Record<string, string>>(FALLBACK_THEME.css_variables);
  const [headerStyle, setHeaderStyle] = useState<"clean-sticky" | "classic-full" | "neon-floating">("clean-sticky");
  const [cardStyle, setCardStyle] = useState<"compact-dark" | "bordered-classic" | "neon-glow">("compact-dark");
  const [customCss, setCustomCss] = useState("");
  const [saving, setSaving] = useState(false);

  const fetchThemes = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await (supabase as any)
        .from("themes")
        .select("*")
        .order("is_system", { ascending: false })
        .order("created_at", { ascending: true });

      if (error) {
        toast({ title: "Chưa tải được danh sách theme", description: error.message, variant: "destructive" });
        return;
      }
      setThemes((data as ThemeRecord[]) || []);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void fetchThemes();
  }, [fetchThemes]);

  const handleActivate = async (theme: ThemeRecord) => {
    setBusyId(theme.id);
    try {
      const { data, error } = await (supabase as any).rpc("activate_theme", {
        p_theme_id: theme.id,
      });
      if (error || !data?.ok) {
        toast({
          title: "Kích hoạt thất bại",
          description: error?.message || data?.error || "Vui lòng kiểm tra quyền Admin.",
          variant: "destructive",
        });
        return;
      }
      toast({ title: `Đã áp dụng theme "${theme.name}"!` });
      await fetchThemes();
      await refreshTheme();
    } finally {
      setBusyId(null);
    }
  };

  const openCreate = () => {
    setEditing(null);
    setName("");
    setSlug("");
    setDescription("");
    setCssVars({ ...FALLBACK_THEME.css_variables });
    setHeaderStyle("clean-sticky");
    setCardStyle("compact-dark");
    setCustomCss("");
    setEditorOpen(true);
  };

  const openEdit = (t: ThemeRecord) => {
    setEditing(t);
    setName(t.name);
    setSlug(t.slug);
    setDescription(t.description || "");
    setCssVars({ ...FALLBACK_THEME.css_variables, ...(t.css_variables || {}) });
    setHeaderStyle(t.layout_config?.header_style || "clean-sticky");
    setCardStyle(t.layout_config?.card_style || "compact-dark");
    setCustomCss(t.custom_css || "");
    setEditorOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !slug.trim()) {
      toast({ title: "Thiếu tên hoặc mã slug", variant: "destructive" });
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        slug: slug.trim().toLowerCase().replace(/[^a-z0-9-]/g, "-"),
        description: description.trim(),
        css_variables: cssVars,
        layout_config: {
          header_style: headerStyle,
          card_style: cardStyle,
          grid_cols_desktop: 4,
          show_snow_effect: false,
        },
        custom_css: customCss,
        updated_at: new Date().toISOString(),
      };

      const { error } = editing
        ? await (supabase as any).from("themes").update(payload).eq("id", editing.id)
        : await (supabase as any).from("themes").insert(payload);

      if (error) {
        toast({ title: "Lưu theme thất bại", description: error.message, variant: "destructive" });
        return;
      }

      toast({ title: editing ? "Đã cập nhật theme!" : "Đã tạo theme mới!" });
      setEditorOpen(false);
      await fetchThemes();
      if (editing?.is_active) await refreshTheme();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (t: ThemeRecord) => {
    if (t.is_system || t.is_active) return;
    if (!window.confirm(`Xóa theme "${t.name}"?`)) return;
    setBusyId(t.id);
    try {
      const { error } = await (supabase as any).from("themes").delete().eq("id", t.id);
      if (error) {
        toast({ title: "Xóa thất bại", description: error.message, variant: "destructive" });
        return;
      }
      toast({ title: "Đã xóa theme." });
      await fetchThemes();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400">
            <Palette className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-foreground">Quản lý Giao diện (Theme Manager)</h2>
            <p className="text-xs text-muted-foreground">
              Đổi màu sắc & bố cục trang chủ không ảnh hưởng logic bán hàng.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void fetchThemes()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-xs font-semibold hover:bg-muted"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Làm mới
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-sky-400"
          >
            <Plus className="h-4 w-4" /> Tạo theme mới
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-sky-400" />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {themes.map((t) => {
            const bg = t.css_variables?.["--tm-bg"] || "#060b16";
            const card = t.css_variables?.["--tm-card"] || "#0f172a";
            const primary = t.css_variables?.["--tm-primary"] || "#38bdf8";
            return (
              <div
                key={t.id}
                className={`rounded-xl border bg-card overflow-hidden flex flex-col ${
                  t.is_active ? "border-sky-400 ring-1 ring-sky-400/50" : "border-border"
                }`}
              >
                <div
                  className="h-32 p-3 flex flex-col justify-between"
                  style={{ backgroundColor: bg }}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-black/40 text-white">
                      {t.slug}
                    </span>
                    {t.is_active && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-sky-400 px-2.5 py-0.5 text-[10px] font-black text-slate-950">
                        <Check className="h-3 w-3" /> Đang dùng
                      </span>
                    )}
                  </div>
                  <div
                    className="rounded-lg p-2.5 border flex items-center justify-between"
                    style={{ backgroundColor: card, borderColor: primary }}
                  >
                    <div className="h-2.5 w-20 rounded" style={{ backgroundColor: primary }} />
                    <div className="flex gap-1.5">
                      <span className="h-4 w-4 rounded-full border border-white/20" style={{ backgroundColor: bg }} />
                      <span className="h-4 w-4 rounded-full border border-white/20" style={{ backgroundColor: card }} />
                      <span className="h-4 w-4 rounded-full border border-white/20" style={{ backgroundColor: primary }} />
                    </div>
                  </div>
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between space-y-4">
                  <div>
                    <h3 className="font-bold text-foreground">{t.name}</h3>
                    <p className="mt-1 text-xs text-muted-foreground">{t.description}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {!t.is_active && (
                      <button
                        type="button"
                        disabled={busyId === t.id}
                        onClick={() => handleActivate(t)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-sky-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-sky-400 disabled:opacity-60"
                      >
                        {busyId === t.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                        Áp dụng
                      </button>
                    )}
                    <a
                      href={`/?preview_theme=${t.slug}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-2 text-xs font-semibold hover:bg-muted"
                    >
                      <ExternalLink className="h-3.5 w-3.5" /> Xem trước
                    </a>
                    <button
                      type="button"
                      onClick={() => openEdit(t)}
                      className="rounded-lg border border-border px-2.5 py-2 text-xs font-semibold hover:bg-muted"
                    >
                      Sửa
                    </button>
                    {!t.is_system && !t.is_active && (
                      <button
                        type="button"
                        onClick={() => handleDelete(t)}
                        className="rounded-lg border border-red-500/40 bg-red-500/10 p-2 text-red-500 hover:bg-red-500/20"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {editorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <form
            onSubmit={handleSave}
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-border bg-card p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="font-bold text-base">
                {editing ? `Sửa theme: ${editing.name}` : "Tạo theme mới"}
              </h3>
              <button type="button" onClick={() => setEditorOpen(false)} className="p-1 hover:bg-muted rounded">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold">Tên theme</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold">Mã slug</label>
                <input
                  type="text"
                  value={slug}
                  disabled={Boolean(editing?.is_system)}
                  onChange={(e) => setSlug(e.target.value)}
                  placeholder="vd: ocean-dark"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm disabled:opacity-60"
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <label className="text-xs font-semibold">Mô tả</label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold">Kiểu Header</label>
                <select
                  value={headerStyle}
                  onChange={(e) => setHeaderStyle(e.target.value as any)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                >
                  <option value="clean-sticky">Clean Sticky (Bears Dark)</option>
                  <option value="classic-full">Classic Full</option>
                  <option value="neon-floating">Neon Floating</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold">Kiểu Product Card</label>
                <select
                  value={cardStyle}
                  onChange={(e) => setCardStyle(e.target.value as any)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                >
                  <option value="compact-dark">Compact Dark (Bears Dark)</option>
                  <option value="bordered-classic">Bordered Classic</option>
                  <option value="neon-glow">Neon Glow</option>
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold uppercase text-muted-foreground">Bảng màu (CSS Variables)</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {DEFAULT_VAR_LABELS.map((item) => (
                  <div key={item.key} className="flex items-center justify-between gap-2 rounded-lg border border-border bg-background px-3 py-1.5">
                    <span className="text-xs truncate">{item.label}</span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="color"
                        value={cssVars[item.key]?.startsWith("#") ? cssVars[item.key] : "#38bdf8"}
                        onChange={(e) => setCssVars((prev) => ({ ...prev, [item.key]: e.target.value }))}
                        className="h-6 w-7 cursor-pointer rounded border-0 bg-transparent"
                      />
                      <input
                        type="text"
                        value={cssVars[item.key] || ""}
                        onChange={(e) => setCssVars((prev) => ({ ...prev, [item.key]: e.target.value }))}
                        className="w-20 bg-transparent font-mono text-[11px]"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold">Custom CSS (tùy chọn)</label>
              <textarea
                rows={4}
                value={customCss}
                onChange={(e) => setCustomCss(e.target.value)}
                placeholder=".storefront-root .tm-card { ... }"
                className="w-full rounded-lg border border-border bg-background px-3 py-2 font-mono text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="rounded-lg border border-border px-4 py-2 text-xs font-semibold hover:bg-muted"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-5 py-2 text-xs font-bold text-slate-950 hover:bg-sky-400 disabled:opacity-60"
              >
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                Lưu theme
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
