import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ImageSourcePropType,
} from 'react-native';
import { Gradient } from '../../../components/Gradient';
import { Icon } from '../../../components/Icon';
import { colors, gradient, radius } from '../../../theme';
import { useLibrary } from '../LibraryContext';
import type { LibraryPlaylist } from '../libraryData';

export const libraryType = StyleSheet.create({
  title: {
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
  headline: {
    color: colors.text,
    fontFamily: 'Inter-SemiBold',
    fontSize: 17,
    lineHeight: 22,
  },
  strong: {
    color: colors.text,
    fontFamily: 'Inter-SemiBold',
    fontSize: 15,
    lineHeight: 20,
  },
  caption: {
    color: colors.textMuted,
    fontFamily: 'Inter-Regular',
    fontSize: 13,
    lineHeight: 18,
  },
  body: {
    color: colors.textMuted,
    fontFamily: 'Inter-Regular',
    fontSize: 15,
    lineHeight: 22,
  },
  overline: {
    color: colors.textMuted,
    fontFamily: 'Inter-SemiBold',
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.88,
  },
  amber: { color: colors.primary },
});

export function LibraryIcon({
  image,
  size,
  label,
  onPress,
  quiet,
}: {
  image: ImageSourcePropType;
  size: number;
  label: string;
  onPress?: () => void;
  quiet?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={!onPress}
      accessibilityState={{ disabled: !onPress }}
      onPress={onPress}
      style={[styles.iconButton, quiet && styles.quiet]}
    >
      <Image
        source={image}
        style={{ width: size, height: size }}
        accessible={false}
      />
    </Pressable>
  );
}

export function LibraryArt({
  artwork,
  size,
  round,
}: {
  artwork?: ImageSourcePropType;
  size: number;
  round?: boolean;
}) {
  const style = {
    width: size,
    height: size,
    borderRadius: round ? size / 2 : radius.md,
  };
  if (artwork)
    return (
      <Image source={artwork} style={[styles.art, style]} accessible={false} />
    );
  return (
    <View style={[styles.fallback, style]}>
      <Icon name="music" size={size * 0.36} color={colors.textMuted} />
    </View>
  );
}

export function PlaylistMosaic({
  playlist,
  size,
}: {
  playlist: LibraryPlaylist;
  size: number;
}) {
  const { findSongs } = useLibrary();
  const songs = findSongs(playlist.songs).slice(0, 4);
  if (songs.length < 2)
    return <LibraryArt artwork={songs[0]?.artwork} size={size} />;
  const tile = size / 2;
  return (
    <View
      style={[
        styles.mosaic,
        {
          width: size,
          height: size,
          borderRadius: size > 100 ? radius.xl : radius.md,
        },
      ]}
    >
      {Array.from({ length: 4 }, (_, index) => {
        const song = songs[index];
        return song ? (
          <Image
            key={song.id}
            source={song.artwork}
            style={{ width: tile, height: tile }}
            accessible={false}
          />
        ) : (
          <View
            key={index}
            style={[styles.fallback, { width: tile, height: tile }]}
          >
            <Icon name="music" size={tile * 0.4} color={colors.textMuted} />
          </View>
        );
      })}
    </View>
  );
}

export function FavoriteCover({ large }: { large?: boolean }) {
  const size = large ? 112 : 44;
  return (
    <Gradient
      colors={gradient.headline}
      radius={large ? radius.xl : radius.pill}
      style={[styles.favorite, { width: size, height: size }]}
    >
      <Image
        accessible={false}
        source={
          large
            ? require('../assets/favorite-cover.png')
            : require('../assets/favorite-card.png')
        }
        style={large ? styles.heartLarge : styles.heartSmall}
      />
    </Gradient>
  );
}

export function LibraryRow({
  title,
  subtitle,
  artwork,
  trailing,
  onPress,
  height,
}: {
  title: string;
  subtitle?: string;
  artwork: ReactNode;
  height?: number;
  trailing?: ReactNode;
  onPress?: () => void;
}) {
  const body = (
    <>
      {artwork}
      <View style={styles.rowText}>
        <Text style={libraryType.strong} numberOfLines={1}>
          {title}
        </Text>
        {!!subtitle && (
          <Text style={libraryType.caption} numberOfLines={1}>
            {subtitle}
          </Text>
        )}
      </View>
    </>
  );

  return (
    <View style={[styles.row, height !== undefined && { minHeight: height }]}>
      {onPress ? (
        <Pressable
          accessibilityRole="button"
          onPress={onPress}
          style={styles.rowLink}
        >
          {body}
        </Pressable>
      ) : (
        <View style={styles.rowLink}>{body}</View>
      )}
      {trailing}
    </View>
  );
}

type ReactNode = import('react').ReactNode;

const styles = StyleSheet.create({
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.card,
  },
  quiet: { backgroundColor: 'transparent' },
  art: { backgroundColor: colors.card },
  fallback: {
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mosaic: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    overflow: 'hidden',
    backgroundColor: colors.card,
  },
  favorite: { alignItems: 'center', justifyContent: 'center' },
  heartLarge: { width: 48, height: 48 },
  heartSmall: { width: 20, height: 20 },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 64, gap: 8 },
  rowLink: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 64,
  },
  rowText: { flex: 1, gap: 3 },
});
