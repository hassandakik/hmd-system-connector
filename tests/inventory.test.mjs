import test from "node:test";
import { inventoryCases } from "./helpers/inventory-cases.mjs";
for(const [name,fn] of inventoryCases())test(name,fn);
