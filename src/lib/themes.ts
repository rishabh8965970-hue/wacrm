/**
 * Single source of truth for the color-theme catalog.
 *
 * The CSS variables themselves live in `src/app/globals.css` under
 * `html[data-theme="..."]` blocks — that file is the one we paste
 * theme tokens into. This module only carries the metadata the UI
 * (settings picker, no-flash boot script) needs.
 *
 * Adding a new theme is a two-step change:
 *   1. Append the new `html[data-theme="<id>"]` block in globals.css
 *      with every token from an existing theme (use violet as the
 *      shape reference).
 *   2. Add an entry below. The order here drives the picker grid.
 */

export const THEME_IDS = [
  "violet",
  "emerald",
  "cobalt",
  "amber",
  "rose",
] as const;

export type ThemeId = (typeof THEME_IDS)[number];

export const DEFAULT_THEME: ThemeId = "violet";

export const STORAGE_KEY = "wacrm.theme";

/**
 * MODE — the light/dark dimension, orthogonal to the accent theme.
 *
 * The CSS variables live in `src/app/globals.css` under
 * `html[data-mode="..."]` blocks (neutral surfaces only). Applied
 * at runtime via `document.documentElement.dataset.mode`. Dark is
 * the historical default and stays the app's identity; light is the
 * opt-in eye-strain-friendly alternative.
 *
 * Persisted under its own localStorage key so it composes freely
 * with the accent choice (you can run Violet-light or Violet-dark).
 */
export const MODES = ["light", "dark"] as const;

export type Mode = (typeof MODES)[number];

export const DEFAULT_MODE: Mode = "dark";

export const MODE_STORAGE_KEY = "wacrm.mode";

export function isMode(value: unknown): value is Mode {
  return (
    typeof value === "string" && (MODES as ReadonlyArray<string>).includes(value)
  );
}

export interface ThemeMeta {
  id: ThemeId;
  name: string;
  tagline: string;
  /**
   * Static swatch color for the picker chip. Hard-coded so the boot
   * script / picker cards don't need a getComputedStyle round trip
   * before the page settles. Must mirror `--primary` of the same
   * theme in globals.css.
   */
  swatch: string;
}

export const THEMES: ReadonlyArray<ThemeMeta> = [
  {
    id: "violet",
    name: "Violet",
    tagline: "The default — confident, slightly playful.",
    swatch: "oklch(0.526 0.247 293)",
  },
  {
    id: "emerald",
    name: "Emerald",
    tagline: "Growth-coded, nods at messaging without copying WhatsApp green.",
    swatch: "oklch(0.62 0.16 162)",
  },
  {
    id: "cobalt",
    name: "Cobalt",
    tagline: "Clean B2B-SaaS blue — calm and product-y.",
    swatch: "oklch(0.585 0.2 254)",
  },
  {
    id: "amber",
    name: "Amber",
    tagline: "Warm and friendly — feels good for SMB teams.",
    swatch: "oklch(0.745 0.16 65)",
  },
  {
    id: "rose",
    name: "Rose",
    tagline: "Bold and modern — D2C, creator-economy, lifestyle.",
    swatch: "oklch(0.645 0.22 16)",
  },
];

export function isThemeId(value: unknown): value is ThemeId {
  return (
    typeof value === "string" &&
    (THEME_IDS as ReadonlyArray<string>).includes(value)
  );
}

export const BUBBLE_STYLES = [
  "whatsapp",
  "soft-slate",
  "calm-blue",
  "warm-sand",
  "soft-plum",
  "theme",
] as const;

export type BubbleStyleId = (typeof BUBBLE_STYLES)[number];

export const DEFAULT_BUBBLE_STYLE: BubbleStyleId = "whatsapp";

export const BUBBLE_STORAGE_KEY = "wacrm.bubble";

export function isBubbleStyle(value: unknown): value is BubbleStyleId {
  return (
    typeof value === "string" &&
    (BUBBLE_STYLES as ReadonlyArray<string>).includes(value)
  );
}

export interface BubblePresetMeta {
  id: BubbleStyleId;
  name: string;
  tagline: string;
  darkSwatch: string;
  lightSwatch: string;
}

export const BUBBLE_PRESETS: ReadonlyArray<BubblePresetMeta> = [
  {
    id: "whatsapp",
    name: "WhatsApp Soft Green",
    tagline: "Easy on the eyes — authentic muted WhatsApp outgoing bubble.",
    darkSwatch: "#005c4b",
    lightSwatch: "#d9fdd3",
  },
  {
    id: "soft-slate",
    name: "Soft Neutral Slate",
    tagline: "Calm gray-slate matching incoming messages with subtle contrast.",
    darkSwatch: "#2a3441",
    lightSwatch: "#e2e8f0",
  },
  {
    id: "calm-blue",
    name: "Calm Dusk Blue",
    tagline: "Gentle muted blue without bright neon glare.",
    darkSwatch: "#1e3a5f",
    lightSwatch: "#dbeafe",
  },
  {
    id: "warm-sand",
    name: "Warm Sand",
    tagline: "Soft warm tone designed for long reading sessions.",
    darkSwatch: "#3c3226",
    lightSwatch: "#fef3c7",
  },
  {
    id: "soft-plum",
    name: "Soft Lavender Plum",
    tagline: "Muted violet tint without harsh brightness.",
    darkSwatch: "#332847",
    lightSwatch: "#ede9fe",
  },
  {
    id: "theme",
    name: "Theme Accent",
    tagline: "Matches your active Accent Color directly.",
    darkSwatch: "var(--primary)",
    lightSwatch: "var(--primary)",
  },
];
