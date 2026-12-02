// api/scripts/contracts.ts — writes web/src/types/contracts.d.ts from the zod contracts (`npm run contracts`).
import { writeFileSync } from "fs";
import { join } from "path";
import { emitContracts } from "../src/contracts/emit";

const out = join(__dirname, "../../web/src/types/contracts.d.ts");
writeFileSync(out, emitContracts());
console.log(`wrote ${out}`);
