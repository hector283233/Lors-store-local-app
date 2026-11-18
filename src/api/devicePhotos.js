import { NativeModules } from 'react-native';

// Native module from android/app/src/main/java/com/lrs01/PhotoStorageModule.kt
const { PhotoStorage } = NativeModules;

// Size of photos: the same file is sent to 1C and saved on the device.
export const PHOTO_MAX_SIZE = 1280; // px, longest side
export const PHOTO_QUALITY = 0.7; // JPEG quality 0..1
export const DEVICE_FOLDER = 'Pictures/LORS'; // where photos appear on the tablet (Android 10+)

const pad = (n) => String(n).padStart(2, '0');

// "Gylyjow Muhammet - 65346683" + date + 1  ->  "Gylyjow Muhammet - 65346683_2026-11-16_19-10-05_1.jpg"
export function makePhotoName(partnerName, date, index) {
    const safe =
        String(partnerName || 'musderi')
            .replace(/[\\/:*?"<>|\r\n\t]+/g, ' ') // characters not allowed in file names
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, 80) || 'musderi';
    const d = date || new Date();
    const stamp =
        `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` +
        `_${pad(d.getHours())}-${pad(d.getMinutes())}-${pad(d.getSeconds())}`;
    return `${safe}_${stamp}_${index}.jpg`;
}

/**
 * Saves already-resized photos ({ uri, fileName }) on the device under their fileName.
 * Never throws. Returns { total, saved: [paths], errors: [texts] } so the screen can
 * tell the seller what happened.
 */
export async function savePhotosToDevice(photos) {
    const list = (photos || []).filter((p) => p?.uri && p?.fileName);
    const result = { total: list.length, saved: [], errors: [] };
    if (list.length === 0) return result;

    if (!PhotoStorage?.copyToPhotos) {
        result.errors.push('PhotoStorage moduly tapylmady (programmany täzeden gurnaň)');
        console.warn('PhotoStorage native module not found - check MainApplication.kt and rebuild');
        return result;
    }

    for (const p of list) {
        try {
            result.saved.push(await PhotoStorage.copyToPhotos(p.uri, p.fileName));
        } catch (e) {
            result.errors.push(`${p.fileName}: ${e?.message || e}`);
            console.warn('savePhotosToDevice', e?.message || e);
        }
    }
    return result;
}