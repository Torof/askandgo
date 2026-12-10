import { View, StyleSheet } from 'react-native';
import Svg, { Rect, Text as SvgText } from 'react-native-svg';
import {
  PIN_DROP_TIP_Y, PIN_PAD_X, PIN_PAD_Y, PIN_SHIELD_EDGE, PIN_SHIELD_PATH, PRO_GOLD, PRO_GOLD_INK,
} from '@/constants/pin-style';
import { PinBody } from '@/components/pin-body';

// A group of pro storefronts (Scott 2026-12-10, board « Comment on trouve un
// pro »): pros no longer hide inside the round outing clusters — they group
// among themselves, in the pro pin's own shield, gold-filled, with the count
// and a « PROS » capsule. Thirty bureaux in one village read as one strong pin
// instead of a silent « 41 ». Tapping it opens the list of those pros.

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

const styles = StyleSheet.create({
  wrapper: { width: PIN_WIDTH, height: PIN_HEIGHT, overflow: 'visible' },
});
