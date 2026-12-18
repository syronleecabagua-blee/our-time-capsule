import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';

// Split long letters into strips so the image stays within device bitmap limits.
function splitLetter(text) {
  const pages = [];
  let page = '', column = 0, lines = 1;
  for (const char of Array.from(text || '')) {
    if (lines > 12 || page.length >= 320) {
      pages.push(page);
      page = ''; column = 0; lines = 1;
    }
    page += char;
    if (char === '\n') { lines++; column = 0; }
    else if (++column >= 25) { lines++; column = 0; }
  }
  if (page || !pages.length) pages.push(page);
  return pages;
}

export default function CapsuleStrip({ visible, memory, onClose }) {
  const shot = useRef(null);
  const [page, setPage] = useState(0);
  const [imageReady, setImageReady] = useState(false);
  const [measured, setMeasured] = useState(null);
  const [frameWidth, setFrameWidth] = useState(234);
  const [layoutReady, setLayoutReady] = useState(false);
  const [sharing, setSharing] = useState(false);
  const pages = useMemo(() => splitLetter(memory?.body), [memory?.body]);
  useEffect(() => {
    if (visible) { setPage(0); setImageReady(false); }
  }, [visible, memory?.id]);
  const hasPhoto = Boolean(memory?.photoUri && page === 0);
  const ratio = memory?.photoWidth > 0 && memory?.photoHeight > 0
    ? memory.photoWidth / memory.photoHeight
    : measured && measured.uri === memory?.photoUri ? measured.ratio : 1;
  const frameHeight = Math.min(340, Math.max(1, frameWidth - 4) / ratio + 4);
  async function share() {
    if (!shot.current || sharing || !layoutReady || (hasPhoto && !imageReady)) return;
    setSharing(true);
    try {
      if (!(await Sharing.isAvailableAsync())) {
        Alert.alert('Sharing unavailable', 'This device cannot open the share menu.');
        return;
      }
      const uri = await captureRef(shot, { format: 'png', quality: 1, result: 'tmpfile' });
      await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: 'Share photo strip' });
    } catch {
      Alert.alert('Could not share strip', 'Please try again after the photo has loaded.');
    } finally { setSharing(false); }
  }
  const changePage = next => { setImageReady(false); setPage(next); };
  const control = (label, action, disabled = false) => <Pressable accessibilityRole="button" onPress={action}
    disabled={disabled} style={[s.control, disabled && { opacity: 0.45 }]}><Text style={s.controlText}>{label}</Text></Pressable>;
  return <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
    <View style={s.screen}>
      <Text style={s.heading}>Photo Strip</Text>
      <ScrollView contentContainerStyle={s.scroll} removeClippedSubviews={false}>
        <View ref={shot} collapsable={false} onLayout={event => {
          setLayoutReady(true);
          setFrameWidth(Math.max(1, event.nativeEvent.layout.width - 26));
        }} style={s.strip}>
          <Text style={s.brand}>✦ MEMORYCAPSULE ✦</Text>
          {hasPhoto ? <View style={[s.photoFrame, { height: frameHeight }]}>
            <Image source={{ uri: memory.photoUri }} resizeMode="contain"
              onLoad={event => {
                const { width, height } = event.nativeEvent.source || {};
                if (width > 0 && height > 0) setMeasured({ uri: memory.photoUri, ratio: width / height });
                setImageReady(true);
              }} onError={() => { setImageReady(false); Alert.alert('Photo unavailable', 'Close the preview and check the capsule photo.'); }}
              style={s.photo} />
          </View> : null}
          <View style={s.paper}>
            <Text style={s.title}>{memory?.title || 'Untitled moment'}</Text>
            <Text style={s.meta}>{memory?.momentDate}</Text>
            {pages[page] ? <Text style={s.letter}>{pages[page]}</Text> : null}
            {memory?.tags ? <Text style={s.meta}>{memory.tags}</Text> : null}
          </View>
          <Text style={s.brand}>♥  {page + 1} / {pages.length}  ♥</Text>
        </View>
      </ScrollView>
      {pages.length > 1 ? <View style={s.row}>
        {control('← Previous', () => changePage(page - 1), page === 0)}
        <Text style={s.meta}>{page + 1} / {pages.length}</Text>
        {control('Next →', () => changePage(page + 1), page >= pages.length - 1)}
      </View> : null}
      {pages.length > 1 ? <Text style={s.hint}>Long letters use multiple strips. Share each strip in order.</Text> : null}
      {control(sharing ? 'Preparing…' : 'Share this strip', share, sharing || !layoutReady || (hasPhoto && !imageReady))}
      {control('Close preview', onClose, sharing)}
    </View>
  </Modal>;
}
const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FFF7F0', padding: 18, paddingTop: 42, gap: 10 },
  heading: { fontFamily: 'monospace', fontSize: 22, fontWeight: '800', color: '#493A42', textAlign: 'center' },
  scroll: { alignItems: 'center', paddingVertical: 12 },
  strip: { width: 260, backgroundColor: '#E9B8C7', borderWidth: 3, borderColor: '#80576B', padding: 10, gap: 10 },
  brand: { textAlign: 'center', color: '#654758', fontFamily: 'monospace', fontWeight: '800', fontSize: 12, letterSpacing: 1 },
  photoFrame: { width: '100%', backgroundColor: '#FFFCF8', borderWidth: 2, borderColor: '#80576B', overflow: 'hidden' },
  photo: { width: '100%', height: '100%' },
  paper: { backgroundColor: '#FFFCF8', padding: 12, gap: 7, borderWidth: 2, borderColor: '#80576B' },
  title: { fontFamily: 'monospace', fontWeight: '800', fontSize: 17, color: '#493A42' },
  meta: { fontFamily: 'monospace', fontSize: 11, color: '#70558F' },
  letter: { fontSize: 14, lineHeight: 20, color: '#493A42' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  control: { backgroundColor: '#E9DDF8', borderWidth: 2, borderColor: '#D8BAC4', padding: 11, alignItems: 'center' },
  controlText: { fontFamily: 'monospace', fontWeight: '800', color: '#493A42' },
  hint: { fontSize: 12, textAlign: 'center', color: '#806D75' },
});
