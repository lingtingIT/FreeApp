import React from 'react';
import { Image, ImageStyle, StyleProp } from 'react-native';

const DEFAULT_ICON = require('../../assets/icon.png');

const ICONS: Record<string, any> = {
  plus: require('../../assets/plus.png'),
  close: require('../../assets/close.png'),
  trash: require('../../assets/trash.png'),
  pencil: require('../../assets/pencil.png'),
  'chevron-left': require('../../assets/chevron-left.png'),
  'chevron-right': require('../../assets/chevron-right.png'),
  check: require('../../assets/check.png'),
  circle: require('../../assets/circle.png'),
  calendar: require('../../assets/calendar.png'),
  list: require('../../assets/plan.png'),
  'check-square': require('../../assets/today.png'),
  'check-circle': require('../../assets/favicon.png'),
  heart: require('../../assets/heart.png'),
  smile: require('../../assets/smile.png'),
  star: require('../../assets/star.png'),
  spinner: require('../../assets/spinner.png'),
  briefcase: require('../../assets/briefcase.png'),
  book: require('../../assets/book.png'),
  heartbeat: require('../../assets/heartbeat.png'),
  coffee: require('../../assets/coffee.png'),
  gamepad: require('../../assets/gamepad.png'),
};

const NO_TINT = new Set(['calendar', 'list', 'check-square']);
const SIZE_MULTIPLIER: Record<string, number> = {
  check: 1.12,
};

export default function AppIcon({
  name,
  size = 20,
  tintColor,
  style,
}: {
  name: string;
  size?: number;
  tintColor?: string;
  style?: StyleProp<ImageStyle>;
}) {
  const source = ICONS[name] ?? DEFAULT_ICON;
  const applyTint = tintColor && !NO_TINT.has(name);
  const effectiveSize = size * (SIZE_MULTIPLIER[name] ?? 1);
  return (
    <Image
      source={source}
      style={[{ width: effectiveSize, height: effectiveSize, resizeMode: 'contain' }, applyTint ? { tintColor } : null, style]}
    />
  );
}
