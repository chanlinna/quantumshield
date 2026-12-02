type AvatarProps = { size?: number };

export function BobAvatar({ size = 64 }: AvatarProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="31" fill="#fff" />
      <circle cx="32" cy="32" r="27" fill="#DCE6FF" />
      <path d="M12 57c2-10 10-15 20-15s18 5 20 15" fill="#1F4FD1" />
      <circle cx="32" cy="30" r="12" fill="#F2C9A0" />
      <path d="M20 28c0-8 6-12 12-12s12 4 12 12c-3-3-7-5-12-5s-9 2-12 5z" fill="#3B2A1E" />
      <circle cx="27.5" cy="31" r="1.7" fill="#12161C" />
      <circle cx="36.5" cy="31" r="1.7" fill="#12161C" />
      <path d="M28 36q4 3 8 0" stroke="#12161C" strokeWidth="1.6" fill="none" strokeLinecap="round" />
    </svg>
  );
}

export function AliceAvatar({ size = 64 }: AvatarProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="31" fill="#fff" />
      <circle cx="32" cy="32" r="27" fill="#EDE4FF" />
      <path d="M17 31c-1-11 5-18 15-18s16 7 15 18v13h-6V30H23v14h-6z" fill="#5A3A22" />
      <path d="M12 57c2-10 10-15 20-15s18 5 20 15" fill="#7C3AED" />
      <circle cx="32" cy="30" r="11.5" fill="#F5D2B0" />
      <path d="M21 28c1-7 5-11 11-11s10 4 11 11c-4-4-8-5-11-5s-7 1-11 5z" fill="#5A3A22" />
      <circle cx="27.5" cy="31" r="1.7" fill="#12161C" />
      <circle cx="36.5" cy="31" r="1.7" fill="#12161C" />
      <path d="M28 36q4 3 8 0" stroke="#12161C" strokeWidth="1.6" fill="none" strokeLinecap="round" />
    </svg>
  );
}

export function EveAvatar({ size = 48 }: AvatarProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="31" fill="#fff" />
      <circle cx="32" cy="32" r="27" fill="#FFE6D1" />
      <path d="M12 57c2-10 10-15 20-15s18 5 20 15" fill="#C2560C" />
      <path d="M15 44c0-15 8-27 17-27s17 12 17 27z" fill="#3F3A4A" />
      <circle cx="32" cy="33" r="10.5" fill="#E8B98F" />
      <rect x="23" y="29" width="18" height="5" rx="2.5" fill="#12161C" />
      <path d="M29 39q3 1.5 6-1" stroke="#12161C" strokeWidth="1.6" fill="none" strokeLinecap="round" />
    </svg>
  );
}
