import { useCallback, useMemo } from 'react';
import { View, ScrollView, FlatList, StyleSheet, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { MapPin, ChevronRight, Plus, Search } from 'lucide-react-native';
import { AppText } from '@/components/app-text';
import { PressableScale } from '@/components/pressable-scale';
import { ChannelTile } from '@/components/partners/channel-tile';
import { useColors } from '@/hooks/use-theme';
import { useSports } from '@/hooks/use-sports';
import { useInitialLocation } from '@/hooks/use-initial-location';
import { fontSizes, fonts, spacing, radius } from '@/constants/theme';
import type { AppColors } from '@/constants/colors';
import { channelService, type ChannelListItem } from '@/services/channel-service';
import { conversationService } from '@/services/conversation-service';
import { discoveryService } from '@/services/discovery-service';

// Discussions tab (Scott 2026-12-09, board « Partenaires et Discussions »):
// the open channels get their own tab, out of the Partenaires hub. Yours first
// (carousel, new messages flagged), then those near you, then the most
// followed elsewhere. A newcomer (member of none) gets one line saying what it
// is for. Search and filters stay on the full page (partners/discussions).
// Joined discussions also stay in Messagerie, as before.

const TILE_W = 200;
const GAP = 12;
const MINE_LIMIT = 10;
const SECTION_LIMIT = 3;

export default function DiscussionsScreen() {
  const colors = useColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { data: sports } = useSports();
  const categoryOf = useCallback(
    (key: string) => (sports ?? []).find((s) => s.key === key)?.category,
    [sports],
  );

  // « Near » = around the dispo's base when there is one, else around me —
  // same centre as the old Partenaires hub.
  const { data: mine } = useQuery({ queryKey: ['my-dispo'], queryFn: () => discoveryService.getMyDispo() });
  const { currentLocation } = useInitialLocation();
  const center = useMemo(
    () => (mine ? { lng: mine.base_lng, lat: mine.base_lat } : currentLocation ? { lng: currentLocation[0], lat: currentLocation[1] } : null),
    [mine, currentLocation],
  );
  const { data: nearChannels } = useQuery({
    queryKey: ['channels', '', null, center?.lng, center?.lat],
    queryFn: () => channelService.search({ query: null, sportKey: null, nearLng: center?.lng ?? null, nearLat: center?.lat ?? null }),
    enabled: !!center,
  });
  const { data: allChannels, isLoading } = useQuery({
    queryKey: ['channels', '', null, undefined, undefined],
    queryFn: () => channelService.search({ query: null, sportKey: null, nearLng: null, nearLat: null }),
  });
  // Unread comes from the messaging hub (same cache as the Messagerie tab).
  const { data: conversations } = useQuery({
    queryKey: ['conversations'],
    queryFn: () => conversationService.getAll(),
  });
  const unread = useMemo(
    () => new Set((conversations ?? []).filter((c) => c.type === 'channel' && c.is_unread).map((c) => c.id)),
    [conversations],
  );

  const { myChannels, nearOnes, activeOnes } = useMemo(() => {
    const near = center ? nearChannels ?? [] : [];
    const seen = new Set<string>();
    const take = (list: ChannelListItem[]) => list.filter((c) => {
      if (seen.has(c.conversation_id)) return false;
      seen.add(c.conversation_id);
      return true;
    });
    const members = take([...near, ...(allChannels ?? [])].filter((c) => c.is_member));
    // Unread first, then the order the search gave (nearest / most followed).
    members.sort((a, b) => Number(unread.has(b.conversation_id)) - Number(unread.has(a.conversation_id)));
    return {
      myChannels: members.slice(0, MINE_LIMIT),
      nearOnes: take(near).slice(0, SECTION_LIMIT),
      activeOnes: take(allChannels ?? []).slice(0, SECTION_LIMIT),
    };
  }, [center, nearChannels, allChannels, unread]);

  const refresh = () => {
    void queryClient.refetchQueries({ queryKey: ['channels'] });
    void queryClient.refetchQueries({ queryKey: ['conversations'] });
  };
  const openChannel = (id: string) => router.push(`/(auth)/conversation/${id}`);
  const openAll = () => router.push('/(auth)/partners/discussions');
  const zoneLabel = mine ? mine.base_label : t('partenaires.zoneMe', { defaultValue: 'Autour de toi' });
  const isNewcomer = !isLoading && myChannels.length === 0;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingTop: insets.top + spacing.md, paddingBottom: spacing.xl * 2 }}
      refreshControl={<RefreshControl refreshing={false} onRefresh={refresh} tintColor={colors.cta} />}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <AppText style={styles.title} numberOfLines={1}>{t('tabs.discussions', { defaultValue: 'Discussions' })}</AppText>
        <View style={styles.zonePill}>
          <MapPin size={14} color={colors.cta} strokeWidth={2.4} />
          <AppText style={styles.zonePillText} numberOfLines={1}>{zoneLabel}</AppText>
        </View>
      </View>

      {isNewcomer ? (
        <AppText style={styles.lead}>
          {t('discussions.lead', { defaultValue: 'Parle sport avec ceux du coin : conditions du jour, plans, envies. Rejoins une discussion ou ouvre la tienne.' })}
        </AppText>
      ) : null}

      {/* Search and filters live on the full page. */}
      <PressableScale style={styles.search} onPress={openAll} accessibilityRole="button">
        <Search size={18} color={colors.textSecondary} strokeWidth={2.4} />
        <AppText style={styles.searchText} numberOfLines={1}>{t('discussions.search', { defaultValue: 'Chercher une discussion' })}</AppText>
      </PressableScale>

      {myChannels.length > 0 ? (
        <>
          <SectionHead styles={styles} accent={colors.cta} title={t('discussions.mine', { defaultValue: 'Mes discussions' })} count={myChannels.length} />
          <FlatList
            horizontal
            data={myChannels}
            keyExtractor={(c) => c.conversation_id}
            renderItem={({ item }) => (
              <ChannelTile
                item={item}
                categoryOf={categoryOf}
                width={TILE_W}
                badge={unread.has(item.conversation_id)
                  ? t('discussions.unread', { defaultValue: 'Nouveaux messages' })
                  : t('channels.member', { defaultValue: 'Membre' })}
                onPress={() => openChannel(item.conversation_id)}
              />
            )}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.carousel}
            ItemSeparatorComponent={() => <View style={{ width: GAP }} />}
            snapToInterval={TILE_W + GAP}
            decelerationRate="fast"
          />
        </>
      ) : null}

      {center ? (
        <>
          <SectionHead styles={styles} accent={colors.cta} title={t('partenaires.badgeNear', { defaultValue: 'Près de toi' })} onSeeAll={openAll} seeAllLabel={t('partenaires.seeAll', { defaultValue: 'Tout voir' })} />
          {nearOnes.length === 0 ? (
            <AppText style={styles.note}>{t('discussions.nearEmpty', { defaultValue: 'Aucune discussion près de toi pour l’instant. Ouvre la première !' })}</AppText>
          ) : (
            <View style={styles.list}>
              {nearOnes.map((c) => <ChannelTile key={c.conversation_id} item={c} categoryOf={categoryOf} onPress={() => openChannel(c.conversation_id)} />)}
            </View>
          )}
        </>
      ) : null}

      {activeOnes.length > 0 ? (
        <>
          <SectionHead styles={styles} accent={colors.cta} title={t('discussions.active', { defaultValue: 'Les plus actives' })} onSeeAll={openAll} seeAllLabel={t('partenaires.seeAll', { defaultValue: 'Tout voir' })} />
          <View style={styles.list}>
            {activeOnes.map((c) => <ChannelTile key={c.conversation_id} item={c} categoryOf={categoryOf} onPress={() => openChannel(c.conversation_id)} />)}
          </View>
        </>
      ) : null}

      <PressableScale style={styles.open} onPress={() => router.push('/(auth)/create-channel')} accessibilityRole="button">
        <Plus size={18} color={colors.cta} strokeWidth={2.6} />
        <AppText style={styles.openText}>{t('partenaires.openDiscussion', { defaultValue: 'Ouvrir une discussion' })}</AppText>
      </PressableScale>
    </ScrollView>
  );
}

