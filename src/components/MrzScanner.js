import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  TextInput,
  ScrollView,
  NativeModules,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImageManipulator from 'expo-image-manipulator';
import { FontAwesome5 } from '@expo/vector-icons';
import { palette } from '../../theme/colors';
import { parseMrzTD1 } from '../utils/mrz';

const PRIMARY = palette.headerGradientStart;
const DARK = '#1A1A1A';

// Platforma göre OCR: iOS'ta Vision (VisionOcr native modülü), Android'de ML Kit.
// İkisi de { available, recognize(uri) -> text } şeklinde normalize edilir.
function getOcr() {
  if (Platform.OS === 'ios') {
    const mod = NativeModules.VisionOcr;
    if (!mod?.recognize) return { available: false };
    return {
      available: true,
      recognize: async (uri) => {
        const res = await mod.recognize(uri);
        return (res && res.text) || '';
      },
    };
  }
  try {
    const TextRecognition = require('@react-native-ml-kit/text-recognition').default;
    return {
      available: true,
      recognize: async (uri) => {
        const res = await TextRecognition.recognize(uri);
        return (res && res.text) || '';
      },
    };
  } catch {
    return { available: false };
  }
}

// YYMMDD/tarih girişini YYYY-AA-GG'ye çevir (elle giriş için)
function formatDateInput(text) {
  const digits = text.replace(/\D/g, '').slice(0, 8);
  const y = digits.slice(0, 4);
  const m = digits.slice(4, 6);
  const d = digits.slice(6, 8);
  return [y, m, d].filter(Boolean).join('-');
}

