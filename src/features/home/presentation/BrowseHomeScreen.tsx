import { Toast } from '../../../components/Toast';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentRef,
} from 'react';
import {
  BackHandler,
  Image,
  Keyboard,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { topGlow } from '../../../catalog/artwork/catalogArtwork';
import { CatalogDetailScreen } from '../../catalogDetails/presentation/CatalogDetailScreen';
import {
  browseRouteKey,
  isDiscoveryRoute,
  type BrowseRoute,
} from '../../discovery/discoveryRoutes';
import { DiscoveryScreen } from '../../discovery/presentation/DiscoveryScreen';
import { LibrarySampleObserver } from '../../library/LocalLibrary';
import { LibraryScreen } from '../../library/presentation/LibraryScreen';
import type { AuthMember } from '../../auth/authGateway';
import type { MembershipState, ProfilePage } from '../../profile/profileModel';
import { ProfileScreen } from '../../profile/presentation/ProfileScreen';
import type { PlayerDesignPreview } from '../../player/presentation/PremiumPreview';
import { PlayerFlow } from '../../player/presentation/PlayerFlow';
import { HomeError, HomeLoading } from '../../states/presentation/HomeStatus';
import { StatusBanner } from '../../states/presentation/StatusBanner';
import { useConnectivity } from '../../states/useConnectivity';
import { SearchScreen } from '../../search/presentation/SearchScreen';
import { colors, radius } from '../../../theme';
import {
  featuredRelease,
  playlists,
  releases,
} from '../../../catalog/previewCatalog';
import { useHomePlayback } from '../useHomePlayback';
import { HomeDock, type BrowseTab } from './HomeDock';
import {
  CoverCarousel,
  FeaturedRelease,
  GenreGrid,
  PopularTracks,
} from './HomeSections';
import { type } from './homeStyles';

type Props = {
  member: AuthMember;
  membership: MembershipState;
  playerPreview?: { mode: PlayerDesignPreview };
  onSignOut: () => Promise<void>;
  onChangePassword?: (current: string, next: string) => Promise<void>;
};

export function BrowseHomeScreen({
  member,
  membership,
  playerPreview,
  onSignOut,
  onChangePassword,
}: Props) {
  const premium = membership === 'premium';
  const [profilePage, setProfilePage] = useState<ProfilePage>('overview');
  const profileForm = profilePage === 'details' || profilePage === 'password';
  const insets = useSafeAreaInsets();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [playerMode, setPlayerMode] = useState<
    'live' | PlayerDesignPreview | undefined
  >(playerPreview?.mode);
  useEffect(() => {
    setPlayerMode(playerPreview?.mode);
  }, [playerPreview]);
  const [tab, setTab] = useState<BrowseTab>('Home');
  const [libraryVisit, setLibraryVisit] = useState<{
    key: number;
    playlistId?: string;
  }>({ key: 0 });
  const [details, setDetails] = useState<BrowseRoute[]>([]);
  const detail = details[details.length - 1];
  const pushDetail = useCallback((route: BrowseRoute) => {
    Keyboard.dismiss();
    setDetails(previous => [...previous, route]);
  }, []);
  const goBack = useCallback(
    () => setDetails(previous => previous.slice(0, -1)),
    [],
  );

  useEffect(() => {
    if (!detail) return;
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        goBack();
        return true;
      },
    );
    return () => subscription.remove();
  }, [detail, goBack]);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const showHome = useCallback(() => {
    Keyboard.dismiss();
    setDetails([]);
    setTab('Home');
  }, []);

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () =>
      setKeyboardVisible(true),
    );
    const hide = Keyboard.addListener('keyboardDidHide', () =>
      setKeyboardVisible(false),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  const { status, retry } = useHomePlayback();
  const { offline, checking, refresh } = useConnectivity();
  const [errorDismissed, setErrorDismissed] = useState(false);
  const homeStatusVisible =
    tab === 'Home' &&
    !detail &&
    !offline &&
    (status === 'loading' || (status === 'error' && !errorDismissed));
  const retryPlayback = () => {
    setErrorDismissed(false);
    retry();
  };
  const name = member.firstName || 'Listener';
  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  return (
    <View style={styles.screen}>
      <View
        style={[
          styles.homePane,
          (tab !== 'Home' || detail || homeStatusVisible) && styles.hidden,
        ]}
      >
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
          {offline && (
            <StatusBanner
              icon={require('../../states/assets/offline.png')}
              title="You're offline"
              message="Reconnect to stream music."
              onRetry={async () => {
                if ((await refresh()) && status === 'error') retryPlayback();
              }}
              busy={checking}
              style={styles.offlineBanner}
            />
          )}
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
          <FeaturedRelease
            dimmed={offline}
            onOpen={() =>
              pushDetail({ kind: 'album', title: featuredRelease.title })
            }
          />
          <CoverCarousel
            title="New Releases"
            items={releases}
            dimmed={offline}
            onSeeAll={() => pushDetail({ kind: 'newReleases' })}
            onOpen={item => pushDetail({ kind: 'album', title: item.title })}
          />
          <CoverCarousel
            title="Featured Playlists"
            items={playlists}
            playlist
          />
          <GenreGrid
            onOpen={title => pushDetail({ kind: 'genre', title })}
            onSeeAll={() => pushDetail({ kind: 'genres' })}
          />
          <PopularTracks
            premium={premium}
            onSeeAll={() => pushDetail({ kind: 'popularTracks' })}
          />
        </ScrollView>
      </View>
      {homeStatusVisible &&
        (status === 'loading' ? (
          <HomeLoading top={insets.top} />
        ) : (
          <HomeError
            onRetry={retryPlayback}
            onHome={() => setErrorDismissed(true)}
          />
        ))}
      {tab === 'Search' && (
        <View
          style={[
            styles.homePane,
            { paddingTop: insets.top },
            detail && styles.hidden,
          ]}
        >
          <SearchScreen
            premium={premium}
            bottomInset={insets.bottom}
            keyboardVisible={keyboardVisible}
            onBack={showHome}
            foreground={!detail}
            onOpen={pushDetail}
            onBrowseGenres={() => pushDetail({ kind: 'genres' })}
            onOpenGenre={title => pushDetail({ kind: 'genre', title })}
          />
        </View>
      )}
      {tab === 'Library' && (
        <View style={[styles.homePane, detail && styles.hidden]}>
          <LibraryScreen
            key={libraryVisit.key}
            initialPlaylistId={libraryVisit.playlistId}
            topInset={insets.top}
            bottomInset={insets.bottom}
            foreground={!detail}
            onBack={showHome}
            onOpen={pushDetail}
            onBrowseReleases={() => pushDetail({ kind: 'newReleases' })}
          />
        </View>
      )}
      {status === 'ready' && <LibrarySampleObserver />}
      {tab === 'Profile' && (
        <ProfileScreen
          member={member}
          membership={membership}
          page={profilePage}
          top={insets.top + (profilePage === 'overview' ? 0 : 2)}
          bottom={insets.bottom}
          onBack={showHome}
          onNavigate={setProfilePage}
          onSignOut={onSignOut}
          onChangePassword={onChangePassword}
        />
      )}
      {details.map((route, index) =>
        isDiscoveryRoute(route) ? (
          <View
            key={`${browseRouteKey(route)}/${index}`}
            style={[
              styles.homePane,
              index !== details.length - 1 && styles.hidden,
            ]}
          >
            <DiscoveryScreen
              route={route}
              topInset={insets.top}
              bottomInset={insets.bottom}
              onBack={goBack}
              onOpen={pushDetail}
            />
          </View>
        ) : null,
      )}
      {detail && !isDiscoveryRoute(detail) && (
        <CatalogDetailScreen
          key={browseRouteKey(detail)}
          route={detail}
          topInset={insets.top}
          bottomInset={insets.bottom}
          premium={premium}
          onBack={goBack}
          onOpen={pushDetail}
        />
      )}
      {(tab === 'Home' || detail || !keyboardVisible) &&
        (tab !== 'Profile' || !profileForm) && (
          <HomeDock
            bottomInset={insets.bottom}
            status={status}
            activeTab={tab}
            onHome={() =>
              tab === 'Home' && !detail
                ? scroll.current?.scrollTo({ y: 0 })
                : showHome()
            }
            onSearch={() => {
              setDetails([]);
              setTab('Search');
            }}
            onLibrary={() => {
              setDetails([]);
              setLibraryVisit(previous => ({ key: previous.key }));
              setTab('Library');
            }}
            onProfile={() => {
              setDetails([]);
              setProfilePage('overview');
              setTab('Profile');
            }}
            showMiniPlayer={
              !homeStatusVisible &&
              (tab !== 'Profile' || profilePage === 'overview')
            }
            onRetryPlayback={retryPlayback}
            onOpenPlayer={() => setPlayerMode('live')}
          />
        )}
      {!playerMode && (
        <Toast
          bottom={insets.bottom + (tab === 'Profile' && profileForm ? 16 : 148)}
        />
      )}
      {playerMode && (
        <PlayerFlow
          key={playerMode}
          designPreview={playerMode === 'live' ? undefined : playerMode}
          onClose={() => setPlayerMode(undefined)}
          onViewPlaylist={playlistId => {
            setDetails([]);
            setLibraryVisit(previous => ({
              key: previous.key + 1,
              playlistId,
            }));
            setTab('Library');
            setPlayerMode(undefined);
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  homePane: { flex: 1 },
  hidden: { display: 'none' },
  glow: {
    position: 'absolute',
    left: '50%',
    marginLeft: -330,
    top: -270,
    width: 660,
    height: 500,
  },
  offlineBanner: { marginHorizontal: 16, marginBottom: 16, minHeight: 64 },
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
