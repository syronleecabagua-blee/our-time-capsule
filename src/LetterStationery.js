import React from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { formatDateInput } from './dateInput';
import { parseDay } from './anniversary';

export const letterPapers = [
  { id: 'blush', label: 'Blush', paper: '#FCE3E9', ink: '#80576B', fold: '#F1B9CA' },
  { id: 'linen', label: 'Linen', paper: '#FFF1D4', ink: '#806B42', fold: '#EBD6AC' },
  { id: 'lilac', label: 'Lilac', paper: '#EDE2FA', ink: '#70558F', fold: '#D5BEEB' },
  { id: 'mint', label: 'Mint', paper: '#DCEFE2', ink: '#456F55', fold: '#B8DCC6' },
];
export const letterSeals = ['Heart', 'Star', 'Flower'];
const seals = {
  Heart: ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'],
  Star: ['...#...', '...#...', '#######', '.#####.', '..###..', '.##.##.'],
  Flower: ['..###..', '..###..', '##.#.##', '#######', '##.#.##', '..###..', '..###..'],
};
export function getLetterPaper(id) { return letterPapers.find(p => p.id === id) || letterPapers[0]; }
export function isLetterLocked(letter, day) {
  return !!(letter?.kind === 'letter' && letter.unlockDate && parseDay(letter.unlockDate) && letter.unlockDate > day);
}
function Seal({ name, ink, paper, size = 2 }) {
  const rows = seals[name] || seals.Heart;
  return <View style={[ls.seal, { backgroundColor: ink, borderColor: paper }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    {rows.map((row, y) => <View key={y} style={{ flexDirection: 'row' }}>
      {row.split('').map((v, x) => <View key={x} style={{ width: size, height: size, backgroundColor: v === '#' ? paper : 'transparent' }} />)}
    </View>)}
  </View>;
}
export function LetterEnvelope({ paperId, seal = 'Heart', compact = false }) {
  const p = getLetterPaper(paperId);
  const cell = compact ? 4 : 5;
  const rows = Array.from({ length: 12 }, (_, y) => Array.from({ length: 22 }, (_, x) => {
    if (x === 0 || x === 21 || y === 0 || y === 11) return p.ink;
    if ((y <= 7 && (x === Math.round(y * 1.5) || x === 21 - Math.round(y * 1.5))) ||
        (y >= 6 && (x === 11 - (y - 5) * 2 || x === 10 + (y - 5) * 2))) return p.ink;
    return y < 6 ? p.paper : p.fold;
  }));
  return <View style={[ls.envelope, { width: cell * 22, height: cell * 12, backgroundColor: p.paper }]}
    accessibilityLabel="Pixel envelope">
    {rows.map((row, y) => <View key={y} style={{ flexDirection: 'row' }}>
      {row.reduce((runs, color) => {
        const last = runs[runs.length - 1];
        if (last && last.color === color) last.width += cell;
        else runs.push({ color, width: cell });
        return runs;
      }, []).map((run, x) => <View key={x} style={{ width: run.width, height: cell, backgroundColor: run.color }} />)}
    </View>)}
    <View style={ls.envelopeSeal}><Seal name={seal} ink={p.ink} paper={p.paper} size={compact ? 1 : 2} /></View>
  </View>;
}
export function LetterPaper({ paperId, seal, children }) {
  const p = getLetterPaper(paperId);
  return <View style={[ls.paper, { backgroundColor: p.paper, borderColor: p.ink }]}>
    <View style={ls.paperHeading}>
      <Text style={[ls.paperLabel, { color: p.ink }]}>LETTER STATIONERY</Text>
      <Seal name={seal} ink={p.ink} paper={p.paper} />
    </View>
    <View style={ls.paperTrim}>
      {Array.from({ length: 18 }, (_, i) => <View key={i} style={{
        flex: 1, height: p.id === 'linen' ? 2 : p.id === 'mint' ? 4 : 3,
        backgroundColor: i % 2 === 0 ? p.ink : p.fold, opacity: p.id === 'lilac' ? 0.65 : 0.4,
      }} />)}
    </View>
    {children}
  </View>;
}
export function LetterOptions({ paperId, seal, unlockDate, onPaper, onSeal, onUnlock }) {
  return <View style={ls.options}>
    <Text style={ls.label}>STATIONERY</Text>
    <View style={ls.row}>{letterPapers.map(p => <Pressable key={p.id} accessibilityRole="button"
      accessibilityState={{ selected: paperId === p.id }} onPress={() => onPaper(p.id)}
      style={[ls.choice, { backgroundColor: p.paper, borderColor: paperId === p.id ? p.ink : '#E8D5D1' }]}>
      <Text style={[ls.label, { color: p.ink }]}>{p.label}</Text>
    </Pressable>)}</View>
    <Text style={ls.label}>ENVELOPE SEAL</Text>
    <View style={ls.row}>{letterSeals.map(name => <Pressable key={name} accessibilityRole="button"
      accessibilityState={{ selected: seal === name }} onPress={() => onSeal(name)}
      style={[ls.choice, { borderColor: seal === name ? '#80576B' : '#E8D5D1' }]}>
      <Text style={ls.label}>{name}</Text>
    </Pressable>)}</View>
    <Text style={ls.label}>OPENING DATE · OPTIONAL</Text>
    <Text style={ls.help}>Leave blank to open now. Set a date to keep the letter sealed until that day.</Text>
    <TextInput value={unlockDate} onChangeText={text => onUnlock(formatDateInput(text, unlockDate))}
      keyboardType="number-pad" autoCorrect={false} placeholder="YYYY-MM-DD" placeholderTextColor="#806D75"
      style={ls.input} />
    {!!unlockDate && <Pressable accessibilityRole="button" onPress={() => onUnlock('')}><Text style={ls.label}>CLEAR OPENING DATE</Text></Pressable>}
  </View>;
}
const ls = StyleSheet.create({
  envelope: { position: 'relative', alignSelf: 'center', shadowColor: '#80576B', shadowOpacity: 0.16, shadowRadius: 2, elevation: 2 },
  envelopeSeal: { position: 'absolute', top: '50%', left: '50%', transform: [{ translateX: -10 }, { translateY: -10 }] },
  seal: { padding: 3, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  paper: { borderWidth: 2, padding: 10, gap: 8},
  paperTrim: { flexDirection: 'row', gap: 2, alignItems: 'center' },
  paperHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: '#D8BAC4', paddingBottom: 5},
  paperLabel: { fontFamily: 'monospace', fontSize: 10, fontWeight: '700', letterSpacing: 1 },
  options: { gap: 8, gap: 5 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 4},
  choice: { padding: 8, borderWidth: 2, backgroundColor: '#FFFCF8', padding: 6 },
  label: { fontFamily: 'monospace', color: '#806D75', fontSize: 11, fontWeight: '700' },
  help: { color: '#806D75', fontSize: 13 },
  input: { borderWidth: 2, borderColor: '#E8D5D1', padding: 8, backgroundColor: '#FFFCF8', color: '#493A42' },
});
