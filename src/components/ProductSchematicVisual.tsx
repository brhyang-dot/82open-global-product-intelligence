import { useState } from 'react';
import { Cpu, Activity, Wrench, Cog, Headphones, Home } from 'lucide-react';
import { ProductCategory } from '../types';

interface ProductSchematicVisualProps {
  category: ProductCategory;
  modelNumber: string;
  manufacturer: string;
  imageUrl?: string;
  alt: string;
  className?: string;
}

export default function ProductSchematicVisual({
  category,
  modelNumber,
  manufacturer,
  imageUrl,
  alt,
  className = 'w-full h-44',
}: ProductSchematicVisualProps) {
  // An official image is stored as its manufacturer URL, but it is rendered
  // through this site's relay (/api/img): that keeps the reader off the
  // manufacturer's server (which often refuses a foreign page) and still shows
  // the real product instead of a placeholder.
  const [failed, setFailed] = useState(false);
  const remote = imageUrl && /^https?:\/\//i.test(imageUrl);
  const src = imageUrl && !failed ? (remote ? `/api/img?u=${encodeURIComponent(imageUrl)}` : imageUrl) : '';

  if (src) {
    return (
      <div className={`relative overflow-hidden bg-slate-100 ${className}`}>
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          loading="lazy"
          className="w-full h-full object-cover"
          onError={() => setFailed(true)}
        />
      </div>
    );
  }

  const Icon =
    category === 'industrial_components'
      ? Cpu
      : category === 'electronics_instruments'
      ? Activity
      : category === 'tools_maintenance'
      ? Wrench
      : category === 'it_digital'
      ? Headphones
      : category === 'home_appliance'
      ? Home
      : Cog;

  return (
    <div
      className={`relative overflow-hidden bg-slate-50 border-b border-slate-200 flex flex-col items-center justify-center p-4 select-none ${className}`}
    >
      {/* Subtle architectural technical grid */}
      <svg
        aria-hidden="true"
        className="absolute inset-0 w-full h-full text-slate-200/70"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern id={`grid-${category}`} width="24" height="24" patternUnits="userSpaceOnUse">
            <path d="M 24 0 L 0 0 0 24" fill="none" stroke="currentColor" strokeWidth="0.75" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#grid-${category})`} />
        <circle cx="50%" cy="50%" r="54" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="3 3" />
      </svg>

      <div className="relative z-10 flex flex-col items-center text-center gap-2" data-img-fallback="true">
        <div className="w-11 h-11 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-700">
          <Icon size={20} strokeWidth={1.75} />
        </div>
        <div className="space-y-0.5">
          <div className="font-mono text-xs font-semibold text-slate-900 tabular-nums tracking-tight">
            {modelNumber}
          </div>
          <div className="text-[11px] text-slate-500 truncate max-w-[180px]">
            {manufacturer}
          </div>
        </div>
      </div>
    </div>
  );
}
