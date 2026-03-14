import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./hooks/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: "#0f172a",
        shell: "#f4efe6",
        tide: "#0f766e",
        ember: "#c2410c",
        mist: "#dbe7f0",
        sand: "#f7f2ea",
      },
      boxShadow: {
        panel: "0 18px 60px rgba(15, 23, 42, 0.10)",
      },
      backgroundImage: {
        "app-glow":
          "radial-gradient(circle at top left, rgba(15, 118, 110, 0.18), transparent 35%), radial-gradient(circle at bottom right, rgba(194, 65, 12, 0.12), transparent 32%)",
      },
      fontFamily: {
        sans: ["'Trebuchet MS'", "'Gill Sans'", "'Lucida Sans'", "sans-serif"],
        mono: ["Consolas", "'Liberation Mono'", "Menlo", "monospace"],
      },
    },
  },
  plugins: [],
};

export default config;
