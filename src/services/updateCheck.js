// Mağazadaki en güncel sürümü kontrol eder; yüklü sürüm daha eskiyse
// "güncelleyin" uyarısı gösterir (yumuşak — kapatılabilir).
// iOS: Apple iTunes Lookup API. Android: Play Store sayfasından sürüm ayıklama.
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

// iOS: iTunes Lookup — { latest, storeUrl } veya null
async function fetchLatestIos() {
  const res = await fetch(
    `https://itunes.apple.com/lookup?bundleId=${BUNDLE_ID}&country=tr&_t=${Date.now()}`
  );
  const data = await res.json();
  const info = data?.results?.[0];
  if (!info?.version || !info?.trackViewUrl) return null;
  return { latest: info.version, storeUrl: info.trackViewUrl };
}

// Android: Play Store'un resmi sürüm API'si yok; mağaza sayfasındaki
// gömülü veriden sürümü ayıkla. Sayfa yapısı değişirse sessizce vazgeçer.
async function fetchLatestAndroid() {
  const res = await fetch(
    `https://play.google.com/store/apps/details?id=${BUNDLE_ID}&hl=tr&gl=TR&_t=${Date.now()}`
  );
  if (!res.ok) return null; // uygulama henüz yayında değilse 404
  const html = await res.text();
  const match = /\[\[\["(\d+(?:\.\d+)+)"\]\]/.exec(html);
  if (!match) return null;
  return {
    latest: match[1],
    storeUrl: `https://play.google.com/store/apps/details?id=${BUNDLE_ID}`,
  };
}

export async function checkForUpdate() {
  try {
    const current = getCurrentVersion();
    if (!current) return;

    const info = Platform.OS === 'ios' ? await fetchLatestIos() : await fetchLatestAndroid();
    if (!info || !isNewer(info.latest, current)) return;

    // Kullanıcı bu sürüm için "Şimdi Değil" dediyse tekrar rahatsız etme
    const skipped = await AsyncStorage.getItem(SKIPPED_KEY);
    if (skipped === info.latest) return;

    Alert.alert(
      'Güncelleme Mevcut',
      `Uygulamanın yeni bir sürümü (${info.latest}) yayınlandı. En iyi deneyim için lütfen güncelleyin.`,
      [
        {
          text: 'Şimdi Değil',
          style: 'cancel',
          onPress: () => AsyncStorage.setItem(SKIPPED_KEY, info.latest).catch(() => {}),
        },
        {
          text: 'Güncelle',
          onPress: () => {
            // Önce Play uygulamasında açmayı dene; olmazsa tarayıcı
            const marketUrl = `market://details?id=${BUNDLE_ID}`;
            const open = Platform.OS === 'android'
              ? Linking.openURL(marketUrl).catch(() => Linking.openURL(info.storeUrl))
              : Linking.openURL(info.storeUrl);
            open.catch(() => {});
          },
        },
      ],
      { cancelable: true }
    );
  } catch (e) {
    // Ağ yoksa / API erişilemezse sessizce geç — uygulamayı engelleme
  }
}
