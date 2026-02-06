import React, { useCallback, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { Button, Input, ButtonGroup, Text } from '@rneui/themed';
import { useFocusEffect, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { format } from 'date-fns';
import CuteHeader from '../components/CuteHeader';
import { CATEGORY_PRESETS } from '../constants/categories';
import { theme } from '../constants/theme';
import { Plan, RootStackParamList } from '../models/types';
import { DatabaseManager } from '../services/DatabaseManager';
import { TaskGenerator } from '../services/TaskGenerator';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AppIcon from '../components/AppIcon';
import ConfirmModal from '../components/ConfirmModal';
import MonthDaysPickerSheet from '../components/MonthDaysPickerSheet';

type EditPlanScreenRouteProp = RouteProp<RootStackParamList, 'EditPlan'>;
type EditPlanScreenNavigationProp = NativeStackNavigationProp<RootStackParamList, 'EditPlan'>;

const CATEGORIES = CATEGORY_PRESETS;
const PRIORITIES = ['high', 'medium', 'low'] as const;
const PRIORITY_LABELS = { high: '高', medium: '中', low: '低' } as const;
const REPEAT_TYPES = ['once', 'daily', 'weekly', 'monthly'] as const;
const REPEAT_LABELS = { once: '单次', daily: '每天', weekly: '每周', monthly: '每月' } as const;

export default function EditPlanScreen({
  navigation,
  route,
}: {
  navigation: EditPlanScreenNavigationProp;
  route: EditPlanScreenRouteProp;
}) {
  const planId = route.params.planId;
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const sidePad = useMemo(() => (width < 360 ? theme.spacing.s : theme.spacing.m), [width]);

  const [loaded, setLoaded] = useState(false);
  const [plan, setPlan] = useState<Plan | null>(null);

  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [priorityIndex, setPriorityIndex] = useState(1);
  const [repeatTypeIndex, setRepeatTypeIndex] = useState(1);
  const [weeklyDays, setWeeklyDays] = useState<number[]>([new Date().getDay()]);
  const [monthlyDays, setMonthlyDays] = useState<number[]>([new Date().getDate()]);
  const [monthlyPickerVisible, setMonthlyPickerVisible] = useState(false);
  const [onceDate, setOnceDate] = useState<string>(format(new Date(), 'yyyy-MM-dd'));
  const [deleteVisible, setDeleteVisible] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(false);

  const repeatHint = useMemo(() => {
    const t = REPEAT_TYPES[repeatTypeIndex];
    if (t === 'once') return '单次计划：只在设定日期出现';
    if (t === 'daily') return '每天：每天都会生成今日任务';
    if (t === 'weekly') return '每周：在选定星期几生成任务';
    if (t === 'monthly') return '每月：在选定几号生成任务（当月没有该日会提前到月底）';
    return '';
  }, [repeatTypeIndex]);

  const weekOptions = useMemo(
    () => [
      { label: '一', value: 1 },
      { label: '二', value: 2 },
      { label: '三', value: 3 },
      { label: '四', value: 4 },
      { label: '五', value: 5 },
      { label: '六', value: 6 },
      { label: '日', value: 0 },
    ],
    []
  );

  const loadPlan = useCallback(async () => {
    const data = await DatabaseManager.getPlan(planId);
    setPlan(data);
    if (!data) {
      setLoaded(true);
      return;
    }

    setTitle(data.title ?? '');
    setDetails(data.details ?? '');
    const cat = CATEGORIES.find(c => c.name === data.category) ?? CATEGORIES[0];
    setCategory(cat);
    const pIdx = PRIORITIES.indexOf(data.priority);
    setPriorityIndex(pIdx >= 0 ? pIdx : 1);
    const rIdx = REPEAT_TYPES.indexOf(data.repeat_type);
    setRepeatTypeIndex(rIdx >= 0 ? rIdx : 1);

    let cfg: any = {};
    try {
      cfg = data.repeat_config ? JSON.parse(data.repeat_config) : {};
    } catch {
      cfg = {};
    }
    if (data.repeat_type === 'weekly') {
      const days = Array.isArray(cfg.daysOfWeek) ? cfg.daysOfWeek.filter((d: any) => typeof d === 'number') : [];
      setWeeklyDays(days.length ? days : [new Date().getDay()]);
    } else if (data.repeat_type === 'monthly') {
      const days = Array.isArray(cfg.daysOfMonth) ? cfg.daysOfMonth.filter((d: any) => typeof d === 'number') : [];
      const uniq = Array.from(new Set(days.map(d => Math.min(31, Math.max(1, d))))).sort((a, b) => a - b);
      setMonthlyDays(uniq.length ? uniq : [new Date().getDate()]);
    } else if (data.repeat_type === 'once') {
      setOnceDate(typeof cfg.date === 'string' ? cfg.date : format(new Date(), 'yyyy-MM-dd'));
    }
    setLoaded(true);
  }, [planId]);

  useFocusEffect(
    useCallback(() => {
      setLoaded(false);
      loadPlan();
    }, [loadPlan])
  );

  const handleDelete = async () => {
    if (deleting) return;
    setDeleting(true);
    try {
      await DatabaseManager.deletePlan(planId);
      const still = await DatabaseManager.getPlan(planId);
      if (still) throw new Error('delete failed');
      navigation.goBack();
    } catch {
      setDeleteError(true);
    } finally {
      setDeleting(false);
      setDeleteVisible(false);
    }
  };

  const handleSave = async () => {
    if (!plan) return;
    if (!title.trim()) return;

    const nextPriority = PRIORITIES[priorityIndex] ?? 'medium';
    const nextRepeatType = REPEAT_TYPES[repeatTypeIndex] ?? 'daily';

    let repeatConfig: any = {};
    if (nextRepeatType === 'once') {
      repeatConfig = { date: onceDate || format(new Date(), 'yyyy-MM-dd') };
    } else if (nextRepeatType === 'weekly') {
      repeatConfig = { daysOfWeek: weeklyDays.length ? weeklyDays : [new Date().getDay()] };
    } else if (nextRepeatType === 'monthly') {
      repeatConfig = { daysOfMonth: (monthlyDays.length ? monthlyDays : [new Date().getDate()]).slice().sort((a, b) => a - b) };
    }
    const nextRepeatConfigStr = JSON.stringify(repeatConfig);

    const updated: Plan = {
      ...plan,
      title: title.trim(),
      details,
      category: category.name,
      icon: category.icon,
      priority: nextPriority,
      repeat_type: nextRepeatType,
      repeat_config: nextRepeatConfigStr,
      updated_at: new Date().toISOString(),
    };

    const todayKey = format(new Date(), 'yyyy-MM-dd');
    const repeatChanged = updated.repeat_type !== plan.repeat_type || updated.repeat_config !== plan.repeat_config;
    if (repeatChanged) {
      await DatabaseManager.deletePendingTasksForPlanFromDate(plan.id, todayKey);
    }
    await DatabaseManager.updatePlan(updated);
    if (repeatChanged) {
      await TaskGenerator.generateTasksForDate(new Date());
    }
    navigation.goBack();
  };

  if (!loaded) {
    return (
      <View style={styles.container}>
        <CuteHeader title="编辑计划" subtitle="稍等一下~" rightIcon="close" onRightPress={() => navigation.goBack()} />
        <View style={styles.loadingWrap}>
          <AppIcon name="spinner" size={28} tintColor={theme.colors.primary} />
          <Text style={styles.loadingText}>加载中</Text>
        </View>
      </View>
    );
  }

  if (!plan) {
    return (
      <View style={styles.container}>
        <CuteHeader title="编辑计划" subtitle="找不到这个计划" rightIcon="close" onRightPress={() => navigation.goBack()} />
        <View style={styles.loadingWrap}>
          <Text style={styles.loadingText}>计划不存在或已被删除</Text>
          <Button title="返回" onPress={() => navigation.goBack()} buttonStyle={styles.primaryButton} />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <CuteHeader title="编辑计划" subtitle="随时调整，让它更适合你" rightIcon="close" onRightPress={() => navigation.goBack()} />
      <ConfirmModal
        visible={deleteVisible}
        title="删除计划"
        message="确定要删除这个计划吗？相关任务也会一起删除。"
        cancelText="取消"
        confirmText={deleting ? '删除中…' : '删除'}
        destructive
        onCancel={() => (deleting ? null : setDeleteVisible(false))}
        onConfirm={handleDelete}
      />
      <ConfirmModal
        visible={deleteError}
        title="删除失败"
        message="删除没有成功生效，请重试一次。"
        cancelText="知道了"
        confirmText="重试"
        onCancel={() => setDeleteError(false)}
        onConfirm={() => {
          setDeleteError(false);
          setDeleteVisible(true);
        }}
      />
      <KeyboardAvoidingView style={styles.scroll} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={0}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingHorizontal: sidePad, paddingBottom: insets.bottom + 92 }]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.section}>
          <Input
            placeholder="计划名称"
            value={title}
            onChangeText={setTitle}
            leftIcon={<AppIcon name="pencil" size={16} tintColor={theme.colors.primary} />}
            inputStyle={styles.inputText}
            placeholderTextColor={theme.colors.textLight}
            containerStyle={styles.inputOuter}
            inputContainerStyle={styles.inputInner}
          />
          <Input
            placeholder="备注（选填）"
            value={details}
            onChangeText={setDetails}
            leftIcon={
              <View style={styles.multilineLeftIcon}>
                <AppIcon name="book" size={16} tintColor={theme.colors.primary} />
              </View>
            }
            multiline
            numberOfLines={4}
            inputStyle={[styles.inputText, styles.multilineText]}
            placeholderTextColor={theme.colors.textLight}
            containerStyle={styles.inputOuter}
            inputContainerStyle={[styles.inputInner, styles.multilineInner]}
          />
        </View>

        <View style={styles.section}>
          <View style={styles.sectionTitleRow}>
            <Text style={styles.label}>分类</Text>
            <View style={[styles.pill, { backgroundColor: category.bg }]}>
              <AppIcon name={category.icon} size={12} />
              <Text style={styles.pillText}>{category.name}</Text>
            </View>
          </View>
          <View style={styles.categoryContainer}>
            {CATEGORIES.map((cat) => {
              const selected = category.name === cat.name;
              return (
                <TouchableOpacity
                  key={cat.name}
                  style={[
                    styles.categoryItem,
                    { backgroundColor: selected ? cat.bg : theme.colors.white, borderColor: selected ? theme.colors.primary : theme.colors.border },
                  ]}
                  onPress={() => setCategory(cat)}
                  activeOpacity={0.85}
                >
                  <View style={[styles.categoryIconWrap, { backgroundColor: cat.bg }]}>
                    <AppIcon name={cat.icon} size={18} />
                  </View>
                  <Text style={styles.categoryText}>{cat.name}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>优先级</Text>
          <ButtonGroup
            buttons={PRIORITIES.map(p => PRIORITY_LABELS[p as keyof typeof PRIORITY_LABELS])}
            selectedIndex={priorityIndex}
            onPress={setPriorityIndex}
            containerStyle={styles.buttonGroup}
            buttonStyle={styles.segmentButton}
            textStyle={styles.segmentText}
            selectedButtonStyle={styles.segmentSelected}
            selectedTextStyle={styles.segmentSelectedText}
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>重复</Text>
          <ButtonGroup
            buttons={REPEAT_TYPES.map(t => REPEAT_LABELS[t as keyof typeof REPEAT_LABELS])}
            selectedIndex={repeatTypeIndex}
            onPress={setRepeatTypeIndex}
            containerStyle={styles.buttonGroup}
            buttonStyle={styles.segmentButton}
            textStyle={styles.segmentText}
            selectedButtonStyle={styles.segmentSelected}
            selectedTextStyle={styles.segmentSelectedText}
          />
          {REPEAT_TYPES[repeatTypeIndex] === 'weekly' ? (
            <View style={styles.weekDaysRow}>
              {weekOptions.map(opt => {
                const selected = weeklyDays.includes(opt.value);
                return (
                  <TouchableOpacity
                    key={opt.label}
                    activeOpacity={0.86}
                    onPress={() => {
                      setWeeklyDays(prev => {
                        if (prev.includes(opt.value)) return prev.filter(v => v !== opt.value);
                        return [...prev, opt.value];
                      });
                    }}
                    style={[styles.weekChip, selected ? styles.weekChipSelected : null]}
                  >
                    <Text style={[styles.weekChipText, selected ? styles.weekChipTextSelected : null]}>{opt.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          ) : null}
          {REPEAT_TYPES[repeatTypeIndex] === 'monthly' ? (
            <TouchableOpacity
              activeOpacity={0.86}
              onPress={() => setMonthlyPickerVisible(true)}
              style={[styles.monthPickRow, { marginTop: theme.spacing.s }]}
            >
              <Text style={styles.monthPickText} numberOfLines={1}>
                {monthlyDays.length ? `已选：${monthlyDays.join('、')}号` : '选择每月日期'}
              </Text>
              <AppIcon name="chevron-right" size={16} tintColor={theme.colors.textLight} />
            </TouchableOpacity>
          ) : null}
          <Text style={styles.hint}>{repeatHint}</Text>
        </View>
        <MonthDaysPickerSheet
          visible={monthlyPickerVisible}
          selectedDays={monthlyDays}
          onChangeSelectedDays={setMonthlyDays}
          onClose={() => setMonthlyPickerVisible(false)}
          onDone={() => setMonthlyPickerVisible(false)}
        />

      </ScrollView>
      </KeyboardAvoidingView>
      <View style={[styles.bottomBar, { paddingHorizontal: sidePad, paddingBottom: insets.bottom + theme.spacing.s }]}>
        <Button
          title="删除计划"
          type="outline"
          onPress={() => setDeleteVisible(true)}
          buttonStyle={styles.bottomBtnOutline}
          titleStyle={styles.bottomBtnOutlineText}
          containerStyle={styles.bottomBtnContainer}
        />
        <Button
          title="保存修改"
          onPress={handleSave}
          buttonStyle={styles.bottomBtnPrimary}
          titleStyle={styles.bottomBtnPrimaryText}
          containerStyle={styles.bottomBtnContainer}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingTop: theme.spacing.s,
    gap: theme.spacing.m,
  },
  section: {
    backgroundColor: theme.colors.white,
    borderRadius: theme.borderRadius.s,
    padding: theme.spacing.m,
    borderWidth: 1,
    borderColor: theme.colors.border,
    ...theme.shadows.soft,
  },
  label: {
    fontSize: 15,
    fontWeight: '800',
    color: theme.colors.text,
    marginBottom: theme.spacing.s,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.s,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: theme.borderRadius.round,
  },
  pillText: {
    fontSize: 12,
    fontWeight: '800',
    color: theme.colors.text,
  },
  inputOuter: {
    paddingHorizontal: 0,
    marginBottom: 0,
  },
  inputInner: {
    borderBottomWidth: 0,
    borderRadius: theme.borderRadius.m,
    backgroundColor: theme.colors.background,
    paddingHorizontal: theme.spacing.s,
    height: 48,
  },
  inputText: {
    fontSize: 15,
    color: theme.colors.text,
    fontWeight: '700',
  },
  multilineText: {
    textAlignVertical: 'top',
  },
  multilineLeftIcon: {
    alignSelf: 'flex-start',
    marginTop: -7,
  },
  multilineInner: {
    height: 112,
    alignItems: 'flex-start',
    paddingTop: 10,
    paddingBottom: 10,
  },
  categoryContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  categoryItem: {
    width: '32%',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 6,
    borderRadius: theme.borderRadius.s,
    borderWidth: 1,
    marginBottom: theme.spacing.s,
  },
  categoryIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  categoryText: {
    fontSize: 13,
    color: theme.colors.text,
    fontWeight: '800',
    textAlign: 'center',
  },
  buttonGroup: {
    borderRadius: theme.borderRadius.round,
    borderWidth: 1,
    borderColor: theme.colors.border,
    overflow: 'hidden',
    backgroundColor: theme.colors.background,
  },
  segmentButton: {
    backgroundColor: theme.colors.background,
    borderWidth: 0,
    borderRadius: 0,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '800',
    color: theme.colors.textLight,
  },
  segmentSelected: {
    backgroundColor: theme.colors.pastelGreen,
  },
  segmentSelectedText: {
    color: theme.colors.text,
  },
  hint: {
    marginTop: theme.spacing.s,
    color: theme.colors.textLight,
    fontSize: 12,
    lineHeight: 16,
  },
  weekDaysRow: {
    marginTop: theme.spacing.s,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  weekChip: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.background,
  },
  weekChipSelected: {
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.pastelGreen,
  },
  weekChipText: {
    fontSize: 13,
    fontWeight: '900',
    color: theme.colors.textLight,
  },
  weekChipTextSelected: {
    color: theme.colors.text,
  },
  monthPickRow: {
    height: 48,
    borderRadius: theme.borderRadius.s,
    backgroundColor: theme.colors.background,
    paddingHorizontal: theme.spacing.s,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  monthPickText: {
    flex: 1,
    marginRight: theme.spacing.s,
    fontSize: 13,
    fontWeight: '800',
    color: theme.colors.text,
  },
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: theme.colors.white,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    flexDirection: 'row',
    gap: theme.spacing.s,
    paddingTop: theme.spacing.s,
  },
  bottomBtnContainer: {
    flex: 1,
  },
  bottomBtnPrimary: {
    height: 52,
    borderRadius: theme.borderRadius.l,
    backgroundColor: theme.colors.primary,
  },
  bottomBtnPrimaryText: {
    fontWeight: '900',
    color: theme.colors.white,
  },
  bottomBtnOutline: {
    height: 52,
    borderRadius: theme.borderRadius.l,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.white,
  },
  bottomBtnOutlineText: {
    fontWeight: '900',
    color: theme.colors.textLight,
  },
  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: theme.spacing.m,
  },
  loadingText: {
    marginTop: theme.spacing.s,
    fontSize: 14,
    fontWeight: '800',
    color: theme.colors.textLight,
    textAlign: 'center',
  },
  primaryButton: {
    backgroundColor: theme.colors.primary,
    borderRadius: theme.borderRadius.l,
    paddingHorizontal: theme.spacing.l,
  },
});
