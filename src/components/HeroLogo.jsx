import React from 'react';
import { Image } from 'react-native';
import { useResponsive } from '../hooks/useResponsive';

// Boş-durum / login / ekran ortası logosu (5+ ekranda tekrarlıyordu).
// Telefonda 180×180 (mevcut davranış), tabletta 260×260.
// Props ile size override (sayı veya {phone, tablet}) destekler.
const HeroLogo = ({ source, size, style, ...rest }) => {
  const { isTablet } = useResponsive();
  let dim;
  if (typeof size === 'number') dim = size;
  else if (size && typeof size === 'object') dim = isTablet ? size.tablet : size.phone;
  else dim = isTablet ? 260 : 180;
  return (
    <Image
      source={source || require('../../assets/logo.png')}
      style={[{ width: dim, height: dim, resizeMode: 'contain' }, style]}
      {...rest}
    />
  );
};

export default HeroLogo;
