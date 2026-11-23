import React from 'react';
import { AlertCircle } from 'lucide-react';

export function SettingsSectionCard({
  id,
  icon: Icon,
  title,
  subtitle,
  badge,
  rightAction,
  tone = 'default',
  children,
}) {
  const isDanger = tone === 'danger';

  return (
    <section
      id={id}
      aria-labelledby={id ? `${id}-heading` : undefined}
      className={`rounded-2xl border bg-[var(--app-card-bg)] p-5 shadow-xs transition-colors sm:p-6 ${
        isDanger
          ? 'border-[var(--app-danger-border)]'
          : 'border-[var(--app-border)]'
      }`}
    >
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3 border-b border-[var(--app-divider)] pb-4">
        <div className="flex min-w-0 items-start gap-3">
          {Icon && (
            <div
              aria-hidden="true"
              className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                isDanger
                  ? 'bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]'
                  : 'bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]'
              }`}
            >
              <Icon className="h-5 w-5" />
            </div>
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id={id ? `${id}-heading` : undefined}
                className="text-base font-extrabold tracking-tight text-[var(--app-text-primary)]"
              >
                {title}
              </h2>
              {badge}
            </div>
            {subtitle && (
              <p className="mt-1 text-xs leading-relaxed text-[var(--app-text-secondary)]">
                {subtitle}
              </p>
            )}
          </div>
        </div>
        {rightAction && <div className="shrink-0">{rightAction}</div>}
      </div>

      {children}
    </section>
  );
}

export function SettingsToggleSwitch({
  id,
  label,
  description,
  checked,
  onChange,
  disabled = false,
  lang = 'ID',
}) {
  const isId = lang === 'ID';
  const stateLabel = checked
    ? isId
      ? 'Aktif'
      : 'On'
    : isId
      ? 'Nonaktif'
      : 'Off';

  return (
    <div className="flex min-h-[48px] items-center justify-between gap-4 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3.5 py-2.5">
      <div className="min-w-0 flex-1">
        <label
          htmlFor={id}
          className="block cursor-pointer text-xs font-bold text-[var(--app-text-primary)]"
        >
          {label}
        </label>
        {description && (
          <p
            id={`${id}-desc`}
            className="mt-0.5 text-[11px] leading-relaxed text-[var(--app-text-muted)]"
          >
            {description}
          </p>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-2.5">
        <span
          className={`text-[11px] font-bold ${
            checked
              ? 'text-[var(--app-success-text)]'
              : 'text-[var(--app-text-muted)]'
          }`}
        >
          {stateLabel}
        </span>
        <button
          id={id}
          type="button"
          role="switch"
          aria-checked={Boolean(checked)}
          aria-describedby={description ? `${id}-desc` : undefined}
          disabled={disabled}
          onClick={() => onChange(!checked)}
          className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border p-0.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-primary-accent)] disabled:opacity-50 ${
            checked
              ? 'border-[var(--app-primary)] bg-[var(--app-primary)]'
              : 'border-[var(--app-border)] bg-[var(--app-border)]'
          }`}
        >
          <span
            aria-hidden="true"
            className={`inline-block h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
              checked ? 'translate-x-5' : 'translate-x-0'
            }`}
          />
        </button>
      </div>
    </div>
  );
}

export function FieldError({ id, message }) {
  if (!message) return null;
  return (
    <p
      id={id}
      className="mt-1.5 text-[11px] font-semibold text-[var(--app-danger-text)]"
    >
      {message}
    </p>
  );
}

export function SettingsErrorSummary({
  summaryRef,
  title,
  errors = {},
  fieldIdMap = {},
}) {
  const entries = Object.entries(errors).filter(([, msg]) => Boolean(msg));
  if (entries.length === 0) return null;

  const handleJump = (key) => {
    const domId = fieldIdMap[key];
    if (!domId) return;
    const target = document.getElementById(domId);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      target.focus();
    }
  };

  return (
    <div
      ref={summaryRef}
      role="alert"
      tabIndex={-1}
      aria-labelledby="settings-error-summary-title"
      className="mb-5 rounded-2xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] p-4 text-[var(--app-danger-text)] focus:outline-2 focus:outline-[var(--app-danger)]"
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle
          className="mt-0.5 h-4 w-4 shrink-0 text-[var(--app-danger-text)]"
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1">
          <h2 id="settings-error-summary-title" className="text-xs font-extrabold">
            {title}
          </h2>
          <ul className="mt-2 space-y-1">
            {entries.map(([key, message]) => {
              const hasTarget = Boolean(fieldIdMap[key]);
              return (
                <li key={key} className="text-xs">
                  {hasTarget ? (
                    <button
                      type="button"
                      onClick={() => handleJump(key)}
                      className="text-left font-semibold underline underline-offset-2 hover:opacity-80"
                    >
                      {message}
                    </button>
                  ) : (
                    <span className="font-semibold">{message}</span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
}
