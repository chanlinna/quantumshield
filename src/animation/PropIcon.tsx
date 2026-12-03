export type PropType = "lock" | "key" | "gem" | "box" | "env";

const SIZE = 36;

/** Padlock = public key, key = private key, gem = shared secret, box = ciphertext, envelope = sealed message. */
export default function PropIcon({ type, color = "#1F4FD1" }: { type: PropType; color?: string }) {
  switch (type) {
    case "lock":
      return (
        <svg width={SIZE} height={SIZE} viewBox="0 0 24 24" aria-hidden="true">
          <path d="M7.5 11V7a4.5 4.5 0 0 1 8.8-1.4" fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round" />
          <rect x="4" y="11" width="16" height="11" rx="2.5" fill={color} />
          <circle cx="12" cy="16.5" r="1.8" fill="#fff" />
        </svg>
      );
    case "key":
      return (
        <svg width={SIZE} height={SIZE} viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="8" cy="8" r="4.5" fill="#FFE7A3" stroke="#C98A06" strokeWidth="2.4" />
          <path d="M11.3 11.3L21 21M17 17l2.6-2.6M19.4 19.4l2-2" stroke="#C98A06" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
    case "gem":
      return (
        <svg width={SIZE} height={SIZE} viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 3h12l4 6-10 13L2 9z" fill="#10B981" />
          <path d="M2 9h20M9 3l3 6 3-6M12 9v13" stroke="#fff" strokeWidth="1.1" fill="none" opacity=".75" />
        </svg>
      );
    case "box":
      return (
        <svg width={SIZE} height={SIZE} viewBox="0 0 24 24" aria-hidden="true">
          <rect x="2.5" y="7" width="19" height="14" rx="2" fill="#9A6B3F" />
          <path d="M2.5 11h19" stroke="#6B4423" strokeWidth="1.5" />
          <path d="M9.5 14v-2a2.5 2.5 0 0 1 5 0v2" stroke="#F5C542" strokeWidth="1.8" fill="none" />
          <rect x="8.3" y="14" width="7.4" height="5.5" rx="1.2" fill="#F5C542" />
        </svg>
      );
    case "env":
      return (
        <svg width={SIZE} height={SIZE} viewBox="0 0 24 24" aria-hidden="true">
          <rect x="2" y="5" width="20" height="14" rx="2" fill="#fff" stroke="#5B6B86" strokeWidth="1.6" />
          <path d="M3 6l9 7 9-7" stroke="#5B6B86" strokeWidth="1.6" fill="none" />
          <circle cx="12" cy="15.5" r="3" fill="#B91C1C" />
        </svg>
      );
  }
}
