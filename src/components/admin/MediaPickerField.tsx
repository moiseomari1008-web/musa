import React, { useRef, useState } from 'react';
import { Film, Image as ImageIcon, Upload } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';

export const MUSA_PRESET_MEDIA = [
  { label: 'Façade Palace & Piscine', url: '/src/assets/images/hero_musa_residence_1795730795673.jpg' },
  { label: 'Appartement Penthouse Travertin', url: '/src/assets/images/appartement_penthouse_1795730795652.jpg' },
  { label: 'Suite Royale Hôtel', url: '/src/assets/images/suite_royale_hotel_1795730795998.jpg' },
  { label: 'Restaurant & Gastronomie', url: '/src/assets/images/restaurant_gastronomie_1795730796443.jpg' },
  { label: 'Logo officiel MUSA APPARTE', url: '/src/assets/images/musa_apparte_logo_1795730793467.jpg' },
];

export function isVideoMedia(url: string, mediaType?: string): boolean {
  if (mediaType === 'video') return true;
  return /\.(mp4|webm|mov)(\?|$)/i.test(url);
}

interface MediaPickerFieldProps {
  label: string;
  value: string;
  mediaType?: 'image' | 'video';
  allowVideo?: boolean;
  onChange: (url: string, detectedType?: 'image' | 'video') => void;
}

export function MediaPickerField({
  label,
  value,
  mediaType,
  allowVideo = false,
  onChange,
}: MediaPickerFieldProps) {
  const { apiFetch } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [selectedName, setSelectedName] = useState<string | null>(null);

  const acceptTypes = allowVideo
    ? 'image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime'
    : 'image/jpeg,image/png,image/webp,image/gif';

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);

    if (file.size > 15 * 1024 * 1024) {
      setUploadError('Fichier trop volumineux (15 Mo maximum).');
      e.target.value = '';
      return;
    }

    const isVideoFile = file.type.startsWith('video/');
    if (!allowVideo && isVideoFile) {
      setUploadError('Veuillez sélectionner une photo (JPG, PNG, WEBP ou GIF).');
      e.target.value = '';
      return;
    }

    setUploading(true);
    try {
      const dataBase64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Impossible de lire le fichier sélectionné.'));
        reader.readAsDataURL(file);
      });

      const uploaded = await apiFetch<{ url: string; mediaType: 'image' | 'video'; filename: string }>(
        '/api/admin/media/upload',
        {
          method: 'POST',
          body: JSON.stringify({
            filename: file.name,
            mimeType: file.type,
            dataBase64,
          }),
        }
      );

      setSelectedName(file.name);
      onChange(uploaded.url, uploaded.mediaType);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Échec du téléversement du fichier.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const previewIsVideo = isVideoMedia(value, mediaType);
  const matchedPreset = MUSA_PRESET_MEDIA.some((p) => p.url === value) ? value : '__custom__';

  return (
    <div className="space-y-2">
      <label className="block text-stone-600 dark:text-zinc-400 font-medium text-xs">{label}</label>

      <div className="rounded-xl border border-stone-200 dark:border-zinc-700 bg-stone-50/70 dark:bg-zinc-950/60 p-3 flex flex-col sm:flex-row items-start sm:items-center gap-4">
        <div className="h-24 w-36 rounded-lg overflow-hidden border border-stone-200 dark:border-zinc-800 bg-stone-200 dark:bg-zinc-900 shrink-0 flex items-center justify-center">
          {value ? (
            previewIsVideo ? (
              <video src={value} controls className="h-full w-full object-cover" />
            ) : (
              <img
                src={value}
                alt={label}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            )
          ) : (
            <div className="flex flex-col items-center text-stone-400 text-[11px]">
              {allowVideo ? <Film className="h-5 w-5 mb-1" /> : <ImageIcon className="h-5 w-5 mb-1" />}
              <span>Aucun visuel</span>
            </div>
          )}
        </div>

        <div className="flex-1 w-full space-y-2">
          <input
            ref={fileInputRef}
            type="file"
            accept={acceptTypes}
            onChange={handleFileChange}
            className="hidden"
          />

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-lg bg-stone-900 dark:bg-amber-700 hover:bg-stone-800 dark:hover:bg-amber-800 disabled:opacity-60 text-white px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>
                {uploading
                  ? 'Chargement en cours...'
                  : allowVideo
                  ? 'Choisir une photo ou vidéo'
                  : 'Choisir une photo'}
              </span>
            </button>

            {selectedName && (
              <span className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium truncate max-w-[200px]">
                Sélectionné : {selectedName}
              </span>
            )}
          </div>

          <div>
            <label className="block text-[11px] text-stone-500 dark:text-zinc-400 mb-1">
              Ou sélectionner depuis la galerie MUSA
            </label>
            <select
              aria-label={`Galerie prédéfinie pour ${label}`}
              value={matchedPreset}
              onChange={(e) => {
                const next = e.target.value;
                if (next !== '__custom__') {
                  setSelectedName(null);
                  onChange(next, 'image');
                }
              }}
              className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-xs"
            >
              {matchedPreset === '__custom__' && (
                <option value="__custom__">Fichier personnalisé importé</option>
              )}
              {MUSA_PRESET_MEDIA.map((m) => (
                <option key={m.url} value={m.url}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <p className="text-[11px] text-stone-500 dark:text-zinc-400">
            {allowVideo
              ? 'Formats acceptés : JPG, PNG, WEBP, GIF, MP4, WEBM, MOV (max. 15 Mo).'
              : 'Formats acceptés : JPG, PNG, WEBP, GIF (max. 15 Mo).'}
          </p>
        </div>
      </div>

      {uploadError && (
        <p className="text-xs text-red-600 dark:text-red-400 font-medium">{uploadError}</p>
      )}
    </div>
  );
}
