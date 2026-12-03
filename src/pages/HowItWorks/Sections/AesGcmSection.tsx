import TermLink from "../Glossary/TermLink";
import "./howItWorks.css";

/** What HKDF and AES-256-GCM do once both sides share a secret. */
export default function AesGcmSection() {
    return (
        <section className="card hw" aria-labelledby="aes-title">
            <h2 id="aes-title">What AES-256-GCM does</h2>
            <p>
                Once Bob and Alice share a secret, they turn it into an AES key with <TermLink term="g-hkdf">HKDF</TermLink>.{" "}
                <TermLink term="g-aes">AES-256-GCM</TermLink> then does two jobs: it scrambles the message so only the key
                holder can read it, and it attaches a 16-byte <TermLink term="g-tag">tag</TermLink> that works like a
                tamper seal. If anyone changes even one bit, Alice's tag check fails and she rejects the message. A fresh
                12-byte <TermLink term="g-nonce">nonce</TermLink> makes every encryption unique.
            </p>
            <p>
                One thing the tag does not do: it cannot tell a new message from a recorded copy. A{" "}
                <TermLink term="g-replay">replay attack</TermLink> sends the same valid message again, so the receiver
                also needs a sequence number. The Eavesdropping page shows this.
            </p>
        </section>
    );
}
