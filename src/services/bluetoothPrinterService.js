/**
 * Cross-device Thermal Bluetooth Printer Service (Laptop, Android, iOS).
 *
 * Best-practice transport matrix for web POS apps:
 * - Laptop (Windows/macOS Chrome/Edge) & Android (Chrome/Edge) with BLE printer:
 *     Web Bluetooth API (navigator.bluetooth) -> chunked ESC/POS GATT write.
 * - Laptop (Windows/macOS Chrome/Edge) with Bluetooth Classic (SPP) / USB printer:
 *     Web Serial API (navigator.serial) -> direct COM/serial ESC/POS stream.
 * - Android with Bluetooth Classic (SPP) thermal printer (RPP02N, EPPOS, Panda, etc.):
 *     RawBT bridge deep-link (`rawbt:base64,<escpos>`).
 * - iOS (Safari / Chrome on iPhone & iPad) & universal fallback:
 *     Web Share Sheet with receipt PNG (send directly to iOS Bluetooth printer companion app)
 *     or AirPrint / OS Print (`window.print()`).
 */
import {
  buildEscPosReceipt,
  buildTestPrintEscPos,
  bytesToBase64,
} from '../utils/escposReceipt';
import { renderReceiptPngBlob } from '../utils/receiptImageExport';

// Standard GATT Service UUIDs used by common BLE thermal receipt printers
const THERMAL_BLE_SERVICES = [
  '000018f0-0000-1000-8000-00805f9b34fb', // Generic thermal printer service (Xprinter, Epson, Panda, etc.)
  '0000ff00-0000-1000-8000-00805f9b34fb', // Common Chinese BLE thermal printers
  '49535343-fe7d-4ae5-8fa9-9fafd205e455', // Microchip / ISSC transparent UART
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2', // Star / ESC-POS BLE
  '0000ae30-0000-1000-8000-00805f9b34fb', // PeriPage / Cat printer
  '0000fee7-0000-1000-8000-00805f9b34fb', // Gprinter / Rongta
];

const BLE_CHUNK_BYTES = 100;
const BLE_CHUNK_DELAY_MS = 20;

const state = {
  transport: null, // 'ble' | 'serial' | null
  deviceName: '',
  bleDevice: null,
  bleCharacteristic: null,
  serialPort: null,
};

const listeners = new Set();

function notifyListeners() {
  const snapshot = getConnectedPrinterInfo();
  for (const cb of listeners) {
    try {
      cb(snapshot);
    } catch {
      // ignore subscriber errors
    }
  }
}

export function subscribePrinterConnection(callback) {
  listeners.add(callback);
  return () => listeners.delete(callback);
}

export function getConnectedPrinterInfo() {
  const connected =
    (state.transport === 'ble' &&
      Boolean(state.bleDevice?.gatt?.connected) &&
      Boolean(state.bleCharacteristic)) ||
    (state.transport === 'serial' && Boolean(state.serialPort));

  return {
    connected,
    transport: connected ? state.transport : null,
    deviceName: connected ? state.deviceName : '',
  };
}

export function detectPrinterCapabilities() {
  if (typeof navigator === 'undefined') {
    return {
      isIos: false,
      isAndroid: false,
      isDesktop: true,
      supportsWebBluetooth: false,
      supportsWebSerial: false,
      supportsFileShare: false,
    };
  }
  const ua = navigator.userAgent || '';
  const isIos =
    /iPad|iPhone|iPod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1);
  const isAndroid = /Android/i.test(ua);
  const isDesktop = !isIos && !isAndroid;

  return {
    isIos,
    isAndroid,
    isDesktop,
    supportsWebBluetooth: Boolean(navigator.bluetooth?.requestDevice),
    supportsWebSerial: Boolean(navigator.serial?.requestPort),
    supportsFileShare:
      typeof navigator.canShare === 'function' &&
      typeof navigator.share === 'function',
  };
}

function sleep(ms) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

async function resolveBleWritableCharacteristic(server) {
  const services = await server.getPrimaryServices();
  for (const service of services) {
    try {
      const chars = await service.getCharacteristics();
      const withoutResp = chars.find((c) => c.properties?.writeWithoutResponse);
      if (withoutResp) return withoutResp;
      const withResp = chars.find((c) => c.properties?.write);
      if (withResp) return withResp;
    } catch {
      // skip unreadable GATT service
    }
  }
  return null;
}

