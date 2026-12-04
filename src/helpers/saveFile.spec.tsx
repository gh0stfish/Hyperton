import { describe, it, expect } from "../test/jasmineShim";
import { generateLore } from "./generateLore";
import { newGameState } from "./gameEngine";
import { exportSave, parseSaveFile, saveFileName } from "./saveFile";

describe("save files", () => {
  const snap = () => newGameState("Riley O'Park", generateLore("Riley O'Park"), { age: 24 });

  it("round-trips a life through a file", () => {
    const s = snap();
    s.state.money = 1234;
    const parsed = parseSaveFile(exportSave(s));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.snapshot.state.name).toBe("Riley O'Park");
      expect(parsed.snapshot.state.money).toBe(1234);
    }
  });

  it("accepts a raw snapshot copied out of browser storage", () => {
    expect(parseSaveFile(JSON.stringify(snap())).ok).toBe(true);
  });

  it("rejects junk, empty lives and saves from the future", () => {
    expect(parseSaveFile("not json").ok).toBe(false);
    expect(parseSaveFile(JSON.stringify({ hello: 1 })).ok).toBe(false);
    expect(parseSaveFile(JSON.stringify({ format: "hyperton-save", version: 99, snapshot: snap() })).ok).toBe(false);
  });

  it("names the file after the character and day", () => {
    expect(saveFileName(snap())).toBe("hyperton-riley-o-park-day-1.json");
  });
});
