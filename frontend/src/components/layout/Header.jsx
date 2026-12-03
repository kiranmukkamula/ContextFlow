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
    <header className="h-16.5 border-b border-claude-border dark:border-[#33322E] bg-claude-bg/95 dark:bg-[#212120]/95 backdrop-blur-md px-8 flex items-center justify-between z-10 transition-colors">
      <div className="flex items-center gap-3.5">
        <h2 className="font-serif font-bold text-xl md:text-2xl tracking-tight text-claude-text dark:text-[#F0EFEA] truncate max-w-md">
          {conversation?.title || 'New Conversation'}
        </h2>
        {conversation?.parent_id && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-heading font-bold bg-amber-100/70 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60">
            <GitFork className="w-3.5 h-3.5" />
            Side Branch
          </span>
        )}
      </div>

      <div className="flex items-center gap-3">
        {/* Dark Mode Toggle Button */}
        <button
          type="button"
          onClick={toggleTheme}
          className="p-2 rounded-xl border border-claude-border dark:border-[#383733] bg-white dark:bg-[#2B2A27] text-stone-700 dark:text-[#F0EFEA] hover:bg-stone-100 dark:hover:bg-[#34332F] transition-all shadow-2xs flex items-center justify-center cursor-pointer group"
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
          className="text-[13px] gap-1.5 font-heading font-semibold"
        >
          <SplitSquareVertical className="w-4 h-4 text-claude-accent" />
          <span className="hidden md:inline">Side Panel</span>
        </Button>
      </div>
    </header>
  );
};
