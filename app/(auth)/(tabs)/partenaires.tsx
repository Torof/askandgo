import { useCallback, useMemo } from 'react';
import { View, ScrollView, StyleSheet, RefreshControl } from 'react-native';
import { AppText } from '@/components/app-text';
import { useRouter, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { MapPin, ChevronRight, CalendarDays, Mountain } from 'lucide-react-native';
import { useColors } from '@/hooks/use-theme';
import { fontSizes, fonts, spacing, radius } from '@/constants/theme';
import type { AppColors } from '@/constants/colors';
import { discoveryService, type DiscoveryCard } from '@/services/discovery-service';
import { useSports } from '@/hooks/use-sports';
import { PressableScale } from '@/components/pressable-scale';
import { DispoCardCompact, formatPeriod } from '@/components/partners/dispo-card-compact';
import { radiusLabel } from '@/components/partners/my-dispo-hero';
import { usePartnersPagerStore } from '@/store/partners-pager-store';

// Partenaires tab (Scott 2026-12-09, board « Partenaires et Discussions »):
// only the partner search now — the discussions have their own tab. No dispo
// yet → one card explaining it, with the button to post one (no demo profiles:
// they read as fake on a young app). A dispo → your line, then the people who
// match, as a vertical list. The full card and filters stay on the Découverte
// page behind « Tout voir ».

const LIST_LIMIT = 10;

export default function PartenairesScreen() {
  const colors = useColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const setPagerIds = usePartnersPagerStore((s) => s.setUserIds);

  const { data: sports } = useSports();
  const categoryOf = useCallback(
    (key: string) => (sports ?? []).find((s) => s.key === key)?.category,
    [sports],
  );

  const { data: mine } = useQuery({ queryKey: ['my-dispo'], queryFn: () => discoveryService.getMyDispo() });
  const active = mine?.is_active === true;
  const { data: cards } = useQuery({
    queryKey: ['discovery-cards'],
    queryFn: () => discoveryService.getCards(),
    enabled: active,
  });

  // The list refreshes on focus (« Envoyée » must become « Discuter », audit M1).
  useFocusEffect(useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ['discovery-cards'] });
  }, [queryClient]));

  const refresh = () => {
    void queryClient.refetchQueries({ queryKey: ['my-dispo'] });
    void queryClient.refetchQueries({ queryKey: ['discovery-cards'] });
  };

  const allCards = useMemo(() => cards ?? [], [cards]);
  const shownCards = allCards.slice(0, LIST_LIMIT);
  const openDiscovery = () => router.push(mine ? '/(auth)/partners/dispos' : '/(auth)/discovery-compose');
  const openCard = (list: DiscoveryCard[], userId: string) => {
    setPagerIds(list.map((c) => c.user_id));
    router.push({ pathname: '/(auth)/partners/dispo', params: { userId } });
  };

  const zoneLabel = mine
    ? `${mine.base_label} · ${radiusLabel(mine.radius_km, t('discovery.radiusAny', { defaultValue: 'Peu importe' }))}`
    : t('partenaires.zoneMe', { defaultValue: 'Autour de toi' });
  const sportNames = (mine?.sport_keys ?? []).map((k) => t(`sports.${k}`, { defaultValue: k })).join(', ');

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingTop: insets.top + spacing.md, paddingBottom: spacing.xl }}
      refreshControl={<RefreshControl refreshing={false} onRefresh={refresh} tintColor={colors.cta} />}
    >
      {/* Title + zone on one line */}
      <View style={styles.header}>
        <AppText style={styles.title} numberOfLines={1}>{t('partenaires.title', { defaultValue: 'Partenaires' })}</AppText>
        <PressableScale style={styles.zonePill} onPress={() => router.push('/(auth)/discovery-compose')} accessibilityRole="button">
          <MapPin size={14} color={colors.cta} strokeWidth={2.4} />
          <AppText style={styles.zonePillText} numberOfLines={1}>{zoneLabel}</AppText>
        </PressableScale>
      </View>

      {!mine ? (
        // First day: what it is, in one card, and the one thing to do.
        <View style={styles.hero}>
          <AppText style={styles.heroTitle}>{t('partenaires.heroTitle', { defaultValue: 'Trouve avec qui partir' })}</AppText>
          <AppText style={styles.heroBody}>
            {t('partenaires.heroBody', { defaultValue: 'Dis quel sport, où et quand. On te montre les gens qui cherchent la même chose, au même endroit, aux mêmes dates.' })}
          </AppText>
          <View style={styles.heroSteps}>
            <View style={styles.heroStep}><CalendarDays size={14} color="#FFFFFF" strokeWidth={2.4} /><AppText style={styles.heroStepText}>{t('partenaires.heroDates', { defaultValue: 'Tes dates' })}</AppText></View>
            <View style={styles.heroStep}><MapPin size={14} color="#FFFFFF" strokeWidth={2.4} /><AppText style={styles.heroStepText}>{t('partenaires.heroZone', { defaultValue: 'Ta zone' })}</AppText></View>
            <View style={styles.heroStep}><Mountain size={14} color="#FFFFFF" strokeWidth={2.4} /><AppText style={styles.heroStepText}>{t('partenaires.heroSports', { defaultValue: 'Tes sports' })}</AppText></View>
          </View>
          <PressableScale style={styles.heroCta} onPress={() => router.push('/(auth)/discovery-compose')} accessibilityRole="button">
            <AppText style={styles.heroCtaText}>{t('partenaires.heroCta', { defaultValue: 'Poser ma dispo' })}</AppText>
          </PressableScale>
        </View>
      ) : (
        <>
          {/* Ta dispo, one line — the full card lives on the Découverte page */}
          <PressableScale style={styles.dispoLine} onPress={openDiscovery} accessibilityRole="button">
            <View style={[styles.dot, { backgroundColor: active ? colors.cta : colors.textMuted }]} />
            <View style={styles.dispoLineText}>
              <AppText style={styles.dispoLineTitle} numberOfLines={1}>
                {active
                  ? t('partenaires.lineLive', { defaultValue: 'Ta dispo · en ligne' })
                  : t('partenaires.linePaused', { defaultValue: 'Ta dispo · en pause' })}
              </AppText>
              <AppText style={styles.dispoLineSub} numberOfLines={1}>
                {`${formatPeriod(mine.window_start, mine.window_end)} · ${sportNames}`}
              </AppText>
            </View>
            <ChevronRight size={18} color="#FFFFFF" strokeWidth={2.6} />
          </PressableScale>

          <SectionHead
            styles={styles}
            accent={colors.cta}
            title={t('partenaires.matches', { defaultValue: 'Ils cherchent comme toi' })}
            count={active && allCards.length > 0 ? allCards.length : undefined}
            onSeeAll={openDiscovery}
            seeAllLabel={t('partenaires.seeAll', { defaultValue: 'Tout voir' })}
          />
          {!active ? (
            <AppText style={styles.note}>{t('partenaires.disposPaused', { defaultValue: 'Ta dispo est en pause. Remets-la en ligne pour voir qui cherche la même chose que toi.' })}</AppText>
          ) : shownCards.length === 0 ? (
            <AppText style={styles.note}>{t('partenaires.disposEmpty', { defaultValue: 'Personne pour l’instant. Élargis ta zone ou tes dates pour croiser plus de monde.' })}</AppText>
          ) : (
            <View style={styles.list}>
              {shownCards.map((card) => (
                <DispoCardCompact key={card.user_id} card={card} categoryOf={categoryOf} onPress={() => openCard(allCards, card.user_id)} />
              ))}
            </View>
          )}
        </>
      )}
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

  dispoLine: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm + 2, marginHorizontal: spacing.md, marginTop: spacing.md - 2,
    paddingHorizontal: spacing.sm + 6, paddingVertical: spacing.sm + 4, borderRadius: 16, backgroundColor: colors.heroInk,
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
  dispoLineText: { flex: 1, minWidth: 0, gap: 2 },
  dispoLineTitle: { color: '#FFFFFF', fontSize: fontSizes.md - 1, fontWeight: '700' },
  dispoLineSub: { color: 'rgba(255,255,255,0.72)', fontSize: fontSizes.xs },

  sectionHead: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: spacing.md, marginTop: spacing.lg - 2, marginBottom: spacing.sm + 2,
  },
  sectionTitle: { flexShrink: 1, color: colors.textPrimary, fontFamily: fonts.title, fontSize: 20 },
  sectionCount: { color: colors.cta },
  seeAll: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  seeAllText: { color: colors.cta, fontSize: fontSizes.sm, fontWeight: '700' },
  note: { color: colors.textSecondary, fontSize: fontSizes.sm, lineHeight: 20, paddingHorizontal: spacing.md },
  list: { paddingHorizontal: spacing.md, gap: 12 },
  hero: {
    marginHorizontal: spacing.md, marginTop: spacing.md - 2, padding: spacing.md, gap: spacing.sm + 2,
    borderRadius: 18, backgroundColor: colors.heroInk,
  },
  heroTitle: { color: '#FFFFFF', fontSize: fontSizes.lg, fontWeight: '800' },
  heroBody: { color: 'rgba(255,255,255,0.8)', fontSize: fontSizes.sm - 0.5, lineHeight: 20 },
  heroSteps: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  heroStep: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: radius.full, paddingHorizontal: 10, paddingVertical: 5,
  },
  heroStepText: { color: '#FFFFFF', fontSize: fontSizes.xs, fontWeight: '600' },
  heroCta: { alignSelf: 'flex-start', backgroundColor: '#FFFFFF', borderRadius: radius.full, paddingHorizontal: 18, paddingVertical: 10 },
  heroCtaText: { color: colors.heroInk, fontSize: fontSizes.sm, fontWeight: '800' },
});
