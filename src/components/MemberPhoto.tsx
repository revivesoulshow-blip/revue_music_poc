import { useState } from 'react';
import { Image, StyleSheet } from 'react-native';

// Covers an avatar's initials with the member's photo. The initials stay
// visible while it loads and when it can't be shown.
export function MemberPhoto({ uri }: { uri?: string }) {
  const [failed, setFailed] = useState<string>();
  if (!uri || failed === uri) return null;
  return (
    <Image
      source={{ uri }}
      style={StyleSheet.absoluteFill}
      onError={() => setFailed(uri)}
      accessible={false}
    />
  );
}
