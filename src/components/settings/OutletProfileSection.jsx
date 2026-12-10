import React from 'react';
import { Store } from 'lucide-react';
import { FieldError, SettingsSectionCard } from './SettingsPrimitives';

export default function OutletProfileSection({
  profile,
  errors = {},
  onChangeProfile,
  onBlurValidate,
  lang,
}) {
  const isId = lang === 'ID';

  const inputBaseClass = (hasError) =>
    `h-11 w-full rounded-xl border bg-[var(--app-input-bg)] px-3.5 text-sm font-semibold text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] transition-colors focus:outline-none focus:ring-2 ${
      hasError
        ? 'border-[var(--app-danger-border)] focus:border-[var(--app-danger)] focus:ring-[var(--app-danger)]/20'
        : 'border-[var(--app-border)] focus:border-[var(--app-primary)] focus:ring-[var(--app-primary)]/15'
    }`;

  return (
    <SettingsSectionCard
      id="settings-card-identity"
      icon={Store}
      title={isId ? 'Identitas Toko' : 'Store Identity'}
      subtitle={
        isId
          ? 'Informasi ini tampil pada header aplikasi dan struk transaksi.'
          : 'This information appears in the app header and transaction receipts.'
      }
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="settings-profile-name"
            className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
          >
            {isId ? 'Nama Toko' : 'Store Name'}{' '}
            <span className="text-[var(--app-danger)]">*</span>
          </label>
          <input
            id="settings-profile-name"
            type="text"
            value={profile.name || profile.displayName || ''}
            onChange={(e) => {
              const nextName = e.target.value;
              onChangeProfile({
                name: nextName,
                displayName: nextName,
              });
            }}
            onBlur={onBlurValidate}
            placeholder="PumpkinutFood Khas Cepu"
            aria-invalid={Boolean(errors.profileName)}
            className={inputBaseClass(Boolean(errors.profileName))}
          />
          <FieldError id="err-profile-name" message={errors.profileName} />
        </div>

        <div>
          <label
            htmlFor="settings-profile-phone"
            className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
          >
            {isId ? 'Nomor WhatsApp / Telepon' : 'WhatsApp / Phone Number'}{' '}
            <span className="text-[var(--app-danger)]">*</span>
          </label>
          <input
            id="settings-profile-phone"
            type="tel"
            value={profile.phone || ''}
            onChange={(e) => onChangeProfile({ phone: e.target.value })}
            onBlur={onBlurValidate}
            placeholder="0812-8899-2341"
            aria-invalid={Boolean(errors.profilePhone)}
            className={inputBaseClass(Boolean(errors.profilePhone))}
          />
          <FieldError id="err-profile-phone" message={errors.profilePhone} />
        </div>

        <div>
          <label
            htmlFor="settings-profile-instagram"
            className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
          >
            {isId ? 'Instagram (Opsional)' : 'Instagram (Optional)'}
          </label>
          <input
            id="settings-profile-instagram"
            type="text"
            value={profile.instagram || ''}
            onChange={(e) => onChangeProfile({ instagram: e.target.value })}
            placeholder="@pumpkinutfood.cepu"
            className={inputBaseClass(false)}
          />
        </div>

        <div>
          <label
            htmlFor="settings-profile-opening-hours"
            className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
          >
            {isId ? 'Jam Buka (Opsional)' : 'Opening Hours (Optional)'}
          </label>
          <input
            id="settings-profile-opening-hours"
            type="text"
            value={profile.openingHoursText || ''}
            onChange={(e) => onChangeProfile({ openingHoursText: e.target.value })}
            placeholder={
              isId
                ? 'Misal: Setiap hari, 07:00 - 22:00 WIB'
                : 'e.g. Daily, 07:00 - 22:00 WIB'
            }
            className={inputBaseClass(false)}
          />
        </div>

        <div className="sm:col-span-2">
          <label
            htmlFor="settings-profile-address"
            className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
          >
            {isId ? 'Alamat Toko' : 'Store Address'}{' '}
            <span className="text-[var(--app-danger)]">*</span>
          </label>
          <textarea
            id="settings-profile-address"
            rows={3}
            value={profile.address || ''}
            onChange={(e) => onChangeProfile({ address: e.target.value })}
            onBlur={onBlurValidate}
            placeholder={
              isId
                ? 'Jl. Giyanti 40, Kali Gagakan, Ngroto, Kec. Cepu, Kabupaten Blora, Jawa Tengah'
                : 'Full store address displayed on transaction receipts'
            }
            aria-invalid={Boolean(errors.profileAddress)}
            className={`w-full rounded-xl border bg-[var(--app-input-bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] transition-colors focus:outline-none focus:ring-2 ${
              errors.profileAddress
                ? 'border-[var(--app-danger-border)] focus:border-[var(--app-danger)] focus:ring-[var(--app-danger)]/20'
                : 'border-[var(--app-border)] focus:border-[var(--app-primary)] focus:ring-[var(--app-primary)]/15'
            }`}
          />
          <FieldError id="err-profile-address" message={errors.profileAddress} />
        </div>
      </div>
    </SettingsSectionCard>
  );
}
