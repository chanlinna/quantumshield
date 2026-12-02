import Glossary from "./Glossary/Glossary";
import MlkemSteps from "./Mlkem/MlkemSteps";

export default function HowItWorksPage() {
  return (
    <section className="experiment">
      <h1>How it works</h1>
      <p className="lead">Understand what the results mean</p>

      <MlkemSteps />
      <Glossary />
    </section>
  );
}
