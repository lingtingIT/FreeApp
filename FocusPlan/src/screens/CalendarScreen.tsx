import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, StyleSheet, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { Card, Text } from '@rneui/themed';
import { format, startOfMonth, endOfMonth, startOfWeek, endOfWeek, eachDayOfInterval, addMonths, isSameDay, isSameMonth, startOfDay, isBefore } from 'date-fns';
import { zhCN } from 'date-fns/locale';
import CuteHeader from '../components/CuteHeader';
import { theme } from '../constants/theme';
import { DatabaseManager } from '../services/DatabaseManager';
import { TaskGenerator } from '../services/TaskGenerator';
import { Plan, RootStackParamList, Task } from '../models/types';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AppIcon from '../components/AppIcon';
import { useFocusEffect } from '@react-navigation/native';

type TaskWithPlan = Task & { plan: Plan };

type Props = { navigation: NativeStackNavigationProp<RootStackParamList, 'Main'> };

export default function CalendarScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const compact = width < 360;
  const sidePad = compact ? theme.spacing.s : theme.spacing.m;
  const gridGap = compact ? 6 : theme.spacing.s;
  const cellSize = useMemo(() => {
    const padding = sidePad * 2;
    const cardPadding = theme.spacing.m * 2;
    const gaps = gridGap * 6;
    return Math.floor((width - padding - cardPadding - gaps) / 7);
  }, [gridGap, sidePad, width]);

  const [monthAnchor, setMonthAnchor] = useState<Date>(new Date());
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [loading, setLoading] = useState(false);
  const [tasksByDate, setTasksByDate] = useState<Record<string, TaskWithPlan[]>>({});

  const monthLabel = useMemo(() => format(monthAnchor, 'yyyy年M月', { locale: zhCN }), [monthAnchor]);

  const weekLabels = useMemo(() => ['一', '二', '三', '四', '五', '六', '日'], []);

  const grid = useMemo(() => {
    const start = startOfWeek(startOfMonth(monthAnchor), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(monthAnchor), { weekStartsOn: 1 });
    const days = eachDayOfInterval({ start, end });
    return { start, end, days };
  }, [monthAnchor]);

  const selectedKey = useMemo(() => format(selectedDate, 'yyyy-MM-dd'), [selectedDate]);
  const selectedTasks = useMemo(() => tasksByDate[selectedKey] ?? [], [tasksByDate, selectedKey]);

  const loadGrid = useCallback(async () => {
    setLoading(true);
    const startKey = format(grid.start, 'yyyy-MM-dd');
    const endKey = format(grid.end, 'yyyy-MM-dd');
    const today = startOfDay(new Date());
    const genStart = isBefore(grid.start, today) ? today : grid.start;
    if (!isBefore(grid.end, today)) {
      await TaskGenerator.generateTasksForRange(genStart, grid.end);
    }
    const all = await DatabaseManager.getTasksInRange(startKey, endKey);
    const next: Record<string, TaskWithPlan[]> = {};
    for (const t of all) {
      if (!next[t.task_date]) next[t.task_date] = [];
      next[t.task_date].push(t);
    }
    setTasksByDate(next);
    setLoading(false);
  }, [grid.end, grid.start]);

  useEffect(() => {
    loadGrid();
  }, [loadGrid]);

  useFocusEffect(
    useCallback(() => {
      loadGrid();
    }, [loadGrid])
  );

  const changeMonth = async (delta: number) => {
    const nextAnchor = addMonths(monthAnchor, delta);
    setMonthAnchor(nextAnchor);
    const inNextMonth = isSameMonth(selectedDate, nextAnchor);
    if (!inNextMonth) {
      setSelectedDate(startOfMonth(nextAnchor));
    }
  };

  const refreshDay = async (date: Date) => {
    const key = format(date, 'yyyy-MM-dd');
    const today = startOfDay(new Date());
    if (!isBefore(date, today)) {
      await TaskGenerator.generateTasksForDate(date);
    }
    const dayTasks = await DatabaseManager.getTasksByDate(key);
    setTasksByDate(prev => ({ ...prev, [key]: dayTasks }));
  };

  const renderDay = (day: Date, index: number) => {
    const key = format(day, 'yyyy-MM-dd');
    const list = tasksByDate[key] ?? [];
    const highestPriority = list.reduce<'high' | 'medium' | 'low' | null>((acc, t) => {
      const p = (t.plan.priority as any) as 'high' | 'medium' | 'low';
      if (!acc) return p;
      if (acc === 'high') return acc;
      if (p === 'high') return p;
      if (acc === 'medium') return acc;
      if (p === 'medium') return p;
      return 'low';
    }, null);
    const dotColor =
      highestPriority === 'high'
        ? theme.colors.pastelRed
        : highestPriority === 'medium'
          ? theme.colors.pastelOrange
          : highestPriority === 'low'
            ? theme.colors.pastelGreen
            : null;
    const isSelected = isSameDay(day, selectedDate);
    const isToday = isSameDay(day, new Date());
    const dim = !isSameMonth(day, monthAnchor);
    const isEndOfRow = (index + 1) % 7 === 0;

    return (
      <TouchableOpacity
        key={key}
        style={[
          styles.dayCell,
          {
            width: cellSize,
            height: cellSize,
            padding: compact ? 6 : 8,
            marginRight: isEndOfRow ? 0 : gridGap,
            marginBottom: gridGap,
          },
          isSelected && styles.daySelected,
          dim && styles.dayDim,
        ]}
        activeOpacity={0.85}
        onPress={async () => {
          setSelectedDate(day);
          if (!isSameMonth(day, monthAnchor)) {
            setMonthAnchor(startOfMonth(day));
            return;
          }
          await refreshDay(day);
        }}
      >
        <View style={styles.dayTopRow}>
          <Text style={[styles.dayNumber, compact && styles.dayNumberCompact, isToday && styles.dayToday]}>{format(day, 'd')}</Text>
          {dotColor ? <View style={[styles.dot, { backgroundColor: dotColor }]} /> : null}
        </View>
        <View style={styles.dayBottomRow} />
      </TouchableOpacity>
    );
  };

  const renderTask = ({ item }: { item: TaskWithPlan }) => (
    <Card containerStyle={styles.taskCard}>
      <View style={styles.taskRow}>
        <TouchableOpacity style={styles.taskInfo} activeOpacity={0.88} onPress={() => navigation.navigate('EditPlan', { planId: item.plan_id })}>
          <Text style={[styles.taskTitle, item.status === 'completed' && styles.taskTitleDone]} numberOfLines={1}>
            {item.plan.title}
          </Text>
          <View style={styles.taskSubRow}>
            <AppIcon name={item.plan.icon} size={12} tintColor={theme.colors.textLight} />
            <Text style={styles.taskSubText} numberOfLines={1}>{item.plan.category}</Text>
          </View>
        </TouchableOpacity>
        <View
          style={[
            styles.priorityPill,
            {
              backgroundColor:
                item.plan.priority === 'high'
                  ? theme.colors.pastelRed
                  : item.plan.priority === 'medium'
                    ? theme.colors.pastelOrange
                    : theme.colors.pastelGreen,
            },
          ]}
        >
          <Text style={styles.priorityText}>
            {item.plan.priority === 'high' ? '高' : item.plan.priority === 'medium' ? '中' : '低'}
          </Text>
        </View>
      </View>
    </Card>
  );

  return (
    <View style={styles.container}>
      <CuteHeader title="日历" subtitle="看看每天有哪些小任务" />

      <FlatList
        data={selectedTasks}
        keyExtractor={t => t.id}
        renderItem={renderTask}
        contentContainerStyle={[styles.taskList, { paddingHorizontal: sidePad, paddingBottom: insets.bottom + theme.spacing.xl }]}
        ListHeaderComponent={
          <View>
            <View style={[styles.monthBar, { marginHorizontal: 0 }]}>
              <TouchableOpacity style={styles.monthBtn} activeOpacity={0.8} onPress={() => changeMonth(-1)}>
                <AppIcon name="chevron-left" size={18} tintColor={theme.colors.text} />
              </TouchableOpacity>
              <Text style={styles.monthTitle}>{monthLabel}</Text>
              <View style={styles.monthRight}>
                <TouchableOpacity
                  style={styles.todayBtn}
                  activeOpacity={0.88}
                  onPress={async () => {
                    const now = new Date();
                    const needsMonthChange = !isSameMonth(now, monthAnchor);
                    setMonthAnchor(now);
                    setSelectedDate(now);
                    if (!needsMonthChange) {
                      await refreshDay(now);
                    }
                  }}
                >
                  <Text style={styles.todayText}>今天</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.monthBtn} activeOpacity={0.8} onPress={() => changeMonth(1)}>
                  <AppIcon name="chevron-right" size={18} tintColor={theme.colors.text} />
                </TouchableOpacity>
              </View>
            </View>

            <View style={[styles.calendarCard, { marginHorizontal: 0 }]}>
              <View style={styles.weekRow}>
                {weekLabels.map((w, i) => (
                  <Text
                    key={w}
                    style={[styles.weekLabel, { width: cellSize, marginRight: i === 6 ? 0 : gridGap }]}
                  >
                    {w}
                  </Text>
                ))}
              </View>
              <View style={styles.grid}>
                {grid.days.map((d, i) => renderDay(d, i))}
              </View>
            </View>

            <View style={[styles.listHeader, { marginHorizontal: 0 }]}>
              <Text style={styles.listTitle}>{format(selectedDate, 'M月d日 EEEE', { locale: zhCN })}</Text>
            </View>
          </View>
        }
        ListEmptyComponent={
          <View style={styles.emptyWrap}>
            <AppIcon name="calendar" size={48} tintColor={theme.colors.pastelBlue} />
            <Text style={styles.emptyTitle}>这一天没有任务</Text>
            <Text style={styles.emptyText}>可以去「计划」里创建一个可爱的计划</Text>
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
  monthBar: {
    marginTop: theme.spacing.m,
    backgroundColor: theme.colors.white,
    borderRadius: theme.borderRadius.s,
    paddingVertical: theme.spacing.s,
    paddingHorizontal: theme.spacing.m,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: theme.colors.border,
    ...theme.shadows.soft,
  },
  monthTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: theme.colors.text,
  },
  monthBtn: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.background,
  },
  monthRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.s,
  },
  todayBtn: {
    height: 40,
    paddingHorizontal: 14,
    borderRadius: theme.borderRadius.round,
    backgroundColor: theme.colors.pastelGreen,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.04)',
  },
  todayText: {
    fontSize: 13,
    fontWeight: '600',
    color: theme.colors.text,
  },
  calendarCard: {
    marginTop: theme.spacing.m,
    backgroundColor: theme.colors.white,
    borderRadius: theme.borderRadius.s,
    padding: theme.spacing.s,
    borderWidth: 1,
    borderColor: theme.colors.border,
    ...theme.shadows.soft,
  },
  weekRow: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
  },
  weekLabel: {
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '600',
    color: theme.colors.textLight,
  },
  grid: {
    marginTop: theme.spacing.s,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-start',
  },
  dayCell: {
    borderRadius: theme.borderRadius.s,
    backgroundColor: theme.colors.white,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  daySelected: {
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.pastelGreen,
  },
  dayDim: {
    opacity: 0.45,
  },
  dayTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dayNumber: {
    fontSize: 14,
    fontWeight: '600',
    color: theme.colors.text,
  },
  dayNumberCompact: {
    fontSize: 13,
  },
  dayToday: {
    color: theme.colors.secondary,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  dayBottomRow: {
    marginTop: 8,
    flex: 1,
    justifyContent: 'flex-end',
  },
  listHeader: {
    marginTop: theme.spacing.m,
    marginBottom: theme.spacing.s,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  listTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: theme.colors.text,
  },
  taskList: {
    paddingTop: theme.spacing.s,
    paddingBottom: theme.spacing.xl,
  },
  taskCard: {
    borderRadius: theme.borderRadius.s,
    padding: 0,
    margin: 0,
    marginBottom: theme.spacing.m,
    borderWidth: 0,
    ...theme.shadows.soft,
  },
  taskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  taskInfo: {
    flex: 1,
  },
  taskTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: theme.colors.text,
  },
  taskTitleDone: {
    textDecorationLine: 'line-through',
    color: theme.colors.textLight,
  },
  taskSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
    gap: 6,
  },
  taskSubText: {
    fontSize: 12,
    fontWeight: '800',
    color: theme.colors.textLight,
  },
  priorityPill: {
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 10,
    marginLeft: theme.spacing.s,
  },
  priorityText: {
    fontSize: 12,
    fontWeight: '600',
    color: theme.colors.text,
  },
  emptyWrap: {
    alignItems: 'center',
    marginTop: theme.spacing.xl,
    paddingHorizontal: theme.spacing.m,
  },
  emptyTitle: {
    marginTop: theme.spacing.m,
    fontSize: 16,
    fontWeight: '600',
    color: theme.colors.text,
  },
  emptyText: {
    marginTop: theme.spacing.s,
    color: theme.colors.textLight,
    textAlign: 'center',
    fontWeight: '700',
  },
});
