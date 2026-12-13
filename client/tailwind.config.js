export default { content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: { extend: { fontFamily: { sans: ["Bricolage Grotesque", "system-ui", "sans-serif"] },
    colors: { brand: { 50: "#effaf3", 100: "#d6f2e0", 200: "#a9e3bf", 500: "#16a34a", 600: "#0f8a3e", 700: "#0b6e32", 900: "#063d1c" } },
    keyframes: { drive: { "0%": { transform: "translateX(-20%)" }, "100%": { transform: "translateX(120%)" } } },
    animation: { drive: "drive 9s linear infinite" } } }, plugins: [] };
