// Çalışan oturum token'ı için güvenli depolama.
// Token, KYC/MASAK backend'ine yetki veren hassas bir sırdır; bu yüzden düz metin
// AsyncStorage yerine iOS Keychain / Android Keystore (expo-secure-store) kullanılır.
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';

// SecureStore anahtarı yalnızca [A-Za-z0-9._-] içerebilir — eski '@employee_token' geçersizdi.
const SECURE_KEY = 'employee_token';
const LEGACY_KEY = '@employee_token'; // eski AsyncStorage anahtarı (tek seferlik migrasyon)
const BRANCH_KEY = 'employee_branch'; // { branchId, branchName } JSON

// Token'ı oku. Keychain boşsa, eski düz-metin AsyncStorage kaydını güvenli kasaya taşı
// (migrasyon) ve düz-metin kopyayı sil.
export async function getEmployeeToken() {
  try {
    const t = await SecureStore.getItemAsync(SECURE_KEY);
    if (t) return t;
    const legacy = await AsyncStorage.getItem(LEGACY_KEY);
    if (legacy) {
      await SecureStore.setItemAsync(SECURE_KEY, legacy);
      await AsyncStorage.removeItem(LEGACY_KEY);
      return legacy;
    }
    return null;
  } catch {
    return null;
  }
}

// Token'ı güvenli kasaya yaz; varsa eski düz-metin kopyayı temizle.
export async function setEmployeeToken(token) {
  await SecureStore.setItemAsync(SECURE_KEY, token);
  await AsyncStorage.removeItem(LEGACY_KEY).catch(() => {});
}

// Token'ı her iki depodan da sil (çıkış / 401).
export async function clearEmployeeToken() {
  await SecureStore.deleteItemAsync(SECURE_KEY).catch(() => {});
  await AsyncStorage.removeItem(LEGACY_KEY).catch(() => {});
  await SecureStore.deleteItemAsync(BRANCH_KEY).catch(() => {});
}

// Giriş yapılan şube bilgisini kaydet ({ branchId, branchName }).
export async function setEmployeeBranch(branch) {
  await SecureStore.setItemAsync(BRANCH_KEY, JSON.stringify(branch));
}

// Giriş yapılan şube bilgisini oku.
export async function getEmployeeBranch() {
  try {
    const raw = await SecureStore.getItemAsync(BRANCH_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
