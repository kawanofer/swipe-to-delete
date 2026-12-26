import { useRef, useState } from 'react';

import Constants from 'expo-constants';
import * as MediaLibrary from 'expo-media-library';
import {
  ActivityIndicator,
  Linking,
  Platform,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AlbumPicker } from '../components/AlbumPicker';
import { PermissionScreen } from '../components/PermissionScreen';
import { MediaCard, MediaCardRef } from '../components/PhotoCard';
import { useManageMediaPermission } from '../hooks/useManageMediaPermission';
import { useMediaLibrary } from '../hooks/usePhotoLibrary';
import { styles } from '../styles/index.styles';

const SIZE_FILTERS = [
  { label: 'All', value: 0 },
  { label: '>1 MB', value: 1_000_000 },
  { label: '>5 MB', value: 5_000_000 },
  { label: '>10 MB', value: 10_000_000 },
] as const;

// expo-media-library requires a development build on Android — Expo Go no longer
// has the permissions needed to call getPermissionsAsync on Android.
const IS_EXPO_GO = Constants.executionEnvironment === 'storeClient';

function DevBuildRequired() {
  const insets = useSafeAreaInsets();
  return (
    <PermissionScreen
      message="This app requires a development build on Android. Expo Go no longer supports full media library access."
      buttonLabel="View Setup Guide"
      onPress={() =>
        Linking.openURL(
          'https://docs.expo.dev/develop/development-builds/create-a-build'
        )
      }
      topInset={insets.top}
    />
  );
}

export default function IndexRoute() {
  if (IS_EXPO_GO && Platform.OS === 'android') {
    return <DevBuildRequired />;
  }
  return <HomeScreen />;
}

function HomeScreen() {
  const insets = useSafeAreaInsets();
  const [minSizeBytes, setMinSizeBytes] = useState(0);
  const [albumSelected, setAlbumSelected] = useState(false);
  const [albumId, setAlbumId] = useState<string | undefined>(undefined);
  const [permission, requestPermission] = MediaLibrary.usePermissions({
    granularPermissions: ['photo', 'video'],
  });
  const { manageMediaResolved, requestManageMedia, skipManageMedia } =
    useManageMediaPermission();
  const { status, currentPhoto, index, stats, handleDelete, handleKeep } =
    useMediaLibrary(
      !!permission?.granted && manageMediaResolved && albumSelected,
      minSizeBytes,
      albumId
    );
  const cardRef = useRef<MediaCardRef>(null);

  if (!permission) return <View style={styles.center} />;

  if (!permission.granted) {
    return (
      <PermissionScreen
        message="Photo access is required to use this app."
        buttonLabel="Grant Permission"
        onPress={requestPermission}
        topInset={insets.top}
      />
    );
  }

  if (!manageMediaResolved) {
    return (
      <PermissionScreen
        message="Allow this app to manage media so photos are deleted instantly without confirmation prompts."
        buttonLabel="Enable Auto-Delete"
        onPress={requestManageMedia}
        secondaryLabel="Not now, ask me for each photo"
        onSecondaryPress={skipManageMedia}
        topInset={insets.top}
      />
    );
  }

  if (!albumSelected) {
    return (
      <AlbumPicker
        onSelect={id => {
          setAlbumId(id);
          setAlbumSelected(true);
          setMinSizeBytes(0);
        }}
        topInset={insets.top}
        bottomInset={insets.bottom}
      />
    );
  }

  if (status === 'loading') {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#fff" />
        <Text style={styles.loadingText}>Loading photos...</Text>
      </View>
    );
  }

  if (status === 'done') {
    return (
      <View style={[styles.center, { paddingTop: insets.top }]}>
        <Text style={styles.doneTitle}>All done!</Text>
        <Text style={styles.doneText}>
          {stats.deleted} deleted · {stats.kept} kept
        </Text>
        <TouchableOpacity
          style={styles.donBackBtn}
          onPress={() => {
            setAlbumSelected(false);
            setAlbumId(undefined);
          }}
        >
          <Text style={styles.doneBackBtnText}>Choose another folder</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.container,
        { paddingTop: insets.top, paddingBottom: insets.bottom },
      ]}
    >
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => {
            setAlbumSelected(false);
            setAlbumId(undefined);
          }}
        >
          <Text style={styles.backBtnText}>‹ Back</Text>
        </TouchableOpacity>
        <Text style={styles.appTitle}>Swap to Delete</Text>
        <View style={styles.statsRow}>
          <Text style={styles.statText}>🗑 {stats.deleted}</Text>
          <Text style={[styles.statText, styles.statTextRight]}>
            ✓ {stats.kept}
          </Text>
        </View>
      </View>

      <View style={styles.filterRow}>
        {SIZE_FILTERS.map(f => (
          <TouchableOpacity
            key={f.value}
            style={[styles.chip, minSizeBytes === f.value && styles.chipActive]}
            onPress={() => setMinSizeBytes(f.value)}
          >
            <Text
              style={[
                styles.chipText,
                minSizeBytes === f.value && styles.chipTextActive,
              ]}
            >
              {f.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.cardContainer}>
        {currentPhoto && (
          <MediaCard
            key={currentPhoto.id}
            ref={cardRef}
            photo={currentPhoto}
            index={index}
            onSwipeLeft={handleDelete}
            onSwipeRight={handleKeep}
          />
        )}
      </View>

      <View style={styles.actions}>
        <TouchableOpacity
          style={[styles.actionBtn, styles.deleteBtn]}
          onPress={() => cardRef.current?.swipe('left')}
        >
          <Text style={styles.actionIcon}>✕</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.actionBtn, styles.keepBtn]}
          onPress={() => cardRef.current?.swipe('right')}
        >
          <Text style={styles.actionIcon}>✓</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
