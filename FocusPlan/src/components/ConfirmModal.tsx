import React from 'react';
import { Modal, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text } from '@rneui/themed';
import { theme } from '../constants/theme';

export default function ConfirmModal({
  visible,
  title,
  message,
  cancelText = '取消',
  confirmText = '确认',
  destructive = false,
  onCancel,
  onConfirm,
}: {
  visible: boolean;
  title: string;
  message?: string;
  cancelText?: string;
  confirmText?: string;
  destructive?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.overlay}>
        <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={onCancel} />
        <View style={styles.card}>
          <Text style={styles.title}>{title}</Text>
          {message ? <Text style={styles.message}>{message}</Text> : null}
          <View style={styles.actions}>
            <TouchableOpacity style={[styles.button, styles.cancelBtn]} activeOpacity={0.86} onPress={onCancel}>
              <Text style={styles.cancelText}>{cancelText}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.button, destructive ? styles.dangerBtn : styles.confirmBtn]}
              activeOpacity={0.86}
              onPress={onConfirm}
            >
              <Text style={styles.confirmText}>{confirmText}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  card: {
    width: '86%',
    maxWidth: 360,
    backgroundColor: theme.colors.white,
    borderRadius: theme.borderRadius.s,
    padding: theme.spacing.m,
    borderWidth: 1,
    borderColor: theme.colors.border,
    ...theme.shadows.soft,
  },
  title: {
    fontSize: 16,
    fontWeight: '900',
    color: theme.colors.text,
  },
  message: {
    marginTop: theme.spacing.s,
    fontSize: 13,
    fontWeight: '700',
    color: theme.colors.textLight,
    lineHeight: 18,
  },
  actions: {
    marginTop: theme.spacing.m,
    flexDirection: 'row',
    gap: theme.spacing.s,
  },
  button: {
    flex: 1,
    height: 46,
    borderRadius: theme.borderRadius.l,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtn: {
    backgroundColor: theme.colors.background,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  confirmBtn: {
    backgroundColor: theme.colors.primary,
  },
  dangerBtn: {
    backgroundColor: theme.colors.danger,
  },
  cancelText: {
    fontWeight: '900',
    color: theme.colors.text,
  },
  confirmText: {
    fontWeight: '900',
    color: theme.colors.white,
  },
});
