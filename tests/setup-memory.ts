import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll } from "vitest";
import { MemoryStore, setMemory } from "../src/memory/store.js";

// The default singleton prunes old files when first read. Never point it at the checkout.
const root = mkdtempSync(join(tmpdir(), "reqdesign-vitest-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));
setMemory(new MemoryStore(root));
