import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import { PlaceTile } from '@/components/icon';
import { Txt } from '@/components/typography';
import type { CatalogEntry } from '@/services/content-pack';
import { color, space } from '@/constants/theme';

/**
 * Schematic plan, not cartography: a drawn SVG (contour lines and a dashed trail) with
 * markers placed at the plan positions published by the admin panel. It is only used
 * for copies saved before the map existed. There is no map SDK, tiles or geographic
 * projection, and the "no usar para navegar" label is always shown.
 */

export type MapMarker = {
  id: string;
  kind: 'kit' | 'signal' | 'trail' | 'place';
  /** Position inside the canvas, from 0 to 1. */
  x: number;
  y: number;
  label: string;
};

const CONTOURS = [
  'M0 46 L70 34 L140 58 L210 44 L330 26 L400 40',
  'M0 80 L80 66 L150 90 L220 76 L340 58 L400 72',
  'M0 116 L60 104 L130 128 L205 112 L330 96 L400 108',
  'M0 152 L90 138 L160 162 L230 148 L340 132 L400 142',
  'M0 190 L70 176 L150 198 L225 184 L335 168 L400 178',
];

const TRAIL = 'M44 212 L92 198 L118 160 L168 128 L258 112 L300 54';

const TILE_KIND: Record<MapMarker['kind'], string> = { kit: 'kit', signal: 'senal', trail: 'ruta', place: 'otro' };

/**
 * There is no "you are here" mark: the plan has no geographic projection, so a GPS
 * fix cannot be placed on it honestly.
 */
export function MockMap({
  height = 150,
  markers = [],
  selectedMarkerId,
  onSelectMarker,
  areaLabel,
  style,
}: {
  height?: number;
  markers?: MapMarker[];
  selectedMarkerId?: string | null;
  onSelectMarker?: (marker: MapMarker) => void;
  areaLabel?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.wrapper, { height }, style]}>
      <Svg width="100%" height="100%" viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice">
        <Rect x={0} y={0} width={400} height={240} fill={GROUND} />
        {CONTOURS.map((d) => (
          <Path key={d} d={d} stroke={color.border} strokeWidth={1.6} fill="none" />
        ))}
        <Path d={TRAIL} stroke={color.slab} strokeWidth={2.4} strokeDasharray="9 6" fill="none" />
      </Svg>

      {markers.map((marker) => (
        <MarkerPin
          key={marker.id}
          marker={marker}
          selected={selectedMarkerId === marker.id}
          onPress={onSelectMarker ? () => onSelectMarker(marker) : undefined}
        />
      ))}

      {areaLabel ? (
        <Txt variant="label" style={styles.areaLabel}>
          {areaLabel}
        </Txt>
      ) : null}

      <View style={styles.disclaimer}>
        <Txt variant="caption" tone="textSecondary">
          Plano esquemático. No usar para navegar.
        </Txt>
      </View>
    </View>
  );
}

function MarkerPin({
  marker,
  selected,
  onPress,
}: {
  marker: MapMarker;
  selected: boolean;
  onPress?: () => void;
}) {
  const content = (
    <View style={[styles.marker, selected && styles.markerSelected]}>
      <PlaceTile kind={TILE_KIND[marker.kind]} size={24} />
    </View>
  );

  const positioned: StyleProp<ViewStyle> = {
    position: 'absolute',
    left: `${marker.x * 100}%`,
    top: `${marker.y * 100}%`,
    transform: [{ translateX: -20 }, { translateY: -20 }],
  };

  if (!onPress) return <View style={positioned}>{content}</View>;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={marker.label}
      accessibilityState={{ selected }}
      hitSlop={4}
      style={positioned}
    >
      {content}
    </Pressable>
  );
}

/** Markers for the catalog entries that have a position on the plan. Ids are catalog keys. */
export function markersFromCatalog(entries: CatalogEntry[]): MapMarker[] {
  return entries.flatMap((entry) => {
    if (entry.mapX === null || entry.mapY === null) return [];
    const kind: MapMarker['kind'] =
      entry.kind === 'kit' ? 'kit' : entry.kind === 'senal' ? 'signal' : entry.kind === 'ruta' ? 'trail' : 'place';
    return [{ id: entry.key, kind, x: entry.mapX, y: entry.mapY, label: entry.name }];
  });
}

const GROUND = '#E1DED7';

const styles = StyleSheet.create({
  wrapper: {
    overflow: 'hidden',
    backgroundColor: GROUND,
    justifyContent: 'flex-end',
  },
  marker: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markerSelected: { backgroundColor: 'rgba(19,20,22,0.12)' },
  areaLabel: {
    position: 'absolute',
    top: space.sm,
    left: space.sm,
  },
  disclaimer: {
    position: 'absolute',
    left: space.sm,
    bottom: space.sm,
    backgroundColor: color.surface,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
});
