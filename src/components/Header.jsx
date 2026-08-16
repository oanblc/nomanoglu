import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, StatusBar, Modal, Animated, Dimensions, Linking, ScrollView, Platform, Image } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { FontAwesome5 } from '@expo/vector-icons';
import Ionicons from '@expo/vector-icons/Ionicons';
import Feather from '@expo/vector-icons/Feather';
import AntDesign from '@expo/vector-icons/AntDesign';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { palette, gradient } from '../../theme/colors';
import { typography } from '../../theme/fonts';
import { getUnreadNotificationCount } from '../services/NotificationService';
import { useResponsive } from '../hooks/useResponsive';

const { width } = Dimensions.get('window');
const DRAWER_WIDTH = width * 0.75;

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

const Header = ({ topRates = [], navigation }) => {
  const insets = useSafeAreaInsets();
  const { isTablet } = useResponsive();
  const [drawerVisible, setDrawerVisible] = useState(false);
  const [slideAnim] = useState(new Animated.Value(-DRAWER_WIDTH));
  const [overlayOpacity] = useState(new Animated.Value(0));

  const [notificationCount, setNotificationCount] = useState(0);

  const loadNotificationCount = async () => {
    try {
      const count = await getUnreadNotificationCount();
      setNotificationCount(count);
    } catch (error) {
      console.log('Bildirim sayısı okunamadı:', error);
    }
  };

  useEffect(() => {
    loadNotificationCount();
    if (navigation && navigation.addListener) {
      const unsubscribe = navigation.addListener('focus', loadNotificationCount);
      return unsubscribe;
    }
  }, [navigation]);

  const openDrawer = () => {
    setDrawerVisible(true);
    Animated.parallel([
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.timing(overlayOpacity, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const closeDrawer = () => {
    Animated.parallel([
      Animated.timing(slideAnim, {
        toValue: -DRAWER_WIDTH,
        duration: 250,
        useNativeDriver: true,
      }),
      Animated.timing(overlayOpacity, {
        toValue: 0,
        duration: 250,
        useNativeDriver: true,
      }),
    ]).start(() => setDrawerVisible(false));
  };

  const handleMenuPress = (action) => {
    closeDrawer();
    setTimeout(() => {
      if (action === 'whatsapp') {
        Linking.openURL('https://wa.me/905322904601');
      } else if (action === 'phone') {
        Linking.openURL('tel:+905322904601');
      } else if (action === 'markets' && navigation) {
        navigation.navigate('Piyasa');
      } else if (action === 'alarms' && navigation) {
        navigation.navigate('Alarmlar');
      } else if (action === 'favorites' && navigation) {
        navigation.navigate('Favorilerim');
      } else if (action === 'contact' && navigation) {
        navigation.navigate('Iletisim');
      } else if (action === 'about' && navigation) {
        navigation.navigate('Hakkimizda');
      } else if (action === 'home' && navigation) {
        navigation.navigate('MainTabs', { screen: 'AnaSayfa' });
      } else if (action === 'branchLogin' && navigation) {
        navigation.navigate('EmployeeLogin');
      } else if (action === 'privacy') {
        Linking.openURL('https://www.nomanoglualtin.com/gizlilik-politikasi');
      } else if (action === 'terms') {
        Linking.openURL('https://www.nomanoglualtin.com/kullanim-kosullari');
      }
    }, 300);
  };

  return (
    <>
      <LinearGradient
        colors={gradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={[styles.container, { paddingTop: insets.top > 0 ? insets.top : 40 }]}
      >
        <StatusBar barStyle="dark-content" backgroundColor={palette.headerGradientStart} />
        
        {/* Top Bar */}
        <View style={styles.topBar}>
          <TouchableOpacity style={styles.iconButton} onPress={openDrawer}>
            <Ionicons name="menu" size={28} color={palette.headerText} />
          </TouchableOpacity>
          
          <View style={styles.logoContainer}>
            <Image 
              source={require('../../assets/logo.png')} 
              style={styles.headerLogoImage}
              resizeMode="contain"
            />
          </View>
          
          <TouchableOpacity
            style={styles.iconButton}
            onPress={() => navigation && navigation.navigate('Bildirimler')}
          >
            <Feather name="bell" size={26} color={palette.headerText} />
            {notificationCount > 0 && (
              <View style={styles.notificationBadge}>
                <Text style={styles.notificationBadgeText}>
                  {notificationCount > 99 ? '99+' : notificationCount}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        </View>

        {/* Logo altı çizgi */}
        <View style={styles.headerDivider} />

        {/* Hero Rates - Scrollable */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.heroRatesScroll}
          contentContainerStyle={styles.heroRatesContent}
        >
          {topRates.map((rate, index) => {
            // Spread hesapla
            const spreadInfo = calculateSpreadPercent(rate.buying, rate.selling);
            const spreadPercent = `%${spreadInfo.percent}`;
            const spreadColor = spreadInfo.isPositive ? '#16a34a' : '#dc2626';

            const isLastItem = index === topRates.length - 1;

            return (
              <View
                key={index}
                style={[styles.heroCard, isTablet && styles.heroCardTablet, isLastItem && { borderRightWidth: 0 }]}
              >
                <Text style={[styles.heroSymbol, typography.heroSymbol, isTablet && { fontSize: 14 }]} numberOfLines={1}>{(rate.name || rate.symbol)?.toUpperCase()}</Text>

                <View style={styles.heroPricesRow}>
                  <View style={styles.heroPriceCol}>
                    <Text style={[styles.heroPriceLabel, isTablet && { fontSize: 11 }]}>Alış</Text>
                    <Text style={[styles.heroPriceText, isTablet && { fontSize: 15 }]} numberOfLines={1}>
                      {rate.buying || rate.price}
                    </Text>
                  </View>
                  <View style={styles.heroPriceCol}>
                    <Text style={[styles.heroPriceLabel, isTablet && { fontSize: 11 }]}>Satış</Text>
                    <Text style={[styles.heroPriceText, isTablet && { fontSize: 15 }]} numberOfLines={1}>
                      {rate.selling || rate.price}
                    </Text>
                  </View>
                </View>

                {/* Alış altında yüzde, Satış altında üçgen */}
                <View style={styles.heroFooterRow}>
                  <View style={styles.heroPriceCol}>
                    <Text style={[styles.percentText, { color: spreadColor }]}>
                      {spreadPercent}
                    </Text>
                  </View>
                  <View style={[styles.heroPriceCol, styles.heroFooterRightCol]}>
                    <FontAwesome5
                      name={spreadInfo.isPositive ? 'caret-up' : 'caret-down'}
                      size={18}
                      color={spreadColor}
                    />
                  </View>
                </View>
              </View>
            );
          })}
        </ScrollView>
      </LinearGradient>

      {/* Drawer Menu */}
      <Modal
        visible={drawerVisible}
        transparent
        animationType="none"
        onRequestClose={closeDrawer}
      >
        <View style={styles.modalContainer}>
          <Animated.View 
            style={[
              styles.drawer,
              { transform: [{ translateX: slideAnim }] }
            ]}
          >
            <View style={styles.drawerContainer}>
              {/* Header - Sarı Arka Plan */}
              <LinearGradient
                colors={['#F3BA1C', '#F3BA1C']}
                style={[styles.drawerHeader, { paddingTop: insets.top }]}
              >
                <View style={styles.drawerHeaderRow}>
                  <Image
                    source={require('../../assets/logo.png')}
                    style={styles.drawerLogoImg}
                    resizeMode="contain"
                  />
                  <TouchableOpacity onPress={closeDrawer} style={styles.closeBtnSmall}>
                    <AntDesign name="close" size={14} color="#1A1A1A" />
                  </TouchableOpacity>
                </View>
              </LinearGradient>

              {/* Menu - Liste */}
              <View style={styles.menuContainer}>
                {/* Navigation Items - Alt Alta */}
                <View style={styles.menuList}>
                  <TouchableOpacity style={styles.menuItem} onPress={() => handleMenuPress('home')}>
                    <View style={styles.menuIconBox}>
                      <FontAwesome5 name="home" size={16} color="#F3BA1C" />
                    </View>
                    <Text style={styles.menuItemText}>Ana Sayfa</Text>
                    <FontAwesome5 name="chevron-right" size={12} color="#D1D5DB" />
                  </TouchableOpacity>

                  <TouchableOpacity style={styles.menuItem} onPress={() => handleMenuPress('markets')}>
                    <View style={styles.menuIconBox}>
                      <FontAwesome5 name="chart-line" size={16} color="#F3BA1C" />
                    </View>
                    <Text style={styles.menuItemText}>Piyasalar</Text>
                    <FontAwesome5 name="chevron-right" size={12} color="#D1D5DB" />
                  </TouchableOpacity>

                  <TouchableOpacity style={styles.menuItem} onPress={() => handleMenuPress('favorites')}>
                    <View style={styles.menuIconBox}>
                      <FontAwesome5 name="star" size={16} color="#F3BA1C" />
                    </View>
                    <Text style={styles.menuItemText}>Favoriler</Text>
                    <FontAwesome5 name="chevron-right" size={12} color="#D1D5DB" />
                  </TouchableOpacity>

                  <TouchableOpacity style={styles.menuItem} onPress={() => handleMenuPress('alarms')}>
                    <View style={styles.menuIconBox}>
                      <FontAwesome5 name="bell" size={16} color="#F3BA1C" />
                    </View>
                    <Text style={styles.menuItemText}>Alarmlar</Text>
                    <FontAwesome5 name="chevron-right" size={12} color="#D1D5DB" />
                  </TouchableOpacity>

                  <TouchableOpacity style={styles.menuItem} onPress={() => handleMenuPress('about')}>
                    <View style={styles.menuIconBox}>
                      <FontAwesome5 name="building" size={16} color="#6B7280" />
                    </View>
                    <Text style={styles.menuItemText}>Hakkımızda</Text>
                    <FontAwesome5 name="chevron-right" size={12} color="#D1D5DB" />
                  </TouchableOpacity>

                  <TouchableOpacity style={styles.menuItem} onPress={() => handleMenuPress('contact')}>
                    <View style={styles.menuIconBox}>
                      <FontAwesome5 name="envelope" size={16} color="#6B7280" />
                    </View>
                    <Text style={styles.menuItemText}>İletişim</Text>
                    <FontAwesome5 name="chevron-right" size={12} color="#D1D5DB" />
                  </TouchableOpacity>

                </View>

                {/* Legal Links */}
                <View style={styles.legalSection}>
                  <TouchableOpacity style={styles.legalItem} onPress={() => handleMenuPress('privacy')}>
                    <FontAwesome5 name="shield-alt" size={12} color="#9CA3AF" />
                    <Text style={styles.legalText}>Gizlilik Politikası</Text>
                  </TouchableOpacity>
                  <Text style={styles.legalDivider}>|</Text>
                  <TouchableOpacity style={styles.legalItem} onPress={() => handleMenuPress('terms')}>
                    <FontAwesome5 name="file-contract" size={12} color="#9CA3AF" />
                    <Text style={styles.legalText}>Kullanım Koşulları</Text>
                  </TouchableOpacity>
                </View>

                {/* Contact Buttons */}
                <View style={styles.contactSection}>
                  <TouchableOpacity
                    style={styles.contactBtn}
                    onPress={() => handleMenuPress('whatsapp')}
                  >
                    <FontAwesome5 name="whatsapp" size={16} color="#1A1A1A" />
                    <Text style={[styles.contactBtnLabel, { color: '#1A1A1A' }]}>WhatsApp</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.contactBtn, styles.contactBtnAlt]}
                    onPress={() => handleMenuPress('phone')}
                  >
                    <FontAwesome5 name="phone-alt" size={14} color="#FFF" />
                    <Text style={styles.contactBtnLabel}>Ara</Text>
                  </TouchableOpacity>
                </View>

                <TouchableOpacity
                  style={styles.branchLoginBtn}
                  onPress={() => handleMenuPress('branchLogin')}
                >
                  <View style={styles.branchLoginIconBox}>
                    <FontAwesome5 name="door-open" size={isTablet ? 20 : 15} color="#F3BA1C" />
                  </View>
                  <Text style={[styles.branchLoginBtnText, isTablet && { fontSize: 16 }]}>Şube Girişi</Text>
                  <FontAwesome5 name="chevron-right" size={12} color="#D1D5DB" />
                </TouchableOpacity>
              </View>

            </View>
          </Animated.View>

          <Animated.View 
            style={[
              styles.overlay,
              { opacity: overlayOpacity }
            ]}
          >
            <TouchableOpacity 
              style={{ flex: 1 }}
              activeOpacity={1}
              onPress={closeDrawer}
            />
          </Animated.View>
        </View>
      </Modal>

    </>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingBottom: 0,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 0,
    minHeight: 10,
  },
  logoContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: -60,
  },
  headerLogoImage: {
    width: 180,
    height: 180,
  },
  logo: {
    color: palette.headerText,
  },
  subtitle: {
    color: palette.headerText,
    fontSize: 11,
    letterSpacing: 3,
    marginTop: 2,
    fontWeight: '300',
  },
  iconButton: {
    padding: 5,
    position: 'relative',
  },
  notificationBadge: {
    position: 'absolute',
    top: -6,
    right: -10,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#EF4444',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  notificationBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  headerDivider: {
    height: 1,
    backgroundColor: 'rgba(0,0,0,0.1)',
  },
  heroRatesScroll: {
  },
  heroRatesContent: {
    paddingVertical: 10,
    paddingHorizontal: 10,
  },
  heroCard: {
    width: 155,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginRight: 8,
    borderRightWidth: 1.5,
    borderRightColor: 'rgba(0,0,0,0.15)',
  },
  heroCardTablet: {
    width: 200,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginRight: 12,
  },
  heroSymbol: {
    color: palette.heroSymbol,
    marginBottom: 4,
    fontSize: 11,
    fontWeight: '600',
  },
  heroPricesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 4,
  },
  heroPriceCol: {
    flex: 1,
  },
  heroPriceLabel: {
    fontSize: 9,
    color: 'rgba(0,0,0,0.6)',
    marginBottom: 2,
  },
  heroPriceText: {
    color: palette.headerText,
    fontSize: 12,
    fontWeight: '600',
  },
  heroFooterRow: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroFooterRightCol: {
    alignItems: 'flex-start',
  },
  percentText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1A1A1A', // Siyah
  },
  arrowIcon: {
    width: 20,
    height: 20,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  // Drawer Styles
  modalContainer: {
    flex: 1,
    flexDirection: 'row',
  },
  drawer: {
    width: DRAWER_WIDTH,
    backgroundColor: '#FFFFFF',
    height: '100%',
    shadowColor: '#000',
    shadowOffset: { width: 4, height: 0 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 20,
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  // Modern Drawer Styles
  drawerContainer: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  drawerHeaderSection: {
    paddingHorizontal: 20,
    paddingBottom: 20,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  drawerHeaderContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  drawerLogo: {
    width: 140,
    height: 45,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(26, 26, 26, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  drawerTagline: {
    fontSize: 12,
    color: '#1A1A1A',
    fontWeight: '500',
    opacity: 0.7,
  },
  menuScrollView: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  menuScrollContent: {
    paddingTop: 20,
    paddingHorizontal: 16,
    paddingBottom: 20,
  },
  menuSection: {
    marginBottom: 24,
  },
  menuSectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: '#9CA3AF',
    letterSpacing: 1.2,
    marginBottom: 12,
    marginLeft: 4,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 12,
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    marginBottom: 8,
  },
  menuItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  menuIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  menuItemText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1F2937',
  },
  socialRow: {
    flexDirection: 'row',
    gap: 12,
  },
  socialBtn: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  contactCard: {
    backgroundColor: '#F3BA1C',
    borderRadius: 16,
    padding: 16,
    marginTop: 8,
  },
  contactCardTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1A1A1A',
    marginBottom: 12,
  },
  contactBtns: {
    flexDirection: 'row',
    gap: 10,
  },
  contactBtnWhatsapp: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1A1A1A',
    paddingVertical: 12,
    borderRadius: 10,
    gap: 8,
  },
  contactBtnCall: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1A1A1A',
    paddingVertical: 12,
    borderRadius: 10,
    gap: 8,
  },
  contactBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  drawerFooter: {
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
    alignItems: 'center',
  },
  footerVersion: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6B7280',
    marginBottom: 2,
  },
  footerCopyright: {
    fontSize: 10,
    color: '#9CA3AF',
  },
  // Compact Sidebar Styles
  drawerHeader: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    justifyContent: 'center',
  },
  drawerHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  drawerLogoImg: {
    width: 160,
    height: 58,
  },
  closeBtnSmall: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(26, 26, 26, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  menuContainer: {
    flex: 1,
    paddingHorizontal: 12,
    paddingTop: 12,
  },
  menuList: {
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    backgroundColor: '#F9FAFB',
    borderRadius: 10,
    marginBottom: 6,
  },
  menuIconBox: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#FFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  menuItemText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: '#1F2937',
  },
  legalSection: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  legalItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  legalText: {
    fontSize: 11,
    color: '#9CA3AF',
    fontWeight: '500',
  },
  legalDivider: {
    fontSize: 11,
    color: '#D1D5DB',
    marginHorizontal: 8,
  },
  contactSection: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  contactBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F3BA1C',
    paddingVertical: 12,
    borderRadius: 10,
    gap: 8,
  },
  contactBtnAlt: {
    backgroundColor: '#1A1A1A',
  },
  contactBtnLabel: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '600',
  },
  branchLoginBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    backgroundColor: '#F9FAFB',
    borderRadius: 10,
    marginTop: 10,
  },
  branchLoginIconBox: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#FFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  branchLoginBtnText: {
    flex: 1,
    color: '#1F2937',
    fontSize: 14,
    fontWeight: '600',
  },
  drawerFooterCompact: {
    paddingVertical: 10,
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  footerText: {
    fontSize: 11,
    color: '#9CA3AF',
  },
});

export default Header;
