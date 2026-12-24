import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert, Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView,
  Share, StatusBar, StyleSheet, Text, TextInput, View, useWindowDimensions,
} from 'react-native';
import { C, mono, s } from './src/styles';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import CapsuleStrip from './src/CapsuleStrip';
import PhotoStripDesigner from './src/PhotoStripDesigner';
import FlowerStudio from './src/FlowerStudio';
import { LetterEnvelope, LetterOptions, LetterPaper, getLetterPaper, isLetterLocked } from './src/LetterStationery';
import { CapsulePod, TimeCapsuleOptions, capsuleOpeningDate, isTimeCapsuleLocked } from './src/TimeCapsule';
import { createAlbum, deleteAlbum, deleteMemory, deletePhotos, movePhotos, getSetting, listAlbums, listMemories, saveMemory, setSetting } from './src/db';
import { localDate, parseDay, relationshipCount } from './src/anniversary';
import { formatDateInput } from './src/dateInput';
import { covers, tapes, getCover, getTape } from './src/decorations';
import { chooseBackup, exportBackup, restoreBackup } from './src/backup';
import { preservePhoto, removePhoto } from './src/photos';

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
  flower: ['..11..11..','..211112..','1122222211','1222442221','1122442211','..122221..','....11....','...3113...'],
  photo: ['11111111','12222221','12332221','12332221','12224121','12441441','14444441','11111111'],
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
function PixelStepFill({ color, inset = 0 }) {
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    <View style={{ position: 'absolute', top: inset, bottom: inset, left: inset + 4, right: inset + 4, backgroundColor: color }} />
    <View style={{ position: 'absolute', top: inset + 4, bottom: inset + 4, left: inset, right: inset, backgroundColor: color }} />
  </View>;
}
function PixelSectionButton({ label, icon, selected, onPress }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPressIn={onPress} onPress={onPress}
    style={({ pressed }) => [s.pixelTab, pressed && { transform: [{ translateY: 2 }] }]}>
    <View pointerEvents="none" style={{ position: 'absolute', top: 3, bottom: -3, left: 2, right: -2 }}>
      <PixelStepFill color="#CDAAB9" />
    </View>
    <PixelStepFill color={selected ? C.purple : '#B48A9A'} />
    <PixelStepFill color={selected ? C.lilac : C.paper} inset={2} />
    <View style={s.pixelTabContent} pointerEvents="none">
      <Pixel name={icon} size={2} />
      <Text numberOfLines={1} style={[s.tabText, selected && { color: C.purple }]}>{label}</Text>
    </View>
  </Pressable>;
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
const PhotoLibraryTile = React.memo(function PhotoLibraryTile({ photo, inAlbum, selecting, checked, onTap, onHold }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={selecting ? 'Select photo' : 'Open photo'}
    accessibilityState={selecting ? { selected: checked } : undefined}
    onPressIn={selecting ? () => onTap(photo) : undefined}
    onPress={selecting ? undefined : () => onTap(photo)} onLongPress={selecting ? undefined : () => onHold(photo.id)}
    style={[s.photoTile, !inAlbum && s.libraryPhotoTile, checked && s.checkedPhotoTile]}>
    <Photo uri={photo.photoUri} width={photo.photoWidth} height={photo.photoHeight} />
    {selecting && <View pointerEvents="none" style={[s.photoCheck, checked && s.photoCheckActive]}>
      <Text style={s.photoCheckText}>{checked ? '✓' : ''}</Text>
    </View>}
  </Pressable>;
});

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

function WashiTape({ value }) {
  const tape = getTape(value);
  if (tape.id === 'none') return null;
  const colorAt = (x, y) => tape.id === 'stripes' ? (x + y) % 4 < 2
    : tape.id === 'dots' ? x % 4 === 1 && y % 3 === 1
    : (Math.floor(x / 2) + Math.floor(y / 2)) % 2 === 0;
  return <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={s.washi}>
    {Array.from({ length: 4 }, (_, y) => <View key={y} style={{ flexDirection: 'row' }}>
      {Array.from({ length: 24 }, (_, x) => <View key={x} style={{
        width: 3, height: 3, backgroundColor: colorAt(x, y) ? tape.ink : tape.color,
        opacity: (x === 0 || x === 23) && y % 2 === 0 ? 0 : 1,
      }} />)}
    </View>)}
  </View>;
}
function CapsuleDecorationPicker({ cover, tape, onCover, onTape }) {
  return <View style={s.decorationPicker}>
    <Text style={s.label}>CAPSULE COVER</Text>
    <View style={s.decorationOptions}>
      {covers.map(c => <Pressable key={c.id} accessibilityRole="button" accessibilityState={{ selected: cover === c.id }}
        onPress={() => onCover(c.id)} style={[s.decorationOption, cover === c.id && s.decorationSelected]}>
        <View style={{ width: 24, height: 18, backgroundColor: c.background, borderWidth: 2, borderColor: c.border }} />
        <Text style={s.decorationText}>{c.label}</Text>
      </Pressable>)}
    </View>
    <Text style={s.label}>PIXEL WASHI TAPE</Text>
    <View style={s.decorationOptions}>
      {tapes.map(t => <Pressable key={t.id} accessibilityRole="button" accessibilityState={{ selected: tape === t.id }}
        onPress={() => onTape(t.id)} style={[s.decorationOption, tape === t.id && s.decorationSelected]}>
        {t.id === 'none' ? <Text style={s.decorationText}>—</Text> : <WashiTape value={t.id} />}
        <Text style={s.decorationText}>{t.label}</Text>
      </Pressable>)}
    </View>
    <Text style={s.label}>PREVIEW</Text>
    <View style={[s.card, coverStyle(cover)]}>
      <WashiTape value={tape} />
      <Text style={s.cardTitle}>Your capsule</Text>
    </View>
  </View>;
}
function coverStyle(id) {
  const cover = getCover(id);
  return { backgroundColor: cover.background, borderColor: cover.border };
}

function AnniversaryCard({ date, stats, onEdit }) {
  const monthlyProgress = stats
    ? (stats.daysToNext === 0 ? 1 : stats.days / Math.max(1, stats.days + stats.daysToNext))
    : 0;
  const annualProgress = stats
    ? (stats.daysToAnniversary === 0 ? 1 : Math.min(1, (stats.months + (stats.daysToNext === 0 ? 0 : monthlyProgress)) / 12))
    : 0;
  const units = stats ? [
    [stats.years, 'YEARS', s.counterYear],
    [stats.months, 'MONTHS', s.counterMonth],
    [stats.days, 'DAYS', s.counterDay],
  ] : [];
  const milestones = stats ? [
    ['Monthsary', stats.nextDate, stats.daysToNext, monthlyProgress],
    ['Anniversary', stats.nextAnniversary, stats.daysToAnniversary, annualProgress],
  ] : [];
  return <View style={s.anniversaryCard}>
    <View style={s.counterHeader}>
      <View style={s.counterIcon}><Pixel name="heart" size={3} /></View>
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={s.counterHeading}>Anniversary</Text>
        <Text style={s.eyebrow}>{date ? 'TOGETHER SINCE ' + date : 'OUR SPECIAL DATE'}</Text>
      </View>
      <Pressable accessibilityRole="button" onPress={onEdit} style={s.counterEdit}>
        <Text style={s.link}>{date ? 'EDIT' : 'SET DATE'}</Text>
      </Pressable>
    </View>
    {stats ? <>
      <View style={s.counterUnits}>
        {units.map(([value, label, tone]) => <View key={label} style={[s.counterUnit, tone]}>
          <Text style={s.counterNumber}>{value}</Text>
          <Text style={s.counterLabel}>{label}</Text>
        </View>)}
      </View>
      <View style={s.totalDaysBadge}>
        <Text style={s.totalDaysNumber}>♥ {stats.totalDays}</Text>
        <Text style={s.totalDaysLabel}>DAYS TOGETHER</Text>
      </View>
      {milestones.map(([label, day, remaining, progress]) => <View key={label} style={s.milestoneRow}>
        <View style={s.milestoneHeading}>
          <Text style={s.milestoneName}>{label}</Text>
          <Text style={s.milestoneDays}>{remaining === 0 ? 'Today!' : remaining + 'd left'}</Text>
        </View>
        <View style={s.progressTrack}>
          <View style={[s.progressFill, { width: Math.round(progress * 100) + '%' }]} />
        </View>
        <Text style={s.milestoneDate}>{day}</Text>
      </View>)}
    </> : <View style={s.counterEmpty}>
      <Text style={s.body}>Set your special date to begin counting together.</Text>
      <Pressable accessibilityRole="button" onPress={onEdit} style={s.counterEdit}>
        <Text style={s.link}>＋ SET SPECIAL DATE</Text>
      </Pressable>
    </View>}
  </View>;
}

function Main() {
  const { width } = useWindowDimensions();
  const [screen, setScreen] = useState('timeline');
  const [collection, setCollection] = useState('Timeline');
  const [visited, setVisited] = useState({ Timeline: true });
  const pages = ['Timeline', 'Photos', 'Letters', 'Flowers'];
  function goToPage(tab) {
    if (tab === collection) return;
    setVisited(previous => previous[tab] ? previous : { ...previous, [tab]: true });
    setCollection(tab); setActiveAlbum(null); setMenuOpen(false);
    setPhotoSelectionMode(false); setSelectedPhotoIds(new Set());
  }
  const [albums, setAlbums] = useState([]);
  const [activeAlbum, setActiveAlbum] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [photoSelectionMode, setPhotoSelectionMode] = useState(false);
  const [selectedPhotoIds, setSelectedPhotoIds] = useState(() => new Set());
  const [moveDialog, setMoveDialog] = useState(false);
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
  const [capsuleYears, setCapsuleYears] = useState(5);
  const [items, setItems] = useState([]);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => {
      setVisited(previous => previous.Photos && previous.Letters ? previous : { ...previous, Timeline: true, Photos: true, Letters: true });
    }, 500);
    return () => clearTimeout(timer);
  }, [ready]);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);
  const [editing, setEditing] = useState(null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [date, setDate] = useState(today());
  const [tags, setTags] = useState('');
  const [cover, setCover] = useState('paper');
  const [tape, setTape] = useState('none');
  const [letterPaper, setLetterPaper] = useState('blush');
  const [letterSeal, setLetterSeal] = useState('Heart');
  const [unlockDate, setUnlockDate] = useState('');
  const [photo, setPhoto] = useState(null);
  const [busy, setBusy] = useState(false);
  const [stripVisible, setStripVisible] = useState(false);
  const [designerVisible, setDesignerVisible] = useState(false);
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
    if (isTimeCapsuleLocked(m, localDate())) return;
    setEditorMode(m?.kind ?? mode);
    setCapsuleYears(5);
    setEditing(m);
    setTitle(m?.title ?? '');
    setBody(m?.body ?? '');
    setDate(m?.momentDate ?? today());
    setTags(m?.tags ?? '');
    setCover(getCover(m?.coverTheme).id);
    setTape(getTape(m?.tapeStyle).id);
    setLetterPaper(getLetterPaper(m?.letterPaper).id);
    setLetterSeal(m?.letterSeal || 'Heart');
    setUnlockDate(m?.unlockDate || '');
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
    if (editorMode === 'letter' && unlockDate && !parseDay(unlockDate)) {
      Alert.alert('Check the opening date', 'Use YYYY-MM-DD, or clear it to open the letter now.');
      return;
    }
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
        coverTheme: cover, tapeStyle: tape,
        letterPaper: editorMode === 'letter' ? letterPaper : null,
        letterSeal: editorMode === 'letter' ? letterSeal : null,
        unlockDate: editorMode === 'letter' ? unlockDate || null : editorMode === 'timecapsule'
          ? editing?.unlockDate ?? capsuleOpeningDate(today(), capsuleYears) : null,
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
  const capsuleCount = items.filter(m => !m.kind || m.kind === 'capsule' || m.kind === 'timecapsule').length;
  const itemsFor = tab => items.filter(m => tab === 'Photos' ? m.kind === 'photo' && (m.albumId ?? null) === (activeAlbum?.id ?? null) : tab === 'Letters' ? m.kind === 'letter' : !m.kind || m.kind === 'capsule' || m.kind === 'timecapsule');
  function endPhotoSelection() {
    setPhotoSelectionMode(false); setSelectedPhotoIds(new Set()); setMoveDialog(false);
  }
  const tapPhoto = useCallback(m => {
    if (!photoSelectionMode) { setSelected(m); setScreen('detail'); return; }
    setSelectedPhotoIds(previous => {
      const next = new Set(previous);
      if (next.has(m.id)) next.delete(m.id); else next.add(m.id);
      return next;
    });
  }, [photoSelectionMode]);
  const holdPhoto = useCallback(id => {
    setPhotoSelectionMode(true); setMenuOpen(false);
    setSelectedPhotoIds(previous => new Set([...previous, id]));
  }, []);
  async function moveSelectedPhotos(albumId) {
    if (busy || !selectedPhotoIds.size) return;
    setBusy(true);
    try {
      await movePhotos([...selectedPhotoIds], albumId);
      endPhotoSelection();
      try { await reload(); } catch { setError('Photos moved. Restart to refresh the library.'); }
    } catch { Alert.alert('Could not move photos', 'Please try again.'); }
    finally { setBusy(false); }
  }
  function removeSelectedPhotos() {
    if (busy || !selectedPhotoIds.size) return;
    const ids = [...selectedPhotoIds];
    Alert.alert('Remove ' + ids.length + (ids.length === 1 ? ' photo?' : ' photos?'),
      'This removes the saved copies from MemoryCapsule. Your phone gallery stays unchanged.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: async () => {
        setBusy(true);
        try {
          const uris = await deletePhotos(ids);
          uris.forEach(removePhoto);
          endPhotoSelection();
          try { await reload(); } catch { setError('Photos removed. Restart to refresh the library.'); }
        } catch { Alert.alert('Could not remove photos', 'Please try again.'); }
        finally { setBusy(false); }
      } },
    ]);
  }
  function card(m) {
    if (m.kind === 'timecapsule') {
      const locked = isTimeCapsuleLocked(m, currentDay);
      return <Pressable key={m.id} accessibilityRole="button" onPress={() => { setSelected(m); setScreen('detail'); }}
        style={[s.card, coverStyle(m.coverTheme)]}>
        <CapsulePod compact />
        <Text style={s.eyebrow}>{locked ? 'SEALED TIME CAPSULE' : 'TIME CAPSULE READY'}</Text>
        <Text style={s.cardTitle}>{m.title || 'Time capsule'}</Text>
        <Text style={s.link}>{locked ? 'OPENS ' + (m.unlockDate || 'ON UNKNOWN DATE') : 'OPEN CAPSULE →'}</Text>
      </Pressable>;
    }
    if (m.kind === 'letter') {
      const locked = isLetterLocked(m, currentDay);
      return <Pressable key={m.id} accessibilityRole="button" onPress={() => { setSelected(m); setScreen('detail'); }}
        style={[s.card, { backgroundColor: getLetterPaper(m.letterPaper).paper }]}>
        <LetterEnvelope paperId={m.letterPaper} seal={m.letterSeal || 'Heart'} compact />
        <Text style={s.eyebrow}>{locked ? 'SEALED LETTER' : 'LETTER'} / {m.momentDate}</Text>
        <Text style={s.cardTitle}>{m.title || 'Untitled letter'}</Text>
        <Text style={s.link}>{locked ? 'OPENS ' + m.unlockDate : 'OPEN LETTER →'}</Text>
      </Pressable>;
    }
    return <Pressable key={m.id} accessibilityRole="button" onPress={() => { setSelected(m); setScreen('detail'); }} style={[s.card, m.kind === 'capsule' && coverStyle(m.coverTheme)]}>
      {m.kind === 'capsule' && <WashiTape value={m.tapeStyle} />}
      <Text style={s.eyebrow}>{m.momentDate}  /  {m.kind === 'photo' ? 'PHOTO' : m.kind === 'letter' ? 'LETTER' : 'CAPSULE'}</Text>
      {(!m.kind || m.kind === "capsule") && m.photoUri ? <FramedPhoto uri={m.photoUri} width={m.photoWidth} height={m.photoHeight} /> : null}
      <Text style={s.cardTitle}>{m.title || (m.kind === "letter" ? "Untitled letter" : "Untitled moment")}</Text>
      {m.kind !== "photo" && m.body ? <Text numberOfLines={4} style={s.body}>{m.body}</Text> : null}
      {m.tags ? <Text style={s.tag}>{m.tags}</Text> : null}
      <Text style={s.link}>OPEN {m.kind === "photo" ? "PHOTO" : m.kind === "letter" ? "LETTER" : "CAPSULE"} →</Text>
    </Pressable>;
  }
  const back = () => setScreen(screen === 'editor' && editing ? 'detail' : 'timeline');
  function renderPage(tab) {
    const visibleItems = itemsFor(tab);
    return (
      <ScrollView style={{ flex: 1 }} directionalLockEnabled decelerationRate="normal" contentContainerStyle={[s.content, { paddingBottom: 72 }, tab === "Photos" && { paddingBottom: 162 }]}>
        <View style={s.hero}>
          <View style={s.heroTop}><Text style={s.eyebrow}>{tab === "Photos" ? "PHOTO LIBRARY" : tab === "Letters" ? "LETTER COLLECTION" : "TIME CAPSULE"}</Text><Pixel name={tab === "Letters" ? "letter" : "capsule"} size={width > 360 ? 5 : 4} /></View>
          <Text style={s.heroTitle}>{tab === "Photos" ? (activeAlbum?.name || "Photo Library") : tab === "Letters" ? "Our Letters" : "Our Timeline"}</Text>
          <Text style={s.body}>{tab === "Photos" ? "Your saved photos and albums." : tab === "Letters" ? "Your own collection of heartfelt words." : "A collection of moments worth keeping."}</Text>
          {tab === "Photos" ? <View style={s.heroInset}>
            <Text style={s.cardTitle}>{items.filter(m => m.kind === "photo" && (!activeAlbum || m.albumId === activeAlbum.id)).length} {items.filter(m => m.kind === "photo" && (!activeAlbum || m.albumId === activeAlbum.id)).length === 1 ? "photo" : "photos"}</Text>
          </View> : tab === "Letters" ? <View style={s.heroInset}><Text style={s.cardTitle}>{items.filter(m => m.kind === "letter").length} {items.filter(m => m.kind === "letter").length === 1 ? "letter" : "letters"}</Text></View> : <View style={s.heroInset}><Text style={s.eyebrow}>✦ PRESERVED MOMENTS</Text><Text style={s.cardTitle}>{capsuleCount} {capsuleCount === 1 ? "capsule" : "capsules"}</Text></View>}
        </View>
        {tab === 'Timeline' && <Button label="＋ SEAL A TIME CAPSULE" onPress={() => openEditor(null, 'timecapsule')} tone={C.pink} disabled={!ready} />}
        {tab === 'Timeline' && <AnniversaryCard date={anniversary} stats={anniversaryStats}
          onEdit={() => { setAnniversaryInput(anniversary || localDate()); setAnniversaryDialog(true); }} />}
        {tab === 'Timeline' && <Pressable onPress={() => setBackupDialog(true)} style={s.backupLink}>
          <Text style={s.link}>▣ LOCAL BACKUP & RESTORE →</Text>
        </Pressable>}
        {tab === 'Letters'
          ? <Button label="＋ WRITE A LETTER" onPress={() => openEditor(null, 'letter')} tone={C.lilac} disabled={!ready} />
          : tab === 'Timeline'
            ? <Button label="＋ CREATE A CAPSULE" onPress={() => openEditor()} tone={C.lilac} disabled={!ready} />
            : null}
        <View style={s.section}><Pixel name={tab === "Letters" ? "letter" : "clock"} size={2} /><Text style={s.eyebrow}>{tab.toUpperCase()}</Text></View>
        {tab === 'Photos' && photoSelectionMode && <View style={s.selectionTools}>
          <Pressable accessibilityRole="button" disabled={!visibleItems.length} onPress={() => {
            const allSelected = visibleItems.every(m => selectedPhotoIds.has(m.id));
            setSelectedPhotoIds(allSelected ? new Set() : new Set(visibleItems.map(m => m.id)));
          }} style={s.selectionAction}><Text style={s.tabText}>{visibleItems.length && visibleItems.every(m => selectedPhotoIds.has(m.id)) ? 'CLEAR ALL' : 'SELECT ALL'}</Text></Pressable>
        </View>}
        {tab === 'Photos' && activeAlbum && !photoSelectionMode ? <View style={s.albumActions}>
          <Pressable onPress={() => setActiveAlbum(null)}><Text style={s.link}>← ALL ALBUMS</Text></Pressable>
          <Pressable onPress={confirmDeleteAlbum}><Text style={s.link}>DELETE ALBUM</Text></Pressable>
        </View> : null}
        {tab === 'Photos' && !activeAlbum && !photoSelectionMode && albums.length > 0 ? <View style={s.albumGrid}>
          {albums.map(album => <Pressable key={album.id} accessibilityRole="button"
            accessibilityLabel={"Open album " + album.name} onPress={() => setActiveAlbum(album)} style={s.folderTile}>
            <Pixel name="folder" size={width > 360 ? 6 : 5} />
            <Text style={s.folderName}>{album.name}</Text>
            <Text style={s.folderCount}>{items.filter(m => m.kind === "photo" && m.albumId === album.id).length} {items.filter(m => m.kind === "photo" && m.albumId === album.id).length === 1 ? "photo" : "photos"}</Text>
          </Pressable>)}
        </View> : null}
        {error ? <Text style={s.body}>{error}</Text> : null}
        {!ready && !error ? <Text style={s.body}>Opening local capsules…</Text> : null}
        {ready && !visibleItems.length && !(tab === "Photos" && !activeAlbum && !photoSelectionMode && albums.length) ? <View style={s.empty}>
          <Pixel name="letter" size={4} />
          <Text style={s.cardTitle}>{tab === "Photos" ? (activeAlbum ? "This album is empty" : "No loose photos yet") : tab === "Letters" ? "No letters yet" : "Your first capsule awaits"}</Text>
          <Text style={s.body}>{tab === "Photos" ? "Use the plus button to add photos to this library." : tab === "Letters" ? "Notes and letters saved in capsules will appear here." : "Preserve a photo or a few words from a happy moment."}</Text>
        </View> : null}
        {tab === 'Photos' ? <View style={s.photoGrid}>
          {visibleItems.map(m => <PhotoLibraryTile key={m.id} photo={m} inAlbum={!!activeAlbum}
            selecting={photoSelectionMode} checked={selectedPhotoIds.has(m.id)} onTap={tapPhoto} onHold={holdPhoto} />)}
        </View> : visibleItems.map(card)}
        <Text style={s.foot}>● Saved on this device</Text>
      </ScrollView>
    );
  }
  const otherPages = useMemo(() => ({
    Timeline: visited.Timeline ? renderPage('Timeline') : null,
    Letters: visited.Letters ? renderPage('Letters') : null,
  }), [visited, items, albums, activeAlbum, anniversary, currentDay, width, ready, error]);
  const photoPage = useMemo(() => visited.Photos ? renderPage('Photos') : null,
    [visited.Photos, items, albums, activeAlbum, width, ready, error, photoSelectionMode, selectedPhotoIds, tapPhoto, holdPhoto]);
  const pageContents = { ...otherPages, Photos: photoPage, Flowers: visited.Flowers ? <FlowerStudio /> : null };
  return <SafeAreaView style={s.safe}>
    <StatusBar barStyle="dark-content" />
    <View style={s.header}>
      <View><Text style={s.eyebrow}>✦ MY CAPSULE SPACE ✦</Text><Text style={s.brand}>MemoryCapsule</Text></View>
      <View style={s.badge}><Pixel name="heart" size={2} /></View>
    </View>
    {screen === 'timeline' && <View style={{ flex: 1 }}>
      {pages.filter(tab => visited[tab]).map(tab => <View key={tab}
        accessibilityElementsHidden={collection !== tab} importantForAccessibility={collection === tab ? "auto" : "no-hide-descendants"}
        pointerEvents={collection === tab ? "auto" : "none"}
        style={[StyleSheet.absoluteFill, { opacity: collection === tab ? 1 : 0 }]}>
        {pageContents[tab]}
      </View>)}
      <View pointerEvents="box-none" style={s.pagerTabs}>
        {pages.map(tab => <PixelSectionButton key={tab} label={tab}
          icon={tab === 'Timeline' ? 'clock' : tab === 'Photos' ? 'photo' : tab === 'Flowers' ? 'flower' : 'letter'}
          selected={collection === tab} onPress={() => goToPage(tab)} />)}
      </View>
    </View>}
    {screen === 'editor' && <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <Pressable onPress={back}><Text style={s.link}>← BACK</Text></Pressable>
        <View style={s.card}>
          <Text style={s.eyebrow}>✦ PRESERVE A MOMENT</Text>
          <Text style={s.heroTitle}>{editing ? (editorMode === 'photo' ? 'Edit photo' : editorMode === 'letter' ? 'Edit letter' : editorMode === 'timecapsule' ? 'Edit time capsule' : 'Edit capsule') : editorMode === 'letter' ? 'New letter' : editorMode === 'timecapsule' ? 'New time capsule' : 'New capsule'}</Text>
          {editorMode === 'timecapsule' && (editing ? <><CapsulePod /><Text style={s.body}>Opened {editing.unlockDate}</Text></> :
            <TimeCapsuleOptions years={capsuleYears} onYears={setCapsuleYears} day={today()} />)}
          {(editorMode === 'capsule' || editorMode === 'timecapsule') && <CapsuleDecorationPicker cover={cover} tape={tape} onCover={setCover} onTape={setTape} />}
          <Text style={s.label}>TITLE · OPTIONAL</Text>
          <TextInput style={s.input} value={title} onChangeText={setTitle} placeholder="A moment to remember" placeholderTextColor={C.muted} />
          <Text style={s.label}>DATE · YYYY-MM-DD</Text>
          <TextInput style={[s.input, s.dateInput]} value={date} onChangeText={text => setDate(formatDateInput(text, date))} keyboardType="number-pad" autoCorrect={false} placeholder="YYYY-MM-DD" placeholderTextColor={C.muted} />
          <Text style={s.label}>TAGS · OPTIONAL</Text>
          <TextInput style={s.input} value={tags} onChangeText={setTags} placeholder="walk, weekend" placeholderTextColor={C.muted} />
          {editorMode !== 'letter' && <>
          <Text style={s.label}>PHOTO · OPTIONAL</Text>
          {photo ? (editorMode === "photo" ? <Photo uri={photo.uri} width={photo.width} height={photo.height} /> : <FramedPhoto uri={photo.uri} width={photo.width} height={photo.height} />) : null}
          <Button label={photo ? 'CHANGE PHOTO' : 'PICK A PHOTO'} onPress={pickPhoto} tone={C.mint} />
          {photo && editorMode !== 'photo' ? <Pressable onPress={() => setPhoto(null)}><Text style={s.link}>REMOVE PHOTO</Text></Pressable> : null}
          </>}
          {editorMode === 'letter' && <LetterOptions paperId={letterPaper} seal={letterSeal} unlockDate={unlockDate}
            onPaper={setLetterPaper} onSeal={setLetterSeal} onUnlock={setUnlockDate} />}
          {editorMode !== 'photo' && <>
          <Text style={s.label}>LETTER OR NOTE · OPTIONAL</Text>
          <TextInput style={[s.input, s.letterInput]} value={body} onChangeText={setBody} multiline
            textAlignVertical="top" placeholder="Write anything you want to keep…" placeholderTextColor={C.muted} />
          </>}
          <Button label={busy ? 'SAVING…' : editorMode === 'letter' ? 'SAVE LETTER' : editorMode === 'photo' ? 'SAVE PHOTO' : editorMode === 'timecapsule' && !editing ? 'SEAL TIME CAPSULE' : 'SAVE CAPSULE'} onPress={save} disabled={busy} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>}
    {screen === 'detail' && selected && <ScrollView contentContainerStyle={s.content}>
      <Pressable onPress={() => setScreen('timeline')}><Text style={s.link}>← {collection.toUpperCase()}</Text></Pressable>
      {isTimeCapsuleLocked(selected, currentDay) ? <View style={[s.card, coverStyle(selected.coverTheme)]}>
        <CapsulePod />
        <Text style={s.eyebrow}>SEALED TIME CAPSULE</Text>
        <Text style={s.heroTitle}>{selected.title || 'Time capsule'}</Text>
        <Text style={s.body}>This capsule opens on {selected.unlockDate || 'its saved opening date'}.</Text>
      </View> : selected.kind === 'letter' ? (isLetterLocked(selected, currentDay) ?
        <View style={s.card}>
          <LetterEnvelope paperId={selected.letterPaper} seal={selected.letterSeal || 'Heart'} />
          <Text style={s.heroTitle}>{selected.title || 'Untitled letter'}</Text>
          <Text style={s.body}>This letter is sealed until {selected.unlockDate}.</Text>
        </View> : <LetterPaper paperId={selected.letterPaper} seal={selected.letterSeal || 'Heart'}>
          <Text style={s.eyebrow}>{selected.momentDate} / LETTER</Text>
          <Text style={s.heroTitle}>{selected.title || 'Untitled letter'}</Text>
          {selected.tags ? <Text style={s.tag}>{selected.tags}</Text> : null}
          <Text selectable style={s.body}>{selected.body}</Text>
        </LetterPaper>) : selected.kind === 'photo' ? <View style={s.plainPhotoDetail}>
        {selected.photoUri ? <Photo uri={selected.photoUri} width={selected.photoWidth} height={selected.photoHeight} /> : null}
      </View> : <View style={[s.card, (selected.kind === 'capsule' || selected.kind === 'timecapsule') && coverStyle(selected.coverTheme)]}>
        {(selected.kind === 'capsule' || selected.kind === 'timecapsule') && <WashiTape value={selected.tapeStyle} />}
        {selected.kind === 'timecapsule' && <CapsulePod />}
        <Text style={s.eyebrow}>{selected.momentDate} / {selected.kind === 'timecapsule' ? 'TIME CAPSULE' : 'CAPSULE'}</Text>
        <Text style={s.heroTitle}>{selected.title || (selected.kind === 'letter' ? 'Untitled letter' : 'Untitled moment')}</Text>
        {selected.photoUri ? <FramedPhoto uri={selected.photoUri} width={selected.photoWidth} height={selected.photoHeight} /> : null}
        {selected.tags ? <Text style={s.tag}>{selected.tags}</Text> : null}
        <Text selectable style={s.body}>{selected.body}</Text>
      </View>}
      {selected.kind === "photo" && <Button label="DESIGN PHOTO STRIP" onPress={() => setDesignerVisible(true)} tone={C.mint} />}
      {selected.kind === "letter" ? (!isLetterLocked(selected, currentDay) && <Button label="SHARE LETTER" onPress={() => shareLetter(selected)} tone={C.mint} />) : selected.kind !== "photo" && !isTimeCapsuleLocked(selected, currentDay) && <Button label="SHARE PHOTO STRIP" onPress={() => setStripVisible(true)} tone={C.mint} />}
      {selected.kind !== "photo" && !isLetterLocked(selected, currentDay) && !isTimeCapsuleLocked(selected, currentDay) && <Button label={selected.kind === "letter" ? "EDIT LETTER" : selected.kind === 'timecapsule' ? 'EDIT TIME CAPSULE' : "EDIT CAPSULE"} onPress={() => openEditor(selected)} tone={C.lilac} />}
      <Button label={selected.kind === "photo" ? "REMOVE PHOTO" : selected.kind === "letter" ? "REMOVE LETTER" : "REMOVE CAPSULE"} onPress={() => confirmDelete(selected)} />
    </ScrollView>}
    {screen === 'timeline' && collection === 'Photos' && !photoSelectionMode && <View style={s.floatingArea}>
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
    {screen === 'timeline' && collection === 'Photos' && photoSelectionMode && <View style={s.photoSelectionBar}>
      <Text style={s.selectionCount}>{selectedPhotoIds.size} selected</Text>
      <Pressable accessibilityRole="button" disabled={busy || !selectedPhotoIds.size} onPress={() => setMoveDialog(true)}
        style={[s.selectionAction, (!selectedPhotoIds.size || busy) && { opacity: 0.45 }]}><Text style={s.tabText}>Move</Text></Pressable>
      <Pressable accessibilityRole="button" disabled={busy || !selectedPhotoIds.size} onPress={removeSelectedPhotos}
        style={[s.selectionAction, (!selectedPhotoIds.size || busy) && { opacity: 0.45 }]}><Text style={[s.tabText, { color: C.rose }]}>Remove</Text></Pressable>
      <Pressable accessibilityRole="button" disabled={busy} onPress={endPhotoSelection} style={s.selectionAction}><Text style={s.tabText}>Cancel</Text></Pressable>
    </View>}
    <Modal visible={moveDialog} transparent animationType="fade" onRequestClose={() => !busy && setMoveDialog(false)}>
      <View style={s.dialogBackdrop}><View style={s.dialog}>
        <Text style={s.heroTitle}>Move photos</Text>
        <Text style={s.body}>Choose a destination for the selected photos.</Text>
        <ScrollView style={{ maxHeight: 260 }} contentContainerStyle={{ gap: 6 }}>
          {[{ id: null, name: 'Photo Library' }, ...albums].map(album => {
            const current = album.id === (activeAlbum?.id ?? null);
            return <Pressable key={album.id ?? 'library'} accessibilityRole="button" disabled={busy || current}
              onPress={() => moveSelectedPhotos(album.id)} style={[s.selectionAction, current && { opacity: 0.45 }]}>
              <Text style={s.tabText}>{album.name}{current ? ' · Current' : ''}</Text>
            </Pressable>;
          })}
        </ScrollView>
        <Pressable accessibilityRole="button" disabled={busy} onPress={() => setMoveDialog(false)}><Text style={s.link}>CANCEL</Text></Pressable>
      </View></View>
    </Modal>
    <Modal visible={anniversaryDialog} transparent animationType="fade" onRequestClose={() => setAnniversaryDialog(false)}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <View style={s.dialogBackdrop}><View style={s.dialog}>
        <Text style={s.heroTitle}>Your special date</Text>
        <Text style={s.body}>Enter the date your relationship began.</Text>
        <TextInput style={[s.input, s.dateInput]} value={anniversaryInput} onChangeText={text => setAnniversaryInput(formatDateInput(text, anniversaryInput))} keyboardType="number-pad" autoCorrect={false} placeholder="YYYY-MM-DD" placeholderTextColor={C.muted} />
        <Button label="SAVE DATE" onPress={saveAnniversary} tone={C.pink} />
        <Pressable onPress={() => setAnniversaryDialog(false)}><Text style={s.link}>CANCEL</Text></Pressable>
      </View></View>
      </KeyboardAvoidingView>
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
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <View style={s.dialogBackdrop}><View style={s.dialog}>
        <Pixel name="folder" size={4} />
        <Text style={s.heroTitle}>New album</Text>
        <TextInput style={s.input} value={albumName} onChangeText={setAlbumName} placeholder="Album name" placeholderTextColor={C.muted} />
        <Button label="CREATE ALBUM" onPress={addAlbum} disabled={!albumName.trim() || busy} tone={C.pink} />
        <Pressable onPress={() => setAlbumDialog(false)}><Text style={s.link}>CANCEL</Text></Pressable>
      </View></View>
      </KeyboardAvoidingView>
    </Modal>
    <PhotoStripDesigner visible={designerVisible} photo={selected} photos={items} onClose={() => setDesignerVisible(false)} />
    <CapsuleStrip visible={stripVisible} memory={selected} onClose={() => setStripVisible(false)} />
  </SafeAreaView>;
}
export default function App() {
  return <SafeAreaProvider><Main /></SafeAreaProvider>;
}
