import { describe, expect, it } from "vitest";
import { joinNumbers, predictionResult } from "../src/modules/predictions/lib/predictions";

describe("prediction helpers", () => {
  it("joins numbers like a sentence", () => {
    expect(joinNumbers([4])).toBe("4");
    expect(joinNumbers([4, 5])).toBe("4 and 5");
    expect(joinNumbers([2, 3, 4, 5])).toBe("2, 3, 4 and 5");
  });
  it("explains what a prediction earned", () => {
    expect(predictionResult(10).kind).toBe("right");
    expect(predictionResult(3).kind).toBe("close");
    expect(predictionResult(0).kind).toBe("missed");
    expect(predictionResult(null).kind).toBe("waiting");
  });
});
