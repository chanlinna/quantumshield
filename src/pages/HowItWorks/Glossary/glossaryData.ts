/** Each id is the link anchor for that term, e.g. "#g-encaps". */
export const GLOSSARY = [
  {
    id: "g-kem",
    term: "KEM (key encapsulation mechanism)",
    definition: "A way to share a secret: one side locks a random secret with the other side's public key.",
  },
  {
    id: "g-keys",
    term: "Key pair",
    definition: "A public key anyone can use to lock, and a private key, kept secret, that unlocks.",
  },
  {
    id: "g-secret",
    term: "Shared secret",
    definition: "A value both sides end up with without ever sending it. It becomes the encryption key.",
  },
  {
    id: "g-encaps",
    term: "Encapsulation",
    definition: "Creating a random secret and locking it with the receiver's public key.",
  },
  {
    id: "g-ciphertext",
    term: "Ciphertext",
    definition: "Locked data. Anyone can copy it, but only the right key can open it.",
  },
  {
    id: "g-decaps",
    term: "Decapsulation",
    definition: "Unlocking a ciphertext with the private key to get the shared secret.",
  },
  {
    id: "g-mlwe",
    term: "Module-LWE",
    definition: "A lattice maths problem believed to be hard even for quantum computers. ML-KEM relies on it.",
  },
] as const;

export type GlossaryId = (typeof GLOSSARY)[number]["id"];
