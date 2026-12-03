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
  {
    id: "g-agreement",
    term: "Key agreement (X25519)",
    definition: "Both sides make a key pair, swap the public halves, and each combines their private half with the other's public half to get the same secret.",
  },
  {
    id: "g-hkdf",
    term: "HKDF",
    definition: "A recipe that turns the shared secret into a clean 256-bit encryption key.",
  },
  {
    id: "g-aes",
    term: "AES-256-GCM",
    definition: "A cipher that scrambles the message with the key and adds a tag that proves nobody changed it.",
  },
  {
    id: "g-tag",
    term: "Authentication tag",
    definition: "A 16-byte seal added by AES-GCM. If even one bit changes, the check fails and the message is rejected.",
  },
  {
    id: "g-nonce",
    term: "Nonce (IV)",
    definition: "A fresh 12-byte number used once per message so the same message never encrypts the same way twice.",
  },
  {
    id: "g-shor",
    term: "Shor's algorithm",
    definition: "A quantum algorithm that solves the maths behind X25519 and RSA. It does not work on lattice problems like ML-KEM.",
  },
  {
    id: "g-hndl",
    term: "Harvest now, decrypt later",
    definition: "Recording encrypted traffic today and decrypting it years later, once a quantum computer exists.",
  },
  {
    id: "g-mitm",
    term: "Man-in-the-middle",
    definition: "An attacker who sits between two people and swaps their public keys, so each talks to the attacker.",
  },
  {
    id: "g-mldsa",
    term: "ML-DSA (digital signature)",
    definition: "A quantum-safe signature. Alice signs her public key so Bob can check it really came from her.",
  },
  {
    id: "g-replay",
    term: "Replay attack",
    definition: "Sending a recorded, valid message again. A sequence number lets the receiver spot the copy.",
  },
] as const;

export type GlossaryId = (typeof GLOSSARY)[number]["id"];
