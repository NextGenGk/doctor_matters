import { Redirect } from 'expo-router';
import { useAuth } from '@clerk/expo';
import React from 'react';
import { ActivityIndicator, View } from 'react-native';

export default function Index() {
  const { isLoaded, isSignedIn } = useAuth();

  if (!isLoaded) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.primary }}>
        <StatusBar barStyle="light-content" />
        <Image
          source={require('../../assets/images/splash-icon.png')}
          style={{ width: 160, height: 160, marginBottom: 20 }}
          resizeMode="contain"
        />
        <ActivityIndicator size="large" color="#FFFFFF" />
      </View>
    );
  }

  if (isSignedIn) {
    return <Redirect href="/(dashboard)" />;
  }

  return <Redirect href="/sign-in" />;
}
