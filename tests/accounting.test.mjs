import test from "node:test";
import { accountingCases } from "./helpers/accounting-cases.mjs";
for(const [name,fn] of accountingCases())test(name,fn);
