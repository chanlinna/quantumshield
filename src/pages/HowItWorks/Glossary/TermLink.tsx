import type { ReactNode } from "react";
import type { GlossaryId } from "./glossaryData";
import "./Glossary.css";

/** Opens any closed <details> around the entry first, so the link never lands on hidden text. */
function openAndJump(id: string): void {
  const target = document.getElementById(id);
  if (!target) return;
  for (let el = target.parentElement; el; el = el.parentElement) {
    if (el instanceof HTMLDetailsElement) el.open = true;
  }
  if (window.location.hash === `#${id}`) target.scrollIntoView({ block: "center" });
  else window.location.hash = id;
}

/** An underlined word that jumps to its entry in the Glossary section. */
export default function TermLink({ term, children }: { term: GlossaryId; children: ReactNode }) {
  return (
    <a
      className="gl-termlink"
      href={`#${term}`}
      onClick={(e) => {
        e.preventDefault();
        openAndJump(term);
      }}
    >
      {children}
    </a>
  );
}
