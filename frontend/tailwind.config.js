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
          bg: 'rgb(var(--claude-bg-rgb, 250 249 245) / <alpha-value>)',
          sidebar: 'rgb(var(--claude-sidebar-rgb, 244 243 238) / <alpha-value>)',
          surface: 'rgb(var(--claude-surface-rgb, 255 255 255) / <alpha-value>)',
          border: 'rgb(var(--claude-border-rgb, 230 228 220) / <alpha-value>)',
          muted: 'rgb(var(--claude-muted-rgb, 138 136 129) / <alpha-value>)',
          text: 'rgb(var(--claude-text-rgb, 31 29 26) / <alpha-value>)',
          subtext: 'rgb(var(--claude-subtext-rgb, 90 88 82) / <alpha-value>)',
          accent: 'rgb(var(--claude-accent-rgb, 217 119 87) / <alpha-value>)',
          'accent-hover': 'rgb(var(--claude-accent-hover-rgb, 193 95 60) / <alpha-value>)',
          code: 'rgb(var(--claude-code-rgb, 30 29 27) / <alpha-value>)',
        },
        context: {
          green: '#10B981', // Included in request
          blue: '#3B82F6',  // Represented through summary
          red: '#EF4444',   // Excluded from request
          purple: '#8B5CF6',// Retrieved from another conversation/branch
        }
      },
      fontFamily: {
        serif: ['"Newsreader"', '"Lora"', 'Georgia', 'serif'],
        heading: ['"Newsreader"', '"Lora"', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['"Newsreader"', '"Lora"', 'Georgia', 'serif'],
        mono: ['"JetBrains Mono"', 'Menlo', 'Monaco', 'Courier New', 'monospace'],
      },
      spacing: {
        '4.5': '1.125rem',
        '5.5': '1.375rem',
        '6.5': '1.625rem',
        '15': '3.75rem',
        '18': '4.5rem',
        '68': '17rem',
        '88': '22rem',
      }
    },
  },
  plugins: [],
}
