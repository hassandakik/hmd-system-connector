import test from "node:test";
import { purchasingCases } from "./helpers/purchasing-cases.mjs";
for(const [name,fn] of purchasingCases())test(name,fn);
