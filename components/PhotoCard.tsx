import {
  forwardRef,
  useCallback,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';

import { Image } from 'expo-image';
import * as MediaLibrary from 'expo-media-library';
import { VideoView, useVideoPlayer } from 'expo-video';
import { StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { CARD_HEIGHT, CARD_WIDTH, SWIPE_THRESHOLD } from '../constants/layout';

type Asset = MediaLibrary.Asset;

interface VideoPlayerRef {
  toggle: () => void;
}

const VideoPlayer = forwardRef<VideoPlayerRef, { uri: string }>(
  ({ uri }, ref) => {
    const player = useVideoPlayer({ uri }, p => {
      p.loop = true;
    });
    const [playing, setPlaying] = useState(false);

    const toggle = useCallback(() => {
      if (player.playing) {
        player.pause();
        setPlaying(false);
      } else {
        player.play();
        setPlaying(true);
      }
    }, [player]);

    useImperativeHandle(ref, () => ({ toggle }), [toggle]);

    return (
      <>
        <VideoView
          player={player}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          nativeControls={false}
        />
        {!playing && (
          <View style={styles.playButtonOverlay} pointerEvents="none">
            <View style={styles.playButton}>
              <Text style={styles.playButtonText}>▶</Text>
            </View>
          </View>
        )}
      </>
    );
  }
);

interface Props {
  photo: Asset;
  index: number;
  /** Resolves to false when the asset was not deleted. */
  onSwipeLeft: (photo: Asset, nextIndex: number) => Promise<boolean>;
  onSwipeRight: (nextIndex: number) => void;
}

export interface MediaCardRef {
  swipe: (direction: 'left' | 'right') => void;
}

export const MediaCard = forwardRef<MediaCardRef, Props>(
  ({ photo, index, onSwipeLeft, onSwipeRight }, ref) => {
    const translateX = useSharedValue(0);
    const translateY = useSharedValue(0);
    const isAnimating = useSharedValue(false);
    const videoRef = useRef<VideoPlayerRef>(null);
    const isVideo = photo.mediaType === 'video';

    const deleteOrRestore = useCallback(
      async (nextIndex: number) => {
        const deleted = await onSwipeLeft(photo, nextIndex);
        if (deleted) return;
        // Still on the device: bring the card back so the user can decide again
        translateX.value = withSpring(0);
        translateY.value = withSpring(0);
        isAnimating.value = false;
      },
      [photo, onSwipeLeft, isAnimating, translateX, translateY]
    );

    const animateOff = useCallback(
      (direction: 'left' | 'right') => {
        if (isAnimating.value) return;
        isAnimating.value = true;
        const targetX = direction === 'left' ? -CARD_WIDTH * 2 : CARD_WIDTH * 2;
        const nextIndex = index + 1;
        translateX.value = withTiming(targetX, { duration: 250 }, () => {
          if (direction === 'left') {
            scheduleOnRN(deleteOrRestore, nextIndex);
          } else {
            scheduleOnRN(onSwipeRight, nextIndex);
          }
        });
      },
      [index, deleteOrRestore, onSwipeRight, isAnimating, translateX]
    );

    useImperativeHandle(ref, () => ({ swipe: animateOff }), [animateOff]);

    const toggleVideo = useCallback(() => {
      videoRef.current?.toggle();
    }, []);

    const tapGesture = Gesture.Tap().onEnd(() => {
      scheduleOnRN(toggleVideo);
    });

    const panGesture = Gesture.Pan()
      .onUpdate(e => {
        if (!isAnimating.value) {
          translateX.value = e.translationX;
          translateY.value = e.translationY * 0.2;
        }
      })
      .onEnd(() => {
        if (isAnimating.value) return;
        if (translateX.value < -SWIPE_THRESHOLD) {
          scheduleOnRN(animateOff, 'left');
        } else if (translateX.value > SWIPE_THRESHOLD) {
          scheduleOnRN(animateOff, 'right');
        } else {
          translateX.value = withSpring(0);
          translateY.value = withSpring(0);
        }
      });

    const cardStyle = useAnimatedStyle(() => {
      const rotate = interpolate(
        translateX.value,
        [-200, 200],
        [-15, 15],
        Extrapolation.CLAMP
      );
      return {
        transform: [
          { translateX: translateX.value },
          { translateY: translateY.value },
          { rotate: `${rotate}deg` },
        ],
      };
    });

    const deleteOverlayStyle = useAnimatedStyle(() => ({
      opacity: interpolate(
        translateX.value,
        [-SWIPE_THRESHOLD, 0],
        [1, 0],
        Extrapolation.CLAMP
      ),
    }));

    const keepOverlayStyle = useAnimatedStyle(() => ({
      opacity: interpolate(
        translateX.value,
        [0, SWIPE_THRESHOLD],
        [0, 1],
        Extrapolation.CLAMP
      ),
    }));

    const gesture = isVideo ? Gesture.Race(tapGesture, panGesture) : panGesture;

    return (
      <GestureDetector gesture={gesture}>
        <Animated.View style={[styles.card, cardStyle]}>
          {isVideo ? (
            <VideoPlayer ref={videoRef} uri={photo.uri} />
          ) : (
            <Image
              source={{ uri: photo.uri }}
              style={styles.image}
              contentFit="cover"
              transition={100}
            />
          )}
          <Animated.View
            style={[styles.overlay, styles.deleteOverlay, deleteOverlayStyle]}
          >
            <Text style={styles.overlayText}>DELETE</Text>
          </Animated.View>
          <Animated.View
            style={[styles.overlay, styles.keepOverlay, keepOverlayStyle]}
          >
            <Text style={styles.overlayText}>KEEP</Text>
          </Animated.View>
        </Animated.View>
      </GestureDetector>
    );
  }
);

const styles = StyleSheet.create({
  card: {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#222',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 8,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteOverlay: {
    backgroundColor: 'rgba(220, 38, 38, 0.55)',
  },
  keepOverlay: {
    backgroundColor: 'rgba(22, 163, 74, 0.55)',
  },
  overlayText: {
    color: '#fff',
    fontSize: 42,
    fontWeight: '900',
    letterSpacing: 4,
  },
  playButtonOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playButton: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playButtonText: {
    color: '#fff',
    fontSize: 30,
    marginLeft: 4,
  },
});
