import { EXPECTED_SIZES } from "../../../shared/constants";
import type { StepRow } from "../Mlkem/mlkemStepsData";

const fmt = (b: number) => `${b.toLocaleString("en-US")} B`;

export function x25519Steps(): StepRow[] {
    const { pk } = EXPECTED_SIZES.X25519;
    return [
        {
            n: 1,
            column: "alice",
            text: ["Creates a ", { text: "public/private key pair", term: "g-keys" }],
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
                "Creates his own key pair and combines his private key with Alice's public key (",
                { text: "key agreement", term: "g-agreement" },
                "): he now has the ",
                { text: "shared secret", term: "g-secret" },
            ],
        },
        {
            n: 4,
            column: "net",
            direction: "toAlice",
            text: ["Bob's public key", ` (${fmt(pk)})`],
        },
        {
            n: 5,
            column: "alice",
            text: ["Combines her private key with Bob's public key: the same secret"],
            aside: { column: "bob", text: ["Already has the secret"] },
        },
    ];
}
