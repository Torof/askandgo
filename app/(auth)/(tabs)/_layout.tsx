import { useEffect, useMemo, useState } from 'react';
import { View, Pressable, StyleSheet } from 'react-native';
import { Tabs, useRouter } from 'expo-router';
import { BottomTabBar, type BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { CommonActions, useIsFocused } from '@react-navigation/native';
import { useBottomSheetModalInternal } from '@gorhom/bottom-sheet';
import { Portal } from '@gorhom/portal';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Map, MessageCircle, MessagesSquare, Menu, UserSearch, ArrowLeft, Users, Plus, type LucideIcon } from 'lucide-react-native';
import { MenuSheet } from '@/components/menu-sheet';
import { AppText, useFontStyle } from '@/components/app-text';
import { useColors } from '@/hooks/use-theme';
import type { AppColors } from '@/constants/colors';
import { spacing, fontSizes, shadows } from '@/constants/theme';
import { PressableScale } from '@/components/pressable-scale';
import { notificationService } from '@/services/notification-service';
import { conversationService } from '@/services/conversation-service';
import { invitationService } from '@/services/invitation-service';
import { supabase } from '@/services/supabase';

// Active tab: the icon sits in a light accent pill (Scott 2026-10-23, option B),
// brand blue since 2026-10-30 (Scott: green is everywhere, the bar carries the dynamism).
function TabPill({ focused, children }: { focused: boolean; children: React.ReactNode }) {
  const colors = useColors();
  return (
    <View style={{ width: 58, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: focused ? colors.brand + '24' : 'transparent' }}>
      {children}
    </View>
  );
}

function TabIcon({ icon: IconComponent, focused }: { icon: LucideIcon; focused: boolean }) {
  const colors = useColors();
  return (
    <TabPill focused={focused}>
      <IconComponent
        size={24}
        color={focused ? colors.brand : colors.textSecondary}
        strokeWidth={focused ? 2.4 : 2}
      />
    </TabPill>
  );
}

// Notifications is askandgo's action center (requests, presence, transport) —
// Scott's call (2026-07-06): it stays a first-class tab, bell + count badge
function MessageTabIcon({ focused }: { focused: boolean }) {
  const colors = useColors();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const { data: conversations } = useQuery({
    queryKey: ['conversations-badge'],
    queryFn: () => conversationService.getAll(),
    refetchInterval: 30000,
  });
  // Demandes that live in this tab also deserve the dot (audit L4): pending
  // contact requests + activity invitations. Same cache keys as the hub screen.
  const { data: pendingRequests } = useQuery({
    queryKey: ['pending-requests'], queryFn: () => conversationService.getPendingReceived(), refetchInterval: 30000,
  });
  const { data: invitations } = useQuery({
    queryKey: ['invitations-received'], queryFn: () => invitationService.getMyInvitations(), refetchInterval: 30000,
  });
  // Notifications now live in this hub too (navbar refonte 2026-08-12).
  const { data: notifCount } = useQuery({
    queryKey: ['notifications-count'], queryFn: () => notificationService.getUnreadCount(), refetchInterval: 30000,
  });

  // Server-driven unread (00368): is_unread from the hub RPC (last_read_at),
  // plus any pending contact request / invitation / notification shown in this tab.
  const hasUnread = (conversations ?? []).some((c) => c.is_unread)
    || (pendingRequests?.length ?? 0) > 0
    || (invitations?.length ?? 0) > 0
    || (notifCount ?? 0) > 0;

  return (
    <TabPill focused={focused}>
      <View style={styles.bellContainer}>
        <MessageCircle size={24} color={focused ? colors.brand : colors.textSecondary} strokeWidth={focused ? 2.4 : 2} />
        {hasUnread && <View style={styles.dot} />}
      </View>
    </TabPill>
  );
}

// The map is the heart of the app: its tab is a round button in the middle of
// the bar, larger, half of it standing on the screen above (Scott 2026-12-09,
// board « Barre de navigation », version without label). The bar is the stock
// one (it still measures itself for useBottomTabBarHeight).
//
// The button is rendered through the bottom-sheet PORTAL, not in the bar: the
// map drawers live in that root portal, above the whole app, so a button inside
// the bar had its top half cut by any open drawer (Scott 2026-12-10). In the
// portal, with a zIndex, it sits on top of them. Only while the tabs are the
// focused screen — a pushed page must not carry it.
const BAR_H = 64; // tab bar height above the bottom inset
const CENTRE = 64;
const CENTRE_LIFT = 8; // circle centre this far below the bar's top edge
const OVERHANG = CENTRE / 2 - CENTRE_LIFT;

