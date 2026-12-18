const DEVELOPER_JARGON_REGEX =
  /\b(supabase|smtp|confirm email|dashboard supabase|jwt|rls|rpc|postgrest|postgres|postgresql|pgrst|42501|bucket|backend|endpoint|token|payload|schema|sql|sqlstate|row-level security|constraint|relation|column|function|null value|stack|http \d{3}|status \d{3}|internal server error|bad request|not found|failed to|cannot |unable to |invalid |unexpected |exception|undefined|fetch|networkerror|aborterror)\b/i;

const ENGLISH_SENTENCE_REGEX =
  /\b(the |this |that |with |from |into |must |please |error |your |account |password |email |already |disabled)\b/i;

export const FRIENDLY_MESSAGES = {
  ID: {
    emailNotConfirmed:
      'Akun Anda belum aktif. Silakan cek kotak masuk email (termasuk folder Spam) untuk verifikasi, atau hubungi pemilik toko untuk mengaktifkan akun.',
    invalidCredentials:
      'Email atau kata sandi belum sesuai. Silakan periksa kembali lalu coba lagi.',
    emailInvalid:
      'Alamat email belum valid. Gunakan email aktif (untuk Gmail, minimal 6 karakter sebelum @gmail.com).',
    emailNotAuthorized:
      'Email verifikasi belum dapat dikirim saat ini. Silakan hubungi admin toko untuk bantuan aktivasi akun.',
    rateLimited:
      'Terlalu banyak permintaan dalam waktu singkat. Mohon tunggu beberapa menit lalu coba lagi.',
    userAlreadyExists:
      'Email ini sudah terdaftar. Silakan masuk melalui halaman Login.',
    signupDisabled:
      'Pendaftaran akun baru sedang ditutup sementara. Silakan hubungi pemilik toko.',
    weakPassword:
      'Kata sandi masih terlalu lemah. Gunakan minimal 6–8 karakter kombinasi huruf dan angka.',
    sessionExpired:
      'Sesi Anda telah berakhir. Silakan masuk kembali untuk melanjutkan.',
    permissionDenied:
      'Akses tidak tersedia untuk akun ini. Hubungi pemilik toko jika memerlukan izin tambahan.',
    networkError:
      'Koneksi sedang bermasalah. Pastikan internet aktif lalu coba lagi.',
    runtimeError:
      'Terjadi kendala pada aplikasi saat memproses data. Muat ulang halaman lalu coba lagi.',
    duplicateRecord: 'Data dengan kode atau nomor tersebut sudah tercatat.',
    foreignKeyError:
      'Data tidak dapat diproses karena masih terhubung dengan catatan lain.',
    validationMismatch:
      'Data yang dimasukkan belum sesuai. Periksa kembali isian Anda lalu coba lagi.',
    insufficientStock:
      'Stok produk tidak mencukupi untuk menyelesaikan transaksi ini.',
    configMissing:
      'Layanan sistem sedang dalam konfigurasi. Hubungi admin toko untuk bantuan.',
    genericFallback:
      'Terjadi kendala saat memproses permintaan. Silakan coba beberapa saat lagi atau hubungi admin toko.',
  },
  EN: {
    emailNotConfirmed:
      'Your account is not active yet. Please check your email inbox (including Spam) to verify, or contact the store owner to activate your account.',
    invalidCredentials:
      'Email or password does not match. Please double-check and try again.',
    emailInvalid:
      'Email address is invalid. Please use an active email (for Gmail, at least 6 characters before @gmail.com).',
    emailNotAuthorized:
      'Verification email cannot be sent right now. Please contact the store admin for account activation help.',
    rateLimited:
      'Too many requests in a short time. Please wait a few minutes and try again.',
    userAlreadyExists:
      'This email is already registered. Please sign in from the Login page.',
    signupDisabled:
      'New account registration is temporarily closed. Please contact the store owner.',
    weakPassword:
      'Password is too weak. Use at least 6–8 characters combining letters and numbers.',
    sessionExpired:
      'Your session has expired. Please sign in again to continue.',
    permissionDenied:
      'Access is not available for this account. Contact the store owner if you need additional permission.',
    networkError:
      'Connection issue. Please make sure your internet is active and try again.',
    runtimeError:
      'The app encountered an issue while processing data. Please reload the page and try again.',
    duplicateRecord: 'A record with that code or number already exists.',
    foreignKeyError:
      'This item cannot be processed because it is still linked to existing records.',
    validationMismatch:
      'Submitted data does not match the required format. Please review your input and try again.',
    insufficientStock:
      'Insufficient product stock to complete this transaction.',
    configMissing:
      'System connection is being configured. Please contact the store admin for assistance.',
    genericFallback:
      'Something went wrong while processing your request. Please try again in a moment or contact the store admin.',
  },
};

