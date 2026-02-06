import React, { useMemo, useState, useCallback } from 'react';
import { View, StyleSheet, SectionList, useWindowDimensions } from 'react-native';
import { Text, Card, Button } from '@rneui/themed';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DatabaseManager } from '../services/DatabaseManager';
import { Task, Plan, RootStackParamList } from '../models/types';
import { theme } from '../constants/theme';
import { format, parseISO } from 'date-fns';
import { zhCN } from 'date-fns/locale';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import CuteHeader from '../components/CuteHeader';
import AppIcon from '../components/AppIcon';

type CompletedScreenNavigationProp = NativeStackNavigationProp<RootStackParamList, 'Main'>;

export default function CompletedScreen({ navigation }: { navigation: CompletedScreenNavigationProp }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const sidePad = useMemo(() => (width < 360 ? theme.spacing.s : theme.spacing.m), [width]);
  const [sections, setSections] = useState<any[]>([]);

  const loadTasks = async () => {
    const tasks = await DatabaseManager.getCompletedTasks();
    const grouped: Record<string, (Task & { plan: Plan })[]> = {};
    tasks.forEach(task => {
      if (!grouped[task.task_date]) {
        grouped[task.task_date] = [];
      }
      grouped[task.task_date].push(task);
    });

    const sectionsData = Object.keys(grouped)
      .sort((a, b) => b.localeCompare(a))
      .map(date => ({
        title: format(parseISO(date), 'yyyy年M月d日 EEEE', { locale: zhCN }),
        data: grouped[date],
      }));
    
    setSections(sectionsData);
  };

  useFocusEffect(
    useCallback(() => {
      loadTasks();
    }, [])
  );

  const handleUndo = async (task: Task) => {
    await DatabaseManager.updateTaskStatus(task.id, 'pending');
    loadTasks();
  };

  const renderItem = ({ item }: { item: Task & { plan: Plan } }) => (
    <Card containerStyle={styles.card}>
      <View style={styles.cardContent}>
        <View style={styles.infoContainer}>
          <Text style={styles.title}>{item.plan.title}</Text>
          <Text style={styles.subtitle}>完成于 {item.completed_at ? format(parseISO(item.completed_at), 'HH:mm') : ''}</Text>
        </View>
        <Button
          type="clear"
          icon={<AppIcon name="circle" size={20} />}
          onPress={() => handleUndo(item)}
        />
      </View>
    </Card>
  );

  const renderSectionHeader = ({ section: { title } }: any) => (
    <Text style={styles.sectionHeader}>{title}</Text>
  );

  return (
    <View style={styles.container}>
      <CuteHeader title="已完成" subtitle="给努力的自己一个小星星" />
      <SectionList
        sections={sections}
        renderItem={renderItem}
        renderSectionHeader={renderSectionHeader}
        keyExtractor={item => item.id}
        contentContainerStyle={[styles.list, { paddingHorizontal: sidePad, paddingBottom: insets.bottom + theme.spacing.xl }]}
        ListEmptyComponent={
          <View style={styles.emptyWrap}>
            <AppIcon name="star" size={56} />
            <Text style={styles.emptyTitle}>还没有完成记录</Text>
            <Text style={styles.emptyText}>从一个小任务开始，完成后会出现在这里~</Text>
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
  list: {
    paddingTop: theme.spacing.s,
  },
  sectionHeader: {
    fontSize: 18,
    fontWeight: 'bold',
    color: theme.colors.primary,
    marginBottom: theme.spacing.s,
    marginTop: theme.spacing.s,
  },
  card: {
    borderRadius: theme.borderRadius.s,
    padding: 12,
    margin: 0,
    marginBottom: theme.spacing.s,
    borderWidth: 0,
    ...theme.shadows.soft,
  },
  cardContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  infoContainer: {
    flex: 1,
  },
  title: {
    fontSize: 16,
    color: theme.colors.textLight,
    textDecorationLine: 'line-through',
  },
  subtitle: {
    fontSize: 12,
    color: theme.colors.textLight,
    marginTop: 2,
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
    color: theme.colors.textLight,
    textAlign: 'center',
  },
});
