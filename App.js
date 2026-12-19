import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert, Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView,
  Share, StatusBar, StyleSheet, Text, TextInput, View, useWindowDimensions,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import CapsuleStrip from './src/CapsuleStrip';
import { createAlbum, deleteAlbum, deleteMemory, getSetting, listAlbums, listMemories, saveMemory, setSetting } from './src/db';
import { localDate, parseDay, relationshipCount } from './src/anniversary';
import { chooseBackup, exportBackup, restoreBackup } from './src/backup';
import { preservePhoto, removePhoto } from './src/photos';

const C = {
  bg: '#FFF7F0', paper: '#FFFCF8', ink: '#493A42', muted: '#806D75',
  pink: '#FCE3E9', rose: '#B85E7A', border: '#E8D5D1',
  lilac: '#E9DDF8', purple: '#70558F', mint: '#DCEFE2',
  green: '#456F55', yellow: '#F9E9B8',
};
// Stepped pixel silhouette for the album folder.
const folderPixels = (() => {
  const grid = Array.from({ length: 17 }, () => Array(24).fill('.'));
  const line = (y, left, right, color) => {
    for (let x = left; x <= right; x++) grid[y][x] = color;
  };
  // Back cover and raised tab.
  [[1,3,10],[2,2,11],[3,1,12],[4,1,21],[5,1,22],[6,1,22],[7,1,22],[8,1,22]]
    .forEach(([y,l,r]) => line(y,l,r,'1'));
  [[2,3,10],[3,2,11],[4,2,12],[4,14,20],[5,2,21],[6,2,21],[7,2,21]]
    .forEach(([y,l,r]) => line(y,l,r,'5'));
  line(2,4,9,'4'); line(3,3,10,'3'); line(5,14,20,'3');
  // Square front pocket with a raised lip and a narrow pixel shadow.
  [[7,0,23],[8,0,23],[9,0,23],[10,0,23],[11,0,23],[12,0,23],[13,0,23],[14,0,23],[15,1,22]]
    .forEach(([y,l,r]) => line(y,l,r,'1'));
  [[8,1,22],[9,1,22],[10,1,22],[11,1,22],[12,1,22],[13,1,22],[14,1,22]]
    .forEach(([y,l,r]) => line(y,l,r,'3'));
  line(8,1,22,'4'); line(9,1,22,'4');
  line(14,1,22,'5');
  line(16,2,21,'2');
  return grid.map(row => row.join(''));
})();
const sprites = {
  folder: folderPixels,
  capsule: ['..111111..','.12222221.','1223333221','1233333321','1111111111','1444444441','.14444441.','..111111..'],
  heart: ['.11..11.','12211221','12222221','.122221.','..1221..','...11...'],
  clock: ['..1111..','.122221.','12213221','12213321','12222221','.122221.','..1111..'],
  letter: ['11111111','12222221','11322311','12133121','12211221','11111111'],
  person: ['..1111..','.122221.','.122221.','..1111..','.122221.','12222221','11111111'],
  plus: ['...11...','...11...','11111111','11111111','...11...','...11...'],
};
function Pixel({ name, size = 3 }) {
  const colors = name === 'folder' ? { '1': '#A5798B', '2': '#C796AA', '3': '#F2CBD7', '4': '#FBE3EB', '5': '#DFAAC0' } : { '1': '#80576B', '2': '#F1B1C6', '3': '#FFF3D2', '4': '#CFDCCF' };
  if (name === 'folder') {
    return <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {folderPixels.map((row, y) => {
        const runs = row.match(/(.)\1*/g) || [];
        return <View key={y} style={{ flexDirection: 'row' }}>
          {runs.map((run, x) => <View key={x} style={{
            width: run.length * size, height: size, backgroundColor: colors[run[0]] || 'transparent',
          }} />)}
        </View>;
      })}
    </View>;
  }
  return <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    {(sprites[name] ?? sprites.heart).map((row, i) => <View key={i} style={{ flexDirection: 'row' }}>
      {row.split('').map((v, j) => <View key={j} style={{ width: size, height: size, backgroundColor: colors[v] ?? 'transparent' }} />)}
    </View>)}
  </View>;
}
function Button({ label, onPress, tone = C.pink, disabled = false }) {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
    style={({ pressed }) => [s.button, { backgroundColor: tone, opacity: disabled ? 0.5 : pressed ? 0.8 : 1 }]}>
    <Text style={s.buttonText}>{label}</Text>
  </Pressable>;
}
function Photo({ uri, width, height }) {
  const [ratio, setRatio] = useState(width && height ? width / height : 1);
  useEffect(() => {
    let live = true;
    if (width && height) setRatio(width / height);
    else Image.getSize(uri, (w, h) => { if (live && w && h) setRatio(w / h); }, () => {});
    return () => { live = false; };
  }, [uri, width, height]);
  return <Image accessibilityLabel="Memory photo" source={{ uri }} resizeMode="contain"
    style={{ width: '100%', aspectRatio: ratio, backgroundColor: C.bg }} />;
}
function FramedPhoto({ uri, width, height }) {
  const corners = [
    { top: 0, left: 0 }, { top: 0, right: 0, transform: [{ scaleX: -1 }] },
    { bottom: 0, left: 0, transform: [{ scaleY: -1 }] },
    { bottom: 0, right: 0, transform: [{ scaleX: -1 }, { scaleY: -1 }] },
  ];
  const corner = ['1111111', '1222221', '1233211', '123211.', '12211..', '1211...', '11.....'];
  const ink = { '1': '#A5798B', '2': '#F2CBD7', '3': '#F7E6BE' };
  const tile = (rows, key) => <View key={key}>
    {rows.map((row, y) => <View key={y} style={{ flexDirection: 'row' }}>
      {row.split('').map((p, x) => <View key={x} style={{ width: 3, height: 3, backgroundColor: ink[p] || 'transparent' }} />)}
    </View>)}
  </View>;
  return <View style={s.photoWrap}>
    {[s.frameTop, s.frameBottom, s.frameLeft, s.frameRight].map((style, edge) =>
      <View key={edge} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
        style={[style, { alignItems: 'center', justifyContent: 'space-around' }]}>
        {Array.from({ length: edge < 2 ? 12 : 10 }, (_, i) =>
          <View key={i} style={{ width: 6, height: 6, backgroundColor: '#F7E6BE', borderRightWidth: 2, borderBottomWidth: 2, borderColor: '#C796AA' }} />)}
      </View>)}
    <View style={s.innerFrame}><Photo uri={uri} width={width} height={height} /></View>
    {corners.map((position, i) => <View key={i} pointerEvents="none" accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants" style={[{ position: 'absolute' }, position]}>
      {tile(corner, i)}
    </View>)}
  </View>;
}
const today = () => {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
};
function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(value + 'T12:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

function Main() {
  const { width } = useWindowDimensions();
  const [screen, setScreen] = useState('timeline');
  const [collection, setCollection] = useState('Timeline');
  const [albums, setAlbums] = useState([]);
  const [activeAlbum, setActiveAlbum] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [albumDialog, setAlbumDialog] = useState(false);
  const [albumName, setAlbumName] = useState('');
  const [anniversary, setAnniversary] = useState(null);
  const [anniversaryInput, setAnniversaryInput] = useState('');
  const [anniversaryDialog, setAnniversaryDialog] = useState(false);
  const [backupDialog, setBackupDialog] = useState(false);
  const [currentDay, setCurrentDay] = useState(localDate());
  useEffect(() => {
    const timer = setInterval(() => setCurrentDay(localDate()), 60000);
    return () => clearInterval(timer);
  }, []);
  const [editorMode, setEditorMode] = useState('capsule');
  const [items, setItems] = useState([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);
  const [editing, setEditing] = useState(null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [date, setDate] = useState(today());
  const [tags, setTags] = useState('');
  const [photo, setPhoto] = useState(null);
  const [busy, setBusy] = useState(false);
  const [stripVisible, setStripVisible] = useState(false);
  const reload = useCallback(async () => {
    const [rows, folders, savedDate] = await Promise.all([listMemories(), listAlbums(), getSetting("anniversaryDate")]);
    setAnniversary(savedDate);
    setItems(rows);
    setAlbums(folders);
    setError('');
    setReady(true);
  }, []);
  useEffect(() => {
    reload().catch(() => { setError('Local storage could not be opened. Please restart the app.'); });
  }, [reload]);
  async function saveAnniversary() {
    const value = anniversaryInput.trim();
    if (!parseDay(value) || value > localDate()) {
      Alert.alert('Check the date', 'Enter a valid past or current date in YYYY-MM-DD format.');
      return;
    }
    try {
      await setSetting('anniversaryDate', value);
      setAnniversary(value);
      setAnniversaryDialog(false);
    } catch { Alert.alert('Could not save date', 'Please try again.'); }
  }
  async function runExport() {
    if (busy) return;
    setBusy(true);
    try { await exportBackup(); }
    catch { Alert.alert('Backup could not be exported', 'Check available storage and try again.'); }
    finally { setBusy(false); }
  }
  async function requestRestore() {
    if (busy) return;
    try {
      const data = await chooseBackup();
      if (!data) return;
      Alert.alert('Restore backup?', 'Add ' + data.memories.length + ' saved items and ' + data.albums.length + ' albums? Existing items with the same ID will be kept.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Restore', onPress: async () => {
          setBusy(true);
          try {
            const count = await restoreBackup(data);
            await reload();
            setAnniversary(await getSetting('anniversaryDate'));
            setBackupDialog(false);
            Alert.alert('Backup restored', count + ' new items added.');
          } catch {
            try { await reload(); } catch {}
            Alert.alert('Restore stopped', 'Some items may have been added. You can retry the same backup safely.');
          } finally { setBusy(false); }
        } },
      ]);
    } catch { Alert.alert('Could not open backup', 'Choose a valid MemoryCapsule backup file.'); }
  }
  function openEditor(m = null, mode = "capsule") {
    setEditorMode(m?.kind ?? mode);
    setEditing(m);
    setTitle(m?.title ?? '');
    setBody(m?.body ?? '');
    setDate(m?.momentDate ?? today());
    setTags(m?.tags ?? '');
    setPhoto(m?.photoUri ? { uri: m.photoUri, width: m.photoWidth ?? 0, height: m.photoHeight ?? 0 } : null);
    setScreen('editor');
  }
  function confirmDeleteAlbum() {
    if (!activeAlbum) return;
    const album = activeAlbum;
    Alert.alert('Delete album?', 'Its photos will stay in your Photos library.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete album', style: 'destructive', onPress: async () => {
        try {
          await deleteAlbum(album.id);
          setActiveAlbum(null);
          await reload();
        } catch { Alert.alert('Could not refresh', 'Please reopen Photos to check the album.'); }
      } },
    ]);
  }
  async function addAlbum() {
    const name = albumName.trim();
    if (!name || busy) return;
    setBusy(true);
    try {
      const album = { id: Date.now() + "-" + Math.random().toString(36).slice(2), name };
      await createAlbum(album.id, album.name);
      setActiveAlbum(album);
      setAlbumDialog(false);
      setAlbumName("");
      try { await reload(); } catch { setError("Restart to refresh albums."); }
    } catch { Alert.alert("Could not create album", "Please try again."); }
    finally { setBusy(false); }
  }
  async function importPhotos() {
    setMenuOpen(false);
    if (busy) return;
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'], allowsEditing: false, allowsMultipleSelection: true, quality: 1,
      });
      if (result.canceled || !result.assets?.length) return;
      setBusy(true);
      let saved = 0;
      for (const asset of result.assets) {
        let copy = null;
        try {
          copy = await preservePhoto(asset.uri);
          const now = Date.now();
          await saveMemory({
            id: now + '-' + Math.random().toString(36).slice(2),
            title: asset.fileName?.replace(/\.[^.]+$/, '') || 'Saved photo',
            kind: 'photo', albumId: activeAlbum?.id ?? null, body: '', momentDate: today(), tags: '', photoUri: copy,
            photoWidth: asset.width || null, photoHeight: asset.height || null,
            createdAt: now, updatedAt: now,
          });
          saved++;
        } catch {
          if (copy) removePhoto(copy);
        }
      }
      try { await reload(); } catch { setError('Restart to refresh your photos.'); }
      if (saved !== result.assets.length) {
        Alert.alert('Some photos could not be saved', saved + ' of ' + result.assets.length + ' saved. Check available storage and try again.');
      }
    } catch {
      Alert.alert('Photo unavailable', 'Please try selecting photos again.');
    } finally { setBusy(false); }
  }
  async function pickPhoto() {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: false, quality: 1 });
      if (!result.canceled && result.assets[0]) {
        const a = result.assets[0];
        setPhoto({ uri: a.uri, width: a.width, height: a.height });
      }
    } catch { Alert.alert('Photo unavailable', 'Please try selecting the photo again.'); }
  }
  async function save() {
    if (busy) return;
    const momentDate = date.trim() || today();
    if (!validDate(momentDate)) {
      Alert.alert('Check the date', 'Use YYYY-MM-DD, or leave it blank for today.');
      return;
    }
    setBusy(true);
    let copied = null;
    let committed = false;
    try {
      let uri = photo?.uri ?? null;
      if (photo && photo.uri !== editing?.photoUri) {
        copied = await preservePhoto(photo.uri);
        uri = copied;
      }
      const now = Date.now();
      const m = {
        id: editing?.id ?? now + '-' + Math.random().toString(36).slice(2),
        title, body, momentDate, tags, photoUri: uri,
        kind: editing?.kind ?? editorMode, albumId: editing?.albumId ?? null,
        photoWidth: photo?.width || null, photoHeight: photo?.height || null,
        createdAt: editing?.createdAt ?? now, updatedAt: now,
      };
      await saveMemory(m);
      committed = true;
      if (editing?.photoUri && editing.photoUri !== uri) removePhoto(editing.photoUri);
      setSelected(m);
      setScreen('detail');
      try { await reload(); } catch { setError('Saved. Restart to refresh your timeline.'); }
    } catch {
      if (!committed && copied) removePhoto(copied);
      Alert.alert('Could not save', 'Check available device storage and try again.');
    } finally { setBusy(false); }
  }
  async function shareLetter(letter) {
    const message = [letter.title, letter.momentDate, letter.body, letter.tags].filter(Boolean).join("\n\n");
    try { await Share.share({ message }); }
    catch { Alert.alert("Could not share letter", "Please try again."); }
  }
  function confirmDelete(m) {
    Alert.alert(m.kind === 'photo' ? 'Remove this photo?' : m.kind === 'letter' ? 'Remove this letter?' : 'Remove this capsule?', 'This removes the saved item from this device.', [
      { text: 'Keep', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: async () => {
        try {
          await deleteMemory(m.id);
          removePhoto(m.photoUri);
          setScreen('timeline');
          await reload();
        } catch { Alert.alert('Could not refresh', 'Please restart the app to check your timeline.'); }
      } },
    ]);
  }
  const anniversaryStats = relationshipCount(anniversary, currentDay);
  const capsuleCount = items.filter(m => !m.kind || m.kind === 'capsule').length;
  const visibleItems = items.filter(m => collection === 'Photos' ? m.kind === 'photo' && (m.albumId ?? null) === (activeAlbum?.id ?? null) : collection === 'Letters' ? m.kind === 'letter' : !m.kind || m.kind === 'capsule');
  function card(m) {
    return <Pressable key={m.id} accessibilityRole="button" onPress={() => { setSelected(m); setScreen('detail'); }} style={s.card}>
      <Text style={s.eyebrow}>{m.momentDate}  /  {m.kind === 'photo' ? 'PHOTO' : m.kind === 'letter' ? 'LETTER' : 'CAPSULE'}</Text>
      {collection === "Timeline" && m.photoUri ? <FramedPhoto uri={m.photoUri} width={m.photoWidth} height={m.photoHeight} /> : null}
      <Text style={s.cardTitle}>{m.title || (m.kind === "letter" ? "Untitled letter" : "Untitled moment")}</Text>
      {collection !== "Photos" && m.body ? <Text numberOfLines={4} style={s.body}>{m.body}</Text> : null}
      {m.tags ? <Text style={s.tag}>{m.tags}</Text> : null}
      <Text style={s.link}>OPEN {m.kind === "photo" ? "PHOTO" : m.kind === "letter" ? "LETTER" : "CAPSULE"} →</Text>
    </Pressable>;
  }
  const back = () => setScreen(screen === 'editor' && editing ? 'detail' : 'timeline');
  return <SafeAreaView style={s.safe}>
    <StatusBar barStyle="dark-content" />
    <View style={s.header}>
      <View><Text style={s.eyebrow}>✦ MY CAPSULE SPACE ✦</Text><Text style={s.brand}>MemoryCapsule</Text></View>
      <View style={s.badge}><Pixel name="heart" size={2} /></View>
    </View>
    {screen === 'timeline' && <>
      <ScrollView contentContainerStyle={[s.content, collection === "Photos" && { paddingBottom: 110 }]}>
        <View style={s.hero}>
          <View style={s.heroTop}><Text style={s.eyebrow}>{collection === "Photos" ? "PHOTO LIBRARY" : collection === "Letters" ? "LETTER COLLECTION" : "TIME CAPSULE"}</Text><Pixel name={collection === "Letters" ? "letter" : "capsule"} size={width > 360 ? 5 : 4} /></View>
          <Text style={s.heroTitle}>{collection === "Photos" ? (activeAlbum?.name || "Photo Library") : collection === "Letters" ? "Our Letters" : "Our Timeline"}</Text>
          <Text style={s.body}>{collection === "Photos" ? "Your saved photos and albums." : collection === "Letters" ? "Your own collection of heartfelt words." : "A collection of moments worth keeping."}</Text>
          {collection === "Photos" ? <View style={s.heroInset}>
            <Text style={s.cardTitle}>{items.filter(m => m.kind === "photo" && (!activeAlbum || m.albumId === activeAlbum.id)).length} {items.filter(m => m.kind === "photo" && (!activeAlbum || m.albumId === activeAlbum.id)).length === 1 ? "photo" : "photos"}</Text>
          </View> : collection === "Letters" ? <View style={s.heroInset}><Text style={s.cardTitle}>{items.filter(m => m.kind === "letter").length} {items.filter(m => m.kind === "letter").length === 1 ? "letter" : "letters"}</Text></View> : <View style={s.heroInset}><Text style={s.eyebrow}>✦ PRESERVED MOMENTS</Text><Text style={s.cardTitle}>{capsuleCount} {capsuleCount === 1 ? "capsule" : "capsules"}</Text></View>}
        </View>
        {collection === 'Timeline' && <View style={s.anniversaryCard}>
          <View style={s.albumActions}>
            <Text style={s.eyebrow}>♥ ANNIVERSARY COUNTER</Text>
            <Pressable onPress={() => { setAnniversaryInput(anniversary || localDate()); setAnniversaryDialog(true); }}>
              <Text style={s.link}>{anniversary ? 'CHANGE DATE' : 'SET DATE'}</Text>
            </Pressable>
          </View>
          {anniversaryStats ? <>
            <Text style={s.cardTitle}>{anniversaryStats.years}y · {anniversaryStats.months}m · {anniversaryStats.days}d</Text>
            <Text style={s.body}>{anniversaryStats.totalDays} days together</Text>
            <Text style={s.tag}>{anniversaryStats.daysToAnniversary === 0 ? 'Anniversary today!' : anniversaryStats.daysToNext === 0 ? 'Monthsary today!' : 'Next monthsary: ' + anniversaryStats.nextDate + ' · ' + anniversaryStats.daysToNext + ' days'}</Text>
            <Text style={s.tag}>Next anniversary: {anniversaryStats.nextAnniversary} · {anniversaryStats.daysToAnniversary} days</Text>
          </> : <Text style={s.body}>Set your special date to count your monthsaries and anniversaries.</Text>}
        </View>}
        {collection === 'Timeline' && <Pressable onPress={() => setBackupDialog(true)} style={s.backupLink}>
          <Text style={s.link}>▣ LOCAL BACKUP & RESTORE →</Text>
        </Pressable>}
        {collection === 'Letters'
          ? <Button label="＋ WRITE A LETTER" onPress={() => openEditor(null, 'letter')} tone={C.lilac} disabled={!ready} />
          : collection === 'Timeline'
            ? <Button label="＋ CREATE A CAPSULE" onPress={() => openEditor()} tone={C.lilac} disabled={!ready} />
            : null}
        <View style={s.collectionTabs}>
          {["Timeline", "Photos", "Letters"].map(tab => <Pressable key={tab} accessibilityRole="button" accessibilityState={{ selected: collection === tab }} onPress={() => { setCollection(tab); setActiveAlbum(null); setMenuOpen(false); }} style={[s.collectionTab, collection === tab && s.selectedTab]}>
            <Text style={s.tabText}>{tab}</Text>
          </Pressable>)}
        </View>
        <View style={s.section}><Pixel name={collection === "Letters" ? "letter" : "clock"} size={2} /><Text style={s.eyebrow}>{collection.toUpperCase()}</Text></View>
        {collection === 'Photos' && activeAlbum ? <View style={s.albumActions}>
          <Pressable onPress={() => setActiveAlbum(null)}><Text style={s.link}>← ALL ALBUMS</Text></Pressable>
          <Pressable onPress={confirmDeleteAlbum}><Text style={s.link}>DELETE ALBUM</Text></Pressable>
        </View> : null}
        {collection === 'Photos' && !activeAlbum && albums.length > 0 ? <View style={s.albumGrid}>
          {albums.map(album => <Pressable key={album.id} accessibilityRole="button"
            accessibilityLabel={"Open album " + album.name} onPress={() => setActiveAlbum(album)} style={s.folderTile}>
            <Pixel name="folder" size={width > 360 ? 6 : 5} />
            <Text style={s.folderName}>{album.name}</Text>
            <Text style={s.folderCount}>{items.filter(m => m.kind === "photo" && m.albumId === album.id).length} {items.filter(m => m.kind === "photo" && m.albumId === album.id).length === 1 ? "photo" : "photos"}</Text>
          </Pressable>)}
        </View> : null}
        {error ? <Text style={s.body}>{error}</Text> : null}
        {!ready && !error ? <Text style={s.body}>Opening local capsules…</Text> : null}
        {ready && !visibleItems.length && !(collection === "Photos" && !activeAlbum && albums.length) ? <View style={s.empty}>
          <Pixel name="letter" size={4} />
          <Text style={s.cardTitle}>{collection === "Photos" ? (activeAlbum ? "This album is empty" : "No loose photos yet") : collection === "Letters" ? "No letters yet" : "Your first capsule awaits"}</Text>
          <Text style={s.body}>{collection === "Photos" ? "Use the plus button to add photos to this library." : collection === "Letters" ? "Notes and letters saved in capsules will appear here." : "Preserve a photo or a few words from a happy moment."}</Text>
        </View> : null}
        {collection === 'Photos' ? <View style={s.photoGrid}>
          {visibleItems.map(m => <Pressable key={m.id} accessibilityRole="button" accessibilityLabel="Open photo"
            onPress={() => { setSelected(m); setScreen('detail'); }} style={[s.photoTile, !activeAlbum && s.libraryPhotoTile]}>
            <Photo uri={m.photoUri} width={m.photoWidth} height={m.photoHeight} />
          </Pressable>)}
        </View> : visibleItems.map(card)}
        <Text style={s.foot}>● Saved on this device</Text>
      </ScrollView>
    </>}
    {screen === 'editor' && <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <Pressable onPress={back}><Text style={s.link}>← BACK</Text></Pressable>
        <View style={s.card}>
          <Text style={s.eyebrow}>✦ PRESERVE A MOMENT</Text>
          <Text style={s.heroTitle}>{editing ? (editorMode === 'photo' ? 'Edit photo' : editorMode === 'letter' ? 'Edit letter' : 'Edit capsule') : editorMode === 'letter' ? 'New letter' : 'New capsule'}</Text>
          <Text style={s.label}>TITLE · OPTIONAL</Text>
          <TextInput style={s.input} value={title} onChangeText={setTitle} placeholder="A moment to remember" placeholderTextColor={C.muted} />
          <Text style={s.label}>DATE · YYYY-MM-DD</Text>
          <TextInput style={s.input} value={date} onChangeText={setDate} placeholder={today()} placeholderTextColor={C.muted} />
          <Text style={s.label}>TAGS · OPTIONAL</Text>
          <TextInput style={s.input} value={tags} onChangeText={setTags} placeholder="walk, weekend" placeholderTextColor={C.muted} />
          {editorMode !== 'letter' && <>
          <Text style={s.label}>PHOTO · OPTIONAL</Text>
          {photo ? (editorMode === "photo" ? <Photo uri={photo.uri} width={photo.width} height={photo.height} /> : <FramedPhoto uri={photo.uri} width={photo.width} height={photo.height} />) : null}
          <Button label={photo ? 'CHANGE PHOTO' : 'PICK A PHOTO'} onPress={pickPhoto} tone={C.mint} />
          {photo && editorMode !== 'photo' ? <Pressable onPress={() => setPhoto(null)}><Text style={s.link}>REMOVE PHOTO</Text></Pressable> : null}
          </>}
          {editorMode !== 'photo' && <>
          <Text style={s.label}>LETTER OR NOTE · OPTIONAL</Text>
          <TextInput style={[s.input, s.letterInput]} value={body} onChangeText={setBody} multiline
            textAlignVertical="top" placeholder="Write anything you want to keep…" placeholderTextColor={C.muted} />
          </>}
          <Button label={busy ? 'SAVING…' : editorMode === 'letter' ? 'SAVE LETTER' : editorMode === 'photo' ? 'SAVE PHOTO' : 'SAVE CAPSULE'} onPress={save} disabled={busy} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>}
    {screen === 'detail' && selected && <ScrollView contentContainerStyle={s.content}>
      <Pressable onPress={() => setScreen('timeline')}><Text style={s.link}>← {collection.toUpperCase()}</Text></Pressable>
      {selected.kind === 'photo' ? <View style={s.plainPhotoDetail}>
        {selected.photoUri ? <Photo uri={selected.photoUri} width={selected.photoWidth} height={selected.photoHeight} /> : null}
      </View> : <View style={s.card}>
        <Text style={s.eyebrow}>{selected.momentDate} / {selected.kind === 'photo' ? 'PHOTO' : selected.kind === 'letter' ? 'LETTER' : 'CAPSULE'}</Text>
        <Text style={s.heroTitle}>{selected.title || (selected.kind === 'letter' ? 'Untitled letter' : 'Untitled moment')}</Text>
        {selected.photoUri ? <FramedPhoto uri={selected.photoUri} width={selected.photoWidth} height={selected.photoHeight} /> : null}
        {selected.tags ? <Text style={s.tag}>{selected.tags}</Text> : null}
        <Text selectable style={s.body}>{selected.body}</Text>
      </View>}
      {selected.kind === "letter" ? <Button label="SHARE LETTER" onPress={() => shareLetter(selected)} tone={C.mint} /> : selected.kind !== "photo" && <Button label="SHARE PHOTO STRIP" onPress={() => setStripVisible(true)} tone={C.mint} />}
      {selected.kind !== "photo" && <Button label={selected.kind === "letter" ? "EDIT LETTER" : "EDIT CAPSULE"} onPress={() => openEditor(selected)} tone={C.lilac} />}
      <Button label={selected.kind === "photo" ? "REMOVE PHOTO" : selected.kind === "letter" ? "REMOVE LETTER" : "REMOVE CAPSULE"} onPress={() => confirmDelete(selected)} />
    </ScrollView>}
    {screen === 'timeline' && collection === 'Photos' && <View style={s.floatingArea}>
      {menuOpen && <View style={s.floatingMenu}>
        <Pressable accessibilityRole="button" onPress={importPhotos} disabled={busy || !ready} style={s.menuItem}>
          <Text style={s.tabText}>＋ Add Photo</Text>
        </Pressable>
        {!activeAlbum && <><Pressable accessibilityRole="button" onPress={() => { setMenuOpen(false); setAlbumName(''); setAlbumDialog(true); }} disabled={!ready} style={s.menuItem}>
          <Pixel name="folder" size={2} /><Text style={s.tabText}>Add Album</Text>
        </Pressable></>}
      </View>}
      <Pressable accessibilityRole="button" accessibilityLabel={menuOpen ? "Close add menu" : activeAlbum ? "Add photo" : "Add photo or album"}
        onPress={() => setMenuOpen(!menuOpen)} disabled={!ready || busy} style={s.floatingPlus}>
        <Text style={s.plusText}>{menuOpen ? '×' : '+'}</Text>
      </Pressable>
    </View>}
    <Modal visible={anniversaryDialog} transparent animationType="fade" onRequestClose={() => setAnniversaryDialog(false)}>
      <View style={s.dialogBackdrop}><View style={s.dialog}>
        <Text style={s.heroTitle}>Your special date</Text>
        <Text style={s.body}>Enter the date your relationship began.</Text>
        <TextInput style={s.input} value={anniversaryInput} onChangeText={setAnniversaryInput} placeholder="YYYY-MM-DD" autoCapitalize="none" placeholderTextColor={C.muted} />
        <Button label="SAVE DATE" onPress={saveAnniversary} tone={C.pink} />
        <Pressable onPress={() => setAnniversaryDialog(false)}><Text style={s.link}>CANCEL</Text></Pressable>
      </View></View>
    </Modal>
    <Modal visible={backupDialog} transparent animationType="fade" onRequestClose={() => setBackupDialog(false)}>
      <View style={s.dialogBackdrop}><View style={s.dialog}>
        <Text style={s.heroTitle}>Local Backup</Text>
        <Text style={s.body}>Export your capsules, photos, albums, letters and anniversary date to a file. Save it somewhere you can access later.</Text>
        <Text style={s.tag}>Backup files contain your private photos and letters in readable form. Choose where to store them carefully.</Text>
        <Button label={busy ? "WORKING…" : "EXPORT BACKUP"} onPress={runExport} disabled={busy} tone={C.pink} />
        <Button label="RESTORE BACKUP" onPress={requestRestore} disabled={busy} tone={C.lilac} />
        <Pressable onPress={() => setBackupDialog(false)}><Text style={s.link}>CLOSE</Text></Pressable>
      </View></View>
    </Modal>
    <Modal visible={albumDialog} transparent animationType="fade" onRequestClose={() => setAlbumDialog(false)}>
      <View style={s.dialogBackdrop}><View style={s.dialog}>
        <Pixel name="folder" size={4} />
        <Text style={s.heroTitle}>New album</Text>
        <TextInput style={s.input} value={albumName} onChangeText={setAlbumName} placeholder="Album name" placeholderTextColor={C.muted} />
        <Button label="CREATE ALBUM" onPress={addAlbum} disabled={!albumName.trim() || busy} tone={C.pink} />
        <Pressable onPress={() => setAlbumDialog(false)}><Text style={s.link}>CANCEL</Text></Pressable>
      </View></View>
    </Modal>
    <CapsuleStrip visible={stripVisible} memory={selected} onClose={() => setStripVisible(false)} />
  </SafeAreaView>;
}
export default function App() {
  return <SafeAreaProvider><Main /></SafeAreaProvider>;
}
const mono = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' });
const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  floatingArea: { position: 'absolute', right: 18, bottom: 18, alignItems: 'flex-end', gap: 10, zIndex: 10, elevation: 6 },
  floatingPlus: { width: 56, height: 56, backgroundColor: '#F2CBD7', borderWidth: 3, borderColor: '#A5798B', borderBottomWidth: 5, alignItems: 'center', justifyContent: 'center' },
  plusText: { fontFamily: 'monospace', fontSize: 34, fontWeight: '800', color: '#80576B', lineHeight: 40 },
  floatingMenu: { backgroundColor: C.paper, borderWidth: 2, borderColor: '#A5798B', padding: 6, gap: 4 },
  menuItem: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#F8DCE6', padding: 12 },
  anniversaryCard: { backgroundColor: "#FCE3E9", borderWidth: 2, borderColor: "#DDB8C5", padding: 14, gap: 6 },
  backupLink: { alignSelf: "flex-start" },
  albumActions: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  albumGrid: { flexDirection: "row", flexWrap: "wrap" },
  folderTile: { width: "50%", alignItems: "center", gap: 6, padding: 6 },
  folderCount: { fontFamily: "monospace", fontSize: 11, color: C.muted },
  folderName: { fontFamily: "monospace", fontWeight: "700", fontSize: 13, color: C.ink, textAlign: "center" },
  photoGrid: { flexDirection: "row", flexWrap: "wrap", alignItems: "flex-start" },
  photoTile: { width: "25%", padding: 3 },
  libraryPhotoTile: { width: "50%" },
  plainPhotoDetail: { width: "100%" },
  albumCard: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, backgroundColor: '#F8DCE6', borderWidth: 2, borderColor: '#B48A9A' },
  dialogBackdrop: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: 'rgba(73,58,66,0.35)' },
  dialog: { backgroundColor: C.paper, borderWidth: 3, borderColor: '#B48A9A', padding: 18, gap: 12 },
  header: { paddingHorizontal: 20, paddingVertical: 12, backgroundColor: C.paper, borderBottomWidth: 2, borderColor: C.border, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  eyebrow: { fontFamily: mono, fontSize: 10, fontWeight: '700', letterSpacing: 1, color: C.muted },
  brand: { fontFamily: mono, fontSize: 23, fontWeight: '800', color: C.ink },
  badge: { backgroundColor: C.yellow, borderWidth: 2, borderColor: C.border, padding: 9 },
  content: { padding: 18, gap: 14, paddingBottom: 28 },
  hero: { backgroundColor: C.pink, borderWidth: 3, borderColor: '#E9B8C7', padding: 17, gap: 8 },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heroTitle: { color: C.ink, fontFamily: mono, fontSize: 27, fontWeight: '800' },
  heroInset: { backgroundColor: C.paper, borderWidth: 2, borderColor: C.border, padding: 10, marginTop: 5 },
  button: { borderWidth: 2, borderColor: '#D8BAC4', paddingVertical: 13, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 4 },
  buttonText: { fontFamily: mono, fontSize: 12, fontWeight: '800', color: C.ink, letterSpacing: 0.5 },
  collectionTabs: { flexDirection: "row", gap: 8 },
  collectionTab: { flex: 1, paddingVertical: 10, alignItems: "center", borderWidth: 2, borderColor: C.border, backgroundColor: C.paper },
  selectedTab: { backgroundColor: C.lilac, borderColor: C.purple },
  tabText: { fontFamily: mono, fontWeight: "700", color: C.ink, fontSize: 12 },
  section: { flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 8 },
  card: { backgroundColor: C.paper, borderWidth: 2, borderColor: C.border, padding: 15, gap: 10 },
  cardTitle: { fontFamily: mono, fontSize: 17, fontWeight: '800', color: C.ink },
  body: { color: C.ink, fontSize: 15, lineHeight: 23 },
  empty: { borderWidth: 2, borderStyle: 'dashed', borderColor: C.border, backgroundColor: C.paper, padding: 22, gap: 12, alignItems: 'center' },
  photoWrap: { width: '100%', overflow: 'hidden', borderWidth: 3, borderColor: '#A5798B', backgroundColor: '#F2CBD7', padding: 21 },
  innerFrame: { borderWidth: 3, borderColor: '#F7E6BE', backgroundColor: '#A5798B' },
  frameTop: { position: 'absolute', top: 0, left: 0, right: 0, height: 15, flexDirection: 'row' },
  frameBottom: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 15, flexDirection: 'row' },
  frameLeft: { position: 'absolute', top: 0, bottom: 0, left: 0, width: 15, overflow: 'hidden' },
  frameRight: { position: 'absolute', top: 0, bottom: 0, right: 0, width: 15, overflow: 'hidden' },
  tag: { color: C.purple, fontFamily: mono, fontSize: 12 },
  link: { color: C.rose, fontFamily: mono, fontWeight: '700', fontSize: 11, paddingVertical: 6 },
  foot: { textAlign: 'center', color: C.green, fontFamily: mono, fontSize: 11 },
  label: { fontFamily: mono, fontSize: 11, fontWeight: '700', color: C.muted, marginTop: 4 },
  input: { borderWidth: 2, borderColor: C.border, backgroundColor: C.bg, color: C.ink, padding: 10, fontSize: 16 },
  letterInput: { minHeight: 160 },
});
