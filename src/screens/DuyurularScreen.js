import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator } from 'react-native';
import { palette } from '../../theme/colors';
import { API_URL } from '../config';
import { getEmployeeToken, clearEmployeeToken } from '../utils/employeeToken';
import { setLastSeenAnnouncementAt } from '../utils/announcementsSeen';
import PanelHeader from '../components/PanelHeader';
import { useResponsive } from '../hooks/useResponsive';

const formatDate = (iso) => {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric' });
};

const DuyurularScreen = ({ navigation }) => {
  const { isTablet } = useResponsive();
  const styles = useMemo(() => makeStyles(isTablet), [isTablet]);
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const token = await getEmployeeToken();
      if (!token) {
        navigation.replace('EmployeeLogin');
        return;
      }

      try {
        const res = await fetch(`${API_URL}/api/announcements`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.status === 401 || res.status === 403) {
          await clearEmployeeToken();
          navigation.replace('EmployeeLogin');
          return;
        }
        const result = await res.json();
        if (result.success) {
          setAnnouncements(result.data);
          if (result.data.length > 0) {
            await setLastSeenAnnouncementAt(result.data[0].createdAt);
          }
        }
      } catch (error) {
        console.log('Duyurular yükleme hatası:', error);
      } finally {
        setLoading(false);
      }
    };

    load();
  }, []);

  return (
    <View style={styles.container}>
      <PanelHeader title="Duyurular" navigation={navigation} showBack />

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.inner}>
          {loading && <ActivityIndicator style={styles.loader} color={palette.headerGradientStart} />}

          {!loading && announcements.length === 0 && (
            <Text style={styles.emptyText}>Şu anda görüntülenecek bir duyuru yok.</Text>
          )}

          {announcements.map((item) => (
            <View key={item._id} style={styles.card}>
              <Text style={styles.title}>{item.title}</Text>
              <Text style={styles.date}>{formatDate(item.createdAt)}</Text>
              <Text style={styles.body}>{item.body}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
};

const makeStyles = (isTablet) => {
  const fs = (n) => (isTablet ? Math.round(n * 1.15) : n);

  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: palette.screenBackground,
    },
    content: {
      padding: isTablet ? 24 : 16,
      paddingBottom: 32,
    },
    inner: {
      width: '100%',
      alignSelf: 'center',
      maxWidth: isTablet ? 720 : undefined,
    },
    loader: {
      marginTop: 40,
    },
    emptyText: {
      textAlign: 'center',
      color: '#9CA3AF',
      marginTop: 40,
      fontSize: fs(14),
    },
    card: {
      backgroundColor: '#FFFFFF',
      borderRadius: 14,
      padding: isTablet ? 20 : 16,
      marginBottom: isTablet ? 16 : 12,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.06,
      shadowRadius: 6,
      elevation: 2,
      borderLeftWidth: 4,
      borderLeftColor: palette.headerGradientStart,
    },
    title: {
      fontSize: fs(16),
      fontWeight: '700',
      color: '#1F2937',
      marginBottom: 4,
    },
    date: {
      fontSize: fs(11),
      color: '#9CA3AF',
      marginBottom: 8,
    },
    body: {
      fontSize: fs(14),
      color: '#374151',
      lineHeight: fs(20),
    },
  });
};

export default DuyurularScreen;
