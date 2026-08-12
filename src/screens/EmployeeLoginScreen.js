import React, { useState, useEffect, useMemo } from 'react';
import {
  View, Text, StyleSheet, TextInput, TouchableOpacity,
  StatusBar, Alert, ActivityIndicator, KeyboardAvoidingView, Platform, Image
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { FontAwesome5 } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { palette, gradient } from '../../theme/colors';
import { API_URL } from '../config';
import { getEmployeeToken, setEmployeeToken } from '../utils/employeeToken';
import { useResponsive } from '../hooks/useResponsive';

const EmployeeLoginScreen = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const { isTablet } = useResponsive();
  const styles = useMemo(() => makeStyles(isTablet), [isTablet]);
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const token = await getEmployeeToken();
        if (token) {
          navigation.replace('KYCForm');
        }
      } catch (error) {
        console.log('Auth check hatasi:', error);
      } finally {
        setChecking(false);
      }
    };
    checkAuth();
  }, []);

  const handleLogin = async () => {
    if (!password.trim()) {
      Alert.alert('Hata', 'Lütfen şifre girin');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${API_URL}/api/auth/employee-login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: password.trim() })
      });

      const data = await response.json();

      if (data.success) {
        await setEmployeeToken(data.token);
        navigation.replace('KYCForm');
      } else {
        Alert.alert('Hata', data.message || 'Geçersiz şifre');
      }
    } catch (error) {
      console.error('Login hatası:', error);
      Alert.alert('Hata', 'Bağlantı hatası. Lütfen tekrar deneyin.');
    } finally {
      setLoading(false);
    }
  };

  if (checking) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={palette.headerGradientStart} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={palette.headerGradientStart} />

      <LinearGradient
        colors={gradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={[styles.header, { paddingTop: insets.top > 0 ? insets.top : 40 }]}
      >
        <View style={styles.topBar}>
          <TouchableOpacity style={styles.iconButton} onPress={() => navigation.goBack()}>
            <FontAwesome5 name="arrow-left" size={20} color={palette.headerText} />
          </TouchableOpacity>
          <View style={styles.logoContainer}>
            <Image
              source={require('../../assets/logo.png')}
              style={styles.headerLogoImage}
              resizeMode="contain"
            />
          </View>
          <View style={{ width: 32 }} />
        </View>
      </LinearGradient>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.content}
      >
        <View style={styles.loginCard}>
          <View style={styles.iconCircle}>
            <FontAwesome5 name="lock" size={isTablet ? 40 : 32} color={palette.headerGradientStart} />
          </View>

          <Text style={styles.title}>Çalışan Girişi</Text>
          <Text style={styles.subtitle}>Müşteri tanı formuna erişmek için şifrenizi girin</Text>

          <TextInput
            style={styles.input}
            placeholder="Şifre"
            placeholderTextColor="#9ca3af"
            secureTextEntry
            value={password}
            onChangeText={setPassword}
            onSubmitEditing={handleLogin}
            returnKeyType="go"
          />

          <TouchableOpacity
            style={[styles.loginButton, loading && styles.loginButtonDisabled]}
            onPress={handleLogin}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator size="small" color="#1A1A1A" />
            ) : (
              <>
                <FontAwesome5 name="sign-in-alt" size={16} color="#1A1A1A" style={{ marginRight: 8 }} />
                <Text style={styles.loginButtonText}>Giriş Yap</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
};

// Tablette kart ~480px'te ortalanır, fontlar ~%18 büyür
const makeStyles = (isTablet) => {
  const fs = (n) => (isTablet ? Math.round(n * 1.18) : n);
  return StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa'
  },
  header: {
    paddingBottom: 0,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.1)'
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 0,
    minHeight: 10
  },
  iconButton: {
    padding: 5
  },
  logoContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: -60
  },
  headerLogoImage: {
    width: 180,
    height: 180
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24
  },
  loginCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: isTablet ? 32 : 24,
    ...(isTablet ? { maxWidth: 480, width: '100%', alignSelf: 'center' } : null),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 3,
    borderLeftWidth: 4,
    borderLeftColor: palette.headerGradientStart,
    alignItems: 'center'
  },
  iconCircle: {
    width: isTablet ? 88 : 72,
    height: isTablet ? 88 : 72,
    borderRadius: isTablet ? 44 : 36,
    backgroundColor: '#FFF9E6',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16
  },
  title: {
    fontSize: fs(22),
    fontWeight: '700',
    color: '#1f2937',
    marginBottom: 8
  },
  subtitle: {
    fontSize: fs(14),
    color: '#6b7280',
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: fs(20)
  },
  input: {
    width: '100%',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 14,
    fontSize: fs(16),
    color: '#111827',
    backgroundColor: '#f9fafb',
    marginBottom: 16
  },
  loginButton: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: palette.headerGradientStart,
    borderRadius: 25,
    paddingVertical: 14,
    shadowColor: palette.headerGradientStart,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 4
  },
  loginButtonDisabled: {
    opacity: 0.7
  },
  loginButtonText: {
    color: '#1A1A1A',
    fontSize: fs(16),
    fontWeight: '700',
    letterSpacing: 0.5
  }
  });
};

export default EmployeeLoginScreen;
