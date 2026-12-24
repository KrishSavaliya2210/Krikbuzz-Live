import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { checkMessage, hasBadWord } from "../../src/ai/moderation.js";
import { config } from "../../src/config.js";

describe("word list", () => {
  it("catches abuse, including spelling tricks", () => {
    expect(hasBadWord("you stupid idiot")).toBe(true);
    expect(hasBadWord("what an IDIOT")).toBe(true);
    expect(hasBadWord("1d10t")).toBe(true);
    expect(hasBadWord("f.u.c.k this")).toBe(true);
    expect(hasBadWord("f u c k")).toBe(true);
    expect(hasBadWord("fuuuuuck")).toBe(true);
    expect(hasBadWord("go die")).toBe(true);
    expect(hasBadWord("you are such a b!tch")).toBe(true);
  });

  it("lets normal cricket talk through", () => {
    expect(hasBadWord("What a shot! Six over long on")).toBe(false);
    expect(hasBadWord("Class act from the opener")).toBe(false);
    expect(hasBadWord("Bowler is under pressure, assume a wicket soon")).toBe(false);
    expect(hasBadWord("Come on Mumbai!!!")).toBe(false);
  });
});

describe("checkMessage with the AI", () => {
  const originalKey = config.groqKey;
  beforeEach(() => {
    config.groqKey = "test-key"; // pretend we have a key, but never call the real Groq
  });
  afterEach(() => {
    config.groqKey = originalKey;
    vi.unstubAllGlobals();
  });

  const fakeGroq = (content: string) =>
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({ choices: [{ message: { content } }] }) })));

  it("blocks a message the AI says is abusive", async () => {
    fakeGroq('{"abusive": true, "reason": "harassment"}');
    expect(await checkMessage("I hope you all suffer forever")).toEqual({ allowed: false, reason: "harassment" });
  });

  it("allows a message the AI says is fine", async () => {
    fakeGroq('{"abusive": false}');
    expect((await checkMessage("great over")).allowed).toBe(true);
  });

  it("does not even ask the AI when the word list already blocks it", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    expect((await checkMessage("you idiot")).allowed).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("lets the message through if the AI fails, is slow, or answers nonsense", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("network down"); }));
    expect((await checkMessage("hello")).allowed).toBe(true);

    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false })));
    expect((await checkMessage("hello")).allowed).toBe(true);

    fakeGroq("sorry I cannot help with that");
    expect((await checkMessage("hello")).allowed).toBe(true);
  });
});
