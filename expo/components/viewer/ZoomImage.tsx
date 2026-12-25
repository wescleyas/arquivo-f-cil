// One photo of the viewer: pinched to zoom, dragged while zoomed, tapped twice to zoom in and out.
import { Image } from "expo-image";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import {
  GestureDetector,
  useExclusiveGestures,
  usePanGesture,
  usePinchGesture,
  useSimultaneousGestures,
  useTapGesture,
} from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { tempo } from "@/lib/motion";
import { viewerColors } from "@/lib/theme";

type Props = {
  uri: string;
  name: string;
  width: number;
  height: number;
  /** Whether this is the photo on screen; one left behind goes back to its full view. */
  active: boolean;
  onTap: () => void;
  /** Tells the viewer when the photo is zoomed, so a drag moves the photo and not the row of photos. */
  onZoom: (zoomed: boolean) => void;
};

const MAX_ZOOM = 5;
const TAP_ZOOM = 2.5;

export function ZoomImage({ uri, name, width, height, active, onTap, onZoom }: Props) {
  const [failed, setFailed] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const scale = useSharedValue(1);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const startScale = useSharedValue(1);
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);
  const spring = { dampingRatio: 1, duration: tempo.press };

  const report = (value: boolean) => {
    setZoomed(value);
    onZoom(value);
  };

  useEffect(() => {
    if (active) return;
    scale.value = 1;
    x.value = 0;
    y.value = 0;
    setZoomed(false);
  }, [active, scale, x, y]);

  const settle = (next: number) => {
    "worklet";
    const limitX = (width * (next - 1)) / 2;
    const limitY = (height * (next - 1)) / 2;
    scale.value = withSpring(next, spring);
    x.value = withSpring(Math.min(limitX, Math.max(-limitX, x.value)), spring);
    y.value = withSpring(Math.min(limitY, Math.max(-limitY, y.value)), spring);
    scheduleOnRN(report, next > 1);
  };

  const pinch = usePinchGesture({
    onBegin: () => {
      "worklet";
      startScale.value = scale.value;
    },
    onUpdate: (event) => {
      "worklet";
      scale.value = Math.min(MAX_ZOOM, Math.max(0.8, startScale.value * event.scale));
    },
    onDeactivate: () => {
      "worklet";
      settle(scale.value < 1.05 ? 1 : scale.value);
    },
  });

  const pan = usePanGesture({
    enabled: zoomed,
    onBegin: () => {
      "worklet";
      startX.value = x.value;
      startY.value = y.value;
    },
    onUpdate: (event) => {
      "worklet";
      x.value = startX.value + event.translationX;
      y.value = startY.value + event.translationY;
    },
    onDeactivate: () => {
      "worklet";
      settle(scale.value);
    },
  });

  const twice = useTapGesture({
    numberOfTaps: 2,
    maxDelay: 250,
    onActivate: () => {
      "worklet";
      if (scale.value > 1) {
        x.value = 0;
        y.value = 0;
        settle(1);
      } else settle(TAP_ZOOM);
    },
  });

  const once = useTapGesture({
    onActivate: () => {
      "worklet";
      scheduleOnRN(onTap);
    },
  });

  const taps = useExclusiveGestures(twice, once);
  const gesture = useSimultaneousGestures(pinch, pan, taps);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { translateY: y.value }, { scale: scale.value }] }));

  return (
    <GestureDetector gesture={gesture}>
      <View style={{ width, height }} className="items-center justify-center overflow-hidden">
        {failed ? (
          <Text className="px-margin text-center text-[17px]" style={{ color: viewerColors.inkSoft }}>
            Não foi possível mostrar esta imagem. O botão no alto abre o arquivo em outro aplicativo.
          </Text>
        ) : (
          <Animated.View style={[{ width, height }, style]}>
            <Image
              source={{ uri }}
              contentFit="contain"
              accessibilityLabel={name}
              onError={() => setFailed(true)}
              style={{ width, height }}
            />
          </Animated.View>
        )}
      </View>
    </GestureDetector>
  );
}
