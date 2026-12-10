import { View, StyleSheet } from 'react-native';
import Svg, { Rect, Text as SvgText } from 'react-native-svg';
import {
  PIN_DROP_TIP_Y, PIN_PAD_X, PIN_PAD_Y, PIN_SHIELD_EDGE, PIN_SHIELD_PATH, PRO_GOLD, PRO_GOLD_INK,
} from '@/constants/pin-style';
import { PinBody } from '@/components/pin-body';
import { AppText } from '@/components/app-text';
import { ClusterPin, clusterSize, type ClusterSegment } from '@/components/cluster-pin';

// A group of pro storefronts (Scott 2026-12-10, board « Comment on trouve un
// pro »): a cluster holding only pros is drawn in the pro pin's own shield,
// gold-filled, with the count and a « PROS » capsule. Thirty bureaux in one
// village read as one strong pin instead of a silent « 41 ». Tapping it opens
// the list of those pros. Pros stay in the same clustering as the outings, so
// the two can never land on top of each other; a mixed group is the round
// count of its outings with a gold « + N PROS » tag (MixedClusterPin).

const DESIGN_W = 54;
const VIEWBOX_W = DESIGN_W + 2 * PIN_PAD_X;
const VIEWBOX_H = 54 + 2 * PIN_PAD_Y;
// A touch larger than a single pro pin (40) — it stands for several.
const DROP_PX = 46;
const SCALE = DROP_PX / DESIGN_W;
const PIN_WIDTH = Math.round(VIEWBOX_W * SCALE);
const PIN_HEIGHT = Math.round(VIEWBOX_H * SCALE);
// Wider than the single pin's « PRO » capsule (x 16, w 22) to fit « PROS ».
const CAP = { x: 11, y: 50.5, w: 32, h: 12, r: 6 } as const;

export const PRO_CLUSTER_PIN_ANCHOR = {
  x: 0.5,
  y: (PIN_DROP_TIP_Y + PIN_PAD_Y) / VIEWBOX_H,
};

export function ProClusterPin({ count }: { count: number }) {
  const label = count > 99 ? '99+' : String(count);
  return (
    <View style={styles.wrapper}>
      <Svg width={PIN_WIDTH} height={PIN_HEIGHT} viewBox={`${-PIN_PAD_X} ${-PIN_PAD_Y} ${VIEWBOX_W} ${VIEWBOX_H}`}>
        <PinBody fill={PRO_GOLD} outline="#FFFFFF" path={PIN_SHIELD_PATH} edge={PIN_SHIELD_EDGE} />
        <SvgText
          x={27}
          y={label.length > 2 ? 29 : 30.5}
          fontSize={label.length > 2 ? 14 : 18}
          fontWeight="bold"
          fill={PRO_GOLD_INK}
          textAnchor="middle"
        >
          {label}
        </SvgText>
        <Rect x={CAP.x} y={CAP.y} width={CAP.w} height={CAP.h} rx={CAP.r} fill={PRO_GOLD_INK} />
        <SvgText
          x={CAP.x + CAP.w / 2}
          y={CAP.y + 9.1}
          fontSize={8}
          fontWeight="bold"
          letterSpacing={0.5}
          fill={PRO_GOLD}
          textAnchor="middle"
        >
          PROS
        </SvgText>
      </Svg>
    </View>
  );
}

// Gold tag hung under a round cluster: its height, and how far it tucks
// under the disc.
const TAG_H = 15;
const TAG_OVERLAP = 4;

// Anchor of a mixed cluster: the centre of its disc (the tag hangs below).
export function mixedClusterAnchor(count: number) {
  const size = clusterSize(count);
  return { x: 0.5, y: size / 2 / (size + TAG_H - TAG_OVERLAP) };
}

export function MixedClusterPin({ count, segments, proCount }: { count: number; segments: ClusterSegment[]; proCount: number }) {
  return (
    <View style={styles.mixed}>
      <ClusterPin count={count} segments={segments} />
      <View style={styles.tag}>
        <AppText style={styles.tagText}>{`+ ${proCount > 99 ? '99+' : proCount} PROS`}</AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { width: PIN_WIDTH, height: PIN_HEIGHT, overflow: 'visible' },
  mixed: { alignItems: 'center' },
  tag: {
    height: TAG_H,
    marginTop: -TAG_OVERLAP,
    paddingHorizontal: 5,
    borderRadius: TAG_H / 2,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    backgroundColor: PRO_GOLD,
    justifyContent: 'center',
  },
  tagText: { color: PRO_GOLD_INK, fontSize: 8.5, lineHeight: 11, fontWeight: '800', letterSpacing: 0.4 },
});
