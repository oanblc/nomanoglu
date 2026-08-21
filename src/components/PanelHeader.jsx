import React, { useMemo } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, Image } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { FontAwesome5 } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { palette, gradient } from '../../theme/colors';
import { clearEmployeeToken } from '../utils/employeeToken';
import { useResponsive } from '../hooks/useResponsive';

// Şube Girişi ile açılan tüm ekranlarda (Şube Paneli, İşletme Fiyatları, ...) ortak header.
// showBack: alt sayfalarda geri ok (Müşteri Formu'ndaki gibi).
// showLogout: yalnızca Şube Paneli'nde (oturumu tek bir yerden kapatmak için) çıkış butonu.
const PanelHeader = ({ title, navigation, showBack = false, showLogout = false, onBackPress }) => {
  const insets = useSafeAreaInsets();
  const { isTablet } = useResponsive();
  const styles = useMemo(() => makeStyles(isTablet), [isTablet]);
  const iconSize = isTablet ? 26 : 20;

  const handleLogout = () => {
    Alert.alert('Çıkış', 'Çıkış yapmak istediğinizden emin misiniz?', [
      { text: 'İptal', style: 'cancel' },
      {
        text: 'Çıkış Yap',
        style: 'destructive',
        onPress: async () => {
          await clearEmployeeToken();
          navigation.replace('EmployeeLogin');
        },
      },
    ]);
  };

  return (
    <LinearGradient
      colors={gradient}
      start={{ x: 0, y: 0 }}
      end={{ x: 0, y: 1 }}
      style={[styles.header, { paddingTop: insets.top > 0 ? insets.top : 40 }]}
    >
      <View style={styles.topBar}>
        {showBack ? (
          <TouchableOpacity style={styles.iconButton} onPress={onBackPress || (() => navigation.goBack())}>
            <FontAwesome5 name="arrow-left" size={iconSize} color={palette.headerText} />
          </TouchableOpacity>
        ) : (
          <View style={styles.iconPlaceholder} />
        )}

        <View style={styles.logoContainer}>
          <Image
            source={require('../../assets/logo.png')}
            style={styles.headerLogoImage}
            resizeMode="contain"
          />
        </View>

        {showLogout ? (
          <TouchableOpacity style={styles.iconButton} onPress={handleLogout}>
            <FontAwesome5 name="sign-out-alt" size={iconSize} color={palette.headerText} />
          </TouchableOpacity>
        ) : (
          <View style={styles.iconPlaceholder} />
        )}
      </View>
      <Text style={styles.title}>{title}</Text>
    </LinearGradient>
  );
};

const makeStyles = (isTablet) => {
  const fs = (n) => (isTablet ? Math.round(n * 1.15) : n);
  const logoSize = isTablet ? 234 : 180;

  return StyleSheet.create({
    header: {
      paddingBottom: isTablet ? 22 : 16,
      borderBottomWidth: 1,
      borderBottomColor: 'rgba(0,0,0,0.1)',
    },
    topBar: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: isTablet ? 28 : 20,
      minHeight: 10,
    },
    iconButton: {
      padding: isTablet ? 7 : 5,
    },
    iconPlaceholder: {
      width: isTablet ? 40 : 32,
    },
    logoContainer: {
      alignItems: 'center',
      justifyContent: 'center',
      marginVertical: -(logoSize / 3),
    },
    headerLogoImage: {
      width: logoSize,
      height: logoSize,
    },
    title: {
      fontSize: fs(18),
      fontWeight: '700',
      color: '#1A1A1A',
      textAlign: 'center',
      marginTop: 8,
    },
  });
};

export default PanelHeader;
