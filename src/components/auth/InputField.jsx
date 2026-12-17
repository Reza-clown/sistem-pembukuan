import React from 'react';

export default function InputField({
  label,
  required = false,
  darkMode: _darkMode = false,
  rightIcon = null,
  as = 'input',
  className = '',
  error = '',
  id,
  ...props
}) {
  const resolvedId = id || (label ? `field-${String(label).toLowerCase().replace(/[^a-z0-9]+/g, '-')}` : undefined);

  const baseStyle = `w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border text-sm font-medium outline-none shadow-2xs transition-colors ${
    rightIcon ? 'pr-11' : ''
  } ${
    error
      ? 'border-[var(--app-danger-text)] bg-[var(--app-danger-bg)] text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-danger-text)] focus:ring-2 focus:ring-[var(--app-danger)]/15'
      : 'border-[var(--app-border)] bg-[var(--app-input-bg)] text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] hover:border-[var(--app-border-hover)] focus:border-[var(--app-primary)] focus:ring-2 focus:ring-[var(--app-primary)]/15'
  } ${className}`;

  return (
    <div className="w-full">
      {label && (
        <label
          htmlFor={resolvedId}
          className="mb-1.5 block text-xs font-semibold text-[var(--app-text-secondary)]"
        >
          {label}{' '}
          {required && (
            <span className="text-[var(--app-danger-text)]">*</span>
          )}
        </label>
      )}

      <div className="relative">
        {as === 'textarea' ? (
          <textarea
            id={resolvedId}
            className={`${baseStyle} resize-none`}
            {...props}
          />
        ) : (
          <input id={resolvedId} className={baseStyle} {...props} />
        )}

        {rightIcon && (
          <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center">
            {rightIcon}
          </div>
        )}
      </div>

      {error && (
        <p
          className="mt-1.5 text-xs font-semibold text-[var(--app-danger-text)]"
          role="alert"
        >
          {error}
        </p>
      )}
    </div>
  );
}
