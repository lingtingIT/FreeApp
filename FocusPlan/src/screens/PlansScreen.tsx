import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, StyleSheet, TouchableOpacity, View, useWindowDimensions, FlatList, Text as RNText } from 'react-native';
import { Text, Button } from '@rneui/themed';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DatabaseManager } from '../services/DatabaseManager';
import { Plan, RootStackParamList } from '../models/types';
import { theme } from '../constants/theme';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import CuteHeader from '../components/CuteHeader';
import AppIcon from '../components/AppIcon';
import FloatingActionButton from '../components/FloatingActionButton';
import ConfirmModal from '../components/ConfirmModal';
import { CATEGORY_PRESETS } from '../constants/categories';

type PlansScreenNavigationProp = NativeStackNavigationProp<RootStackParamList, 'Main'>;

function SwipeablePlanRow({
  item,
  openRowId,
  setOpenRowId,
  closeRowRef,
  onRequestDelete,
  onNavigate,
}: {
  item: Plan;
  openRowId: string | null;
  setOpenRowId: React.Dispatch<React.SetStateAction<string | null>>;
  closeRowRef: React.MutableRefObject<Record<string, () => void>>;
  onRequestDelete: (id: string) => void;
  onNavigate: (id: string) => void;
}) {
  const ACTION_W = 88;
  const x = useRef(new Animated.Value(0)).current;
  const currentX = useRef(0);
  const opened = useRef(false);
  const dragStartX = useRef(0);

  useEffect(() => {
    const sub = x.addListener(v => {
      currentX.current = v.value;
    });
    return () => x.removeListener(sub);
  }, [x]);

  const open = useCallback(() => {
    opened.current = true;
    setOpenRowId(item.id);
    Animated.timing(x, { toValue: -ACTION_W, duration: 160, useNativeDriver: true }).start();
  }, [item.id, setOpenRowId, x]);

  const close = useCallback(() => {
    opened.current = false;
    setOpenRowId(prev => (prev === item.id ? null : prev));
    Animated.timing(x, { toValue: 0, duration: 160, useNativeDriver: true }).start();
  }, [item.id, setOpenRowId, x]);

  useEffect(() => {
    closeRowRef.current[item.id] = close;
    return () => {
      delete closeRowRef.current[item.id];
    };
  }, [close, closeRowRef, item.id]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_evt, g) => Math.abs(g.dx) > 8 && Math.abs(g.dy) < 10,
        onPanResponderGrant: () => {
          if (openRowId && openRowId !== item.id) {
            closeRowRef.current[openRowId]?.();
          }
          dragStartX.current = opened.current ? -ACTION_W : 0;
        },
        onPanResponderMove: (_evt, g) => {
          const next = Math.max(-ACTION_W, Math.min(0, dragStartX.current + g.dx));
          x.setValue(next);
        },
        onPanResponderRelease: (_evt, g) => {
          const ratio = Math.abs(currentX.current) / ACTION_W;
          const shouldOpen = g.vx < -0.22 || ratio >= 0.25;
          if (shouldOpen) open();
          else close();
        },
        onPanResponderTerminate: () => {
          const ratio = Math.abs(currentX.current) / ACTION_W;
          if (ratio >= 0.25) open();
          else close();
        },
      }),
    [close, closeRowRef, item.id, open, openRowId, x]
  );

  return (
    <View style={styles.swipeOuter}>
      <TouchableOpacity
        style={styles.deleteAction}
        activeOpacity={0.86}
        onPress={() => {
          close();
          onRequestDelete(item.id);
        }}
      >
        <RNText style={styles.deleteActionText}>删除</RNText>
      </TouchableOpacity>
      <Animated.View style={[styles.card, { transform: [{ translateX: x }] }]} {...panResponder.panHandlers}>
        <View style={styles.cardContent}>
          <TouchableOpacity
            style={styles.tapArea}
            activeOpacity={0.86}
            onPress={() => {
              if (openRowId) {
                closeRowRef.current[openRowId]?.();
                return;
              }
              onNavigate(item.id);
            }}
          >
            <View
              style={[
                styles.iconContainer,
                { backgroundColor: CATEGORY_PRESETS.find(c => c.name === item.category)?.bg ?? theme.colors.pastelBlue },
              ]}
            >
              <AppIcon name={item.icon} size={22} />
            </View>
            <View style={styles.infoContainer}>
              <Text style={styles.title} numberOfLines={1}>
                {item.title}
              </Text>
              <Text style={styles.subtitle} numberOfLines={1}>
                {item.repeat_type === 'once'
                  ? '单次'
                  : item.repeat_type === 'daily'
                    ? '每天'
                    : item.repeat_type === 'weekly'
                      ? '每周'
                      : item.repeat_type === 'monthly'
                        ? '每月'
                        : '自定义'}{' '}
                ·{' '}
                {item.priority === 'high' ? '高优先级' : item.priority === 'medium' ? '中优先级' : item.priority === 'low' ? '低优先级' : '普通'}
              </Text>
            </View>
            <AppIcon name="chevron-right" size={16} tintColor={theme.colors.textLight} />
          </TouchableOpacity>
        </View>
      </Animated.View>
    </View>
  );
}

