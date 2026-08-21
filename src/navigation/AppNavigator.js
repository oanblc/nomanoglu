import React from 'react';
import { createStackNavigator } from '@react-navigation/stack';
import BottomTabNavigator from './BottomTabNavigator';
import MarketsScreen from '../screens/MarketsScreen';
import AlarmsScreen from '../screens/AlarmsScreen';
import FavoritesScreen from '../screens/FavoritesScreen';
import AboutScreen from '../screens/AboutScreen';
import ContactScreen from '../screens/ContactScreen';
import NotificationsScreen from '../screens/NotificationsScreen';
import EmployeeLoginScreen from '../screens/EmployeeLoginScreen';
import SubePaneliScreen from '../screens/SubePaneliScreen';
import KYCFormScreen from '../screens/KYCFormScreen';
import IsletmeFiyatlariScreen from '../screens/IsletmeFiyatlariScreen';
import DuyurularScreen from '../screens/DuyurularScreen';
import UrunSorgulaScreen from '../screens/UrunSorgulaScreen';

const Stack = createStackNavigator();

const AppNavigator = () => {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen
        name="MainTabs"
        component={BottomTabNavigator}
      />
      <Stack.Screen
        name="Piyasa"
        component={MarketsScreen}
      />
      <Stack.Screen
        name="Alarmlar"
        component={AlarmsScreen}
      />
      <Stack.Screen
        name="Favorilerim"
        component={FavoritesScreen}
      />
      <Stack.Screen
        name="Hakkimizda"
        component={AboutScreen}
      />
      <Stack.Screen
        name="Iletisim"
        component={ContactScreen}
      />
      <Stack.Screen
        name="Bildirimler"
        component={NotificationsScreen}
      />
      <Stack.Screen
        name="EmployeeLogin"
        component={EmployeeLoginScreen}
      />
      <Stack.Screen
        name="SubePaneli"
        component={SubePaneliScreen}
      />
      <Stack.Screen
        name="KYCForm"
        component={KYCFormScreen}
      />
      <Stack.Screen
        name="IsletmeFiyatlari"
        component={IsletmeFiyatlariScreen}
      />
      <Stack.Screen
        name="Duyurular"
        component={DuyurularScreen}
      />
      <Stack.Screen
        name="UrunSorgula"
        component={UrunSorgulaScreen}
      />
    </Stack.Navigator>
  );
};

export default AppNavigator;
