import React, { useMemo, useState, useEffect } from 'react';
import { View, StyleSheet, StatusBar } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import PriceList from '../components/PriceList';
import { useWebSocket } from '../hooks/useWebSocket';
import { useResponsive } from '../hooks/useResponsive';
import { palette } from '../../theme/colors';

const FAVORITES_KEY = '@favorites';

// Favori yoksa gösterilecek varsayılan ürün sayısı (listenin ilk N'i)
const DEFAULT_SLIDER_COUNT = 3;


// Initial placeholder - Backend'den yüklenecek
const INITIAL_DATA = [];

const HomeScreen = ({ navigation }) => {
  const { prices, isConnected } = useWebSocket();
  const { isTablet } = useResponsive();
  const [favorites, setFavorites] = useState([]);

  // Favorileri yükle
  const loadFavorites = async () => {
    try {
      const stored = await AsyncStorage.getItem(FAVORITES_KEY);
      if (stored) {
        setFavorites(JSON.parse(stored));
      }
    } catch (error) {
      console.log('Favoriler yüklenemedi:', error);
    }
  };

  useEffect(() => {
    loadFavorites();
    // Sayfa her odaklandığında favorileri yenile
    if (navigation && navigation.addListener) {
      const unsubscribe = navigation.addListener('focus', loadFavorites);
      return unsubscribe;
    }
  }, [navigation]);

  // Combine live data with initial structure or just use live data if available
  const displayData = useMemo(() => {
    if (!prices || prices.length === 0) return INITIAL_DATA;

    // Backend'den gelen fiyat değişim yüzdesini kullan (useWebSocket zaten formatlamış)
    return prices.map(p => {
      return {
        code: p.code,
        name: p.name || p.code,
        buying: p.buying,
        selling: p.selling,
        percent: `%${p.changePercent || '0.00'}`,
        isPositive: p.isPositive,
        hasChange: p.hasChange || false,
        tarih: p.tarih
      };
    });
  }, [prices]);

  // Top rates for Hero section - Favoriler veya listenin ilk N fiyatı
  const topRates = useMemo(() => {
    if (!prices || prices.length === 0) return [];

    // Favori varsa onları (fiyat listesinde bularak) göster
    let source = [];
    if (favorites.length > 0) {
      source = favorites
        .map(f => prices.find(price => price.code === f.code))
        .filter(Boolean);
    }

    // Favori yok VEYA hiçbiri eşleşmedi → listenin ilk N fiyatına dön
    // (tablette geniş şeridi doldurmak için daha fazla göster)
    if (source.length === 0) {
      source = prices.slice(0, isTablet ? 6 : DEFAULT_SLIDER_COUNT);
    }

    return source.map(p => ({
      symbol: p.code,
      name: p.name || p.code,
      buying: p.buying,
      selling: p.selling,
      price: p.selling,
      percent: `%${p.changePercent || '0.00'}`,
      isPositive: p.isPositive
    }));
  }, [prices, favorites, isTablet]);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={palette.headerGradientStart} />
      <PriceList data={displayData} topRates={topRates} navigation={navigation} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: palette.screenBackground,
  },
});

export default HomeScreen;
