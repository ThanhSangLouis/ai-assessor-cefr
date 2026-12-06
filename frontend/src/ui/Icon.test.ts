import { iconName } from "./Icon";
import { spriteUrl } from "../lib/shell";

describe("icon href parts", () => {
  it("keeps a sprite name and refuses anything else", () => {
    expect(iconName("check-circle")).toBe("check-circle");
    expect(iconName('x" onload="alert(1)')).toBe("info");
    expect(iconName("javascript:alert(1)")).toBe("info");
  });

  it("takes only a path of this site as the sprite", () => {
    document.body.dataset.icons = "/static/icons.svg?v=1733400000";
    expect(spriteUrl()).toBe("/static/icons.svg?v=1733400000");
    for (const bad of ["javascript:alert(1)", "//evil.example/x.svg", "https://evil.example/x.svg"]) {
      document.body.dataset.icons = bad;
      expect(spriteUrl()).toBe("/static/icons.svg");
    }
  });
});
