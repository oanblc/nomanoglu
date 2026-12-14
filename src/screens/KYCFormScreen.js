import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity,
  StatusBar, Alert, ActivityIndicator, Image, Platform, KeyboardAvoidingView,
  Modal, FlatList, Dimensions
} from 'react-native';
import { FontAwesome5 } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { palette } from '../../theme/colors';
import { API_URL } from '../config';
import MasakResultModal from '../components/MasakResultModal';
import MrzScanner from '../components/MrzScanner';
import DatePickerTR from '../components/DatePickerTR';
import PanelHeader from '../components/PanelHeader';
import { useResponsive } from '../hooks/useResponsive';
import { getEmployeeToken as readEmployeeToken, clearEmployeeToken } from '../utils/employeeToken';

// Bugünün tarihi GG.AA.YYYY biçiminde
const todayTR = () => {
  const n = new Date();
  const d = String(n.getDate()).padStart(2, '0');
  const m = String(n.getMonth() + 1).padStart(2, '0');
  return `${d}.${m}.${n.getFullYear()}`;
};

const KYCFormScreen = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const { isTablet } = useResponsive();
  // Tablette fontları ve düzeni ölçekleyen stil fabrikası
  const styles = useMemo(() => makeStyles(isTablet), [isTablet]);
  // Form state
  const [fullName, setFullName] = useState('');
  const [identityNumber, setIdentityNumber] = useState('');
  const [phone, setPhone] = useState('');
  const [occupation, setOccupation] = useState('');
  const [address, setAddress] = useState('');
  const [date, setDate] = useState(todayTR()); // GG.AA.YYYY
  const [branchId, setBranchId] = useState('');
  const [transactionType, setTransactionType] = useState('alis');
  const [totalAmount, setTotalAmount] = useState('');
  const [details, setDetails] = useState('');
  const [additionalInfo] = useState('');

  const [idCardFront, setIdCardFront] = useState(null);
  const [idCardBack, setIdCardBack] = useState(null);

  // Kimlik (çip) bilgileri — NFC ile otomatik dolar, elle de girilebilir
  const [birthDate, setBirthDate] = useState('');
  const [gender, setGender] = useState('');
  const [nationality, setNationality] = useState('');
  const [documentNo, setDocumentNo] = useState('');
  const [documentExpiry, setDocumentExpiry] = useState('');
  const [chipPhoto, setChipPhoto] = useState(null);

  // MASAK kimlik tespiti ek alanları (anne/baba adı çipte yok, elle girilir)
  const [birthPlace, setBirthPlace] = useState('');
  const [motherName, setMotherName] = useState('');
  const [fatherName, setFatherName] = useState('');
  const [documentType, setDocumentType] = useState('TC Kimlik Kartı');
  const [email, setEmail] = useState('');

  // Kayıtlı müşteri sorgusu: null | 'loading' | 'found' | 'notfound'
  const [lookupState, setLookupState] = useState(null);
  const [lookupError, setLookupError] = useState('');
  const lookedUpRef = useRef('');
  // Firma kara listesi: TC listedeyse uyarı gösterilir (işlem engellenmez)
  const [blacklisted, setBlacklisted] = useState(false);

  // Kimlik/pasaport görseli bölümü varsayılan kapalı — gerekirse açılır
  const [showIdImages, setShowIdImages] = useState(false);

  // İşlem tarihi takvim modalı
  const [showDatePicker, setShowDatePicker] = useState(false);

  // NFC okuma sonrası "Elle Doldurulacak Bilgiler" bölümüne otomatik kaydırma.
  // Konum, iç içe onLayout y'lerinin toplamıyla hesaplanır (Fabric'te measureLayout güvenilmez).
  const scrollRef = useRef(null);
  const layoutYs = useRef({ formInner: 0, personalCard: 0, manualDivider: 0 });

  const scrollToManualSection = () => {
    const { formInner, personalCard, manualDivider } = layoutYs.current;
    const y = formInner + personalCard + manualDivider;
    scrollRef.current?.scrollTo({ y: Math.max(0, y - 16), animated: true });
  };

  // UI state
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showBranchPicker, setShowBranchPicker] = useState(false);
  // MASAK sonuç modalı — 'Formu Gönder' akışına gömülü
  const [masakResult, setMasakResult] = useState(null); // { matched, status: 'querying'|'cleared'|'blocked', score, matches[] }

  // NFC kimlik okuma state
  const [nfcScannerOpen, setNfcScannerOpen] = useState(false);
  const [nfcReading, setNfcReading] = useState(false);
  // Android NFC overlay durumu: waiting (kart bekleniyor) | reading (okunuyor) | done
  const [nfcStage, setNfcStage] = useState('waiting');
  const [nfcProgress, setNfcProgress] = useState(0);
  const nfcProgressTimer = useRef(null);
  const nfcCancelledRef = useRef(false);

  // Camera state
  const [showCamera, setShowCamera] = useState(false);
  const [cameraSide, setCameraSide] = useState('front');
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const cameraRef = useRef(null);
  const framePositionRef = useRef({ x: 0, y: 0, width: 0, height: 0 });

  // Auth guard: token yoksa bu korumalı ekran hiç açılmasın, giriş ekranına dön.
  useEffect(() => {
    const guard = async () => {
      const token = await readEmployeeToken();
      if (!token) {
        navigation.replace('EmployeeLogin');
      }
    };
    guard();
  }, []);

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
    return await readEmployeeToken();
  };

  // GG.AA.YYYY → YYYY-MM-DD (backend Date alanı için); geçersizse null
  const dateToIso = (tr) => {
    const match = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(tr);
    if (!match) return null;
    const [, d, m, y] = match;
    if (+m < 1 || +m > 12 || +d < 1 || +d > 31) return null;
    return `${y}-${m}-${d}`;
  };

  // Serbest tarih girişini GG.AA.YYYY maskesine sok (sadece rakam + nokta)
  const maskDateTR = (text) => {
    const digits = text.replace(/\D/g, '').slice(0, 8);
    const d = digits.slice(0, 2);
    const m = digits.slice(2, 4);
    const y = digits.slice(4, 8);
    return [d, m, y].filter(Boolean).join('.');
  };

  // NFC'den gelen tarihi (YYYY-MM-DD) GG.AA.YYYY'ye çevir; farklıysa olduğu gibi bırak
  const isoToTR = (s) => {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
    return match ? `${match[3]}.${match[2]}.${match[1]}` : s;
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
    if (!birthDate.trim()) return 'Doğum tarihi zorunludur';
    if (!/^\d{2}\.\d{2}\.\d{4}$/.test(birthDate)) return 'Doğum tarihi GG.AA.YYYY biçiminde olmalıdır';
    if (!birthPlace.trim()) return 'Doğum yeri zorunludur';
    if (!nationality.trim()) return 'Uyruk zorunludur';
    if (!documentNo.trim()) return 'Belge seri no zorunludur';
    if (!phone.trim()) return 'Telefon zorunludur';
    if (!address.trim()) return 'Adres zorunludur';
    if (!branchId) return 'Şube seçimi zorunludur';
    if (!totalAmount || isNaN(parseTurkishAmount(totalAmount))) return 'Geçerli bir tutar girin';
    if (!dateToIso(date)) return 'Tarih GG.AA.YYYY biçiminde olmalıdır';
    return null;
  };

  const handleSubmit = async () => {
    const error = validateForm();
    if (error) {
      Alert.alert('Eksik Bilgi', error);
      return;
    }
    if (blacklisted) {
      Alert.alert(
        '⛔ Kara Listedeki Müşteri',
        'Bu müşteri kara listede, alışveriş yapılmamalı. Yine de işlemi kaydetmek istiyor musunuz?\n\nİşlem yöneticiye "kara listeye rağmen" olarak bildirilecek.',
        [
          { text: 'Vazgeç', style: 'cancel' },
          { text: 'Yine de Gönder', style: 'destructive', onPress: () => submitForm() }
        ]
      );
      return;
    }
    submitForm();
  };

  const submitForm = async () => {
    setLoading(true);
    // Sorgu ekranını aç — backend /api/transactions içinde MASAK taraması yapar
    setMasakResult({ status: 'querying' });
    try {
      const token = await getEmployeeToken();
      if (!token) {
        setMasakResult(null);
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
          date: dateToIso(date),
          branchId,
          transactionType,
          totalAmount: parseTurkishAmount(totalAmount),
          details: details.trim(),
          additionalInfo: additionalInfo.trim(),
          kvkkConsent: true,
          idCardFront: idCardFront || '',
          idCardBack: idCardBack || '',
          birthDate,
          gender,
          nationality,
          documentNo,
          documentExpiry,
          chipPhoto: chipPhoto || '',
          birthPlace: birthPlace.trim(),
          motherName: motherName.trim(),
          fatherName: fatherName.trim(),
          documentType,
          email: email.trim()
        })
      });

      const data = await response.json();

      if (data.success && data.review) {
        // Yalnız isim benzerliği — bloklanmadı, yönetici incelemesine alındı. Kayıt tutuldu.
        setMasakResult({
          matched: true,
          status: 'review',
          score: data.matches?.[0]?.score,
          matches: data.matches || []
        });
      } else if (data.success) {
        // Eşleşme yok — işlem kaydedildi. Yeşil 'temiz' mesajı; kapanışta form sıfırlanır.
        setMasakResult({
          matched: false,
          status: 'cleared',
          score: 0,
          matches: []
        });
      } else if (response.status === 403 && data.blocked) {
        // MASAK yaptırım eşleşmesi — işlem engellendi. Form sıfırlanmaz, modal açılır.
        setMasakResult({
          matched: true,
          status: 'blocked',
          score: data.matches?.[0]?.score,
          matches: data.matches || []
        });
      } else if (response.status === 401) {
        setMasakResult(null);
        await clearEmployeeToken();
        navigation.replace('EmployeeLogin');
      } else {
        setMasakResult(null);
        // Backend alan bazlı hata listesi döndürür; kullanıcı neyi düzelteceğini görsün.
        const detail = Array.isArray(data.errors) && data.errors.length
          ? '\n\n' + data.errors.map((e) => `• ${e.field}: ${e.message}`).join('\n')
          : '';
        Alert.alert('Hata', (data.message || 'Form gönderilemedi') + detail);
      }
    } catch (error) {
      console.error('Form gönderme hatası:', error);
      setMasakResult(null);
      Alert.alert('Hata', 'Bağlantı hatası. Lütfen tekrar deneyin.');
    } finally {
      setLoading(false);
    }
  };

  // Çipten gelen cinsiyet kodunu Türkçeye çevir
  const formatGender = (g) => {
    const v = (g || '').toString().toUpperCase();
    if (v === 'M' || v === 'MALE' || v === 'E') return 'Erkek';
    if (v === 'F' || v === 'FEMALE' || v === 'K') return 'Kadın';
    return g;
  };

  // MRZ tarandıktan sonra NFC ile çipi okuyup formu doldur
  const handleMrzScanned = async (mrz) => {
    setNfcScannerOpen(false);

    let NfcPassportReader;
    try {
      NfcPassportReader = require('react-native-nfc-passport-reader').default;
    } catch {
      Alert.alert('Hata', 'NFC modülü bu derlemede yok. Bilgileri elle girebilirsiniz.');
      return;
    }

    // Android'de NFC kapalıysa okuma sessizce bekler; önce kontrol edip ayarlara yönlendir.
    if (Platform.OS === 'android') {
      try {
        const enabled = await NfcPassportReader.isNfcEnabled();
        if (!enabled) {
          Alert.alert('NFC Kapalı', 'Kimlik okumak için NFC açık olmalı.', [
            { text: 'Vazgeç', style: 'cancel' },
            { text: 'NFC Ayarları', onPress: () => NfcPassportReader.openNfcSettings() },
          ]);
          return;
        }
      } catch {
        Alert.alert('Desteklenmiyor', 'Bu cihazda NFC bulunmuyor. Bilgileri elle girebilirsiniz.');
        return;
      }
    }

    // Android'de sistem NFC ekranı yok; iOS benzeri overlay için aşama + ilerleme takibi kur.
    if (Platform.OS === 'android') {
      nfcCancelledRef.current = false;
      setNfcStage('waiting');
      setNfcProgress(0);
      NfcPassportReader.addOnTagDiscoveredListener(() => {
        setNfcStage('reading');
        // Kütüphane yüzde vermiyor; okuma süresine göre kestirimli ilerleme (90'da bekler, bitince 100)
        if (!nfcProgressTimer.current) {
          nfcProgressTimer.current = setInterval(() => {
            setNfcProgress((p) => Math.min(90, p + Math.max(1, Math.round((92 - p) * 0.07))));
          }, 250);
        }
      });
    }

    setNfcReading(true);
    try {
      // Kart okutulmazsa promise sonsuza dek bekler → 60 sn'de kes.
      const reading = NfcPassportReader.startReading({
        bacKey: {
          documentNo: mrz.documentNumber.toUpperCase(),
          birthDate: mrz.birthDate,
          expiryDate: mrz.expiryDate,
        },
        includeImages: true,
      });
      const res = await (Platform.OS === 'android'
        ? Promise.race([
            reading,
            new Promise((_, rejectFn) =>
              setTimeout(() => {
                try { NfcPassportReader.stopReading(); } catch {}
                rejectFn(new Error('timeout'));
              }, 60000)
            ),
          ])
        : reading);

      if (Platform.OS === 'android') {
        if (nfcProgressTimer.current) { clearInterval(nfcProgressTimer.current); nfcProgressTimer.current = null; }
        setNfcProgress(100);
        setNfcStage('done');
        // %100 + "Okundu ✓" kısa süre görünsün
        await new Promise((r) => setTimeout(r, 700));
      }

      const name = [res.firstName, res.lastName].filter(Boolean).join(' ').trim();
      if (name) setFullName(name);
      if (res.identityNo) setIdentityNumber(res.identityNo);
      if (res.birthDate) setBirthDate(isoToTR(res.birthDate));
      if (res.gender) setGender(formatGender(res.gender));
      if (res.nationality) setNationality(res.nationality);
      if (res.documentNo) setDocumentNo(res.documentNo);
      if (res.expiryDate) setDocumentExpiry(isoToTR(res.expiryDate));
      // Foto alanı platforma göre farklı: iOS `photo`, Android `originalFacePhoto` (yamayla ikisi de JPEG).
      // Olası satır sonlarını temizle — backend base64 doğrulaması boşluk kabul etmez.
      const rawPhoto = res.photo || res.originalFacePhoto;
      const photoB64 = (typeof rawPhoto === 'string' ? rawPhoto : rawPhoto?.base64)?.replace(/\s/g, '');
      if (photoB64) setChipPhoto(`data:image/jpeg;base64,${photoB64}`);
      const chipBirthPlace = res.placeOfBirth || res.birthPlace;
      if (chipBirthPlace) setBirthPlace(chipBirthPlace);
      setDocumentType('TC Kimlik Kartı');
      Alert.alert('Kimlik Okundu', 'Kimlik bilgileri dolduruldu. Kalan alanları tamamlayın.', [
        { text: 'Tamam', onPress: () => setTimeout(scrollToManualSection, 150) }
      ]);
    } catch (e) {
      if (!nfcCancelledRef.current) {
        Alert.alert(
          'Kart Okunamadı',
          'Kimliği telefonun üst arkasına yaklaştırıp sabit tutarak tekrar deneyin veya bilgileri elle girin.'
        );
      }
    } finally {
      if (Platform.OS === 'android') {
        try { NfcPassportReader.removeListeners(); } catch {}
        if (nfcProgressTimer.current) { clearInterval(nfcProgressTimer.current); nfcProgressTimer.current = null; }
        setNfcStage('waiting');
        setNfcProgress(0);
      }
      setNfcReading(false);
    }
  };

  // Android overlay'deki Vazgeç: okumayı durdur, overlay'i kapat (60 sn'lik race reddi sessizce yutulur)
  const cancelNfcRead = () => {
    nfcCancelledRef.current = true;
    try { require('react-native-nfc-passport-reader').default.stopReading(); } catch {}
    if (nfcProgressTimer.current) { clearInterval(nfcProgressTimer.current); nfcProgressTimer.current = null; }
    setNfcReading(false);
    setNfcStage('waiting');
    setNfcProgress(0);
  };

  // TC 11 hane olunca (elle veya NFC ile) kayıtlı müşteriyi sorgula; yalnız BOŞ alanları doldurur.
  useEffect(() => {
    const tc = identityNumber.trim();
    if (tc.length !== 11 || !/^\d{11}$/.test(tc)) {
      lookedUpRef.current = '';
      setLookupState(null);
      setBlacklisted(false);
      return;
    }
    if (lookedUpRef.current === tc) return;
    lookedUpRef.current = tc;
    setBlacklisted(false);
    let cancelled = false;
    (async () => {
      setLookupState('loading');
      try {
        const token = await getEmployeeToken();
        if (!token) { if (!cancelled) { setLookupError('Sorgu yapılamadı (oturum yok)'); setLookupState('error'); } return; }
        const res = await fetch(`${API_URL}/api/transactions/lookup/${tc}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        const json = await res.json().catch(() => null);
        if (cancelled) return;
        if (res.status === 401) {
          await clearEmployeeToken();
          Alert.alert('Oturum Süresi Doldu', 'Lütfen tekrar giriş yapın');
          navigation.replace('EmployeeLogin');
          return;
        }
        if (!res.ok || !json?.success) { setLookupError(`Sorgu yapılamadı (${res.status})`); setLookupState('error'); return; }
        if (json.blacklist?.listed) {
          setBlacklisted(true);
          Alert.alert(
            '⛔ Kara Listedeki Müşteri',
            'Bu müşteri kara listede. Alışveriş yapılmamalı.\n\nYöneticinize danışın.'
          );
        }
        if (!json.found) { setLookupState('notfound'); return; }
        const d = json.data || {};
        const keep = (val) => (prev) => (prev && String(prev).trim() ? prev : val);
        if (d.fullName) setFullName(keep(d.fullName));
        if (d.birthDate) setBirthDate(keep(d.birthDate));
        if (d.birthPlace) setBirthPlace(keep(d.birthPlace));
        if (d.gender) setGender(keep(d.gender));
        if (d.nationality) setNationality(keep(d.nationality));
        if (d.documentNo) setDocumentNo(keep(d.documentNo));
        if (d.documentExpiry) setDocumentExpiry(keep(d.documentExpiry));
        if (d.documentType) setDocumentType(d.documentType);
        if (d.motherName) setMotherName(keep(d.motherName));
        if (d.fatherName) setFatherName(keep(d.fatherName));
        if (d.phone) setPhone(keep(d.phone));
        if (d.email) setEmail(keep(d.email));
        if (d.occupation) setOccupation(keep(d.occupation));
        if (d.address) setAddress(keep(d.address));
        if (d.idCardFront) setIdCardFront(keep(d.idCardFront));
        if (d.idCardBack) setIdCardBack(keep(d.idCardBack));
        if (d.idCardFront || d.idCardBack) setShowIdImages(true);
        setLookupState('found');
      } catch (e) {
        if (!cancelled) { setLookupError(`Sorgu yapılamadı (${e?.message || 'bağlantı'})`); setLookupState('error'); }
      }
    })();
    return () => { cancelled = true; };
  }, [identityNumber]);

  const resetForm = () => {
    setFullName('');
    setIdentityNumber('');
    setPhone('');
    setOccupation('');
    setAddress('');
    setDate(todayTR());
    setBranchId('');
    setTotalAmount('');
    setDetails('');
    setTransactionType('alis');
    setIdCardFront(null);
    setIdCardBack(null);
    setBirthDate('');
    setGender('');
    setNationality('');
    setDocumentNo('');
    setDocumentExpiry('');
    setChipPhoto(null);
    setBirthPlace('');
    setMotherName('');
    setFatherName('');
    setDocumentType('TC Kimlik Kartı');
    setEmail('');
    setShowIdImages(false);
    setLookupState(null);
    setBlacklisted(false);
    lookedUpRef.current = '';
  };

  const selectedBranch = branches.find(b => (b.id || b._id) === branchId);



  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={palette.headerGradientStart} />

      <PanelHeader title="Müşteri Tanı Formu" navigation={navigation} showBack />

      {blacklisted && (
        <View style={styles.blacklistBanner}>
          <FontAwesome5 name="ban" size={22} color="#fff" />
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={styles.blacklistTitle}>KARA LİSTEDEKİ MÜŞTERİ</Text>
            <Text style={styles.blacklistText}>Alışveriş yapılmamalı. Yöneticinize danışın.</Text>
          </View>
        </View>
      )}

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1, paddingBottom: insets.bottom }}
      >
        <ScrollView ref={scrollRef} style={styles.scrollView} contentContainerStyle={[styles.scrollContent, { paddingBottom: Platform.OS === 'android' ? 60 + Math.max(insets.bottom, 24) : 30 }]}>
         <View
           style={styles.formInner}
           onLayout={(e) => { layoutYs.current.formInner = e.nativeEvent.layout.y; }}
         >

          {/* Kişisel Bilgiler */}
          <View
            style={styles.sectionCard}
            onLayout={(e) => { layoutYs.current.personalCard = e.nativeEvent.layout.y; }}
          >
            <Text style={styles.sectionTitle}>Kişisel Bilgiler</Text>

            <TouchableOpacity
              style={[styles.nfcReadButton, nfcReading && styles.nfcReadButtonDisabled]}
              onPress={() => setNfcScannerOpen(true)}
              disabled={nfcReading}
              activeOpacity={0.85}
            >
              {nfcReading ? (
                <ActivityIndicator size="small" color={palette.headerGradientStart} />
              ) : (
                <FontAwesome5 name="id-card" size={15} color={palette.headerGradientStart} />
              )}
              <Text style={styles.nfcReadButtonText}>
                {nfcReading ? 'Çip okunuyor — kimliği telefona yaklaştırın' : 'Kimliği Okut (NFC)'}
              </Text>
            </TouchableOpacity>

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
            {lookupState === 'loading' && (
              <Text style={styles.lookupInfo}>Kayıtlı müşteri aranıyor…</Text>
            )}
            {lookupState === 'found' && (
              <Text style={[styles.lookupInfo, styles.lookupFound]}>
                Kayıtlı müşteri: önceki işlemdeki bilgiler getirildi. Lütfen kontrol edin.
              </Text>
            )}
            {lookupState === 'error' && (
              <Text style={[styles.lookupInfo, { color: '#b91c1c' }]}>{lookupError}</Text>
            )}
            {lookupState === 'notfound' && (
              <Text style={styles.lookupInfo}>Kayıtlı müşteri bulunamadı, bilgileri elle doldurun.</Text>
            )}
            {blacklisted && (
              <Text style={[styles.lookupInfo, styles.blacklistInline]}>
                ⛔ Bu müşteri kara listede — alışveriş yapılmamalı.
              </Text>
            )}

            <View style={styles.fieldRow}>
              <View style={styles.fieldCol}>
                <Text style={styles.label}>Doğum Tarihi *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="GG.AA.YYYY"
                  placeholderTextColor="#9ca3af"
                  keyboardType="number-pad"
                  value={birthDate}
                  onChangeText={(t) => setBirthDate(maskDateTR(t))}
                />
              </View>
              <View style={styles.fieldCol}>
                <Text style={styles.label}>Doğum Yeri *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="İl / İlçe"
                  placeholderTextColor="#9ca3af"
                  value={birthPlace}
                  onChangeText={setBirthPlace}
                />
              </View>
            </View>

            <View style={styles.fieldRow}>
              <View style={styles.fieldCol}>
                <Text style={styles.label}>Cinsiyet</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Erkek / Kadın"
                  placeholderTextColor="#9ca3af"
                  value={gender}
                  onChangeText={setGender}
                />
              </View>
              <View style={styles.fieldCol}>
                <Text style={styles.label}>Uyruk *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="TUR"
                  placeholderTextColor="#9ca3af"
                  value={nationality}
                  onChangeText={setNationality}
                />
              </View>
            </View>

            <Text style={styles.label}>Belge Türü *</Text>
            <View style={styles.docTypeRow}>
              {['TC Kimlik Kartı', 'Pasaport', 'Diğer'].map((t) => (
                <TouchableOpacity
                  key={t}
                  style={[styles.docTypeChip, documentType === t && styles.docTypeChipActive]}
                  onPress={() => setDocumentType(t)}
                >
                  <Text style={[styles.docTypeChipText, documentType === t && styles.docTypeChipTextActive]}>
                    {t}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.fieldRow}>
              <View style={styles.fieldCol}>
                <Text style={styles.label}>Belge Seri No *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="A12B34567"
                  placeholderTextColor="#9ca3af"
                  autoCapitalize="characters"
                  value={documentNo}
                  onChangeText={(t) => setDocumentNo(t.toUpperCase())}
                />
              </View>
              <View style={styles.fieldCol}>
                <Text style={styles.label}>Belge Son Geçerlilik</Text>
                <TextInput
                  style={styles.input}
                  placeholder="GG.AA.YYYY"
                  placeholderTextColor="#9ca3af"
                  keyboardType="number-pad"
                  value={documentExpiry}
                  onChangeText={(t) => setDocumentExpiry(maskDateTR(t))}
                />
              </View>
            </View>

            {chipPhoto && (
              <View style={styles.chipPhotoRow}>
                <Image source={{ uri: chipPhoto }} style={styles.chipPhotoImg} resizeMode="cover" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.chipPhotoTitle}>Çipten alınan fotoğraf</Text>
                  <Text style={styles.chipPhotoDesc}>Kimlik çipindeki vesikalık forma eklendi.</Text>
                </View>
                <TouchableOpacity onPress={() => setChipPhoto(null)} style={styles.chipPhotoRemove}>
                  <FontAwesome5 name="times" size={14} color="#9ca3af" />
                </TouchableOpacity>
              </View>
            )}

            {/* ── Elle doldurulacak bilgiler ── */}
            <View
              style={styles.manualDivider}
              onLayout={(e) => { layoutYs.current.manualDivider = e.nativeEvent.layout.y; }}
            >
              <FontAwesome5 name="pen" size={11} color="#9ca3af" />
              <Text style={styles.manualDividerText}>Elle Doldurulacak Bilgiler</Text>
              <View style={styles.manualDividerLine} />
            </View>

            <View style={styles.fieldRow}>
              <View style={styles.fieldCol}>
                <Text style={styles.label}>Anne Adı</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Anne adı"
                  placeholderTextColor="#9ca3af"
                  value={motherName}
                  onChangeText={setMotherName}
                />
              </View>
              <View style={styles.fieldCol}>
                <Text style={styles.label}>Baba Adı</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Baba adı"
                  placeholderTextColor="#9ca3af"
                  value={fatherName}
                  onChangeText={setFatherName}
                />
              </View>
            </View>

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

            <Text style={styles.label}>E-posta</Text>
            <TextInput
              style={styles.input}
              placeholder="ornek@eposta.com (varsa)"
              placeholderTextColor="#9ca3af"
              keyboardType="email-address"
              autoCapitalize="none"
              value={email}
              onChangeText={setEmail}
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

          {/* Kimlik / Pasaport Görseli — varsayılan kapalı, gerekirse açılır */}
          <View style={styles.sectionCard}>
            <TouchableOpacity
              style={styles.collapseHeader}
              onPress={() => setShowIdImages(!showIdImages)}
              activeOpacity={0.7}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.sectionTitle}>Kimlik / Pasaport Görseli</Text>
                {!showIdImages && (
                  <Text style={styles.collapseHint}>
                    Gerekirse dokunup açın (örn. yabancı uyruklu müşteri, NFC okunamayan belge)
                  </Text>
                )}
              </View>
              <FontAwesome5
                name={showIdImages ? 'chevron-up' : 'chevron-down'}
                size={14}
                color="#9ca3af"
              />
            </TouchableOpacity>

            {showIdImages && (
            <View style={styles.idSidesRow}>
            {/* Ön Yüz */}
            <View style={styles.idSideCol}>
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
            </View>

            {/* Arka Yüz */}
            <View style={styles.idSideCol}>
            <Text style={styles.idSideLabel}>Arka Yüz</Text>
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
            </View>
            )}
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
            <TouchableOpacity style={styles.dateField} onPress={() => setShowDatePicker(true)}>
              <Text style={styles.dateFieldText}>{date}</Text>
              <FontAwesome5 name="calendar-alt" size={16} color={palette.headerGradientStart} />
            </TouchableOpacity>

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

          {/* Gönder Butonu — MASAK taraması bu akışa gömülü */}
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

         </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Şube Seçici Modal */}
      <Modal visible={showBranchPicker} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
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

      {/* MASAK Sonuç Modalı — 'Formu Gönder' akışı (sorgulanıyor → temiz/bloke) */}
      <MasakResultModal
        visible={!!masakResult}
        result={masakResult}
        source="submit"
        queriedFullName={fullName}
        queriedIdentity={identityNumber}
        onClose={() => {
          // Temiz/inceleme: kayıt tutuldu, yeni müşteriye hazırla. Bloke: form korunur.
          const saved = masakResult?.status === 'cleared' || masakResult?.status === 'review';
          setMasakResult(null);
          if (saved) resetForm();
        }}
      />

      {/* İşlem tarihi takvimi */}
      <DatePickerTR
        visible={showDatePicker}
        value={date}
        onSelect={setDate}
        onClose={() => setShowDatePicker(false)}
      />

      {/* NFC kimlik okuma — önce MRZ (kamera/elle), sonra çip okuma */}
      <MrzScanner
        visible={nfcScannerOpen}
        onClose={() => setNfcScannerOpen(false)}
        onScanned={handleMrzScanned}
      />

      {/* Android çip okuma overlay'i — iOS'taki sistem NFC ekranının benzeri */}
      {Platform.OS === 'android' && nfcReading && (
        <View style={styles.nfcOverlay}>
          <View style={[styles.nfcSheet, { paddingBottom: 40 + Math.max(insets.bottom, 16) }]}>
            <View style={[styles.nfcIconCircle, nfcStage === 'done' && styles.nfcIconCircleDone]}>
              {nfcStage === 'waiting' ? (
                <FontAwesome5 name="id-card" size={30} color={palette.headerGradientStart} />
              ) : nfcStage === 'reading' ? (
                <ActivityIndicator size="large" color={palette.headerGradientStart} />
              ) : (
                <FontAwesome5 name="check" size={30} color="#16a34a" />
              )}
            </View>
            <Text style={styles.nfcSheetTitle}>
              {nfcStage === 'waiting' ? 'Okumaya Hazır'
                : nfcStage === 'reading' ? 'Kimlik Okunuyor'
                : 'Kimlik Okundu'}
            </Text>
            <Text style={styles.nfcSheetMsg}>
              {nfcStage === 'waiting'
                ? 'Kimliği telefonun üst arkasına yaklaştırın ve sabit tutun.'
                : nfcStage === 'reading'
                ? 'Kimlik bulundu — okuma bitene kadar kıpırdatmayın.'
                : 'Bilgiler forma aktarılıyor…'}
            </Text>
            {nfcStage !== 'waiting' && (
              <>
                <View style={styles.nfcBarTrack}>
                  <View style={[styles.nfcBarFill, { width: `${nfcProgress}%` }, nfcStage === 'done' && styles.nfcBarFillDone]} />
                </View>
                <Text style={styles.nfcBarPct}>%{nfcProgress}</Text>
              </>
            )}
            {nfcStage !== 'done' && (
              <TouchableOpacity style={styles.nfcCancelBtn} onPress={cancelNfcRead}>
                <Text style={styles.nfcCancelText}>Vazgeç</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      )}

    </View>
  );
};

// Stil fabrikası: tablette fontları ×1.18 ölçekler (fs), içeriği ortalar.
const makeStyles = (isTablet) => {
  const fs = (n) => (isTablet ? Math.round(n * 1.18) : n);
  return StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f3f4f6'
  },
  scrollView: {
    flex: 1
  },
  scrollContent: {
    padding: 16
  },
  // Tablette form içeriğini ortalanmış makul genişlikte tut
  formInner: {
    width: '100%',
    alignSelf: 'center',
    maxWidth: isTablet ? 760 : undefined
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
    fontSize: fs(16),
    fontWeight: '700',
    color: '#1f2937',
    marginBottom: 12
  },
  label: {
    fontSize: fs(13),
    fontWeight: '600',
    color: '#374151',
    marginBottom: 6,
    marginTop: 8
  },
  blacklistBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#b91c1c',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  blacklistTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  blacklistText: {
    color: '#fee2e2',
    fontSize: 14,
    marginTop: 2,
  },
  blacklistInline: {
    color: '#b91c1c',
    fontWeight: '700',
  },
  lookupInfo: {
    fontSize: fs(12),
    color: '#6b7280',
    marginTop: 6
  },
  lookupFound: {
    color: '#15803d',
    fontWeight: '600'
  },
  fieldRow: {
    flexDirection: 'row',
    gap: 10
  },
  fieldCol: {
    flex: 1
  },
  chipPhotoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#f8f9fa',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    padding: 10,
    marginTop: 12
  },
  chipPhotoImg: {
    width: 48,
    height: 60,
    borderRadius: 6,
    backgroundColor: '#e5e7eb'
  },
  chipPhotoTitle: {
    fontSize: fs(13),
    fontWeight: '700',
    color: '#1f2937'
  },
  chipPhotoDesc: {
    fontSize: fs(11),
    color: '#6b7280',
    marginTop: 2
  },
  chipPhotoRemove: {
    padding: 8
  },
  manualDivider: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 18,
    marginBottom: 4
  },
  manualDividerText: {
    fontSize: fs(12),
    fontWeight: '700',
    color: '#9ca3af',
    textTransform: 'uppercase',
    letterSpacing: 0.5
  },
  manualDividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#e5e7eb'
  },
  dateField: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 13,
    backgroundColor: '#FFFFFF'
  },
  dateFieldText: {
    fontSize: fs(15),
    fontWeight: '600',
    color: '#1f2937'
  },
  collapseHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10
  },
  collapseHint: {
    fontSize: fs(12),
    color: '#9ca3af',
    marginTop: -6,
    marginBottom: 2
  },
  docTypeRow: {
    flexDirection: 'row',
    gap: 8
  },
  docTypeChip: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#d1d5db',
    backgroundColor: '#FFFFFF',
    alignItems: 'center'
  },
  docTypeChipActive: {
    borderColor: palette.headerGradientStart,
    backgroundColor: 'rgba(243,186,28,0.12)'
  },
  docTypeChipText: {
    fontSize: fs(12),
    fontWeight: '600',
    color: '#6b7280'
  },
  docTypeChipTextActive: {
    color: '#1f2937'
  },
  signatureHint: {
    fontSize: fs(12),
    color: '#6b7280',
    marginBottom: 10
  },
  signatureBox: {
    height: 180,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#d1d5db',
    overflow: 'hidden',
    backgroundColor: '#FFFFFF'
  },
  signatureClearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 10,
    paddingVertical: 8
  },
  signatureClearText: {
    fontSize: fs(13),
    fontWeight: '600',
    color: '#6b7280'
  },
  nfcReadButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderColor: palette.headerGradientStart,
    borderRadius: 10,
    paddingVertical: 12,
    marginBottom: 10,
    backgroundColor: 'rgba(243,186,28,0.08)'
  },
  nfcReadButtonDisabled: {
    opacity: 0.6
  },
  nfcReadButtonText: {
    fontSize: fs(14),
    fontWeight: '700',
    color: '#1f2937'
  },
  nfcOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'flex-end',
    zIndex: 2000
  },
  nfcSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 40,
    alignItems: 'center'
  },
  nfcIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#f1f5f9',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16
  },
  nfcIconCircleDone: {
    backgroundColor: '#dcfce7'
  },
  nfcSheetTitle: {
    fontSize: fs(18),
    fontWeight: '800',
    color: '#111827',
    marginBottom: 6
  },
  nfcSheetMsg: {
    fontSize: fs(14),
    color: '#6b7280',
    textAlign: 'center',
    lineHeight: fs(20),
    marginBottom: 18,
    paddingHorizontal: 12
  },
  nfcBarTrack: {
    alignSelf: 'stretch',
    height: 8,
    borderRadius: 4,
    backgroundColor: '#e5e7eb',
    overflow: 'hidden'
  },
  nfcBarFill: {
    height: '100%',
    borderRadius: 4,
    backgroundColor: palette.headerGradientStart
  },
  nfcBarFillDone: {
    backgroundColor: '#16a34a'
  },
  nfcBarPct: {
    fontSize: fs(13),
    fontWeight: '700',
    color: '#374151',
    marginTop: 8
  },
  nfcCancelBtn: {
    marginTop: 18,
    paddingVertical: 12,
    paddingHorizontal: 32,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb'
  },
  nfcCancelText: {
    fontSize: fs(14),
    fontWeight: '700',
    color: '#6b7280'
  },
  input: {
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: fs(15),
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
    fontSize: fs(15),
    color: '#111827'
  },
  pickerPlaceholder: {
    fontSize: fs(15),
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
    fontSize: fs(15),
    fontWeight: '600',
    color: '#9ca3af'
  },
  toggleBtnTextActive: {
    color: '#1A1A1A'
  },
  // Tablette Ön/Arka yüz yan yana; telefonda alt alta
  idSidesRow: {
    flexDirection: isTablet ? 'row' : 'column',
    gap: 12
  },
  idSideCol: {
    flex: isTablet ? 1 : undefined
  },
  idSideLabel: {
    fontSize: fs(13),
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
    backgroundColor: '#f9fafb',
    // Tablette kimlik kutusu orantısız büyümesin
    width: '100%',
    maxWidth: isTablet ? 460 : undefined,
    alignSelf: isTablet ? 'center' : undefined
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
    fontSize: fs(13),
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
    fontSize: fs(12),
    fontWeight: '600',
    color: '#16a34a'
  },
  kvkkText: {
    fontSize: fs(11),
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
    fontSize: fs(13),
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
    fontSize: fs(16),
    fontWeight: '700',
    letterSpacing: 0.5
  },
  // Modal styles — tablette alttan sayfa yerine ortalanmış diyalog
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: isTablet ? 'center' : 'flex-end',
    ...(isTablet ? { alignItems: 'center', padding: 24 } : null)
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '70%',
    paddingBottom: 30,
    ...(isTablet ? { borderRadius: 20, maxWidth: 560, width: '100%' } : null)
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
    fontSize: fs(18),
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
    fontSize: fs(15),
    fontWeight: '600',
    color: '#111827'
  },
  branchItemCity: {
    fontSize: fs(13),
    color: '#6b7280',
    marginTop: 2
  },
  emptyText: {
    textAlign: 'center',
    color: '#9ca3af',
    padding: 24,
    fontSize: fs(14)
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
    fontSize: fs(18),
    fontWeight: '700'
  },
  cameraHint: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: fs(14)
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
};

export default KYCFormScreen;
