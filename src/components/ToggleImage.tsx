import {
  Image,
  StyleSheet,
  type ImageSourcePropType,
  type ImageStyle,
} from 'react-native';

// A picture with two states, such as Play and Pause. On iOS a replaced picture
// can finish loading late and cover the new one, because React Native reuses
// image views. So both stay mounted and the unused one is only transparent:
// `display: 'none'` would hand its view over too.
export function ToggleImage({
  active,
  on,
  off,
  style,
  onStyle = style,
}: {
  active: boolean;
  on: ImageSourcePropType;
  off: ImageSourcePropType;
  style: ImageStyle;
  onStyle?: ImageStyle;
}) {
  return (
    <>
      <Image
        source={off}
        style={[style, active && styles.hidden]}
        accessible={false}
      />
      <Image
        source={on}
        style={[onStyle, !active && styles.hidden]}
        accessible={false}
      />
    </>
  );
}

const styles = StyleSheet.create({
  hidden: { position: 'absolute', opacity: 0 },
});
