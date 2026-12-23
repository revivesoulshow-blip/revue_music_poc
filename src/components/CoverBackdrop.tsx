import { useId, useState } from 'react';
import {
  Image,
  StyleSheet,
  View,
  type ImageSourcePropType,
} from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { colors } from '../theme';

type ShadeStop = readonly [offset: number, opacity: number];

export function Shade({ stops }: { stops: readonly ShadeStop[] }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            {stops.map(([offset, opacity]) => (
              <Stop
                key={offset}
                offset={offset}
                stopColor={colors.background}
                stopOpacity={opacity}
              />
            ))}
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

export function CoverBackdrop({
  artwork,
  fallback,
  stops,
}: {
  artwork: ImageSourcePropType;
  // Shown when the artwork's own address no longer loads.
  fallback?: ImageSourcePropType;
  stops: readonly ShadeStop[];
}) {
  const [failed, setFailed] = useState<ImageSourcePropType>();
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Image
        source={fallback && failed === artwork ? fallback : artwork}
        onError={() => setFailed(artwork)}
        resizeMode="cover"
        style={styles.cover}
        accessible={false}
      />
      <Shade stops={stops} />
    </View>
  );
}

const styles = StyleSheet.create({
  cover: { width: '100%', height: '100%' },
});
