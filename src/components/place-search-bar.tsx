import { useEffect, useMemo, useRef, useState } from 'react';
import { View, Pressable, ActivityIndicator, StyleSheet, type TextInput } from 'react-native';
import { AppText, AppTextInput } from '@/components/app-text';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { Search, X, MapPin, Pencil, BadgeCheck } from 'lucide-react-native';
import { useColors } from '@/hooks/use-theme';
import { fontSizes, spacing, radius } from '@/constants/theme';
import type { AppColors } from '@/constants/colors';
import { geocodeService, type PlaceResult } from '@/services/geocode-service';
import { type NearbyPro } from '@/services/pro-service';

interface Props {
  onSelect: (place: PlaceResult) => void;
  bias?: { lat: number; lng: number } | null;
  // Opt-in free-text fallback: when provided, the user can keep their typed
  // text (no coords) — a "Utiliser « … »" row + keyboard submit. Callers that
  // need coordinates (map, discovery, channels) simply omit this.
  onFreeText?: (text: string) => void;
  // Map only (Scott 2026-12-10): the pros of the displayed zone, matched by
  // name, profession or sport above the places. Tapping one opens its page.
  pros?: NearbyPro[];
  onProSelect?: (pro: NearbyPro) => void;
}

const MAX_PRO_RESULTS = 5;
const fold = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Map place search (Photon). Type a place → pick → the map flies there and the
// activities around load via the existing bounds search.
export function PlaceSearchBar({ onSelect, bias, onFreeText, pros, onProSelect }: Props) {
  const { t } = useTranslation();
  const colors = useColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<TextInput>(null);

  useEffect(() => {
    const id = setTimeout(() => setDebounced(query.trim()), 300);
    return () => clearTimeout(id);
  }, [query]);

  const { data: results, isFetching } = useQuery({
    queryKey: ['geocode', debounced, bias?.lat ?? 0, bias?.lng ?? 0],
    queryFn: ({ signal }) => geocodeService.searchPlaces(debounced, bias ?? undefined, signal),
    enabled: debounced.length >= 2,
    staleTime: 5 * 60_000,
  });

  const showResults = focused && debounced.length >= 2;

  // Local match, no request: the pros are already loaded for the map.
  // Names first, then professions / sports.
  const proResults = useMemo(() => {
    const q = fold(query.trim());
    if (!pros || !onProSelect || q.length < 2) return [];
    const byName: NearbyPro[] = [];
    const byTrade: NearbyPro[] = [];
    for (const p of pros) {
      if (fold(p.display_name).includes(q)) { byName.push(p); continue; }
      const codes = p.professions.length > 0 ? p.professions : (p.profession ? [p.profession] : []);
      const words = [
        ...codes.map((c) => t(`pro.profession.${c}`, { defaultValue: c })),
        ...(p.sport_keys ?? []).map((k) => t(`sports.${k}`, { defaultValue: k })),
      ];
      if (words.some((w) => fold(w).includes(q))) byTrade.push(p);
    }
    return [...byName, ...byTrade].slice(0, MAX_PRO_RESULTS);
  }, [query, pros, onProSelect, t]);
  const showPros = focused && proResults.length > 0;
  const showPlaces = showResults && (results?.length ?? 0) > 0;

  const reset = () => {
    setQuery('');
    setDebounced('');
    setFocused(false);
    inputRef.current?.blur();
  };
  const pick = (place: PlaceResult) => {
    onSelect(place);
    reset();
  };
  const pickPro = (pro: NearbyPro) => {
    onProSelect?.(pro);
    reset();
  };
  const useFree = () => {
    const v = query.trim();
    if (v && onFreeText) {
      onFreeText(v);
      reset();
    }
  };
  const freeText = query.trim();
  const showFreeRow = !!onFreeText && focused && freeText.length >= 1;

  return (
    <View style={styles.wrap}>
      <View style={styles.bar}>
        <Search size={18} color={colors.textSecondary} strokeWidth={2.2} />
        <AppTextInput
          ref={inputRef}
          style={styles.input}
          value={query}
          onChangeText={setQuery}
          onFocus={() => setFocused(true)}
          placeholder={t('map.searchPlace', { defaultValue: 'Rechercher un lieu…' })}
          placeholderTextColor={colors.textSecondary}
          returnKeyType={onFreeText ? 'done' : 'search'}
          onSubmitEditing={useFree}
          autoCorrect={false}
        />
        {isFetching && showResults && <ActivityIndicator size="small" color={colors.textSecondary} />}
        {query.length > 0 && (
          <Pressable onPress={() => { setQuery(''); setDebounced(''); }} hitSlop={8}>
            <X size={18} color={colors.textSecondary} strokeWidth={2.2} />
          </Pressable>
        )}
      </View>

      {(showPlaces || showPros || showFreeRow) && (
        <View style={styles.dropdown}>
          {showFreeRow && (
            <Pressable style={styles.row} onPress={useFree}>
              <Pencil size={15} color={colors.cta} strokeWidth={2.2} />
              <AppText style={styles.freeRowText} numberOfLines={1}>
                {t('map.useFreeText', { defaultValue: 'Utiliser « {{text}} »', text: freeText })}
              </AppText>
            </Pressable>
          )}
          {showPros && (
            <>
              <AppText style={styles.sectionHead}>{t('map.searchSectionPros', { defaultValue: 'Pros' })}</AppText>
              {proResults.map((p) => (
                <Pressable key={p.user_id} style={styles.row} onPress={() => pickPro(p)}>
                  <BadgeCheck size={16} color={colors.textSecondary} strokeWidth={2.2} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <AppText style={styles.rowLabel} numberOfLines={1}>{p.display_name}</AppText>
                    <AppText style={styles.rowSub} numberOfLines={1}>
                      {[p.profession ? t(`pro.profession.${p.profession}`, { defaultValue: p.profession }) : null, p.primary_location_name]
                        .filter(Boolean).join(' · ')}
                    </AppText>
                  </View>
                </Pressable>
              ))}
              {showPlaces && (
                <AppText style={styles.sectionHead}>{t('map.searchSectionPlaces', { defaultValue: 'Lieux' })}</AppText>
              )}
            </>
          )}
          {showPlaces && (results ?? []).map((item) => (
            <Pressable key={item.id} style={styles.row} onPress={() => pick(item)}>
              <MapPin size={16} color={colors.textSecondary} strokeWidth={2.2} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <AppText style={styles.rowLabel} numberOfLines={1}>{item.label}</AppText>
                {!!item.sublabel && <AppText style={styles.rowSub} numberOfLines={1}>{item.sublabel}</AppText>}
              </View>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  wrap: { width: '100%' },
  bar: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    backgroundColor: colors.background, borderRadius: radius.full,
    borderWidth: 1, borderColor: colors.borderStrong,
    paddingHorizontal: spacing.md, paddingVertical: spacing.sm,
  },
  input: { flex: 1, color: colors.textPrimary, fontSize: fontSizes.md, padding: 0 },
  dropdown: {
    marginTop: spacing.xs, backgroundColor: colors.background,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderStrong,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    paddingHorizontal: spacing.md, paddingVertical: spacing.sm,
    borderBottomWidth: 1, borderBottomColor: colors.borderMuted,
  },
  rowLabel: { color: colors.textPrimary, fontSize: fontSizes.sm, fontWeight: '700' },
  rowSub: { color: colors.textSecondary, fontSize: fontSizes.xs, marginTop: 1 },
  sectionHead: {
    color: colors.textSecondary, fontSize: fontSizes.xs - 1, fontWeight: '800',
    letterSpacing: 0.7, textTransform: 'uppercase',
    paddingHorizontal: spacing.md, paddingTop: spacing.sm, paddingBottom: 2,
  },
  freeRowText: { flex: 1, color: colors.cta, fontSize: fontSizes.sm, fontWeight: '800' },
});
