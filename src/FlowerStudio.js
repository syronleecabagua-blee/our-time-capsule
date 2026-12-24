import React, { useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import { C, s } from './styles';
import { flowerStyles as f } from './flowerStyles';

const petals = [
  { name: 'Pink', base: '#E997B5', light: '#FFD7E5', dark: '#A95779' },
  { name: 'Lilac', base: '#B69ADB', light: '#E8D8FF', dark: '#70558F' },
  { name: 'Peach', base: '#F1AD88', light: '#FFE1C9', dark: '#A46143' },
  { name: 'Blue', base: '#91BCE8', light: '#D8EDFF', dark: '#527AA6' },
];
const wrapColors = [
  { name: 'Rose', base: '#F3CCD7', dark: '#A56D7E', light: '#FFF0D8', pattern: '#E4A7BA' },
  { name: 'Lilac', base: '#DDCCF1', dark: '#80669F', light: '#F5E8FF', pattern: '#C4A9E1' },
  { name: 'Mint', base: '#C8E5D5', dark: '#668D78', light: '#E8F8E9', pattern: '#A9D3BC' },
  { name: 'Cream', base: '#F4DFB6', dark: '#A08250', light: '#FFF3D5', pattern: '#E5C991' },
];
const centers = ['#F4CC69', '#EAA0B9', '#C8A8E9', '#F4AD7C'];
const papers = [
  { name: 'Cream', color: '#FFF1D4' }, { name: 'Blush', color: '#FCE3E9' },
  { name: 'Mint', color: '#DCEFE2' }, { name: 'Lilac', color: '#EDE2FA' },
];

const bouquetBlooms = {
  Daisy: [
    '....11.11..', '...1321321.', '.1133223311', '13233223321',
    '12334443321', '.133454331.', '12334443321', '13233223321',
    '.1133223311', '...1321321.', '....11.11..',
  ],
  Sunflower: [
    '.....1.....', '...11211...', '..1232321..', '.132444231.',
    '12344544321', '12445454421', '12344544321', '.132444231.',
    '..1232321..', '...11211...', '.....1.....',
  ],
  Tulip: [
    '1...11...1.', '13.1321.31.', '13233321321', '12323323221',
    '.12333221..', '.12333221..', '.12233221..', '..122221...',
    '..111111...', '...........', '...........',
  ],
  Rose: [
    '...11111...', '.112333211.', '12332223321', '13231123221',
    '12313212321', '12231322221', '13223333221', '.122222221.',
    '..1111111..', '...........', '...........',
  ],
};
function FlowerArt({ slots, wrapper, wrapColor }) {
  const width = 35;
  const height = 41;
  const grid = Array.from({ length: height }, () => Array(width).fill('.'));
  const put = (x, y, color) => {
    if (x >= 0 && x < width && y >= 0 && y < height) grid[y][x] = color;
  };
  const line = (x1, y1, x2, y2, color) => {
    const steps = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1), 1);
    for (let i = 0; i <= steps; i++) {
      put(Math.round(x1 + (x2 - x1) * i / steps),
        Math.round(y1 + (y2 - y1) * i / steps), color);
    }
  };
  const stamp = (rows, x, y, transform = false) => {
    rows.forEach((row, dy) => row.split('').forEach((v, dx) => {
      if (v !== '.') put(x + (transform ? row.length - 1 - dx : dx), y + dy, v);
    }));
  };
  const positions = [[17, 6], [7, 12], [27, 12], [12, 18], [23, 19]];
  const flowers = slots.flatMap((slot, i) => slot.type === 'None' ? [] : [{
    x: positions[i][0], y: positions[i][1], type: slot.type,
    color: petals.find(p => p.name === slot.color) || petals[0], center: slot.center,
  }]);
  // Stems converge inside the wrapping.
  flowers.forEach(({ x, y }, i) => {
    const endX = 15 + i;
    line(x, y + 2, endX, 34, 's');
    line(x + 1, y + 3, endX + 1, 34, 'g');
  });
  const leaf = ['..ss.', '.sggs', 'sgggs', 'sggs.', '.ss..'];
  stamp(leaf, 3, 18);
  stamp(leaf, 27, 18, true);
  stamp(leaf, 8, 22);
  stamp(leaf, 22, 23, true);
  // Folded paper, with a stepped silhouette and shaded folds.
  for (let y = 25; y <= 38; y++) {
    const inset = Math.floor((y - 25) * 0.75);
    const left = 4 + inset;
    const right = 30 - inset;
    for (let x = left; x <= right; x++) {
      const edge = x === left || x === right || y === 38;
      const pattern = wrapper === 'Stripes' ? (x + y) % 6 === 0
        : wrapper === 'Dots' ? x % 4 === 1 && y % 4 === 1 : false;
      put(x, y, edge ? 'w' : pattern ? 'd' : 'p');
    }
    if (y > 26 && y < 37) {
      put(left + 2, y, 'h');
      put(17 + Math.floor((38 - y) / 2), y, 'w');
    }
  }
  line(5, 25, 18, 36, 'w');
  line(29, 25, 17, 36, 'w');
  line(7, 26, 17, 34, 'h');
  // Ribbon and bow.
  for (let x = 11; x <= 23; x++) { put(x, 33, 'r'); put(x, 34, 'b'); }
  stamp(['bb.....bb', 'brb...brb', '.bbrkrbb.', '..brkrb..', '.brb.brb.'], 13, 32);
  // Blossoms are drawn last so their edges stay crisp.
  flowers.forEach(({ x, y, type }, i) => {
    const rows = bouquetBlooms[type];
    const top = y - Math.floor(rows.length / 2);
    rows.forEach((row, dy) => row.split('').forEach((v, dx) => {
      if (v !== '.') put(x - 5 + dx, top + dy, v + ':' + i);
    }));
  });
  // Small sparkles around the bouquet.
  [[2, 5], [31, 5], [2, 22], [32, 23]].forEach(([x, y]) => {
    put(x, y - 1, 'h'); put(x - 1, y, 'h'); put(x, y, 'w');
    put(x + 1, y, 'h'); put(x, y + 1, 'h');
  });
  const colors = {
    '.': 'transparent', s: '#48765B', g: '#8DBA8D',
    w: wrapColor.dark, p: wrapColor.base, h: wrapColor.light, d: wrapColor.pattern,
    r: '#E48BA7', b: '#A95779', k: '#FFD5E4',
  };
  flowers.forEach(({ color, center }, i) => {
    colors['1:' + i] = color.dark;
    colors['2:' + i] = color.base;
    colors['3:' + i] = color.light;
    colors['4:' + i] = center;
    colors['5:' + i] = '#FFF1C4';
  });
  return <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    {grid.map((row, y) => {
      const runs = [];
      row.forEach(v => {
        const last = runs[runs.length - 1];
        if (last && last.v === v) last.count++;
        else runs.push({ v, count: 1 });
      });
      return <View key={y} style={{ flexDirection: 'row' }}>
        {runs.map(({ v, count }, x) => <View key={x} style={{
          width: count * 6, height: 6, backgroundColor: colors[v] || 'transparent',
        }} />)}
      </View>;
    })}
  </View>;
}

