/** Brand tokens from Blueprint §7.1. Contrast: navy text on accent = 5.0:1 (AA). Never use accent as text colour on white. */
export default {
  content: ["./src/**/*.{astro,html,ts,tsx}"],
  theme: {
    extend: {
      colors: { brand: "#1557A6", navy: "#0B2D50", sky: "#E9F2FC", surface: "#F4F6F9", accent: "#F47721" },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "Segoe UI", "Roboto", "Arial", "sans-serif"],
        display: ['"DM Serif Display"', "Georgia", "serif"],
      },
    },
  },
};
