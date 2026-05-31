// 공통 UI — 프리미엄 톤 (디자인 토큰 기반). 온보딩~매칭 전 화면 공유.

import { type ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

import { colors, gradients, radius, shadow, spacing, typography } from '../theme/theme';

export function Screen({
  children,
  scroll = true,
}: {
  children: ReactNode;
  scroll?: boolean;
}): JSX.Element {
  if (!scroll) {
    return <View style={[styles.screen, styles.content]}>{children}</View>;
  }
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  );
}

export function Display({ children }: { children: ReactNode }): JSX.Element {
  return <Text style={styles.display}>{children}</Text>;
}
export function Title({ children }: { children: ReactNode }): JSX.Element {
  return <Text style={styles.title}>{children}</Text>;
}
export function Caption({ children }: { children: ReactNode }): JSX.Element {
  return <Text style={styles.caption}>{children}</Text>;
}
export function ErrorText({ message }: { message: string | null }): JSX.Element | null {
  if (message === null) return null;
  return <Text style={styles.error}>{message}</Text>;
}

interface FieldProps extends TextInputProps {
  label: string;
}
export function Field({ label, ...props }: FieldProps): JSX.Element {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput style={styles.input} placeholderTextColor={colors.muted} {...props} />
    </View>
  );
}

interface PrimaryButtonProps {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
}
export function PrimaryButton({
  title,
  onPress,
  disabled = false,
  loading = false,
}: PrimaryButtonProps): JSX.Element {
  const isDisabled = disabled || loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.buttonWrap,
        !isDisabled && shadow.brand,
        pressed && !isDisabled && styles.pressed,
      ]}
    >
      <LinearGradient
        colors={isDisabled ? ['#F3C6D3', '#F0B6C8'] : gradients.brand}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.button}
      >
        {loading ? (
          <ActivityIndicator color={colors.white} />
        ) : (
          <Text style={styles.buttonText}>{title}</Text>
        )}
      </LinearGradient>
    </Pressable>
  );
}

export function SecondaryButton({
  title,
  onPress,
}: {
  title: string;
  onPress: () => void;
}): JSX.Element {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.secondary, pressed && styles.pressed]}
    >
      <Text style={styles.secondaryText}>{title}</Text>
    </Pressable>
  );
}

interface ChipProps {
  label: string;
  selected: boolean;
  onPress: () => void;
}
export function Chip({ label, selected, onPress }: ChipProps): JSX.Element {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, selected ? styles.chipOn : styles.chipOff]}
    >
      <Text style={[styles.chipText, selected && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

export function ChipRow({ children }: { children: ReactNode }): JSX.Element {
  return <View style={styles.chipRow}>{children}</View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.xl, gap: spacing.lg },
  display: { ...typography.display, color: colors.ink },
  title: { ...typography.title, color: colors.ink },
  caption: { ...typography.caption, color: colors.muted, lineHeight: 20 },
  error: { color: '#D33A57', fontSize: 13, fontWeight: '500' },
  field: { gap: spacing.sm },
  fieldLabel: { ...typography.label, color: colors.inkSoft },
  input: {
    borderWidth: 1.5,
    borderColor: colors.line,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: 14,
    fontSize: 16,
    color: colors.ink,
    backgroundColor: colors.surfaceAlt,
  },
  buttonWrap: { borderRadius: radius.pill },
  button: {
    borderRadius: radius.pill,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 54,
  },
  buttonText: { color: colors.white, fontSize: 16, fontWeight: '700', letterSpacing: 0.2 },
  pressed: { opacity: 0.92, transform: [{ scale: 0.985 }] },
  secondary: { paddingVertical: 14, alignItems: 'center' },
  secondaryText: { color: colors.inkSoft, fontSize: 15, fontWeight: '600' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    borderRadius: radius.pill,
    paddingHorizontal: spacing.lg,
    paddingVertical: 9,
    borderWidth: 1.5,
  },
  chipOff: { backgroundColor: colors.surface, borderColor: colors.line },
  chipOn: { backgroundColor: colors.brand, borderColor: colors.brand, ...shadow.soft },
  chipText: { fontSize: 14, color: colors.inkSoft, fontWeight: '500' },
  chipTextOn: { color: colors.white, fontWeight: '700' },
});