function MiniLetterCard({ message, paper }) {
  const rows = ['111111111', '122222221', '123232321', '122323221', '122232221', '111111111'];
  const colors = { '1': '#A5798B', '2': '#F8DCE6', '3': '#B85E7A' };
  return <View style={[f.note, { backgroundColor: paper.color }]}>
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {rows.map((row, y) => <View key={y} style={{ flexDirection: 'row' }}>
        {row.split('').map((pixel, x) => <View key={x} style={{
          width: 2, height: 2, backgroundColor: colors[pixel],
        }} />)}
      </View>)}
    </View>
    <Text numberOfLines={3} style={f.noteText}>{message.trim() || 'Your message'}</Text>
  </View>;
}

export default function FlowerStudio() {
  const [slots, setSlots] = useState(() => [
    { type: 'Daisy', color: 'Pink', center: centers[0] },
    { type: 'Tulip', color: 'Lilac', center: centers[0] },
    { type: 'Rose', color: 'Peach', center: centers[0] },
    { type: 'Sunflower', color: 'Peach', center: centers[0] },
    { type: 'Daisy', color: 'Blue', center: centers[0] },
  ]);
  const [slotIndex, setSlotIndex] = useState(0);
  const [wrapper, setWrapper] = useState('Dots');
  const [wrapColor, setWrapColor] = useState(wrapColors[0]);
  const active = slots[slotIndex];
  function updateFlower(changes) {
    setSlots(previous => previous.map((slot, i) => i === slotIndex ? { ...slot, ...changes } : slot));
  }
  const [paper, setPaper] = useState(papers[0]);
  const [message, setMessage] = useState('');
  const [messagePaper, setMessagePaper] = useState(papers[1]);
  const [messageCardVisible, setMessageCardVisible] = useState(false);
  const [messageEditorVisible, setMessageEditorVisible] = useState(false);
  const [messageDraft, setMessageDraft] = useState('');
  const [messagePaperDraft, setMessagePaperDraft] = useState(papers[1]);
  const [sharing, setSharing] = useState(false);
  const card = useRef(null);
  function editMessageCard() {
    setMessageDraft(message);
    setMessagePaperDraft(messagePaper);
    setMessageEditorVisible(true);
  }
  function saveMessageCard() {
    setMessage(messageDraft.trim());
    setMessagePaper(messagePaperDraft);
    setMessageCardVisible(true);
    setMessageEditorVisible(false);
  }
  async function shareFlower() {
    if (!card.current || sharing) return;
    setSharing(true);
    try {
      if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing unavailable');
      const uri = await captureRef(card, { format: 'png', quality: 1, result: 'tmpfile' });
      await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: 'Share bouquet' });
    } catch {
      Alert.alert('Could not share flower', 'Please try again.');
    } finally { setSharing(false); }
  }
  const choice = (label, selected, action, color) => <Pressable key={label}
    accessibilityRole="button" accessibilityState={{ selected }} onPress={action}
    style={[f.choice, { backgroundColor: color || C.paper, borderColor: selected ? C.purple : C.border }]}>
    <Text style={s.tabText}>{label}</Text>
  </Pressable>;
  return <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[s.content, { paddingBottom: 72 }]}>
    <View style={s.hero}>
      <Text style={s.eyebrow}>PIXEL FLOWER STUDIO</Text>
      <Text style={s.heroTitle}>Flower Garden</Text>
      <Text style={s.body}>Design a pixel bouquet and send it to someone special.</Text>
    </View>
    <View ref={card} collapsable={false} style={[f.card, { backgroundColor: paper.color }]}>
      {messageCardVisible && <View pointerEvents="none" style={f.floatingNote}>
        <MiniLetterCard message={message} paper={messagePaper} />
      </View>}
      <FlowerArt slots={slots} wrapper={wrapper} wrapColor={wrapColor} />
    </View>
    <Text style={s.label}>CHOOSE A FLOWER TO EDIT</Text>
    <View style={f.row}>{slots.map((slot, i) => choice(String(i + 1), slotIndex === i, () => setSlotIndex(i)))}</View>
    <Text style={s.body}>Flower {slotIndex + 1}: {active.type}</Text>
    <Text style={s.label}>FLOWER TYPE</Text>
    <View style={f.row}>{[...Object.keys(bouquetBlooms), ...(active.type === 'None' || slots.filter(slot => slot.type !== 'None').length > 1 ? ['None'] : [])].map(type =>
      choice(type, active.type === type, () => updateFlower({ type })))}</View>
    {active.type !== 'None' && <>
      <Text style={s.label}>PETAL COLOR</Text>
      <View style={f.row}>{petals.map(p => choice(p.name, active.color === p.name, () => updateFlower({ color: p.name }), p.light))}</View>
      {(active.type === 'Daisy' || active.type === 'Sunflower') && <>
        <Text style={s.label}>FLOWER CENTER COLOR</Text>
        <View style={f.row}>{centers.map((c, i) => choice(String(i + 1), active.center === c, () => updateFlower({ center: c }), c))}</View>
      </>}
    </>}
    <Text style={s.label}>WRAPPER DESIGN</Text>
    <View style={f.row}>{['Plain', 'Stripes', 'Dots'].map(name =>
      choice(name, wrapper === name, () => setWrapper(name)))}</View>
    <Text style={s.label}>WRAPPER COLOR</Text>
    <View style={f.row}>{wrapColors.map(c => choice(c.name, wrapColor.name === c.name, () => setWrapColor(c), c.base))}</View>
    <Text style={s.label}>BOUQUET BACKGROUND</Text>
    <View style={f.row}>{papers.map(p => choice(p.name, paper.name === p.name, () => setPaper(p), p.color))}</View>
    {messageCardVisible ? <View style={f.messageActions}>
      <Pressable accessibilityRole="button" onPress={editMessageCard} style={[s.button, { flex: 1, backgroundColor: C.lilac }]}>
        <Text style={s.buttonText}>EDIT CARD</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => setMessageCardVisible(false)} style={[s.button, { flex: 1 }]}>
        <Text style={s.buttonText}>REMOVE CARD</Text>
      </Pressable>
    </View> : <Pressable accessibilityRole="button" onPress={editMessageCard} style={[s.button, { backgroundColor: C.lilac }]}>
      <Text style={s.buttonText}>＋ ADD CARD</Text>
    </Pressable>}
    <Pressable accessibilityRole="button" disabled={sharing} onPress={shareFlower}
      style={[s.button, { backgroundColor: C.lilac }]}>
      <Text style={s.buttonText}>{sharing ? 'PREPARING…' : 'SHARE BOUQUET CARD'}</Text>
    </Pressable>
    </ScrollView>
    <Modal visible={messageEditorVisible} transparent animationType="fade" onRequestClose={() => setMessageEditorVisible(false)}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View style={s.dialogBackdrop}>
          <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: '90%' }} contentContainerStyle={[s.dialog, { gap: 8 }]}>
            <Text style={s.heroTitle}>Message card</Text>
            <Text style={s.label}>YOUR MESSAGE · OPTIONAL</Text>
            <TextInput autoFocus value={messageDraft} onChangeText={setMessageDraft} maxLength={80} multiline
              placeholder="A note for someone special" placeholderTextColor={C.muted}
              style={[s.input, { minHeight: 90, maxHeight: 150 }]} />
            <Text style={s.label}>CARD COLOR</Text>
            <View style={f.row}>{papers.map(p => choice(p.name, messagePaperDraft.name === p.name,
              () => setMessagePaperDraft(p), p.color))}</View>
            <Pressable accessibilityRole="button" onPress={saveMessageCard} style={[s.button, { backgroundColor: C.lilac }]}>
              <Text style={s.buttonText}>ADD TO BOUQUET</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => setMessageEditorVisible(false)}>
              <Text style={s.link}>CANCEL</Text>
            </Pressable>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  </KeyboardAvoidingView>;
}
