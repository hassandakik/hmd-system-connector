import test from "node:test";
import { factoryCases } from "./helpers/factory-cases.mjs";
for(const [name,fn] of factoryCases())test(name,fn);
