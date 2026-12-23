import { useState } from 'react';
import { resolveApiUrl } from '../../lib/api';

export interface AvatarUser {
  id?: string;
  name: string;
  avatarUrl?: string | null;
  photoUrl?: string | null;
}

export function getCachedUserAvatarUrl(userId?: string): string {
  if (!userId || typeof window === 'undefined') return '';
  try {
    return window.localStorage.getItem(`milehunt:profile-photo:${userId}`) ?? '';
  } catch {
    return '';
  }
}

export function resolveUserAvatarUrl(source: string): string {
  if (/^(https?:|data:|blob:)/i.test(source)) return source;
  return resolveApiUrl(source);
}

interface UserAvatarProps {
  user: AvatarUser;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  onClick?: () => void;
  className?: string;
  alt?: string;
  onImageError?: (source: string) => void;
}

const SIZE_CLASSES = {
  xs: 'h-6 w-6 text-[9px]',
  sm: 'h-8 w-8 text-[10px]',
  md: 'h-11 w-11 text-sm',
  lg: 'h-16 w-16 text-xl',
  xl: 'h-24 w-24 text-3xl',
};

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'MH';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts.at(-1)?.[0] ?? ''}`.toUpperCase();
}

export function UserAvatar({
  user,
  size = 'md',
  onClick,
  className = '',
  alt,
  onImageError,
}: UserAvatarProps) {
  const source = user.avatarUrl || user.photoUrl || '';
  const remoteUrl = source ? resolveUserAvatarUrl(source) : '';
  const cachedUrl = getCachedUserAvatarUrl(user.id);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const url = remoteUrl && failedUrl !== remoteUrl
    ? remoteUrl
    : cachedUrl && failedUrl !== cachedUrl
      ? cachedUrl
      : '';
  const shape = `${SIZE_CLASSES[size]} shrink-0 rounded-full object-cover`;
  const contents = url && failedUrl !== url ? (
    <img
      src={url}
      alt={alt ?? user.name}
      onError={() => {
        setFailedUrl(url);
        onImageError?.(url);
      }}
      className={`${shape} bg-slate-100`}
    />
  ) : (
    <span
      aria-label={alt ?? user.name}
      className={`${SIZE_CLASSES[size]} flex shrink-0 items-center justify-center rounded-full bg-[#0F172A] font-display font-extrabold text-white`}
    >
      {getInitials(user.name)}
    </span>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={`View ${user.name}'s photo`}
        className={`inline-flex cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F97316] ${className}`}
      >
        {contents}
      </button>
    );
  }
  return <span className={`inline-flex rounded-full ${className}`}>{contents}</span>;
}
