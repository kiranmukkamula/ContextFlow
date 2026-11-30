import React, { useState } from 'react';
import { cn } from '../../utils/cn';
import { Eye, EyeOff } from 'lucide-react';

export const Input = React.forwardRef(({
  className,
  type = 'text',
  error,
  label,
  ...props
}, ref) => {
  const [showPassword, setShowPassword] = useState(false);
  const isPassword = type === 'password';
  const effectiveType = isPassword ? (showPassword ? 'text' : 'password') : type;

  return (
    <div className="w-full">
      {label && (
        <label className="block text-xs font-medium text-claude-subtext mb-1.5">
          {label}
        </label>
      )}
      <div className="relative flex items-center">
        <input
          type={effectiveType}
          ref={ref}
          className={cn(
            'w-full px-3 py-2 text-sm bg-white border border-claude-border rounded-lg text-claude-text placeholder-claude-muted/60 transition-colors focus:outline-none focus:ring-2 focus:ring-claude-accent/20 focus:border-claude-accent',
            isPassword && 'pr-10',
            error && 'border-red-500 focus:border-red-500 focus:ring-red-500/20',
            className
          )}
          {...props}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            tabIndex={-1}
            title={showPassword ? 'Hide password' : 'Show password'}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            className="absolute right-2.5 p-1 text-stone-400 hover:text-stone-700 transition-colors rounded focus:outline-none"
          >
            {showPassword ? (
              <EyeOff className="w-4 h-4" />
            ) : (
              <Eye className="w-4 h-4" />
            )}
          </button>
        )}
      </div>
      {error && (
        <p className="mt-1 text-xs text-red-500">{error}</p>
      )}
    </div>
  );
});

Input.displayName = 'Input';
