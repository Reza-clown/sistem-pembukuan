import React from 'react';
import { Check, Lock } from 'lucide-react';
import {
  PERMISSION_CAPABILITIES,
  PERMISSION_ROLES,
} from '../../constants/staffData';
import { resolvePermissionRoleForStaff } from '../../services/permissionService';

export default function RoleMatrixSection({
  roleMatrix,
  staffList,
  onToggleRoleCapability,
  busyKey = null,
  lang,
}) {
  const isId = lang === 'ID';

  const userCountsByRole = PERMISSION_ROLES.reduce((acc, role) => {
    acc[role.id] = staffList.filter(
      (member) =>
        member.status !== 'inactive' &&
        resolvePermissionRoleForStaff(member) === role.id,
    ).length;
    return acc;
  }, {});

  return (
    <section
      aria-labelledby="role-matrix-heading"
      className="space-y-4"
    >
      {/* 6-Role Summary Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {PERMISSION_ROLES.map((role) => {
          const activeCount = userCountsByRole[role.id] || 0;
          return (
            <div
              key={role.id}
              className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-extrabold text-[var(--app-text-primary)]">
                  {isId ? role.labelId : role.labelEn}
                </h3>
                <span className="rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-2 py-0.5 text-[11px] font-bold text-[var(--app-text-secondary)] tabular-nums">
                  {activeCount} {isId ? 'akun aktif' : 'active'}
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--app-text-secondary)]">
                {isId ? role.descId : role.descEn}
              </p>
            </div>
          );
        })}
      </div>

      {/* Role Matrix Table */}
      <div className="overflow-hidden rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] shadow-xs">
        <div className="border-b border-[var(--app-divider)] px-5 py-4">
          <h2
            id="role-matrix-heading"
            className="text-sm font-extrabold text-[var(--app-text-primary)]"
          >
            {isId
              ? 'Matriks Izin Standar (6 Peran Sistem)'
              : 'Default Role Permission Matrix (6 Roles)'}
          </h2>
          <p className="mt-0.5 text-xs text-[var(--app-text-secondary)]">
            {isId
              ? 'Perubahan pada matriks berlaku sebagai izin standar untuk seluruh akun pada role terkait, kecuali akun yang memiliki override kustom.'
              : 'Matrix changes apply as defaults for users on each role unless customized per user.'}
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-left">
            <thead>
              <tr className="border-b border-[var(--app-divider)] bg-[var(--app-surface-secondary)] text-xs font-bold text-[var(--app-text-secondary)]">
                <th
                  scope="col"
                  className="sticky left-0 z-10 bg-[var(--app-surface-secondary)] py-3.5 pl-5 pr-3"
                >
                  {isId ? 'Kemampuan Akses' : 'Access Capability'}
                </th>
                {PERMISSION_ROLES.map((role) => (
                  <th key={role.id} scope="col" className="px-2.5 py-3.5 text-center">
                    {isId ? role.labelId : role.labelEn}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--app-divider)]">
              {PERMISSION_CAPABILITIES.map((cap) => (
                <tr
                  key={cap.id}
                  className="hover:bg-[var(--app-surface-secondary)]/70"
                >
                  <th
                    scope="row"
                    className="sticky left-0 z-10 bg-[var(--app-card-bg)] py-3 pl-5 pr-3 text-left font-normal"
                  >
                    <p className="text-xs font-bold text-[var(--app-text-primary)]">
                      {isId ? cap.labelId : cap.labelEn}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[var(--app-text-muted)]">
                      {isId ? cap.descId : cap.descEn}
                    </p>
                  </th>
                  {PERMISSION_ROLES.map((role) => {
                    const enabled = Boolean(roleMatrix[role.id]?.[cap.id]);
                    const isLockedCore =
                      role.id === 'owner' &&
                      (cap.id === 'view' || cap.id === 'staff_management');
                    const cellKey = `${role.id}:${cap.id}`;
                    const isBusy = busyKey === cellKey;

                    return (
                      <td
                        key={`${role.id}-${cap.id}`}
                        className="px-2.5 py-2 text-center align-middle"
                      >
                        <button
                          type="button"
                          role="switch"
                          aria-checked={enabled}
                          disabled={isLockedCore || isBusy}
                          aria-label={`${isId ? role.labelId : role.labelEn}: ${
                            isId ? cap.labelId : cap.labelEn
                          }${
                            isLockedCore
                              ? isId
                                ? ' (terkunci untuk Owner)'
                                : ' (locked for Owner)'
                              : ''
                          }`}
                          title={
                            isLockedCore
                              ? isId
                                ? 'Izin utama Owner tidak dapat dicabut'
                                : 'Core Owner permission cannot be revoked'
                              : undefined
                          }
                          onClick={() => onToggleRoleCapability(role.id, cap.id)}
                          className="inline-flex h-11 w-11 items-center justify-center rounded-xl transition-colors hover:bg-[var(--app-surface-secondary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] disabled:opacity-80"
                        >
                          <span
                            aria-hidden="true"
                            className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border transition-colors ${
                              enabled
                                ? isLockedCore
                                  ? 'border-[var(--app-primary)]/70 bg-[var(--app-primary)]/85 text-white'
                                  : 'border-[var(--app-primary)] bg-[var(--app-primary)] text-white'
                                : 'border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-transparent'
                            }`}
                          >
                            {isLockedCore ? (
                              <Lock className="h-3.5 w-3.5" />
                            ) : (
                              <Check className="h-3.5 w-3.5" />
                            )}
                          </span>
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
