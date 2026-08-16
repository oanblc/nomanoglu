import React from 'react';
import { Modal, View, Text, TouchableOpacity, StyleSheet, Image } from 'react-native';

const UpdateAvailableModal = ({ visible, onUpdate, onDismiss }) => {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onDismiss}>
      <View style={styles.scrim}>
        <View style={styles.card}>
          <Image
            source={require('../../assets/logo.png')}
            style={styles.logo}
            resizeMode="contain"
          />
          <Text style={styles.title}>Güncelleme Mevcut</Text>
          <Text style={styles.message}>
            Uygulamanın yeni bir sürümü yayınlandı. En iyi deneyim için lütfen güncelleyin.
          </Text>
          <View style={styles.buttonRow}>
            <TouchableOpacity style={styles.button} onPress={onDismiss}>
              <Text style={styles.buttonText}>Şimdi Değil</Text>
            </TouchableOpacity>
            <View style={styles.divider} />
            <TouchableOpacity style={styles.button} onPress={onUpdate}>
              <Text style={[styles.buttonText, styles.buttonTextStrong]}>Güncelle</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  scrim: {
    flex: 1,
    backgroundColor: 'rgba(20,16,8,0.38)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  card: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    overflow: 'hidden',
    alignItems: 'center',
    paddingTop: 26,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.3,
    shadowRadius: 24,
    elevation: 12,
  },
  logo: {
    width: 150,
    height: 56,
    marginBottom: 4,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1A1A1A',
    textAlign: 'center',
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 6,
  },
  message: {
    fontSize: 13.5,
    lineHeight: 19,
    color: '#1A1A1A',
    textAlign: 'center',
    paddingHorizontal: 18,
    paddingBottom: 20,
  },
  buttonRow: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: 'rgba(26,26,26,0.18)',
    width: '100%',
  },
  button: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 14,
  },
  divider: {
    width: 1,
    backgroundColor: 'rgba(26,26,26,0.18)',
  },
  buttonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1A1A1A',
  },
  buttonTextStrong: {
    fontWeight: '800',
  },
});

export default UpdateAvailableModal;
