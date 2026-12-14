/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./src/**/*.{js,jsx,ts,tsx}"],
  darkMode: "class",
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      // Token values live in global.css. Decision 011.
      colors: {
        background: "var(--color-background)",
        foreground: "var(--color-foreground)",
        muted: "var(--color-muted)",
        line: "var(--color-line)",
        accent: "var(--color-accent)",
        "accent-foreground": "var(--color-accent-foreground)",
        brown: "var(--color-brown)",
        magenta: "var(--color-magenta)",
        danger: "var(--color-danger)",
        overlay: "var(--color-overlay)",
      },
      fontSize: {
        mark: [
          "var(--text-mark-size)",
          {
            lineHeight: "var(--text-mark-leading)",
            fontWeight: "var(--text-mark-weight)",
          },
        ],
        display: [
          "var(--text-display-size)",
          {
            lineHeight: "var(--text-display-leading)",
            fontWeight: "var(--text-display-weight)",
          },
        ],
        section: [
          "var(--text-section-size)",
          {
            lineHeight: "var(--text-section-leading)",
            fontWeight: "var(--text-section-weight)",
          },
        ],
        passage: [
          "var(--text-passage-size)",
          {
            lineHeight: "var(--text-passage-leading)",
            fontWeight: "var(--text-passage-weight)",
          },
        ],
        body: [
          "var(--text-body-size)",
          {
            lineHeight: "var(--text-body-leading)",
            fontWeight: "var(--text-body-weight)",
          },
        ],
        caption: [
          "var(--text-caption-size)",
          {
            lineHeight: "var(--text-caption-leading)",
            fontWeight: "var(--text-caption-weight)",
          },
        ],
      },
      spacing: {
        xs: "var(--space-xs)",
        sm: "var(--space-sm)",
        md: "var(--space-md)",
        lg: "var(--space-lg)",
        xl: "var(--space-xl)",
        "nav-ring": "var(--size-nav-ring)",
        "nav-ring-rise": "var(--size-nav-ring-rise)",
      },
      width: {
        "landing-mark": "var(--size-landing-mark)",
        "nav-mark": "var(--size-nav-mark)",
      },
      height: {
        "landing-mark": "var(--size-landing-mark)",
        "nav-mark": "var(--size-nav-mark)",
      },
      borderRadius: {
        sm: "var(--radius-sm)",
        md: "var(--radius-md)",
      },
      fontWeight: {
        bold: "var(--text-strong-weight)",
      },
    },
  },
  plugins: [],
};
