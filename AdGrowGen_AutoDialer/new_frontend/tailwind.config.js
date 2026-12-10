/** @type {import('tailwindcss').Config} */
export default {
    darkMode: "class",
    content: ["./index.html", "./src/**/*.{ts,tsx}"],
    theme: {
        extend: {
            fontFamily: {
                sans: ['"Plus Jakarta Sans"', "Inter", "ui-sans-serif", "system-ui", "sans-serif"],
                heading: ['"Plus Jakarta Sans"', "Inter", "ui-sans-serif", "system-ui", "sans-serif"],
            },
            colors: {
                obsidian: {
                    DEFAULT: "#080A0E",
                    sidebar: "#0A0D14",
                    card: "#0F121C",
                    panel: "#121622",
                    elevated: "#161B29",
                    input: "#090C14",
                },
                bio: {
                    emerald: "#10B981",
                    emeraldHover: "#059669",
                    emeraldActive: "#047857",
                    teal: "#06B6D4",
                },
            },
            boxShadow: {
                "emerald-glow": "0 0 25px -5px rgba(16, 185, 129, 0.25)",
            },
        },
    },
    plugins: [],
};
