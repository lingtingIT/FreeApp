import React, { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { Text, Button, Input, ButtonGroup } from '@rneui/themed';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DatabaseManager } from '../services/DatabaseManager';
import { generateUUID } from '../utils/uuid';
import { theme } from '../constants/theme';
import { format } from 'date-fns';
import { RootStackParamList } from '../models/types';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import CuteHeader from '../components/CuteHeader';
import { CATEGORY_PRESETS } from '../constants/categories';
import AppIcon from '../components/AppIcon';
import MonthDaysPickerSheet from '../components/MonthDaysPickerSheet';

type CreatePlanScreenNavigationProp = NativeStackNavigationProp<RootStackParamList, 'CreatePlan'>;

const CATEGORIES = CATEGORY_PRESETS;

const PRIORITIES = ['high', 'medium', 'low'];
const PRIORITY_LABELS = { high: '高', medium: '中', low: '低' };
const REPEAT_TYPES = ['once', 'daily', 'weekly', 'monthly'];
const REPEAT_LABELS = { once: '单次', daily: '每天', weekly: '每周', monthly: '每月' };

export default function CreatePlanScreen({ navigation }: { navigation: CreatePlanScreenNavigationProp }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const sidePad = useMemo(() => (width < 360 ? theme.spacing.s : theme.spacing.m), [width]);
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [priorityIndex, setPriorityIndex] = useState(1);
  const [repeatTypeIndex, setRepeatTypeIndex] = useState(1);
  const [weeklyDays, setWeeklyDays] = useState<number[]>([new Date().getDay()]);
  const [monthlyDays, setMonthlyDays] = useState<number[]>([new Date().getDate()]);
  const [monthlyPickerVisible, setMonthlyPickerVisible] = useState(false);

  const repeatHint = useMemo(() => {
    const t = REPEAT_TYPES[repeatTypeIndex];
    if (t === 'once') return '单次计划：只在选定日期出现';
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
  
  const handleSave = async () => {
    if (!title) return;

    const repeatType = REPEAT_TYPES[repeatTypeIndex];
    let repeatConfig = {};
    
    if (repeatType === 'once') {
        repeatConfig = { date: format(new Date(), 'yyyy-MM-dd') };
    } else if (repeatType === 'weekly') {
        repeatConfig = { daysOfWeek: weeklyDays.length ? weeklyDays : [new Date().getDay()] };
    } else if (repeatType === 'monthly') {
        repeatConfig = { daysOfMonth: (monthlyDays.length ? monthlyDays : [new Date().getDate()]).slice().sort((a, b) => a - b) };
    }

    await DatabaseManager.createPlan({
      id: generateUUID(),
      title,
      category: category.name,
      icon: category.icon,
      details,
      priority: PRIORITIES[priorityIndex] as any,
      repeat_type: repeatType as any,
      repeat_config: JSON.stringify(repeatConfig),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });

    navigation.goBack();
  };

  return (
    <View style={styles.container}>
      <CuteHeader title="新建计划" subtitle="轻松记录 · 温柔推进" rightIcon="close" onRightPress={() => navigation.goBack()} />
      <KeyboardAvoidingView style={styles.scroll} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={0}>
        <ScrollView
          contentContainerStyle={[styles.content, { paddingHorizontal: sidePad, paddingBottom: insets.bottom + theme.spacing.xl }]}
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
              inputContainerStyle={[styles.inputInner, styles.inputInnerCenter]}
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
                      style={[
                        styles.weekChip,
                        selected ? styles.weekChipSelected : null,
                      ]}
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

          <Button
            title="保存计划"
            onPress={handleSave}
            buttonStyle={styles.saveButton}
            containerStyle={styles.saveButtonContainer}
            titleStyle={{ fontWeight: '800' }}
          />
        </ScrollView>
      </KeyboardAvoidingView>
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
    borderRadius: theme.borderRadius.s,
    backgroundColor: '#F2F5FB',
    paddingHorizontal: theme.spacing.s,
    height: 46,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  inputInnerCenter: {
    alignItems: 'center',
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
    marginTop: -26,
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
  saveButton: {
    backgroundColor: theme.colors.primary,
    borderRadius: theme.borderRadius.l,
    height: 54,
  },
  saveButtonContainer: {
    marginTop: theme.spacing.s,
  },
});
