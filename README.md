# Swipe to Delete

A minimalist Android app to clean up your media gallery. Pick a folder, then swipe left to permanently delete a photo or video, or swipe right to keep it — fast, focused, and clutter-free.

## Features

- **Folder picker** — browse all albums and choose which folder to review
- Swipe left → permanently delete the photo or video from the device
- Swipe right → keep it and move on
- Tap the ✕ / ✓ buttons as an alternative to swiping
- **Photo and video support** — videos autoplay on loop in the card and can be paused/resumed with a tap
- Real-time counter showing deleted and kept photos
- **Size filter** — show only media above 1 MB, 5 MB, or 10 MB (resets when changing folder)
- Paginated loading — handles galleries of any size without loading everything at once
- Silent background deletion on Android 12+ via the `MANAGE_MEDIA` permission (Android 11 shows a system confirmation for each deletion)
- Guides you to create a development build if launched from Expo Go on Android, since Expo Go can no longer grant full media-library access

## Folder Picker

On launch (after permissions), the app shows a list of all albums on the device, including smart albums. Each row displays a thumbnail of the first asset and the item count. Tap any album to start reviewing it, or tap **All Photos** to review the entire gallery.

A **‹ Back** button in the header returns to the folder picker at any time. When a session finishes, a **Choose another folder** button appears on the completion screen.

## Size Filter

The filter bar at the top of the swipe screen lets you skip small files:

| Filter | What it shows |
|---|---|
| All | Every photo and video in the selected folder |
| >1 MB | Media larger than 1 MB |
| >5 MB | Media larger than 5 MB |
| >10 MB | Media larger than 10 MB |

The filter resets to **All** whenever a new folder is selected.

| Folders | Delete | Keep |
|---|---|---|
| <img src="assets/swap_to_delete1.avif" width="200"/> | <img src="assets/swap_to_delete2.avif" width="200"/> | <img src="assets/swap_to_delete3.avif" width="200"/> |

## Tech Stack

