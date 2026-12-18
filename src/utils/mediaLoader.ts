import { AWARDS_DATA } from '../data/awardsData';

// Auto-discover files in /assets/real, /assets/caricature, /assets, /photos, and /videos
const staticRealModules = import.meta.glob<string>(
  '/assets/real/*.{jpg,jpeg,png,webp,JPG,JPEG,PNG,WEBP}',
  { eager: true, import: 'default' }
);

const staticCaricModules = import.meta.glob<string>(
  '/assets/caricature/*.{jpg,jpeg,png,webp,JPG,JPEG,PNG,WEBP}',
  { eager: true, import: 'default' }
);

const staticAssetModules = import.meta.glob<string>(
  '/assets/*.{jpg,jpeg,png,webp,JPG,JPEG,PNG,WEBP}',
  { eager: true, import: 'default' }
);

const staticPhotoModules = import.meta.glob<string>(
  '/photos/*.{jpg,jpeg,png,webp,JPG,JPEG,PNG,WEBP}',
  { eager: true, import: 'default' }
);

const staticVideoModules = import.meta.glob<string>(
  ['/videos/*.{mp4,webm,mov,MP4,WEBM,MOV}', '/assets/videos/*.{mp4,webm,mov,MP4,WEBM,MOV}'],
  { eager: true, import: 'default' }
);

const staticMomentImageModules = import.meta.glob<string>(
  '/assets/memorable moments/*.{jpg,jpeg,png,webp,JPG,JPEG,PNG,WEBP}',
  { eager: true, import: 'default' }
);

const staticMomentVideoModules = import.meta.glob<string>(
  '/assets/memorable moments/*.{mp4,webm,mov,MP4,WEBM,MOV}',
  { eager: true, import: 'default' }
);

export interface MediaFileEntry {
  filename: string;
  url: string;
}

const CLOUDINARY_QUESTION_VIDEOS: MediaFileEntry[] = [
  {
    filename: 'antil-tea.mp4',
    url: 'https://res.cloudinary.com/y7am7ilh/video/upload/v1797558295/antil-tea.mp4',
  },
  {
    filename: 'antil-foodie.mp4',
    url: 'https://res.cloudinary.com/y7am7ilh/video/upload/v1797558294/antil-foodie.mp4',
  },
  {
    filename: 'antil-early-bird.mp4',
    url: 'https://res.cloudinary.com/y7am7ilh/video/upload/v1797558294/antil-early-bird.mp4',
  },
];

const CLOUDINARY_MOMENT_VIDEOS: MediaFileEntry[] = [
  {
    filename: 'harshit-guruji.mp4',
    url: 'https://res.cloudinary.com/y7am7ilh/video/upload/v1797558279/harshit-guruji.mp4',
  },
  {
    filename: 'harshit-rajghat.mp4',
    url: 'https://res.cloudinary.com/y7am7ilh/video/upload/v1797558290/harshit-rajghat.mp4',
  },
  {
    filename: 'independence_day_preparation.mp4',
    url: 'https://res.cloudinary.com/y7am7ilh/video/upload/v1797558287/independence_day_preparation.mp4',
  },
];

function mergeVideoEntries(
  local: MediaFileEntry[],
  remote: MediaFileEntry[]
): MediaFileEntry[] {
  const seen = new Set(local.map((entry) => entry.filename));
  return [...local, ...remote.filter((entry) => !seen.has(entry.filename))].sort((a, b) =>
    a.filename.localeCompare(b.filename)
  );
}

function toEntries(mods: Record<string, string>): MediaFileEntry[] {
  return Object.entries(mods)
    .map(([path, url]) => ({
      filename: path.split('/').pop() || path,
      url,
    }))
    .sort((a, b) => a.filename.localeCompare(b.filename));
}

export const STATIC_REAL_PHOTOS = toEntries(staticRealModules);
export const STATIC_CARIC_PHOTOS = toEntries(staticCaricModules);
export const STATIC_ASSETS = toEntries(staticAssetModules);
export const STATIC_PHOTOS = toEntries(staticPhotoModules);
export const STATIC_VIDEOS = mergeVideoEntries(
  toEntries(staticVideoModules),
  CLOUDINARY_QUESTION_VIDEOS
);
export const STATIC_MOMENT_IMAGES = toEntries(staticMomentImageModules);

