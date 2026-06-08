// MASAK yaptırım listelerinin görsel etiketleri ve eşleşme nedeni metinleri.
// Backend `screeningService.redactForClient` çıktısı bu sözlüklerle render edilir.
// pages/admin/masak.js'deki LIST_LABELS ile sözel hizalı (web'de Tailwind, mobilde hex).

export const LIST_LABELS = {
  '6415_m5': { short: 'BMGK m.5',           long: 'BMGK Yaptırımları (6415 s.K. m.5)',          color: '#1E40AF' },
  '6415_m6': { short: 'Yabancı talep m.6',  long: 'Yabancı Ülke Talebi (6415 s.K. m.6)',         color: '#7C3AED' },
  '6415_m7': { short: 'İç dondurma m.7',    long: 'İç Dondurma Kararı (6415 s.K. m.7)',          color: '#B45309' },
  '7262':    { short: 'Kitle imha',         long: 'Kitle İmha Silahları Fin. (7262 s.K.)',       color: '#0F766E' },
};

// Bilinmeyen liste kodları için emniyet etiketi (görselde "?" yerine sözel)
export const UNKNOWN_LIST_LABEL = { short: 'Bilinmeyen liste', long: 'Bilinmeyen MASAK listesi', color: '#6B7280' };

// Eşleşme nedeni (screeningService reason: 'id' | 'name')
export const REASON_LABELS = {
  id:   { icon: 'id-card',   text: 'TCKN/Kimlik birebir eşleşme' },
  name: { icon: 'signature', text: 'İsim benzerliği' },
};
