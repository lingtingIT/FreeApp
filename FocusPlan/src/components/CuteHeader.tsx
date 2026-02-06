import React, { useMemo } from 'react';
import { View, StyleSheet, TouchableOpacity, useWindowDimensions } from 'react-native';
import { Text } from '@rneui/themed';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme } from '../constants/theme';
import AppIcon from './AppIcon';

type Props = {
  title: string;
  subtitle?: string;
  rightIcon?: string;
  onRightPress?: () => void;
};

export default function CuteHeader({ title, subtitle, rightIcon, onRightPress }: Props) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const compact = width < 360;
  const sizes = useMemo(() => {
    return {
      title: compact ? 22 : 24,
      subtitle: compact ? 12 : 13,
      topPad: Math.max(theme.spacing.s, insets.top) + (compact ? theme.spacing.s : theme.spacing.m),
    };
  }, [compact, insets.top]);

  return (
    <View style={[styles.container, { paddingTop: sizes.topPad }]}>
      <View style={[styles.blob, styles.blob1]} />
      <View style={[styles.blob, styles.blob2]} />
      <View style={[styles.blob, styles.blob3]} />
      <View style={[styles.sparkle, styles.sparkle1]} />
      <View style={[styles.sparkle, styles.sparkle2]} />
      <View style={styles.row}>
        <View style={styles.titleWrap}>
          <Text style={[styles.title, { fontSize: sizes.title }]}>{title}</Text>
          {subtitle ? <Text style={[styles.subtitle, { fontSize: sizes.subtitle }]}>{subtitle}</Text> : null}
        </View>
        {rightIcon ? (
          <View style={styles.right}>
            <TouchableOpacity style={styles.rightButton} activeOpacity={0.85} onPress={onRightPress}>
              <AppIcon name={rightIcon} size={18} tintColor={theme.colors.white} />
            </TouchableOpacity>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: theme.colors.primary,
    paddingHorizontal: theme.spacing.m,
    paddingBottom: theme.spacing.m,
    borderBottomLeftRadius: theme.borderRadius.xl,
    borderBottomRightRadius: theme.borderRadius.xl,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleWrap: {
    flex: 1,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: theme.colors.white,
    letterSpacing: 0.2,
  },
  subtitle: {
    marginTop: 6,
    color: 'rgba(255,255,255,0.85)',
    fontSize: 13,
    fontWeight: '600',
  },
  right: {
    marginLeft: theme.spacing.m,
  },
  rightButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  blob: {
    position: 'absolute',
    borderRadius: 999,
  },
  blob1: {
    width: 160,
    height: 160,
    top: -70,
    left: -30,
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  blob2: {
    width: 130,
    height: 130,
    top: 10,
    right: -50,
    backgroundColor: 'rgba(255,234,167,0.28)',
  },
  blob3: {
    width: 220,
    height: 220,
    bottom: -160,
    right: 20,
    backgroundColor: 'rgba(255,107,107,0.18)',
  },
  sparkle: {
    position: 'absolute',
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: 'rgba(255,255,255,0.55)',
  },
  sparkle1: {
    top: 24,
    left: 140,
  },
  sparkle2: {
    top: 60,
    left: 60,
    opacity: 0.4,
    transform: [{ scale: 0.8 }],
  },
});