function SectionHead({ styles, accent, title, count, onSeeAll, seeAllLabel }: {
  styles: ReturnType<typeof createStyles>;
  accent: string;
  title: string;
  count?: number;
  onSeeAll?: () => void;
  seeAllLabel?: string;
}) {
  return (
    <View style={styles.sectionHead}>
      <AppText style={styles.sectionTitle}>
        {title}{count !== undefined ? <AppText style={styles.sectionCount}>{`  ${count}`}</AppText> : null}
      </AppText>
      {onSeeAll ? (
        <PressableScale style={styles.seeAll} onPress={onSeeAll} hitSlop={8} accessibilityRole="button">
          <AppText style={styles.seeAllText}>{seeAllLabel}</AppText>
          <ChevronRight size={15} color={accent} strokeWidth={2.6} />
        </PressableScale>
      ) : null}
    </View>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, paddingHorizontal: spacing.md },
  title: { flexShrink: 0, color: colors.textPrimary, fontFamily: fonts.title, fontSize: 28, letterSpacing: -0.4 },
  zonePill: {
    flexDirection: 'row', alignItems: 'center', gap: 5, flexShrink: 1,
    backgroundColor: colors.cta + '1A', borderRadius: radius.full, paddingHorizontal: spacing.sm + 4, paddingVertical: 7,
  },
  zonePillText: { color: colors.cta, fontSize: fontSizes.sm - 1, fontWeight: '700', flexShrink: 1 },
  lead: { color: colors.textSecondary, fontSize: fontSizes.sm, lineHeight: 20, paddingHorizontal: spacing.md, marginTop: spacing.sm + 2 },
  search: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginHorizontal: spacing.md, marginTop: spacing.md - 2,
    backgroundColor: colors.surfaceAlt, borderRadius: radius.full, paddingHorizontal: spacing.md - 2, paddingVertical: 11,
  },
  searchText: { flex: 1, color: colors.textSecondary, fontSize: fontSizes.sm },
  sectionHead: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: spacing.md, marginTop: spacing.lg - 2, marginBottom: spacing.sm + 2,
  },
  sectionTitle: { flexShrink: 1, color: colors.textPrimary, fontFamily: fonts.title, fontSize: 20 },
  sectionCount: { color: colors.cta },
  seeAll: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  seeAllText: { color: colors.cta, fontSize: fontSizes.sm, fontWeight: '700' },
  note: { color: colors.textSecondary, fontSize: fontSizes.sm, lineHeight: 20, paddingHorizontal: spacing.md },
  carousel: { paddingHorizontal: spacing.md, paddingVertical: 6 },
  list: { paddingHorizontal: spacing.md, gap: 14 },
  open: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm,
    marginHorizontal: spacing.md, marginTop: spacing.lg, paddingVertical: spacing.sm + 4,
    borderRadius: radius.full, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.cta + '66',
  },
  openText: { color: colors.cta, fontSize: fontSizes.sm, fontWeight: '800' },
});