export default function PlansScreen({ navigation }: { navigation: PlansScreenNavigationProp }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const sidePad = useMemo(() => (width < 360 ? theme.spacing.s : theme.spacing.m), [width]);

  const [plans, setPlans] = useState<Plan[]>([]);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [errorVisible, setErrorVisible] = useState(false);
  const lastDeleteIdRef = useRef<string | null>(null);
  const [openRowId, setOpenRowId] = useState<string | null>(null);
  const closeRowRef = useRef<Record<string, () => void>>({});

  const loadPlans = async () => {
    const data = await DatabaseManager.getPlans();
    setPlans(data);
  };

  useFocusEffect(
    useCallback(() => {
      loadPlans();
      return () => {
        setOpenRowId(null);
        Object.values(closeRowRef.current).forEach(fn => fn());
      };
    }, [])
  );

  const requestDelete = (id: string) => {
    lastDeleteIdRef.current = id;
    setDeleteId(id);
  };

  const performDelete = async () => {
    if (!deleteId || deleting) return;
    setDeleting(true);
    try {
      await DatabaseManager.deletePlan(deleteId);
      const still = await DatabaseManager.getPlan(deleteId);
      if (still) {
        throw new Error('delete failed');
      }
      await loadPlans();
      setDeleteId(null);
    } catch {
      setDeleteId(null);
      setErrorVisible(true);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <View style={styles.container}>
      <CuteHeader title="计划" subtitle="把要做的事变成可爱的清单" rightIcon="plus" onRightPress={() => navigation.navigate('CreatePlan')} />
      <ConfirmModal
        visible={!!deleteId}
        title="删除计划"
        message="确定要删除这个计划吗？相关任务也会一起删除。"
        cancelText="取消"
        confirmText={deleting ? '删除中…' : '删除'}
        destructive
        onCancel={() => (deleting ? null : setDeleteId(null))}
        onConfirm={performDelete}
      />
      <ConfirmModal
        visible={errorVisible}
        title="删除失败"
        message="删除没有成功生效，请重试一次。"
        cancelText="知道了"
        confirmText="重试"
        onCancel={() => setErrorVisible(false)}
        onConfirm={() => {
          setErrorVisible(false);
          if (lastDeleteIdRef.current) setDeleteId(lastDeleteIdRef.current);
        }}
      />
      <FlatList
        data={plans}
        renderItem={({ item }) => (
          <SwipeablePlanRow
            item={item}
            openRowId={openRowId}
            setOpenRowId={setOpenRowId}
            closeRowRef={closeRowRef}
            onRequestDelete={requestDelete}
            onNavigate={(id) => navigation.navigate('EditPlan', { planId: id })}
          />
        )}
        keyExtractor={item => item.id}
        onTouchStart={() => {
          if (openRowId) closeRowRef.current[openRowId]?.();
        }}
        onScrollBeginDrag={() => {
          if (openRowId) closeRowRef.current[openRowId]?.();
        }}
        contentContainerStyle={[styles.list, { paddingHorizontal: sidePad, paddingBottom: insets.bottom + theme.spacing.xl }]}
        ListEmptyComponent={
          <View style={styles.emptyWrap}>
            <AppIcon name="heart" size={56} tintColor={theme.colors.pastelRed} />
            <Text style={styles.emptyTitle}>还没有计划</Text>
            <Text style={styles.emptyText}>先建一个小目标，今天就会更有掌控感~</Text>
            <Button
              title="新建计划"
              onPress={() => navigation.navigate('CreatePlan')}
              buttonStyle={styles.primaryButton}
              titleStyle={{ fontWeight: 'bold' }}
            />
          </View>
        }
      />
      <FloatingActionButton iconName="plus" onPress={() => navigation.navigate('CreatePlan')} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  list: {
    paddingTop: theme.spacing.s,
  },
  swipeOuter: {
    position: 'relative',
    marginBottom: theme.spacing.m,
    borderRadius: theme.borderRadius.s,
    overflow: 'hidden',
    backgroundColor: theme.colors.white,
    ...theme.shadows.soft,
  },
  deleteAction: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: 88,
    borderRadius: theme.borderRadius.s,
    backgroundColor: theme.colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteActionText: {
    color: theme.colors.white,
    fontWeight: '900',
    fontSize: 14,
  },
  card: {
    borderRadius: theme.borderRadius.s,
    padding: 12,
    margin: 0,
    borderWidth: 0,
    backgroundColor: theme.colors.white,
  },
  cardContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  tapArea: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  infoContainer: {
    flex: 1,
    marginLeft: 12,
  },
  title: {
    fontSize: 16,
    fontWeight: 'bold',
    color: theme.colors.text,
  },
  subtitle: {
    fontSize: 14,
    color: theme.colors.textLight,
    marginTop: 4,
  },
  emptyWrap: {
    alignItems: 'center',
    marginTop: theme.spacing.xl,
    paddingHorizontal: theme.spacing.m,
  },
  emptyTitle: {
    marginTop: theme.spacing.m,
    fontSize: 18,
    fontWeight: '800',
    color: theme.colors.text,
  },
  emptyText: {
    marginTop: theme.spacing.s,
    marginBottom: theme.spacing.m,
    color: theme.colors.textLight,
    textAlign: 'center',
    lineHeight: 18,
  },
  primaryButton: {
    backgroundColor: theme.colors.primary,
    borderRadius: theme.borderRadius.m,
    paddingHorizontal: theme.spacing.l,
  },
});