export const EXTRA_PORTRAIT_ASSETS = STATIC_ASSETS.filter(
  (a) => !a.filename.toLowerCase().includes('istock')
);

function normalizeKey(str: string): string {
  return str
    .replace(/\.[^/.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
}

function stripVariantSuffix(key: string): string {
  return key.replace(/(real|caric|caricature)$/, '');
}

// Precompute unique first-name keys and unique initials keys across all 29 people
const { uniqueFirstNames, uniqueInitials } = (() => {
  const firstCounts: Record<string, number> = {};
  const initCounts: Record<string, number> = {};
  for (const p of AWARDS_DATA.people) {
    const words = p.name.trim().split(/\s+/);
    const first = normalizeKey(words[0]);
    const init = words.map((w) => w[0].toLowerCase()).join('');
    firstCounts[first] = (firstCounts[first] || 0) + 1;
    initCounts[init] = (initCounts[init] || 0) + 1;
  }
  const uFirst: Record<string, string> = {};
  const uInit: Record<string, string> = {};
  for (const p of AWARDS_DATA.people) {
    const words = p.name.trim().split(/\s+/);
    const first = normalizeKey(words[0]);
    const init = words.map((w) => w[0].toLowerCase()).join('');
    if (firstCounts[first] === 1) uFirst[p.id] = first;
    if (initCounts[init] === 1) uInit[p.id] = init;
  }
  return { uniqueFirstNames: uFirst, uniqueInitials: uInit };
})();

const PERSON_KEY_ALIASES: Record<string, string[]> = {
  'ishaan-gupta': ['ishan'],
  'gaurav-mishra': ['gv'],
  'arun-kumar': ['av'],
  'ekansh-mittal': ['es'],
};

const PERSON_EXACT_REAL_FILES: Record<string, string> = {
  'kiran-das': 'WhatsApp Image 2026-12-18 at 12.44.12 AM (2).jpeg',
  'prashant-singh': 'WhatsApp Image 2026-12-18 at 12.44.13 AM.jpeg',
  'himadri-sharma': 'WhatsApp Image 2026-12-18 at 12.44.11 AM (2).jpeg',
  'ashish-chaudhary': 'Ashish-chaudhary.jpeg',
};

function getPersonMatchKeys(personId: string, personName: string): string[] {
  const keys = [normalizeKey(personId), normalizeKey(personName)];
  if (uniqueFirstNames[personId]) keys.push(uniqueFirstNames[personId]);
  if (uniqueInitials[personId]) keys.push(uniqueInitials[personId]);
  const words = personName.trim().split(/\s+/);
  if (words.length >= 3) {
    // Also support first+last initial (e.g. "hm" for Harshit Singh Mahara)
    keys.push((words[0][0] + words[words.length - 1][0]).toLowerCase());
  }
  for (const alias of PERSON_KEY_ALIASES[personId] || []) {
    keys.push(alias);
  }
  return keys;
}

export interface RuntimeMediaState {
  // personId -> filename or objectURL (real photo)
  photoMap: Record<string, string>;
  // personId -> filename or objectURL (caricature photo)
  caricMap: Record<string, string>;
  // questionId or personId -> video objectURL / filename
  videoMap: Record<string, string>;
  uploadedPhotos: MediaFileEntry[];
  uploadedCarics: MediaFileEntry[];
  uploadedVideos: MediaFileEntry[];
}

export const STORAGE_PHOTO_MAP_KEY = 'jaypee_wrapped_photo_map_v1';
export const STORAGE_CARIC_MAP_KEY = 'jaypee_wrapped_caric_map_v1';

export function loadSavedMap(key: string): Record<string, string> {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return typeof parsed === 'object' && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
}

export function saveMap(key: string, map: Record<string, string>): void {
  try {
    localStorage.setItem(key, JSON.stringify(map));
  } catch {
    // Ignore storage quota issues
  }
}

function lookupMappedRef(
  mappedRef: string | undefined,
  pool: MediaFileEntry[]
): string | null {
  if (!mappedRef) return null;
  if (
    mappedRef.startsWith('blob:') ||
    mappedRef.startsWith('http') ||
    mappedRef.startsWith('data:')
  ) {
    return mappedRef;
  }
  return pool.find((p) => p.filename === mappedRef)?.url ?? null;
}

/**
 * Resolves the REAL photo for a person from:
 * 1. Explicit photoMap
 * 2. Uploaded real photos or /assets/real/{name}-real.png (or {name}.png)
 * 3. /assets/{name}-real.png
 * 4. Fallback: /photos/{name}.jpeg
 */
export function resolvePersonRealPhoto(
  personId: string,
  personName: string,
  media: RuntimeMediaState
): string | null {
  const realPool = [
    ...media.uploadedPhotos,
    ...STATIC_REAL_PHOTOS,
    ...EXTRA_PORTRAIT_ASSETS.filter((a) => !normalizeKey(a.filename).endsWith('caric')),
    ...STATIC_PHOTOS,
    ...STATIC_MOMENT_IMAGES,
  ];

  const mapped = lookupMappedRef(media.photoMap[personId], realPool);
  if (mapped) return mapped;

  const matchKeys = getPersonMatchKeys(personId, personName);

  // First prefer explicit "-real" files
  for (const item of [...media.uploadedPhotos, ...STATIC_REAL_PHOTOS, ...EXTRA_PORTRAIT_ASSETS]) {
    const fk = normalizeKey(item.filename);
    if (matchKeys.some((k) => fk === `${k}real`)) {
      return item.url;
    }
  }

  // Then exact name/slug/unique-first/unique-initials/aliases inside /assets/real, /photos, or memorable moments
  for (const item of [
    ...media.uploadedPhotos,
    ...STATIC_REAL_PHOTOS,
    ...STATIC_PHOTOS,
    ...STATIC_MOMENT_IMAGES,
  ]) {
    const fk = stripVariantSuffix(normalizeKey(item.filename));
    if (matchKeys.includes(fk)) {
      return item.url;
    }
  }

  // Finally check verified source photos from WhatsApp / memorable moments
  const exactFile = PERSON_EXACT_REAL_FILES[personId];
  if (exactFile) {
    const found = [...STATIC_PHOTOS, ...STATIC_MOMENT_IMAGES, ...STATIC_REAL_PHOTOS].find(
      (item) => item.filename === exactFile
    );
    if (found) return found.url;
  }

  return null;
}

/**
 * Resolves the CARICATURE photo for a person from:
 * 1. Explicit caricMap
 * 2. Uploaded caric photos or /assets/caricature/{name}-caric.png (or {name}.png)
 * 3. /assets/{name}-caric.png
 */
export function resolvePersonCaricPhoto(
  personId: string,
  personName: string,
  media: RuntimeMediaState
): string | null {
  const caricPool = [
    ...media.uploadedCarics,
    ...STATIC_CARIC_PHOTOS,
    ...EXTRA_PORTRAIT_ASSETS.filter((a) => !normalizeKey(a.filename).endsWith('real')),
  ];

  const mapped = lookupMappedRef(media.caricMap[personId], caricPool);
  if (mapped) return mapped;

  const matchKeys = getPersonMatchKeys(personId, personName);

  for (const item of [...media.uploadedCarics, ...STATIC_CARIC_PHOTOS, ...EXTRA_PORTRAIT_ASSETS]) {
    const fk = normalizeKey(item.filename);
    if (matchKeys.some((k) => fk === `${k}caric` || fk === `${k}caricature`)) {
      return item.url;
    }
  }

  for (const item of [...media.uploadedCarics, ...STATIC_CARIC_PHOTOS]) {
    const fk = stripVariantSuffix(normalizeKey(item.filename));
    if (matchKeys.includes(fk)) {
      return item.url;
    }
  }

  return null;
}

/**
 * Primary portrait resolver (prefers real photo, falls back to caricature).
 */
export function resolvePersonPhoto(
  personId: string,
  personName: string,
  media: RuntimeMediaState
): string | null {
  return (
    resolvePersonRealPhoto(personId, personName, media) ??
    resolvePersonCaricPhoto(personId, personName, media)
  );
}

/**
 * Nominee reveal portrait resolver (prefers caricature, falls back to real photo).
 */
export function resolvePersonNomineePhoto(
  personId: string,
  personName: string,
  media: RuntimeMediaState
): string | null {
  return (
    resolvePersonCaricPhoto(personId, personName, media) ??
    resolvePersonRealPhoto(personId, personName, media)
  );
}

const KEYWORD_ALIASES: Record<string, string[]> = {
  chai: ['tea'],
  tea: ['chai'],
  coffee: ['chai', 'tea'],
  sleeping: ['sleep', 'neend'],
  foodie: ['food'],
  photogenic: ['photo'],
  sarcasm: ['sarcastic'],
  fitness: ['gym'],
  comedy: ['funny'],
  dramatic: ['drama'],
  stylish: ['style', 'fashion'],
  gossip: ['radar'],
  caretaker: ['care'],
  rockstar: ['rock'],
};

export function resolveQuestionVideo(
  questionId: string,
  questionIndex: number,
  winnerIds: string[],
  media: RuntimeMediaState
): string | null {
  const allVideos = [...media.uploadedVideos, ...STATIC_VIDEOS];

  if (media.videoMap[questionId]) {
    const ref = media.videoMap[questionId];
    if (ref.startsWith('blob:') || ref.startsWith('http')) return ref;
    const found = allVideos.find((v) => v.filename === ref);
    if (found) return found.url;
  }

  for (const wid of winnerIds) {
    if (media.videoMap[wid]) {
      const ref = media.videoMap[wid];
      if (ref.startsWith('blob:') || ref.startsWith('http')) return ref;
      const found = allVideos.find((v) => v.filename === ref);
      if (found) return found.url;
    }
  }

  const qKeys = new Set([
    normalizeKey(questionId),
    `q${questionIndex}`,
    `${questionIndex}`.padStart(2, '0'),
    `${questionIndex}`,
  ]);

  for (const video of allVideos) {
    const fileKey = normalizeKey(video.filename);
    if (qKeys.has(fileKey)) return video.url;
  }

  const winnerKeys = new Set(winnerIds.map((id) => normalizeKey(id)));
  for (const video of allVideos) {
    const fileKey = normalizeKey(video.filename);
    if (winnerKeys.has(fileKey)) return video.url;
  }

  // Match compound filenames like "antil-tea.mp4", "antil-early-bird.mp4", "antil-foodie.mp4"
  const question = AWARDS_DATA.questions.find((q) => q.id === questionId);
  if (question) {
    const qTokens = new Set(
      `${question.title} ${question.shortTitle}`
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, ' ')
        .trim()
        .split(/\s+/)
        .filter((t) => t.length >= 3)
    );
    // Expand question tokens with aliases (e.g. chai -> tea)
    for (const tok of [...qTokens]) {
      for (const alias of KEYWORD_ALIASES[tok] || []) {
        qTokens.add(alias);
      }
    }

    const winnerTokenSets = question.winners.map((w) => {
      const words = w.name.toLowerCase().split(/\s+/);
      const init = words.map((x) => x[0]).join('');
      return new Set([...words, init, w.id.toLowerCase()]);
    });

    for (const video of allVideos) {
      const stemTokens = video.filename
        .replace(/\.[^/.]+$/, '')
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter(Boolean);

      const matchesWinner = winnerTokenSets.some((wSet) =>
        stemTokens.some((tok) => wSet.has(tok))
      );
      const matchesQuestionKeyword = stemTokens.some(
        (tok) => tok.length >= 3 && qTokens.has(tok)
      );

      if (matchesWinner && matchesQuestionKeyword) {
        return video.url;
      }
    }
  }

  return null;
}

export interface SpiralItem {
  key: string;
  label: string;
  sublabel: string;
  photoUrl: string | null;
  personId: string;
}

export function getSpiralItems(media: RuntimeMediaState): SpiralItem[] {
  const allPhotos = [
    ...media.uploadedPhotos,
    ...STATIC_REAL_PHOTOS,
    ...STATIC_CARIC_PHOTOS,
    ...STATIC_PHOTOS,
  ];
  const usedUrls = new Set<string>();
  const items: SpiralItem[] = [];

  for (const person of AWARDS_DATA.people) {
    const url = resolvePersonPhoto(person.id, person.name, media);
    if (url) {
      usedUrls.add(url);
      items.push({
        key: `person-${person.id}`,
        label: person.name,
        sublabel:
          person.winsCount > 0
            ? `${person.winsCount} Award${person.winsCount > 1 ? 's' : ''} • ${person.totalVotesReceived} Votes`
            : `${person.totalVotesReceived} Votes`,
        photoUrl: url,
        personId: person.id,
      });
    }
  }

  let unmappedIdx = 1;
  for (const photo of allPhotos) {
    if (!usedUrls.has(photo.url)) {
      usedUrls.add(photo.url);
      items.push({
        key: `raw-photo-${photo.filename}`,
        label: `Jaypee Team #${unmappedIdx++}`,
        sublabel: '2026 Memories',
        photoUrl: photo.url,
        personId: AWARDS_DATA.people[(unmappedIdx - 2) % AWARDS_DATA.people.length].id,
      });
    }
  }

  for (const person of AWARDS_DATA.people) {
    if (!items.some((it) => it.key === `person-${person.id}`)) {
      items.push({
        key: `person-${person.id}`,
        label: person.name,
        sublabel: `${person.totalVotesReceived} Votes`,
        photoUrl: null,
        personId: person.id,
      });
    }
  }

  return items;
}

export interface MemorableMomentItem {
  id: string;
  filename: string;
  title: string;
  kind: 'image' | 'video';
  url: string;
}

function formatMomentTitle(filename: string): string {
  const stem = filename.replace(/\.[^/.]+$/, '').trim();
  const imgDateMatch = stem.match(/^IMG_(\d{4})(\d{2})(\d{2})_/i);
  if (imgDateMatch) {
    const [, y, m, d] = imgDateMatch;
    const months = [
      'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
    ];
    const monthName = months[Math.max(0, Math.min(11, Number(m) - 1))];
    return `${monthName} ${Number(d)}, ${y}`;
  }
  const cleaned = stem.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
  return cleaned
    .split(' ')
    .map((word) => {
      if (word.length <= 2 && word === word.toUpperCase()) return word;
      if (/^\d+$/.test(word)) return word;
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ');
}

export const MEMORABLE_MOMENTS: MemorableMomentItem[] = (() => {
  const images = toEntries(staticMomentImageModules).map<MemorableMomentItem>((entry) => ({
    id: `moment-img-${entry.filename}`,
    filename: entry.filename,
    title: formatMomentTitle(entry.filename),
    kind: 'image',
    url: entry.url,
  }));

  const videos = mergeVideoEntries(
    toEntries(staticMomentVideoModules),
    CLOUDINARY_MOMENT_VIDEOS
  ).map<MemorableMomentItem>((entry) => ({
    id: `moment-vid-${entry.filename}`,
    filename: entry.filename,
    title: formatMomentTitle(entry.filename),
    kind: 'video',
    url: entry.url,
  }));

  if (videos.length === 0) return images;
  if (images.length === 0) return videos;

  // Spread video cards evenly around the ring among photo cards
  const result: MemorableMomentItem[] = [];
  const step = Math.max(1, Math.floor(images.length / videos.length));
  let vIdx = 0;
  for (let i = 0; i < images.length; i++) {
    result.push(images[i]);
    if (vIdx < videos.length && (i + 1) % step === 0) {
      result.push(videos[vIdx++]);
    }
  }
  while (vIdx < videos.length) {
    result.push(videos[vIdx++]);
  }
  return result;
})();
