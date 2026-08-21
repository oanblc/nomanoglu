import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, StatusBar, ScrollView } from 'react-native';
import { FontAwesome5 } from '@expo/vector-icons';
import { palette } from '../../theme/colors';
import { API_URL } from '../config';
import { getEmployeeToken } from '../utils/employeeToken';
import { getLastSeenAnnouncementAt, countUnreadAnnouncements } from '../utils/announcementsSeen';
import { useResponsive } from '../hooks/useResponsive';
import PanelHeader from '../components/PanelHeader';

// Yeni şube işlemleri buraya eklenir — her biri kart olarak listelenir.
const PANEL_CARDS = [
  {
    key: 'kycform',
    title: 'Müşteri Formu',
    subtitle: 'Yeni müşteri tanı formu',
    icon: 'file-alt',
    route: 'KYCForm',
  },
  {
    key: 'isletmefiyatlari',
    title: 'İşletme Fiyatları',
    subtitle: 'Şube içi alış/satış fiyatları',
    icon: 'coins',
    route: 'IsletmeFiyatlari',
  },
  {
    key: 'urunsorgula',
    title: 'Ürün Sorgula',
    subtitle: 'Fotoğrafla şubeler arası stok ara',
    icon: 'camera',
    route: 'UrunSorgula',
  },
];

const SubePaneliScreen = ({ navigation }) => {
  const { isTablet } = useResponsive();
  const styles = useMemo(() => makeStyles(isTablet), [isTablet]);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    const checkAnnouncements = async () => {
      const token = await getEmployeeToken();
      if (!token) return;
      try {
        const res = await fetch(`${API_URL}/api/announcements`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const result = await res.json();
        if (result.success) {
          const lastSeen = await getLastSeenAnnouncementAt();
          setUnreadCount(countUnreadAnnouncements(result.data, lastSeen));
        }
      } catch (error) {
        console.log('Duyuru sayısı kontrol hatası:', error);
      }
    };

    checkAnnouncements();
    const unsubscribe = navigation.addListener('focus', checkAnnouncements);
    return unsubscribe;
  }, [navigation]);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={palette.headerGradientStart} />

      <PanelHeader title="Şube Paneli" navigation={navigation} showBack showLogout />

      <ScrollView contentContainerStyle={styles.content}>
        <TouchableOpacity style={styles.announcementRow} onPress={() => navigation.navigate('Duyurular')}>
          <View style={styles.announcementIconBox}>
            <FontAwesome5 name="bullhorn" size={16} color={palette.headerGradientStart} />
          </View>
          <Text style={styles.announcementText}>Duyurular</Text>
          {unreadCount > 0 && (
            <View style={styles.announcementBadge}>
              <Text style={styles.announcementBadgeText}>{unreadCount}</Text>
            </View>
          )}
          <FontAwesome5 name="chevron-right" size={12} color="#D1D5DB" />
        </TouchableOpacity>

        <View style={styles.grid}>
          {PANEL_CARDS.map((card) => (
            <TouchableOpacity
              key={card.key}
              style={styles.card}
              onPress={() => navigation.navigate(card.route)}
            >
              <View style={styles.cardIconCircle}>
                <FontAwesome5 name={card.icon} size={isTablet ? 28 : 24} color={palette.headerGradientStart} />
              </View>
              <Text style={styles.cardTitle}>{card.title}</Text>
              <Text style={styles.cardSubtitle}>{card.subtitle}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </View>
  );
};

const makeStyles = (isTablet) => {
  const fs = (n) => (isTablet ? Math.round(n * 1.15) : n);
  const cardWidth = isTablet ? '31%' : '47%';

  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: '#f8f9fa',
    },
    content: {
      padding: 16,
      paddingBottom: 32,
    },
    announcementRow: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: '#FFFFFF',
      borderRadius: 12,
      paddingVertical: 14,
      paddingHorizontal: 14,
      marginBottom: 16,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.06,
      shadowRadius: 6,
      elevation: 2,
      borderWidth: 1,
      borderColor: '#F3F4F6',
    },
    announcementIconBox: {
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: '#FFF9E6',
      justifyContent: 'center',
      alignItems: 'center',
      marginRight: 12,
    },
    announcementText: {
      flex: 1,
      fontSize: fs(15),
      fontWeight: '700',
      color: '#1F2937',
    },
    announcementBadge: {
      minWidth: 22,
      height: 22,
      borderRadius: 11,
      backgroundColor: '#EF4444',
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: 6,
      marginRight: 10,
    },
    announcementBadgeText: {
      color: '#FFFFFF',
      fontSize: 12,
      fontWeight: '700',
    },
    grid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      gap: isTablet ? 0 : 0,
    },
    card: {
      width: cardWidth,
      backgroundColor: '#FFFFFF',
      borderRadius: 14,
      paddingVertical: isTablet ? 24 : 20,
      paddingHorizontal: 12,
      alignItems: 'center',
      marginBottom: 16,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.06,
      shadowRadius: 6,
      elevation: 2,
      borderWidth: 1,
      borderColor: '#F3F4F6',
    },
    cardIconCircle: {
      width: isTablet ? 64 : 52,
      height: isTablet ? 64 : 52,
      borderRadius: isTablet ? 32 : 26,
      backgroundColor: '#FFF9E6',
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: 12,
    },
    cardTitle: {
      fontSize: fs(14),
      fontWeight: '700',
      color: '#1F2937',
      textAlign: 'center',
      marginBottom: 4,
    },
    cardSubtitle: {
      fontSize: fs(11),
      color: '#6B7280',
      textAlign: 'center',
    },
  });
};

export default SubePaneliScreen;
