import { useState } from 'react';
import { Coffee, Croissant, CupSoda, Flame } from 'lucide-react';

interface MenuVisualProps {
  imageUrl?: string;
  name: string;
  categoryName?: string;
  className?: string;
}

export function MenuVisual({
  imageUrl,
  name,
  categoryName = '',
  className = '',
}: MenuVisualProps) {
  const [failed, setFailed] = useState(false);

  if (imageUrl && !failed) {
    return (
      <img
        src={imageUrl}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`h-full w-full object-cover ${className}`}
      />
    );
  }

  const lowerCat = categoryName.toLowerCase();
  const Icon = lowerCat.includes('pastry')
    ? Croissant
    : lowerCat.includes('manual')
      ? Flame
      : lowerCat.includes('non')
        ? CupSoda
        : Coffee;

  return (
    <div
      className={`flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#F2ECE1] via-[#E8DEC9] to-[#DFCEB5] p-6 text-center text-[#3D291E] ${className}`}
      aria-label={name}
    >
      <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full border border-[#B87333]/30 bg-[#FAF7F2]/80 text-[#9F6226]">
        <Icon className="h-7 w-7 stroke-[1.6]" aria-hidden="true" />
      </div>
      <p className="font-display text-base font-semibold leading-snug text-[#221813] line-clamp-2 max-w-[16rem]">
        {name}
      </p>
      {categoryName && (
        <span className="mt-1 text-xs font-medium text-[#66564B]">
          {categoryName}
        </span>
      )}
    </div>
  );
}
