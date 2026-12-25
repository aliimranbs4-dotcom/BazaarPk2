import React, { useRef, useState } from 'react';
import { Upload, X } from 'lucide-react';

interface ImageUploaderProps {
  purpose: 'listing' | 'receipt' | 'announcement' | 'avatar' | 'chat';
  urls: string[];
  maxFiles?: number;
  label?: string;
  onChange: (urls: string[]) => void;
}

export function ImageUploader({
  purpose,
  urls,
  maxFiles = 4,
  label = 'Upload images',
  onChange,
}: ImageUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const handleFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setError('');

    const remaining = maxFiles - urls.length;
    if (remaining <= 0) {
      setError(`Maximum ${maxFiles} image${maxFiles > 1 ? 's' : ''} allowed.`);
      return;
    }

    setUploading(true);
    try {
      const uploaded: string[] = [];
      for (const file of files.slice(0, remaining)) {
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
          throw new Error('Only JPEG, PNG, and WebP images are accepted.');
        }
        if (file.size > 4 * 1024 * 1024) {
          throw new Error('Each image must be 4 MB or smaller.');
        }
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(new Error('Failed to read selected file.'));
          reader.readAsDataURL(file);
        });
        const resp = await fetch('/api/upload', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ dataUrl, purpose }),
        });
        const payload = (await resp.json()) as { url?: string; error?: string };
        if (!resp.ok || !payload.url) {
          throw new Error(payload.error || 'Upload failed.');
        }
        uploaded.push(payload.url);
      }
      onChange([...urls, ...uploaded]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload image.');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-stone-800 dark:text-zinc-200">{label}</span>
        <span className="text-xs text-stone-500 dark:text-zinc-400 tabular-nums">
          {urls.length}/{maxFiles}
        </span>
      </div>

      <div className="flex flex-wrap gap-3">
        {urls.map((url) => (
          <div
            key={url}
            className="relative w-24 h-20 rounded-lg overflow-hidden border border-stone-200 dark:border-zinc-700 bg-stone-100 dark:bg-zinc-900"
          >
            <img src={url} alt="Uploaded preview" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
            <button
              type="button"
              onClick={() => onChange(urls.filter((u) => u !== url))}
              aria-label="Remove image"
              className="absolute top-1 right-1 w-6 h-6 rounded-full bg-stone-900/80 text-white flex items-center justify-center hover:bg-red-700 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}

        {urls.length < maxFiles && (
          <button
            type="button"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
            className="w-24 h-20 rounded-lg border border-dashed border-stone-300 dark:border-zinc-700 hover:border-emerald-700 dark:hover:border-emerald-500 bg-stone-50 dark:bg-zinc-900/50 flex flex-col items-center justify-center gap-1 text-xs text-stone-600 dark:text-zinc-400 transition-colors disabled:opacity-50"
          >
            <Upload className="w-4 h-4" />
            <span>{uploading ? 'Saving...' : 'Add photo'}</span>
          </button>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple={maxFiles > 1}
        onChange={handleFiles}
        className="hidden"
      />

      {error && <p className="text-xs text-red-700 dark:text-red-400">{error}</p>}
    </div>
  );
}
