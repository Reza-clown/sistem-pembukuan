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
              className="rounded-2xl border border-slate-200/90 bg-white p-4 dark:border-slate-800 dark:bg-[#151B28]"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-extrabold text-slate-900 dark:text-white">
                  {isId ? role.labelId : role.labelEn}
                </h3>
                <span className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-bold text-slate-700 tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  {activeCount} {isId ? 'akun aktif' : 'active'}
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {isId ? role.descId : role.descEn}
              </p>
            </div>
          );
        })}
      </div>

      {/* Role Matrix Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs dark:border-slate-800 dark:bg-[#151B28]">
        <div className="border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <h2
            id="role-matrix-heading"
            className="text-sm font-extrabold text-slate-900 dark:text-white"
          >
            {isId
              ? 'Matriks Izin Standar (6 Peran Sistem)'
              : 'Default Role Permission Matrix (6 Roles)'}
          </h2>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
            {isId
              ? 'Perubahan pada matriks berlaku sebagai izin standar untuk seluruh akun pada role terkait, kecuali akun yang memiliki override kustom.'
              : 'Matrix changes apply as defaults for users on each role unless customized per user.'}
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50 text-xs font-bold text-slate-700 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-200">
                <th
                  scope="col"
                  className="sticky left-0 z-10 bg-slate-50 py-3.5 pl-5 pr-3 dark:bg-[#111622]"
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
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {PERMISSION_CAPABILITIES.map((cap) => (
                <tr
                  key={cap.id}
                  className="hover:bg-slate-50/70 dark:hover:bg-slate-900/30"
                >
                  <th
                    scope="row"
                    className="sticky left-0 z-10 bg-white py-3 pl-5 pr-3 text-left font-normal dark:bg-[#151B28]"
                  >
                    <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      {isId ? cap.labelId : cap.labelEn}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">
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
                          className="inline-flex h-11 w-11 items-center justify-center rounded-xl transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-[#C24615] disabled:opacity-80 dark:hover:bg-slate-800"
                        >
                          <span
                            aria-hidden="true"
                            className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border transition-colors ${
                              enabled
                                ? isLockedCore
                                  ? 'border-[#C24615]/70 bg-[#C24615]/85 text-white'
                                  : 'border-[#C24615] bg-[#C24615] text-white'
                                : 'border-slate-300 bg-slate-50 text-transparent dark:border-slate-700 dark:bg-slate-800'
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
