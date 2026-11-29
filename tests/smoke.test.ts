import { describe, it, expect } from "vitest";
import { buildSeed } from "../lib/data/seed";
describe("seed", () => { it("builds", () => { const db = buildSeed(); expect(db.students.length).toBeGreaterThanOrEqual(30); expect(db.cases.length).toBeGreaterThanOrEqual(20); }); });
