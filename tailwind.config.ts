/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        bg: "#eef1ff",
        card: "#ffffff",
        ink: "#1d1752",
        dim: "#635e8c",
        pop: "#5b3df5",
        lime: "#c9f76f",
        pink: "#ff8fb8",
      },
      fontFamily: {
        sans: ['"Trebuchet MS"', "system-ui", "sans-serif"],
      },
      borderRadius: {
        card: "20px",
      },
      boxShadow: {
        card: "4px 4px 0 #1d1752",
      },
    },
  },
  plugins: [],
};
