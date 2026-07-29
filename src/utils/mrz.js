// TD1 (kimlik kartı) MRZ ayrıştırıcı + ICAO kontrol hanesi doğrulaması.
// OCR ile okunan metinden belge no, doğum ve son geçerlilik tarihini çıkarır.
// Yalnızca üç kontrol hanesi de doğrulanırsa sonuç döner (yanlış NFC anahtarı önlenir).

// Karakter değeri: 0-9 => 0-9, A-Z => 10-35, '<' => 0
function charValue(c) {
  if (c === '<') return 0;
  const code = c.charCodeAt(0);
  if (code >= 48 && code <= 57) return code - 48; // 0-9
  if (code >= 65 && code <= 90) return code - 55; // A-Z => 10-35
  return -1;
}

// ICAO 7-3-1 ağırlıklı kontrol hanesi
function checkDigit(field) {
  const weights = [7, 3, 1];
  let sum = 0;
  for (let i = 0; i < field.length; i++) {
    const v = charValue(field[i]);
    if (v < 0) return -1;
    sum += v * weights[i % 3];
  }
  return sum % 10;
}

// Bir satırı MRZ karakter setine indirger (A-Z, 0-9, <)
function sanitizeLine(line) {
  return line
    .toUpperCase()
    .replace(/\s+/g, '')
    .replace(/[^A-Z0-9<]/g, '');
}

// YYMMDD -> YYYY-MM-DD. isBirth: doğumsa yüzyıl geçmişe, değilse geleceğe yaslanır.
function toIsoDate(yymmdd, isBirth) {
  if (!/^\d{6}$/.test(yymmdd)) return null;
  const yy = parseInt(yymmdd.slice(0, 2), 10);
  const mm = yymmdd.slice(2, 4);
  const dd = yymmdd.slice(4, 6);
  if (parseInt(mm, 10) < 1 || parseInt(mm, 10) > 12) return null;
  if (parseInt(dd, 10) < 1 || parseInt(dd, 10) > 31) return null;
  const currentYY = new Date().getFullYear() % 100;
  let year;
  if (isBirth) {
    year = yy <= currentYY ? 2000 + yy : 1900 + yy;
  } else {
    year = 2000 + yy; // kimlikler 20xx'te dolar
  }
  return `${year}-${mm}-${dd}`;
}

// OCR'ın rakamı harfe çevirdiği yaygın hataları düzelt (yalnızca saf-rakam alanlarda)
const DIGIT_FIX = {
  O: '0', Q: '0', D: '0', I: '1', L: '1', Z: '2', E: '3', A: '4',
  S: '5', G: '6', T: '7', B: '8', g: '9', o: '0', i: '1',
};
function toDigits(s) {
  return s.replace(/[^0-9]/g, (c) => DIGIT_FIX[c] || c);
}

// Tek bir 3-satırlık TD1 aday grubunu doğrula
function tryParseTriplet(l1, l2) {
  // 30 karaktere tamamla/kırp
  const line1 = (l1 + '<'.repeat(30)).slice(0, 30);
  const line2 = (l2 + '<'.repeat(30)).slice(0, 30);

  const docField = line1.slice(5, 14);
  const docCheck = toDigits(line1[14]);
  const birth = toDigits(line2.slice(0, 6));
  const birthCheck = toDigits(line2[6]);
  const expiry = toDigits(line2.slice(8, 14));
  const expiryCheck = toDigits(line2[14]);

  // Kontrol haneleri sayı olmalı ve eşleşmeli
  if (!/^\d$/.test(docCheck) || checkDigit(docField) !== parseInt(docCheck, 10)) return null;
  if (!/^\d$/.test(birthCheck) || checkDigit(birth) !== parseInt(birthCheck, 10)) return null;
  if (!/^\d$/.test(expiryCheck) || checkDigit(expiry) !== parseInt(expiryCheck, 10)) return null;

  const birthDate = toIsoDate(birth, true);
  const expiryDate = toIsoDate(expiry, false);
  if (!birthDate || !expiryDate) return null;

  const documentNumber = docField.replace(/</g, '');
  if (documentNumber.length < 5) return null;

  return { documentNumber, birthDate, expiryDate };
}

// TD3 (pasaport) 2. satırını doğrula — belge no, doğum ve geçerlilik hepsi bu satırda
function tryParseTD3Line(l) {
  const line = (l + '<'.repeat(44)).slice(0, 44);

  const docField = line.slice(0, 9);
  const docCheck = toDigits(line[9]);
  const birth = toDigits(line.slice(13, 19));
  const birthCheck = toDigits(line[19]);
  const expiry = toDigits(line.slice(21, 27));
  const expiryCheck = toDigits(line[27]);

  if (!/^\d$/.test(docCheck) || checkDigit(docField) !== parseInt(docCheck, 10)) return null;
  if (!/^\d$/.test(birthCheck) || checkDigit(birth) !== parseInt(birthCheck, 10)) return null;
  if (!/^\d$/.test(expiryCheck) || checkDigit(expiry) !== parseInt(expiryCheck, 10)) return null;

  const birthDate = toIsoDate(birth, true);
  const expiryDate = toIsoDate(expiry, false);
  if (!birthDate || !expiryDate) return null;

  const documentNumber = docField.replace(/</g, '');
  if (documentNumber.length < 5) return null;

  return { documentNumber, birthDate, expiryDate };
}

// OCR metninden MRZ'yi çıkar — önce TD1 (kimlik kartı), sonra TD3 (pasaport) dener.
export function parseMrzTD1(rawText) {
  const lines = rawText
    .split(/[\r\n]+/)
    .map(sanitizeLine)
    .filter((l) => l.length >= 20);

  // TD1: ardışık iki satır (l1 = belge no satırı, l2 = doğum/geçerlilik satırı)
  for (let i = 0; i + 1 < lines.length; i++) {
    const res = tryParseTriplet(lines[i], lines[i + 1]);
    if (res) return res;
  }

  // TD3 (pasaport): gerekli üç alan tek satırda — uzun satırları tek tek dene
  for (const l of lines) {
    if (l.length >= 40) {
      const res = tryParseTD3Line(l);
      if (res) return res;
    }
  }
  return null;
}
