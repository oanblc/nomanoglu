import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, SectionList, ScrollView, Pressable, Animated } from 'react-native';
import { FontAwesome5, Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { palette } from '../../theme/colors';
import { typography } from '../../theme/fonts';
import Header from './Header'; // Import the Blue Header
import { useResponsive } from '../hooks/useResponsive';

// Tablette içeriği rahat genişlikte ortalamak için
const TABLET_MAX_WIDTH = 780;

const ListHeader = ({ isTablet, isLandscape }) => {
  const hSize = isTablet ? { fontSize: 13 } : null;
  const padTablet = isLandscape ? styles.rowPadTablet : styles.rowPadTabletPortrait;
  return (
    <View style={[styles.listHeader, isTablet && padTablet]}>
      <View style={[styles.headerName, isTablet && styles.colNameTablet]}>
        <Text style={[styles.listHeaderText, hSize]}>Birim</Text>
      </View>
      <View style={isTablet ? styles.colTimeTablet : styles.headerTime}>
        <Text style={[styles.listHeaderText, hSize]}></Text>
      </View>
      <View style={isTablet ? styles.colMidTablet : styles.headerMid}>
        <Text style={[styles.listHeaderText, hSize]}>Alış</Text>
      </View>
      <View style={isTablet ? styles.colRightTablet : styles.headerRight}>
        <Text style={[styles.listHeaderText, hSize, { textAlign: 'right' }]}>Satış</Text>
      </View>
    </View>
  );
};

// Yüzdeye göre renk seçimi
const getPercentColor = (percent) => {
  if (!percent) return '#9ca3af'; // nötr gri
  const numeric = parseFloat(
    percent.toString().replace('%', '').replace(',', '.')
  );
  if (isNaN(numeric) || numeric === 0) return '#9ca3af';
  return numeric > 0 ? '#16a34a' : '#dc2626'; // yeşil / kırmızı
};

// Satış/Alış fiyat farkı yüzdesini hesapla
const calculateSpreadPercent = (buying, selling) => {
  // String fiyatları sayıya çevir (Türkçe format: 1.234,56)
  const parseTurkishNumber = (str) => {
    if (!str) return 0;
    return parseFloat(str.toString().replace(/\./g, '').replace(',', '.'));
  };

  const buyPrice = parseTurkishNumber(buying);
  const sellPrice = parseTurkishNumber(selling);

  if (!buyPrice || buyPrice === 0) return { percent: '0,00', isPositive: true };

  const diff = ((sellPrice - buyPrice) / buyPrice) * 100;
  return {
    percent: Math.abs(diff).toFixed(2).replace('.', ','),
    isPositive: diff >= 0
  };
};

// Türkçe format fiyatı sayıya çevir
const parseTurkishNumber = (str) => {
  if (!str) return 0;
  return parseFloat(str.toString().replace(/\./g, '').replace(',', '.'));
};

const PriceItem = ({ item, isTablet, isLandscape, fill = false }) => {
  // Tablette ölçeklenmiş ölçüler (telefonda mevcut değerler);
  // pano modunda (fill) satırlar yayıldığı için fontlar bir kademe daha büyük
  const nameSize = fill ? 24 : (isTablet ? 20 : 17);
  const priceSize = fill ? 26 : (isTablet ? 21 : 18);
  const rowMinHeight = isTablet ? 70 : 60;

  // Satış/Alış farkı yüzdesini hesapla (spread için)
  const spreadInfo = calculateSpreadPercent(item.buying, item.selling);
  const percent = `%${spreadInfo.percent}`;

  // Fiyat değişim animasyonu ve renk takibi
  const flashAnim = useRef(new Animated.Value(0)).current;
  const prevBuying = useRef(item.buying);
  const prevSelling = useRef(item.selling);
  const [buyingDirection, setBuyingDirection] = useState(null); // 'up', 'down', null
  const [sellingDirection, setSellingDirection] = useState(null);

  useEffect(() => {
    const currentBuying = parseTurkishNumber(item.buying);
    const currentSelling = parseTurkishNumber(item.selling);
    const oldBuying = parseTurkishNumber(prevBuying.current);
    const oldSelling = parseTurkishNumber(prevSelling.current);

    // Fiyat değişti mi kontrol et
    if (prevBuying.current !== item.buying || prevSelling.current !== item.selling) {
      // Alış yönü
      if (currentBuying > oldBuying) {
        setBuyingDirection('up');
      } else if (currentBuying < oldBuying) {
        setBuyingDirection('down');
      }

      // Satış yönü
      if (currentSelling > oldSelling) {
        setSellingDirection('up');
      } else if (currentSelling < oldSelling) {
        setSellingDirection('down');
      }

      // Sarı flash animasyonu
      flashAnim.setValue(1);
      Animated.timing(flashAnim, {
        toValue: 0,
        duration: 800,
        useNativeDriver: false,
      }).start();

      // Önceki değerleri güncelle
      prevBuying.current = item.buying;
      prevSelling.current = item.selling;
    }
  }, [item.buying, item.selling]);

  // Renk belirleme - varsayılan siyah, sadece anlık değişimde renk değişsin
  const getBuyingColor = () => {
    return '#1A1A1A'; // Her zaman siyah (HAREM gibi)
  };

  const getSellingColor = () => {
    return '#1A1A1A'; // Her zaman siyah (HAREM gibi)
  };

  // Ok ve yüzde rengi - satış fiyatının yönüne göre
  const getSpreadColor = () => {
    if (sellingDirection === 'up') return '#16a34a';
    if (sellingDirection === 'down') return '#dc2626';
    return '#9ca3af'; // gri (değişim yok)
  };

  const buyingColor = getBuyingColor();
  const sellingColor = getSellingColor();
  const spreadColor = getSpreadColor();

  // Animasyonlu arka plan rengi
  const backgroundColor = flashAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['#ffffff', 'rgba(243, 186, 28, 0.25)'] // Beyaz → Hafif sarı
  });

  // Saat bilgisini formatla - son güncelleme zamanı
  const formatTime = () => {
    // Şu anki zamanı al (son güncelleme zamanı olarak)
    const now = new Date();
    const hours = now.getHours().toString().padStart(2, '0');
    const minutes = now.getMinutes().toString().padStart(2, '0');
    return `${hours}:${minutes}`;
  };

  return (
    <Pressable
      style={({ pressed }) => [
        fill && { flex: 1 },
        pressed && styles.itemPressed,
      ]}
    >
      <Animated.View style={[styles.itemContainer, isTablet && (isLandscape ? styles.rowPadTablet : styles.rowPadTabletPortrait), { minHeight: rowMinHeight, backgroundColor }, fill && { flex: 1 }]}>
        {/* Sol: Ürün adı 2 satırda, saat ve fiyatlarla aynı hizada */}
        <View style={[styles.nameSection, isTablet && styles.colNameTablet]}>
          <Text style={[styles.productName, { fontSize: nameSize, lineHeight: nameSize + 4 }]} numberOfLines={2}>{item.name?.toUpperCase()}</Text>
          <View style={styles.emptyRow} />
        </View>

        {/* Saat: Fiyat adıyla aynı hizada */}
        <View style={isTablet ? styles.colTimeTablet : styles.timeSection}>
          <View style={styles.timeContent}>
            <Ionicons name="time-outline" size={12} color="#9ca3af" />
            <Text style={styles.updateTime}>{formatTime()}</Text>
          </View>
          <View style={styles.emptyRow} />
        </View>

        {/* Alış: Satışla aynı hizada */}
        <View style={isTablet ? styles.colMidTablet : styles.midSection}>
          <Text style={[styles.priceVal, { fontSize: priceSize, color: buyingColor }]}>{item.buying}</Text>
          <View style={styles.emptyRow} />
        </View>

        {/* Sağ: Satış (üst) + Değişim (alt) */}
        <View style={isTablet ? styles.colRightTablet : styles.rightSection}>
          <Text style={[styles.priceValBold, { fontSize: priceSize, color: sellingColor }]}>{item.selling}</Text>
          <View style={styles.changeRow}>
            <Text style={[styles.percentText, { color: spreadColor }]}>
              {percent}
            </Text>
            <FontAwesome5
              name={sellingDirection === 'up' ? 'caret-up' : (sellingDirection === 'down' ? 'caret-down' : 'minus')}
              size={sellingDirection ? 12 : 8}
              color={spreadColor}
              style={{ marginLeft: 3 }}
            />
          </View>
        </View>
      </Animated.View>
    </Pressable>
  );
};

