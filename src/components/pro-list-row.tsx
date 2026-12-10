import { useMemo } from 'react';
import { View, Pressable, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { Star } from 'lucide-react-native';
import { AppText } from '@/components/app-text';
import { fontSizes, spacing, radius } from '@/constants/theme';
import { PRO_GOLD, PRO_GOLD_INK } from '@/constants/pin-style';
import { type AppColors } from '@/constants/colors';
import { useColors } from '@/hooks/use-theme';
import { type NearbyPro } from '@/services/pro-service';

interface Props {
  pro: NearbyPro;
  distanceKm: number;
  onPress: () => void;
}

// One pro in the map's « Pros » list (Scott 2026-12-10, board « Comment on
// trouve un pro »): picture with the PRO tag, name, profession · place ·
// distance, and on the right the rating and the lowest price. Same borderless
// row as the outing rows so both tabs read as one surface.
export function ProListRow({ pro, distanceKm, onPress }: Props) {
  const { t } = useTranslation();
  const colors = useColors();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const profession = pro.profession
    ? t(`pro.profession.${pro.profession}`, { defaultValue: pro.profession })
    : null;
  const sub = [profession, pro.primary_location_name, `${distanceKm.toFixed(1)} km`]
    .filter(Boolean)
    .join(' · ');
  const hasRating = pro.avg_rating != null && (pro.review_count ?? 0) > 0;

  return (
    <Pressable style={styles.row} onPress={onPress}>
      <View style={styles.thumbWrap}>
        {pro.thumb_url ? (
          <Image source={{ uri: pro.thumb_url }} style={styles.thumb} contentFit="cover" />
        ) : (
          <View style={[styles.thumb, styles.thumbEmpty]}>
            <AppText style={styles.initial}>{pro.display_name.charAt(0).toUpperCase()}</AppText>
          </View>
        )}
        <View style={styles.proTag}>
          <AppText style={styles.proTagText}>PRO</AppText>
        </View>
      </View>

      <View style={styles.middle}>
        <AppText style={styles.name} numberOfLines={1}>{pro.display_name}</AppText>
        <AppText style={styles.sub} numberOfLines={1}>{sub}</AppText>
      </View>

      <View style={styles.right}>
        {hasRating ? (
          <View style={styles.ratingRow}>
            <Star size={11} color={colors.star} fill={colors.star} strokeWidth={0} />
            <AppText style={styles.ratingText}>{Number(pro.avg_rating).toFixed(1)}</AppText>
          </View>
        ) : null}
        {pro.min_price_eur != null ? (
          <AppText style={styles.price}>
            {t('map.proPriceFrom', { defaultValue: 'dès {{price}} €', price: pro.min_price_eur })}
          </AppText>
        ) : null}
      </View>
    </Pressable>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
    paddingVertical: spacing.sm + 2,
    paddingRight: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderMuted,
  },
  thumbWrap: { width: 46, height: 50 },
  thumb: { width: 46, height: 46, borderRadius: radius.lg, backgroundColor: colors.surfaceAlt },
  thumbEmpty: { alignItems: 'center', justifyContent: 'center' },
  initial: { color: colors.textSecondary, fontSize: fontSizes.lg, fontWeight: '800' },
  proTag: {
    position: 'absolute',
    bottom: 0,
    alignSelf: 'center',
    backgroundColor: PRO_GOLD,
    borderRadius: 5,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  proTagText: { color: PRO_GOLD_INK, fontSize: 8, fontWeight: '800', letterSpacing: 0.4 },
  middle: { flex: 1, minWidth: 0, gap: 2 },
  name: { color: colors.textPrimary, fontSize: fontSizes.md, fontWeight: '800' },
  sub: { color: colors.textSecondary, fontSize: fontSizes.xs, fontWeight: '500' },
  right: { alignItems: 'flex-end', gap: 2 },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  ratingText: { color: colors.textPrimary, fontSize: fontSizes.sm, fontWeight: '700' },
  price: { color: colors.textSecondary, fontSize: fontSizes.xs, fontWeight: '600' },
});
