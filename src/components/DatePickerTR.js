import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Modal } from 'react-native';
import { FontAwesome5 } from '@expo/vector-icons';
import { palette } from '../../theme/colors';

const PRIMARY = palette.headerGradientStart;

const MONTHS = [
  'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
  'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'
];
const WEEKDAYS = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];

const pad = (n) => String(n).padStart(2, '0');

// "GG.AA.YYYY" → Date (geçersizse bugün)
const parseTR = (s) => {
  const m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(s || '');
  if (!m) return new Date();
  const d = new Date(+m[3], +m[2] - 1, +m[1]);
  return isNaN(d.getTime()) ? new Date() : d;
};

// Ay görünümü için gün hücreleri: pazartesi başlangıçlı, baştaki boşluklar null
const buildMonthDays = (year, month) => {
  const firstDay = new Date(year, month, 1).getDay(); // 0=Pazar
  const offset = (firstDay + 6) % 7; // pazartesi başlangıca çevir
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = Array(offset).fill(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  return cells;
};

// Türkçe takvim modalı — value/onSelect "GG.AA.YYYY" biçiminde çalışır
export default function DatePickerTR({ visible, value, onSelect, onClose }) {
  const selected = parseTR(value);
  const [viewYear, setViewYear] = useState(selected.getFullYear());
  const [viewMonth, setViewMonth] = useState(selected.getMonth());

  const today = new Date();
  const cells = buildMonthDays(viewYear, viewMonth);

  const changeMonth = (delta) => {
    const d = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
  };

  const isSelected = (d) =>
    d === selected.getDate() && viewMonth === selected.getMonth() && viewYear === selected.getFullYear();
  const isToday = (d) =>
    d === today.getDate() && viewMonth === today.getMonth() && viewYear === today.getFullYear();

  const pick = (d) => {
    onSelect(`${pad(d)}.${pad(viewMonth + 1)}.${viewYear}`);
    onClose();
  };

  if (!visible) return null;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={onClose}>
        <TouchableOpacity activeOpacity={1} style={styles.card} onPress={() => {}}>
          {/* Ay başlığı + gezinme */}
          <View style={styles.header}>
            <TouchableOpacity style={styles.navBtn} onPress={() => changeMonth(-1)}>
              <FontAwesome5 name="chevron-left" size={14} color="#374151" />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>{MONTHS[viewMonth]} {viewYear}</Text>
            <TouchableOpacity style={styles.navBtn} onPress={() => changeMonth(1)}>
              <FontAwesome5 name="chevron-right" size={14} color="#374151" />
            </TouchableOpacity>
          </View>

          {/* Haftanın günleri */}
          <View style={styles.weekRow}>
            {WEEKDAYS.map((w) => (
              <Text key={w} style={styles.weekday}>{w}</Text>
            ))}
          </View>

          {/* Gün hücreleri */}
          <View style={styles.grid}>
            {cells.map((d, i) => (
              <View key={i} style={styles.cell}>
                {d && (
                  <TouchableOpacity
                    style={[
                      styles.dayBtn,
                      isToday(d) && styles.todayBtn,
                      isSelected(d) && styles.selectedBtn
                    ]}
                    onPress={() => pick(d)}
                  >
                    <Text style={[styles.dayText, isSelected(d) && styles.selectedText]}>{d}</Text>
                  </TouchableOpacity>
                )}
              </View>
            ))}
          </View>

          {/* Bugün kısayolu */}
          <TouchableOpacity
            style={styles.todayShortcut}
            onPress={() => {
              const n = new Date();
              onSelect(`${pad(n.getDate())}.${pad(n.getMonth() + 1)}.${n.getFullYear()}`);
              onClose();
            }}
          >
            <Text style={styles.todayShortcutText}>Bugün</Text>
          </TouchableOpacity>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12
  },
  navBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#f3f4f6',
    justifyContent: 'center',
    alignItems: 'center'
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1f2937'
  },
  weekRow: {
    flexDirection: 'row',
    marginBottom: 4
  },
  weekday: {
    flex: 1,
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '600',
    color: '#9ca3af'
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap'
  },
  cell: {
    width: `${100 / 7}%`,
    aspectRatio: 1,
    padding: 2
  },
  dayBtn: {
    flex: 1,
    borderRadius: 999,
    justifyContent: 'center',
    alignItems: 'center'
  },
  todayBtn: {
    borderWidth: 1,
    borderColor: PRIMARY
  },
  selectedBtn: {
    backgroundColor: PRIMARY
  },
  dayText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1f2937'
  },
  selectedText: {
    color: '#1A1A1A',
    fontWeight: '800'
  },
  todayShortcut: {
    marginTop: 10,
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: 'rgba(243,186,28,0.12)'
  },
  todayShortcutText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1f2937'
  }
});
