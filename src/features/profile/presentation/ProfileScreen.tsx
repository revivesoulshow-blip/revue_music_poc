import { FEATURES } from '../../../config';
import { useToast } from '../../../components/Toast';
import { useLinks } from '../../../links';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  BackHandler,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
  type ImageSourcePropType,
} from 'react-native';
import {
  refreshMembership,
  type BillingNotice,
} from '../../../data/membership';
import type { PhotoFile } from '../../../data/memberPhoto';
import type { AuthMember } from '../../auth/authGateway';
import { useLibrary } from '../../library/LibraryContext';
import { colors, radius } from '../../../theme';
import {
  memberInitials,
  memberName,
  type MembershipState,
  type ProfilePage,
} from '../profileModel';
import { useAutoplayPreference } from '../useAutoplayPreference';
import { MembershipPage, PasswordPage, PersonalDetails } from './AccountPages';
import { DeleteAccountSheet } from './DeleteAccountSheet';
import {
  MembershipMark,
  ProfileAvatar,
  SettingsGroup,
  SettingsRow,
  profileType,
} from './ProfileParts';

type Props = {
  member: AuthMember;
  membership: MembershipState;
  page: ProfilePage;
  top: number;
  bottom: number;
  onNavigate: (page: ProfilePage) => void;
  onBack: () => void;
  onSignOut: () => Promise<void>;
  // Absent while account deletion is switched off.
  onDeleteAccount?: () => Promise<void>;
  // Re-reads the member from the server. Absent in the design previews.
  onRefreshMember?: () => Promise<void>;
  onChangePhoto?: (photo: PhotoFile) => Promise<void>;
  onChangePassword?: (current: string, next: string) => Promise<void>;
};

export function ProfileScreen({
  member,
  membership,
  page,
  top,
  bottom,
  onNavigate,
  onBack,
  onSignOut,
  onDeleteAccount,
  onRefreshMember,
  onChangePhoto,
  onChangePassword,
}: Props) {
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [billing, setBilling] = useState<BillingNotice>();
  const latestRefresh = useRef(0);
  const toast = useToast();
  const links = useLinks();
  const onMembership = page === 'membership';

  const refresh = useCallback(async () => {
    if (!onRefreshMember) return true;
    const request = ++latestRefresh.current;
    const results = await Promise.allSettled([
      onRefreshMember(),
      refreshMembership().then(notice => {
        if (request === latestRefresh.current) setBilling(notice);
      }),
    ]);
    return results.every(result => result.status === 'fulfilled');
  }, [onRefreshMember]);

  useEffect(() => {
    if (onMembership) refresh();
  }, [onMembership, refresh]);

  async function pullToRefresh() {
    setRefreshing(true);
    const complete = await refresh();
    setRefreshing(false);
    if (!complete)
      toast.show('Could not refresh your membership. Try again in a moment.');
  }

  useEffect(() => {
    const handler = BackHandler.addEventListener('hardwareBackPress', () => {
      if (passwordBusy || signingOut) return true;
      if (page === 'overview') onBack();
      else onNavigate('overview');
      return true;
    });
    return () => handler.remove();
  }, [page, onBack, onNavigate, passwordBusy, signingOut]);

  async function signOut() {
    setSigningOut(true);
    try {
      await onSignOut();
    } catch {
      Alert.alert('Could not sign out', 'Try again in a moment.');
    } finally {
      setSigningOut(false);
    }
  }

  const confirmSignOut = () =>
    Alert.alert('Sign out?', 'You can sign back in from the Welcome screen.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: signOut },
    ]);

  const closePage = () => {
    if (!passwordBusy) onNavigate('overview');
  };
  const scrollBottom =
    bottom + (page === 'overview' ? 142 : page === 'membership' ? 58 : 20);
  return (
    <View style={styles.screen}>
      <ScrollView
        key={page}
        automaticallyAdjustContentInsets={false}
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={
          onRefreshMember && (page === 'overview' || onMembership) ? (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={pullToRefresh}
              progressViewOffset={top}
              tintColor={colors.primary}
              colors={[colors.primary]}
              progressBackgroundColor={colors.card}
            />
          ) : undefined
        }
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: top, paddingBottom: scrollBottom },
        ]}
      >
        {page === 'overview' && (
          <Overview
            member={member}
            membership={membership}
            onNavigate={onNavigate}
            onSignOut={signingOut ? undefined : confirmSignOut}
            onDelete={
              onDeleteAccount
                ? () => setDeleting(true)
                : () => links.openPage('accountDeletion')
            }
          />
        )}
        {page === 'membership' && (
          <MembershipPage
            member={member}
            membership={membership}
            billing={billing}
            onBack={closePage}
          />
        )}
        {page === 'details' && (
          <PersonalDetails
            member={member}
            premium={membership === 'premium'}
            onChangePhoto={onChangePhoto}
            onBack={closePage}
          />
        )}
        {page === 'password' && (
          <PasswordPage
            onBack={closePage}
            onBusy={setPasswordBusy}
            onUpdate={onChangePassword}
          />
        )}
      </ScrollView>
      {deleting && onDeleteAccount && (
        <DeleteAccountSheet
          bottom={bottom}
          onDelete={onDeleteAccount}
          onClose={() => setDeleting(false)}
        />
      )}
    </View>
  );
}