export async function connectBluetoothPrinter() {
  if (typeof navigator === 'undefined' || !navigator.bluetooth?.requestDevice) {
    throw new Error(
      'Browser ini belum mendukung Web Bluetooth. Gunakan Chrome/Edge atau mode cetak alternatif.',
    );
  }

  const device = await navigator.bluetooth.requestDevice({
    acceptAllDevices: true,
    optionalServices: THERMAL_BLE_SERVICES,
  });

  const server = await device.gatt.connect();
  const characteristic = await resolveBleWritableCharacteristic(server);
  if (!characteristic) {
    try {
      device.gatt.disconnect();
    } catch {
      // ignore disconnect error
    }
    throw new Error(
      'Printer tidak memiliki layanan cetak BLE yang kompatibel. Jika printer memakai Bluetooth Classic (SPP), gunakan koneksi Serial/COM (Laptop) atau RawBT (Android).',
    );
  }

  device.addEventListener('gattserverdisconnected', () => {
    if (state.bleDevice === device) {
      state.bleCharacteristic = null;
      if (state.transport === 'ble') {
        state.transport = null;
      }
      notifyListeners();
    }
  });

  state.transport = 'ble';
  state.deviceName = device.name || 'Bluetooth Thermal Printer';
  state.bleDevice = device;
  state.bleCharacteristic = characteristic;
  notifyListeners();

  return getConnectedPrinterInfo();
}

export async function connectSerialPrinter(baudRate = 9600) {
  if (typeof navigator === 'undefined' || !navigator.serial?.requestPort) {
    throw new Error(
      'Web Serial hanya tersedia di Chrome/Edge desktop (Laptop/PC).',
    );
  }

  const port = await navigator.serial.requestPort();
  if (!port.readable && !port.writable) {
    await port.open({ baudRate });
  }

  state.transport = 'serial';
  state.deviceName = 'Printer Serial / Bluetooth COM';
  state.serialPort = port;
  notifyListeners();

  return getConnectedPrinterInfo();
}

export async function disconnectPrinter() {
  if (state.bleDevice?.gatt?.connected) {
    try {
      state.bleDevice.gatt.disconnect();
    } catch {
      // ignore
    }
  }
  if (state.serialPort) {
    try {
      await state.serialPort.close();
    } catch {
      // ignore
    }
  }
  state.transport = null;
  state.deviceName = '';
  state.bleDevice = null;
  state.bleCharacteristic = null;
  state.serialPort = null;
  notifyListeners();
}

async function writeEscPosToBle(bytes) {
  if (!state.bleDevice) {
    await connectBluetoothPrinter();
  }
  if (!state.bleDevice.gatt.connected) {
    const server = await state.bleDevice.gatt.connect();
    state.bleCharacteristic = await resolveBleWritableCharacteristic(server);
  }
  const char = state.bleCharacteristic;
  if (!char) {
    throw new Error('Koneksi Bluetooth printer terputus. Hubungkan ulang printer.');
  }

  for (let offset = 0; offset < bytes.length; offset += BLE_CHUNK_BYTES) {
    const chunk = bytes.slice(offset, offset + BLE_CHUNK_BYTES);
    if (char.properties?.writeWithoutResponse && typeof char.writeValueWithoutResponse === 'function') {
      await char.writeValueWithoutResponse(chunk);
    } else {
      await char.writeValue(chunk);
    }
    if (offset + BLE_CHUNK_BYTES < bytes.length) {
      await sleep(BLE_CHUNK_DELAY_MS);
    }
  }
}

async function writeEscPosToSerial(bytes) {
  if (!state.serialPort) {
    await connectSerialPrinter();
  }
  const writer = state.serialPort.writable.getWriter();
  try {
    await writer.write(bytes);
  } finally {
    writer.releaseLock();
  }
}

export function printEscPosViaRawBt(bytes) {
  const b64 = bytesToBase64(bytes);
  if (!b64 || typeof window === 'undefined') {
    throw new Error('Gagal menyiapkan data ESC/POS untuk RawBT.');
  }
  window.location.href = `rawbt:base64,${b64}`;
}

async function shareReceiptToIosPrinterApp(model) {
  const { blob, fileName } = await renderReceiptPngBlob(model);
  if (
    typeof File !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    typeof navigator.canShare === 'function' &&
    typeof navigator.share === 'function'
  ) {
    const file = new File([blob], fileName, { type: 'image/png' });
    if (navigator.canShare({ files: [file] })) {
      await navigator.share({
        files: [file],
        title: fileName,
      });
      return true;
    }
  }
  return false;
}

