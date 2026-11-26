import React from 'react';
import { Clock, Copy, RotateCcw, Store } from 'lucide-react';
import {
  BUSINESS_CATEGORY_OPTIONS,
  OPERATIONAL_STATUS_OPTIONS,
  TIMEZONE_OPTIONS,
  WEEKDAY_KEYS,
} from '../../constants/outletSettingsData';
import { calculateShiftDurationHours } from '../../utils/dateFormatter';
import {
  FieldError,
  SettingsAccordion,
  SettingsSectionCard,
  SettingsToggleSwitch,
} from './SettingsPrimitives';

export default function OutletProfileSection({
  profile,
  operatingHours,
  errors = {},
  onChangeProfile,
  onChangeHours,
  onBlurValidate,
  lang,
}) {
  const isId = lang === 'ID';

  const handleCopyMonday = (targetDays) => {
    const mon = operatingHours.mon || {
      enabled: true,
      openTime: '07:00',
      closeTime: '22:00',
    };
    const next = { ...operatingHours };
    for (const dayKey of targetDays) {
      next[dayKey] = { ...mon };
    }
    onChangeHours(next);
  };

  const handleApplyStandardPreset = () => {
    const next = {};
    for (const day of WEEKDAY_KEYS) {
      next[day.key] = {
        enabled: true,
        openTime: '07:00',
        closeTime: '22:00',
      };
    }
    onChangeHours(next);
  };

  const inputBaseClass = (hasError) =>
    `h-11 w-full rounded-xl border bg-[var(--app-input-bg)] px-3.5 text-sm font-semibold text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] transition-colors focus:outline-none focus:ring-2 ${
      hasError
        ? 'border-[var(--app-danger-border)] focus:border-[var(--app-danger)] focus:ring-[var(--app-danger)]/20'
        : 'border-[var(--app-border)] focus:border-[var(--app-primary)] focus:ring-[var(--app-primary)]/15'
    }`;

  return (
    <div className="space-y-5">
      {/* Card 1: Store Identity & Operational Status */}
      <SettingsSectionCard
        id="settings-card-identity"
        icon={Store}
        title={isId ? 'Identitas Gerai' : 'Outlet Identity'}
      >
        <div className="space-y-5">
          {/* Compact Operational Status Selector */}
          <div>
            <p className="mb-2 text-xs font-bold text-[var(--app-text-secondary)]">
              {isId ? 'Status Layanan' : 'Service Status'}
            </p>
            <div
              role="radiogroup"
              aria-label={isId ? 'Pilih status operasional gerai' : 'Select outlet status'}
              className="grid grid-cols-1 gap-2.5 sm:grid-cols-3"
            >
              {OPERATIONAL_STATUS_OPTIONS.map((opt) => {
                const isSelected = profile.operationalStatus === opt.id;
                const dotTone =
                  opt.id === 'open'
                    ? 'bg-[var(--app-success)]'
                    : opt.id === 'preorder_only'
                      ? 'bg-[var(--app-warning)]'
                      : 'bg-[var(--app-danger)]';

                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => onChangeProfile({ operationalStatus: opt.id })}
                    className={`btn-press flex min-h-[44px] flex-col items-start rounded-xl border px-3.5 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-primary-accent)] ${
                      isSelected
                        ? 'border-[var(--app-primary-border)] bg-[var(--app-primary-light)]'
                        : 'border-[var(--app-border)] bg-[var(--app-surface-secondary)] hover:bg-[var(--app-card-bg)]'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-xs font-extrabold text-[var(--app-text-primary)]">
                        <span className={`h-2 w-2 rounded-full ${dotTone}`} aria-hidden="true" />
                        <span>{isId ? opt.labelId : opt.labelEn}</span>
                      </span>
                      {isSelected && (
                        <span className="rounded-md bg-[var(--app-primary)] px-1.5 py-0.5 text-[10px] font-bold text-white">
                          {isId ? 'Aktif' : 'Active'}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-[11px] text-[var(--app-text-muted)]">
                      {isId ? opt.descId : opt.descEn}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Core Primary Identity Inputs */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="settings-profile-name"
                className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
              >
                {isId ? 'Nama Resmi Gerai' : 'Legal Outlet Name'}{' '}
                <span className="text-[var(--app-danger-text)]">*</span>
              </label>
              <input
                id="settings-profile-name"
                type="text"
                value={profile.name}
                onChange={(e) => onChangeProfile({ name: e.target.value })}
                onBlur={onBlurValidate}
                aria-invalid={Boolean(errors.profileName)}
                aria-describedby={errors.profileName ? 'err-profile-name' : undefined}
                placeholder="Gerai Produksi Khas Cepu"
                className={inputBaseClass(Boolean(errors.profileName))}
              />
              <FieldError id="err-profile-name" message={errors.profileName} />
            </div>

            <div>
              <label
                htmlFor="settings-profile-display-name"
                className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
              >
                {isId ? 'Nama di Struk & Header' : 'Receipt & Header Name'}{' '}
                <span className="text-[var(--app-danger-text)]">*</span>
              </label>
              <input
                id="settings-profile-display-name"
                type="text"
                value={profile.displayName}
                onChange={(e) => onChangeProfile({ displayName: e.target.value })}
                onBlur={onBlurValidate}
                aria-invalid={Boolean(errors.profileDisplayName)}
                aria-describedby={errors.profileDisplayName ? 'err-profile-display-name' : undefined}
                placeholder="PumpkinutFood Khas Cepu"
                className={inputBaseClass(Boolean(errors.profileDisplayName))}
              />
              <FieldError id="err-profile-display-name" message={errors.profileDisplayName} />
            </div>

            <div>
              <label
                htmlFor="settings-profile-phone"
                className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
              >
                {isId ? 'Nomor WhatsApp / Telepon' : 'WhatsApp / Phone'}{' '}
                <span className="text-[var(--app-danger-text)]">*</span>
              </label>
              <input
                id="settings-profile-phone"
                type="tel"
                value={profile.phone}
                onChange={(e) => onChangeProfile({ phone: e.target.value })}
                onBlur={onBlurValidate}
                aria-invalid={Boolean(errors.profilePhone)}
                aria-describedby={errors.profilePhone ? 'err-profile-phone' : undefined}
                placeholder="0812-8899-2341"
                className={inputBaseClass(Boolean(errors.profilePhone))}
              />
              <FieldError id="err-profile-phone" message={errors.profilePhone} />
            </div>

            <div>
              <label
                htmlFor="settings-profile-category"
                className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
              >
                {isId ? 'Kategori Usaha' : 'Business Category'}
              </label>
              <select
                id="settings-profile-category"
                value={profile.category}
                onChange={(e) => onChangeProfile({ category: e.target.value })}
                className={inputBaseClass(false)}
              >
                {BUSINESS_CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {isId ? opt.labelId : opt.labelEn}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="settings-profile-address"
                className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
              >
                {isId ? 'Alamat Gerai' : 'Outlet Address'}{' '}
                <span className="text-[var(--app-danger-text)]">*</span>
              </label>
              <textarea
                id="settings-profile-address"
                rows={2}
                value={profile.address}
                onChange={(e) => onChangeProfile({ address: e.target.value })}
                onBlur={onBlurValidate}
                aria-invalid={Boolean(errors.profileAddress)}
                aria-describedby={errors.profileAddress ? 'err-profile-address' : undefined}
                placeholder="Jl. Giyanti 40, Kali Gagakan, Ngroto, Kec. Cepu, Kabupaten Blora, Jawa Tengah"
                className={`w-full rounded-xl border bg-[var(--app-input-bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] transition-colors focus:outline-none focus:ring-2 ${
                  errors.profileAddress
                    ? 'border-[var(--app-danger-border)] focus:border-[var(--app-danger)] focus:ring-[var(--app-danger)]/20'
                    : 'border-[var(--app-border)] focus:border-[var(--app-primary)] focus:ring-[var(--app-primary)]/15'
                }`}
              />
              <FieldError id="err-profile-address" message={errors.profileAddress} />
            </div>
          </div>

          {/* Secondary / Advanced Profile Details in Accordion */}
          <SettingsAccordion
            id="accordion-profile-extra"
            title={
              isId
                ? 'Detail Cabang, Sosial Media & Zona Waktu'
                : 'Branch Code, Social Media & Timezone'
            }
            hasError={Boolean(
              errors.profileCode || errors.profileEmail || errors.profilePostalCode,
            )}
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="settings-profile-code"
                  className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
                >
                  {isId ? 'Kode Gerai' : 'Outlet Code'}{' '}
                  <span className="text-[var(--app-danger-text)]">*</span>
                </label>
                <input
                  id="settings-profile-code"
                  type="text"
                  value={profile.code}
                  onChange={(e) => onChangeProfile({ code: e.target.value.toUpperCase() })}
                  onBlur={onBlurValidate}
                  aria-invalid={Boolean(errors.profileCode)}
                  aria-describedby={errors.profileCode ? 'err-profile-code' : undefined}
                  placeholder="CPU-01"
                  className={`${inputBaseClass(Boolean(errors.profileCode))} uppercase tabular-nums`}
                />
                <FieldError id="err-profile-code" message={errors.profileCode} />
              </div>

              <div>
                <label
                  htmlFor="settings-profile-timezone"
                  className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
                >
                  {isId ? 'Zona Waktu' : 'Timezone'}
                </label>
                <select
                  id="settings-profile-timezone"
                  value={profile.timezone}
                  onChange={(e) => onChangeProfile({ timezone: e.target.value })}
                  className={inputBaseClass(false)}
                >
                  {TIMEZONE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {isId ? opt.labelId : opt.labelEn}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="settings-profile-email"
                  className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
                >
                  {isId ? 'Email Gerai' : 'Outlet Email'}
                </label>
                <input
                  id="settings-profile-email"
                  type="email"
                  value={profile.email}
                  onChange={(e) => onChangeProfile({ email: e.target.value })}
                  onBlur={onBlurValidate}
                  aria-invalid={Boolean(errors.profileEmail)}
                  aria-describedby={errors.profileEmail ? 'err-profile-email' : undefined}
                  placeholder="kasir.cepu@pumpkinutfood.id"
                  className={inputBaseClass(Boolean(errors.profileEmail))}
                />
                <FieldError id="err-profile-email" message={errors.profileEmail} />
              </div>

              <div>
                <label
                  htmlFor="settings-profile-instagram"
                  className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
                >
                  {isId ? 'Instagram' : 'Instagram'}
                </label>
                <input
                  id="settings-profile-instagram"
                  type="text"
                  value={profile.instagram}
                  onChange={(e) => onChangeProfile({ instagram: e.target.value })}
                  placeholder="@pumpkinutfood.cepu"
                  className={inputBaseClass(false)}
                />
              </div>

              <div>
                <label
                  htmlFor="settings-profile-city"
                  className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
                >
                  {isId ? 'Kota / Kabupaten' : 'City / Regency'}
                </label>
                <input
                  id="settings-profile-city"
                  type="text"
                  value={profile.city}
                  onChange={(e) => onChangeProfile({ city: e.target.value })}
                  placeholder="Kabupaten Blora"
                  className={inputBaseClass(false)}
                />
              </div>

              <div>
                <label
                  htmlFor="settings-profile-postal"
                  className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
                >
                  {isId ? 'Kode Pos' : 'Postal Code'}
                </label>
                <input
                  id="settings-profile-postal"
                  type="text"
                  inputMode="numeric"
                  maxLength={5}
                  value={profile.postalCode}
                  onChange={(e) =>
                    onChangeProfile({ postalCode: e.target.value.replace(/\D/g, '') })
                  }
                  onBlur={onBlurValidate}
                  aria-invalid={Boolean(errors.profilePostalCode)}
                  aria-describedby={errors.profilePostalCode ? 'err-profile-postal' : undefined}
                  placeholder="58315"
                  className={`${inputBaseClass(Boolean(errors.profilePostalCode))} tabular-nums`}
                />
                <FieldError id="err-profile-postal" message={errors.profilePostalCode} />
              </div>
            </div>
          </SettingsAccordion>
        </div>
      </SettingsSectionCard>

      {/* Card 2: Weekly Operating Schedule */}
      <SettingsSectionCard
        id="settings-card-hours"
        icon={Clock}
        title={isId ? 'Jam Operasional' : 'Operating Hours'}
        rightAction={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleApplyStandardPreset}
              className="btn-press inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 py-1.5 text-xs font-bold text-[var(--app-text-secondary)] transition-colors hover:bg-[var(--app-surface-secondary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>07:00 – 22:00</span>
            </button>
            <button
              type="button"
              onClick={() => handleCopyMonday(['tue', 'wed', 'thu', 'fri'])}
              className="btn-press inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3 py-1.5 text-xs font-bold text-[var(--app-text-secondary)] transition-colors hover:bg-[var(--app-card-bg)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isId ? 'Sen–Jum' : 'Mon–Fri'}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                handleCopyMonday(['tue', 'wed', 'thu', 'fri', 'sat', 'sun'])
              }
              className="btn-press inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[var(--app-primary-border)] bg-[var(--app-primary-light)] px-3 py-1.5 text-xs font-bold text-[var(--app-primary-accent)] transition-colors hover:opacity-90 focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
            >
              <span>{isId ? 'Samakan Semua' : 'Apply All'}</span>
            </button>
          </div>
        }
      >
        <div className="divide-y divide-[var(--app-divider)] overflow-hidden rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)]">
          {WEEKDAY_KEYS.map((day) => {
            const slot = operatingHours[day.key] || {
              enabled: true,
              openTime: '07:00',
              closeTime: '22:00',
            };
            const errKey = `hours_${day.key}`;
            const durationHrs = slot.enabled
              ? calculateShiftDurationHours(slot.openTime, slot.closeTime, 0)
              : 0;

            return (
              <div
                key={day.key}
                className={`px-3.5 py-2.5 transition-colors ${
                  slot.enabled ? 'bg-[var(--app-card-bg)]' : 'bg-[var(--app-surface-secondary)] opacity-80'
                }`}
              >
                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center justify-between gap-3 sm:w-44">
                    <span className="text-xs font-bold text-[var(--app-text-primary)]">
                      {isId ? day.labelId : day.labelEn}
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={Boolean(slot.enabled)}
                      aria-label={
                        isId
                          ? `Status buka hari ${day.labelId}`
                          : `${day.labelEn} open status`
                      }
                      onClick={() =>
                        onChangeHours({
                          ...operatingHours,
                          [day.key]: { ...slot, enabled: !slot.enabled },
                        })
                      }
                      className={`inline-flex min-h-[30px] min-w-[62px] items-center justify-center rounded-lg border px-2.5 text-[11px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] ${
                        slot.enabled
                          ? 'border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]'
                          : 'border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-muted)]'
                      }`}
                    >
                      {slot.enabled
                        ? isId
                          ? 'Buka'
                          : 'Open'
                        : isId
                          ? 'Libur'
                          : 'Closed'}
                    </button>
                  </div>

                  {slot.enabled ? (
                    <div className="flex flex-wrap items-center gap-2 sm:flex-1 sm:justify-end">
                      <label htmlFor={`settings-hours-${day.key}-open`} className="sr-only">
                        {isId ? `Jam buka ${day.labelId}` : `${day.labelEn} open time`}
                      </label>
                      <input
                        id={`settings-hours-${day.key}-open`}
                        type="time"
                        value={slot.openTime}
                        onChange={(e) =>
                          onChangeHours({
                            ...operatingHours,
                            [day.key]: { ...slot, openTime: e.target.value },
                          })
                        }
                        onBlur={onBlurValidate}
                        className="h-9 rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-2.5 text-xs font-bold text-[var(--app-text-primary)] tabular-nums focus:border-[var(--app-primary)] focus:outline-none"
                      />
                      <span className="text-xs font-semibold text-[var(--app-text-muted)]">
                        –
                      </span>
                      <label htmlFor={`settings-hours-${day.key}-close`} className="sr-only">
                        {isId ? `Jam tutup ${day.labelId}` : `${day.labelEn} close time`}
                      </label>
                      <input
                        id={`settings-hours-${day.key}-close`}
                        type="time"
                        value={slot.closeTime}
                        onChange={(e) =>
                          onChangeHours({
                            ...operatingHours,
                            [day.key]: { ...slot, closeTime: e.target.value },
                          })
                        }
                        onBlur={onBlurValidate}
                        className="h-9 rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-2.5 text-xs font-bold text-[var(--app-text-primary)] tabular-nums focus:border-[var(--app-primary)] focus:outline-none"
                      />

                      <span className="min-w-[54px] text-right text-[11px] font-semibold text-[var(--app-text-muted)] tabular-nums">
                        {durationHrs} {isId ? 'jam' : 'hrs'}
                      </span>
                    </div>
                  ) : (
                    <p className="text-xs font-medium text-[var(--app-text-muted)] sm:text-right">
                      {isId ? 'Tutup' : 'Closed'}
                    </p>
                  )}
                </div>
                <FieldError id={`err-${errKey}`} message={errors[errKey]} />
              </div>
            );
          })}
        </div>

        <div className="mt-4">
          <SettingsToggleSwitch
            id="settings-hours-weekend-helper"
            label={
              isId
                ? 'Tampilkan status buka gerai di header'
                : 'Show live open status in header'
            }
            checked={profile.operationalStatus === 'open'}
            onChange={(nextOpen) =>
              onChangeProfile({ operationalStatus: nextOpen ? 'open' : 'preorder_only' })
            }
          />
        </div>
      </SettingsSectionCard>
    </div>
  );
}
