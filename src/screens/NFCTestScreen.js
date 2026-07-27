import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Image,
  ActivityIndicator,
  Platform,
  SafeAreaView,
} from 'react-native';
import { FontAwesome5 } from '@expo/vector-icons';
import { palette } from '../../theme/colors';
import MrzScanner from '../components/MrzScanner';

const PRIMARY = palette.headerGradientStart;
const DARK = '#1A1A1A';

// NFC kimlik okuma POC ekranı — MRZ (seri no + doğum + son geçerlilik) kamerayla
// taranır veya elle girilir, kart telefona yaklaştırılıp çip okunur.
// Native modül gerektirir (dev build, Expo Go'da çalışmaz).

// Girişi YYYY-AA-GG biçimine çeviren küçük yardımcı (sadece rakam + tire).
function formatDateInput(text) {
  const digits = text.replace(/\D/g, '').slice(0, 8);
  const y = digits.slice(0, 4);
  const m = digits.slice(4, 6);
  const d = digits.slice(6, 8);
  return [y, m, d].filter(Boolean).join('-');
}

export default function NFCTestScreen({ navigation }) {
  const [documentNo, setDocumentNo] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);
  const [scannerOpen, setScannerOpen] = useState(false);

  const handleScanned = (mrz) => {
    setScannerOpen(false);
    setDocumentNo(mrz.documentNumber.toUpperCase());
    setBirthDate(mrz.birthDate);
    setExpiryDate(mrz.expiryDate);
    setError(null);
  };

  const canRead =
    documentNo.trim().length >= 6 &&
    /^\d{4}-\d{2}-\d{2}$/.test(birthDate) &&
    /^\d{4}-\d{2}-\d{2}$/.test(expiryDate);

  const handleRead = async () => {
    setError(null);
    setResult(null);

    if (Platform.OS !== 'ios') {
      setError('Bu POC şu an sadece iOS için yapılandırıldı.');
      return;
    }

    let NfcPassportReader;
    try {
      NfcPassportReader = require('react-native-nfc-passport-reader').default;
    } catch {
      setError('NFC modülü bulunamadı. Dev build (expo run:ios) ile derlemen gerekiyor.');
      return;
    }

    setLoading(true);
    try {
      const res = await NfcPassportReader.startReading({
        bacKey: {
          documentNo: documentNo.trim().toUpperCase(),
          birthDate,
          expiryDate,
        },
        includeImages: true,
      });
      setResult(res);
    } catch (e) {
      setError(e?.message || 'Kart okunamadı. Bilgileri ve kartı kontrol edip tekrar deneyin.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <FontAwesome5 name="arrow-left" size={18} color={DARK} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Kimlik Okut (Test)</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.infoCard}>
          <FontAwesome5 name="info-circle" size={16} color={DARK} />
          <Text style={styles.infoText}>
            Kartın arkasını kameraya tut, bilgiler otomatik dolsun; sonra "Kartı Okut"a basıp
            kimliği telefonun üst arkasına yaklaştır ve sabit tut.
          </Text>
        </View>

        <TouchableOpacity style={styles.scanBtn} onPress={() => setScannerOpen(true)} activeOpacity={0.85}>
          <FontAwesome5 name="camera" size={16} color={DARK} />
          <Text style={styles.scanBtnText}>Kamerayla Tara (MRZ)</Text>
        </TouchableOpacity>

        <Text style={styles.label}>Belge / Seri No</Text>
        <TextInput
          style={styles.input}
          placeholder="Örn: A12B34567"
          placeholderTextColor="#94A3B8"
          autoCapitalize="characters"
          autoCorrect={false}
          value={documentNo}
          onChangeText={(t) => setDocumentNo(t.toUpperCase())}
        />

        <Text style={styles.label}>Doğum Tarihi</Text>
        <TextInput
          style={styles.input}
          placeholder="YYYY-AA-GG (örn: 1990-05-21)"
          placeholderTextColor="#94A3B8"
          keyboardType="number-pad"
          value={birthDate}
          onChangeText={(t) => setBirthDate(formatDateInput(t))}
        />

        <Text style={styles.label}>Son Geçerlilik Tarihi</Text>
        <TextInput
          style={styles.input}
          placeholder="YYYY-AA-GG (örn: 2030-05-21)"
          placeholderTextColor="#94A3B8"
          keyboardType="number-pad"
          value={expiryDate}
          onChangeText={(t) => setExpiryDate(formatDateInput(t))}
        />

        <TouchableOpacity
          style={[styles.readBtn, (!canRead || loading) && styles.readBtnDisabled]}
          onPress={handleRead}
          disabled={!canRead || loading}
          activeOpacity={0.85}
        >
          {loading ? (
            <ActivityIndicator color={DARK} />
          ) : (
            <>
              <FontAwesome5 name="wifi" size={16} color={DARK} />
              <Text style={styles.readBtnText}>Kartı Okut</Text>
            </>
          )}
        </TouchableOpacity>

        {error && (
          <View style={styles.errorBox}>
            <FontAwesome5 name="exclamation-circle" size={16} color="#DC2626" />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        {result && (
          <View style={styles.resultCard}>
            <Text style={styles.resultTitle}>Okunan Bilgiler</Text>
            {result.photo ? (
              <Image
                source={{ uri: `data:image/jpeg;base64,${result.photo}` }}
                style={styles.photo}
                resizeMode="cover"
              />
            ) : null}
            <Row label="Ad" value={result.firstName} />
            <Row label="Soyad" value={result.lastName} />
            <Row label="TC Kimlik No" value={result.identityNo} />
            <Row label="Doğum Tarihi" value={result.birthDate} />
            <Row label="Cinsiyet" value={result.gender} />
            <Row label="Uyruk" value={result.nationality} />
            <Row label="Belge No" value={result.documentNo} />
            <Row label="Son Geçerlilik" value={result.expiryDate} />
          </View>
        )}

      </ScrollView>

      <MrzScanner
        visible={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onScanned={handleScanned}
      />
    </SafeAreaView>
  );
}

function Row({ label, value }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value || '-'}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F0F1F3' },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12, backgroundColor: PRIMARY,
  },
  backBtn: {
    width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center',
  },
  headerTitle: { fontSize: 17, fontWeight: '700', color: DARK },
  content: { padding: 16, paddingBottom: 60 },
  infoCard: {
    flexDirection: 'row', gap: 8, backgroundColor: 'rgba(243,186,28,0.12)',
    borderRadius: 12, padding: 12, marginBottom: 16,
  },
  infoText: { flex: 1, fontSize: 13, color: '#6c757d', lineHeight: 18 },
  scanBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    borderWidth: 1.5, borderColor: PRIMARY, borderRadius: 12, paddingVertical: 13,
    marginBottom: 4, backgroundColor: 'rgba(243,186,28,0.08)',
  },
  scanBtnText: { fontSize: 15, fontWeight: '700', color: DARK },
  label: { fontSize: 13, fontWeight: '600', color: '#475569', marginBottom: 6, marginTop: 8 },
  input: {
    borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 12, fontSize: 16,
    fontWeight: '600', color: DARK, backgroundColor: '#FFFFFF',
  },
  readBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: PRIMARY, borderRadius: 12, paddingVertical: 15, marginTop: 20,
  },
  readBtnDisabled: { opacity: 0.5 },
  readBtnText: { fontSize: 15, fontWeight: '700', color: DARK },
  errorBox: {
    flexDirection: 'row', gap: 8, alignItems: 'flex-start',
    backgroundColor: 'rgba(239,68,68,0.08)', borderRadius: 12, padding: 12, marginTop: 16,
  },
  errorText: { flex: 1, fontSize: 13, color: '#DC2626', lineHeight: 18 },
  resultCard: {
    backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16, marginTop: 20,
  },
  resultTitle: { fontSize: 16, fontWeight: '800', color: DARK, marginBottom: 12 },
  photo: {
    width: 110, height: 140, borderRadius: 10, alignSelf: 'center',
    marginBottom: 16, backgroundColor: '#E2E8F0',
  },
  row: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#EEF2F6',
  },
  rowLabel: { fontSize: 13, color: '#94A3B8', fontWeight: '500' },
  rowValue: { fontSize: 14, color: DARK, fontWeight: '700', flexShrink: 1, textAlign: 'right', marginLeft: 12 },
});