| Layer | Library |
|---|---|
| Framework | [Expo](https://expo.dev) (SDK 54) with [Expo Router](https://expo.github.io/router) |
| Language | TypeScript |
| Gestures | [react-native-gesture-handler](https://docs.swmansion.com/react-native-gesture-handler/) |
| Animations | [react-native-reanimated](https://docs.swmansion.com/react-native-reanimated/) v4 |
| Media Access | [expo-media-library](https://docs.expo.dev/versions/latest/sdk/media-library/) |
| File Access | [expo-file-system](https://docs.expo.dev/versions/latest/sdk/filesystem/) |
| Images | [expo-image](https://docs.expo.dev/versions/latest/sdk/image/) |

## Project Structure

```
app/
  _layout.tsx               # Root layout — GestureHandlerRootView + StatusBar
  index.tsx                 # Main screen — orchestrates state and renders UI

components/
  AlbumPicker.tsx           # Scrollable list of device albums with thumbnails
  PhotoCard.tsx             # Swipeable card with pan gesture, animation, and overlays
  PermissionScreen.tsx      # Reusable permission prompt (photo access / manage media)

hooks/
  usePhotoLibrary.ts        # Loads and paginates photos; handles delete/keep logic
  useManageMediaPermission.ts  # Manages the Android MANAGE_MEDIA permission flow

modules/
  media-management/         # Local native module: checks MANAGE_MEDIA and opens its settings page

constants/
  layout.ts                 # Screen dimensions, card size, swipe threshold
```

## Android Permissions

| Permission | Why |
|---|---|
| `READ_MEDIA_IMAGES` | Access photos on Android 13+ |
| `READ_MEDIA_VIDEO` | Access videos on Android 13+ |
| `READ_EXTERNAL_STORAGE` | Access media on Android 12 and below |
| `MANAGE_MEDIA` | Delete media silently without per-item system dialogs (Android 12+) |
| `WRITE_EXTERNAL_STORAGE` | Required by some Expo modules on older Android |

## Getting Started

This is a managed [Expo](https://expo.dev) project — there is no `android/` or `ios/` folder checked in. Native code is generated on demand (locally via `expo prebuild`/`expo run:android`, or in the cloud via EAS Build).

### Prerequisites

- [Node.js](https://nodejs.org) 18+
- A free [Expo account](https://expo.dev/signup) (only needed for EAS Build)

### Install dependencies

```bash
npm install
cp .env.example .env   # fill in EAS_PROJECT_ID and EAS_OWNER if you'll use EAS Build
```

### Run on your phone — option A: Expo Go (fastest, no install)

```bash
npx expo start
```

Install **Expo Go** from the Play Store / App Store, make sure your phone is on the same Wi-Fi as your computer, and scan the QR code (or enter the `exp://<your-lan-ip>:8081` URL manually).

> Expo Go can no longer grant full media-library access on Android due to OS permission changes. Folder browsing and photo swiping work, but for the complete experience (including silent deletion via `MANAGE_MEDIA`) build a development client instead.

### Run on your phone — option B: EAS Build (cloud, no local Android/Java setup)

```bash
npx eas build --platform android --profile development
```

Download and install the resulting APK on your device once the cloud build finishes, then run `npx expo start --dev-client` to connect to it.

### Run on your phone — option C: local native build

Requires a local JDK 17+ and the Android SDK (e.g. via Android Studio).

```bash
npx expo run:android
```

This runs `expo prebuild` under the hood, builds a native debug APK, and installs it on your connected device or emulator.

### Build a release APK/AAB

Use EAS Build's production profile:

```bash
npx eas build --platform android --profile production
```

## First Launch

1. **Grant media access** — the app requests `READ_MEDIA_IMAGES` and `READ_MEDIA_VIDEO` to view your gallery.
2. **Enable Auto-Delete** (Android 12+) — the app opens the system *Media management* settings page. Toggle the switch for Swipe to Delete, then go back to the app. This is a one-time setup that allows silent deletion without a confirmation dialog on every swipe. If you choose *Not now*, Android asks you to confirm each deletion.
3. **Choose a folder** — pick any album or select *All Photos* to start reviewing.

## How It Works

### Swipe gesture

`PhotoCard` uses a `Pan` gesture from `react-native-gesture-handler`. The card tracks `translationX` and a dampened `translationY` on the UI thread via Reanimated shared values, giving 60fps movement. When the finger lifts past `SWIPE_THRESHOLD` (35% of screen width), the card animates off-screen; otherwise it springs back to center.

### Thread safety

Animation callbacks run on the UI thread. `scheduleOnRN` (from `react-native-worklets`) schedules `handleDelete`/`handleKeep` back on the JS thread, where async operations (media deletion, state updates) are safe to run.

### Pagination

The hook `usePhotoLibrary` loads 30 photos at a time. When fewer than 5 remain in the current batch, it silently fetches the next page in the background.

## Contributing

Contributions are welcome. Here's how to get started:

1. **Fork** this repository and clone your fork.

2. **Create a branch** for your change:
   ```bash
   git checkout -b feat/your-feature-name
   ```

3. **Make your changes.** A few guidelines:
   - Keep new logic in custom hooks (`hooks/`) rather than in screen files.
   - Keep components in `components/` focused on rendering — no business logic.
   - Shared constants (dimensions, thresholds) belong in `constants/`.
   - Do not add packages without a clear reason — the dependency list is intentionally small.

4. **Test on a physical device** if possible, especially swipe behaviour and deletion.

5. **Open a Pull Request** against the `main` branch with a clear description of what and why.

### Reporting issues

Open a [GitHub Issue](../../issues) with:
- Android version and device model
- Steps to reproduce
- What you expected vs. what happened
- Relevant logs from `adb logcat` if applicable

## License

MIT
