import TermLink from "../Glossary/TermLink";
import "./howItWorks.css";

export default function WhyPostQuantum() {
    return (
        <section className="card hw" id="sec-hndl" aria-labelledby="why-pq-title">
            <h2 id="why-pq-title">Why post-quantum?</h2>
            <p>
                Today's key exchanges like X25519 are safe against normal computers, but a large quantum computer
                running <TermLink term="g-shor">Shor's algorithm</TermLink> could break them. Attackers do not have to
                wait: they can record encrypted traffic now and decrypt it later. This is called{" "}
                <TermLink term="g-hndl">harvest now, decrypt later</TermLink>, and it puts long-lived secrets like bank,
                health and government data at risk today.
            </p>
            <ol className="hw-timeline">
                <li>
                    <span className="when">TODAY</span>
                    Bob sends an encrypted message
                </li>
                <li className="is-eve">
                    <span className="when">TODAY</span>
                    Eve records it and stores it
                </li>
                <li className="is-bad">
                    <span className="when">YEARS LATER</span>
                    A quantum computer breaks X25519 and Eve reads it
                </li>
            </ol>
            <p>
                ML-KEM is built on a lattice problem (<TermLink term="g-mlwe">Module-LWE</TermLink>) that Shor's algorithm
                does not solve, so the same recording stays unreadable. The AES-256 part of the channel also holds up:
                a quantum search (Grover's algorithm) only halves its strength to about 128 bits.
            </p>
        </section>
    );
}