/**
 * Best-practice unified thermal print entry point across Laptop, Android, and iOS.
 * Returns `{ mode, deviceName }` where mode is:
 * 'ble' | 'serial' | 'rawbt' | 'ios-share' | 'browser-print' | 'cancelled'
 */
export async function printReceiptThermal(model, hardware = {}, { preferredMode = 'auto' } = {}) {
  const caps = detectPrinterCapabilities();
  const escposBytes = buildEscPosReceipt(model, hardware);

  if (preferredMode === 'rawbt') {
    printEscPosViaRawBt(escposBytes);
    return { mode: 'rawbt', deviceName: 'RawBT Android' };
  }

  if (preferredMode === 'serial') {
    await writeEscPosToSerial(escposBytes);
    return { mode: 'serial', deviceName: state.deviceName };
  }

  if (preferredMode === 'browser-print') {
    window.print();
    return { mode: 'browser-print', deviceName: '' };
  }

  // 1. Reuse already-connected BLE or Serial printer immediately (1-tap print)
  const active = getConnectedPrinterInfo();
  if (active.connected && active.transport === 'ble') {
    await writeEscPosToBle(escposBytes);
    return { mode: 'ble', deviceName: active.deviceName };
  }
  if (active.connected && active.transport === 'serial') {
    await writeEscPosToSerial(escposBytes);
    return { mode: 'serial', deviceName: active.deviceName };
  }

  // 2. If user configured Bluetooth Thermal in Pengaturan Toko (or clicked explicit BLE print)
  if (hardware?.printerConnection === 'bluetooth' || preferredMode === 'ble') {
    // 2a. iOS (Safari / Chrome on iPhone/iPad): Share PNG to iOS Bluetooth printer app, fallback AirPrint
    if (caps.isIos) {
      try {
        const shared = await shareReceiptToIosPrinterApp(model);
        if (shared) {
          return { mode: 'ios-share', deviceName: 'iOS Print Share' };
        }
      } catch (err) {
        if (err?.name === 'AbortError') {
          return { mode: 'cancelled', deviceName: '' };
        }
      }
      window.print();
      return { mode: 'browser-print', deviceName: 'AirPrint' };
    }

    // 2b. Chrome/Edge (Laptop or Android) with Web Bluetooth BLE
    if (caps.supportsWebBluetooth) {
      try {
        await connectBluetoothPrinter();
        await writeEscPosToBle(escposBytes);
        return { mode: 'ble', deviceName: state.deviceName };
      } catch (err) {
        if (err?.name === 'NotFoundError') {
          return { mode: 'cancelled', deviceName: '' };
        }
        throw err;
      }
    }

    // 2c. Android without Web Bluetooth -> RawBT bridge
    if (caps.isAndroid) {
      printEscPosViaRawBt(escposBytes);
      return { mode: 'rawbt', deviceName: 'RawBT Android' };
    }
  }

  // 3. Universal fallback (OS printer driver / AirPrint / USB / LAN)
  window.print();
  return { mode: 'browser-print', deviceName: '' };
}

export async function runBluetoothTestPrint({
  storeName = 'PumpkinutFood Khas Cepu',
  paperWidth = '80mm',
  autoCutPaper = true,
  isId = true,
  preferredMode = 'auto',
} = {}) {
  const bytes = buildTestPrintEscPos({ storeName, paperWidth, autoCutPaper, isId });
  const caps = detectPrinterCapabilities();

  if (preferredMode === 'rawbt') {
    printEscPosViaRawBt(bytes);
    return { mode: 'rawbt', deviceName: 'RawBT Android' };
  }

  const active = getConnectedPrinterInfo();
  if (active.connected && active.transport === 'ble') {
    await writeEscPosToBle(bytes);
    return { mode: 'ble', deviceName: active.deviceName };
  }
  if (active.connected && active.transport === 'serial') {
    await writeEscPosToSerial(bytes);
    return { mode: 'serial', deviceName: active.deviceName };
  }

  if (preferredMode === 'serial' && caps.supportsWebSerial) {
    await connectSerialPrinter();
    await writeEscPosToSerial(bytes);
    return { mode: 'serial', deviceName: state.deviceName };
  }

  if (caps.supportsWebBluetooth) {
    await connectBluetoothPrinter();
    await writeEscPosToBle(bytes);
    return { mode: 'ble', deviceName: state.deviceName };
  }

  if (caps.isAndroid) {
    printEscPosViaRawBt(bytes);
    return { mode: 'rawbt', deviceName: 'RawBT Android' };
  }

  return { mode: 'unsupported', deviceName: '' };
}
