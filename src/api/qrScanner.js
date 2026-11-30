import { NativeModules, PermissionsAndroid, Platform } from 'react-native';

// Native module from android/app/src/main/java/com/lrs01/QrScannerModule.kt
// (ZXing scanner built into the app: works fully offline).
const { QrScanner } = NativeModules;

// The app declares the CAMERA permission (needed by the scanner), so Android also requires it
// to be granted before taking photos. Ask once; the system remembers the answer.
export async function ensureCameraPermission() {
    if (Platform.OS !== 'android') return true;
    const perm = PermissionsAndroid.PERMISSIONS.CAMERA;
    if (await PermissionsAndroid.check(perm)) return true;
    const res = await PermissionsAndroid.request(perm, {
        title: 'Kamera',
        message: 'QR kody okamak we surat almak üçin kamera rugsady gerek',
        buttonPositive: 'Bolýar',
        buttonNegative: 'Ýok',
    });
    return res === PermissionsAndroid.RESULTS.GRANTED;
}

/**
 * Opens the QR scanner.
 * @returns {Promise<string|null>} text of the QR code, or null if the user cancelled.
 */
export async function scanQr() {
    if (!QrScanner?.scan) {
        throw new Error('QrScanner moduly tapylmady (programmany täzeden gurnaň)');
    }
    if (!(await ensureCameraPermission())) {
        throw new Error('Kamera ygtyýarnamasy ýok');
    }
    return QrScanner.scan('QR kody çarçuwanyň içine getiriň');
}