function CentreTabBar(props: BottomTabBarProps) {
  const colors = useColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t } = useTranslation();
  const { state, navigation } = props;
  const insets = useSafeAreaInsets();
  const { hostName } = useBottomSheetModalInternal();
  // The bar's context is the (tabs) screen of the parent stack: false as soon
  // as a page is pushed over the tabs.
  const tabsFocused = useIsFocused();
  const route = state.routes.find((r) => r.name === 'carte');
  const focused = state.routes[state.index]?.name === 'carte';
  const onPress = () => {
    if (!route) return;
    const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
    if (!focused && !event.defaultPrevented) {
      navigation.dispatch({ ...CommonActions.navigate(route), target: state.key });
    }
  };
  return (
    <>
      <BottomTabBar {...props} />
      {tabsFocused && (
        <Portal hostName={hostName}>
          <View
            style={[styles.centreSlot, { bottom: BAR_H + insets.bottom + OVERHANG - CENTRE }]}
            pointerEvents="box-none"
          >
            <PressableScale
              style={[styles.centre, focused ? styles.centreOn : styles.centreOff]}
              onPress={onPress}
              accessibilityRole="button"
              accessibilityLabel={t('tabs.carte')}
              accessibilityState={{ selected: focused }}
            >
              <Map size={29} color={focused ? colors.onCta : colors.textPrimary} strokeWidth={2.3} />
            </PressableScale>
          </View>
        </Portal>
      )}
    </>
  );
}

