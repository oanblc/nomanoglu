import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Linking } from 'react-native';
import { FontAwesome5 } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import HomeScreen from '../screens/HomeScreen';
import { palette } from '../../theme/colors';
import { typography } from '../../theme/fonts';
import { useResponsive } from '../hooks/useResponsive';

const Tab = createBottomTabNavigator();

const BottomTabNavigator = () => {
  const insets = useSafeAreaInsets();
  const { isTablet } = useResponsive();
  // Tabletta tab bar daha hafif büyütülür; ikon/label aşırı küçük görünmesin diye.
  const tabBarHeight = (isTablet ? 76 : 60) + insets.bottom;
  const labelFontSize = isTablet ? 13 : 10;
  const iconSize = isTablet ? 26 : 20;
  const itemMinWidth = isTablet ? 120 : 70;
  const verticalPad = isTablet ? 12 : 8;

  return (
    <Tab.Navigator
      initialRouteName="AnaSayfa"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: '#444444',
        tabBarInactiveTintColor: '#666666',
        tabBarStyle: {
          backgroundColor: '#f9fafb',
          borderTopWidth: 0,
          height: tabBarHeight,
          paddingBottom: insets.bottom > 0 ? insets.bottom + 4 : verticalPad,
          paddingTop: verticalPad,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: -2 },
          shadowOpacity: 0.08,
          shadowRadius: 6,
          elevation: 12,
        },
        tabBarLabelStyle: {
          ...typography.navLabel,
          fontSize: labelFontSize,
          fontWeight: '700',
          marginTop: 2,
        },
        tabBarIconStyle: {
          marginTop: 0,
        },
        tabBarItemStyle: {
          flex: 1,
          minWidth: itemMinWidth,
        },
      }}
    >
      <Tab.Screen
        name="AnaSayfa"
        component={HomeScreen}
        options={{
          tabBarLabel: 'Ana Sayfa',
          tabBarIcon: ({ color, size }) => (
            <FontAwesome5 name="home" size={iconSize} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="Instagram"
        component={HomeScreen}
        listeners={{
          tabPress: (e) => {
            e.preventDefault();
            Linking.openURL('https://www.instagram.com/nomanoglukuyumcu/');
          },
        }}
        options={{
          tabBarLabel: 'Instagram',
          tabBarIcon: ({ focused, size }) => (
            <FontAwesome5 name="instagram" size={iconSize} color="#E4405F" />
          ),
        }}
      />
      <Tab.Screen
        name="TikTok"
        component={HomeScreen}
        listeners={{
          tabPress: (e) => {
            e.preventDefault();
            Linking.openURL('https://www.tiktok.com/@nomanoglukuyumcu');
          },
        }}
        options={{
          tabBarLabel: 'TikTok',
          tabBarIcon: ({ focused, size }) => (
            <FontAwesome5 name="tiktok" size={iconSize} color="#000000" />
          ),
        }}
      />
      <Tab.Screen
        name="WebSite"
        component={HomeScreen}
        listeners={{
          tabPress: (e) => {
            e.preventDefault();
            Linking.openURL('https://www.nomanoglu.com.tr/');
          },
        }}
        options={{
          tabBarLabel: 'Web Sitesi',
          tabBarIcon: ({ focused, size }) => (
            <FontAwesome5 name="globe" size={iconSize} color="#1E90FF" />
          ),
        }}
      />
    </Tab.Navigator>
  );
};

export default BottomTabNavigator;

