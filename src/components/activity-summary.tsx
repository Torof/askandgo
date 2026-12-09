import { useMemo } from 'react';
import { View, Pressable, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';
import { Calendar, BarChart2, MapPin, Car, Users, Clock, Lock, Route, Check, Flag, Hourglass } from 'lucide-react-native';
import { AppText } from '@/components/app-text';
import { SportIcon } from '@/components/sport-icon';
import { fontSizes, spacing, radius } from '@/constants/theme';
import { type AppColors } from '@/constants/colors';
import { useColors } from '@/hooks/use-theme';
import { type NearbyActivity } from '@/services/activity-service';
import { type ActivityMark } from '@/hooks/use-my-activity-marks';
import { sportCategoryColor } from '@/utils/sport-category-color';
import { formatDifficultySignal, formatLevelRange } from '@/constants/sport-levels';
import { getRemainingPlaces } from '@/utils/activity-status';
import { formatInterval, multiDayRange } from '@/utils/activity-time';

interface Props {
  activity: NearbyActivity;
  /** Car seats offered + departure cities (transport summary, car rows only). */
  carSeats: number;
  carCities: string[];
  /** Joined / mine / pending pill beside the sport chip (map drawer only). */
  mark?: ActivityMark | null;
  /** Tapping the carpool line (page: jump to the Transport tab). */
  onCarpoolPress?: () => void;
  /** Clamp the title (drawer: 2); the page shows it whole. */
  titleLines?: number;
  /** Sport chip + kind line. The page puts them on its map instead (2026-12-09). */
  showHeader?: boolean;
}

// The UA drawer's block — sport chip, kind line, title, one fact per line with
// icons in the universe colour. Scott 2026-12-09: the drawer read better than
// the page it opened, so the page now OPENS on this same block. Shared so the
// two can never drift apart.
export function ActivitySummary({ activity, carSeats, carCities, mark, onCarpoolPress, titleLines, showHeader = true }: Props) {
  const { t, i18n } = useTranslation();
  const colors = useColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const accent = sportCategoryColor(activity.sport_category, colors.cta);

  // Level AND distance / D+ on one line — the signal alone hid the level
  // whenever a distance was set.
  const level = formatLevelRange(activity.level, activity.level_max);
  const signal = formatDifficultySignal(activity.sport_key, activity.level, activity.distance_km, activity.elevation_gain_m, activity.level_max);
  const levelLine = [level, signal !== level ? signal : ''].filter(Boolean).join(' · ');
  const remaining = getRemainingPlaces(activity.max_participants, activity.participant_count);
  const isOpenCount = activity.max_participants === null;
  const isFull = !isOpenCount && remaining <= 0;
  const hasTrace = !!(activity.has_trace || activity.trace_geojson);
  const duration = formatInterval(activity.duration);

  const carpool = carSeats > 0 ? (
    <>
      <Car size={15} color={accent} strokeWidth={2.2} />
      <AppText style={styles.infoText} numberOfLines={1}>
        {t('map.carpoolSeats', { defaultValue: '{{n}} places en covoit', n: carSeats, count: carSeats })}
        {carCities.length > 0 ? ` · ${t('map.carpoolFrom', { defaultValue: 'dép.' })} ${carCities.slice(0, 2).join(', ')}${carCities.length > 2 ? '…' : ''}` : ''}
      </AppText>
    </>
  ) : null;

  return (
    <View style={styles.block}>
      {showHeader ? (
        <>
          <View style={styles.chipRow}>
            <View style={[styles.sportChip, { borderColor: accent, backgroundColor: accent + '18' }]}>
              <SportIcon sportKey={activity.sport_key} size={15} color={accent} />
              <AppText style={[styles.sportChipText, { color: accent }]} numberOfLines={1}>
                {t(`sports.${activity.sport_key}`, { defaultValue: activity.sport_key })}
              </AppText>
            </View>
            {/* Same three states as the pin badge: solid green when joined,
                tinted when it's yours, grey while the request waits. */}
            {mark === 'joined' ? (
              <View style={[styles.markPill, { backgroundColor: colors.pinJoined }]}>
                <Check size={12} color={colors.onCta} strokeWidth={3.2} />
                <AppText style={[styles.markPillText, { color: colors.onCta }]}>{t('map.markJoined', { defaultValue: 'Rejoint' })}</AppText>
              </View>
            ) : mark === 'mine' ? (
              <View style={[styles.markPill, { backgroundColor: colors.cta + '1F' }]}>
                <Flag size={12} color={colors.cta} strokeWidth={2.6} />
                <AppText style={[styles.markPillText, { color: colors.cta }]}>{t('map.markMine', { defaultValue: 'Ta sortie' })}</AppText>
              </View>
            ) : mark === 'pending' ? (
              <View style={[styles.markPill, { backgroundColor: colors.surfaceAlt }]}>
                <Hourglass size={12} color={colors.textSecondary} strokeWidth={2.4} />
                <AppText style={[styles.markPillText, { color: colors.textSecondary }]}>{t('map.markPending', { defaultValue: 'Demande envoyée' })}</AppText>
              </View>
            ) : null}
          </View>
          <View style={styles.kindRow}>
            {(activity.visibility === 'private_link' || activity.visibility === 'private_link_approval') && (
              <Lock size={12} color="#B45309" strokeWidth={2.6} />
            )}
            <AppText style={[styles.kindLine, { color: accent }]} numberOfLines={1}>
              {t('map.peerOuting', { defaultValue: 'Sortie entre passionnés' })}
            </AppText>
          </View>
        </>
      ) : null}

      <AppText style={styles.title} numberOfLines={titleLines}>{activity.title}</AppText>

      <View style={styles.infoRow}>
        <Calendar size={15} color={accent} strokeWidth={2.2} />
        <AppText style={styles.infoText}>
          {multiDayRange(activity.starts_at, activity.duration)
            ?? dayjs(activity.starts_at).locale(i18n.language).format(t('format.dateTimeAt', { defaultValue: 'ddd D MMM [à] H[h]mm' }))}
        </AppText>
      </View>

      {duration ? (
        <View style={styles.infoRow}>
          <Clock size={15} color={accent} strokeWidth={2.2} />
          <AppText style={styles.infoText}>{duration}</AppText>
        </View>
      ) : null}

      {(levelLine || hasTrace) ? (
        <View style={styles.infoRow}>
          <BarChart2 size={15} color={accent} strokeWidth={2.2} />
          {levelLine ? (
            <AppText style={styles.infoText} numberOfLines={2}>{levelLine}</AppText>
          ) : (
            <View style={{ flex: 1 }} />
          )}
          {hasTrace ? (
            <View style={[styles.gpxPill, { borderColor: accent, backgroundColor: accent + '18' }]}>
              <Route size={11} color={accent} strokeWidth={2.6} />
              <AppText style={[styles.gpxPillText, { color: accent }]}>GPX</AppText>
            </View>
          ) : null}
        </View>
      ) : null}

      <View style={styles.infoRow}>
        <Users size={15} color={accent} strokeWidth={2.2} />
        <AppText style={[styles.infoText, isFull && { color: colors.error }]} numberOfLines={1}>
          {isOpenCount
            ? `${activity.participant_count} ${t('map.participantsOpen', { defaultValue: 'participants · ouverte à tous' })}`
            : isFull
              ? t('map.full', { defaultValue: 'Complet' })
              : t('map.spotsLeft', { defaultValue: '{{n}} places restantes', n: remaining, count: remaining })}
        </AppText>
      </View>

      {activity.objective_name ? (
        <View style={styles.infoRow}>
          <MapPin size={15} color={accent} strokeWidth={2.2} />
          <AppText style={styles.infoText} numberOfLines={1}>{activity.objective_name}</AppText>
        </View>
      ) : null}

      {/* Carpool signal — "can I even get there" is decision info. */}
      {carpool && onCarpoolPress ? (
        <Pressable style={styles.infoRow} onPress={onCarpoolPress} hitSlop={6} accessibilityRole="button">
          {carpool}
        </Pressable>
      ) : carpool ? (
        <View style={styles.infoRow}>{carpool}</View>
      ) : null}
    </View>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  block: { gap: spacing.sm },
  chipRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  markPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingLeft: 7,
    paddingRight: 9,
    paddingVertical: 3,
    borderRadius: radius.full,
  },
  markPillText: { fontSize: fontSizes.xs - 0.5, fontWeight: '800' },
  sportChip: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  sportChipText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.6, textTransform: 'uppercase' },
  kindRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  kindLine: { fontSize: fontSizes.xs, fontWeight: '700' },
  title: { color: colors.textPrimary, fontSize: fontSizes.xl, fontWeight: '800', lineHeight: 26 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  infoText: { color: colors.textPrimary, fontSize: fontSizes.sm, fontWeight: '600', flex: 1 },
  gpxPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  gpxPillText: { fontSize: fontSizes.xs - 1, fontWeight: '800', letterSpacing: 0.4 },
});
