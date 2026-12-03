import { create } from 'zustand';

function applyTheme(isDark) {
  if (typeof document === 'undefined') return;
  if (isDark) {
    document.documentElement.classList.add('dark');
    document.body?.classList.add('dark');
  } else {
    document.documentElement.classList.remove('dark');
    document.body?.classList.remove('dark');
  }
}

export const useThemeStore = create((set, get) => ({
  theme: (function() {
    try {
      const saved = localStorage.getItem('contextflow_theme');
      if (saved === 'dark') {
        applyTheme(true);
        return 'dark';
      }
    } catch (_) {}
    applyTheme(false);
    return 'light';
  })(),

  toggleTheme: () => {
    const next = get().theme === 'dark' ? 'light' : 'dark';
    try {
      localStorage.setItem('contextflow_theme', next);
    } catch (_) {}
    applyTheme(next === 'dark');
    set({ theme: next });
  },

  initTheme: () => {
    const current = get().theme;
    applyTheme(current === 'dark');
  }
}));
