# Revive Soul Music — Mobile App

React Native (iOS + Android) app for existing Revive Soul Music members, on RSM's Base44 backend.
Project ref: PROJ-RSM-001 (Fusionwave).

**Current stage: Milestone 4, Base44 integration.** Sign-in, email verification, catalogue, playback, library, membership, profile photo, account deletion, sharing and the legal links are built against RSM's handoff package.

## Safety switches

`FEATURES` in `src/config.ts`:

- `readOnly` (off): when on, the app can sign in and browse, but can't play music or change anything on the server. It was turned off for the production testing RSM authorized in writing on 29 December 2026. Use only the two developer accounts and stay within RSM's written scope, because a single play creates a real stream record.
- `accountDeletion` (off): the app can't send the deletion request. It needs RSM's approved wording and a test copy of the backend first.

## Rules from RSM

- Audio links come only from the `getSignedAudioUrl` backend function. The app never signs private files itself, and never saves or logs a link.
- The server decides what a member may play. Membership is kept in memory only.
- No prices, purchase links, upgrade prompts or billing controls.
- Member-facing names are **Crown Member** and **Free**, nothing else.
- Legal text is never copied into the app; `src/links.ts` opens the live pages.
- No analytics, advertising or crash-reporting SDK without RSM's approval.

## Stack

- React Native 0.88 (new architecture), TypeScript
- `react-native-track-player` 4.1.2: native queue, background audio, lock-screen and Bluetooth controls
- `react-native-keychain`: the session token (iOS Keychain / Android Keystore)
- `react-native-image-picker`: profile photo
- `react-native-svg`: icons and gradients

## Run

```bash
npm install
cd ios && LANG=en_US.UTF-8 pod install && cd ..   # CocoaPods fails without a UTF-8 locale
# pod install also applies ios/patches (fixes for the iPhone audio library)
npm start
npm run ios        # or: npm run android (needs ANDROID_HOME=~/Library/Android/sdk)
```

Checks: `npx tsc --noEmit`, `npm run lint`, `npm test`.

In development builds, the React Native developer menu opens the auth screens, the Home previews for each membership, and the preview player states. Those previews use the design's sample catalogue and SoundHelix songs, not RSM's data.

`patches/react-native-track-player+4.1.2.patch` (applied on `npm install` by patch-package) makes track player 4.1.2 work on Android with RN 0.88:
- two nullable-`Bundle` Kotlin errors that stop the build
- `@ReactMethod`s returned `Job` (`= scope.launch {}`); the TurboModule interop needs `Unit`, otherwise the app shows "Unable to parse @ReactMethod annotations" on launch
- `MusicService` emitted events through `ReactNativeHost`, which crashes in the new architecture; it now uses `HeadlessJsTaskService.reactContext`

Known harmless iOS warning on launch: track player's iOS module does not implement the four sleep-timer methods its JS spec declares. The app does not use a sleep timer.

`ios/Podfile` raises pods that still target iOS 13 (AsyncStorage's resource bundle) to the app minimum; Xcode 27 refuses to build them otherwise.

Test background audio on **physical devices**. The simulator does not show the lock-screen controls reliably.

## Layout

```
src/
  config.ts      Base44 app and safety switches
  links.ts       Share links and RSM's live pages
  devLog.ts      Problems shown in development builds only
  catalog/       Live catalogue, field mapping, and the design's sample catalogue
  data/          Base44 client, session, membership, library, photo, account deletion
  player/        Queue, signed audio links, Autoplay, and the background playback service
  features/      Screens, by area
  components/    Shared UI
```

## Privacy and permissions

- **iOS:** background audio, and the photo picker for the profile photo. `ios/ReviveSoul/PrivacyInfo.xcprivacy` lists what the app sends to RSM's backend: email address, user ID, photos, product interaction (plays and favorites) and other user content (playlists). None is used for tracking.
- **Android:** internet, network state, wake lock, and the media playback foreground service. The biometric permissions that `react-native-keychain` adds are removed in the manifest.
- **On the phone:** the session token with a small profile copy (Keychain / Keystore), recent searches, the Autoplay setting, and a marker that the app is installed, so a reinstalled app never opens an old session. No record of what was played.

Update both this list and the privacy file when the app starts sending or storing something new.

App ids: iOS `com.fusionwave.revivesoul`, Android `com.revivesoulmusic.app`.
