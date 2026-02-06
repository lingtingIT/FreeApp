import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { Animated, PanResponder, View, StyleSheet, FlatList, RefreshControl, TouchableOpacity, useWindowDimensions, Text as RNText } from 'react-native';
import { Text, Button, ButtonGroup } from '@rneui/themed';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DatabaseManager } from '../services/DatabaseManager';
import { TaskGenerator } from '../services/TaskGenerator';
import { WidgetService } from '../services/WidgetService';
import { Task, Plan, RootStackParamList } from '../models/types';
import { format } from 'date-fns';
import { zhCN } from 'date-fns/locale';
import { theme } from '../constants/theme';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import CuteHeader from '../components/CuteHeader';
import AppIcon from '../components/AppIcon';

type HomeScreenNavigationProp = NativeStackNavigationProp<RootStackParamList, 'Main'>;

function SwipeableTaskRow({
  item,
  openRowId,
  setOpenRowId,
  closeRowRef,
  expandedId,
  setExpandedId,
  onAction,
  dragEnabled,
  index,
  count,
  draggingId,
  setDraggingId,
  onReorder,
}: {
  item: Task & { plan: Plan };
  openRowId: string | null;
  setOpenRowId: React.Dispatch<React.SetStateAction<string | null>>;
  closeRowRef: React.MutableRefObject<Record<string, () => void>>;
  expandedId: string | null;
  setExpandedId: React.Dispatch<React.SetStateAction<string | null>>;
  onAction: (task: Task, nextStatus: 'pending' | 'completed') => void;
  dragEnabled: boolean;
  index: number;
  count: number;
  draggingId: string | null;
  setDraggingId: React.Dispatch<React.SetStateAction<string | null>>;
  onReorder: (fromIndex: number, toIndex: number) => void;
}) {
  const ACTION_W = 92;
  const x = useRef(new Animated.Value(0)).current;
  const y = useRef(new Animated.Value(0)).current;
  const currentX = useRef(0);
  const opened = useRef(false);
  const dragStartX = useRef(0);
  const startIndexRef = useRef(index);
  const [dragging, setDragging] = useState(false);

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

  const dragPanResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => dragging,
        onMoveShouldSetPanResponder: () => dragging,
        onPanResponderMove: (_evt, g) => {
          const ROW_H = 78;
          const nextY = Math.max(-(index * ROW_H), Math.min((count - 1 - index) * ROW_H, g.dy));
          y.setValue(nextY);
        },
        onPanResponderRelease: (_evt, g) => {
          const ROW_H = 78;
          const moved = Math.round(g.dy / ROW_H);
          const toIndex = Math.max(0, Math.min(count - 1, startIndexRef.current + moved));
          Animated.timing(y, { toValue: 0, duration: 160, useNativeDriver: true }).start(() => {
            setDragging(false);
            setDraggingId(prev => (prev === item.id ? null : prev));
            if (toIndex !== startIndexRef.current) {
              onReorder(startIndexRef.current, toIndex);
            }
          });
        },
        onPanResponderTerminate: () => {
          Animated.timing(y, { toValue: 0, duration: 160, useNativeDriver: true }).start(() => {
            setDragging(false);
            setDraggingId(prev => (prev === item.id ? null : prev));
          });
        },
      }),
    [count, dragging, index, item.id, onReorder, setDraggingId, y]
  );

  const nextStatus: 'pending' | 'completed' = item.status === 'pending' ? 'completed' : 'pending';
  const actionLabel = item.status === 'pending' ? '完成' : '重新打开';
  const actionBg = item.status === 'pending' ? theme.colors.pastelGreen : theme.colors.pastelBlue;
  const actionText = theme.colors.text;

  const expanded = expandedId === item.id;
  const details = (item.plan.details ?? '').trim();
  const hasDetails = !!details;
  const swipeDisabled = draggingId !== null;
  const priorityLabel = item.plan.priority === 'high' ? '高' : item.plan.priority === 'medium' ? '中' : '低';
  const priorityBg = getPriorityColor(item.plan.priority);

  return (
    <View style={styles.swipeOuter}>
      <TouchableOpacity
        style={[styles.actionBtn, { width: ACTION_W, backgroundColor: actionBg }]}
        activeOpacity={0.86}
        onPress={() => {
          close();
          onAction(item, nextStatus);
        }}
      >
        <RNText style={[styles.actionText, { color: actionText }]}>{actionLabel}</RNText>
      </TouchableOpacity>
      <Animated.View
        style={[styles.card, dragging ? styles.cardDragging : null, { transform: [{ translateX: x }, { translateY: y }] }]}
        {...(swipeDisabled ? {} : panResponder.panHandlers)}
      >
        <TouchableOpacity
          style={styles.taskRow}
          activeOpacity={0.92}
          onPress={() => {
            if (draggingId === item.id || dragging) return;
            if (openRowId) {
              closeRowRef.current[openRowId]?.();
              return;
            }
            if (hasDetails) {
              setExpandedId(prev => (prev === item.id ? null : item.id));
            }
          }}
          onLongPress={() => {
            if (!dragEnabled || expanded) return;
            if (draggingId && draggingId !== item.id) return;
            startIndexRef.current = index;
            setDraggingId(item.id);
            setDragging(true);
          }}
          delayLongPress={200}
          {...(dragEnabled && !expanded ? dragPanResponder.panHandlers : {})}
        >
          <View style={styles.taskInfo}>
            <Text style={[styles.taskTitle, item.status === 'completed' && styles.completedText]} numberOfLines={1}>
              {item.plan.title}
            </Text>
            <View style={styles.tagContainer}>
              <AppIcon name={item.plan.icon} size={14} style={{ marginRight: 4 }} />
              <Text style={styles.category} numberOfLines={1}>
                {item.plan.category}
              </Text>
            </View>
            {hasDetails && expanded ? (
              <View style={styles.detailWrap}>
                <Text style={styles.detailText}>
                  <Text style={styles.detailLabel}>描述：</Text>
                  {details}
                </Text>
              </View>
            ) : null}
          </View>
          <View style={styles.rightInfo}>
            {hasDetails && !expanded ? (
              <Text style={styles.detailPreview} numberOfLines={1}>
                {details}
              </Text>
            ) : null}
            <View style={[styles.priorityTag, { backgroundColor: priorityBg }]}>
              <Text style={styles.priorityTagText}>{priorityLabel}</Text>
            </View>
          </View>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}

