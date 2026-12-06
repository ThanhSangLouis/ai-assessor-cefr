import { paintShellAvatar } from "./avatar";

// The sidebar's avatar is drawn by hand, outside React: what reaches its href is
// checked here.
describe("the sidebar avatar", () => {
  const hrefOf = () => document.querySelector(".account-button .avatar use")?.getAttribute("href");

  beforeEach(() => {
    document.body.innerHTML = '<button class="account-button"><span class="avatar avatar-none"></span></button>';
    document.body.dataset.icons = "/static/icons.svg?v=7";
  });

  it("draws the chosen icon and colour", () => {
    paintShellAvatar("star", "teal", null);
    expect(hrefOf()).toBe("/static/icons.svg?v=7#i-star");
    expect(document.querySelector(".account-button .avatar")?.className).toBe("avatar avatar-teal");
  });

  it("draws the photo in place of the icon", () => {
    paintShellAvatar("star", "teal", "a1 b");
    expect(document.querySelector(".account-button .avatar img")?.getAttribute("src")).toBe("/api/v1/me/avatar?v=a1%20b");
    expect(hrefOf()).toBeUndefined();
  });

  it("keeps a strange icon name and a foreign sprite out of the href", () => {
    document.body.dataset.icons = "//evil.example/x.svg";
    paintShellAvatar('x" onload="alert(1)', null, null);
    expect(hrefOf()).toBe("/static/icons.svg#i-user");
  });
});
