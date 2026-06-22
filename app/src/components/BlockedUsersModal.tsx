import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { BlockedUserView } from '@sharelove/shared';

import { api } from '../api/endpoints';
import { colors, radius, spacing } from '../theme/theme';

export function BlockedUsersModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}): JSX.Element {
  const [users, setUsers] = useState<BlockedUserView[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setLoading(true);
    setError(null);
    void api.listBlockedUsers().then((res) => {
      setLoading(false);
      if (res.ok) setUsers(res.data);
      else setError(res.error.message);
    });
  }, [visible]);

  const unblock = async (userId: string): Promise<void> => {
    const res = await api.unblockUser(userId);
    if (res.ok) setUsers((current) => current.filter((user) => user.id !== userId));
    else setError(res.error.message);
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>차단 사용자 관리</Text>
          <Pressable onPress={onClose} hitSlop={12}>
            <Ionicons name="close" size={26} color={colors.ink} />
          </Pressable>
        </View>

        {loading ? (
          <ActivityIndicator style={styles.center} color={colors.brand} />
        ) : (
          <FlatList
            data={users}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.list}
            ListEmptyComponent={
              <Text style={styles.empty}>
                {error ?? '차단한 사용자가 없습니다.'}
              </Text>
            }
            renderItem={({ item }) => (
              <View style={styles.row}>
                {item.profileImageUrl !== null ? (
                  <Image source={{ uri: item.profileImageUrl }} style={styles.avatar} />
                ) : (
                  <View style={styles.avatarFallback}>
                    <Text style={styles.avatarText}>{item.name.slice(0, 1) || '?'}</Text>
                  </View>
                )}
                <Text style={styles.name}>{item.name || '알 수 없는 사용자'}</Text>
                <Pressable style={styles.unblock} onPress={() => void unblock(item.id)}>
                  <Text style={styles.unblockText}>차단 해제</Text>
                </Pressable>
              </View>
            )}
          />
        )}
        {error !== null && users.length > 0 && <Text style={styles.error}>{error}</Text>}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg, paddingTop: spacing.xxl },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.xl,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  title: { color: colors.ink, fontSize: 20, fontWeight: '800' },
  center: { flex: 1 },
  list: { padding: spacing.xl, gap: spacing.md, flexGrow: 1 },
  empty: { color: colors.muted, textAlign: 'center', marginTop: spacing.xxl },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
  },
  avatar: { width: 48, height: 48, borderRadius: 24 },
  avatarFallback: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: colors.brand, fontWeight: '800' },
  name: { flex: 1, color: colors.ink, fontWeight: '700' },
  unblock: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.pill,
  },
  unblockText: { color: colors.inkSoft, fontSize: 12, fontWeight: '700' },
  error: { color: colors.brand, textAlign: 'center', padding: spacing.md },
});
