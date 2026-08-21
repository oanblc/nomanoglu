import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, StatusBar, Image,
  ActivityIndicator, FlatList, Alert, Animated, Easing,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImageManipulator from 'expo-image-manipulator';
import { FontAwesome5 } from '@expo/vector-icons';
import { palette } from '../../theme/colors';
import { API_URL } from '../config';
import { getEmployeeToken, clearEmployeeToken, getEmployeeBranch, setEmployeeBranch } from '../utils/employeeToken';
import { useResponsive } from '../hooks/useResponsive';
import PanelHeader from '../components/PanelHeader';

const PRIMARY = palette.headerGradientStart;
const SCAN_FRAME_HEIGHT = 260;

// Şubeler arası ürün sorgulama: fotoğraf çek → görsel olarak en yakın adayları göster →
// satışçı doğru ürünü seçer → o modelin tüm şubelerdeki stok/detayları listelenir.
const UrunSorgulaScreen = ({ navigation }) => {
  const { isTablet } = useResponsive();
  const styles = useMemo(() => makeStyles(isTablet), [isTablet]);
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef(null);

  const [mode, setMode] = useState('loading'); // loading | branchSelect | camera | searching | candidates | loadingDetail | detail
  const [candidates, setCandidates] = useState([]);
  const [selectedModel, setSelectedModel] = useState(null);
  const [branchStock, setBranchStock] = useState([]);
  const [token, setToken] = useState(null);
  const [capturedUri, setCapturedUri] = useState(null);
  const [branches, setBranches] = useState([]);
  const [employeeBranch, setEmployeeBranchState] = useState(null);
  const scanAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (mode !== 'searching') return;
    scanAnim.setValue(0);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(scanAnim, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(scanAnim, { toValue: 0, duration: 1400, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [mode]);

  useEffect(() => {
    const start = async () => {
      const t = await getEmployeeToken();
      if (!t) {
        navigation.replace('EmployeeLogin');
        return;
      }
      setToken(t);

      const branch = await getEmployeeBranch();
      if (branch?.branchId) {
        setEmployeeBranchState(branch);
        setMode('camera');
        return;
      }

      try {
        const res = await fetch(`${API_URL}/api/branches`);
        const data = await res.json();
        if (data.success) setBranches(data.data);
      } catch (error) {
        console.log('Şube listesi alınamadı:', error);
      }
      setMode('branchSelect');
    };
    start();
  }, []);

  useEffect(() => {
    if (mode === 'camera' && permission && !permission.granted) {
      requestPermission();
    }
  }, [mode, permission]);

  const handleSelectBranch = async (branch) => {
    const info = { branchId: branch.id || branch._id, branchName: branch.name };
    await setEmployeeBranch(info);
    setEmployeeBranchState(info);
    setMode('camera');
  };

  const authedFetch = async (path, options = {}) => {
    const res = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: { ...(options.headers || {}), Authorization: `Bearer ${token}` },
    });
    if (res.status === 401 || res.status === 403) {
      await clearEmployeeToken();
      navigation.replace('EmployeeLogin');
      throw new Error('Oturum sona erdi');
    }
    return res.json();
  };

  const handleCapture = async () => {
    if (!cameraRef.current || !token) return;
    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.8, shutterSound: false });
      setCapturedUri(photo.uri);
      setMode('searching');
      const manip = await ImageManipulator.manipulateAsync(
        photo.uri,
        [{ resize: { width: 1000 } }],
        { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG, base64: true }
      );
      const photoBase64 = `data:image/jpeg;base64,${manip.base64}`;

      const result = await authedFetch('/api/products/search-by-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ photoBase64 }),
      });

      if (result.success) {
        setCandidates(result.data || []);
        setMode('candidates');
      } else {
        Alert.alert('Hata', result.message || 'Ürün aranamadı');
        setMode('camera');
      }
    } catch (error) {
      console.log('Ürün arama hatası:', error);
      Alert.alert('Hata', 'Fotoğraf gönderilemedi, tekrar deneyin.');
      setMode('camera');
    }
  };

  const handleSelectCandidate = async (candidate) => {
    setSelectedModel(candidate.model);
    setMode('loadingDetail');
    try {
      const result = await authedFetch(`/api/products/by-model/${encodeURIComponent(candidate.model)}`);
      if (result.success) {
        setBranchStock(result.data || []);
        setMode('detail');
      } else {
        Alert.alert('Hata', result.message || 'Stok bilgisi alınamadı');
        setMode('candidates');
      }
    } catch (error) {
      console.log('Stok sorgu hatası:', error);
      Alert.alert('Hata', 'Stok bilgisi alınamadı, tekrar deneyin.');
      setMode('candidates');
    }
  };

  const resetToCamera = () => {
    setCandidates([]);
    setSelectedModel(null);
    setBranchStock([]);
    setCapturedUri(null);
    setMode('camera');
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={palette.headerGradientStart} />
      <PanelHeader title="Ürün Sorgula" navigation={navigation} showBack />

      {mode === 'loading' && (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={PRIMARY} />
        </View>
      )}

      {mode === 'branchSelect' && (
        <FlatList
          contentContainerStyle={styles.list}
          data={branches}
          keyExtractor={(item) => item.id || item._id}
          ListHeaderComponent={<Text style={styles.listTitle}>Hangi şubedesiniz?</Text>}
          renderItem={({ item }) => (
            <TouchableOpacity style={styles.branchCard} onPress={() => handleSelectBranch(item)}>
              <FontAwesome5 name="store" size={16} color={PRIMARY} style={{ marginRight: 12 }} />
              <View style={{ flex: 1 }}>
                <Text style={styles.candidateModel}>{item.name}</Text>
                <Text style={styles.candidateSub}>{item.city}</Text>
              </View>
              <FontAwesome5 name="chevron-right" size={14} color="#D1D5DB" />
            </TouchableOpacity>
          )}
          ListEmptyComponent={<Text style={styles.emptyText}>Şube bulunamadı</Text>}
        />
      )}

      {mode === 'camera' && (
        <View style={styles.cameraWrap}>
          {!permission?.granted ? (
            <View style={styles.permission}>
              <FontAwesome5 name="camera" size={40} color="#94A3B8" />
              <Text style={styles.permText}>Ürün fotoğrafı çekmek için kamera izni gerekiyor.</Text>
              <TouchableOpacity style={styles.permBtn} onPress={requestPermission}>
                <Text style={styles.permBtnText}>İzin Ver</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              <CameraView ref={cameraRef} style={styles.camera} facing="back" />
              <View style={styles.overlay}>
                <View style={styles.frame} />
                <Text style={styles.hint}>Ürünü çerçeveye getirip fotoğraf çek</Text>
              </View>
              {employeeBranch && (
                <TouchableOpacity style={styles.branchPill} onPress={() => setMode('branchSelect')}>
                  <FontAwesome5 name="store" size={11} color="#FFFFFF" style={{ marginRight: 6 }} />
                  <Text style={styles.branchPillText}>{employeeBranch.branchName}</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity style={styles.captureBtn} onPress={handleCapture}>
                <FontAwesome5 name="camera" size={22} color="#1A1A1A" />
                <Text style={styles.captureBtnText}>Fotoğraf Çek</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      )}

      {mode === 'searching' && (
        <View style={styles.scanWrap}>
          {capturedUri && <Image source={{ uri: capturedUri }} style={styles.scanImage} resizeMode="cover" />}
          <View style={styles.scanDarken} />
          <View style={styles.scanFrame}>
            <Animated.View
              style={[
                styles.scanLine,
                {
                  transform: [
                    {
                      translateY: scanAnim.interpolate({ inputRange: [0, 1], outputRange: [0, SCAN_FRAME_HEIGHT] }),
                    },
                  ],
                },
              ]}
            />
          </View>
          <View style={styles.scanFooter}>
            <ActivityIndicator size="small" color="#FFFFFF" style={{ marginBottom: 8 }} />
            <Text style={styles.scanText}>Ürün analiz ediliyor…</Text>
          </View>
        </View>
      )}

      {mode === 'candidates' && (
        <FlatList
          contentContainerStyle={styles.list}
          data={candidates}
          keyExtractor={(item) => item.stokKodu}
          ListHeaderComponent={
            <Text style={styles.listTitle}>
              {candidates.length > 0 ? 'Olası eşleşmeler — doğru ürünü seçin' : 'Eşleşme bulunamadı'}
            </Text>
          }
          renderItem={({ item }) => (
            <TouchableOpacity style={styles.candidateCard} onPress={() => handleSelectCandidate(item)}>
              {item.photoRef ? (
                <Image source={{ uri: item.photoRef }} style={styles.candidateImage} />
              ) : (
                <View style={[styles.candidateImage, styles.candidateImagePlaceholder]}>
                  <FontAwesome5 name="image" size={20} color="#D1D5DB" />
                </View>
              )}
              <View style={styles.candidateInfo}>
                <Text style={styles.candidateModel}>{item.model}</Text>
                <Text style={styles.candidateSub}>{item.mamTuru} · {item.cinsi}{item.renk ? ` · ${item.renk}` : ''}</Text>
              </View>
              <FontAwesome5 name="chevron-right" size={14} color="#D1D5DB" />
            </TouchableOpacity>
          )}
          ListFooterComponent={
            <TouchableOpacity style={styles.retryBtn} onPress={resetToCamera}>
              <FontAwesome5 name="redo" size={14} color={PRIMARY} style={{ marginRight: 8 }} />
              <Text style={styles.retryBtnText}>Tekrar Çek</Text>
            </TouchableOpacity>
          }
        />
      )}

      {mode === 'loadingDetail' && (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={PRIMARY} />
          <Text style={styles.centerText}>Şube stokları getiriliyor…</Text>
        </View>
      )}

      {mode === 'detail' && (
        <FlatList
          contentContainerStyle={styles.list}
          data={branchStock}
          keyExtractor={(item) => item.stokKodu}
          ListHeaderComponent={<Text style={styles.listTitle}>{selectedModel} — şube stokları</Text>}
          renderItem={({ item }) => (
            <View style={styles.stockCard}>
              <View style={styles.stockRow}>
                <FontAwesome5 name="store" size={14} color={PRIMARY} style={{ marginRight: 8 }} />
                <Text style={styles.stockBranch}>{item.branchName}</Text>
              </View>
              <Text style={styles.stockDetail}>
                {item.mamTuru} · {item.cinsi} · {item.miktar} gr{item.renk ? ` · ${item.renk}` : ''}
              </Text>
              <Text style={styles.stockCode}>Stok Kodu: {item.stokKodu}</Text>
            </View>
          )}
          ListEmptyComponent={<Text style={styles.emptyText}>Bu modelin stokta olduğu bir şube bulunamadı</Text>}
          ListFooterComponent={
            <TouchableOpacity style={styles.retryBtn} onPress={resetToCamera}>
              <FontAwesome5 name="redo" size={14} color={PRIMARY} style={{ marginRight: 8 }} />
              <Text style={styles.retryBtnText}>Yeni Sorgu</Text>
            </TouchableOpacity>
          }
        />
      )}
    </View>
  );
};

const makeStyles = (isTablet) => {
  const fs = (n) => (isTablet ? Math.round(n * 1.15) : n);

  return StyleSheet.create({
    container: { flex: 1, backgroundColor: '#f8f9fa' },
    cameraWrap: { flex: 1, backgroundColor: '#000' },
    camera: { flex: 1 },
    overlay: {
      ...StyleSheet.absoluteFillObject, justifyContent: 'center', alignItems: 'center',
    },
    frame: {
      width: '80%', height: '45%', borderWidth: 2, borderColor: PRIMARY,
      borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.05)',
    },
    hint: {
      color: '#FFFFFF', fontSize: fs(14), textAlign: 'center', marginTop: 16,
      paddingHorizontal: 24,
    },
    captureBtn: {
      position: 'absolute', bottom: 36, alignSelf: 'center',
      flexDirection: 'row', alignItems: 'center',
      backgroundColor: PRIMARY, borderRadius: 28, paddingVertical: 14, paddingHorizontal: 24,
      shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.3, shadowRadius: 6,
      elevation: 4,
    },
    captureBtnText: { color: '#1A1A1A', fontSize: fs(15), fontWeight: '700', marginLeft: 10 },
    branchPill: {
      position: 'absolute', top: 16, alignSelf: 'center',
      flexDirection: 'row', alignItems: 'center',
      backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 16, paddingVertical: 6, paddingHorizontal: 12,
    },
    branchPillText: { color: '#FFFFFF', fontSize: fs(12), fontWeight: '600' },
    branchCard: {
      flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF',
      borderRadius: 12, padding: 14, marginBottom: 12,
      shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 6,
      elevation: 2, borderWidth: 1, borderColor: '#F3F4F6',
    },
    permission: {
      flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32, gap: 12,
      backgroundColor: '#F0F1F3',
    },
    permText: { fontSize: fs(15), color: '#1A1A1A', textAlign: 'center' },
    permBtn: { backgroundColor: PRIMARY, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 10, marginTop: 8 },
    permBtnText: { color: '#1A1A1A', fontWeight: '700' },
    centerBox: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 },
    centerText: { fontSize: fs(14), color: '#6b7280' },
    scanWrap: { flex: 1, backgroundColor: '#000', justifyContent: 'center', alignItems: 'center' },
    scanImage: { ...StyleSheet.absoluteFillObject },
    scanDarken: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.25)' },
    scanFrame: {
      width: '80%', height: SCAN_FRAME_HEIGHT, borderWidth: 2, borderColor: PRIMARY,
      borderRadius: 16, overflow: 'hidden',
    },
    scanLine: {
      width: '100%', height: 3, backgroundColor: PRIMARY,
      shadowColor: PRIMARY, shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.9, shadowRadius: 8,
    },
    scanFooter: { position: 'absolute', bottom: 60, alignItems: 'center' },
    scanText: { color: '#FFFFFF', fontSize: fs(15), fontWeight: '600' },
    list: { padding: 16, paddingBottom: 32 },
    listTitle: { fontSize: fs(15), fontWeight: '700', color: '#1F2937', marginBottom: 12 },
    candidateCard: {
      flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF',
      borderRadius: 12, padding: 12, marginBottom: 12,
      shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 6,
      elevation: 2, borderWidth: 1, borderColor: '#F3F4F6',
    },
    candidateImage: { width: 56, height: 56, borderRadius: 10, marginRight: 12, backgroundColor: '#F3F4F6' },
    candidateImagePlaceholder: { justifyContent: 'center', alignItems: 'center' },
    candidateInfo: { flex: 1 },
    candidateModel: { fontSize: fs(15), fontWeight: '700', color: '#1F2937' },
    candidateSub: { fontSize: fs(12), color: '#6B7280', marginTop: 2 },
    stockCard: {
      backgroundColor: '#FFFFFF', borderRadius: 12, padding: 14, marginBottom: 12,
      shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 6,
      elevation: 2, borderWidth: 1, borderColor: '#F3F4F6',
    },
    stockRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
    stockBranch: { fontSize: fs(15), fontWeight: '700', color: '#1F2937' },
    stockDetail: { fontSize: fs(13), color: '#374151' },
    stockCode: { fontSize: fs(11), color: '#9CA3AF', marginTop: 4 },
    emptyText: { textAlign: 'center', color: '#9ca3af', padding: 24, fontSize: fs(14) },
    retryBtn: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
      paddingVertical: 14, marginTop: 4,
    },
    retryBtnText: { color: PRIMARY, fontSize: fs(15), fontWeight: '700' },
  });
};

export default UrunSorgulaScreen;
