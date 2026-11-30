import React from 'react';
import { GitFork, SplitSquareVertical, Sparkles, SlidersHorizontal, Info, Moon, Sun } from 'lucide-react';
import { Button } from '../common/Button';
import { useThemeStore } from '../../stores/themeStore';

export const Header = ({
  conversation,
  hasSidePanel,
  onToggleSidePanel,
  onForkBranch,
  onOpenCapsule,
}) => {
  const { theme, toggleTheme } = useThemeStore();

  return (
    <header className="h-14 border-b border-claude-border bg-claude-bg/90 backdrop-blur-xs px-6 flex items-center justify-between z-10 transition-colors">
      <div className="flex items-center gap-3">
        <h2 className="font-heading font-bold text-base tracking-tight text-claude-text truncate max-w-md">
          {conversation?.title || 'New Conversation'}
        </h2>
        {conversation?.parent_id && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-heading font-semibold bg-amber-100/70 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60">
            <GitFork className="w-2.5 h-2.5" />
            Side Branch
          </span>
        )}
      </div>

      <div className="flex items-center gap-2">
        {/* Dark Mode Toggle Button */}
        <button
          type="button"
          onClick={toggleTheme}
          className="p-1.5 rounded-lg border border-claude-border dark:border-[#383842] bg-white dark:bg-[#1E1E24] text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-[#2A2A32] transition-all shadow-2xs flex items-center justify-center cursor-pointer group"
          title={theme === 'dark' ? "Switch to Light Mode" : "Switch to Dark Mode"}
          aria-label="Toggle Dark Mode"
        >
          {theme === 'dark' ? (
            <Sun className="w-4 h-4 text-amber-400 group-hover:rotate-45 transition-transform" />
          ) : (
            <Moon className="w-4 h-4 text-stone-600 group-hover:-rotate-12 transition-transform" />
          )}
        </button>

        {/* Side panel toggle */}
        <Button
          variant={hasSidePanel ? 'subtle' : 'secondary'}
          size="sm"
          onClick={onToggleSidePanel}
          title="Toggle Side Conversation Panel"
          className="text-xs gap-1.5 font-heading font-semibold dark:bg-[#1E1E24] dark:border-[#383842] dark:text-stone-200"
        >
          <SplitSquareVertical className="w-3.5 h-3.5" />
          <span className="hidden md:inline">Side Panel</span>
        </Button>
      </div>
    </header>
  );
};
