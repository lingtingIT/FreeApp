import React, { useMemo } from 'react';
import { FlatList, Modal, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text } from '@rneui/themed';
import { theme } from '../constants/theme';

export default function MonthDaysPickerSheet({
  visible,
  selectedDays,
  onChangeSelectedDays,
  onClose,
  onDone,
}: {
  visible: boolean;
  selectedDays: number[];
  onChangeSelectedDays: (next: number[]) => void;
  onClose: () => void;
  onDone: () => void;
}) {
  const days = useMemo(() => Array.from({ length: 31 }, (_, i) => i + 1), []);
  const selectedSet = useMemo(() => new Set(selectedDays), [selectedDays]);

  const toggle = (day: number) => {
    if (selectedSet.has(day)) {
      onChangeSelectedDays(selectedDays.filter(d => d !== day));
      return;
    }
    const next = [...selectedDays, day].sort((a, b) => a - b);
    onChangeSelectedDays(next);
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.header}>
            <TouchableOpacity style={styles.headerBtn} activeOpacity={0.86} onPress={onClose}>
              <Text style={styles.headerBtnText}>取消</Text>
            </TouchableOpacity>
            <Text style={styles.title}>选择每月日期</Text>
            <TouchableOpacity style={styles.headerBtn} activeOpacity={0.86} onPress={onDone}>
              <Text style={styles.headerBtnText}>完成</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.subTitle} numberOfLines={2}>
            已选：{selectedDays.length ? selectedDays.join('、') : '未选择'}
          </Text>
          <FlatList
            data={days}
            keyExtractor={d => String(d)}
            numColumns={5}
            contentContainerStyle={styles.list}
            renderItem={({ item }) => {
              const selected = selectedSet.has(item);
              return (
                <TouchableOpacity
                  activeOpacity={0.86}
                  onPress={() => toggle(item)}
                  style={[styles.dayItem, selected ? styles.dayItemSelected : null]}
                >
                  <Text style={[styles.dayText, selected ? styles.dayTextSelected : null]}>{item}号</Text>
                </TouchableOpacity>
              );
            }}
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  sheet: {
    backgroundColor: theme.colors.white,
    borderTopLeftRadius: theme.borderRadius.s,
    borderTopRightRadius: theme.borderRadius.s,
    paddingBottom: theme.spacing.m,
    borderTopWidth: 1,
    borderColor: theme.colors.border,
  },
  header: {
    paddingHorizontal: theme.spacing.m,
    paddingTop: theme.spacing.s,
    paddingBottom: theme.spacing.s,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerBtn: {
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: theme.borderRadius.m,
  },
  headerBtnText: {
    fontWeight: '900',
    color: theme.colors.primary,
  },
  title: {
    fontSize: 15,
    fontWeight: '900',
    color: theme.colors.text,
  },
  subTitle: {
    paddingHorizontal: theme.spacing.m,
    paddingBottom: theme.spacing.s,
    fontSize: 12,
    fontWeight: '800',
    color: theme.colors.textLight,
  },
  list: {
    paddingHorizontal: theme.spacing.m,
    paddingBottom: theme.spacing.m,
  },
  dayItem: {
    flex: 1,
    margin: 6,
    height: 42,
    borderRadius: theme.borderRadius.s,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayItemSelected: {
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.pastelGreen,
  },
  dayText: {
    fontSize: 12,
    fontWeight: '900',
    color: theme.colors.textLight,
  },
  dayTextSelected: {
    color: theme.colors.text,
  },
});