// Kartın arkasındaki MRZ'yi kamerayla otomatik okur; tanımazsa elle giriş sunar.
// OCR native modülü (VisionOcr) bu derlemede yoksa doğrudan elle girişe düşer.
export default function MrzScanner({ visible, onClose, onScanned }) {
  const [permission, requestPermission] = useCameraPermissions();
  const insets = useSafeAreaInsets();
  const cameraRef = useRef(null);
  const scanningRef = useRef(false);
  const [status, setStatus] = useState('MRZ satırlarını çerçeveye hizala');
  const [showManual, setShowManual] = useState(false);

  // elle giriş alanları
  const [documentNo, setDocumentNo] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('');

  useEffect(() => {
    if (visible && permission && !permission.granted) {
      requestPermission();
    }
  }, [visible, permission]);

  useEffect(() => {
    if (!visible) {
      scanningRef.current = false;
      setShowManual(false);
      setStatus('MRZ satırlarını çerçeveye hizala');
      setDocumentNo(''); setBirthDate(''); setExpiryDate('');
      return;
    }
    scanningRef.current = true;
    let cancelled = false;
    let attempts = 0;

    // OCR modülü bu derlemede yoksa boşuna dönme; net uyarı ver + elle girişe düş.
    const ocr = getOcr();
    if (!ocr.available) {
      setStatus('OCR modülü bu derlemede yok — bilgileri elle girin');
      setShowManual(true);
      return;
    }

    // 8 sn sonra elle giriş seçeneğini göster
    const manualTimer = setTimeout(() => { if (!cancelled) setShowManual(true); }, 8000);

    const loop = async () => {
      await new Promise((r) => setTimeout(r, 700));
      while (scanningRef.current && !cancelled) {
        try {
          const cam = cameraRef.current;
          if (cam) {
            const photo = await cam.takePictureAsync({ quality: 0.9, shutterSound: false });
            if (photo?.uri) {
              let text = '';
              try {
                // Yeniden kodla: geçerli JPEG + yön düzeltmesi
                const manip = await ImageManipulator.manipulateAsync(
                  photo.uri,
                  [{ resize: { width: 1400 } }],
                  { compress: 0.9, format: ImageManipulator.SaveFormat.JPEG }
                );
                text = await ocr.recognize(manip.uri);
              } catch {
                // yut, tekrar dene
              }
              attempts += 1;
              const parsed = parseMrzTD1(text);
              if (parsed && scanningRef.current) {
                scanningRef.current = false;
                clearTimeout(manualTimer);
                setStatus('Okundu ✓');
                onScanned(parsed);
                return;
              }
              if (scanningRef.current) {
                setStatus(`Taranıyor… (${attempts})`);
              }
            }
          }
        } catch {
          // yut, tekrar dene
        }
        await new Promise((r) => setTimeout(r, 700));
      }
    };

    loop();
    return () => {
      cancelled = true;
      scanningRef.current = false;
      clearTimeout(manualTimer);
    };
  }, [visible]);

  const handleClose = () => {
    scanningRef.current = false;
    onClose();
  };

  const canSubmitManual =
    documentNo.trim().length >= 6 &&
    /^\d{4}-\d{2}-\d{2}$/.test(birthDate) &&
    /^\d{4}-\d{2}-\d{2}$/.test(expiryDate);

  const submitManual = () => {
    scanningRef.current = false;
    onScanned({
      documentNumber: documentNo.trim().toUpperCase(),
      birthDate,
      expiryDate,
    });
  };

  if (!visible) return null;

  if (!permission?.granted) {
    return (
      <View style={[StyleSheet.absoluteFill, styles.container, styles.permission, { zIndex: 1000 }]}>
        <FontAwesome5 name="camera" size={40} color="#94A3B8" />
        <Text style={styles.permText}>MRZ taramak için kamera izni gerekiyor.</Text>
        <TouchableOpacity style={styles.permBtn} onPress={requestPermission}>
          <Text style={styles.permBtnText}>İzin Ver</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={handleClose} style={{ marginTop: 12 }}>
          <Text style={{ color: '#6c757d' }}>Kapat</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={[StyleSheet.absoluteFill, styles.container, { zIndex: 1000 }]}>
      <CameraView ref={cameraRef} style={StyleSheet.absoluteFillObject} facing="back" />
      <View style={styles.overlay}>
        <View style={styles.top}>
          <TouchableOpacity onPress={handleClose} style={styles.closeBtn}>
            <FontAwesome5 name="times" size={20} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.title}>Kimlik / Pasaport Tara</Text>
          <View style={{ width: 40 }} />
        </View>

        <View style={styles.middle}>
          <View style={styles.frame} />
          <Text style={styles.hint}>
            Kimliğin arkasındaki veya pasaportun alt kısmındaki{'\n'}{'<<<'} içeren satırları çerçeveye getir
          </Text>
        </View>

        {!showManual ? (
          <View style={[styles.bottom, Platform.OS === 'android' && { paddingBottom: 24 + Math.max(insets.bottom, 32) }]}>
            <ActivityIndicator color="#FFFFFF" />
            <Text style={styles.status}>{status}</Text>
            <TouchableOpacity style={styles.manualLink} onPress={() => setShowManual(true)}>
              <Text style={styles.manualLinkText}>Elle Gir</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <ScrollView
            style={styles.manualPanel}
            contentContainerStyle={[styles.manualContent, Platform.OS === 'android' && { paddingBottom: 40 + Math.max(insets.bottom, 24) }]}
            keyboardShouldPersistTaps="handled"
          >
            <Text style={styles.manualTitle}>Elle MRZ Girişi</Text>
            <Text style={styles.manualDesc}>Tarama olmazsa kartın arkasındaki bilgileri gir.</Text>
            <TextInput
              style={styles.input}
              placeholder="Belge / Seri No (örn: A20P95164)"
              placeholderTextColor="#94A3B8"
              autoCapitalize="characters"
              autoCorrect={false}
              value={documentNo}
              onChangeText={(t) => setDocumentNo(t.toUpperCase())}
            />
            <TextInput
              style={styles.input}
              placeholder="Doğum Tarihi YYYY-AA-GG"
              placeholderTextColor="#94A3B8"
              keyboardType="number-pad"
              value={birthDate}
              onChangeText={(t) => setBirthDate(formatDateInput(t))}
            />
            <TextInput
              style={styles.input}
              placeholder="Son Geçerlilik YYYY-AA-GG"
              placeholderTextColor="#94A3B8"
              keyboardType="number-pad"
              value={expiryDate}
              onChangeText={(t) => setExpiryDate(formatDateInput(t))}
            />
            <TouchableOpacity
              style={[styles.submitBtn, !canSubmitManual && styles.submitBtnDisabled]}
              onPress={submitManual}
              disabled={!canSubmitManual}
            >
              <Text style={styles.submitBtnText}>Devam Et</Text>
            </TouchableOpacity>
            <Text style={styles.stillScanning}>{status}</Text>
          </ScrollView>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { backgroundColor: '#000' },
  overlay: { ...StyleSheet.absoluteFillObject, justifyContent: 'space-between' },
  top: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingTop: Platform.OS === 'ios' ? 60 : 30, paddingHorizontal: 16, paddingBottom: 12,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  closeBtn: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center', alignItems: 'center',
  },
  title: { fontSize: 17, fontWeight: '700', color: '#FFFFFF' },
  middle: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  frame: {
    width: '86%', height: 120, borderWidth: 2, borderColor: PRIMARY,
    borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.05)',
  },
  hint: {
    color: '#FFFFFF', fontSize: 14, textAlign: 'center', marginTop: 20,
    paddingHorizontal: 24, lineHeight: 20,
  },
  bottom: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
    paddingBottom: 44, paddingTop: 16, backgroundColor: 'rgba(0,0,0,0.4)',
  },
  status: { color: '#FFFFFF', fontSize: 15, fontWeight: '600' },
  manualLink: {
    marginLeft: 8, paddingHorizontal: 12, paddingVertical: 6,
    borderRadius: 8, borderWidth: 1, borderColor: 'rgba(255,255,255,0.6)',
  },
  manualLinkText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  manualPanel: { maxHeight: '55%', backgroundColor: '#FFFFFF' },
  manualContent: { padding: 20, paddingBottom: 40 },
  manualTitle: { fontSize: 16, fontWeight: '800', color: DARK },
  manualDesc: { fontSize: 12, color: '#6c757d', marginBottom: 12, marginTop: 2 },
  input: {
    borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, fontWeight: '600',
    color: DARK, backgroundColor: '#F8F9FA', marginBottom: 10,
  },
  submitBtn: {
    backgroundColor: PRIMARY, borderRadius: 12, paddingVertical: 14,
    alignItems: 'center', marginTop: 4,
  },
  submitBtnDisabled: { opacity: 0.5 },
  submitBtnText: { color: DARK, fontSize: 15, fontWeight: '700' },
  stillScanning: { fontSize: 11, color: '#94A3B8', textAlign: 'center', marginTop: 10 },
  permission: { justifyContent: 'center', alignItems: 'center', padding: 32, gap: 12, backgroundColor: '#F0F1F3' },
  permText: { fontSize: 15, color: DARK, textAlign: 'center' },
  permBtn: { backgroundColor: PRIMARY, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 10, marginTop: 8 },
  permBtnText: { color: DARK, fontWeight: '700' },
});
