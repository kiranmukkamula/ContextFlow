import React from 'react';
import { cn } from '../../utils/cn';

export const Button = React.forwardRef(({
  className,
  variant = 'primary',
  size = 'md',
  isLoading = false,
  children,
  disabled,
  ...props
}, ref) => {
  const baseStyles = 'inline-flex items-center justify-center font-semibold rounded-lg transition-all focus:outline-none focus:ring-2 focus:ring-claude-accent/30 disabled:opacity-50 disabled:cursor-not-allowed tracking-tight active:scale-[0.98] select-none';

  const variants = {
    primary: 'bg-claude-accent hover:bg-claude-accent-hover text-white shadow-sm font-semibold',
    secondary: 'bg-white dark:bg-[#262522] hover:bg-stone-100 dark:hover:bg-[#2F2E2A] text-claude-text dark:text-[#F0EFEA] border border-claude-border dark:border-[#383733] shadow-xs font-semibold',
    ghost: 'hover:bg-stone-200/60 dark:hover:bg-[#2A2926] text-claude-subtext dark:text-[#A8A79E] hover:text-claude-text dark:hover:text-[#F0EFEA] font-medium',
    subtle: 'bg-stone-100 dark:bg-[#2B2A27] hover:bg-stone-200 dark:hover:bg-[#34332F] text-claude-text dark:text-[#F0EFEA] border border-transparent dark:border-[#383733] font-medium',
    danger: 'bg-red-500 hover:bg-red-600 text-white shadow-sm font-semibold',
  };

  const sizes = {
    sm: 'text-[13px] px-3 py-1.5 h-8 gap-1.5',
    md: 'text-sm px-4 py-2 h-9.5 gap-2',
    lg: 'text-base px-5 py-2.5 h-11 gap-2.5',
    icon: 'h-9 w-9 p-0',
  };

  return (
    <button
      ref={ref}
      disabled={disabled || isLoading}
      className={cn(baseStyles, variants[variant], sizes[size], className)}
      {...props}
    >
      {isLoading ? (
        <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-current" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
        </svg>
      ) : null}
      {children}
    </button>
  );
});

Button.displayName = 'Button';
