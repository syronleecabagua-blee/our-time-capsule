import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { parseDay } from './anniversary';
import { C, s } from './styles';

export const capsuleTerms = [5, 10, 20];

export function capsuleOpeningDate(day, years) {
  const date = parseDay(day);
  if (!date || !capsuleTerms.includes(years)) return null;
  const year = date.getUTCFullYear() + years;
  const month = date.getUTCMonth();
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(date.getUTCDate(), lastDay))).toISOString().slice(0, 10);
}

export function isTimeCapsuleLocked(memory, day) {
  return memory?.kind === 'timecapsule' &&
    (!parseDay(memory.unlockDate) || memory.unlockDate > day);
}

// A stepped metal shell with a central clasp, drawn in the app's pixel style.
function capsulePixels() {
  const width = 32, height = 15;
  const edges = [6, 4, 3, 2, 1, 1, 1, 1, 1, 1, 1, 1, 2, 4, 6];
  return Array.from({ length: height }, (_, y) => Array.from({ length: width }, (_, x) => {
    const left = edges[Math.min(y, height - 1 - y)], right = width - 1 - left;
    if (x < left || x > right) return 'transparent';
    if (y === 0 || y === height - 1 || x === left || x === right) return '#80576B';
    if (x >= 14 && x <= 17) {
      if (y >= 5 && y <= 10 && (x === 14 || x === 17 || y === 5 || y === 10)) return '#80576B';
      if (y === 8 && x === 16) return '#80576B';
      return y < 8 ? '#F9E9B8' : '#D6AC70';
    }
    if (y === 2 || (y === 3 && x > 5 && x < 13)) return '#FFF3D9';
    if (y >= 11) return '#C796AA';
    return y < 7 ? '#F2CBD7' : '#DFAAC0';
  }));
}

const pixels = capsulePixels();
export function CapsulePod({ compact = false }) {
  const size = compact ? 3 : 5;
  return <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ alignSelf: 'center' }}>
    {pixels.map((row, y) => <View key={y} style={{ flexDirection: 'row' }}>
      {row.reduce((runs, color) => {
        const last = runs[runs.length - 1];
        if (last?.color === color) last.width += size;
        else runs.push({ color, width: size });
        return runs;
      }, []).map(({ color, width }, x) => <View key={x} style={{ width, height: size, backgroundColor: color }} />)}
    </View>)}
  </View>;
}

export function TimeCapsuleOptions({ years, onYears, day }) {
  return <View style={{ gap: 6 }}>
    <CapsulePod />
    <Text style={s.label}>OPEN AFTER</Text>
    <View style={{ flexDirection: 'row', gap: 6 }}>
      {capsuleTerms.map(term => <Pressable key={term} accessibilityRole="button"
        accessibilityState={{ selected: years === term }} onPress={() => onYears(term)}
        style={[s.button, { flex: 1, backgroundColor: years === term ? C.lilac : C.paper,
          borderColor: years === term ? C.purple : C.border }]}>
        <Text style={s.buttonText}>{term} YEARS</Text>
      </Pressable>)}
    </View>
    <Text style={s.body}>Seals until {capsuleOpeningDate(day, years)}.</Text>
  </View>;
}
