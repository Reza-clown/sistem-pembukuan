import { addDaysToDateKey } from './dateFormatter';
import { getWibDateKey } from './transactionValidation';
import { toRupiahInt } from './paymentCalculator';

export const SETTLEMENT_TIMEZONE = 'Asia/Jakarta';
export const HIGH_RISK_WITHDRAWAL_THRESHOLD = 10000000;

export function createWithdrawalIdempotencyKey() {
  const ts = Date.now().toString(36).toUpperCase();
  const rnd = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `WD-${ts}-${rnd}`;
}

const DIGITAL_TYPES = new Set(['qris_dynamic', 'qris_static', 'ewallet', 'payment_gateway', 'custom_api']);

export function isDigitalChannel(account) {
  return DIGITAL_TYPES.has(account?.accountType);
}

export function isBankAccount(account) {
  return account?.accountType === 'bank_account';
}

export function isValidExecutionTime(value) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(value ?? ''));
}

/** Next WIB occurrence of HH:MM strictly after `now`. */
export function computeNextRunIso(timeHHMM, now = new Date()) {
  const safeTime = isValidExecutionTime(timeHHMM) ? timeHHMM : '23:00';
  const todayKey = getWibDateKey(now);
  const todayRun = `${todayKey}T${safeTime}:00+07:00`;
  if (new Date(todayRun).getTime() > now.getTime()) return todayRun;
  return `${addDaysToDateKey(todayKey, 1)}T${safeTime}:00+07:00`;
}

export function isVerifiedDestination(account) {
  return Boolean(
    account &&
      isBankAccount(account) &&
      account.verifiedForSettlement &&
      ['active', 'connected'].includes(account.status),
  );
}

/**
 * Builds the upcoming auto-settlement runs per digital channel. Only the
 * Available Balance is eligible: pending and processing funds are excluded.
 * Channels whose provider fixes the schedule keep the provider's own time.
 */
export function buildSettlementPreview(accounts = [], config = {}, now = new Date()) {
  const todayKey = getWibDateKey(now);
  const rows = accounts
    .filter((acc) => isDigitalChannel(acc) && acc.status !== 'inactive')
    .map((acc) => {
      const settlement = acc.settlement || {};
      const followsGlobal = Boolean(settlement.configurable);
      const time = followsGlobal ? config.executionTime : settlement.time;
      const destinationId = followsGlobal
        ? config.destinationAccountId
        : settlement.destinationAccountId;
      const enabled = followsGlobal
        ? Boolean(config.enabled && settlement.supportsAutoSettlement)
        : Boolean(settlement.supportsAutoSettlement);
      const minimum = followsGlobal
        ? toRupiahInt(config.minBalance)
        : toRupiahInt(settlement.minAmount);
      const eligible = Math.max(0, toRupiahInt(acc.balance?.available));
      const fee = Math.max(0, toRupiahInt(settlement.settlementFee));
      const meetsMinimum = eligible > 0 && eligible >= minimum;
      const runAt = computeNextRunIso(time, now);
      return {
        accountId: acc.id,
        accountName: acc.accountName,
        providerName: acc.providerName,
        destinationId,
        schedule: settlement.schedule || 'H+0',
        time,
        runAt,
        isToday: getWibDateKey(runAt) === todayKey,
        enabled,
        followsGlobal,
        minimum,
        eligible,
        fee,
        meetsMinimum,
        estimatedNet: enabled && meetsMinimum ? eligible - fee : 0,
      };
    });

  const enabledRows = rows.filter((r) => r.enabled);
  const nextRunAt = enabledRows
    .map((r) => r.runAt)
    .sort((a, b) => new Date(a) - new Date(b))[0] || null;

  return {
    rows,
    todayEstimatedNet: rows
      .filter((r) => r.isToday)
      .reduce((acc, r) => acc + r.estimatedNet, 0),
    todayScheduledCount: rows.filter((r) => r.isToday && r.estimatedNet > 0).length,
    nextRunAt,
  };
}

/**
 * Client-side pre-check only. The backend must repeat every rule before any
 * funds move; this function exists so the user sees errors before submitting.
 */
export function validateWithdrawalRequest({
  amount,
  source,
  destination,
  canWithdraw,
  hasInFlightRequest,
  lang = 'ID',
}) {
  const isId = lang === 'ID';
  const errors = {};
  const value = toRupiahInt(amount);
  const limits = source?.withdrawal || {};
  const fee = Math.max(0, toRupiahInt(limits.fee));

  if (!canWithdraw) {
    errors.permission = isId
      ? 'Peran Anda tidak memiliki izin akses keuangan & persetujuan untuk menarik saldo.'
      : 'Your role lacks financial access & approval permission to withdraw.';
  }
  if (!source || !isDigitalChannel(source)) {
    errors.source = isId ? 'Pilih channel sumber dana.' : 'Select a source channel.';
  } else if (!limits.supported) {
    errors.source = isId
      ? 'Provider channel ini tidak mendukung penarikan manual.'
      : 'This provider does not support manual withdrawal.';
  }
  if (!Number.isFinite(value) || value <= 0) {
    errors.amount = isId ? 'Nominal harus lebih dari Rp0.' : 'Amount must be above Rp0.';
  } else if (source) {
    const available = Math.max(0, toRupiahInt(source.balance?.available));
    if (value > available) {
      errors.amount = isId
        ? 'Nominal melebihi saldo tersedia (pending & diproses tidak dihitung).'
        : 'Amount exceeds available balance (pending & processing excluded).';
    } else if (limits.min && value < limits.min) {
      errors.amount = isId
        ? `Nominal di bawah minimum penarikan provider.`
        : 'Amount is below the provider minimum.';
    } else if (limits.max && value > limits.max) {
      errors.amount = isId
        ? 'Nominal melebihi batas maksimum per transaksi provider.'
        : 'Amount exceeds the provider per-transaction limit.';
    } else if (value <= fee) {
      errors.amount = isId
        ? 'Nominal harus lebih besar dari biaya penarikan.'
        : 'Amount must exceed the withdrawal fee.';
    }
  }
  if (!isVerifiedDestination(destination)) {
    errors.destination = isId
      ? 'Rekening tujuan harus rekening bisnis yang sudah terverifikasi.'
      : 'Destination must be a verified business account.';
  }
  if (hasInFlightRequest) {
    errors.duplicate = isId
      ? 'Masih ada penarikan dari channel ini yang sedang diproses. Tunggu konfirmasi sebelum mengajukan lagi.'
      : 'A withdrawal from this channel is still processing. Wait for confirmation first.';
  }
  return errors;
}
