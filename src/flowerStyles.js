import { StyleSheet } from 'react-native';
import { C, mono } from './styles';

export const flowerStyles = StyleSheet.create({
  note: { width: 96, padding: 5, gap: 3, alignItems: 'center', backgroundColor: '#FFFCF8', borderWidth: 2, borderColor: '#B48A9A', borderBottomWidth: 3 },
  noteText: { fontFamily: mono, fontSize: 9, lineHeight: 12, color: '#493A42', textAlign: 'center' },
  card: { position: 'relative', alignItems: 'center', gap: 12, borderWidth: 3, borderColor: '#B48A9A', padding: 16 },
  floatingNote: { position: 'absolute', top: 8, right: 8, zIndex: 2, elevation: 4 },
  messageActions: { flexDirection: 'row', gap: 6 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  choice: { borderWidth: 2, paddingHorizontal: 10, paddingVertical: 8, minHeight: 40, justifyContent: 'center' },
});
