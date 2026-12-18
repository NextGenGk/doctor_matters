import React from 'react';
import { TouchableOpacity, View, Text } from 'react-native';
import { ChevronLeft } from 'lucide-react-native';
import { COLORS, FONTS } from '@/constants/theme';

type HeaderTone = 'light' | 'dark';

export const HeaderTitle = ({
  title,
  subtitle,
  tone = 'light',
}: {
  title: string;
  subtitle?: string;
  tone?: HeaderTone;
}) => {
  const light = tone === 'light';
  return (
    <View style={{ alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontSize: 18, fontFamily: FONTS.bold, color: light ? COLORS.white : COLORS.text }}>
        {title}
      </Text>
      {subtitle ? (
        <Text
          style={{
            fontSize: 12,
            fontFamily: FONTS.medium,
            color: light ? 'rgba(255,255,255,0.82)' : COLORS.gray,
            marginTop: 2,
          }}
        >
          {subtitle}
        </Text>
      ) : null}
    </View>
  );
};

export const getHeaderOptions = (router: any) => ({
  headerShadowVisible: false,
  headerTitleAlign: 'center' as const,
  headerTintColor: COLORS.white,
  headerTitleStyle: {
    fontSize: 20,
    fontFamily: FONTS.bold,
    color: COLORS.white,
  },
  headerStyle: {
    backgroundColor: COLORS.primary,
  },
  headerLeft: (props: any) => (
    <TouchableOpacity
      onPress={() => {
        if (props?.canGoBack) {
          router.back();
        } else {
          router.push('/');
        }
      }}
      style={{
        width: 38,
        height: 38,
        borderRadius: 19,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.35)',
        backgroundColor: 'rgba(255,255,255,0.15)',
        alignItems: 'center',
        justifyContent: 'center',
        marginLeft: 14,
      }}
    >
      <ChevronLeft size={20} color={COLORS.white} />
    </TouchableOpacity>
  ),
});
