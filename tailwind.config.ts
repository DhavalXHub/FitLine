import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: Object.fromEntries(
        ["chalk", "paper", "raised", "ink", "line", "brand", "danger", "good"].map((c) => [c, `var(--${c})`]),
      ),
    },
  },
} satisfies Config;
