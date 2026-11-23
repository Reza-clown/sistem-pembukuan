import React from 'react';

export default function InputField({
  label,
  required = false,
  darkMode: _darkMode = false,
  rightIcon = null,
  as = 'input',
  className = '',
  error = '',
  ...props
}) {
  const baseStyle = `w-full px-4 py-3 rounded-xl border text-sm outline-none transition-all ${
    rightIcon ? 'pr-11' : ''
  } ${
    error
      ? 'border-[var(--app-danger-text)] bg-[var(--app-danger-bg)] text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-danger-text)] focus:ring-2 focus:ring-[var(--app-danger)]/15'
      : 'border-slate-200 bg-slate-50/70 text-slate-800 placeholder-slate-400 focus:border-[#D9531E] focus:bg-white focus:ring-2 focus:ring-orange-500/15 dark:border-[var(--app-border)] dark:bg-[var(--app-input-bg)] dark:text-[var(--app-text-primary)] dark:placeholder-[var(--app-text-muted)] dark:focus:border-[var(--app-primary-accent)] dark:focus:bg-[var(--app-input-bg)] dark:focus:ring-[var(--app-primary-accent)]/15'
  } ${className}`;

  return (
    <div className="w-full">
      {label && (
        <label
          htmlFor={props.id}
          className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-[var(--app-text-secondary)]"
        >
          {label} {required && <span className="text-[#D9531E] dark:text-[var(--app-primary-accent)]">*</span>}
        </label>
      )}

      <div className="relative">
        {as === 'textarea' ? (
          <textarea className={`${baseStyle} resize-none`} {...props} />
        ) : (
          <input className={baseStyle} {...props} />
        )}

        {rightIcon && (
          <div className="absolute right-3.5 top-1/2 -translate-y-1/2 flex items-center">
            {rightIcon}
          </div>
        )}
      </div>

      {error && (
        <p className="mt-1.5 text-xs font-semibold text-[var(--app-danger-text)]" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}