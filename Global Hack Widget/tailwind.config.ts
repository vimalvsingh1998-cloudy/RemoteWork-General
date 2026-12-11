import type { Config } from "tailwindcss";

// Loaded from src/app/globals.css with `@config`. Tokens mirror .claude/skills/dark-intel-ui/SKILL.md.
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        canvas: "#090B10",
        surface: "#11151E",
        "surface-2": "#161B26",
        line: "#1E2533",
        ink: "#E6EAF2",
        "ink-2": "#A3ADBF",
        "ink-3": "#7D879A",
        confirmed: "#34D399",
        credible: "#FBBF24",
        claim: "#94A3B8",
        danger: "#F87171",
        accent: "#60A5FA",
      },
      fontFamily: {
        sans: ["'Inter Variable'", "Inter", "system-ui", "sans-serif"],
        mono: ["'JetBrains Mono Variable'", "'JetBrains Mono'", "ui-monospace", "monospace"],
      },
    },
  },
};

export default config;
