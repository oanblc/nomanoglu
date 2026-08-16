import React, { useEffect, useRef, useState } from 'react';
import { View, StyleSheet, StatusBar } from 'react-native';
import io from 'socket.io-client';
import { palette } from '../../theme/colors';
import { API_URL, WS_URL } from '../config';
import { getEmployeeToken, clearEmployeeToken } from '../utils/employeeToken';
import PriceList from '../components/PriceList';
import PanelHeader from '../components/PanelHeader';

const formatPrice = (value, decimals = 0) => {
  if (value === null || value === undefined || isNaN(value)) return '-';
  const decimalPlaces = Math.max(0, Math.min(4, parseInt(decimals) || 0));
  return new Intl.NumberFormat('tr-TR', {
    minimumFractionDigits: decimalPlaces,
    maximumFractionDigits: decimalPlaces,
  }).format(value);
};

const mapBusinessPrices = (list) => {
  return [...(list || [])]
    .sort((a, b) => (a.order ?? 999) - (b.order ?? 999))
    .map((p) => ({
      code: p.code,
      name: p.name || p.code,
      buying: formatPrice(p.businessAlis, p.decimals),
      selling: formatPrice(p.businessSatis, p.decimals),
    }));
};

const IsletmeFiyatlariScreen = ({ navigation }) => {
  const [prices, setPrices] = useState([]);
  const socketRef = useRef(null);

  // Auth guard: token yoksa bu korumalı ekran hiç açılmasın, giriş ekranına dön.
  useEffect(() => {
    const start = async () => {
      const token = await getEmployeeToken();
      if (!token) {
        navigation.replace('EmployeeLogin');
        return;
      }

      try {
        const res = await fetch(`${API_URL}/api/business/prices`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.status === 401 || res.status === 403) {
          await clearEmployeeToken();
          navigation.replace('EmployeeLogin');
          return;
        }
        const result = await res.json();
        if (result.success) {
          setPrices(mapBusinessPrices(result.data));
        }
      } catch (error) {
        console.log('İşletme fiyatları yükleme hatası:', error);
      }

      socketRef.current = io(WS_URL, {
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionDelay: 1000,
        reconnectionAttempts: 5,
        timeout: 10000,
      });

      socketRef.current.on('connect', () => {
        socketRef.current.emit('joinBusinessRoom', token, () => {});
      });

      socketRef.current.on('businessPriceUpdate', (data) => {
        if (data?.prices) setPrices(mapBusinessPrices(data.prices));
      });
    };

    start();

    return () => {
      socketRef.current?.disconnect();
    };
  }, []);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={palette.headerGradientStart} />

      <PanelHeader title="İşletme Fiyatları" navigation={navigation} showBack />

      <View style={styles.listContainer}>
        <PriceList data={prices} topRates={[]} showHeader={false} navigation={navigation} panel />
      </View>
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
});

export default IsletmeFiyatlariScreen;
