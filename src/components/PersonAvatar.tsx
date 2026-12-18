import React from 'react';
import { getInitials, getPersonPalette } from '../data/awardsData';

interface PersonAvatarProps {
  personId: string;
  name: string;
  photoUrl: string | null;
  className?: string;
  initialsClassName?: string;
  showGrain?: boolean;
}

export const PersonAvatar: React.FC<PersonAvatarProps> = ({
  personId,
  name,
  photoUrl,
  className = '',
  initialsClassName = 'text-3xl',
  showGrain = true,
}) => {
  const palette = getPersonPalette(personId);
  const initials = getInitials(name);

  if (photoUrl) {
    return (
      <div className={`relative overflow-hidden bg-stone-900 ${className}`}>
        <img
          src={photoUrl}
          alt={name}
          loading="lazy"
          draggable={false}
          className="h-full w-full object-cover object-top transition-transform duration-700"
        />
        {showGrain && (
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-white/5" />
        )}
      </div>
    );
  }

  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden select-none ${
        showGrain ? 'film-grain' : ''
      } ${className}`}
      style={{ background: palette.bg }}
    >
      {/* Subtle architectural concentric ring accent */}
      <div
        className="pointer-events-none absolute h-[135%] w-[135%] rounded-full border opacity-20"
        style={{ borderColor: palette.text }}
      />
      <div
        className="pointer-events-none absolute h-[82%] w-[82%] rounded-full border border-dashed opacity-20"
        style={{ borderColor: palette.text }}
      />
      <div className="relative z-10 flex flex-col items-center justify-center text-center px-2">
        <span
          className={`font-serif-editorial font-semibold tracking-tight ${initialsClassName}`}
          style={{ color: palette.text }}
        >
          {initials}
        </span>
      </div>
    </div>
  );
};
