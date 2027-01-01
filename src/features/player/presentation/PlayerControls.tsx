import { useState } from 'react';
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ImageSourcePropType,
  type ImageStyle,
} from 'react-native';
import TrackPlayer, {
  RepeatMode,
  useActiveTrack,
  useIsPlaying,
  useProgress,
} from 'react-native-track-player';
import { GradientFill } from '../../../components/GradientFill';
import { ToggleImage } from '../../../components/ToggleImage';
import { playableSeconds, resume, seekWithin } from '../../../player/cataloguePlayback';
import { skip } from '../../../player/controls';
import { usePendingSkip } from '../../../player/pendingSkip';
import { colors, radius } from '../../../theme';

const formatTime = (sec: number) => {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export function IconButton({
  label,
  artwork,
  selectedArtwork = artwork,
  width,
  height = width,
  onPress,
  selected,
  tint,
  lift = 0,
}: {
  label: string;
  artwork: ImageSourcePropType;
  // Shown instead while selected.
  selectedArtwork?: ImageSourcePropType;
  width: number;
  height?: number;
  onPress?: () => void;
  selected?: boolean;
  tint?: ImageStyle['tintColor'];
  // Space under the icon, to line it up with taller ones.
  lift?: number;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled: !onPress }}
      disabled={!onPress}
      onPress={onPress}
      style={styles.iconButton}
    >
      {selectedArtwork === artwork ? (
        <Image
          source={artwork}
          style={{ width, height, tintColor: tint, marginBottom: lift }}
          accessible={false}
        />
      ) : (
        <ToggleImage
          active={!!selected}
          on={selectedArtwork}
          off={artwork}
          style={{ width, height, tintColor: tint }}
        />
      )}
    </Pressable>
  );
}

type TransportProps = {
  compact?: boolean;
  previewState?: 'playing' | 'ended';
  shuffled: boolean;
  repeat: RepeatMode;
  onShuffle: () => void;
  onRepeat: () => void;
  onError: (message: string) => void;
};

export function Transport({
  compact,
  previewState,
  shuffled,
  repeat,
  onShuffle,
  onRepeat,
  onError,
}: TransportProps) {
  const { playing, bufferingDuringPlay } = useIsPlaying();
  const requested = previewState
    ? previewState === 'playing'
    : playing || bufferingDuringPlay;
  const pauseSize = compact ? 24 : 32;
  const run = (action: () => Promise<unknown>) => () => {
    action().catch(() => onError('Playback could not be changed.'));
  };

  return (
    <View style={styles.transport}>
      <IconButton
        label="Shuffle upcoming tracks"
        artwork={
          compact
            ? require('../assets/queue-shuffle.png')
            : shuffled
            ? require('../assets/shuffle.png')
            : require('../assets/queue-shuffle.png')
        }
        // The large icon has a dot under it, which means shuffle is on.
        width={compact || !shuffled ? 22 : 44}
        height={compact || !shuffled ? 22 : 32}
        lift={compact || shuffled ? 0 : 8}
        tint={shuffled ? colors.primary : colors.textMuted}
        selected={shuffled}
        onPress={previewState ? undefined : onShuffle}
      />
      <IconButton
        label="Previous track"
        artwork={
          compact
            ? require('../assets/queue-previous.png')
            : require('../assets/previous.png')
        }
        width={compact ? 28 : 32}
        onPress={previewState ? undefined : run(() => skip('previous'))}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={requested ? 'Pause' : 'Play'}
        disabled={!!previewState}
        accessibilityState={{ disabled: !!previewState }}
        onPress={
          previewState
            ? undefined
            : run(() => (requested ? TrackPlayer.pause() : resume()))
        }
        style={[styles.play, compact && styles.compactPlay]}
      >
        <ToggleImage
          active={!!requested}
          on={
            compact
              ? require('../assets/queue-pause.png')
              : require('../assets/pause.png')
          }
          off={require('../assets/play.png')}
          style={styles.playIcon}
          onStyle={{ width: pauseSize, height: pauseSize }}
        />
      </Pressable>
      <IconButton
        label="Next track"
        artwork={
          compact
            ? require('../assets/queue-next.png')
            : require('../assets/next.png')
        }
        width={compact ? 28 : 32}
        onPress={previewState ? undefined : run(() => skip('next'))}
      />
      <View>
        <IconButton
          label={
            repeat === RepeatMode.Track
              ? 'Repeat track'
              : repeat === RepeatMode.Queue
              ? 'Repeat queue'
              : 'Repeat off'
          }
          artwork={
            compact
              ? require('../assets/queue-repeat.png')
              : require('../assets/repeat.png')
          }
          width={compact ? 22 : 44}
          height={compact ? 22 : 32}
          tint={repeat !== RepeatMode.Off ? colors.primary : undefined}
          selected={repeat !== RepeatMode.Off}
          onPress={previewState ? undefined : onRepeat}
        />
        {repeat === RepeatMode.Track && (
          <Text style={styles.repeatOne} pointerEvents="none">
            1
          </Text>
        )}
      </View>
    </View>
  );
}

