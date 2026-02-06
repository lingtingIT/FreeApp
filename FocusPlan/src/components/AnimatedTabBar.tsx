import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, LayoutChangeEvent, StyleSheet, TouchableOpacity, View } from 'react-native';
import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@rneui/themed';
import { theme } from '../constants/theme';
import AppIcon from './AppIcon';

type LayoutMap = Record<string, { x: number; width: number }>;

function getIconName(routeName: string) {
  if (routeName === 'Today') return 'check-square';
  if (routeName === 'Plans') return 'list';
  if (routeName === 'Calendar') return 'calendar';
  return 'circle';
}

export default function AnimatedTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const [layouts, setLayouts] = useState<LayoutMap>({});

  const activeRoute = state.routes[state.index];
  const activeKey = activeRoute.key;
  const activeLayout = useMemo(() => {
    const l = layouts[activeKey];
    if (!l) return null;
    if (typeof l.x !== 'number') return null;
    return { x: l.x, width: l.width };
  }, [activeKey, layouts]);

  const bubbleX = useRef(new Animated.Value(0)).current;
  const bubbleStretchX = useRef(new Animated.Value(1)).current;
  const bubbleStretchY = useRef(new Animated.Value(1)).current;
  const bubbleXVal = useRef(0);

  useEffect(() => {
    const sub = bubbleX.addListener(v => {
      bubbleXVal.current = v.value;
    });
    return () => bubbleX.removeListener(sub);
  }, [bubbleX]);

  useEffect(() => {
    if (!activeLayout) return;
    const BUBBLE = 46;
    const targetX = activeLayout.x + activeLayout.width / 2 - BUBBLE / 2;
    const dist = Math.abs(targetX - bubbleXVal.current);
    const stretch = Math.min(0.32, dist / 220);
    Animated.parallel([
      Animated.spring(bubbleX, { toValue: targetX, useNativeDriver: true, damping: 14, stiffness: 170, mass: 0.75 }),
      Animated.sequence([
        Animated.timing(bubbleStretchX, { toValue: 1 + stretch, duration: 90, useNativeDriver: true }),
        Animated.spring(bubbleStretchX, { toValue: 1, useNativeDriver: true, damping: 11, stiffness: 220, mass: 0.7 }),
      ]),
      Animated.sequence([
        Animated.timing(bubbleStretchY, { toValue: 1 - stretch * 0.35, duration: 90, useNativeDriver: true }),
        Animated.spring(bubbleStretchY, { toValue: 1, useNativeDriver: true, damping: 11, stiffness: 220, mass: 0.7 }),
      ]),
    ]).start();
  }, [activeLayout, bubbleStretchX, bubbleStretchY, bubbleX]);

  useEffect(() => {
    if (!activeLayout) return;
    const BUBBLE = 46;
    const targetX = activeLayout.x + activeLayout.width / 2 - BUBBLE / 2;
    bubbleX.setValue(targetX);
    bubbleStretchX.setValue(1);
    bubbleStretchY.setValue(1);
  }, []);

  const onItemLayout = (routeKey: string) => (e: LayoutChangeEvent) => {
    const { x, width } = e.nativeEvent.layout;
    setLayouts(prev => {
      const prevVal = prev[routeKey];
      const next = { x, width } as LayoutMap[string];
      if (prevVal && prevVal.x === next.x && prevVal.width === next.width) return prev;
      return { ...prev, [routeKey]: next };
    });
  };

  const containerStyle = useMemo(
    () => [
      styles.container,
      {
        height: 60 + insets.bottom,
        paddingBottom: Math.max(8, insets.bottom),
        paddingTop: 10,
      },
    ],
    [insets.bottom]
  );

  return (
    <View style={containerStyle}>
      {activeLayout ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.bubble,
            {
              transform: [{ translateX: bubbleX }, { scaleX: bubbleStretchX }, { scaleY: bubbleStretchY }],
            },
          ]}
        />
      ) : null}
      {state.routes.map((route, index) => {
        const { options } = descriptors[route.key];
        const label =
          options.tabBarLabel !== undefined
            ? options.tabBarLabel
            : options.title !== undefined
              ? options.title
              : route.name;

        const isFocused = state.index === index;
        const onPress = () => {
          const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!isFocused && !event.defaultPrevented) {
            navigation.navigate(route.name);
          }
        };

        const color = isFocused ? theme.colors.primary : theme.colors.textLight;

        return (
          <TouchableOpacity
            key={route.key}
            onLayout={onItemLayout(route.key)}
            accessibilityRole="button"
            accessibilityState={isFocused ? { selected: true } : {}}
            onPress={onPress}
            activeOpacity={0.86}
            style={styles.item}
          >
            <View style={styles.tabContent}>
              <AppIcon name={getIconName(route.name)} size={20} tintColor={color} />
              <Text style={[styles.label, { color }]} numberOfLines={1}>
                {label as any}
              </Text>
            </View>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: theme.colors.white,
    borderTopWidth: 0,
    position: 'relative',
    paddingHorizontal: 10,
  },
  bubble: {
    position: 'absolute',
    left: 0,
    top: 12,
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: 'rgba(78, 205, 196, 0.18)',
  },
  item: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    height: 48,
    borderRadius: theme.borderRadius.round,
  },
  tabContent: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: theme.borderRadius.round,
  },
  label: {
    marginTop: 1,
    fontSize: 10,
    fontWeight: '800',
  },
});
