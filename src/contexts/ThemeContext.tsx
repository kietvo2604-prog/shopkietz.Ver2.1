import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { FALLBACK_THEME, ThemeLayoutConfig, ThemeRecord } from "@/lib/theme/defaults";

type ThemeContextValue = {
  theme: ThemeRecord;
  layout: ThemeLayoutConfig;
  loading: boolean;
  refreshTheme: () => Promise<void>;
  applyThemeToDom: (target: ThemeRecord) => void;
};

const ThemeContext = createContext<ThemeContextValue>({
  theme: FALLBACK_THEME,
  layout: FALLBACK_THEME.layout_config,
  loading: true,
  refreshTheme: async () => {},
  applyThemeToDom: () => {},
});

function sanitizeCustomCss(css: string): string {
  if (!css) return "";
  return css
    .replace(/@import[^;]+;/gi, "")
    .replace(/javascript:/gi, "")
    .replace(/expression\s*\(/gi, "");
}

function injectVariables(target: ThemeRecord) {
  const root = document.documentElement;
  root.setAttribute("data-theme", target.slug);

  const vars = { ...FALLBACK_THEME.css_variables, ...(target.css_variables || {}) };
  Object.entries(vars).forEach(([key, value]) => {
    if (key.startsWith("--") && typeof value === "string") {
      root.style.setProperty(key, value);
    }
  });

  // Cập nhật custom CSS riêng (nếu có)
  const styleId = "shopkietz-custom-theme-css";
  let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
  if (!styleEl) {
    styleEl = document.createElement("style");
    styleEl.id = styleId;
    document.head.appendChild(styleEl);
  }
  styleEl.textContent = sanitizeCustomCss(target.custom_css || "");
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<ThemeRecord>(FALLBACK_THEME);
  const [loading, setLoading] = useState(true);

  const applyThemeToDom = useCallback((target: ThemeRecord) => {
    setTheme(target);
    injectVariables(target);
  }, []);

  const refreshTheme = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams(window.location.search);
      const previewSlug = params.get("preview_theme");

      let query = (supabase as any).from("themes").select("*");
      if (previewSlug) {
        query = query.eq("slug", previewSlug).maybeSingle();
      } else {
        query = query.eq("is_active", true).maybeSingle();
      }

      const { data, error } = await query;
      if (!error && data) {
        applyThemeToDom(data as ThemeRecord);
      } else {
        applyThemeToDom(FALLBACK_THEME);
      }
    } catch {
      applyThemeToDom(FALLBACK_THEME);
    } finally {
      setLoading(false);
    }
  }, [applyThemeToDom]);

  useEffect(() => {
    injectVariables(FALLBACK_THEME);
    void refreshTheme();
  }, [refreshTheme]);

  return (
    <ThemeContext.Provider
      value={{
        theme,
        layout: { ...FALLBACK_THEME.layout_config, ...(theme.layout_config || {}) },
        loading,
        refreshTheme,
        applyThemeToDom,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
