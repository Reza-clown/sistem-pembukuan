import {
  INITIAL_SOUNDBOX_DEVICE,
  PAYMENT_API_ENDPOINTS,
} from '../constants/paymentData';
import { formatRupiah } from '../utils/currency';
import { getCurrentIsoNowWib } from '../utils/dateFormatter';

const SOUNDBOX_STORAGE_KEY = 'pumpkinut_soundbox_device_v1';

function readJsonStorage(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function writeJsonStorage(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors.
  }
}

export function getSoundboxDevice() {
  const stored = readJsonStorage(SOUNDBOX_STORAGE_KEY, null);
  if (!stored || typeof stored !== 'object') {
    writeJsonStorage(SOUNDBOX_STORAGE_KEY, INITIAL_SOUNDBOX_DEVICE);
    return INITIAL_SOUNDBOX_DEVICE;
  }
  return { ...INITIAL_SOUNDBOX_DEVICE, ...stored };
}

export async function updateSoundboxSettings(patch = {}) {
  await new Promise((resolve) => setTimeout(resolve, 120));
  const current = getSoundboxDevice();
  const nextVolume =
    patch.volumePct !== undefined
      ? Math.max(0, Math.min(100, Math.round(Number(patch.volumePct) || 0)))
      : current.volumePct;

  const updated = {
    ...current,
    ...patch,
    volumePct: nextVolume,
    lastPingAt:
      patch.status && patch.status !== 'offline'
        ? getCurrentIsoNowWib()
        : current.lastPingAt,
  };
  writeJsonStorage(SOUNDBOX_STORAGE_KEY, updated);
  return {
    device: updated,
    endpoint: PAYMENT_API_ENDPOINTS.SOUNDBOX_SETTINGS,
  };
}

export async function testSoundboxVoiceNotification(
  deviceId = 'SBX-001',
  sampleAmount = 148000,
) {
  await new Promise((resolve) => setTimeout(resolve, 260));
  const device = getSoundboxDevice();

  if (device.id !== deviceId) {
    throw new Error('Perangkat Soundbox tidak ditemukan.');
  }
  if (device.status === 'offline' || device.status === 'error') {
    throw new Error(
      device.language === 'EN'
        ? `Soundbox ${device.serialNumber} did not respond (status: ${device.status}). Check 4G signal or device power.`
        : `Perangkat ${device.serialNumber} tidak merespons (status: ${device.status}). Periksa sinyal 4G atau daya perangkat.`,
    );
  }
  if (device.silentMode || device.volumePct === 0) {
    throw new Error(
      device.language === 'EN'
        ? 'Soundbox is in silent mode or volume is 0%. Unmute before testing audio.'
        : 'Soundbox sedang dalam mode senyap atau volume 0%. Nonaktifkan mode senyap sebelum menguji.',
    );
  }

  const spokenText =
    device.language === 'EN'
      ? `Simulation alert. QRIS payment received, ${formatRupiah(sampleAmount, true)}.`
      : `Simulasi notifikasi. Pembayaran QRIS diterima, ${formatRupiah(sampleAmount, true)}.`;

  let browserAudioPlayed = false;
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(spokenText);
      utterance.lang = device.language === 'EN' ? 'en-US' : 'id-ID';
      utterance.volume = Math.max(0.1, Math.min(1, device.volumePct / 100));
      window.speechSynthesis.speak(utterance);
      browserAudioPlayed = true;
    } catch {
      browserAudioPlayed = false;
    }
  }

  const nowIso = getCurrentIsoNowWib();
  const updated = {
    ...device,
    lastTestAt: nowIso,
    lastPingAt: nowIso,
    lastTestMessage: spokenText,
  };
  writeJsonStorage(SOUNDBOX_STORAGE_KEY, updated);

  return {
    device: updated,
    mode: 'simulated',
    browserAudioPlayed,
    spokenText,
    endpoint: PAYMENT_API_ENDPOINTS.SOUNDBOX_TEST,
  };
}
