import { useWindowDimensions, Platform } from 'react-native';

// Tablet eşikleri — küçük kenar (minDim) bazlı. Cihaz döndürüldüğünde davranış değişmez.
export const TABLET_MIN = 600;       // küçük tablet (örn. iPad mini portrait min kenarı 768; phone 414 max → 600 ortak eşik)
export const LARGE_TABLET_MIN = 900;  // 11"–13" sınıfı

// Tek satırlık responsive durum: ekran boyutu, isTablet, isLargeTablet, isLandscape.
// useWindowDimensions cihaz döndürüldüğünde re-render tetikler — RN'in kanonik yolu.
export function useResponsive() {
  const { width, height } = useWindowDimensions();
  const minDim = Math.min(width, height);
  const isTablet = Platform.isPad === true || minDim >= TABLET_MIN;
  const isLargeTablet = isTablet && minDim >= LARGE_TABLET_MIN;
  const isLandscape = width > height;
  return { width, height, isTablet, isLargeTablet, isLandscape };
}

// StyleSheet bağlamı için (hook çağırılamadığı yerlerde) küçük yardımcı.
// Tabletta %15 büyütür; "kontrollü ölçekleme" — agresif değil.
export function scaleFont(base, isTablet) {
  return isTablet ? Math.round(base * 1.15) : base;
}