const Disclaimer = () => (
  <View style={styles.disclaimerContainer}>
    <FontAwesome5 name="info-circle" size={12} color="#9ca3af" />
    <Text style={styles.disclaimerText}>
      Fiyatlar bilgi amaçlıdır, yatırım tavsiyesi niteliği taşımaz.
    </Text>
  </View>
);

const PriceList = ({ data, topRates, showHeader = true, navigation, panel = false }) => {
  const insets = useSafeAreaInsets();
  const { isTablet, isLandscape } = useResponsive();
  const sections = [{ title: 'Prices', data: data }];
  const bottomPad = 60 + insets.bottom + 10;

  // ── Tablet PANO modu (Piyasa): satırlar ekran yüksekliğine yayılır, scroll yok.
  //    Dikeyde tek kolon, yatayda 2 kolon. ──
  if (isTablet && panel && data.length > 0) {
    const rowsPerCol = isLandscape ? Math.ceil(data.length / 2) : data.length;
    const cols = isLandscape
      ? [data.slice(0, rowsPerCol), data.slice(rowsPerCol)]
      : [data];
    return (
      <View style={styles.container}>
        {showHeader && <Header topRates={topRates} navigation={navigation} />}
        <View style={styles.panelWrap}>
          {cols.map((colData, ci) => (
            <React.Fragment key={ci}>
              {ci > 0 && <View style={styles.colDivider} />}
              <View style={styles.col}>
                <ListHeader isTablet={isTablet} isLandscape={isLandscape} />
                {colData.map((item, i) => (
                  <PriceItem key={`${ci}-${item.code}-${i}`} item={item} isTablet={isTablet} isLandscape={isLandscape} fill />
                ))}
                {/* Kolonlar eşit satır sayısında değilse boş dolgu: karşılıklı satırlar aynı hizada kalır */}
                {colData.length < rowsPerCol && (
                  <View style={{ flex: rowsPerCol - colData.length }} />
                )}
              </View>
            </React.Fragment>
          ))}
        </View>
        <Disclaimer />
      </View>
    );
  }

  // ── Tablet YATAY (Ana Sayfa): 2 kolon grid, scroll'lu ──
  if (isTablet && isLandscape) {
    const half = Math.ceil(data.length / 2);
    const leftData = data.slice(0, half);
    const rightData = data.slice(half);
    return (
      <View style={styles.container}>
        {showHeader && <Header topRates={topRates} navigation={navigation} />}
        <ScrollView
          style={styles.listContainer}
          contentContainerStyle={{ paddingBottom: bottomPad, alignItems: 'center' }}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.twoColRow}>
            <View style={styles.col}>
              <ListHeader isTablet={isTablet} isLandscape={true} />
              {leftData.map((item, i) => (
                <PriceItem key={`l-${item.code}-${i}`} item={item} isTablet={isTablet} isLandscape={true} />
              ))}
            </View>
            <View style={styles.colDivider} />
            <View style={styles.col}>
              <ListHeader isTablet={isTablet} isLandscape={true} />
              {rightData.map((item, i) => (
                <PriceItem key={`r-${item.code}-${i}`} item={item} isTablet={isTablet} isLandscape={true} />
              ))}
            </View>
          </View>
          <Disclaimer />
        </ScrollView>
      </View>
    );
  }

  // ── Telefon (değişmez) + Tablet DİKEY (ortalanmış tek kolon) ──
  const list = (
    <SectionList
      sections={sections}
      keyExtractor={(item, index) => item.code + index}
      renderItem={({ item }) => <PriceItem item={item} isTablet={isTablet} isLandscape={isLandscape} />}
      renderSectionHeader={() => <ListHeader isTablet={isTablet} isLandscape={isLandscape} />}
      stickySectionHeadersEnabled={true}
      contentContainerStyle={{ paddingBottom: bottomPad }}
      showsVerticalScrollIndicator={false}
      style={styles.listContainer}
      ListFooterComponent={<Disclaimer />}
    />
  );

  return (
    <View style={styles.container}>
      {/* Header opsiyonel */}
      {showHeader && <Header topRates={topRates} navigation={navigation} />}

      {/* Tam genişlik; tablette kolonlar flex ile yayılır (PriceItem/ListHeader içinde) */}
      {list}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: palette.screenBackground,
  },
  listContainer: {
    flex: 1,
  },
  // Tablet: tam genişlik + kolonları flex ile yay (ortadaki boşluk dağılır)
  // NOT: base'deki sabit width'i temizlemek için MERGE değil, TAM DEĞİŞTİRME (ternary) kullanılır.
  rowPadTablet: {
    paddingHorizontal: 32,
  },
  // Dikey tablette fiyatlar kenara yaklaşsın diye daha az yatay padding
  rowPadTabletPortrait: {
    paddingHorizontal: 16,
  },
  colNameTablet: {
    flex: 1.6,
  },
  colTimeTablet: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  colMidTablet: {
    flex: 1.2,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  colRightTablet: {
    flex: 1.2,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  // Tablet pano modu: kolonlar tüm yüksekliği kaplar
  panelWrap: {
    flex: 1,
    flexDirection: 'row',
    width: '100%',
  },
  // Tablet yatay: 2 kolon grid
  twoColRow: {
    flexDirection: 'row',
    width: '100%',
    maxWidth: 1200,
    alignItems: 'flex-start',
  },
  col: {
    flex: 1,
  },
  colDivider: {
    width: 1,
    alignSelf: 'stretch',
    backgroundColor: '#e5e7eb',
  },
  listHeader: {
    flexDirection: 'row',
    backgroundColor: '#f5f5f5',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
    alignItems: 'center',
  },
  listHeaderText: {
    color: '#666666',
    fontSize: 12,
    fontWeight: '900',
  },
  headerName: {
    flex: 1,
    justifyContent: 'center',
  },
  headerTime: {
    width: 50,
    justifyContent: 'center',
  },
  headerMid: {
    width: 95,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  headerRight: {
    width: 95,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  itemContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 60,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
    backgroundColor: '#ffffff',
  },
  nameSection: {
    flex: 1,
    justifyContent: 'center',
    paddingRight: 8,
  },
  timeSection: {
    width: 55,
    alignItems: 'flex-start',
    justifyContent: 'flex-start',
  },
  timeContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  midSection: {
    width: 95,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  rightSection: {
    width: 95,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  productName: {
    color: '#1A1A1A',
    fontSize: 17,
    fontWeight: '900',
    lineHeight: 21,
    fontFamily: 'Roboto_700Bold',
  },
  updateTime: {
    color: '#9ca3af',
    fontSize: 11,
    fontWeight: '400',
    marginLeft: 3,
  },
  priceVal: {
    color: '#1A1A1A',
    fontSize: 18,
    fontWeight: '900',
    fontFamily: 'Roboto_700Bold',
  },
  priceValBold: {
    color: '#1A1A1A',
    fontSize: 18,
    fontWeight: '900',
    fontFamily: 'Roboto_700Bold',
  },
  changeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginTop: 2,
  },
  percentText: {
    fontSize: 11,
    fontWeight: '600',
  },
  emptyRow: {
    height: 16,
    marginTop: 2,
  },
  itemPressed: {
    backgroundColor: '#f3f4f6',
  },
  disclaimerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 20,
    gap: 6,
  },
  disclaimerText: {
    fontSize: 11,
    color: '#9ca3af',
    fontWeight: '500',
  },
});

export default PriceList;
