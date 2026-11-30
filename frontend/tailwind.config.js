/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        claude: {
          bg: '#FAF9F5',
          sidebar: '#F3F2EE',
          surface: '#FFFFFF',
          border: '#E8E6DF',
          muted: '#8E8C85',
          text: '#2D2B28',
          subtext: '#686660',
          accent: '#C15F3C', // ContextFlow warm terracotta accent
          'accent-hover': '#AB5030',
          code: '#1F1E1D',
        },
        context: {
          green: '#10B981', // Included in request
          blue: '#3B82F6',  // Represented through summary
          red: '#EF4444',   // Excluded from request
          purple: '#8B5CF6',// Retrieved from another conversation/branch
        }
      },
      fontFamily: {
        heading: ['"Barlow Condensed"', '"Roboto Condensed"', 'system-ui', '-apple-system', 'sans-serif'],
        sans: ['"Barlow Semi Condensed"', '"Roboto Condensed"', 'system-ui', '-apple-system', 'sans-serif'],
        condensed: ['"Barlow Condensed"', '"Roboto Condensed"', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'Menlo', 'Monaco', 'Courier New', 'monospace'],
      },
      spacing: {
        '18': '4.5rem',
        '88': '22rem',
      }
    },
  },
  plugins: [],
}