export function PlayerProgress({
  compact,
  onError,
  previewPosition,
}: {
  compact?: boolean;
  previewPosition?: number;
  onError: (message: string) => void;
}) {
  const played = useProgress(250);
  // The time still belongs to the track before.
  const skipping = usePendingSkip() !== undefined;
  const progress = skipping ? { position: 0, duration: 0 } : played;
  const track = useActiveTrack();
  const preview = previewPosition !== undefined;
  const duration = preview ? 30 : playableSeconds(track, progress.duration);
  const position =
    previewPosition ??
    (duration > 0 ? Math.min(progress.position, duration) : progress.position);
  const [width, setWidth] = useState(0);
  const [scrub, setScrub] = useState<number>();
  const ratio =
    duration > 0 ? Math.max(0, Math.min((scrub ?? position) / duration, 1)) : 0;
  const seek = (seconds: number) =>
    seekWithin(Math.max(0, Math.min(seconds, duration))).catch(() =>
      onError('Could not seek in this track.'),
    );
  const secondsAt = (x: number) =>
    width ? Math.max(0, Math.min(x / width, 1)) * duration : 0;
  return (
    <View>
      <View
        accessible
        accessibilityRole={preview ? 'text' : 'adjustable'}
        accessibilityLabel="Playback position"
        accessibilityValue={{ text: formatTime(scrub ?? position) }}
        accessibilityActions={
          preview ? undefined : [{ name: 'increment' }, { name: 'decrement' }]
        }
        onAccessibilityAction={event => {
          if (!preview && duration > 0)
            seek(
              position +
                (event.nativeEvent.actionName === 'increment' ? 10 : -10),
            );
        }}
        onStartShouldSetResponder={() => !preview && duration > 0}
        onResponderGrant={event =>
          setScrub(secondsAt(event.nativeEvent.locationX))
        }
        onResponderMove={event =>
          setScrub(secondsAt(event.nativeEvent.locationX))
        }
        onResponderRelease={event => {
          if (duration > 0) seek(secondsAt(event.nativeEvent.locationX));
          setScrub(undefined);
        }}
        onResponderTerminate={() => setScrub(undefined)}
        onLayout={event => setWidth(event.nativeEvent.layout.width)}
        style={[styles.progressTarget, compact && styles.compactProgress]}
      >
        <View pointerEvents="none" style={styles.progressBar}>
          <GradientFill ratio={ratio} height={4} radius={2} />
        </View>
        {!compact && duration > 0 && (
          <View
            pointerEvents="none"
            style={[
              styles.thumb,
              { left: Math.max(0, Math.min(width - 14, width * ratio - 7)) },
            ]}
          />
        )}
      </View>
      {!compact && (
        <View style={styles.times}>
          <Text style={playerType.caption}>
            {formatTime(scrub ?? position)}
          </Text>
          <Text style={playerType.caption}>
            {preview
              ? formatTime(duration)
              : duration > 0
              ? `-${formatTime(duration - (scrub ?? position))}`
              : '–:–'}
          </Text>
        </View>
      )}
    </View>
  );
}

export const playerType = StyleSheet.create({
  heading: {
    color: colors.text,
    fontFamily: 'Inter-Bold',
    fontSize: 22,
    lineHeight: 28,
  },
  title: {
    color: colors.text,
    fontFamily: 'Inter-SemiBold',
    fontSize: 17,
    lineHeight: 22,
  },
  text: {
    color: colors.text,
    fontFamily: 'Inter-Regular',
    fontSize: 15,
    lineHeight: 22,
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
    fontVariant: ['tabular-nums'],
  },
  overline: {
    color: colors.textMuted,
    fontFamily: 'Inter-SemiBold',
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.88,
  },
});

const styles = StyleSheet.create({
  transport: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  iconButton: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  play: {
    width: 76,
    height: 76,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    boxShadow: '0 6px 22px rgba(245, 158, 11, 0.35)',
  },
  playIcon: { width: 32, height: 32 },
  compactPlay: { width: 56, height: 56, boxShadow: 'none' },
  repeatOne: {
    color: colors.primary,
    position: 'absolute',
    bottom: 0,
    alignSelf: 'center',
    fontSize: 10,
  },
  progressTarget: { height: 24, justifyContent: 'center' },
  compactProgress: { height: 18 },
  progressBar: {
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.35)',
  },
  thumb: {
    position: 'absolute',
    alignSelf: 'flex-start',
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: colors.text,
  },
  times: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 3,
  },
});
