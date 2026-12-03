import { expect, it } from "vitest";
import { METHODS } from "../shared/constants";
import { runAttackTable } from "./attackTable";

it("attack table covers every method (2 MITM + 4 tamper + 2 replay rows)", async () => {
    const table = await runAttackTable();
    for (const m of METHODS) expect(table[m]).toHaveLength(8);
});
