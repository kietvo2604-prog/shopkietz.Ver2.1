src/lib/theme/defaults.tsexport type ThemeLayoutConfig = {
  header_style: "clean-sticky" | "classic-full" | "neon-floating";
  card_style: "compact-dark" | "bordered-classic" | "neon-glow";
  grid_cols_desktop: 3 | 4 | 5;
  show_snow_effect: boolean;
};

export type ThemeFontConfig = {
  heading: string;
  body: string;
  mono: string;
};

export type ThemeRecord = {
  id: string;
  name: string;
  slug: string;
  description: string;
  version: string;
  author: string;
  preview_image_url: string | null;
  is_system: boolean;
  is_default: boolean;
  is_active: boolean;
  css_variables: Record<string, string>;
  layout_config: ThemeLayoutConfig;
  font_config: ThemeFontConfig;
  custom_css: string;
};

export const FALLBACK_THEME: ThemeRecord = {
  id: "fallback-bears-dark",
  name: "Bears Dark",
  slug: "bears-dark",
  description: "Phong cách tối giản, navy cực sâu kết hợp xanh dương sáng.",
  version: "1.0.0",
  author: "ShopKietZ",
  preview_image_url: null,
  is_system: true,
  is_default: true,
  is_active: true,
  css_variables: {
    "--tm-bg": "#060b16",
    "--tm-bg-secondary": "#0b1221",
    "--tm-card": "#0f172a",
    "--tm-card-hover": "#162036",
    "--tm-primary": "#38bdf8",
    "--tm-primary-hover": "#0ea5e9",
    "--tm-accent": "#2563eb",
    "--tm-text": "#f1f5f9",
    "--tm-text-muted": "#94a3b8",
    "--tm-border": "#1e293b",
    "--tm-radius": "0.75rem",
  },
  layout_config: {
    header_style: "clean-sticky",
    card_style: "compact-dark",
    grid_cols_desktop: 4,
    show_snow_effect: false,
  },
  font_config: {
    heading: "Inter",
    body: "Inter",
    mono: "JetBrains Mono",
  },
  custom_css: "",
};

export const DEFAULT_VAR_LABELS: { key: string; label: string }[] = [
  { key: "--tm-bg", label: "Nền chính (--tm-bg)" },
  { key: "--tm-bg-secondary", label: "Nền phụ (--tm-bg-secondary)" },
  { key: "--tm-card", label: "Nền Card (--tm-card)" },
  { key: "--tm-card-hover", label: "Hover Card (--tm-card-hover)" },
  { key: "--tm-primary", label: "Màu chính (--tm-primary)" },
  { key: "--tm-primary-hover", label: "Hover chính (--tm-primary-hover)" },
  { key: "--tm-accent", label: "Màu nhấn (--tm-accent)" },
  { key: "--tm-text", label: "Màu chữ (--tm-text)" },
  { key: "--tm-text-muted", label: "Chữ phụ (--tm-text-muted)" },
  { key: "--tm-border", label: "Viền (--tm-border)" },
];
