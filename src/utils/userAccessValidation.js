import { PERMISSION_ROLES } from '../constants/staffData';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function evaluatePasswordStrength(password = '') {
  const raw = String(password ?? '');
  const checks = {
    minLength: raw.length >= 8,
    maxLength: raw.length <= 72,
    hasLetter: /[A-Za-z]/.test(raw),
    hasNumber: /\d/.test(raw),
    hasUpperOrSymbol: /[A-Z]|[^A-Za-z0-9]/.test(raw),
  };

  if (raw.length === 0) {
    return { score: 0, level: 'empty', checks };
  }

  let score = 0;
  if (checks.minLength) score += 1;
  if (checks.hasLetter) score += 1;
  if (checks.hasNumber) score += 1;
  if (checks.hasUpperOrSymbol || raw.length >= 12) score += 1;

  if (!checks.minLength || !checks.hasLetter || !checks.hasNumber || !checks.maxLength) {
    return { score: Math.min(2, score), level: 'weak', checks };
  }

  if (score >= 4) {
    return { score: 4, level: 'strong', checks };
  }

  return { score: 3, level: 'fair', checks };
}

export function validatePasswordChange(
  { newPassword = '', confirmPassword = '' } = {},
  lang = 'ID',
) {
  const isId = lang === 'ID';
  const errors = {};
  const rawPassword = String(newPassword ?? '');
  const rawConfirm = String(confirmPassword ?? '');
  const strength = evaluatePasswordStrength(rawPassword);

  if (!rawPassword || rawPassword.trim().length === 0) {
    errors.newPassword = isId
      ? 'Password baru wajib diisi dan tidak boleh hanya spasi.'
      : 'New password is required and cannot be whitespace only.';
  } else if (!strength.checks.minLength || !strength.checks.maxLength) {
    errors.newPassword = isId
      ? 'Password harus terdiri dari 8 hingga 72 karakter.'
      : 'Password must be between 8 and 72 characters.';
  } else if (!strength.checks.hasLetter || !strength.checks.hasNumber) {
    errors.newPassword = isId
      ? 'Password wajib mengandung kombinasi huruf dan angka.'
      : 'Password must include both letters and numbers.';
  }

  if (!rawConfirm) {
    errors.confirmPassword = isId
      ? 'Konfirmasi password wajib diisi.'
      : 'Password confirmation is required.';
  } else if (rawConfirm !== rawPassword) {
    errors.confirmPassword = isId
      ? 'Konfirmasi password tidak cocok dengan password baru.'
      : 'Password confirmation does not match the new password.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    strength,
  };
}

export function validateBasicUserInfo(
  payload = {},
  existingUsers = [],
  editingUserId = null,
  lang = 'ID',
) {
  const isId = lang === 'ID';
  const errors = {};
  const cleanName = String(payload.name ?? '').trim();
  const cleanEmail = String(payload.email ?? '').trim().toLowerCase();
  const cleanPhone = String(payload.phone ?? '').trim();
  const cleanPosition = String(payload.position ?? '').trim();
  const status = payload.status === 'inactive' ? 'inactive' : 'active';

  if (cleanName.length < 2 || cleanName.length > 80) {
    errors.name = isId
      ? 'Nama lengkap pengguna wajib diisi antara 2 hingga 80 karakter.'
      : 'Full name must be between 2 and 80 characters.';
  }

  if (!cleanEmail) {
    errors.email = isId
      ? 'Email akun pengguna wajib diisi.'
      : 'User account email is required.';
  } else if (!EMAIL_PATTERN.test(cleanEmail)) {
    errors.email = isId
      ? 'Format email login tidak valid (contoh: nama@pumpkinutfood.id).'
      : 'Invalid email format (e.g. name@pumpkinutfood.id).';
  } else {
    const dupEmail = existingUsers.some(
      (item) =>
        item.id !== editingUserId &&
        String(item.email || '').trim().toLowerCase() === cleanEmail,
    );
    if (dupEmail) {
      errors.email = isId
        ? 'Email tersebut sudah terdaftar pada akun pengguna lain.'
        : 'This email is already registered to another user account.';
    }
  }

  if (cleanPhone) {
    const digitsOnly = cleanPhone.replace(/\D/g, '');
    if (digitsOnly.length < 9 || digitsOnly.length > 15) {
      errors.phone = isId
        ? 'Nomor telepon harus berisi 9 hingga 15 digit angka.'
        : 'Phone number must contain 9 to 15 digits.';
    } else {
      const dupPhone = existingUsers.some(
        (item) =>
          item.id !== editingUserId &&
          String(item.phone || '').replace(/\D/g, '') === digitsOnly,
      );
      if (dupPhone) {
        errors.phone = isId
          ? 'Nomor telepon sudah digunakan pengguna lain.'
          : 'Phone number is already assigned to another user.';
      }
    }
  }

  if (cleanPosition.length < 2 || cleanPosition.length > 80) {
    errors.position = isId
      ? 'Jabatan atau posisi tugas wajib diisi antara 2 hingga 80 karakter.'
      : 'Job position must be between 2 and 80 characters.';
  }

  const targetUser = editingUserId
    ? existingUsers.find((item) => item.id === editingUserId)
    : null;
  if (status === 'inactive' && targetUser?.role === 'owner') {
    errors.status = isId
      ? 'Akun Owner utama tidak dapat dinonaktifkan untuk menjaga kontrol sistem.'
      : 'Primary Owner account cannot be deactivated.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateNewUserAccount(
  payload = {},
  existingUsers = [],
  lang = 'ID',
) {
  const isId = lang === 'ID';
  const basicCheck = validateBasicUserInfo(payload, existingUsers, null, lang);
  const passwordCheck = validatePasswordChange(
    {
      newPassword: payload.newPassword ?? '',
      confirmPassword: payload.confirmPassword ?? '',
    },
    lang,
  );

  const errors = {
    ...basicCheck.errors,
    ...passwordCheck.errors,
  };

  const validRole = PERMISSION_ROLES.some((r) => r.id === payload.permissionRole);
  if (!validRole) {
    errors.permissionRole = isId
      ? 'Pilih role akses sistem yang valid.'
      : 'Select a valid system access role.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    strength: passwordCheck.strength,
  };
}