function unwrapError(error) {
  if (!error || typeof error !== 'object') {
    return {
      isJsRuntimeError: false,
      code: '',
      status: 0,
      rawName: '',
      rawMessage: typeof error === 'string' ? error.trim() : '',
      rawDetails: '',
    };
  }
  const source = error.cause && typeof error.cause === 'object' ? error.cause : error;
  const status = Number(error?.status ?? error?.statusCode ?? source?.status ?? 0);
  const code = String(error?.code || source?.code || '').trim();
  const rawName = String(error?.name || source?.name || '').trim();
  const rawMessage = String(
    error?.message || error?.error_description || source?.message || '',
  ).trim();
  const rawDetails = String(error?.details || source?.details || '').trim();
  const isJsRuntimeError =
    error instanceof TypeError ||
    error instanceof ReferenceError ||
    error instanceof SyntaxError ||
    error instanceof RangeError;

  return { isJsRuntimeError, code, status, rawName, rawMessage, rawDetails };
}

function sanitizeFriendlyText(rawMessage, fallback) {
  if (!rawMessage) return fallback;
  const looksTechnical =
    DEVELOPER_JARGON_REGEX.test(rawMessage) ||
    (ENGLISH_SENTENCE_REGEX.test(rawMessage) &&
      !/\b(yang|tidak|gagal|silakan|berhasil|harus|wajib|pilih|stok|pelanggan|transaksi|kata sandi|akun|toko)\b/i.test(
        rawMessage,
      ));

  if (!looksTechnical && rawMessage.length <= 260) {
    return rawMessage;
  }
  return fallback;
}

/**
 * Maps authentication errors cleanly to user-friendly Indonesian & English copy,
 * keeping developer terms completely hidden from end users.
 */
