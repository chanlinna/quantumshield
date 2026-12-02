import { EXPECTED_SIZES } from "../../../shared/constants";

/* ───────────── Glossary terms used by the "ML-KEM in 5 steps" section ───────────── */

export const MLKEM_GLOSSARY = [
  {
    id: "g-kem",
    term: "KEM (key encapsulation mechanism)",
    definition: "A way to share a secret: one side locks a random secret with the other side's public key.",
  },
  {
    id: "g-keys",
    term: "Key pair (public and private key)",
    definition:
      "Two matching keys. The public key is like an open padlock anyone may use; the private key is the only key that opens it and is never sent.",
  },
  {
    id: "g-secret",
    term: "Shared secret",
    definition:
      "A random 32-byte value that Alice and Bob both end up with. It never crosses the network. It is turned into the AES key that encrypts the message.",
  },
  {
    id: "g-encaps",
    term: "Encapsulation",
    definition: "Bob's step: create a random secret and lock it with Alice's public key.",
  },
  {
    id: "g-ciphertext",
    term: "Ciphertext (locked secret)",
    definition: "The secret after Bob has locked it. Anyone can copy it, but only Alice's private key can unlock it.",
  },
  {
    id: "g-decaps",
    term: "Decapsulation",
    definition: "Alice's step: unlock the ciphertext with her private key to get the same secret Bob has.",
  },
  {
    id: "g-mlwe",
    term: "Module-LWE (lattice problem)",
    definition:
      "The maths problem ML-KEM's security rests on. Recovering the secret from what Eve sees means solving it, which is believed to be hard even for quantum computers.",
  },
] as const;

export type GlossaryId = (typeof MLKEM_GLOSSARY)[number]["id"];

/* ───────────── The 5 steps ───────────── */

/** A piece of text, optionally linked to a glossary entry. */
export type Part = string | { text: string; term: GlossaryId };
export type Column = "bob" | "net" | "alice";
/** Which way a message travels on the network. */
export type Direction = "toBob" | "toAlice";

export type StepRow = {
  /** Step number 1–5 (each row is one step). */
  n: number;
  /** Who acts in this step. */
  column: Column;
  direction?: Direction;
  text: Part[];
  /** Extra note in another column on the same row (e.g. Bob already has the secret in step 5). */
  aside?: { column: Column; text: Part[] };
};

export type MlkemVariant = "ML-KEM-512" | "ML-KEM-768";

/** Sizes come from EXPECTED_SIZES (FIPS 203), never typed in. */
export function mlkemSizes(variant: MlkemVariant) {
  const { pk, ct } = EXPECTED_SIZES[variant];
  return { pk, ct: ct ?? 0 };
}

const fmt = (b: number) => `${b.toLocaleString("en-US")} B`;

export function mlkemSteps(variant: MlkemVariant = "ML-KEM-768"): StepRow[] {
  const { pk, ct } = mlkemSizes(variant);
  return [
    {
      n: 1,
      column: "alice",
      text: ["Creates a ", { text: "public/private key pair", term: "g-keys" }, " (KeyGen)"],
    },
    {
      n: 2,
      column: "net",
      direction: "toBob",
      text: ["Alice's public key", ` (${fmt(pk)})`],
    },
    {
      n: 3,
      column: "bob",
      text: [
        "Creates a random ",
        { text: "shared secret", term: "g-secret" },
        " and locks it with Alice's public key (",
        { text: "Encapsulation", term: "g-encaps" },
        ")",
      ],
    },
    {
      n: 4,
      column: "net",
      direction: "toAlice",
      text: [{ text: "Locked secret", term: "g-ciphertext" }, ` (${fmt(ct)})`],
    },
    {
      n: 5,
      column: "alice",
      text: ["Unlocks it with her private key (", { text: "Decapsulation", term: "g-decaps" }, "): the same secret"],
      aside: { column: "bob", text: ["Already has the secret"] },
    },
  ];
}

/** Every glossary id the steps link to, so tests can check each one exists. */
export function linkedTerms(rows: StepRow[]): GlossaryId[] {
  const parts = rows.flatMap((r) => [...r.text, ...(r.aside?.text ?? [])]);
  return parts.flatMap((p) => (typeof p === "string" ? [] : [p.term]));
}