export default function TabsLayout() {
  const colors = useColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const font = useFontStyle();
  const queryClient = useQueryClient();

  // Needed to scope the realtime subscriptions below to this user.
  const { data: currentUserId } = useQuery({
    queryKey: ['currentUser-id'],
    queryFn: async () => (await supabase.auth.getUser()).data.user?.id,
  });

  // Realtime invalidation for the persistent tab-bar badges. Mounted at
  // the layout level (not inside the animated tab-icon components) so it
  // doesn't race with their wiggle Animated.sequence — that race was the
  // root of the launch-time crash on the original slice 2.
  //
  // Both subscriptions are filtered per-user so the realtime server only
  // forwards events that match this user. Without the filter, every event
  // on these tables would be broadcast to every subscriber — RLS gates
  // realtime.messages access but doesn't suppress the broadcast itself,
  // leaking event-timing metadata. AUDIT_SECURITY_2 M1.
  // Migration 00184 ensures both tables are in supabase_realtime.
  useEffect(() => {
    if (!currentUserId) return;
    // supabase.channel() dedupes by topic and, on a fast remount, returns a
    // channel that is still subscribed (removeChannel unsubscribes async).
    // Calling .on() on an already-subscribed channel throws ("cannot add
    // postgres_changes callbacks ... after subscribe()"). So bind + subscribe
    // ONLY when the channel is freshly created ('closed'); otherwise reuse the
    // live one as-is (its callbacks invalidate the same queries).
    const channel = supabase.channel(`tabs-badges:${currentUserId}`);
    if ((channel.state as string) === 'closed') {
      channel
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'notifications',
            filter: `user_id=eq.${currentUserId}`,
          },
          () => {
            queryClient.invalidateQueries({ queryKey: ['notifications'] });
            queryClient.invalidateQueries({ queryKey: ['notifications-count'] });
          },
        )
        .subscribe();
    }
    // Unified store (00359): incoming-message liveness is an 'inbox' broadcast
    // on my personal topic (RLS: strictly self). Single subscriber app-wide —
    // the messagerie screen relies on these invalidations.
    const inboxChannel = supabase.channel(`user:${currentUserId}`, { config: { private: true } });
    if ((inboxChannel.state as string) === 'closed') {
      inboxChannel
        .on('broadcast', { event: 'inbox' }, () => {
          queryClient.invalidateQueries({ queryKey: ['conversations'] });
          queryClient.invalidateQueries({ queryKey: ['conversations-badge'] });
        })
        .subscribe();
    }
    return () => {
      supabase.removeChannel(channel);
      supabase.removeChannel(inboxChannel);
    };
  }, [queryClient, currentUserId]);

  const [menuOpen, setMenuOpen] = useState(false);
  const router = useRouter();

  return (
    <>
    <Tabs
      // The map stays home: first screen opened, and Android back from another
      // tab returns to it (it is no longer the first tab in the bar).
      initialRouteName="carte"
      backBehavior="initialRoute"
      tabBar={(props) => <CentreTabBar {...props} />}
      screenListeners={{
        // An open MenuSheet must not survive a tab switch — pressing any
        // OTHER tab closes it (the menu tab's own press re-opens it).
        tabPress: (e) => {
          if (!String(e.target ?? '').startsWith('menu')) setMenuOpen(false);
        },
      }}
      screenOptions={{
        tabBarStyle: {
          backgroundColor: colors.background,
          borderTopColor: colors.surface,
          height: BAR_H + insets.bottom,
          paddingBottom: insets.bottom + 4,
          paddingTop: 8,
        },
        tabBarShowLabel: true,
        tabBarLabelStyle: font({ fontSize: 11, fontWeight: '700' }),
        tabBarActiveTintColor: colors.textPrimary,
        tabBarInactiveTintColor: colors.textSecondary,
        headerStyle: {
          backgroundColor: colors.background,
        },
        headerShadowVisible: false,
        headerTintColor: colors.textPrimary,
      }}
    >
      {/* Bar order (Scott 2026-12-09): Partenaires · Discussions · (Carte) · Messagerie · Menu. */}
      <Tabs.Screen
        name="partenaires"
        options={{
          title: t('tabs.partenaires', { defaultValue: 'Partenaires' }),
          // The page draws its own large title (refonte 2026-10-23) — no header, no back arrow on a root tab.
          headerShown: false,
          tabBarIcon: ({ focused }) => <TabIcon icon={UserSearch} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="discussions"
        options={{
          title: t('tabs.discussions', { defaultValue: 'Discussions' }),
          headerShown: false,
          tabBarIcon: ({ focused }) => <TabIcon icon={MessagesSquare} focused={focused} />,
        }}
      />
      {/* The map's slot stays empty in the bar: CentreTabBar draws its button on top. */}
      <Tabs.Screen
        name="carte"
        options={{
          title: t('tabs.carte'),
          headerShown: false,
          tabBarButton: ({ style }) => <View style={style} pointerEvents="none" />,
        }}
      />
      {/* Mes activités absorbed into the menu (navbar refonte lot 3) — off the
          bar, route alive. */}
      <Tabs.Screen name="mes-activites" options={{
        title: t('tabs.mesActivites'), href: null,
        headerLeft: () => (
          <Pressable onPress={() => router.navigate('/(auth)/(tabs)/carte')} hitSlop={8} style={{ paddingLeft: 14, paddingRight: 8 }}>
            <ArrowLeft size={24} color={colors.textPrimary} strokeWidth={2.2} />
          </Pressable>
        ),
      }} />
      {/* Notifications folded into the messaging hub (navbar refonte 2026-08-12).
          Route kept off the bar so any direct navigation still resolves. */}
      <Tabs.Screen name="notifications" options={{ href: null }} />
      <Tabs.Screen
        name="messagerie"
        options={{
          title: t('tabs.messagerie'),
          headerLeft: () => (
            <Pressable onPress={() => router.navigate('/(auth)/(tabs)/carte')} hitSlop={8} style={{ paddingLeft: 14, paddingRight: 8 }}>
              <ArrowLeft size={24} color={colors.textPrimary} strokeWidth={2.2} />
            </Pressable>
          ),
          // New group lives in the header (2026-10-30): in the tab row it was
          // pushed off-screen by the tabs and their counters. Icon + label —
          // a bare people icon doesn't say « create ».
          headerRight: () => (
            <Pressable
              onPress={() => router.push('/(auth)/create-group')}
              hitSlop={8}
              accessibilityRole="button"
              style={styles.headerAction}
            >
              <View>
                <Users size={18} color={colors.cta} strokeWidth={2.4} />
                <View style={styles.headerActionPlus}>
                  <Plus size={9} color={colors.onCta} strokeWidth={3.5} />
                </View>
              </View>
              <AppText style={styles.headerActionText}>{t('group.createTitle', { defaultValue: 'Nouveau groupe' })}</AppText>
            </Pressable>
          ),
          tabBarIcon: ({ focused }) => <MessageTabIcon focused={focused} />,
        }}
      />
      {/* Menu tab — press intercepted: opens the MenuSheet instead of
          navigating (the menu.tsx screen is a null stub). */}
      <Tabs.Screen
        name="menu"
        options={{
          title: t('tabs.menu', { defaultValue: 'Menu' }),
          tabBarIcon: () => <TabIcon icon={Menu} focused={menuOpen} />,
        }}
        listeners={{
          tabPress: (e) => {
            e.preventDefault();
            setMenuOpen((o) => !o);
          },
        }}
      />
      {/* Absorbed into the menu sheet — hidden from the bar, route alive. */}
      <Tabs.Screen
        name="profil"
        options={{
          title: t('tabs.profil'), href: null,
          headerLeft: () => (
            <Pressable onPress={() => router.navigate('/(auth)/(tabs)/carte')} hitSlop={8} style={{ paddingLeft: 14, paddingRight: 8 }}>
              <ArrowLeft size={24} color={colors.textPrimary} strokeWidth={2.2} />
            </Pressable>
          ),
        }}
      />
    </Tabs>

    <MenuSheet open={menuOpen} onClose={() => setMenuOpen(false)} />
    </>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  headerAction: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingRight: spacing.md - 2, paddingLeft: spacing.sm },
  // Small « + » badge on the group icon — lucide has no users-plus glyph.
  headerActionPlus: {
    position: 'absolute', right: -5, bottom: -4, width: 13, height: 13, borderRadius: 7,
    backgroundColor: colors.cta, borderWidth: 1.5, borderColor: colors.background,
    alignItems: 'center', justifyContent: 'center',
  },
  headerActionText: { color: colors.cta, fontSize: fontSizes.sm, fontWeight: '700' },
  centreSlot: { position: 'absolute', left: 0, right: 0, alignItems: 'center', zIndex: 1000 },
  centre: {
    width: CENTRE, height: CENTRE, borderRadius: CENTRE / 2, borderWidth: 4, borderColor: colors.background,
    alignItems: 'center', justifyContent: 'center', ...shadows.cardFirm,
  },
  centreOn: { backgroundColor: colors.brand },
  centreOff: { backgroundColor: colors.background },
  bellContainer: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    position: 'absolute',
    top: -2,
    right: -4,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.error,
  },
});