function Overview({
  member,
  membership,
  onNavigate,
  onSignOut,
  onDelete,
}: {
  member: AuthMember;
  membership: MembershipState;
  onNavigate: Props['onNavigate'];
  onSignOut?: () => void;
  onDelete: () => void;
}) {
  const { data } = useLibrary();
  const autoplay = useAutoplayPreference();
  const links = useLinks();
  const premium = membership === 'premium';
  const title = premium
    ? 'Crown Member · Active'
    : membership === 'standard'
    ? 'Free'
    : 'Status unavailable';
  const subtitle = premium
    ? 'Every track is unlocked.'
    : membership === 'standard'
    ? 'Crown Member tracks show a lock.'
    : 'Pull down to check again.';

  return (
    <View style={styles.overview}>
      <Image
        source={
          premium
            ? require('../../library/assets/favorites-glow.png')
            : require('../assets/standard-glow.png')
        }
        style={styles.glow}
        accessible={false}
      />
      <Text accessibilityRole="header" style={profileType.title}>
        Profile
      </Text>
      <View style={styles.member}>
        <ProfileAvatar
          initials={memberInitials(member)}
          photoUrl={member.photoUrl}
          premium={premium}
        />
        <View style={styles.memberText}>
          <Text
            style={profileType.heading}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
          >
            {memberName(member)}
          </Text>
          {!!member.email && (
            <Text style={profileType.callout} numberOfLines={1}>
              {member.email}
            </Text>
          )}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Edit personal details"
          onPress={() => onNavigate('details')}
          style={styles.edit}
        >
          <Text style={profileType.strong}>Edit</Text>
        </Pressable>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Membership, ${title}`}
        onPress={() => onNavigate('membership')}
        style={[styles.membership, premium && styles.premiumCard]}
      >
        <MembershipMark premium={premium} />
        <View style={styles.memberText}>
          <Text style={[profileType.overline, premium && profileType.amber]}>
            MEMBERSHIP
          </Text>
          <Text style={profileType.headline}>{title}</Text>
          <Text style={profileType.caption}>{subtitle}</Text>
        </View>
        <Image
          source={require('../../search/assets/recent-chevron.png')}
          style={styles.chevron}
          accessible={false}
        />
      </Pressable>
      <View style={styles.stats}>
        <Stat
          label="Playlists"
          count={data.playlists.length}
          image={require('../assets/stat-list.png')}
        />
        <Stat
          label="Favorites"
          count={data.songs.length + data.albums.length + data.artists.length}
          image={require('../assets/stat-heart.png')}
        />
        <Stat
          label="Songs played"
          count={data.played.length}
          image={require('../assets/stat-headphones.png')}
        />
      </View>
      <SettingsGroup title="ACCOUNT">
        <SettingsRow
          label="Personal details"
          icon={require('../assets/account.png')}
          onPress={() => onNavigate('details')}
        />
        <SettingsRow
          label="Password"
          icon={require('../assets/lock.png')}
          onPress={() => onNavigate('password')}
          last
        />
      </SettingsGroup>
      <SettingsGroup title="LISTENING">
        <SettingsRow
          label="Autoplay"
          icon={require('../assets/autoplay.png')}
          last
          accessory={
            <Switch
              accessibilityLabel="Autoplay"
              value={autoplay.value}
              onValueChange={autoplay.set}
              trackColor={{ false: colors.cardBorder, true: colors.primary }}
              thumbColor={colors.text}
              // iOS pins a switch to the top of its row by default.
              style={styles.switch}
            />
          }
        />
      </SettingsGroup>
      <Text style={[profileType.caption, styles.autoplayNote]}>
        When your queue ends, keep playing songs from the same artist or genre.
      </Text>
      <SettingsGroup title="SUPPORT">
        <SettingsRow
          label="Help & support"
          icon={require('../assets/support.png')}
          onPress={() => links.openPage('support')}
          access="external"
        />
        <SettingsRow
          label="Share Revive Soul Music"
          icon={require('../assets/share.png')}
          onPress={links.shareApp}
        />
        <SettingsRow
          label="Terms of Service"
          access="external"
          onPress={() => links.openPage('terms')}
        />
        <SettingsRow
          label="Privacy Policy"
          access="external"
          onPress={() => links.openPage('privacy')}
        />
        <SettingsRow
          label="Account Deletion"
          access="external"
          onPress={() => links.openPage('accountDeletion')}
          last
        />
      </SettingsGroup>
      <SettingsGroup>
        <SettingsRow
          label="Sign out"
          icon={require('../assets/account.png')}
          onPress={onSignOut}
        />
        <SettingsRow
          label="Delete account"
          icon={require('../assets/delete.png')}
          onPress={onDelete}
          dangerous
          last
        />
      </SettingsGroup>
      <Text style={[profileType.caption, styles.version]}>
        Revive Soul Music · Version 1.0.0
        {FEATURES.readOnly &&
          '\nTesting build: playback and changes are switched off.'}
      </Text>
    </View>
  );
}

function Stat({
  label,
  count,
  image,
}: {
  label: string;
  count: number;
  image: ImageSourcePropType;
}) {
  return (
    <View style={styles.stat}>
      <Image source={image} style={styles.statIcon} accessible={false} />
      <Text style={profileType.heading} adjustsFontSizeToFit numberOfLines={1}>
        {count.toLocaleString()}
      </Text>
      <Text style={profileType.caption}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  switch: { alignSelf: 'center' },
  screen: { flex: 1, backgroundColor: colors.background },
  scrollContent: { flexGrow: 1 },
  overview: { paddingHorizontal: 24, paddingTop: 8 },
  glow: {
    position: 'absolute',
    top: -258,
    width: 680,
    height: 540,
    left: '50%',
    marginLeft: -340,
  },
  member: {
    marginTop: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  memberText: { flex: 1, gap: 2 },
  edit: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: '#63636b',
    borderRadius: radius.pill,
  },
  membership: {
    marginTop: 20,
    backgroundColor: colors.card,
    borderColor: colors.cardBorder,
    borderWidth: 1,
    borderRadius: radius.xl,
    padding: 16,
    minHeight: 92,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  premiumCard: {
    backgroundColor: 'rgba(245,158,11,0.11)',
    borderColor: 'rgba(245,158,11,0.28)',
  },
  chevron: { width: 18, height: 18 },
  stats: { flexDirection: 'row', gap: 10, marginTop: 12, marginBottom: 4 },
  stat: {
    flex: 1,
    minHeight: 106,
    justifyContent: 'center',
    gap: 6,
    padding: 12,
    borderRadius: radius.lg,
    borderColor: colors.cardBorder,
    borderWidth: 1,
    backgroundColor: colors.card,
  },
  statIcon: { width: 18, height: 18 },
  autoplayNote: { marginTop: 8 },
  version: { marginTop: 16 },
});
