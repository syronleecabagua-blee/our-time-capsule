import React, { useEffect, useRef, useState } from 'react';
import { Alert, Image, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';

const papers = [
  { id: 'rose', label: 'Rose', paper: '#F8DCE6', ink: '#80576B' },
  { id: 'lilac', label: 'Lilac', paper: '#E9DDF8', ink: '#70558F' },
  { id: 'mint', label: 'Mint', paper: '#DCEFE2', ink: '#456F55' },
  { id: 'cream', label: 'Cream', paper: '#F8EBCB', ink: '#806B42' },
  { id: 'sky', label: 'Sky', paper: '#DCEBF8', ink: '#476784' },
  { id: 'peach', label: 'Peach', paper: '#FBE1D2', ink: '#895943' },
];
const motifs = {
  Heart: ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'],
  Star: ['...#...', '...#...', '#######', '.#####.', '..###..', '.##.##.', '.#...#.'],
  Flower: ['..###..', '..###..', '##.#.##', '#######', '##.#.##', '..###..', '..###..'],
};
function PixelMotif({ color, motif }) {
  const pixels = motifs[motif];
  if (!pixels) return null;
  return <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    {pixels.map((row, y) => <View key={y} style={{ flexDirection: 'row' }}>
      {Array.from(row.matchAll(/#+/g), match => <View key={match.index} style={{
        position: 'absolute', left: match.index * 2, width: match[0].length * 2, height: 2, backgroundColor: color,
      }} />)}
      <View style={{ width: 14, height: 2 }} />
    </View>)}
  </View>;
}
function StripPhotoFrame({ photo, ink, frame, maxWidth, onLoaded }) {
  const [measuredRatio, setMeasuredRatio] = useState(null);
  const ratio = photo.photoWidth > 0 && photo.photoHeight > 0
    ? photo.photoWidth / photo.photoHeight : measuredRatio || 1;
  const inset = frame === 'Double' ? 5 : frame === 'Minimal' ? 1 : 2;
  const imageWidth = Math.min(maxWidth - inset * 2, 270 * ratio);
  const imageHeight = imageWidth / ratio;
  return <View style={[s.photoFrame, {
    borderColor: ink, borderWidth: frame === 'Double' ? 2 : inset,
    padding: frame === 'Double' ? 3 : 0,
  }]}>
    <View style={frame === 'Double' ? { borderWidth: 1, borderColor: ink, padding: 0 } : null}>
      <Image source={{ uri: photo.photoUri }} resizeMode="contain"
        style={{ width: imageWidth, height: imageHeight }}
        onLoad={event => {
          const { width, height } = event.nativeEvent.source || {};
          if (width > 0 && height > 0) setMeasuredRatio(width / height);
          onLoaded(true);
        }}
        onError={() => { onLoaded(false); Alert.alert('Photo unavailable', 'Choose another photo.'); }} />
    </View>
  </View>;
}
export default function PhotoStripDesigner({ visible, photo, photos, onClose }) {
  const stripWidth = 260;
  const photoAreaWidth = stripWidth - 20;
  const shot = useRef(null);
  const [ids, setIds] = useState([]);
  const [paper, setPaper] = useState(papers[0]);
  const [caption, setCaption] = useState('');
  const [pattern, setPattern] = useState('Pixel');
  const [motif, setMotif] = useState('Heart');
  const [frame, setFrame] = useState('Classic');
  const [filmEdges, setFilmEdges] = useState(true);
  const [stripTitle, setStripTitle] = useState('MemoryCapsule');
  const [loaded, setLoaded] = useState({});
  const [layoutReady, setLayoutReady] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [selecting, setSelecting] = useState(false);
  useEffect(() => {
    if (visible && photo) {
      setIds([photo.id]); setPaper(papers[0]); setCaption('');
      setPattern('Pixel'); setMotif('Heart'); setFrame('Classic'); setFilmEdges(true);
      setStripTitle('MemoryCapsule'); setLoaded({}); setSelecting(false);
    }
  }, [visible, photo?.id]);
  const available = photos.filter(p => p.kind === 'photo' && p.photoUri);
  const chosen = ids.map(id => available.find(p => p.id === id)).filter(Boolean);
  const ready = chosen.length > 0 && chosen.every(p => loaded[p.id]) && layoutReady;
  function toggle(id) {
    if (ids.includes(id)) {
      if (ids.length > 1) setIds(ids.filter(x => x !== id));
    } else if (ids.length < 3) setIds([...ids, id]);
    else Alert.alert('Three photos per strip', 'Deselect a photo before adding another.');
  }
  async function share() {
    if (!ready || sharing || !shot.current) return;
    setSharing(true);
    try {
      if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing unavailable');
      const uri = await captureRef(shot, { format: 'png', quality: 1, result: 'tmpfile' });
      await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: 'Share photo strip' });
    } catch { Alert.alert('Could not share strip', 'Wait for the photos to load and try again.'); }
    finally { setSharing(false); }
  }
  const button = (label, action, disabled = false) => <Pressable accessibilityRole="button" onPress={action}
    disabled={disabled} style={[s.button, disabled && { opacity: 0.45 }]}><Text style={s.buttonText}>{label}</Text></Pressable>;
  return <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
    <SafeAreaView style={s.screen}>
      <Text style={s.heading}>Photo Strip Studio</Text>
      <ScrollView contentContainerStyle={s.content} removeClippedSubviews={false} keyboardShouldPersistTaps="handled">
        <View ref={shot} collapsable={false} onLayout={() => setLayoutReady(true)}
          style={[s.strip, { width: stripWidth, backgroundColor: paper.paper, borderColor: paper.ink }]}>
          {filmEdges && <View pointerEvents="none" style={[s.rail, s.leftRail]}>
            {Array.from({ length: 20 }, (_, i) => <View key={i} style={[s.perforation, { backgroundColor: paper.ink }]} />)}
          </View>}
          {filmEdges && <View pointerEvents="none" style={[s.rail, s.rightRail]}>
            {Array.from({ length: 20 }, (_, i) => <View key={i} style={[s.perforation, { backgroundColor: paper.ink }]} />)}
          </View>}
          <View style={s.stripHeader}>
            <View style={s.headerOrnaments}>
              <PixelMotif color={paper.ink} motif={motif} />
              <Text style={[s.edition, { color: paper.ink }]}>PHOTO BOOTH</Text>
              <PixelMotif color={paper.ink} motif={motif} />
            </View>
            <Text style={[s.brand, { color: paper.ink }]}>{stripTitle.trim() || "MemoryCapsule"}</Text>
          </View>
          {pattern !== 'Plain' && <View style={s.divider}>
            {Array.from({ length: 22 }, (_, i) => <View key={i} style={{
              width: pattern === 'Pixel' ? 5 : 3, height: pattern === 'Pixel' ? 5 : 3,
              backgroundColor: paper.ink, opacity: pattern === 'Pixel' && i % 2 ? 0.35 : 0.75,
            }} />)}
          </View>}
          {chosen.map((p, index) => <View key={p.id} style={s.exposure}>
            <StripPhotoFrame photo={p} ink={paper.ink} frame={frame} maxWidth={photoAreaWidth}
              onLoaded={value => setLoaded(prev => ({ ...prev, [p.id]: value }))} />
            <View style={s.frameMark}>
              <View style={[s.markLine, { backgroundColor: paper.ink }]} />
              <Text style={[s.markText, { color: paper.ink }]}>{String(index + 1).padStart(2, '0')}</Text>
              <View style={[s.markLine, { backgroundColor: paper.ink }]} />
            </View>
          </View>)}
          <View style={[s.stripFooter, { borderColor: paper.ink }]}>
            {caption ? <Text style={[s.caption, { color: paper.ink }]}>{caption}</Text> :
              <View style={s.headerOrnaments}><PixelMotif color={paper.ink} motif={motif} />
                <Text style={[s.edition, { color: paper.ink }]}>MOMENTS TO KEEP</Text>
                <PixelMotif color={paper.ink} motif={motif} /></View>}
          </View>
        </View>
        <Text style={s.label}>STRIP COLOR</Text>
        <View style={s.row}>{papers.map(p => <Pressable key={p.id} accessibilityRole="button"
          accessibilityState={{ selected: paper.id === p.id }} onPress={() => setPaper(p)}
          style={[s.choice, { backgroundColor: p.paper }, paper.id === p.id && { borderColor: p.ink }]}>
          <Text style={s.small}>{p.label}</Text>
        </Pressable>)}</View>
        <Text style={s.label}>PATTERN</Text>
        <View style={s.row}>{['Pixel', 'Dots', 'Plain'].map(p => <Pressable key={p} accessibilityRole="button"
          accessibilityState={{ selected: pattern === p }} onPress={() => setPattern(p)}
          style={[s.choice, pattern === p && { borderColor: '#80576B' }]}><Text style={s.small}>{p}</Text></Pressable>)}</View>
        <Text style={s.label}>DECORATION</Text>
        <View style={s.row}>{['Heart', 'Star', 'Flower', 'None'].map(item => <Pressable key={item}
          accessibilityRole="button" accessibilityState={{ selected: motif === item }}
          onPress={() => setMotif(item)} style={[s.choice, s.option, motif === item && s.selected]}>
          <PixelMotif color={paper.ink} motif={item} /><Text style={s.small}>{item}</Text>
        </Pressable>)}</View>
        <Text style={s.label}>PHOTO FRAME</Text>
        <View style={s.row}>{['Classic', 'Double', 'Minimal'].map(item => <Pressable key={item}
          accessibilityRole="button" accessibilityState={{ selected: frame === item }}
          onPress={() => setFrame(item)} style={[s.choice, frame === item && s.selected]}>
          <Text style={s.small}>{item}</Text>
        </Pressable>)}</View>
        <Text style={s.label}>FILM EDGES</Text>
        <View style={s.row}>{[true, false].map(value => <Pressable key={String(value)}
          accessibilityRole="button" accessibilityState={{ selected: filmEdges === value }}
          onPress={() => setFilmEdges(value)} style={[s.choice, filmEdges === value && s.selected]}>
          <Text style={s.small}>{value ? 'Show' : 'Hide'}</Text>
        </Pressable>)}</View>
        <Text style={s.label}>STRIP TITLE</Text>
        <TextInput value={stripTitle} onChangeText={setStripTitle} placeholder="MemoryCapsule"
          placeholderTextColor="#806D75" style={s.input} />
        <Text style={s.label}>CAPTION · OPTIONAL</Text>
        <TextInput value={caption} onChangeText={setCaption} maxLength={100} placeholder="Add a little caption"
          placeholderTextColor="#806D75" style={s.input} />
        <Text style={s.label}>PHOTOS · {ids.length} / 3</Text>
        <Pressable accessibilityRole="button" onPress={() => setSelecting(!selecting)} style={s.button}>
          <Text style={s.buttonText}>{selecting ? 'Done selecting' : ids.length === 3 ? 'Manage photos' : '＋ Add photo'}</Text>
        </Pressable>
        {selecting && <View style={s.row}>{available.map(p => <Pressable key={p.id} accessibilityRole="button"
          accessibilityLabel="Select photo" accessibilityState={{ selected: ids.includes(p.id) }}
          onPress={() => toggle(p.id)} style={[s.thumb, ids.includes(p.id) && { borderColor: '#80576B' }]}>
          <Image source={{ uri: p.photoUri }} resizeMode="contain" style={s.image} />
        </Pressable>)}</View>}
      </ScrollView>
      {button(sharing ? 'Preparing…' : 'Share PNG', share, !ready || sharing)}
      {button('Close', onClose, sharing)}
    </SafeAreaView>
  </Modal>;
}
const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FFF7F0', padding: 10, gap: 5},
  heading: { fontFamily: 'monospace', fontWeight: '800', fontSize: 20, textAlign: 'center', color: '#493A42' },
  content: { alignItems: 'stretch', gap: 7, paddingVertical: 6},
  strip: { alignSelf: 'center', borderWidth: 3, paddingHorizontal: 7, paddingVertical: 14, gap: 10 },
  rail: { position: 'absolute', top: 10, bottom: 10, width: 5, justifyContent: 'space-around' },
  leftRail: { left: 2 },
  rightRail: { right: 2 },
  perforation: { width: 5, height: 5, opacity: 0.45 },
  stripHeader: { alignItems: 'center', gap: 5 },
  headerOrnaments: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  edition: { fontFamily: 'monospace', fontWeight: '700', fontSize: 9, letterSpacing: 1 },
  brand: { fontFamily: 'monospace', fontWeight: '900', fontSize: 15, letterSpacing: 1, textAlign: 'center' },
  divider: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 4 },
  exposure: { alignItems: 'center', gap: 4 },
  frameMark: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  markLine: { width: 12, height: 2, opacity: 0.5 },
  markText: { fontFamily: 'monospace', fontSize: 9, fontWeight: '700' },
  stripFooter: { borderTopWidth: 2, paddingTop: 9, alignItems: 'center' },
  photoFrame: { alignSelf: 'center', borderWidth: 2, overflow: 'hidden', backgroundColor: '#FFFCF8' },
  image: { width: '100%', height: '100%' },
  caption: { fontFamily: 'monospace', textAlign: 'center', fontSize: 13 },
  label: { fontFamily: 'monospace', fontWeight: '700', fontSize: 11, color: '#806D75' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  choice: { padding: 8, borderWidth: 2, borderColor: '#E8D5D1', backgroundColor: '#FFFCF8', padding: 6 },
  option: { flexDirection: "row", alignItems: "center", gap: 6 },
  selected: { borderColor: "#80576B", backgroundColor: "#F8DCE6" },
  small: { fontFamily: 'monospace', fontSize: 11, color: '#493A42' },
  input: { borderWidth: 2, borderColor: '#E8D5D1', padding: 7, color: '#493A42', backgroundColor: '#FFFCF8' },
  thumb: { width: 50, height: 50, borderWidth: 2, borderColor: '#E8D5D1', backgroundColor: '#FFFCF8' },
  button: { padding: 10, backgroundColor: '#E9DDF8', borderWidth: 2, borderColor: '#D8BAC4', alignItems: 'center', padding: 7, minHeight: 40 },
  buttonText: { fontFamily: 'monospace', fontWeight: '700', color: '#493A42' },
});
