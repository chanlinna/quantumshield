import { GLOSSARY } from "./glossaryData";
import "./Glossary.css";

export default function Glossary() {
  return (
    <section className="card gl" aria-labelledby="glossary-title">
      <h2 id="glossary-title">Glossary</h2>
      <dl className="gl-list">
        {GLOSSARY.map((g) => (
          <div key={g.id} id={g.id} className="gl-term">
            <dt>{g.term}</dt>
            <dd>{g.definition}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
