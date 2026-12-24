import { useEffect, useState } from 'react';

import { Image } from 'expo-image';
import * as MediaLibrary from 'expo-media-library';
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

type Album = MediaLibrary.Album;

interface Props {
  onSelect: (albumId: string | undefined) => void;
  topInset: number;
  bottomInset: number;
}

interface AlbumWithThumb {
  album: Album;
  thumbUri?: string;
}

export function AlbumPicker({ onSelect, topInset, bottomInset }: Props) {
  const [items, setItems] = useState<AlbumWithThumb[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      const albums = await MediaLibrary.getAlbumsAsync({
        includeSmartAlbums: true,
      });
      const sorted = [...albums].sort(
        (a, b) => (b.assetCount ?? 0) - (a.assetCount ?? 0)
      );
      const withThumbs = await Promise.all(
        sorted.map(async album => {
          try {
            const result = await MediaLibrary.getAssetsAsync({
              album: album.id,
              first: 1,
              mediaType: ['photo', 'video'],
            });
            return { album, thumbUri: result.assets[0]?.uri };
          } catch {
            return { album };
          }
        })
      );
      setItems(withThumbs);
      setLoading(false);
    }
    load();
  }, []);

  if (loading) {
    return (
      <View style={[styles.center, { paddingTop: topInset }]}>
        <ActivityIndicator size="large" color="#fff" />
        <Text style={styles.loadingText}>Loading albums...</Text>
      </View>
    );
  }

  const allPhotosCount = items.reduce(
    (sum, { album }) => sum + (album.assetCount ?? 0),
    0
  );

  return (
    <View style={[styles.container, { paddingTop: topInset }]}>
      <Text style={styles.title}>Choose a Folder</Text>
      <FlatList
        data={items}
        keyExtractor={({ album }) => album.id}
        ListHeaderComponent={
          <TouchableOpacity
            style={styles.row}
            onPress={() => onSelect(undefined)}
          >
            <View style={styles.thumb}>
              <Text style={styles.thumbIcon}>🖼</Text>
            </View>
            <View style={styles.rowContent}>
              <Text style={styles.albumTitle}>All Photos</Text>
              <Text style={styles.albumCount}>{allPhotosCount}</Text>
            </View>
          </TouchableOpacity>
        }
        renderItem={({ item: { album, thumbUri } }) => (
          <TouchableOpacity
            style={styles.row}
            onPress={() => onSelect(album.id)}
          >
            <View style={styles.thumb}>
              {thumbUri ? (
                <Image
                  source={{ uri: thumbUri }}
                  style={styles.thumbImage}
                  contentFit="cover"
                />
              ) : (
                <Text style={styles.thumbIcon}>📁</Text>
              )}
            </View>
            <View style={styles.rowContent}>
              <Text style={styles.albumTitle} numberOfLines={1}>
                {album.title}
              </Text>
              {album.assetCount != null && (
                <Text style={styles.albumCount}>{album.assetCount}</Text>
              )}
            </View>
          </TouchableOpacity>
        )}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        contentContainerStyle={{ paddingBottom: bottomInset + 16 }}
      />
    </View>
  );
}

const THUMB_SIZE = 56;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#111',
  },
  center: {
    flex: 1,
    backgroundColor: '#111',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '700',
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  loadingText: {
    color: '#aaa',
    fontSize: 15,
    marginTop: 12,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    gap: 14,
  },
  thumb: {
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: 10,
    backgroundColor: '#2a2a2a',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  thumbImage: {
    width: THUMB_SIZE,
    height: THUMB_SIZE,
  },
  thumbIcon: {
    fontSize: 24,
  },
  rowContent: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  albumTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '500',
    flex: 1,
    marginRight: 8,
  },
  albumCount: {
    color: '#888',
    fontSize: 14,
  },
  separator: {
    height: 1,
    backgroundColor: '#222',
    marginLeft: 20 + THUMB_SIZE + 14,
  },
});
