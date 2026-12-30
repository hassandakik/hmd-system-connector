import test from "node:test";
import { remainingCases } from "./helpers/remaining-cases.mjs";
for(const [name,fn] of remainingCases())test(name,fn);
