import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, StatusBar, Image,
  ActivityIndicator, FlatList, ScrollView, Alert, Animated, Easing, Modal,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImageManipulator from 'expo-image-manipulator';
import { FontAwesome5 } from '@expo/vector-icons';
import { palette } from '../../theme/colors';
import { API_URL } from '../config';
import { getEmployeeToken, clearEmployeeToken } from '../utils/employeeToken';
import { useResponsive } from '../hooks/useResponsive';
import PanelHeader from '../components/PanelHeader';

const PRIMARY = palette.headerGradientStart;
const GOLD_DEEP = '#C9930A';
const GOLD_SOFT = '#FBF0D2';
const GOLD_SOFT_BORDER = '#EFDBA0';
const SURFACE_ALT = '#F7F5F0';
const REVIEW_BORDER = '#EDE8DA';
const SCAN_FRAME_HEIGHT = 260;

// Şubeler arası ürün sorgulama: fotoğraf çek → görsel olarak en yakın adayları göster →
// satışçı doğru ürünü seçer → o modelin tüm şubelerdeki stok/detayları listelenir.
const UrunSorgulaScreen = ({ navigation }) => {
  const { isTablet } = useResponsive();
  const styles = useMemo(() => makeStyles(isTablet), [isTablet]);
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef(null);

  const [mode, setMode] = useState('loading'); // loading | camera | reviewPhotos | searching | candidates | loadingDetail | detail
  const [candidates, setCandidates] = useState([]);
  const [selectedModel, setSelectedModel] = useState(null);
  const [selectedCandidate, setSelectedCandidate] = useState(null);
  const [branchStock, setBranchStock] = useState([]);
  const [detailKaynak, setDetailKaynak] = useState('ml');
  const [token, setToken] = useState(null);
  // Ana fotoğraf + isteğe bağlı en fazla 2 ek fotoğraf (örn. kilit/detay yakın çekimi) —
  // ana fotoğrafta net görünmeyen bir detay ek fotoğrafta görünebilir, rerank hepsini birlikte
  // değerlendirir. { uri, base64 } çiftleri tutulur.
  const [photos, setPhotos] = useState([]);
  const [gecenSaniye, setGecenSaniye] = useState(0);
  const MAX_PHOTOS = 3;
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

  // Arama genelde 8-12 saniye sürüyor — kullanıcıya beklerken geçen süreyi göster.
  useEffect(() => {
    if (mode !== 'searching') {
      setGecenSaniye(0);
      return;
    }
    const interval = setInterval(() => setGecenSaniye((s) => s + 1), 1000);
    return () => clearInterval(interval);
  }, [mode]);

  useEffect(() => {
    const start = async () => {
      const t = await getEmployeeToken();
      if (!t) {
        navigation.replace('EmployeeLogin');
        return;
      }
      setToken(t);
      setMode('camera');
    };
    start();
  }, []);

  useEffect(() => {
    if (mode === 'camera' && permission && !permission.granted) {
      requestPermission();
    }
  }, [mode, permission]);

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
      const manip = await ImageManipulator.manipulateAsync(
        photo.uri,
        [{ resize: { width: 1000 } }],
        { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG, base64: true }
      );
      const base64 = `data:image/jpeg;base64,${manip.base64}`;
      setPhotos((prev) => [...prev, { uri: photo.uri, base64 }]);
      setMode('reviewPhotos');
    } catch (error) {
      console.log('Fotoğraf çekim hatası:', error);
      Alert.alert('Hata', 'Fotoğraf çekilemedi, tekrar deneyin.');
    }
  };

  const handleSearch = async () => {
    if (photos.length === 0 || !token) return;
    setMode('searching');
    try {
      const [photoBase64, ...extraPhotos] = photos.map((p) => p.base64);
      const result = await authedFetch('/api/products/search-by-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(extraPhotos.length > 0 ? { photoBase64, extraPhotos } : { photoBase64 }),
      });

      if (result.success) {
        setCandidates(result.data || []);
        setMode('candidates');
      } else {
        Alert.alert('Hata', result.message || 'Ürün aranamadı');
        setMode('reviewPhotos');
      }
    } catch (error) {
      console.log('Ürün arama hatası:', error);
      Alert.alert('Hata', 'Fotoğraf gönderilemedi, tekrar deneyin.');
      setMode('reviewPhotos');
    }
  };

  const handleRemovePhoto = (index) => {
    setPhotos((prev) => {
      const next = prev.filter((_, i) => i !== index);
      if (next.length === 0) setMode('camera');
      return next;
    });
  };

  const handleSelectCandidate = async (candidate) => {
    setSelectedModel(candidate.model);
    setSelectedCandidate(candidate);
    setMode('loadingDetail');
    try {
      const result = await authedFetch(`/api/products/by-model/${encodeURIComponent(candidate.model)}`);
      if (result.success) {
        setDetailKaynak(result.kaynak || 'ml');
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

  const enYuksekGuven = typeof candidates[0]?.rerankSkor === 'number' ? candidates[0].rerankSkor : 100;
  const [zoomedImage, setZoomedImage] = useState(null);

  // Şube stok bağlantısı henüz yok — aynı "şube" (Online Mağaza) altında onlarca gram
  // varyantı tekrar tekrar tam kart olarak listelenince ekran gereksiz uzuyordu. Şubeye göre
  // gruplayıp her grubun içindeki varyantları küçük bir gram grid'inde gösteriyoruz.
  const branchGroups = useMemo(() => {
    const map = new Map();
    branchStock.forEach((item) => {
      const key = item.branchName || 'Bilinmeyen Şube';
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(item);
    });
    return Array.from(map.entries()).map(([branchName, items]) => ({ branchName, items }));
  }, [branchStock]);

  const resetToCamera = () => {
    setCandidates([]);
    setSelectedModel(null);
    setSelectedCandidate(null);
    setBranchStock([]);
    setPhotos([]);
    setMode('camera');
  };

  // Header'daki geri oku, ekranın kendi içindeki adımı bir geri alır (detay → sonuçlar →
  // fotoğraf önizleme → kamera) — doğrudan Şube Paneli'ne atlamaz. Sadece kamera adımındayken
  // gerçekten geri gider.
  const handleBackPress = () => {
    if (mode === 'detail') {
      setBranchStock([]);
      setSelectedModel(null);
      setSelectedCandidate(null);
      setMode('candidates');
    } else if (mode === 'candidates') {
      resetToCamera();
    } else if (mode === 'reviewPhotos') {
      resetToCamera();
    } else {
      navigation.goBack();
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={palette.headerGradientStart} />
      <PanelHeader title="Ürün Sorgula" navigation={navigation} showBack onBackPress={handleBackPress} />

      {mode === 'loading' && (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={PRIMARY} />
        </View>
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
                <Text style={styles.hint}>
                  {photos.length === 0
                    ? 'Ürünü çerçeveye getirip fotoğraf çek'
                    : 'Şimdi kilit/detay noktasını yakın çekim yapabilirsin'}
                </Text>
              </View>
              <TouchableOpacity style={styles.captureBtn} onPress={handleCapture}>
                <FontAwesome5 name="camera" size={22} color="#1A1A1A" />
                <Text style={styles.captureBtnText}>Fotoğraf Çek</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      )}

      {mode === 'reviewPhotos' && (
        <View style={styles.reviewWrap}>
          <View style={styles.reviewTitleBlock}>
            <View style={styles.reviewEyebrow}>
              <FontAwesome5 name="images" size={11} color={GOLD_DEEP} />
              <Text style={styles.reviewEyebrowText}>{photos.length} / {MAX_PHOTOS} FOTOĞRAF</Text>
            </View>
            <Text style={styles.reviewTitle}>Fotoğrafları gözden geçir</Text>
            <Text style={styles.reviewSubtitle}>
              Ürün net görünmüyorsa <Text style={styles.reviewSubtitleBold}>kilit veya detay noktasının</Text> yakın çekimini ekleyerek aramanın doğruluğunu artırabilirsin.
            </Text>
          </View>

          <View style={styles.reviewGridCard}>
            <View style={styles.reviewGrid}>
              {photos.map((p, i) => (
                <View key={i} style={styles.reviewTile}>
                  <Image source={{ uri: p.uri }} style={styles.reviewTileImage} resizeMode="cover" />
                  <View style={styles.reviewTileTag}>
                    <Text style={styles.reviewTileTagText}>{i === 0 ? 'Genel görünüm' : 'Detay'}</Text>
                  </View>
                  <TouchableOpacity style={styles.reviewTileRemove} onPress={() => handleRemovePhoto(i)}>
                    <FontAwesome5 name="times" size={10} color="#FFFFFF" />
                  </TouchableOpacity>
                </View>
              ))}
              {photos.length < MAX_PHOTOS && (
                <TouchableOpacity style={styles.reviewTileAdd} onPress={() => setMode('camera')}>
                  <FontAwesome5 name="plus" size={16} color={GOLD_DEEP} />
                  <Text style={styles.reviewTileAddText}>Detay Ekle</Text>
                </TouchableOpacity>
              )}
              {Array.from({ length: Math.max(0, MAX_PHOTOS - photos.length - 1) }).map((_, i) => (
                <View key={`placeholder-${i}`} style={[styles.reviewTileAdd, styles.reviewTileAddDimmed]}>
                  <FontAwesome5 name="plus" size={16} color={GOLD_DEEP} />
                  <Text style={styles.reviewTileAddText}>Detay Ekle</Text>
                </View>
              ))}
            </View>
            <View style={styles.reviewHintRow}>
              <FontAwesome5 name="info-circle" size={14} color={GOLD_DEEP} style={{ marginTop: 1 }} />
              <Text style={styles.reviewHintText}>
                Örn. kilit/toka mekanizması, harf veya taş detayı — sistem tüm fotoğrafları birlikte değerlendirir.
              </Text>
            </View>
          </View>

          <View style={styles.reviewFooter}>
            <TouchableOpacity style={styles.searchBtn} onPress={handleSearch}>
              <FontAwesome5 name="search" size={16} color="#1A1A1A" />
              <Text style={styles.searchBtnText}>Ara</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.retakeBtn} onPress={resetToCamera}>
              <Text style={styles.retakeBtnText}>Baştan çek</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {mode === 'searching' && (
        <View style={styles.scanWrap}>
          {photos[0]?.uri && <Image source={{ uri: photos[0].uri }} style={styles.scanImage} resizeMode="cover" />}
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
            <Text style={styles.scanText}>Ürün analiz ediliyor… {gecenSaniye} sn</Text>
            <Text style={styles.scanSubText}>Genelde 10-12 saniye sürer</Text>
          </View>
        </View>
      )}

      {mode === 'candidates' && (
        <FlatList
          contentContainerStyle={styles.list}
          data={candidates}
          keyExtractor={(item) => item.stokKodu}
          ListHeaderComponent={
            <View style={{ marginBottom: 12 }}>
              <Text style={styles.listTitle}>
                {candidates.length === 0
                  ? 'Eşleşme bulunamadı'
                  : enYuksekGuven >= 80
                    ? 'Olası eşleşmeler — doğru ürünü seçin'
                    : 'Birebir aynısı bulunamadı'}
              </Text>
              {candidates.length > 0 && enYuksekGuven < 80 && (
                <Text style={styles.kaynakNote}>En yakın olası ürünler aşağıda listeleniyor, tam eşleşme garanti değil.</Text>
              )}
            </View>
          }
          renderItem={({ item }) => (
            <TouchableOpacity style={styles.candidateCard} onPress={() => handleSelectCandidate(item)}>
              {item.photoRef ? (
                <TouchableOpacity onPress={() => setZoomedImage(item.photoRef)}>
                  <Image source={{ uri: item.photoRef }} style={styles.candidateImage} />
                </TouchableOpacity>
              ) : (
                <View style={[styles.candidateImage, styles.candidateImagePlaceholder]}>
                  <FontAwesome5 name="image" size={20} color="#D1D5DB" />
                </View>
              )}
              <View style={styles.candidateInfo}>
                <Text style={styles.candidateModel}>{item.model}</Text>
                <Text style={styles.candidateSub}>{item.mamTuru} · {item.cinsi}{item.renk ? ` · ${item.renk}` : ''}</Text>
                {typeof item.rerankSkor === 'number' && item.rerankSkor >= 0 && (
                  <Text style={[styles.confidenceText, item.rerankSkor >= 80 ? styles.confidenceHigh : styles.confidenceLow]}>
                    Eşleşme olasılığı: %{item.rerankSkor}
                  </Text>
                )}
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
        <ScrollView contentContainerStyle={styles.detailScroll}>
          <View style={styles.heroCard}>
            {selectedCandidate?.photoRef ? (
              <TouchableOpacity onPress={() => setZoomedImage(selectedCandidate.photoRef)}>
                <Image source={{ uri: selectedCandidate.photoRef }} style={styles.heroPhoto} />
              </TouchableOpacity>
            ) : (
              <View style={[styles.heroPhoto, styles.candidateImagePlaceholder]}>
                <FontAwesome5 name="image" size={26} color="#D1D5DB" />
              </View>
            )}
            {selectedCandidate?.mamTuru ? (
              <View style={styles.heroTypeBadge}>
                <Text style={styles.heroTypeBadgeText}>{selectedCandidate.mamTuru.toUpperCase()}</Text>
              </View>
            ) : null}
            <Text style={styles.heroTitle}>{selectedModel}</Text>
          </View>

          {detailKaynak === 'katalog' && (
            <View style={styles.amberNote}>
              <FontAwesome5 name="info-circle" size={14} color="#9A5B10" style={{ marginTop: 1 }} />
              <Text style={styles.amberNoteText}>Şube stok bilgisi henüz bağlı değil — aşağıda ürün kataloğu bilgisi gösteriliyor.</Text>
            </View>
          )}

          {branchGroups.length === 0 && (
            <Text style={styles.emptyText}>Bu modelin stokta olduğu bir şube bulunamadı</Text>
          )}

          {branchGroups.map((group) => (
            <View key={group.branchName} style={styles.branchGroup}>
              <View style={styles.branchHeader}>
                <FontAwesome5 name="store" size={14} color={GOLD_DEEP} />
                <Text style={styles.branchHeaderText}>{group.branchName}</Text>
              </View>
              <View style={styles.gramGrid}>
                {group.items.map((item) => (
                  <View key={item.stokKodu} style={styles.gramChip}>
                    <Text style={styles.gramChipGr}>{item.miktar ? `${item.miktar} gr` : '—'}</Text>
                    {item.stokAdedi > 0 && (
                      <Text style={styles.gramChipAdet}><Text style={styles.gramChipAdetBold}>{item.stokAdedi}</Text> adet</Text>
                    )}
                    <Text style={styles.gramChipKod} numberOfLines={1}>{item.stokKodu}</Text>
                  </View>
                ))}
              </View>
            </View>
          ))}

          <TouchableOpacity style={styles.retryLink} onPress={resetToCamera}>
            <FontAwesome5 name="redo" size={13} color={GOLD_DEEP} style={{ marginRight: 8 }} />
            <Text style={styles.retryLinkText}>Yeni Sorgu</Text>
          </TouchableOpacity>
        </ScrollView>
      )}

      <Modal visible={!!zoomedImage} transparent animationType="fade" onRequestClose={() => setZoomedImage(null)}>
        <TouchableOpacity style={styles.zoomOverlay} activeOpacity={1} onPress={() => setZoomedImage(null)}>
          {zoomedImage && (
            <Image source={{ uri: zoomedImage }} style={styles.zoomImage} resizeMode="contain" />
          )}
          <TouchableOpacity style={styles.zoomCloseBtn} onPress={() => setZoomedImage(null)}>
            <FontAwesome5 name="times" size={20} color="#FFFFFF" />
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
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
    permission: {
      flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32, gap: 12,
      backgroundColor: '#F0F1F3',
    },
    permText: { fontSize: fs(15), color: '#1A1A1A', textAlign: 'center' },
    permBtn: { backgroundColor: PRIMARY, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 10, marginTop: 8 },
    permBtnText: { color: '#1A1A1A', fontWeight: '700' },
    reviewWrap: { flex: 1, backgroundColor: '#FFFFFF', paddingHorizontal: 20, paddingTop: 24, justifyContent: 'space-between' },
    reviewTitleBlock: { alignItems: 'center', marginBottom: 18 },
    reviewEyebrow: {
      flexDirection: 'row', alignItems: 'center', gap: 6,
      backgroundColor: GOLD_SOFT, borderWidth: 1, borderColor: GOLD_SOFT_BORDER,
      borderRadius: 999, paddingVertical: 4, paddingHorizontal: 12, marginBottom: 10,
    },
    reviewEyebrowText: { color: GOLD_DEEP, fontSize: fs(11), fontWeight: '700', letterSpacing: 0.4 },
    reviewTitle: { fontSize: fs(19), fontWeight: '800', color: '#1A1A1A', marginBottom: 6, textAlign: 'center' },
    reviewSubtitle: { fontSize: fs(13), lineHeight: fs(19), color: '#6b7280', textAlign: 'center', paddingHorizontal: 4 },
    reviewSubtitleBold: { color: '#1A1A1A', fontWeight: '600' },
    reviewGridCard: {
      backgroundColor: SURFACE_ALT, borderWidth: 1, borderColor: REVIEW_BORDER,
      borderRadius: 20, padding: 16,
    },
    reviewGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    reviewTile: {
      width: '31%', aspectRatio: 1, borderRadius: 14, overflow: 'hidden',
    },
    reviewTileImage: { width: '100%', height: '100%', backgroundColor: '#E5E7EB' },
    reviewTileTag: {
      position: 'absolute', left: 6, bottom: 6,
      backgroundColor: 'rgba(26,26,26,0.72)', borderRadius: 999,
      paddingVertical: 3, paddingHorizontal: 7,
    },
    reviewTileTagText: { color: '#FFFFFF', fontSize: fs(9), fontWeight: '700' },
    reviewTileRemove: {
      position: 'absolute', top: 6, right: 6, width: 20, height: 20, borderRadius: 10,
      backgroundColor: 'rgba(26,26,26,0.55)', justifyContent: 'center', alignItems: 'center',
    },
    reviewTileAdd: {
      width: '31%', aspectRatio: 1, borderRadius: 14,
      borderWidth: 1.5, borderColor: GOLD_SOFT_BORDER, borderStyle: 'dashed',
      backgroundColor: '#FFFFFF', justifyContent: 'center', alignItems: 'center', gap: 5,
    },
    reviewTileAddDimmed: { opacity: 0.45 },
    reviewTileAddText: { color: GOLD_DEEP, fontSize: fs(10), fontWeight: '700', textAlign: 'center' },
    reviewHintRow: {
      flexDirection: 'row', alignItems: 'flex-start', gap: 8,
      marginTop: 14, paddingTop: 14, borderTopWidth: 1, borderTopColor: REVIEW_BORDER,
    },
    reviewHintText: { flex: 1, fontSize: fs(11.5), lineHeight: fs(16), color: '#8A8272' },
    reviewFooter: { paddingBottom: 24, gap: 10 },
    searchBtn: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
      backgroundColor: PRIMARY, borderRadius: 16, paddingVertical: 15,
      shadowColor: PRIMARY, shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.35, shadowRadius: 14,
      elevation: 4,
    },
    searchBtnText: { color: '#1A1A1A', fontSize: fs(15), fontWeight: '800', marginLeft: 9 },
    retakeBtn: { alignItems: 'center', paddingVertical: 4 },
    retakeBtnText: { color: '#9CA3AF', fontSize: fs(12.5), fontWeight: '600' },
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
    scanSubText: { color: 'rgba(255,255,255,0.7)', fontSize: fs(12), marginTop: 4 },
    list: { padding: 16, paddingBottom: 32 },
    listTitle: { fontSize: fs(15), fontWeight: '700', color: '#1F2937' },
    kaynakNote: { fontSize: fs(11), color: '#B45309', marginTop: 4 },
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
    confidenceText: { fontSize: fs(11), fontWeight: '600', marginTop: 4 },
    confidenceHigh: { color: '#059669' },
    confidenceLow: { color: '#B45309' },
    emptyText: { textAlign: 'center', color: '#9ca3af', padding: 24, fontSize: fs(14) },
    retryBtn: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
      paddingVertical: 14, marginTop: 4,
    },
    retryBtnText: { color: PRIMARY, fontSize: fs(15), fontWeight: '700' },
    detailScroll: { padding: 18, paddingBottom: 32 },
    heroCard: {
      backgroundColor: SURFACE_ALT, borderWidth: 1, borderColor: REVIEW_BORDER,
      borderRadius: 22, padding: 18, marginBottom: 16, alignItems: 'center',
    },
    heroPhoto: {
      width: 168, height: 168, borderRadius: 18, backgroundColor: '#FFFFFF', marginBottom: 14,
      shadowColor: '#000', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.12, shadowRadius: 14,
      elevation: 3,
    },
    heroTypeBadge: {
      backgroundColor: GOLD_SOFT, borderWidth: 1, borderColor: GOLD_SOFT_BORDER,
      borderRadius: 999, paddingVertical: 3, paddingHorizontal: 10, marginBottom: 8,
    },
    heroTypeBadgeText: { color: GOLD_DEEP, fontSize: fs(10.5), fontWeight: '700', letterSpacing: 0.4 },
    heroTitle: { fontSize: fs(18), fontWeight: '800', color: '#1A1A1A', textAlign: 'center' },
    amberNote: {
      flexDirection: 'row', gap: 8, alignItems: 'flex-start',
      backgroundColor: '#FEF3E2', borderWidth: 1, borderColor: '#F6D9A8',
      borderRadius: 14, padding: 12, marginBottom: 16,
    },
    amberNoteText: { flex: 1, fontSize: fs(11.5), lineHeight: fs(16), color: '#9A5B10' },
    branchGroup: { marginBottom: 16 },
    branchHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10, paddingHorizontal: 2 },
    branchHeaderText: { fontSize: fs(14), fontWeight: '700', color: '#1A1A1A' },
    gramGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
    gramChip: {
      width: '31%', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: REVIEW_BORDER,
      borderRadius: 14, paddingVertical: 10, paddingHorizontal: 6, alignItems: 'center',
    },
    gramChipGr: { fontSize: fs(15), fontWeight: '800', color: '#1A1A1A' },
    gramChipAdet: { fontSize: fs(10.5), color: '#6B7280', marginTop: 2 },
    gramChipAdetBold: { color: '#2E9E5B', fontWeight: '700' },
    gramChipKod: { fontSize: fs(8.5), color: '#C4BCA8', marginTop: 5 },
    retryLink: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 12,
    },
    retryLinkText: { color: GOLD_DEEP, fontSize: fs(13.5), fontWeight: '700' },
    zoomOverlay: {
      flex: 1, backgroundColor: 'rgba(0,0,0,0.9)', justifyContent: 'center', alignItems: 'center',
    },
    zoomImage: { width: '100%', height: '70%' },
    zoomCloseBtn: {
      position: 'absolute', top: 50, right: 20, width: 40, height: 40, borderRadius: 20,
      backgroundColor: 'rgba(255,255,255,0.2)', justifyContent: 'center', alignItems: 'center',
    },
  });
};

export default UrunSorgulaScreen;
