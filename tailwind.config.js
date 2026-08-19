/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}", "./components/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        somnia: { purple: "#7C3AED", dark: "#1a0a2e", accent: "#06B6D4" },
      },
    },
  },
  plugins: [],
};
