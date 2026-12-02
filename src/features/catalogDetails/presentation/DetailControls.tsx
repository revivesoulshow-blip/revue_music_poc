import {
  Alert,
  Image,
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
  type ImageSourcePropType,
} from 'react-native';
import { colors, radius } from '../../../theme';

export function shareCatalogue(title: string, artist?: string) {
  Share.share({ message: [title, artist].filter(Boolean).join(' · ') }).catch(
    () => Alert.alert('Share unavailable', 'Could not open the share sheet.'),
  );
}

export const detailType = StyleSheet.create({
  artistTitle: {
    color: colors.text,
    fontFamily: 'Inter-Bold',
    fontSize: 48,
    lineHeight: 54,
    letterSpacing: -0.96,
  },
  albumTitle: {
    color: colors.text,
    fontFamily: 'Inter-Bold',
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.42,
  },
  heading: {
    color: colors.text,
    fontFamily: 'Inter-Bold',
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.22,
  },
  body: {
    color: colors.text,
    fontFamily: 'Inter-Regular',
    fontSize: 15,
    lineHeight: 22,
  },
  strong: {
    color: colors.text,
    fontFamily: 'Inter-SemiBold',
    fontSize: 15,
    lineHeight: 20,
  },
  callout: {
    color: colors.textMuted,
    fontFamily: 'Inter-Medium',
    fontSize: 14,
    lineHeight: 20,
  },
  caption: {
    color: colors.textMuted,
    fontFamily: 'Inter-Regular',
    fontSize: 13,
    lineHeight: 18,
  },
  overline: {
    color: colors.primaryLight,
    fontFamily: 'Inter-SemiBold',
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.88,
  },
});

export function DetailIcon({
  name,
  image,
  size,
  onPress,
  circle,
  selected,
}: {
  name: string;
  image: ImageSourcePropType;
  size: number;
  onPress?: () => void;
  circle?: boolean;
  selected?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name}
      accessibilityState={{ disabled: !onPress, selected }}
      disabled={!onPress}
      onPress={onPress}
      style={[styles.iconButton, circle && styles.circle]}
    >
      <Image
        source={image}
        style={{ width: size, height: size }}
        accessible={false}
      />
    </Pressable>
  );
}

export function DetailBar({
  top,
  album,
  onBack,
  onShare,
}: {
  top: number;
  album?: boolean;
  onBack: () => void;
  onShare: () => void;
}) {
  return (
    <View pointerEvents="box-none" style={[styles.bar, { top }]}>
      <DetailIcon
        name="Back"
        image={require('../../auth/assets/back.png')}
        size={22}
        circle
        onPress={onBack}
      />
      {album ? (
        <DetailIcon
          name="Share album"
          image={require('../../player/assets/option-share.png')}
          size={22}
          circle
          onPress={onShare}
        />
      ) : (
        <DetailIcon
          name="Artist options"
          image={require('../../player/assets/more.png')}
          size={22}
          circle
        />
      )}
    </View>
  );
}

export function DetailActions({
  album,
  onShare,
  favorite,
  onFavorite,
  saved,
  onSave,
}: {
  album?: boolean;
  onShare: () => void;
  favorite: boolean;
  onFavorite: () => void;
  saved?: boolean;
  onSave?: () => void;
}) {
  const heart = favorite
    ? require('../assets/heart-solid.png')
    : require('../assets/heart-outline.png');
  return (
    <View style={styles.actions}>
      {album ? (
        <>
          <DetailIcon
            name={favorite ? 'Remove album from Favorites' : 'Favorite album'}
            image={heart}
            size={24}
            selected={favorite}
            onPress={onFavorite}
          />
          <DetailIcon
            name={saved ? 'Remove saved album' : 'Save album'}
            image={require('../assets/plus.png')}
            size={24}
            selected={saved}
            onPress={onSave}
          />
          <DetailIcon
            name="Album options"
            image={require('../../player/assets/more.png')}
            size={22}
          />
        </>
      ) : (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              favorite ? 'Remove artist from Favorites' : 'Favorite artist'
            }
            accessibilityState={{ selected: favorite }}
            onPress={onFavorite}
            style={styles.favorite}
          >
            <Image
              source={favorite ? heart : require('../assets/favorite.png')}
              style={styles.favoriteIcon}
              accessible={false}
            />
            <Text
              style={[
                detailType.callout,
                favorite ? styles.amber : styles.white,
              ]}
            >
              {favorite ? 'Favorited' : 'Favorite'}
            </Text>
          </Pressable>
          <DetailIcon
            name="Share artist"
            image={require('../assets/artist-share.png')}
            size={20}
            onPress={onShare}
          />
        </>
      )}
      <View style={styles.space} />
      <DetailIcon
        name="Shuffle"
        image={require('../assets/shuffle.png')}
        size={24}
      />
      <View
        accessible
        accessibilityRole="button"
        accessibilityLabel="Play"
        accessibilityState={{ disabled: true }}
        style={styles.play}
      >
        <Image
          source={require('../assets/play.png')}
          style={styles.playIcon}
          accessible={false}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 14,
    right: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  iconButton: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  circle: { borderRadius: radius.pill, backgroundColor: 'rgba(0, 0, 0, 0.45)' },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 24,
    gap: 8,
  },
  favorite: {
    flexDirection: 'row',
    minHeight: 44,
    alignItems: 'center',
    paddingHorizontal: 15,
    gap: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: '#63636b',
  },
  favoriteIcon: { width: 18, height: 18 },
  amber: { color: colors.primary },
  white: { color: colors.text },
  space: { flex: 1 },
  play: {
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.primary,
    shadowColor: colors.primary,
    shadowOpacity: 0.35,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 10,
  },
  playIcon: { width: 24, height: 24 },
});
