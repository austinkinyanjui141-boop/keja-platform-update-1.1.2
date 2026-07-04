/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ["class"],
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#13211b",
        forest: "#174f3b",
        leaf: "#2f7d5c",
        coral: "#ef694a",
        sand: "#f6f1e7",
        cream: "#fffdf8"
      },
      fontFamily: {
        display: ["DM Serif Display", "Georgia", "serif"],
        sans: ["Manrope", "system-ui", "sans-serif"]
      },
      boxShadow: { lift: "0 18px 50px -22px rgba(19,33,27,.28)" }
    }
  },
  plugins: []
};
