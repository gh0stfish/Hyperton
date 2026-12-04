import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import { ComicAvatar } from "../components/ComicAvatar";
import { SENTINEL_SPEC, avatarFromSeed, leadtoolSpec, withExpression, HAIR_STYLES_V2, EXPRESSIONS } from "./comicAvatar";
import { randomAppearance, appearanceToSpec } from "./playerAppearance";

const draw = (el: HTMLElement) => el.querySelector("svg")!.innerHTML.replace(/hx[a-zA-Z0-9]+/g, "id");

describe("Hyperton comic avatar system", () => {
  it("builds the same look from the same seed, and different looks from different seeds", () => {
    expect(avatarFromSeed("npc-1")).toEqual(avatarFromSeed("npc-1"));
    const looks = new Set(Array.from({ length: 40 }, (_, i) => JSON.stringify(avatarFromSeed(`npc-${i}`))));
    expect(looks.size).toBe(40);
  });

  it("respects family hints", () => {
    for (let i = 0; i < 20; i++) {
      expect(avatarFromSeed(`m${i}`, "mother").presentation).toBe("fem");
      expect(avatarFromSeed(`f${i}`, "father").presentation).toBe("masc");
      expect(avatarFromSeed(`g${i}`, "grandfather").age).toBe("elder");
    }
  });

  it("draws relatives their age: no grey-haired parents for a young player, but old parents grow old", () => {
    for (let i = 0; i < 200; i++) expect(avatarFromSeed(`p${i}`, "mother").age).toBe("adult");
    expect(avatarFromSeed("p1", "father", 70).age).toBe("elder");
    expect(avatarFromSeed("s1", "sister", 12).age).toBe("teen");
  });

  it("keeps Sentinel male and Leadtool masked", () => {
    expect(SENTINEL_SPEC.presentation).toBe("masc");
    expect(SENTINEL_SPEC.costume.kind).toBe("sentinel");
    expect(leadtoolSpec("happy").costume).toEqual({ kind: "leadtool", mood: "happy" });
    expect(withExpression(leadtoolSpec(), "angry").costume).toEqual({ kind: "leadtool", mood: "angry" });
  });

  it("renders every hairstyle and expression without crashing", () => {
    const base = avatarFromSeed("render-test");
    for (const hair of HAIR_STYLES_V2) {
      for (const e of EXPRESSIONS) {
        const r = render(<ComicAvatar spec={{ ...base, hair, expression: e.id }} size={40} />);
        expect(r.container.querySelector("svg")).not.toBeNull();
        r.unmount();
      }
    }
  });

  it("draws a random player look deterministically", () => {
    const look = randomAppearance();
    const a = render(<ComicAvatar spec={appearanceToSpec(look)} />);
    const first = draw(a.container);
    a.unmount();
    const b = render(<ComicAvatar spec={appearanceToSpec({ ...look })} />);
    expect(draw(b.container)).toBe(first);
  });
});
