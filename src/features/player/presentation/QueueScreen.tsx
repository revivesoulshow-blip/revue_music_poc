import { useMemo, useState } from 'react';
import {
  Image,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useIsPlaying, type Track } from 'react-native-track-player';
import { Artwork } from '../../../components/Artwork';
import { colors, radius } from '../../../theme';
import { StatePanel } from '../../states/presentation/StatePanel';
import { IconButton, playerType } from './PlayerControls';

type Props = {
  current?: Track;
  upcoming: Track[];
  onClose: () => void;
  onClear: () => void;
  onMove: (track: Track, offset: number) => void;
};

const ROW_HEIGHT = 64;

export function QueueScreen({
  current,
  upcoming,
  onClose,
  onClear,
  onMove,
}: Props) {
  const { playing } = useIsPlaying();
  return (
    <View style={styles.screen}>
      <View style={styles.bar}>
        <IconButton
          label="Back to Now Playing"
          artwork={require('../assets/down.png')}
          width={24}
          onPress={onClose}
        />
        <Text accessibilityRole="header" style={playerType.title}>
          Queue
        </Text>
        <View style={styles.barEnd} />
      </View>
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
      >
        <Text style={playerType.overline}>NOW PLAYING</Text>
        {current ? (
          <View style={styles.current}>
            <Artwork
              key={String(current.id)}
              uri={current.artwork}
              size={48}
              radius={radius.md}
            />
            <TrackDetails track={current} active />
            <View
              accessible
              accessibilityLabel={playing ? 'Playing' : 'Paused'}
              style={styles.meter}
            >
              {[10, 16, 7].map(height => (
                <View
                  key={height}
                  style={[
                    styles.barLine,
                    { height },
                    !playing && styles.pausedMeter,
                  ]}
                />
              ))}
            </View>
          </View>
        ) : (
          <Text style={playerType.callout}>Nothing is playing.</Text>
        )}
        <View style={styles.upcoming}>
          <View>
            <Text style={playerType.overline}>NEXT UP</Text>
            {!upcoming.length ? (
              <Text style={playerType.caption}>Queue is empty</Text>
            ) : current?.album ? (
              <Text style={playerType.caption}>From {current.album}</Text>
            ) : null}
          </View>
          {!!upcoming.length && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Clear upcoming tracks"
              onPress={onClear}
              hitSlop={10}
            >
              <Text style={[playerType.callout, styles.amber]}>Clear</Text>
            </Pressable>
          )}
        </View>
        {upcoming.length ? (
          upcoming.map((track, index) => (
            <QueueRow
              key={String(track.id ?? index)}
              track={track}
              index={index}
              count={upcoming.length}
              onMove={onMove}
            />
          ))
        ) : (
          <StatePanel
            icon={require('../../states/assets/queue.png')}
            title="Nothing up next"
            message="Add a track from the track options menu and it will play after this one."
            style={styles.empty}
          />
        )}
      </ScrollView>
    </View>
  );
}

function TrackDetails({ track, active }: { track: Track; active?: boolean }) {
  return (
    <View style={styles.details}>
      <Text
        numberOfLines={1}
        style={[playerType.text, styles.trackTitle, active && styles.amber]}
      >
        {track.title}
      </Text>
      <Text numberOfLines={1} style={playerType.caption}>
        {track.artist}
      </Text>
    </View>
  );
}

function QueueRow({
  track,
  index,
  count,
  onMove,
}: {
  track: Track;
  index: number;
  count: number;
  onMove: Props['onMove'];
}) {
  const [offset, setOffset] = useState(0);
  const responder = useMemo(() => {
    const clamp = (value: number) =>
      Math.min(
        ROW_HEIGHT * (count - index - 1),
        Math.max(-ROW_HEIGHT * index, value),
      );
    return PanResponder.create({
      onStartShouldSetPanResponder: () => count > 1,
      onPanResponderMove: (_, gesture) => setOffset(clamp(gesture.dy)),
      onPanResponderTerminate: () => setOffset(0),
      onPanResponderRelease: (_, gesture) => {
        setOffset(0);
        const rows = Math.round(clamp(gesture.dy) / ROW_HEIGHT);
        if (rows) onMove(track, rows);
      },
    });
  }, [count, index, onMove, track]);
  const actions = [
    ...(index > 0 ? [{ name: 'decrement', label: 'Move earlier' }] : []),
    ...(index < count - 1 ? [{ name: 'increment', label: 'Move later' }] : []),
  ];
  return (
    <View
      style={[
        styles.row,
        offset !== 0 && [
          styles.dragging,
          { transform: [{ translateY: offset }] },
        ],
      ]}
    >
      <Artwork uri={track.artwork} size={48} radius={radius.md} />
      <TrackDetails track={track} />
      <View
        {...responder.panHandlers}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={`Reorder ${track.title}`}
        accessibilityHint="Swipe up or down to move the track."
        accessibilityValue={{ text: `Position ${index + 1} of ${count}` }}
        accessibilityActions={actions}
        onAccessibilityAction={event =>
          onMove(track, event.nativeEvent.actionName === 'increment' ? 1 : -1)
        }
        style={styles.handle}
      >
        <Image
          source={require('../assets/reorder.png')}
          style={styles.handleIcon}
          accessible={false}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { marginTop: 64, paddingHorizontal: 12 },
  screen: { flex: 1 },
  bar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  barEnd: { width: 44 },
  list: { paddingHorizontal: 24, paddingTop: 16, paddingBottom: 16 },
  current: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: radius.lg,
    marginTop: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.09)',
    gap: 12,
  },
  details: { flex: 1, gap: 2 },
  trackTitle: { fontFamily: 'Inter-SemiBold', lineHeight: 20 },
  amber: { color: colors.primary },
  meter: { flexDirection: 'row', alignItems: 'flex-end', gap: 3 },
  pausedMeter: { opacity: 0.45 },
  dragging: { zIndex: 1, backgroundColor: colors.card },
  barLine: { width: 3, borderRadius: 1.5, backgroundColor: colors.primary },
  upcoming: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 24,
    marginBottom: 8,
  },
  row: {
    height: ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  handle: {
    width: 44,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  handleIcon: { width: 20, height: 20 },
});