export function mapAuthErrorMessage(error) {
  const idCopy = FRIENDLY_MESSAGES.ID;
  const enCopy = FRIENDLY_MESSAGES.EN;
  const { code, status, rawName, rawMessage, rawDetails } = unwrapError(error);
  const codeLower = code.toLowerCase();
  const combined = `${codeLower} ${rawMessage} ${rawDetails}`.toLowerCase();

  if (
    codeLower === 'email_not_confirmed' ||
    combined.includes('email not confirmed')
  ) {
    return {
      code: 'email_not_confirmed',
      isSoftNotice: true,
      canResendVerification: true,
      messageId: idCopy.emailNotConfirmed,
      messageEn: enCopy.emailNotConfirmed,
    };
  }

  if (
    codeLower === 'invalid_credentials' ||
    combined.includes('invalid login credentials') ||
    combined.includes('invalid_credentials')
  ) {
    return {
      code: 'invalid_credentials',
      isSoftNotice: false,
      canResendVerification: false,
      messageId: idCopy.invalidCredentials,
      messageEn: enCopy.invalidCredentials,
    };
  }

  if (
    codeLower === 'email_address_invalid' ||
    codeLower === 'invalid_email' ||
    /email address .* is invalid|unable to validate email address/i.test(combined)
  ) {
    return {
      code: 'email_address_invalid',
      isSoftNotice: false,
      canResendVerification: false,
      messageId: idCopy.emailInvalid,
      messageEn: enCopy.emailInvalid,
    };
  }

  if (
    codeLower === 'email_address_not_authorized' ||
    combined.includes('email address not authorized') ||
    combined.includes('error sending confirmation') ||
    combined.includes('error sending email') ||
    combined.includes('error sending mail') ||
    combined.includes('smtp') ||
    combined.includes('mailer')
  ) {
    return {
      code: 'email_address_not_authorized',
      isSoftNotice: false,
      canResendVerification: false,
      messageId: idCopy.emailNotAuthorized,
      messageEn: enCopy.emailNotAuthorized,
    };
  }

  if (
    status === 429 ||
    code === '429' ||
    codeLower === 'over_email_send_rate_limit' ||
    codeLower === 'over_request_rate_limit' ||
    combined.includes('rate limit') ||
    combined.includes('too many requests')
  ) {
    return {
      code: 'rate_limited',
      isSoftNotice: false,
      canResendVerification: false,
      messageId: idCopy.rateLimited,
      messageEn: enCopy.rateLimited,
    };
  }

  if (
    codeLower === 'user_already_exists' ||
    codeLower === 'email_exists' ||
    combined.includes('user already registered') ||
    combined.includes('already been registered') ||
    combined.includes('email already exists')
  ) {
    return {
      code: 'user_already_exists',
      isSoftNotice: false,
      canResendVerification: false,
      messageId: idCopy.userAlreadyExists,
      messageEn: enCopy.userAlreadyExists,
    };
  }

  if (
    codeLower === 'signup_disabled' ||
    codeLower === 'email_provider_disabled' ||
    combined.includes('signups not allowed') ||
    combined.includes('signup is disabled')
  ) {
    return {
      code: 'signup_disabled',
      isSoftNotice: false,
      canResendVerification: false,
      messageId: idCopy.signupDisabled,
      messageEn: enCopy.signupDisabled,
    };
  }

  if (
    codeLower === 'weak_password' ||
    combined.includes('password should be at least') ||
    combined.includes('weak password')
  ) {
    return {
      code: 'weak_password',
      isSoftNotice: false,
      canResendVerification: false,
      messageId: idCopy.weakPassword,
      messageEn: enCopy.weakPassword,
    };
  }

  if (
    codeLower === 'unexpected_failure' ||
    status >= 500 ||
    combined.includes('database error saving new user')
  ) {
    return {
      code: codeLower || 'server_error',
      isSoftNotice: false,
      canResendVerification: false,
      messageId: idCopy.genericFallback,
      messageEn: enCopy.genericFallback,
    };
  }

  if (
    rawName === 'AbortError' ||
    status === 408 ||
    /\b(failed to fetch|networkerror|load failed|network request failed|err_network|err_internet_disconnected|econnrefused|etimedout|timeout|timed out)\b/i.test(
      combined,
    )
  ) {
    return {
      code: 'network_error',
      isSoftNotice: false,
      canResendVerification: false,
      messageId: idCopy.networkError,
      messageEn: enCopy.networkError,
    };
  }

  return {
    code: codeLower || 'auth_error',
    isSoftNotice: false,
    canResendVerification: false,
    messageId: getFriendlyErrorMessage(error, {
      lang: 'ID',
      fallback: idCopy.genericFallback,
    }),
    messageEn: getFriendlyErrorMessage(error, {
      lang: 'EN',
      fallback: enCopy.genericFallback,
    }),
  };
}

/**
 * Translates any database, network, auth, or runtime error into clean,
 * non-technical store-owner/cashier Indonesian (or English) copy.
 */
