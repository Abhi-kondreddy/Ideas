/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        display: ["Sora", "system-ui", "sans-serif"],
        sans: ["Inter", "system-ui", "sans-serif"],
      },
      colors: {
        ink: {
          950: "#070711",
          900: "#0b0b18",
          800: "#12122408",
        },
        pillar: {
          body: "#f43f5e",
          life: "#a855f7",
          travel: "#22d3ee",
        },
      },
      boxShadow: {
        glow: "0 0 40px rgba(168,85,247,0.25)",
        card: "0 20px 60px rgba(0,0,0,0.45)",
      },
      backgroundImage: {
        "grid-fade":
          "radial-gradient(circle at 20% 0%, rgba(168,85,247,0.15), transparent 40%), radial-gradient(circle at 80% 10%, rgba(34,211,238,0.12), transparent 35%), radial-gradient(circle at 50% 100%, rgba(244,63,94,0.10), transparent 40%)",
      },
      keyframes: {
        float: {
          "0%,100%": { transform: "translateY(0px)" },
          "50%": { transform: "translateY(-6px)" },
        },
        shimmer: {
          "0%": { backgroundPosition: "200% 0" },
          "100%": { backgroundPosition: "-200% 0" },
        },
      },
      animation: {
        float: "float 6s ease-in-out infinite",
        shimmer: "shimmer 6s linear infinite",
      },
    },
  },
  plugins: [],
};
