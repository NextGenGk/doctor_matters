import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  cancelAnimation,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  withSpring,
} from 'react-native-reanimated';
import { Check, ChevronRight } from 'lucide-react-native';
import { COLORS, FONTS } from '@/constants/theme';

const KNOB_SIZE = 46;
const TRACK_PADDING = 4;
const SPRING_CONFIG = {
  damping: 30,
  stiffness: 360,
  mass: 0.55,
  overshootClamping: true,
};
const COMPLETE_RATIO = 0.7;
const FLING_VELOCITY = 650;
const MAX_OVERSTRETCH = 8;

interface SwipeActionProps {
  onConfirm: () => void | Promise<unknown>;
  isPending?: boolean;
  label?: string;
  completeLabel?: string;
}

export function SwipeAction({
  onConfirm,
  isPending = false,
  label = 'Swipe right to confirm',
  completeLabel = 'Booking Confirmed',
}: SwipeActionProps) {
  const [containerWidth, setContainerWidth] = useState(0);
  const [isComplete, setIsComplete] = useState(false);
  const translateX = useSharedValue(0);
  const startX = useSharedValue(0);
  const arrowProgress = useSharedValue(0);
  const threshold = Math.max(containerWidth - KNOB_SIZE - TRACK_PADDING * 2, 0);

  useEffect(() => {
    if (isComplete || isPending) {
      arrowProgress.value = 0;
      return;
    }
    arrowProgress.value = withRepeat(
      withTiming(1, { duration: 1300, easing: Easing.inOut(Easing.sin) }),
      -1,
      true,
    );
  }, [arrowProgress, isComplete, isPending]);

  const handleComplete = () => {
    if (isComplete) return;
    setIsComplete(true);
    setTimeout(async () => {
      try {
        await onConfirm();
      } catch {
        setIsComplete(false);
        translateX.value = withSpring(0, SPRING_CONFIG);
      }
    }, 320);
  };

  const panGesture = Gesture.Pan()
    .enabled(!isPending && !isComplete && threshold > 0)
    .activeOffsetX(3)
    .failOffsetY([-14, 14])
    .shouldCancelWhenOutside(false)
    .onBegin(() => {
      cancelAnimation(translateX);
      startX.value = translateX.value;
    })
    .onUpdate((event) => {
      const next = startX.value + event.translationX;
      if (next <= 0) {
        translateX.value = 0;
      } else if (next > threshold) {
        // Gentle rubber-band past the end so the drag never hits a hard wall.
        const overshoot = Math.min((next - threshold) * 0.12, MAX_OVERSTRETCH);
        translateX.value = threshold + overshoot;
      } else {
        translateX.value = next;
      }
    })
    .onEnd((event) => {
      const endX = startX.value + event.translationX;
      const reachedEnd = endX >= threshold - 1;
      const hasFling =
        event.velocityX > FLING_VELOCITY && endX > threshold * 0.3;
      if (
        threshold > 0 &&
        (reachedEnd || endX >= threshold * COMPLETE_RATIO || hasFling)
      ) {
        // Glide to the end first, then flip to the completed state once the
        // knob has actually arrived — avoids the abrupt jump at release.
        translateX.value = withSpring(
          threshold,
          { ...SPRING_CONFIG, velocity: event.velocityX },
          (finished) => {
            if (finished) runOnJS(handleComplete)();
          }
        );
        return;
      }
      translateX.value = withSpring(0, {
        ...SPRING_CONFIG,
        velocity: event.velocityX,
      });
    });

  const knobStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  const chevronGroupStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: arrowProgress.value * 5 }],
  }));

  const chevron1Style = useAnimatedStyle(() => ({
    opacity: 0.4 + 0.6 * Math.max(0, 1 - Math.abs(arrowProgress.value - 0.15) * 2.2),
  }));

  const chevron2Style = useAnimatedStyle(() => ({
    opacity: 0.4 + 0.6 * Math.max(0, 1 - Math.abs(arrowProgress.value - 0.5) * 2.2),
  }));

  const chevron3Style = useAnimatedStyle(() => ({
    opacity: 0.4 + 0.6 * Math.max(0, 1 - Math.abs(arrowProgress.value - 0.85) * 2.2),
  }));

  return (
    <GestureDetector gesture={panGesture}>
      <View
        collapsable={false}
        style={[styles.container, isComplete && styles.containerComplete]}
        onLayout={(event) => setContainerWidth(event.nativeEvent.layout.width)}
      >
        <View style={[styles.track, isComplete && styles.trackComplete]}>
          {isComplete ? (
            <Check size={16} color={COLORS.white} strokeWidth={2.6} />
          ) : (
            <Animated.View style={[styles.chevronGroup, chevronGroupStyle]}>
              <Animated.View style={chevron1Style}>
                <ChevronRight size={13} color={COLORS.white} strokeWidth={2.5} />
              </Animated.View>
              <Animated.View style={[styles.chevronOverlap, chevron2Style]}>
                <ChevronRight size={13} color={COLORS.white} strokeWidth={2.5} />
              </Animated.View>
              <Animated.View style={[styles.chevronOverlap, chevron3Style]}>
                <ChevronRight size={13} color={COLORS.white} strokeWidth={2.5} />
              </Animated.View>
            </Animated.View>
          )}
          <Text
            style={[styles.trackText, isComplete && styles.trackTextComplete]}
            numberOfLines={1}
          >
            {isComplete ? completeLabel : label}
          </Text>
        </View>

        {!isComplete && (
          <Animated.View
            accessibilityRole="button"
            accessibilityLabel={label}
            style={[styles.knob, knobStyle]}
          >
            {isPending ? (
              <ActivityIndicator size="small" color={COLORS.primary} />
            ) : (
              <Check size={20} color={COLORS.primary} strokeWidth={2.6} />
            )}
          </Animated.View>
        )}
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  container: {
    height: KNOB_SIZE + TRACK_PADDING * 2 + 2,
    borderRadius: 16,
    backgroundColor: '#6F94E0',
    borderWidth: 1,
    borderColor: '#6F94E0',
    marginBottom: 12,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  containerComplete: {
    backgroundColor: '#10B981',
    borderColor: '#059669',
  },
  track: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingLeft: KNOB_SIZE + TRACK_PADDING * 2,
    paddingRight: 14,
  },
  trackComplete: {
    paddingLeft: 18,
    paddingRight: 18,
  },
  chevronGroup: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  chevronOverlap: {
    marginLeft: -6,
  },
  trackText: {
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontWeight: '700',
    fontSize: 10,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    flexShrink: 1,
  },
  trackTextComplete: {
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontWeight: '700',
    fontSize: 14,
    letterSpacing: 0,
    textTransform: 'none',
    textAlign: 'center',
  },
  knob: {
    position: 'absolute',
    left: TRACK_PADDING,
    top: TRACK_PADDING,
    width: KNOB_SIZE,
    height: KNOB_SIZE,
    borderRadius: 12,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#1E293B',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.14,
    shadowRadius: 5,
    elevation: 3,
    zIndex: 2,
  },
});
