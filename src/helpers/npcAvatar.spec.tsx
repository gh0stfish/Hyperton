import { describe, it, expect, beforeEach, afterEach, beforeAll, afterAll, spyOn, jasmine, fail } from "../test/jasmineShim";
import { render } from "@testing-library/react";
import { AdventurerPortrait } from "../components/AdventurerPortrait";
import { generateLore } from "./generateLore";
import { newNpcAvatar, resolveNpcAvatar } from "./npcAvatar";

describe("npc avatars (HCAS phase 1)", () => {
  it("mints unique persistent seeds without consuming Math.random", () => {
    const random = spyOn(Math, "random").and.callThrough();
    const seeds = new Set(Array.from({ length: 300 }, () => newNpcAvatar().seed));
    expect(seeds.size).toBe(300);
    expect(random).not.toHaveBeenCalled();
    expect(newNpcAvatar().style).toBe("adventurer");
  });

  it("keeps a stored avatar and derives a stable one for NPCs saved before HCAS", () => {
    const stored = newNpcAvatar();
    expect(resolveNpcAvatar(stored, "friend:alex doe")).toBe(stored);
    const a = resolveNpcAvatar(undefined, "friend:alex doe");
    const b = resolveNpcAvatar(undefined, "Friend:Alex Doe ");
    expect(a).toEqual(b);
    expect(a).not.toEqual(resolveNpcAvatar(undefined, "friend:sam lee"));
    expect(resolveNpcAvatar({ seed: "" }, "x").seed).toBe("legacy-x");
  });

  it("gives every generated relative and friend a saved avatar", () => {
    const lore = generateLore("Test Player", { origin: "home", age: 24 });
    for (const line of lore.parents) expect(lore.parentAvatars?.[line]?.seed).toBeTruthy();
    for (const s of lore.siblings) expect(s.avatar?.seed).toBeTruthy();
    for (const f of lore.startingFriends || []) expect(f.avatar?.seed).toBeTruthy();
    const all = [...Object.values(lore.parentAvatars || {}), ...lore.siblings.map((s) => s.avatar!), ...(lore.startingFriends || []).map((f) => f.avatar!)];
    expect(new Set(all.map((a) => a.seed)).size).toBe(all.length);
  });

  it("draws the same portrait for the same avatar and a different one for another seed", () => {
    const avatar = newNpcAvatar();
    const first = render(<AdventurerPortrait name="Mom" kind="mother" avatar={avatar} />);
    const src = first.container.querySelector("img")!.getAttribute("src");
    first.unmount();
    const again = render(<AdventurerPortrait name="Mom" kind="mother" avatar={{ ...avatar }} />);
    expect(again.container.querySelector("img")!.getAttribute("src")).toBe(src);
    again.unmount();
    const other = render(<AdventurerPortrait name="Mom" kind="mother" avatar={newNpcAvatar()} />);
    expect(other.container.querySelector("img")!.getAttribute("src")).not.toBe(src);
    expect(src).toContain("data:image/svg+xml");
  });
});