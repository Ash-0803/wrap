import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Check,
  Download,
  Film,
  FolderOpen,
  Image as ImageIcon,
  Keyboard,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { AWARDS_DATA } from '../data/awardsData';
import type { PresentationSettings } from '../types/awards';
import {
  EXTRA_PORTRAIT_ASSETS,
  resolvePersonCaricPhoto,
  resolvePersonRealPhoto,
  resolveQuestionVideo,
  STATIC_CARIC_PHOTOS,
  STATIC_MOMENT_IMAGES,
  STATIC_PHOTOS,
  STATIC_REAL_PHOTOS,
  STATIC_VIDEOS,
  type MediaFileEntry,
  type RuntimeMediaState,
} from '../utils/mediaLoader';
import { PersonAvatar } from './PersonAvatar';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  media: RuntimeMediaState;
  settings: PresentationSettings;
  onUpdateSettings: (next: PresentationSettings) => void;
  onAssignRealPhoto: (personId: string, filenameOrUrl: string) => void;
  onAssignCaricPhoto: (personId: string, filenameOrUrl: string) => void;
  onClearPhoto: (personId: string) => void;
  onResetPhotoMap: () => void;
  onUploadMediaFiles: (
    realPhotos: MediaFileEntry[],
    caricPhotos: MediaFileEntry[],
    videos: MediaFileEntry[]
  ) => void;
  onAssignVideo: (questionId: string, urlOrFilename: string) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  media,
  settings,
  onUpdateSettings,
  onAssignRealPhoto,
  onAssignCaricPhoto,
  onClearPhoto,
  onResetPhotoMap,
  onUploadMediaFiles,
  onAssignVideo,
}) => {
  const [tab, setTab] = useState<'photos' | 'videos' | 'prefs'>('photos');
  const [assignMode, setAssignMode] = useState<'real' | 'caric'>('real');
  const [selectedPhotoRef, setSelectedPhotoRef] = useState<string | null>(null);

  const allPhotos = useMemo(
    () => [
      ...media.uploadedPhotos,
      ...media.uploadedCarics,
      ...STATIC_REAL_PHOTOS,
      ...STATIC_CARIC_PHOTOS,
      ...EXTRA_PORTRAIT_ASSETS,
      ...STATIC_PHOTOS,
      ...STATIC_MOMENT_IMAGES,
    ],
    [media.uploadedPhotos, media.uploadedCarics]
  );

  const allVideos = useMemo(
    () => [...media.uploadedVideos, ...STATIC_VIDEOS],
    [media.uploadedVideos]
  );

  const handleFolderUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const newReals: MediaFileEntry[] = [];
    const newCarics: MediaFileEntry[] = [];
    const newVideos: MediaFileEntry[] = [];

    for (const file of files) {
      const lower = file.name.toLowerCase();
      if (/\.(jpg|jpeg|png|webp)$/.test(lower)) {
        const entry = { filename: file.name, url: URL.createObjectURL(file) };
        if (lower.includes('caric')) newCarics.push(entry);
        else newReals.push(entry);
      } else if (/\.(mp4|webm|mov)$/.test(lower)) {
        newVideos.push({ filename: file.name, url: URL.createObjectURL(file) });
      }
    }

    onUploadMediaFiles(newReals, newCarics, newVideos);
    e.target.value = '';
  };

  const handleExportPhotoMap = () => {
    const payload = { real: media.photoMap, caricature: media.caricMap };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'photo-map.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[150] flex items-center justify-center bg-black/70 p-4 backdrop-blur-md"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[86vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-stone-200 bg-[#FAF9F6] text-stone-900 shadow-2xl"
          >
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-stone-200 px-6 py-4">
              <div>
                <h2 className="font-serif-editorial text-2xl font-bold text-stone-950">
                  Presentation & Media Studio
                </h2>
                <p className="text-xs text-stone-500">
                  Auto-loads <code className="rounded bg-stone-200/70 px-1">assets/real/&#123;name&#125;-real.png</code> and{' '}
                  <code className="rounded bg-stone-200/70 px-1">assets/caricature/&#123;name&#125;-caric.png</code>, or pair photos manually below.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-2 rounded-full bg-stone-950 px-4 py-2 text-xs font-semibold text-white transition hover:bg-stone-800 cursor-pointer">
                  <FolderOpen className="h-3.5 w-3.5 text-amber-300" />
                  <span>Load Files</span>
                  <input
                    type="file"
                    multiple
                    accept="image/*,video/*"
                    onChange={handleFolderUpload}
                    className="hidden"
                  />
                </label>

                <button
                  onClick={onClose}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-stone-200 bg-white text-stone-600 transition hover:bg-stone-100 hover:text-stone-950 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Tabs */}
            <div className="flex items-center gap-2 border-b border-stone-200 bg-white px-6 py-2.5">
              <button
                onClick={() => setTab('photos')}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  tab === 'photos'
                    ? 'bg-stone-950 text-white'
                    : 'text-stone-600 hover:bg-stone-100'
                }`}
              >
                <ImageIcon className="h-3.5 w-3.5" />
                <span>Photo Mapper ({allPhotos.length} images)</span>
              </button>

              <button
                onClick={() => setTab('videos')}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  tab === 'videos'
                    ? 'bg-stone-950 text-white'
                    : 'text-stone-600 hover:bg-stone-100'
                }`}
              >
                <Film className="h-3.5 w-3.5" />
                <span>Winner Videos ({allVideos.length} loaded)</span>
              </button>

              <button
                onClick={() => setTab('prefs')}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  tab === 'prefs'
                    ? 'bg-stone-950 text-white'
                    : 'text-stone-600 hover:bg-stone-100'
                }`}
              >
                <Keyboard className="h-3.5 w-3.5" />
                <span>Preferences & Shortcuts</span>
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-6">
              {tab === 'photos' && (
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                  {/* Left: Available Photos */}
                  <div className="lg:col-span-5">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-600">
                        1. Pick an Image ({allPhotos.length})
                      </h3>

                      <div className="inline-flex rounded-full border border-stone-200 bg-white p-0.5 text-[11px] font-semibold">
                        <button
                          onClick={() => setAssignMode('real')}
                          className={`rounded-full px-2.5 py-0.5 cursor-pointer ${
                            assignMode === 'real'
                              ? 'bg-stone-950 text-white'
                              : 'text-stone-500'
                          }`}
                        >
                          As Real
                        </button>
                        <button
                          onClick={() => setAssignMode('caric')}
                          className={`rounded-full px-2.5 py-0.5 cursor-pointer ${
                            assignMode === 'caric'
                              ? 'bg-stone-950 text-white'
                              : 'text-stone-500'
                          }`}
                        >
                          As Caricature
                        </button>
                      </div>
                    </div>

                    {selectedPhotoRef && (
                      <div className="mb-2 rounded-xl bg-amber-100 px-3 py-1.5 text-[11px] font-medium text-amber-950">
                        Selected for <strong>{assignMode.toUpperCase()}</strong> slot — now click a person →
                      </div>
                    )}

                    <div className="grid grid-cols-4 gap-2 max-h-[46vh] overflow-y-auto pr-1">
                      {allPhotos.map((photo) => {
                        const refKey = photo.url.startsWith('blob:')
                          ? photo.url
                          : photo.filename;
                        const isSelected = selectedPhotoRef === refKey;
                        const isAssigned =
                          Object.values(media.photoMap).includes(refKey) ||
                          Object.values(media.caricMap).includes(refKey);
                        return (
                          <button
                            key={photo.filename + photo.url}
                            onClick={() =>
                              setSelectedPhotoRef(isSelected ? null : refKey)
                            }
                            className={`relative aspect-square overflow-hidden rounded-xl border-2 transition cursor-pointer ${
                              isSelected
                                ? 'border-amber-500 ring-2 ring-amber-400/50 scale-[0.97]'
                                : isAssigned
                                ? 'border-emerald-500/60 opacity-80'
                                : 'border-stone-200 hover:border-stone-400'
                            }`}
                            title={photo.filename}
                          >
                            <img
                              src={photo.url}
                              alt={photo.filename}
                              className="h-full w-full object-cover object-top"
                            />
                            {isAssigned && (
                              <span className="absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-white">
                                <Check className="h-2.5 w-2.5" />
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Right: 29 Team Members */}
                  <div className="lg:col-span-7">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-600">
                        2. Assign to Team Member ({AWARDS_DATA.people.length})
                      </h3>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={handleExportPhotoMap}
                          className="inline-flex items-center gap-1 rounded-full border border-stone-300 bg-white px-3 py-1 text-[11px] font-medium text-stone-700 hover:bg-stone-100 cursor-pointer"
                        >
                          <Download className="h-3 w-3" />
                          <span>Export Map</span>
                        </button>
                        <button
                          onClick={onResetPhotoMap}
                          className="inline-flex items-center gap-1 rounded-full border border-stone-300 bg-white px-3 py-1 text-[11px] font-medium text-stone-600 hover:text-red-600 cursor-pointer"
                        >
                          <RotateCcw className="h-3 w-3" />
                          <span>Reset</span>
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 max-h-[48vh] overflow-y-auto pr-1">
                      {AWARDS_DATA.people.map((person) => {
                        const realUrl = resolvePersonRealPhoto(person.id, person.name, media);
                        const caricUrl = resolvePersonCaricPhoto(person.id, person.name, media);
                        return (
                          <div
                            key={person.id}
                            onClick={() => {
                              if (selectedPhotoRef) {
                                if (assignMode === 'real') {
                                  onAssignRealPhoto(person.id, selectedPhotoRef);
                                } else {
                                  onAssignCaricPhoto(person.id, selectedPhotoRef);
                                }
                                setSelectedPhotoRef(null);
                              }
                            }}
                            className={`flex items-center justify-between gap-2.5 rounded-xl border p-2 transition ${
                              selectedPhotoRef
                                ? 'border-amber-300 bg-amber-50/60 hover:bg-amber-100 cursor-pointer'
                                : 'border-stone-200 bg-white'
                            }`}
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              <div className="h-9 w-9 shrink-0 overflow-hidden rounded-lg">
                                <PersonAvatar
                                  personId={person.id}
                                  name={person.name}
                                  photoUrl={realUrl}
                                  className="h-full w-full"
                                  initialsClassName="text-[11px]"
                                />
                              </div>
                              <div className="h-9 w-9 shrink-0 overflow-hidden rounded-lg ring-1 ring-stone-200">
                                <PersonAvatar
                                  personId={person.id}
                                  name={person.name}
                                  photoUrl={caricUrl}
                                  className="h-full w-full"
                                  initialsClassName="text-[11px]"
                                />
                              </div>
                              <div className="min-w-0">
                                <p className="truncate text-xs font-semibold text-stone-900">
                                  {person.name}
                                </p>
                                <p className="text-[10px] text-stone-500">
                                  {realUrl ? 'Real ✓' : 'No Real'} •{' '}
                                  {caricUrl ? 'Caric ✓' : 'No Caric'}
                                </p>
                              </div>
                            </div>

                            {(media.photoMap[person.id] || media.caricMap[person.id]) && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onClearPhoto(person.id);
                                }}
                                className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-red-600 cursor-pointer"
                                title="Clear mapped photos"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {tab === 'videos' && (
                <div className="space-y-4">
                  <p className="text-xs text-stone-600">
                    Drop video files into <code className="rounded bg-stone-200/70 px-1">assets/videos/</code> (or{' '}
                    <code className="rounded bg-stone-200/70 px-1">videos/</code>) named by question (e.g.{' '}
                    <code className="rounded bg-stone-200/70 px-1">q02.mp4</code>) or winner + keyword (e.g.{' '}
                    <code className="rounded bg-stone-200/70 px-1">antil-tea.mp4</code>), or attach one per question below.
                  </p>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 max-h-[50vh] overflow-y-auto pr-1">
                    {AWARDS_DATA.questions.map((q) => {
                      const vidUrl = resolveQuestionVideo(
                        q.id,
                        q.index,
                        q.winners.map((w) => w.id),
                        media
                      );
                      return (
                        <div
                          key={q.id}
                          className="flex items-center justify-between gap-3 rounded-xl border border-stone-200 bg-white p-3"
                        >
                          <div className="min-w-0">
                            <p className="font-mono-tabular text-[10px] uppercase tracking-wider text-stone-400">
                              {q.emoji} Q{String(q.index).padStart(2, '0')} •{' '}
                              {q.winners.map((w) => w.name).join(' & ')}
                            </p>
                            <p className="truncate text-xs font-semibold text-stone-900">
                              {q.title}
                            </p>
                            {vidUrl && (
                              <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-medium text-emerald-700">
                                <Check className="h-3 w-3" /> Video linked
                              </span>
                            )}
                          </div>

                          <label className="shrink-0 rounded-full border border-stone-300 bg-stone-50 px-3 py-1.5 text-[11px] font-semibold text-stone-700 hover:bg-stone-100 cursor-pointer">
                            {vidUrl ? 'Replace' : 'Attach'}
                            <input
                              type="file"
                              accept="video/*"
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) {
                                  onAssignVideo(q.id, URL.createObjectURL(file));
                                }
                                e.target.value = '';
                              }}
                            />
                          </label>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {tab === 'prefs' && (
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                  <div className="space-y-3">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-600">
                      Presentation Behavior
                    </h3>

                    <label className="flex items-center justify-between rounded-xl border border-stone-200 bg-white p-3.5 cursor-pointer">
                      <div>
                        <p className="text-sm font-semibold text-stone-900">
                          Celebratory Confetti
                        </p>
                        <p className="text-xs text-stone-500">
                          Trigger gold confetti burst on each winner reveal
                        </p>
                      </div>
                      <input
                        type="checkbox"
                        checked={settings.enableConfetti}
                        onChange={(e) =>
                          onUpdateSettings({
                            ...settings,
                            enableConfetti: e.target.checked,
                          })
                        }
                        className="h-4 w-4 accent-stone-950"
                      />
                    </label>

                    <label className="flex items-center justify-between rounded-xl border border-stone-200 bg-white p-3.5 cursor-pointer">
                      <div>
                        <p className="text-sm font-semibold text-stone-900">
                          Auto-Continue After Video
                        </p>
                        <p className="text-xs text-stone-500">
                          Advance to the next question when a winner video finishes
                        </p>
                      </div>
                      <input
                        type="checkbox"
                        checked={settings.autoAdvanceVideo}
                        onChange={(e) =>
                          onUpdateSettings({
                            ...settings,
                            autoAdvanceVideo: e.target.checked,
                          })
                        }
                        className="h-4 w-4 accent-stone-950"
                      />
                    </label>
                  </div>

                  <div className="space-y-3">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-600">
                      Keyboard Controls
                    </h3>
                    <div className="rounded-xl border border-stone-200 bg-white p-4 space-y-2.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-stone-600">Advance (Next stage / question)</span>
                        <kbd className="rounded bg-stone-100 px-2 py-1 font-mono-tabular font-semibold text-stone-800 ring-1 ring-stone-200">
                          → / Space
                        </kbd>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-stone-600">Go Back (Previous stage / question)</span>
                        <kbd className="rounded bg-stone-100 px-2 py-1 font-mono-tabular font-semibold text-stone-800 ring-1 ring-stone-200">
                          ←
                        </kbd>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-stone-600">All 30 Questions Jump Grid</span>
                        <kbd className="rounded bg-stone-100 px-2 py-1 font-mono-tabular font-semibold text-stone-800 ring-1 ring-stone-200">
                          G
                        </kbd>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-stone-600">Settings & Media Mapper</span>
                        <kbd className="rounded bg-stone-100 px-2 py-1 font-mono-tabular font-semibold text-stone-800 ring-1 ring-stone-200">
                          S
                        </kbd>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
