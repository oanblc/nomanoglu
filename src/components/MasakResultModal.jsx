import React from 'react';
import { View, Text, StyleSheet, Modal, ScrollView, TouchableOpacity, Dimensions, ActivityIndicator } from 'react-native';
import { FontAwesome5 } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LIST_LABELS, UNKNOWN_LIST_LABEL, REASON_LABELS } from '../constants/masakLists';

const { height: SCREEN_H } = Dimensions.get('window');

// MASAK eşleşme/temiz sonucunu gösteren tek modal.
// Props:
//   visible: bool
//   result:  { matched: bool, status: 'querying'|'blocked'|'cleared'|'error', score?, matches?: [...] }
//   source:  'check' | 'submit' — başlık ve alt mesaj farklılaşıyor
//   queriedFullName, queriedIdentity: çalışana ne sorguladığını göstermek için
//   onClose: () => void
const MasakResultModal = ({ visible, result, source = 'check', queriedFullName = '', queriedIdentity = '', onClose }) => {
  const insets = useSafeAreaInsets();

  if (!result) return null;

  // Sorgu sürerken: footer/kapatma yok, sade yükleniyor görünümü
  if (result.status === 'querying') {
    return (
      <Modal visible={visible} transparent animationType="fade">
        <View style={styles.backdrop}>
          <View style={[styles.card, styles.queryingCard]}>
            <ActivityIndicator size="large" color="#F3BA1C" />
            <Text style={styles.queryingText}>MASAK sorgusu yapılıyor...</Text>
            <Text style={styles.queryingSub}>Lütfen bekleyin, yaptırım listeleri kontrol ediliyor.</Text>
          </View>
        </View>
      </Modal>
    );
  }

  const review = result.status === 'review';
  const matched = result.matched || result.status === 'blocked' || review;
  const blocked = result.status === 'blocked' && source === 'submit';

  const matches = Array.isArray(result.matches) ? result.matches : [];

  // Durum rengi yalnızca küçük rozet + başlıkta kullanılır; kalan yüzey app rengi (beyaz/altın).
  const header = review
    ? { color: '#B45309', icon: 'user-clock', title: 'Yönetici İncelemesine Alındı', sub: 'Yalnız isim benzerliği bulundu (doğum tarihi kesin eşleşme vermedi). İşlem kaydedildi; yönetici onayı beklemektedir.' }
    : matched
    ? blocked
      ? { color: '#B91C1C', icon: 'ban',        title: 'İşlem Engellendi', sub: 'Bu işlem MASAK yaptırım listesi nedeniyle engellendi ve denetim kaydına alındı. Lütfen yöneticinize danışın.' }
      : { color: '#DC2626', icon: 'shield-alt', title: 'Olası MASAK Eşleşmesi', sub: 'Bu isim/TCKN MASAK yaptırım listesinde eşleşme verdi. Form gönderilirse işlem engellenecektir.' }
    : { color: '#16A34A', icon: 'check-circle', title: 'Temiz', sub: 'MASAK yaptırım listesinde eşleşme bulunamadı. Form başarıyla kaydedildi.' };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.card, { maxHeight: SCREEN_H * 0.85, marginBottom: insets.bottom + 16, marginTop: insets.top + 16 }]}>
          {/* Header — beyaz zemin, küçük renkli ikon rozeti */}
          <View style={styles.header}>
            <View style={[styles.iconBadge, { backgroundColor: header.color }]}>
              <FontAwesome5 name={header.icon} size={20} color="#fff" />
            </View>
            <View style={{ flex: 1, marginLeft: 14 }}>
              <Text style={[styles.headerTitle, { color: header.color }]}>{header.title}</Text>
              <Text style={styles.headerSub}>{header.sub}</Text>
            </View>
          </View>

          {/* Body */}
          <ScrollView style={styles.body} contentContainerStyle={{ paddingBottom: 8 }} showsVerticalScrollIndicator={true}>
            {/* Sorgulanan */}
            <View style={styles.queriedBox}>
              <Text style={styles.queriedLabel}>SORGULANAN</Text>
              <Text style={styles.queriedName}>{queriedFullName || '-'}</Text>
              <Text style={styles.queriedId}>{queriedIdentity ? `TC/Vergi No: ${queriedIdentity}` : 'Kimlik no girilmedi'}</Text>
            </View>

            {/* Eşleşme kartları (matched) */}
            {matched && matches.length > 0 && (
              <View>
                <Text style={styles.sectionLabel}>EŞLEŞME{matches.length > 1 ? `LER (${matches.length})` : ''}</Text>
                {matches.map((m, idx) => {
                  const list = LIST_LABELS[m.listCode] || UNKNOWN_LIST_LABEL;
                  const reason = REASON_LABELS[m.reason] || { icon: 'question-circle', text: 'Bilinmeyen eşleşme türü' };
                  const scoreText = m.score >= 1 ? 'birebir' : m.score?.toFixed?.(2) ?? m.score;

                  return (
                    <View key={`${m.entryId || idx}-${idx}`} style={styles.matchCard}>
                      <Text style={styles.matchName}>{m.name || 'İsim verilmedi'}</Text>

                      {/* Liste rozeti */}
                      <View style={[styles.listBadge, { backgroundColor: list.color }]}>
                        <Text style={styles.listBadgeText}>{list.long}</Text>
                      </View>

                      {/* Eşleşme türü + skor */}
                      <View style={styles.reasonRow}>
                        <FontAwesome5 name={reason.icon} size={13} color="#6B7280" />
                        <Text style={styles.reasonText}>{reason.text}</Text>
                        <View style={styles.scorePill}>
                          <Text style={styles.scorePillText}>skor {scoreText}</Text>
                        </View>
                      </View>

                      {/* Detay satırları (varsa) */}
                      <View style={styles.details}>
                        {!!m.nationality   && <DetailRow icon="globe-americas"  label="Uyruk"        value={m.nationality} />}
                        {!!m.birthDate     && <DetailRow icon="birthday-cake"   label="Doğum tarihi" value={m.birthDate} />}
                        {!!m.birthPlace    && <DetailRow icon="map-marker-alt"  label="Doğum yeri"   value={m.birthPlace} />}
                        {!!m.organization  && <DetailRow icon="users"           label="Örgüt"        value={m.organization} />}
                        {!!m.decisionRef   && <DetailRow icon="gavel"           label="Karar no"     value={m.decisionRef} />}
                      </View>
                    </View>
                  );
                })}
              </View>
            )}

            {/* Eşleşme yok ama matched=true geldi (boş matches dizisi) — bilgi mesajı */}
            {matched && matches.length === 0 && (
              <Text style={styles.noDetail}>Eşleşme detayı sunucudan alınamadı. Lütfen yöneticinize başvurun.</Text>
            )}
          </ScrollView>

          {/* Footer — app birincil aksiyon rengi (altın) */}
          <TouchableOpacity style={styles.footerBtn} onPress={onClose}>
            <Text style={styles.footerBtnText}>{matched ? 'Anladım' : 'Tamam'}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const DetailRow = ({ icon, label, value }) => (
  <View style={styles.detailRow}>
    <FontAwesome5 name={icon} size={11} color="#9CA3AF" style={{ width: 14 }} />
    <Text style={styles.detailLabel}>{label}:</Text>
    <Text style={styles.detailValue} numberOfLines={2}>{value}</Text>
  </View>
);

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  queryingCard: {
    paddingVertical: 36,
    paddingHorizontal: 24,
    alignItems: 'center',
  },
  queryingText: { color: '#111827', fontSize: 16, fontWeight: '700', marginTop: 18, textAlign: 'center' },
  queryingSub:  { color: '#6B7280', fontSize: 13, marginTop: 8, textAlign: 'center', lineHeight: 18 },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingTop: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  iconBadge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 17, fontWeight: '700' },
  headerSub:   { color: '#6B7280', fontSize: 12, marginTop: 4, lineHeight: 16 },

  body: { paddingHorizontal: 18, paddingTop: 14 },

  queriedBox: {
    backgroundColor: '#F9FAFB',
    borderRadius: 10,
    padding: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  queriedLabel: { color: '#9CA3AF', fontSize: 10, fontWeight: '700', letterSpacing: 0.5 },
  queriedName:  { color: '#111827', fontSize: 15, fontWeight: '600', marginTop: 4 },
  queriedId:    { color: '#6B7280', fontSize: 12, marginTop: 2 },

  sectionLabel: { color: '#9CA3AF', fontSize: 10, fontWeight: '700', letterSpacing: 0.5, marginBottom: 8 },

  matchCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
  },
  matchName: { color: '#7F1D1D', fontSize: 15, fontWeight: '700', marginBottom: 8 },

  listBadge: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, marginBottom: 10 },
  listBadgeText: { color: '#fff', fontSize: 11, fontWeight: '600' },

  reasonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    marginBottom: 10,
  },
  reasonText:  { color: '#4B5563', fontSize: 12, fontWeight: '500', marginLeft: 6, flex: 1 },
  scorePill:   { backgroundColor: '#1F2937', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  scorePillText: { color: '#fff', fontSize: 11, fontWeight: '700' },

  details: { gap: 4 },
  detailRow: { flexDirection: 'row', alignItems: 'center' },
  detailLabel: { color: '#6B7280', fontSize: 12, marginLeft: 6, marginRight: 6, fontWeight: '600' },
  detailValue: { color: '#111827', fontSize: 12, flex: 1 },

  noDetail: { color: '#6B7280', fontSize: 13, fontStyle: 'italic', textAlign: 'center', marginVertical: 16 },

  footerBtn: {
    backgroundColor: '#F3BA1C',
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerBtnText: { color: '#1A1A1A', fontSize: 15, fontWeight: '700', letterSpacing: 0.5 },
});

export default MasakResultModal;
