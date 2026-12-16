import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { Track } from 'react-native-track-player';
import { Artwork } from '../../../components/Artwork';
import { colors, radius } from '../../../theme';
import { playerType } from './PlayerControls';

type Props = {
  track: Track;
  bottomInset: number;
  onClose: () => void;
  onAppend: () => void;
  onAddToPlaylist?: () => void;
  onArtist: () => void;
  onAlbum?: () => void;
  onShare: () => void;
  favorite: boolean;
  onFavorite?: () => void;
};

export function TrackOptions({
  track,
  bottomInset,
  onClose,
  onAppend,
  onAddToPlaylist,
  onArtist,
  onAlbum,
  onShare,
  favorite,
  onFavorite,
}: Props) {
  const options = [
    {
      title: favorite ? 'Remove from Favorites' : 'Add to Favorites',
      action: onFavorite,
      icon: require('../assets/option-heart.png'),
      muted: true,
    },
    {
      title: 'Add to playlist',
      action: onAddToPlaylist,
      icon: require('../assets/option-add.png'),
    },
    {
      title: 'Add to queue',
      icon: require('../assets/option-queue.png'),
      action: onAppend,
    },
    {
      title: 'Go to artist',
      icon: require('../assets/option-artist.png'),
      action: onArtist,
    },
    {
      title: 'Go to album',
      icon: require('../assets/option-album.png'),
      action: onAlbum,
    },
    {
      title: 'Share',
      icon: require('../assets/option-share.png'),
      action: onShare,
    },
  ];

  return (
    <View style={styles.overlay} accessibilityViewIsModal>
      <Pressable
        accessibilityLabel="Close track options"
        accessibilityRole="button"
        onPress={onClose}
        style={StyleSheet.absoluteFill}
      />
      <View style={[styles.sheet, { paddingBottom: bottomInset + 2 }]}>
        <ScrollView bounces={false} showsVerticalScrollIndicator={false}>
          <Pressable
            accessibilityLabel="Close track options"
            accessibilityRole="button"
            hitSlop={8}
            onPress={onClose}
            style={styles.grabberTarget}
          >
            <View style={styles.grabber} />
          </Pressable>
          <View style={styles.track}>
            <Artwork uri={track.artwork} size={52} radius={radius.md} />
            <View style={styles.details}>
              <Text
                accessibilityRole="header"
                style={playerType.title}
                numberOfLines={1}
              >
                {track.title}
              </Text>
              <Text style={playerType.caption} numberOfLines={1}>
                {[track.artist, track.album].filter(Boolean).join(' · ')}
              </Text>
            </View>
          </View>
          {options.map(option => (
            <Pressable
              key={option.title}
              accessibilityRole="button"
              accessibilityState={{ disabled: !option.action }}
              disabled={!option.action}
              onPress={option.action}
              style={[styles.option, !option.action && styles.unavailable]}
            >
              <Image
                source={option.icon}
                style={[styles.icon, option.muted && styles.outlineTint]}
                accessible={false}
              />
              <Text style={playerType.text}>{option.title}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.56)',
  },
  sheet: {
    backgroundColor: colors.card,
    maxHeight: '88%',
    paddingHorizontal: 24,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderColor: colors.cardBorder,
  },
  grabberTarget: {
    minHeight: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  grabber: {
    width: 36,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#63636b',
  },
  track: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 6,
    paddingBottom: 12,
    marginBottom: 8,
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.cardBorder,
  },
  details: { flex: 1, gap: 2 },
  option: {
    flexDirection: 'row',
    minHeight: 52,
    alignItems: 'center',
    gap: 16,
  },
  unavailable: { opacity: 0.4 },
  icon: { width: 22, height: 22 },
  outlineTint: { tintColor: colors.primary },
});
