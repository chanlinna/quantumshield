import Glossary from "./Glossary/Glossary";
import MlkemSteps from "./Mlkem/MlkemSteps";
import AesGcmSection from "./Sections/AesGcmSection";
import AttacksSummary from "./Sections/AttacksSummary";
import MitmSection from "./Sections/MitmSection";
import WhyPostQuantum from "./Sections/WhyPostQuantum";
import X25519Steps from "./Sections/X25519Steps";

export default function HowItWorksPage() {
    return (
        <section className="experiment">
            <h1>How it works</h1>
            <p className="lead">Understand what the results mean</p>

            <WhyPostQuantum />
            <MlkemSteps />
            <X25519Steps />
            <AesGcmSection />
            <MitmSection />
            <AttacksSummary />
            <Glossary />
        </section>
    );
}
