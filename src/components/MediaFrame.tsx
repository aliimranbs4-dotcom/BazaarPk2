import { useState } from 'react';
import {
  Briefcase,
  Camera,
  Car,
  Laptop,
  Package,
  ShieldCheck,
  Smartphone,
  Watch,
  Wrench,
} from 'lucide-react';
import { safeImageUrl } from '../lib/format';

interface MediaFrameProps {
  src?: string | null;
  alt: string;
  category?: string;
  aspectClass?: string;
  className?: string;
}

function CategoryGlyph({ category }: { category?: string }) {
  const c = (category || '').toLowerCase();
  if (c.includes('phone')) return <Smartphone className="w-8 h-8 opacity-60" />;
  if (c.includes('computer') || c.includes('laptop') || c.includes('software')) return <Laptop className="w-8 h-8 opacity-60" />;
  if (c.includes('watch')) return <Watch className="w-8 h-8 opacity-60" />;
  if (c.includes('car') || c.includes('auto') || c.includes('motor')) return <Car className="w-8 h-8 opacity-60" />;
  if (c.includes('solar') || c.includes('repair')) return <Wrench className="w-8 h-8 opacity-60" />;
  if (c.includes('photo')) return <Camera className="w-8 h-8 opacity-60" />;
  if (c.includes('service') || c.includes('legal') || c.includes('tax')) return <Briefcase className="w-8 h-8 opacity-60" />;
  if (c.includes('security')) return <ShieldCheck className="w-8 h-8 opacity-60" />;
  return <Package className="w-8 h-8 opacity-60" />;
}

export function MediaFrame({
  src,
  alt,
  category,
  aspectClass = 'aspect-[4/3]',
  className = '',
}: MediaFrameProps) {
  const [failed, setFailed] = useState(false);
  const validUrl = safeImageUrl(src);

  if (!validUrl || failed) {
    return (
      <div
        className={`relative ${aspectClass} w-full overflow-hidden bg-gradient-to-br from-stone-100 via-stone-200/70 to-emerald-950/10 dark:from-zinc-900 dark:via-zinc-800/80 dark:to-emerald-950/30 flex flex-col items-center justify-center p-6 text-center text-stone-500 dark:text-zinc-400 ${className}`}
      >
        <CategoryGlyph category={category} />
        <p className="mt-3 text-xs font-medium text-stone-600 dark:text-zinc-300 line-clamp-2 max-w-[85%]">
          {category || alt}
        </p>
      </div>
    );
  }

  return (
    <div className={`relative ${aspectClass} w-full overflow-hidden bg-stone-100 dark:bg-zinc-900 ${className}`}>
      <img
        src={validUrl}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
      />
    </div>
  );
}
