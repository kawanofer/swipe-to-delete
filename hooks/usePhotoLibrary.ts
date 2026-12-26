import { useCallback, useEffect, useReducer, useRef } from 'react';

import * as FileSystem from 'expo-file-system/legacy';
import * as MediaLibrary from 'expo-media-library';

const PAGE_SIZE = 30;

type Asset = MediaLibrary.Asset;
type Status = 'idle' | 'loading' | 'ready' | 'done';

type State = {
  status: Status;
  photos: Asset[];
  index: number;
  stats: { deleted: number; kept: number };
};

type Action =
  | { type: 'LOAD_START' }
  | { type: 'LOAD_DONE'; assets: Asset[] }
  | { type: 'ADVANCE'; nextIndex: number; hasMore: boolean }
  | { type: 'APPEND'; assets: Asset[] }
  | { type: 'DELETE' }
  | { type: 'KEEP' };

const initialState: State = {
  status: 'idle',
  photos: [],
  index: 0,
  stats: { deleted: 0, kept: 0 },
};

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'LOAD_START':
      return { ...initialState, status: 'loading' };
    case 'LOAD_DONE':
      return {
        ...state,
        photos: action.assets,
        status: action.assets.length > 0 ? 'ready' : 'done',
      };
    case 'ADVANCE':
      return {
        ...state,
        index: action.nextIndex,
        status: action.hasMore ? state.status : 'done',
      };
    case 'APPEND':
      return { ...state, photos: [...state.photos, ...action.assets] };
    case 'DELETE':
      return {
        ...state,
        stats: { ...state.stats, deleted: state.stats.deleted + 1 },
      };
    case 'KEEP':
      return {
        ...state,
        stats: { ...state.stats, kept: state.stats.kept + 1 },
      };
  }
}

export function useMediaLibrary(
  permissionGranted: boolean,
  minSizeBytes: number,
  albumId?: string
) {
  const [{ status, photos, index, stats }, dispatch] = useReducer(
    reducer,
    initialState
  );
  const endCursorRef = useRef<string | undefined>(undefined);
  const hasNextPageRef = useRef(true);
  const minSizeBytesRef = useRef(minSizeBytes);
  const albumIdRef = useRef(albumId);

  const loadPage = useCallback(async (after?: string) => {
    const opts: MediaLibrary.AssetsOptions = {
      mediaType: ['photo', 'video'],
      first: PAGE_SIZE,
      after,
      sortBy: MediaLibrary.SortBy.creationTime,
    };
    if (albumIdRef.current) {
      opts.album = albumIdRef.current;
    }
    const result = await MediaLibrary.getAssetsAsync(opts);
    endCursorRef.current = result.endCursor;
    hasNextPageRef.current = result.hasNextPage;

    const min = minSizeBytesRef.current;
    if (min <= 0) return result.assets;

    const withSizes = await Promise.all(
      result.assets.map(async asset => {
        try {
          const info = await FileSystem.getInfoAsync(asset.uri);
          const size = info.exists ? info.size : 0;
          return { asset, size };
        } catch {
          return { asset, size: 0 };
        }
      })
    );
    return withSizes
      .filter(({ size }) => size === 0 || size >= min)
      .map(({ asset }) => asset);
  }, []);

  // Load (or reload) when permission is granted or filter changes
  useEffect(() => {
    if (!permissionGranted) return;
    minSizeBytesRef.current = minSizeBytes;
    albumIdRef.current = albumId;
    endCursorRef.current = undefined;
    hasNextPageRef.current = true;
    dispatch({ type: 'LOAD_START' });
    let cancelled = false;
    loadPage().then(assets => {
      if (!cancelled) dispatch({ type: 'LOAD_DONE', assets });
    });
    return () => {
      cancelled = true;
    };
  }, [permissionGranted, minSizeBytes, albumId, loadPage]);

  const advance = useCallback(
    (nextIndex: number) => {
      const hasMore = nextIndex < photos.length;
      dispatch({ type: 'ADVANCE', nextIndex, hasMore });
      if (hasMore && photos.length - nextIndex <= 5 && hasNextPageRef.current) {
        loadPage(endCursorRef.current).then(assets =>
          dispatch({ type: 'APPEND', assets })
        );
      }
    },
    [photos.length, loadPage]
  );

  const handleDelete = useCallback(
    async (photo: Asset, nextIndex: number): Promise<boolean> => {
      try {
        // Rejects when the user declines the system confirmation dialog
        const deleted = await MediaLibrary.deleteAssetsAsync([photo.id]);
        if (!deleted) return false;
      } catch (error) {
        console.warn('Asset was not deleted:', error);
        return false;
      }
      dispatch({ type: 'DELETE' });
      advance(nextIndex);
      return true;
    },
    [advance]
  );

  const handleKeep = useCallback(
    (nextIndex: number) => {
      dispatch({ type: 'KEEP' });
      advance(nextIndex);
    },
    [advance]
  );

  return {
    status,
    currentPhoto: photos[index],
    index,
    stats,
    remaining: photos.length - index,
    handleDelete,
    handleKeep,
  };
}
