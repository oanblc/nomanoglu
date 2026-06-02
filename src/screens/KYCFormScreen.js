import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity,
  StatusBar, Alert, ActivityIndicator, Image, Platform, KeyboardAvoidingView,
  Modal, FlatList, Dimensions
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { FontAwesome5 } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { palette, gradient } from '../../theme/colors';
import { API_URL } from '../config';
import MasakResultModal from '../components/MasakResultModal';
import ResponsiveContainer from '../components/ResponsiveContainer';
import { useResponsive } from '../hooks/useResponsive';

const EMPLOYEE_TOKEN_KEY = '@employee_token';

const KYCFormScreen = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const { isTablet } = useResponsive();
  // Form state
  const [fullName, setFullName] = useState('');
  const [identityNumber, setIdentityNumber] = useState('');
  const [phone, setPhone] = useState('');
  const [occupation, setOccupation] = useState('');
  const [address, setAddress] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [branchId, setBranchId] = useState('');
  const [transactionType, setTransactionType] = useState('alis');
  const [totalAmount, setTotalAmount] = useState('');
  const [details, setDetails] = useState('');
  const [additionalInfo] = useState('');
  const [kvkkConsent, setKvkkConsent] = useState(false);

  const [idCardFront, setIdCardFront] = useState(null);
  const [idCardBack, setIdCardBack] = useState(null);

  // UI state
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(false);
  const [showBranchPicker, setShowBranchPicker] = useState(false);
  // MASAK sonuç modalı
  const [masakResult, setMasakResult] = useState(null); // { matched, status, score, matches[] }
  const [masakSource, setMasakSource] = useState('check'); // 'check' | 'submit'

  // Camera state
  const [showCamera, setShowCamera] = useState(false);
  const [cameraSide, setCameraSide] = useState('front');
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const cameraRef = useRef(null);
  const framePositionRef = useRef({ x: 0, y: 0, width: 0, height: 0 });

  useEffect(() => {
    const fetchBranches = async () => {
      try {
        const res = await fetch(`${API_URL}/api/branches`);
        const data = await res.json();
        if (data.success) setBranches(data.data);
      } catch (error) {
        console.error('Şube yükleme hatası:', error);
      }
    };
    fetchBranches();
  }, []);

  const getEmployeeToken = async () => {
    return await AsyncStorage.getItem(EMPLOYEE_TOKEN_KEY);
  };

  // Telefon numarası maskeleme: 0555 555 55 55
  const formatPhone = (text) => {
    const digits = text.replace(/\D/g, '').slice(0, 11);
    let formatted = '';
    if (digits.length > 0) formatted = digits.slice(0, 4);
    if (digits.length > 4) formatted += ' ' + digits.slice(4, 7);
    if (digits.length > 7) formatted += ' ' + digits.slice(7, 9);
    if (digits.length > 9) formatted += ' ' + digits.slice(9, 11);
    return formatted;
  };

  // Tutar formatlama: 120000 → 120.000 veya 120000,50 → 120.000,50
  const formatAmount = (text) => {
    // Sadece rakam ve virgül bırak
    let cleaned = text.replace(/[^0-9,]/g, '');
    // Birden fazla virgül varsa sadece ilkini tut
    const parts = cleaned.split(',');
    let intPart = parts[0];
    const decPart = parts.length > 1 ? parts[1].slice(0, 2) : null;
    // Binlik nokta ekle
    intPart = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return decPart !== null ? `${intPart},${decPart}` : intPart;
  };

  // Kimlik kartı fotoğrafını standart boyut ve formata getir
  const standardizeIdImage = async (uri) => {
    const manipulated = await ImageManipulator.manipulateAsync(
      uri,
      [{ resize: { width: 900 } }],
      { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG, base64: true }
    );
    return `data:image/jpeg;base64,${manipulated.base64}`;
  };

  const openCamera = async (side) => {
    if (!cameraPermission?.granted) {
      const result = await requestCameraPermission();
      if (!result.granted) {
        Alert.alert('Hata', 'Kamera izni verilmedi');
        return;
      }
    }
    setCameraSide(side);
    setShowCamera(true);
  };

  const capturePhoto = async () => {
    if (!cameraRef.current) return;
    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.9 });

      const screenW = Dimensions.get('window').width;
      const screenH = Dimensions.get('window').height;
      const photoW = photo.width;
      const photoH = photo.height;
      const frame = framePositionRef.current;

      // Kamera preview "cover" modunda - ölçek ve offset hesapla
      const screenAspect = screenW / screenH;
      const photoAspect = photoW / photoH;

      let scale, offsetX, offsetY;
      if (photoAspect > screenAspect) {
        // Fotoğraf daha geniş - yükseklik sığar, genişlik kırpılır
        scale = photoH / screenH;
        offsetX = (photoW - screenW * scale) / 2;
        offsetY = 0;
      } else {
        // Fotoğraf daha uzun - genişlik sığar, yükseklik kırpılır
        scale = photoW / screenW;
        offsetX = 0;
        offsetY = (photoH - screenH * scale) / 2;
      }

      // Çerçeve ekran koordinatlarını fotoğraf koordinatlarına dönüştür
      const cropX = Math.max(0, Math.round(offsetX + frame.x * scale));
      const cropY = Math.max(0, Math.round(offsetY + frame.y * scale));
      const cropW = Math.min(Math.round(frame.width * scale), photoW - cropX);
      const cropH = Math.min(Math.round(frame.height * scale), photoH - cropY);

      setShowCamera(false);

      const manipulated = await ImageManipulator.manipulateAsync(
        photo.uri,
        [
          { crop: { originX: cropX, originY: cropY, width: cropW, height: cropH } },
          { resize: { width: 900 } }
        ],
        { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG, base64: true }
      );

      const base64 = `data:image/jpeg;base64,${manipulated.base64}`;
      if (cameraSide === 'front') setIdCardFront(base64);
      else setIdCardBack(base64);
    } catch (error) {
      console.error('Fotoğraf çekme hatası:', error);
      Alert.alert('Hata', 'Fotoğraf çekilemedi. Lütfen tekrar deneyin.');
    }
  };

  const pickImage = async (side) => {
    Alert.alert(
      'Kimlik Görseli',
      `Kimlik ${side === 'front' ? 'ön yüz' : 'arka yüz'} görseli için`,
      [
        {
          text: 'Kamera ile Çek',
          onPress: () => openCamera(side)
        },
        {
          text: 'Galeriden Seç',
          onPress: async () => {
            const result = await ImagePicker.launchImageLibraryAsync({
              mediaTypes: ['images'],
              quality: 0.8,
              allowsEditing: true,
              aspect: [16, 10],
            });
            if (!result.canceled) {
              const base64 = await standardizeIdImage(result.assets[0].uri);
              if (side === 'front') setIdCardFront(base64);
              else setIdCardBack(base64);
            }
          }
        },
        { text: 'İptal', style: 'cancel' }
      ]
    );
  };



  // Türkçe format tutarı sayıya çevir (virgül → nokta)
  const parseTurkishAmount = (value) => {
    if (!value) return NaN;
    // "85.000,50" → "85000.50"
    const cleaned = value.toString().replace(/\./g, '').replace(',', '.');
    return parseFloat(cleaned);
  };

  const validateForm = () => {
    if (!fullName.trim()) return 'İsim Soyisim zorunludur';
    if (!identityNumber.trim() || identityNumber.length !== 11) return 'TC/Vergi No 11 hane olmalıdır';
    if (!phone.trim()) return 'Telefon zorunludur';
    if (!address.trim()) return 'Adres zorunludur';
    if (!branchId) return 'Şube seçimi zorunludur';
    if (!totalAmount || isNaN(parseTurkishAmount(totalAmount))) return 'Geçerli bir tutar girin';
    if (!kvkkConsent) return 'KVKK onayı zorunludur';
    return null;
  };

  const handleSubmit = async () => {
    const error = validateForm();
    if (error) {
      Alert.alert('Eksik Bilgi', error);
      return;
    }

    setLoading(true);
    try {
      const token = await getEmployeeToken();
      if (!token) {
        Alert.alert('Oturum Süresi Doldu', 'Lütfen tekrar giriş yapın');
        navigation.replace('EmployeeLogin');
        return;
      }

      const response = await fetch(`${API_URL}/api/transactions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          fullName: fullName.trim(),
          identityNumber: identityNumber.trim(),
          phone: phone.trim(),
          occupation: occupation.trim(),
          address: address.trim(),
          date,
          branchId,
          transactionType,
          totalAmount: parseTurkishAmount(totalAmount),
          details: details.trim(),
          additionalInfo: additionalInfo.trim(),
          kvkkConsent,
          idCardFront: idCardFront || '',
          idCardBack: idCardBack || ''
        })
      });

      const data = await response.json();

      if (data.success) {
        Alert.alert(
          'Başarılı',
          'Müşteri tanı formu başarıyla gönderildi',
          [{ text: 'Tamam', onPress: () => resetForm() }]
        );
      } else if (response.status === 403 && data.blocked) {
        // MASAK yaptırım eşleşmesi — işlem engellendi. Form sıfırlanmaz, modal açılır.
        setMasakSource('submit');
        setMasakResult({
          matched: true,
          status: 'blocked',
          score: data.matches?.[0]?.score,
          matches: data.matches || []
        });
      } else if (response.status === 401) {
        await AsyncStorage.removeItem(EMPLOYEE_TOKEN_KEY);
        navigation.replace('EmployeeLogin');
      } else {
        Alert.alert('Hata', data.message || 'Form gönderilemedi');
      }
    } catch (error) {
      console.error('Form gönderme hatası:', error);
      Alert.alert('Hata', 'Bağlantı hatası. Lütfen tekrar deneyin.');
    } finally {
      setLoading(false);
    }
  };

  // MASAK ön sorgusu: işlem oluşturmadan ad/TCKN'yi yaptırım listesine karşı kontrol et
  const handleMasakCheck = async () => {
    if (!fullName.trim() && (!identityNumber.trim() || identityNumber.length !== 11)) {
      Alert.alert('Eksik Bilgi', 'Sorgu için isim veya 11 haneli TC/Vergi No girin');
      return;
    }
    setChecking(true);
    try {
      const token = await getEmployeeToken();
      if (!token) {
        Alert.alert('Oturum Süresi Doldu', 'Lütfen tekrar giriş yapın');
        navigation.replace('EmployeeLogin');
        return;
      }
      const response = await fetch(`${API_URL}/api/masak/check`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ fullName: fullName.trim(), identityNumber: identityNumber.trim() })
      });
      const data = await response.json();
      if (response.status === 401) {
        await AsyncStorage.removeItem(EMPLOYEE_TOKEN_KEY);
        navigation.replace('EmployeeLogin');
        return;
      }
      if (data.success && data.matched) {
        setMasakSource('check');
        setMasakResult({
          matched: true,
          status: 'blocked',
          score: data.score,
          matches: data.matches || []
        });
      } else if (data.success) {
        setMasakSource('check');
        setMasakResult({
          matched: false,
          status: 'cleared',
          score: 0,
          matches: []
        });
      } else {
        Alert.alert('Hata', data.message || 'Sorgu yapılamadı');
      }
    } catch (error) {
      Alert.alert('Hata', 'Bağlantı hatası. Lütfen tekrar deneyin.');
    } finally {
      setChecking(false);
    }
  };

  const resetForm = () => {
    setFullName('');
    setIdentityNumber('');
    setPhone('');
    setOccupation('');
    setAddress('');
    setDate(new Date().toISOString().split('T')[0]);
    setBranchId('');
    setTotalAmount('');
    setDetails('');
    setTransactionType('alis');
    setKvkkConsent(false);
    setIdCardFront(null);
    setIdCardBack(null);
  };

  const handleLogout = async () => {
    Alert.alert('Çıkış', 'Çıkış yapmak istediğinizden emin misiniz?', [
      { text: 'İptal', style: 'cancel' },
      {
        text: 'Çıkış Yap',
        style: 'destructive',
        onPress: async () => {
          await AsyncStorage.removeItem(EMPLOYEE_TOKEN_KEY);
          navigation.replace('EmployeeLogin');
        }
      }
    ]);
  };

  const selectedBranch = branches.find(b => (b.id || b._id) === branchId);



  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={palette.headerGradientStart} />

      {/* Header */}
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
          <Text style={styles.headerTitle}>Müşteri Tanı Formu</Text>
          <TouchableOpacity style={styles.iconButton} onPress={handleLogout}>
            <FontAwesome5 name="sign-out-alt" size={20} color={palette.headerText} />
          </TouchableOpacity>
        </View>
      </LinearGradient>

      <ResponsiveContainer maxWidth={640}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1, paddingBottom: insets.bottom }}
      >
        <ScrollView style={styles.scrollView} contentContainerStyle={[styles.scrollContent, { paddingBottom: 30 }]}>

          {/* Kişisel Bilgiler */}
          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Kişisel Bilgiler</Text>

            <Text style={styles.label}>İsim Soyisim / Ünvan *</Text>
            <TextInput
              style={styles.input}
              placeholder="Ad Soyad veya Şirket Ünvanı"
              placeholderTextColor="#9ca3af"
              value={fullName}
              onChangeText={setFullName}
            />

            <Text style={styles.label}>T.C. No / Vergi No *</Text>
            <TextInput
              style={styles.input}
              placeholder="11 haneli numara"
              placeholderTextColor="#9ca3af"
              value={identityNumber}
              onChangeText={setIdentityNumber}
              keyboardType="numeric"
              maxLength={11}
            />

            <Text style={styles.label}>Telefon No *</Text>
            <TextInput
              style={styles.input}
              placeholder="0555 555 55 55"
              placeholderTextColor="#9ca3af"
              value={phone}
              onChangeText={(text) => setPhone(formatPhone(text))}
              keyboardType="phone-pad"
              maxLength={14}
            />

            <Text style={styles.label}>Meslek Bilgisi</Text>
            <TextInput
              style={styles.input}
              placeholder="Meslek"
              placeholderTextColor="#9ca3af"
              value={occupation}
              onChangeText={setOccupation}
            />

            <Text style={styles.label}>Adres *</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Açık adres"
              placeholderTextColor="#9ca3af"
              value={address}
              onChangeText={setAddress}
              multiline
              numberOfLines={3}
            />
          </View>

          {/* Kimlik Görseli */}
          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Kimlik Görseli</Text>

            {/* Ön Yüz */}
            <Text style={styles.idSideLabel}>Ön Yüz</Text>
            <TouchableOpacity style={styles.idCardButton} onPress={() => pickImage('front')}>
              {idCardFront ? (
                <View style={styles.idCardCaptured}>
                  <Image source={{ uri: idCardFront }} style={styles.idCardImage} />
                  <View style={styles.idCardOverlayBadge}>
                    <FontAwesome5 name="check-circle" size={16} color="#16a34a" />
                    <Text style={styles.idCardOverlayBadgeText}>Ön Yüz Yüklendi</Text>
                  </View>
                </View>
              ) : (
                <View style={styles.idCardPlaceholder}>
                  <View style={styles.idCardOutline}>
                    <View style={styles.idCardIconRow}>
                      <View style={styles.idPhotoArea}>
                        <FontAwesome5 name="user" size={22} color="#cbd5e1" />
                      </View>
                      <View style={styles.idLinesArea}>
                        <View style={[styles.idLine, { width: '80%' }]} />
                        <View style={[styles.idLine, { width: '60%' }]} />
                        <View style={[styles.idLine, { width: '70%' }]} />
                      </View>
                    </View>
                    <View style={styles.idChipArea}>
                      <View style={styles.idChip} />
                    </View>
                  </View>
                  <View style={styles.idCardAction}>
                    <FontAwesome5 name="camera" size={14} color={palette.headerGradientStart} />
                    <Text style={styles.idCardActionText}>Kimlik ön yüzünü çekin</Text>
                  </View>
                </View>
              )}
            </TouchableOpacity>

            {/* Arka Yüz */}
            <Text style={[styles.idSideLabel, { marginTop: 14 }]}>Arka Yüz</Text>
            <TouchableOpacity style={styles.idCardButton} onPress={() => pickImage('back')}>
              {idCardBack ? (
                <View style={styles.idCardCaptured}>
                  <Image source={{ uri: idCardBack }} style={styles.idCardImage} />
                  <View style={styles.idCardOverlayBadge}>
                    <FontAwesome5 name="check-circle" size={16} color="#16a34a" />
                    <Text style={styles.idCardOverlayBadgeText}>Arka Yüz Yüklendi</Text>
                  </View>
                </View>
              ) : (
                <View style={styles.idCardPlaceholder}>
                  <View style={styles.idCardOutline}>
                    <View style={styles.idBackLines}>
                      <View style={styles.idMrzArea}>
                        <View style={[styles.idLineDark, { width: '100%' }]} />
                        <View style={[styles.idLineDark, { width: '100%' }]} />
                        <View style={[styles.idLineDark, { width: '80%' }]} />
                      </View>
                      <View style={styles.idBackInfoArea}>
                        <View style={[styles.idLine, { width: '90%' }]} />
                        <View style={[styles.idLine, { width: '70%' }]} />
                        <View style={[styles.idLine, { width: '50%' }]} />
                      </View>
                    </View>
                  </View>
                  <View style={styles.idCardAction}>
                    <FontAwesome5 name="camera" size={14} color={palette.headerGradientStart} />
                    <Text style={styles.idCardActionText}>Kimlik arka yüzünü çekin</Text>
                  </View>
                </View>
              )}
            </TouchableOpacity>
          </View>

          {/* İşlem Bilgileri */}
          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>İşlem Bilgileri</Text>

            <Text style={styles.label}>İşlem Türü *</Text>
            <View style={styles.toggleRow}>
              <TouchableOpacity
                style={[styles.toggleBtn, transactionType === 'alis' && styles.toggleBtnActive]}
                onPress={() => setTransactionType('alis')}
              >
                <FontAwesome5 name="shopping-cart" size={14} color={transactionType === 'alis' ? '#1A1A1A' : '#9ca3af'} />
                <Text style={[styles.toggleBtnText, transactionType === 'alis' && styles.toggleBtnTextActive]}>Alış</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.toggleBtn, transactionType === 'satis' && styles.toggleBtnActive]}
                onPress={() => setTransactionType('satis')}
              >
                <FontAwesome5 name="hand-holding-usd" size={14} color={transactionType === 'satis' ? '#1A1A1A' : '#9ca3af'} />
                <Text style={[styles.toggleBtnText, transactionType === 'satis' && styles.toggleBtnTextActive]}>Satış</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.label}>Tarih *</Text>
            <TextInput
              style={styles.input}
              placeholder="GG.AA.YYYY"
              placeholderTextColor="#9ca3af"
              value={date}
              onChangeText={setDate}
            />

            <Text style={styles.label}>Şube *</Text>
            <TouchableOpacity
              style={styles.pickerButton}
              onPress={() => setShowBranchPicker(true)}
            >
              <Text style={selectedBranch ? styles.pickerText : styles.pickerPlaceholder}>
                {selectedBranch ? `${selectedBranch.name} - ${selectedBranch.city}` : 'Şube seçin...'}
              </Text>
              <FontAwesome5 name="chevron-down" size={14} color="#6b7280" />
            </TouchableOpacity>

            <Text style={styles.label}>Toplam Tutar (TL) *</Text>
            <TextInput
              style={styles.input}
              placeholder="0"
              placeholderTextColor="#9ca3af"
              value={totalAmount}
              onChangeText={(text) => setTotalAmount(formatAmount(text))}
              keyboardType="decimal-pad"
            />

            <Text style={styles.label}>Detay</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Alışveriş detaylarını yazın..."
              placeholderTextColor="#9ca3af"
              value={details}
              onChangeText={setDetails}
              multiline
              numberOfLines={3}
            />

          </View>

          {/* KVKK Onayı */}
          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>KVKK Açık Rıza Metni</Text>
            <Text style={styles.kvkkText}>
              6698 sayılı Kişisel Verilerin Korunması Kanunu ("KVKK") kapsamında; işbu Müşteri Tanı Formu üzerinde tarafımca beyan edilen kişisel verilerin (kimlik bilgileri, iletişim bilgileri ve ekli kimlik kartı görseli dâhil) doğru ve güncel olduğunu kabul ve beyan ederim.
            </Text>
            <Text style={styles.kvkkText}>
              Söz konusu kişisel verilerimin; müşteri tanıma (KYC), yasal yükümlülüklerin yerine getirilmesi, mevzuata uyum, muhasebe ve denetim süreçlerinin yürütülmesi amaçlarıyla, KVKK'nın 5 ve 8'inci maddelerinde yer alan hukuki sebepler ve istisnalar kapsamında sınırlı ve ölçülü olmak kaydıyla paylaşılabileceğini bildiğimi ve bu hususta açık rıza verdiğimi kabul ederim.
            </Text>

            <TouchableOpacity
              style={styles.checkboxRow}
              onPress={() => setKvkkConsent(!kvkkConsent)}
            >
              <View style={[styles.checkbox, kvkkConsent && styles.checkboxChecked]}>
                {kvkkConsent && <FontAwesome5 name="check" size={12} color="#FFFFFF" />}
              </View>
              <Text style={styles.checkboxLabel}>KVKK metnini okudum, anladım ve kabul ediyorum.</Text>
            </TouchableOpacity>
          </View>

          {/* MASAK Ön Sorgu Butonu */}
          <TouchableOpacity
            style={[styles.masakButton, checking && styles.submitButtonDisabled]}
            onPress={handleMasakCheck}
            disabled={checking || loading}
          >
            {checking ? (
              <ActivityIndicator size="small" color="#B91C1C" />
            ) : (
              <>
                <FontAwesome5 name="shield-alt" size={15} color="#B91C1C" style={{ marginRight: 8 }} />
                <Text style={styles.masakButtonText}>MASAK Sorgula</Text>
              </>
            )}
          </TouchableOpacity>

          {/* Gönder Butonu */}
          <TouchableOpacity
            style={[styles.submitButton, loading && styles.submitButtonDisabled]}
            onPress={handleSubmit}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator size="small" color="#1A1A1A" />
            ) : (
              <>
                <FontAwesome5 name="paper-plane" size={16} color="#1A1A1A" style={{ marginRight: 8 }} />
                <Text style={styles.submitButtonText}>Formu Gönder</Text>
              </>
            )}
          </TouchableOpacity>

        </ScrollView>
      </KeyboardAvoidingView>
      </ResponsiveContainer>

      {/* Şube Seçici Modal */}
      <Modal visible={showBranchPicker} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, isTablet && { maxWidth: 500, width: '100%', alignSelf: 'center', borderRadius: 16, marginVertical: 40 }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Şube Seçin</Text>
              <TouchableOpacity onPress={() => setShowBranchPicker(false)}>
                <FontAwesome5 name="times" size={20} color="#6b7280" />
              </TouchableOpacity>
            </View>
            <FlatList
              data={branches}
              keyExtractor={(item) => item.id || item._id}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[
                    styles.branchItem,
                    (item.id || item._id) === branchId && styles.branchItemSelected
                  ]}
                  onPress={() => {
                    setBranchId(item.id || item._id);
                    setShowBranchPicker(false);
                  }}
                >
                  <Text style={styles.branchItemName}>{item.name}</Text>
                  <Text style={styles.branchItemCity}>{item.city}</Text>
                </TouchableOpacity>
              )}
              ListEmptyComponent={
                <Text style={styles.emptyText}>Şube bulunamadı</Text>
              }
            />
          </View>
        </View>
      </Modal>

      {/* Kimlik Kamera Modal */}
      <Modal visible={showCamera} animationType="slide" supportedOrientations={['portrait']}>
        <View style={styles.cameraContainer}>
          <CameraView ref={cameraRef} style={styles.camera} facing="back">
            {/* Üst karanlık alan */}
            <View style={styles.cameraOverlayTop}>
              <View style={styles.cameraTopBar}>
                <TouchableOpacity style={styles.cameraCloseBtn} onPress={() => setShowCamera(false)}>
                  <FontAwesome5 name="times" size={22} color="#fff" />
                </TouchableOpacity>
                <Text style={styles.cameraTitle}>
                  {cameraSide === 'front' ? 'Kimlik Ön Yüz' : 'Kimlik Arka Yüz'}
                </Text>
                <View style={{ width: 40 }} />
              </View>
              <Text style={styles.cameraHint}>Kimliği aşağıdaki çerçeveye yerleştirin</Text>
            </View>

            {/* Ortadaki kimlik çerçevesi */}
            <View style={styles.cameraMiddle}>
              <View style={styles.cameraSideDark} />
              <View
                style={styles.idFrameContainer}
                onLayout={(e) => {
                  e.target.measureInWindow((x, y, width, height) => {
                    framePositionRef.current = { x, y, width, height };
                  });
                }}
              >
                {/* 4 köşe işareti */}
                <View style={[styles.cornerMark, styles.cornerTL]} />
                <View style={[styles.cornerMark, styles.cornerTR]} />
                <View style={[styles.cornerMark, styles.cornerBL]} />
                <View style={[styles.cornerMark, styles.cornerBR]} />

                {/* Kimlik ikonu - ortada */}
                <View style={styles.idOverlayIcon}>
                  {cameraSide === 'front' ? (
                    <View style={styles.idOverlayFront}>
                      <View style={styles.idOverlayPhoto}>
                        <FontAwesome5 name="user" size={18} color="rgba(255,255,255,0.5)" />
                      </View>
                      <View style={styles.idOverlayLines}>
                        <View style={[styles.idOverlayLine, { width: '75%' }]} />
                        <View style={[styles.idOverlayLine, { width: '55%' }]} />
                        <View style={[styles.idOverlayLine, { width: '65%' }]} />
                      </View>
                    </View>
                  ) : (
                    <View style={styles.idOverlayBack}>
                      <View style={[styles.idOverlayLineDark, { width: '90%' }]} />
                      <View style={[styles.idOverlayLineDark, { width: '90%' }]} />
                      <View style={[styles.idOverlayLineDark, { width: '70%' }]} />
                      <View style={{ height: 8 }} />
                      <View style={[styles.idOverlayLine, { width: '80%' }]} />
                      <View style={[styles.idOverlayLine, { width: '60%' }]} />
                    </View>
                  )}
                </View>
              </View>
              <View style={styles.cameraSideDark} />
            </View>

            {/* Alt karanlık alan + çekim butonu */}
            <View style={styles.cameraOverlayBottom}>
              <TouchableOpacity style={styles.captureBtn} onPress={capturePhoto}>
                <View style={styles.captureBtnInner} />
              </TouchableOpacity>
            </View>
          </CameraView>
        </View>
      </Modal>

      {/* MASAK Sonuç Modalı (ön sorgu + bloke yanıtı) */}
      <MasakResultModal
        visible={!!masakResult}
        result={masakResult}
        source={masakSource}
        queriedFullName={fullName}
        queriedIdentity={identityNumber}
        onClose={() => setMasakResult(null)}
      />

    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f3f4f6'
  },
  header: {
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.1)'
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20
  },
  iconButton: {
    padding: 5
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: palette.headerText
  },
  scrollView: {
    flex: 1
  },
  scrollContent: {
    padding: 16
  },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
    borderLeftWidth: 4,
    borderLeftColor: palette.headerGradientStart
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1f2937',
    marginBottom: 12
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 6,
    marginTop: 8
  },
  input: {
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: '#111827',
    backgroundColor: '#f9fafb'
  },
  textArea: {
    minHeight: 80,
    textAlignVertical: 'top'
  },
  pickerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 14,
    backgroundColor: '#f9fafb'
  },
  pickerText: {
    fontSize: 15,
    color: '#111827'
  },
  pickerPlaceholder: {
    fontSize: 15,
    color: '#9ca3af'
  },
  toggleRow: {
    flexDirection: 'row',
    gap: 10
  },
  toggleBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#e5e7eb',
    backgroundColor: '#f9fafb'
  },
  toggleBtnActive: {
    backgroundColor: palette.headerGradientStart,
    borderColor: palette.headerGradientStart
  },
  toggleBtnText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#9ca3af'
  },
  toggleBtnTextActive: {
    color: '#1A1A1A'
  },
  idSideLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#4b5563',
    marginBottom: 8,
    letterSpacing: 0.3
  },
  idCardButton: {
    borderWidth: 1.5,
    borderColor: '#e5e7eb',
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#f9fafb'
  },
  idCardPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
    paddingHorizontal: 16
  },
  idCardOutline: {
    width: '80%',
    aspectRatio: 1.586,
    borderWidth: 2,
    borderColor: '#d1d5db',
    borderStyle: 'dashed',
    borderRadius: 10,
    padding: 12,
    justifyContent: 'space-between',
    backgroundColor: '#f1f5f9'
  },
  idCardIconRow: {
    flexDirection: 'row',
    gap: 12,
    flex: 1
  },
  idPhotoArea: {
    width: 48,
    height: 56,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#cbd5e1',
    backgroundColor: '#e2e8f0',
    alignItems: 'center',
    justifyContent: 'center'
  },
  idLinesArea: {
    flex: 1,
    justifyContent: 'center',
    gap: 6
  },
  idLine: {
    height: 6,
    borderRadius: 3,
    backgroundColor: '#e2e8f0'
  },
  idLineDark: {
    height: 5,
    borderRadius: 2,
    backgroundColor: '#cbd5e1'
  },
  idChipArea: {
    marginTop: 6
  },
  idChip: {
    width: 30,
    height: 22,
    borderRadius: 4,
    backgroundColor: '#fbbf24',
    opacity: 0.5
  },
  idBackLines: {
    flex: 1,
    justifyContent: 'space-between'
  },
  idMrzArea: {
    gap: 4
  },
  idBackInfoArea: {
    gap: 6,
    marginTop: 12
  },
  idCardAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 14
  },
  idCardActionText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6b7280'
  },
  idCardCaptured: {
    position: 'relative'
  },
  idCardImage: {
    width: '100%',
    height: 180,
    resizeMode: 'cover'
  },
  idCardOverlayBadge: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.92)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20
  },
  idCardOverlayBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#16a34a'
  },
  kvkkText: {
    fontSize: 11,
    color: '#6b7280',
    lineHeight: 16,
    marginBottom: 8
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#d1d5db',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
    backgroundColor: '#FFFFFF'
  },
  checkboxChecked: {
    backgroundColor: palette.headerGradientStart,
    borderColor: palette.headerGradientStart
  },
  checkboxLabel: {
    fontSize: 13,
    color: '#374151',
    flex: 1,
    fontWeight: '600'
  },
  submitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: palette.headerGradientStart,
    borderRadius: 25,
    paddingVertical: 16,
    marginTop: 8,
    shadowColor: palette.headerGradientStart,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 4
  },
  submitButtonDisabled: {
    opacity: 0.7
  },
  submitButtonText: {
    color: '#1A1A1A',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.5
  },
  masakButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FEF2F2',
    borderWidth: 1.5,
    borderColor: '#FCA5A5',
    borderRadius: 25,
    paddingVertical: 14,
    marginTop: 8
  },
  masakButtonText: {
    color: '#B91C1C',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.5
  },
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end'
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '70%',
    paddingBottom: 30
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb'
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1f2937'
  },
  branchItem: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6'
  },
  branchItemSelected: {
    backgroundColor: '#FFF9E6'
  },
  branchItemName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#111827'
  },
  branchItemCity: {
    fontSize: 13,
    color: '#6b7280',
    marginTop: 2
  },
  emptyText: {
    textAlign: 'center',
    color: '#9ca3af',
    padding: 24,
    fontSize: 14
  },
  // Camera modal styles
  cameraContainer: {
    flex: 1,
    backgroundColor: '#000'
  },
  camera: {
    flex: 1
  },
  cameraOverlayTop: {
    backgroundColor: 'rgba(0,0,0,0.65)',
    paddingTop: 60,
    paddingBottom: 20,
    alignItems: 'center'
  },
  cameraTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    paddingHorizontal: 20,
    marginBottom: 10
  },
  cameraCloseBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center'
  },
  cameraTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700'
  },
  cameraHint: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 14
  },
  cameraMiddle: {
    flexDirection: 'row',
    aspectRatio: 1.586,
    width: '100%',
    maxWidth: Dimensions.get('window').width
  },
  cameraSideDark: {
    width: 20,
    backgroundColor: 'rgba(0,0,0,0.65)'
  },
  idFrameContainer: {
    flex: 1,
    borderRadius: 14,
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center'
  },
  cornerMark: {
    position: 'absolute',
    width: 30,
    height: 30,
    borderColor: '#F3BA1C',
    borderWidth: 3
  },
  cornerTL: {
    top: 0,
    left: 0,
    borderRightWidth: 0,
    borderBottomWidth: 0,
    borderTopLeftRadius: 14
  },
  cornerTR: {
    top: 0,
    right: 0,
    borderLeftWidth: 0,
    borderBottomWidth: 0,
    borderTopRightRadius: 14
  },
  cornerBL: {
    bottom: 0,
    left: 0,
    borderRightWidth: 0,
    borderTopWidth: 0,
    borderBottomLeftRadius: 14
  },
  cornerBR: {
    bottom: 0,
    right: 0,
    borderLeftWidth: 0,
    borderTopWidth: 0,
    borderBottomRightRadius: 14
  },
  idOverlayIcon: {
    width: '60%',
    aspectRatio: 1.586,
    justifyContent: 'center',
    alignItems: 'center',
    opacity: 0.4
  },
  idOverlayFront: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
    paddingHorizontal: 10
  },
  idOverlayPhoto: {
    width: 40,
    height: 48,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.5)',
    alignItems: 'center',
    justifyContent: 'center'
  },
  idOverlayLines: {
    flex: 1,
    justifyContent: 'center',
    gap: 5
  },
  idOverlayLine: {
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.35)'
  },
  idOverlayLineDark: {
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.5)'
  },
  idOverlayBack: {
    width: '100%',
    paddingHorizontal: 10,
    gap: 5,
    alignItems: 'flex-start'
  },
  cameraOverlayBottom: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    alignItems: 'center',
    justifyContent: 'center'
  },
  captureBtn: {
    width: 74,
    height: 74,
    borderRadius: 37,
    borderWidth: 4,
    borderColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center'
  },
  captureBtnInner: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#fff'
  },
});

export default KYCFormScreen;