const getPriorityColor = (priority: string) => {
  switch (priority) {
    case 'high': return theme.colors.pastelRed;
    case 'medium': return theme.colors.pastelOrange;
    case 'low': return theme.colors.pastelGreen;
    default: return theme.colors.textLight;
  }
};

export default function HomeScreen({ navigation }: { navigation: HomeScreenNavigationProp }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const sidePad = useMemo(() => (width < 360 ? theme.spacing.s : theme.spacing.m), [width]);
  const todayKey = format(new Date(), 'yyyy-MM-dd');
  const [tasks, setTasks] = useState<(Task & { plan: Plan })[]>([]);
  const [loading, setLoading] = useState(false);
  const [tabIndex, setTabIndex] = useState(0);
  const [openRowId, setOpenRowId] = useState<string | null>(null);
  const closeRowRef = useRef<Record<string, () => void>>({});
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [taskOrderIds, setTaskOrderIds] = useState<string[]>([]);
  const [draggingId, setDraggingId] = useState<string | null>(null);

  const loadTasks = async () => {
    setLoading(true);
    await TaskGenerator.generateDailyTasks();
    const data = await DatabaseManager.getTasksByDate(todayKey);
    const order = await DatabaseManager.getTaskOrderForDate(todayKey);
    setTasks(data);
    setTaskOrderIds(order);
    setLoading(false);
    WidgetService.updateWidgetData();
  };

  useFocusEffect(
    useCallback(() => {
      loadTasks();
    }, [])
  );

  const setTaskStatus = async (task: Task, status: 'pending' | 'completed') => {
    await DatabaseManager.updateTaskStatus(task.id, status);
    await loadTasks();
  };

  const orderedPending = useMemo(() => {
    const base = tasks.filter(t => t.status === 'pending');
    if (!base.length) return base;
    const baseIndex = new Map(base.map((t, idx) => [t.id, idx]));
    if (!taskOrderIds.length) return base;
    const orderIndex = new Map(taskOrderIds.map((id, idx) => [id, idx]));
    return [...base].sort((a, b) => {
      const ai = orderIndex.get(a.id);
      const bi = orderIndex.get(b.id);
      if (ai === undefined && bi === undefined) return (baseIndex.get(a.id) ?? 0) - (baseIndex.get(b.id) ?? 0);
      if (ai === undefined) return 1;
      if (bi === undefined) return -1;
      return ai - bi;
    });
  }, [taskOrderIds, tasks]);

  const visibleTasks = useMemo(() => {
    return tabIndex === 0 ? orderedPending : tasks.filter(t => t.status === 'completed');
  }, [orderedPending, tabIndex, tasks]);

  const reorderPending = useCallback(
    async (fromIndex: number, toIndex: number) => {
      if (fromIndex === toIndex) return;
      const ids = orderedPending.map(t => t.id);
      const [moved] = ids.splice(fromIndex, 1);
      ids.splice(toIndex, 0, moved);
      setTaskOrderIds(ids);
      await DatabaseManager.setTaskOrderForDate(todayKey, ids);
    },
    [orderedPending, todayKey]
  );

  return (
    <View style={styles.container}>
      <CuteHeader
        title="今日"
        subtitle={`${format(new Date(), 'M月d日')}  ·  ${format(new Date(), 'EEEE', { locale: zhCN })}`}
        rightIcon="plus"
        onRightPress={() => navigation.navigate('CreatePlan')}
      />
      <FlatList
        data={visibleTasks}
        renderItem={({ item, index }) => (
          <SwipeableTaskRow
            item={item}
            openRowId={openRowId}
            setOpenRowId={setOpenRowId}
            closeRowRef={closeRowRef}
            expandedId={expandedId}
            setExpandedId={setExpandedId}
            onAction={setTaskStatus}
            dragEnabled={tabIndex === 0}
            index={index}
            count={visibleTasks.length}
            draggingId={draggingId}
            setDraggingId={setDraggingId}
            onReorder={reorderPending}
          />
        )}
        keyExtractor={item => item.id}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadTasks} />}
        onTouchStart={() => {
          if (openRowId) closeRowRef.current[openRowId]?.();
        }}
        onScrollBeginDrag={() => {
          if (openRowId) closeRowRef.current[openRowId]?.();
        }}
        contentContainerStyle={[styles.listContent, { paddingHorizontal: sidePad, paddingBottom: insets.bottom + theme.spacing.xl }]}
        ListHeaderComponent={
          <View style={styles.switchWrap}>
            <ButtonGroup
              buttons={['待办', '已完成']}
              selectedIndex={tabIndex}
              onPress={setTabIndex}
              containerStyle={styles.switchGroup}
              buttonStyle={styles.switchButton}
              textStyle={styles.switchText}
              selectedButtonStyle={styles.switchSelected}
              selectedTextStyle={styles.switchSelectedText}
            />
          </View>
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <AppIcon
              name={tabIndex === 0 ? 'smile' : 'star'}
              size={56}
              style={{ marginBottom: 14 }}
            />
            <Text style={styles.emptyText}>{tabIndex === 0 ? '今天没有待办任务哦，真棒~' : '今天还没有完成记录~'}</Text>
            {tabIndex === 0 ? (
              <Button
                title="去创建计划"
                onPress={() => navigation.navigate('CreatePlan')}
                buttonStyle={styles.createButton}
                titleStyle={{ fontWeight: 'bold' }}
              />
            ) : null}
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  listContent: {
    paddingTop: theme.spacing.s,
  },
  switchWrap: {
    marginBottom: theme.spacing.s,
  },
  switchGroup: {
    borderRadius: theme.borderRadius.round,
    borderWidth: 1,
    borderColor: theme.colors.border,
    overflow: 'hidden',
    backgroundColor: theme.colors.white,
  },
  switchButton: {
    backgroundColor: theme.colors.white,
    borderWidth: 0,
  },
  switchText: {
    fontSize: 13,
    fontWeight: '900',
    color: theme.colors.textLight,
  },
  switchSelected: {
    backgroundColor: theme.colors.pastelGreen,
  },
  switchSelectedText: {
    color: theme.colors.text,
  },
  swipeOuter: {
    position: 'relative',
    marginBottom: theme.spacing.m,
  },
  actionBtn: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    borderRadius: theme.borderRadius.l,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionText: {
    fontWeight: '900',
    fontSize: 14,
  },
  card: {
    borderRadius: theme.borderRadius.s,
    backgroundColor: theme.colors.white,
    borderWidth: 0,
    ...theme.shadows.soft,
  },
  cardDragging: {
    zIndex: 10,
  },
  taskRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  taskInfo: {
    flex: 1,
  },
  taskTitle: {
    fontSize: 16,
    color: theme.colors.text,
    fontWeight: '800',
  },
  completedText: {
    color: theme.colors.textLight,
    opacity: 0.75,
  },
  tagContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
  },
  category: {
    fontSize: 12,
    color: theme.colors.textLight,
  },
  rightInfo: {
    marginLeft: theme.spacing.s,
    alignItems: 'flex-end',
    justifyContent: 'flex-start',
    minHeight: 22,
  },
  detailPreview: {
    maxWidth: 140,
    fontSize: 12,
    lineHeight: 16,
    color: theme.colors.textLight,
    marginBottom: 6,
  },
  detailWrap: {
    marginTop: 10,
  },
  detailText: {
    fontSize: 12,
    lineHeight: 18,
    color: theme.colors.textLight,
  },
  detailLabel: {
    color: theme.colors.text,
    fontWeight: '600',
  },
  priorityTag: {
    marginTop: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
  },
  priorityTagText: {
    fontSize: 12,
    fontWeight: '900',
    color: theme.colors.text,
  },
  emptyContainer: {
    alignItems: 'center',
    marginTop: theme.spacing.xl,
    paddingHorizontal: theme.spacing.m,
  },
  emptyText: {
    color: theme.colors.textLight,
    marginBottom: theme.spacing.m,
    textAlign: 'center',
  },
  createButton: {
    backgroundColor: theme.colors.primary,
    borderRadius: theme.borderRadius.m,
    paddingHorizontal: theme.spacing.l,
  },
});
