import { Toast } from '../../../components/Toast';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentRef,
} from 'react';
import {
  AppState,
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
import { MemberPhoto } from '../../../components/MemberPhoto';
import type { PhotoFile } from '../../../data/memberPhoto';
import type { MembershipState, ProfilePage } from '../../profile/profileModel';
import { ProfileScreen } from '../../profile/presentation/ProfileScreen';
import type { PlayerDesignPreview } from '../../player/presentation/PremiumPreview';
import { PlayerFlow } from '../../player/presentation/PlayerFlow';
import { HomeError, HomeLoading } from '../../states/presentation/HomeStatus';
import { StatusBanner } from '../../states/presentation/StatusBanner';
import { useConnectivity } from '../../states/useConnectivity';
import { SearchScreen } from '../../search/presentation/SearchScreen';
import { colors, radius } from '../../../theme';
import { useCatalog, useCatalogSource } from '../../../catalog/CatalogProvider';
import { usePlayCatalogue } from '../../player/CataloguePlayback';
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
  onDeleteAccount?: () => Promise<void>;
  onRefreshMember?: () => Promise<void>;
  onChangePhoto?: (photo: PhotoFile) => Promise<void>;
  onChangePassword?: (current: string, next: string) => Promise<void>;
};

export function BrowseHomeScreen({
  member,
  membership,
  playerPreview,
  onSignOut,
  onDeleteAccount,
  onRefreshMember,
  onChangePhoto,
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
  const playback = useHomePlayback(useCatalogSource().kind === 'live');
  const catalogue = usePlayCatalogue();
  const catalog = useCatalog('home', source => source.home());
  const home = catalog.data;
  const status =
    playback.status === 'error' || catalog.status === 'error'
      ? 'error'
      : playback.status === 'loading' || catalog.status === 'loading'
      ? 'loading'
      : 'ready';
  const retry = () => {
    if (playback.status === 'error') playback.retry();
    if (catalog.status === 'error') catalog.retry();
  };
  const { offline, checking, refresh } = useConnectivity();
  const [errorDismissed, setErrorDismissed] = useState(false);
  // Load a failed catalogue again when the connection comes back.
  const wasOffline = useRef(offline);
  const retryCatalog = catalog.retry;
  const catalogFailed = catalog.status === 'error';
  useEffect(() => {
    if (wasOffline.current && !offline && catalogFailed) retryCatalog();
    wasOffline.current = offline;
  }, [offline, catalogFailed, retryCatalog]);
  // The app can stay open for days, so look for new content on every return.
  // The catalogue only asks the server once its copy is five minutes old.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') retryCatalog();
    });
    return () => subscription.remove();
  }, [retryCatalog]);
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
              <Text
                accessibilityRole="header"
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.7}
                style={[type.title, styles.name]}
              >
                {name}
              </Text>
            </View>
            <View style={[styles.avatar, premium && styles.premiumAvatar]}>
              <Text style={[type.strong, styles.initial]}>
                {Array.from(name)[0].toLocaleUpperCase()}
              </Text>
              <MemberPhoto uri={member.photoUrl} />
            </View>
          </View>
          {home?.featured && (
            <FeaturedRelease
              release={home.featured}
              dimmed={offline}
              onOpen={() =>
                home.featured &&
                pushDetail({
                  kind: 'album',
                  title: home.featured.title,
                  id: home.featured.id,
                })
              }
            />
          )}
          {!!home?.releases.length && (
            <CoverCarousel
              title="New Releases"
              items={home.releases}
              dimmed={offline}
              onSeeAll={() => pushDetail({ kind: 'newReleases' })}
              onOpen={item =>
                pushDetail({ kind: 'album', title: item.title, id: item.id })
              }
            />
          )}
          {!!home?.playlists.length && (
            <CoverCarousel
              title="Featured Playlists"
              items={home.playlists}
              playlist
              onSeeAll={() => pushDetail({ kind: 'playlists' })}
              onOpen={item =>
                pushDetail({ kind: 'playlist', title: item.title, id: item.id })
              }
            />
          )}
          {!!home?.genres.length && (
            <GenreGrid
              genres={home.genres}
              onOpen={genre =>
                pushDetail({ kind: 'genre', title: genre.title, id: genre.id })
              }
              onSeeAll={() => pushDetail({ kind: 'genres' })}
            />
          )}
          {!!home?.popular.length && (
            <PopularTracks
              tracks={home.popular}
              premium={premium}
              onSeeAll={() => pushDetail({ kind: 'popularTracks' })}
            />
          )}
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
            onOpenGenre={genre => pushDetail({ kind: 'genre', ...genre })}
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
      {playback.status === 'ready' && <LibrarySampleObserver />}
      {tab === 'Profile' && (
        <View style={[styles.homePane, detail && styles.hidden]}>
          <ProfileScreen
            member={member}
            membership={membership}
            page={profilePage}
            top={insets.top + (profilePage === 'overview' ? 0 : 2)}
            bottom={insets.bottom}
            onBack={showHome}
            onNavigate={setProfilePage}
            onSignOut={onSignOut}
            onDeleteAccount={onDeleteAccount}
            onRefreshMember={onRefreshMember}
            onChangePhoto={onChangePhoto}
            onChangePassword={onChangePassword}
          />
        </View>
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
            status={catalogue.starting ? 'loading' : playback.status}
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
            onRetryPlayback={playback.retry}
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
          onOpen={route => {
            // Already behind the player: closing it is enough.
            if (!detail || browseRouteKey(detail) !== browseRouteKey(route))
              pushDetail(route);
            setPlayerMode(undefined);
          }}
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
  name: { fontFamily: 'Inter-SemiBold' },
  avatar: {
    overflow: 'hidden',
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
