// Duyurular tek bir ortak (şifre bazlı) çalışan oturumu ile görülüyor, kişiye özel
// hesap yok — bu yüzden "okundu" bilgisi kişi başına değil, bu cihaz için lokal tutulur.
import AsyncStorage from '@react-native-async-storage/async-storage';

const LAST_SEEN_KEY = '@announcements_last_seen';

export async function getLastSeenAnnouncementAt() {
  try {
    return await AsyncStorage.getItem(LAST_SEEN_KEY);
  } catch {
    return null;
  }
}

export async function setLastSeenAnnouncementAt(iso) {
  try {
    await AsyncStorage.setItem(LAST_SEEN_KEY, iso);
  } catch {
    // sessizce geç — rozet sayacı bir sonraki açılışta tekrar denenir
  }
}

export function countUnreadAnnouncements(announcements, lastSeenIso) {
  const lastSeenTime = lastSeenIso ? new Date(lastSeenIso).getTime() : 0;
  return (announcements || []).filter((a) => new Date(a.createdAt).getTime() > lastSeenTime).length;
}
