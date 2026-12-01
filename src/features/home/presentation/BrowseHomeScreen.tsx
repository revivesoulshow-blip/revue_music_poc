import { useRef, useState, type ComponentRef } from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { topGlow } from '../../../catalog/artwork/catalogArtwork';
import { PlayerScreen } from '../../../screens/PlayerScreen';
import { colors, radius } from '../../../theme';
import { playlists, releases } from '../homeCatalog';
import { useHomePlayback } from '../useHomePlayback';
import { HomeDock } from './HomeDock';
import {
  CoverCarousel,
  FeaturedRelease,
  GenreGrid,
  PopularTracks,
} from './HomeSections';
import { type } from './homeStyles';

type Props = { firstName?: string; premium?: boolean };

export function BrowseHomeScreen({ firstName, premium = false }: Props) {
  const insets = useSafeAreaInsets();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [playerOpen, setPlayerOpen] = useState(false);
  const status = useHomePlayback();
  const name = firstName || 'Listener';
  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  return (
    <View style={styles.screen}>
      <Image source={topGlow} style={styles.glow} accessible={false} />
      <View style={[styles.statusBackdrop, { height: insets.top }]} />
      <ScrollView
        ref={scroll}
        showsVerticalScrollIndicator={false}
        automaticallyAdjustContentInsets={false}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + 142 },
        ]}
      >
        <View style={styles.header}>
          <View style={styles.greeting}>
            <Text style={type.callout}>{greeting}</Text>
            <Text accessibilityRole="header" style={type.title}>
              {name}
            </Text>
          </View>
          <View style={[styles.avatar, premium && styles.premiumAvatar]}>
            <Text style={[type.strong, styles.initial]}>
              {Array.from(name)[0].toLocaleUpperCase()}
            </Text>
          </View>
        </View>
        <FeaturedRelease />
        <CoverCarousel title="New Releases" items={releases} />
        <CoverCarousel title="Featured Playlists" items={playlists} playlist />
        <GenreGrid />
        <PopularTracks premium={premium} />
      </ScrollView>
      <HomeDock
        bottomInset={insets.bottom}
        status={status}
        onHome={() => scroll.current?.scrollTo({ y: 0 })}
        onOpenPlayer={() => setPlayerOpen(true)}
      />
      {playerOpen && (
        <PlayerScreen visible onClose={() => setPlayerOpen(false)} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  glow: {
    position: 'absolute',
    left: '50%',
    marginLeft: -330,
    top: -270,
    width: 660,
    height: 500,
  },
  statusBackdrop: { backgroundColor: 'rgba(0, 0, 0, 0.45)' },
  content: { paddingTop: 8 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 24,
    gap: 12,
    marginBottom: 16,
  },
  greeting: { flex: 1, gap: 2 },
  avatar: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    backgroundColor: colors.primaryTint,
    borderColor: 'rgba(245, 158, 11, 0.4)',
    borderWidth: 1,
  },
  premiumAvatar: { borderColor: colors.primary, borderWidth: 2 },
  initial: { color: colors.primary },
});
