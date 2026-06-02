import React from 'react';
import { View } from 'react-native';
import { useResponsive } from '../hooks/useResponsive';

// Tabletta içeriği `maxWidth` ile ortalar. Telefonda no-op (mevcut layout aynen).
// Kullanım: ScrollView / FlatList / form içeriğini en üstte sarın.
//
//   <ResponsiveContainer maxWidth={720}>
//     <ScrollView>...</ScrollView>
//   </ResponsiveContainer>
//
// flex:1 root garantili, dolayısıyla child'lar yine ekran yüksekliğini doldurur.
const ResponsiveContainer = ({ children, maxWidth = 720, style }) => {
  const { isTablet } = useResponsive();
  if (!isTablet) return <View style={[{ flex: 1 }, style]}>{children}</View>;
  return (
    <View style={[{ flex: 1, alignItems: 'center' }, style]}>
      <View style={{ width: '100%', maxWidth, flex: 1 }}>{children}</View>
    </View>
  );
};

export default ResponsiveContainer;
