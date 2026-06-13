// App Store'daki en güncel sürümü Apple'ın public iTunes Lookup API'siyle kontrol eder.
// Yüklü sürüm daha eskiyse "güncelleyin" uyarısı gösterir (yumuşak — kapatılabilir).
import { Platform, Alert, Linking } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';

const BUNDLE_ID = 'com.nomanoglu.altin';
const SKIPPED_KEY = '@update_skipped_version';

// "1.2" vs "1.10" gibi sürümleri segment segment karşılaştır. remote > current ise true.
function isNewer(remote, current) {
  const r = String(remote).split('.').map((n) => parseInt(n, 10) || 0);
  const c = String(current).split('.').map((n) => parseInt(n, 10) || 0);
  const len = Math.max(r.length, c.length);
  for (let i = 0; i < len; i++) {
    const a = r[i] || 0;
    const b = c[i] || 0;
    if (a > b) return true;
    if (a < b) return false;
  }
  return false;
}

// Yüklü uygulama sürümü (app.json -> native build'e gömülür)
function getCurrentVersion() {
  return (
    Constants.expoConfig?.version ||
    Constants.manifest?.version ||
    Constants.manifest2?.extra?.expoClient?.version ||
    null
  );
}

export async function checkForUpdate() {
  try {
    // iTunes Lookup yalnızca iOS App Store için
    if (Platform.OS !== 'ios') return;

    const current = getCurrentVersion();
    if (!current) return;

    // _t ile Apple CDN önbelleğini bypass etmeye çalış
    const res = await fetch(
      `https://itunes.apple.com/lookup?bundleId=${BUNDLE_ID}&country=tr&_t=${Date.now()}`
    );
    const data = await res.json();
    const info = data?.results?.[0];
    if (!info?.version) return;

    const latest = info.version;
    const storeUrl = info.trackViewUrl;
    if (!storeUrl || !isNewer(latest, current)) return;

    // Kullanıcı bu sürüm için "Şimdi Değil" dediyse tekrar rahatsız etme
    const skipped = await AsyncStorage.getItem(SKIPPED_KEY);
    if (skipped === latest) return;

    Alert.alert(
      'Güncelleme Mevcut',
      `Uygulamanın yeni bir sürümü (${latest}) yayınlandı. En iyi deneyim için lütfen güncelleyin.`,
      [
        {
          text: 'Şimdi Değil',
          style: 'cancel',
          onPress: () => AsyncStorage.setItem(SKIPPED_KEY, latest).catch(() => {}),
        },
        {
          text: 'Güncelle',
          onPress: () => Linking.openURL(storeUrl).catch(() => {}),
        },
      ],
      { cancelable: true }
    );
  } catch (e) {
    // Ağ yoksa / API erişilemezse sessizce geç — uygulamayı engelleme
  }
}