export function getFriendlyErrorMessage(
  error,
  { lang = 'ID', fallback = '' } = {},
) {
  const isEn = lang === 'EN';
  const copy = isEn ? FRIENDLY_MESSAGES.EN : FRIENDLY_MESSAGES.ID;
  const resolvedFallback = sanitizeFriendlyText(fallback, copy.genericFallback);

  if (!error) return resolvedFallback;

  const { isJsRuntimeError, code, status, rawName, rawMessage, rawDetails } =
    unwrapError(error);
  const codeUpper = code.toUpperCase();
  const codeLower = code.toLowerCase();
  const combined = `${rawName} ${rawMessage} ${rawDetails} ${code}`.toLowerCase();

  // 1. JS Runtime Errors
  if (
    isJsRuntimeError ||
    /\b(is not defined|is not a function|cannot read propert|cannot set propert|reading '|setting '|typeerror|referenceerror|syntaxerror|rangeerror)\b/i.test(
      combined,
    )
  ) {
    return copy.runtimeError;
  }

  // 2. Network / Timeout / Rate Limit (never misclassified as session expired)
  if (
    status === 429 ||
    code === '429' ||
    codeLower === 'over_email_send_rate_limit' ||
    codeLower === 'over_request_rate_limit' ||
    /\b(too many requests|rate limit)\b/i.test(combined)
  ) {
    return copy.rateLimited;
  }

  if (
    rawName === 'AbortError' ||
    status === 408 ||
    /\b(failed to fetch|networkerror|load failed|network request failed|err_network|err_internet_disconnected|econnrefused|etimedout|timeout|timed out|aborterror)\b/i.test(
      combined,
    )
  ) {
    return copy.networkError;
  }

  // 3. Permission / RLS denied with valid session
  if (
    code === '42501' ||
    status === 403 ||
    code === '403' ||
    /\b(row-level security|permission denied|insufficient_privilege|forbidden|unauthorized|not allowed)\b/i.test(
      combined,
    )
  ) {
    return copy.permissionDenied;
  }

  // 4. Session Expired (strictly excluding 5xx server errors)
  if (
    !(status >= 500 && status <= 599) &&
    (status === 401 ||
      code === '401' ||
      codeUpper === 'PGRST301' ||
      codeLower === 'refresh_token_not_found' ||
      codeLower === 'refresh_token_already_used' ||
      codeLower === 'session_not_found' ||
      codeLower === 'bad_jwt' ||
      /\b(jwt expired|invalid jwt|token is expired|invalid refresh token|auth session missing|authsessionmissingerror|refresh_token_not_found|refresh_token_already_used|session_not_found|bad_jwt|pgrst301)\b/i.test(
        combined,
      ) ||
      combined.includes('session from session_id claim in jwt does not exist'))
  ) {
    return copy.sessionExpired;
  }

  // 5. Auth specific messages if an auth error slips through data helpers
  if (
    codeLower === 'email_not_confirmed' ||
    combined.includes('email not confirmed')
  ) {
    return copy.emailNotConfirmed;
  }
  if (
    codeLower === 'invalid_credentials' ||
    combined.includes('invalid login credentials')
  ) {
    return copy.invalidCredentials;
  }
  if (
    codeLower === 'email_address_invalid' ||
    /email address .* is invalid/i.test(combined)
  ) {
    return copy.emailInvalid;
  }
  if (
    codeLower === 'user_already_exists' ||
    codeLower === 'email_exists' ||
    combined.includes('already registered')
  ) {
    return copy.userAlreadyExists;
  }

  // 6. Stock / DB integrity errors
  if (/insufficient stock|out of stock|not enough stock/i.test(combined)) {
    return copy.insufficientStock;
  }
  if (code === '23505' || /\b(duplicate key|unique constraint|already exists)\b/i.test(combined)) {
    return copy.duplicateRecord;
  }
  if (code === '23503' || /\b(foreign key|violates foreign key)\b/i.test(combined)) {
    return copy.foreignKeyError;
  }
  if (
    code === '23514' ||
    code === '22P02' ||
    codeUpper === 'PGRST204' ||
    code === '42703' ||
    /\b(violates check constraint|check constraint|invalid input syntax|schema cache|does not exist)\b/i.test(
      combined,
    )
  ) {
    return copy.validationMismatch;
  }

  // 7. Return clean user-friendly Indonesian text if already humanized; otherwise generic fallback
  return sanitizeFriendlyText(rawMessage, resolvedFallback);
}
