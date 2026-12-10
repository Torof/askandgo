import { useCallback, useEffect, useMemo, useRef } from 'react';
import { View, Pressable, StyleSheet } from 'react-native';
import { AppText } from '@/components/app-text';
import { BottomSheetModal, BottomSheetView } from '@gorhom/bottom-sheet';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBottomTabBarHeight } from '@react-navigation/bottom-tabs';
import { useQuery } from '@tanstack/react-query';
import type { ActivityMark } from '@/hooks/use-my-activity-marks';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react-native';
import { fontSizes, spacing, radius, shadows } from '@/constants/theme';
import { type AppColors } from '@/constants/colors';
import { useColors } from '@/hooks/use-theme';
import { type NearbyActivity } from '@/services/activity-service';
import { transportService } from '@/services/transport-service';
import { FavoriteButton } from './favorite-button';
import { ActivitySummary } from './activity-summary';
import { sportCategoryColor } from '@/utils/sport-category-color';

// UA (peer outing) drawer — a pure TEASER (Scott, 2026-07-05): what catches the
// eye + what decides "do I want to know more", nothing else. Joining and the
// member surfaces (chat / covoiturage / matos) live on the full page behind the
// single CTA — opening the page to join is what makes people discover those
// tabs. No map inside (the pin is literally visible above the drawer); the one
// org signal shown pre-join is the carpool summary (get_transport_summary is
// deliberately readable by non-participants, audit 00196) because "can I even
// get there" IS decision info. Content is short, so one content-hugging height
// (enableDynamicSizing) instead of the PP/RA two-stage collapse; same modal
// shell (present/dismiss, lip border, sheet shadow, above the tab bar).


interface Props {
  // The selected activity, or null. Always mounted; present()/dismiss() follow.
  activity: NearbyActivity | null;
  onClose: () => void;
  // CTA → the full activity page.
  onOpen: (activity: NearbyActivity) => void;
  // Your relation to the outing — a pill beside the sport chip (Scott 2026-11-03).
  mark?: ActivityMark | null;
}

export function ActivitySheet({ activity, onClose, onOpen, mark }: Props) {
  const { t } = useTranslation();
  const colors = useColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const modalRef = useRef<BottomSheetModal>(null);
  const insets = useSafeAreaInsets();
  const tabBarHeight = useBottomTabBarHeight();

  useEffect(() => {
    if (activity) modalRef.current?.present();
    else modalRef.current?.dismiss();
  }, [activity]);

  // Pull the drawer up = open the page (Scott 2026-12-09). A full-height snap
  // point sits above the content-hugging one; the moment a drag heads for it
  // (toIndex 1), we open the page instead of parking a tall empty sheet.
  const snapPoints = useMemo(() => ['100%'], []);
  const openRef = useRef<(() => void) | null>(null);
  openRef.current = activity ? () => onOpen(activity) : null;
  const handleAnimate = useCallback((_from: number, to: number) => {
    if (to === 1) openRef.current?.();
  }, []);

  const accent = activity ? sportCategoryColor(activity.sport_category, colors.cta) : colors.cta;

  const { data: transportSummary = [] } = useQuery({
    queryKey: ['transport-summary', activity?.id],
    queryFn: () => transportService.getSummary(activity!.id),
    enabled: !!activity,
  });
  const carRows = transportSummary.filter((r) => r.transport_type === 'car');
  const carSeats = carRows.reduce((sum, r) => sum + (r.total_seats ?? 0), 0);
  const carCities = [...new Set(carRows.flatMap((r) => r.cities ?? []))];

  return (
    <BottomSheetModal
      ref={modalRef}
      topInset={insets.top}
      bottomInset={tabBarHeight}
      enablePanDownToClose
      enableDynamicSizing
      snapPoints={snapPoints}
      onAnimate={handleAnimate}
      onDismiss={onClose}
      backgroundStyle={styles.bg}
      handleComponent={() => (
        <View style={styles.handle}>
          <View style={styles.grabber} />
        </View>
      )}
    >
      <BottomSheetView style={styles.content}>
        {activity ? (
          <>
            <Pressable
              style={styles.closeBtn}
              onPress={() => modalRef.current?.dismiss()}
              hitSlop={8}
              accessibilityLabel={t('common.close', { defaultValue: 'Fermer' })}
            >
              <X size={22} color={colors.textPrimary} strokeWidth={2.4} />
            </Pressable>
            <FavoriteButton kind="activity" id={activity.id} size={21} style={styles.favBtn} />

            {/* Tap anywhere on the drawer = open the page (Scott 2026-12-09:
                the drawer must never cost an extra step). The close / favourite
                buttons above are their own pressables and win the touch. */}
            <Pressable onPress={() => onOpen(activity)} accessibilityRole="button">
              <ActivitySummary activity={activity} carSeats={carSeats} carCities={carCities} mark={mark} titleLines={2} />
            </Pressable>

            <Pressable
              style={[styles.cta, { backgroundColor: accent, shadowColor: accent }]}
              onPress={() => onOpen(activity)}
              hitSlop={8}
            >
              <AppText style={styles.ctaText}>{t('map.seeActivity', { defaultValue: 'Voir la sortie' })} →</AppText>
            </Pressable>
          </>
        ) : null}
      </BottomSheetView>
    </BottomSheetModal>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  bg: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    ...shadows.sheet,
  },
  handle: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 6,
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: colors.borderMuted,
  },
  grabber: { height: 4, width: 40, borderRadius: 2, backgroundColor: colors.textMuted },
  content: {
    paddingHorizontal: spacing.lg,
    // +8 (Scott 2026-12-10): the raised centre map button overhangs the bar by
    // 24 — at 24 it grazed « Voir la sortie », this leaves a small gap.
    paddingBottom: spacing.lg + spacing.sm,
    gap: spacing.sm,
  },
  closeBtn: { position: 'absolute', top: 2, right: spacing.lg, zIndex: 1, padding: 2 },
  favBtn: { position: 'absolute', top: 2, right: spacing.lg + 34, zIndex: 1, padding: 2 },
  // "GPX" pill next to the difficulty — signals the outing carries a trace
  // (non-members can't open the map, so this is their only cue). Tinted with
  // the sport accent inline.
  // Same visual language as the PP Aperçu "Voir tout →" links, one size up —
  // it's the teaser's primary action, not a section accessory.
  // Same grammar as the detail screen's join button — solid fill, lg
  // radius, soft tinted shadow — tinted per-activity with the sport
  // accent (bg + shadowColor applied inline).
  cta: {
    marginTop: spacing.sm,
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
    alignItems: 'center',
    shadowOpacity: 0.35,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 5,
  },
  ctaText: { color: '#FFFFFF', fontSize: fontSizes.md, fontWeight: '800' },
});
