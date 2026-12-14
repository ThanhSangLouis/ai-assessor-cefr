// The sign-in and sign-up screens as a browser draws them (D136): the ids and labels the
// stylesheet and the E2E tests read, the Google button by what the server says, and
// the client-side checks. Python's test_login_register_tc.py checks the server side.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { safeNext, type AuthProps } from "./signin";
import { Login } from "./Login";
import { Signup } from "./Signup";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const on: AuthProps = { googleEnabled: true, googleSignup: true, googleMissingHint: true, selfSignup: true, minLength: 8 };
const off: AuthProps = { ...on, googleEnabled: false };

const byId = (id: string) => document.getElementById(id);

describe("Login", () => {
  it("draws the fields, the button, the message box and no remember-me (D091)", () => {
    render(<Login props={on} />);
    for (const id of ["f", "email", "password", "show-password", "b", "tb", "auth-alert", "email-error", "password-error"]) {
      expect(byId(id), id).not.toBeNull();
    }
    expect(byId("f")!.hasAttribute("novalidate")).toBe(true);
    expect(byId("remember")).toBeNull();
    expect(document.querySelector('a[href="/signup"]')).not.toBeNull();
    expect(byId("forgot-link")!.getAttribute("href")).toBe("/forgot-password");
    expect(document.querySelector(".auth-figma-brand .brand-mark .mascot-casing")).not.toBeNull();
  });

  it("links to Google when it is on, and says why when it is off", () => {
    render(<Login props={on} />);
    expect(byId("google-login")!.getAttribute("href")).toBe("/auth/google/start?mode=login");
    expect(byId("google-disabled-btn")).toBeNull();
    cleanup();
    render(<Login props={off} />);
    expect(byId("google-login")).toBeNull();
    fireEvent.click(byId("google-disabled-btn")!);
    expect(byId("tb")!.textContent).toContain("AICEFR_GOOGLE_CLIENT_ID");
  });

  it("checks the fields before asking the server", () => {
    const fetch = vi.spyOn(globalThis, "fetch");
    render(<Login props={on} />);
    fireEvent.submit(byId("f")!);
    expect(byId("email-error")!.textContent).toBe("Hãy nhập email.");
    expect(byId("password-error")!.textContent).toBe("Hãy nhập mật khẩu.");
    fireEvent.change(byId("email")!, { target: { value: "not-an-email" } });
    expect(byId("email-error")!.textContent).toBe("Hãy nhập một email hợp lệ.");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("says a session expired (?expired=1)", () => {
    window.history.replaceState(null, "", "/login?expired=1");
    render(<Login props={on} />);
    expect(byId("tb")!.textContent).toBe("Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.");
    window.history.replaceState(null, "", "/");
  });

  it("shows and hides the password with a labelled button", () => {
    render(<Login props={on} />);
    const eye = byId("show-password")!;
    expect(eye.getAttribute("aria-label")).toBe("Hiện mật khẩu");
    fireEvent.click(eye);
    expect(byId("password")!.getAttribute("type")).toBe("text");
    expect(eye.getAttribute("aria-label")).toBe("Ẩn mật khẩu");
  });
});

describe("Signup", () => {
  it("draws its four fields, two labelled eyes and the way back to sign in", () => {
    render(<Signup props={on} />);
    for (const id of ["email", "full-name", "password", "again", "b", "tb", "auth-alert"]) expect(byId(id), id).not.toBeNull();
    for (const id of ["email", "full-name", "password", "again"]) expect(byId(`${id}-error`), id).not.toBeNull();
    expect(screen.getByRole("button", { name: "Hiện mật khẩu" }).id).toBe("show-password");
    expect(screen.getByRole("button", { name: "Hiện mật khẩu nhập lại" }).id).toBe("show-again");
    expect(document.querySelector('a[href="/login"]')).not.toBeNull();
    expect(byId("google-login")).not.toBeNull();
  });

  it("names each missing field and a repeat that differs", () => {
    render(<Signup props={on} />);
    fireEvent.change(byId("password")!, { target: { value: "longenough1" } });
    fireEvent.change(byId("again")!, { target: { value: "different1" } });
    fireEvent.submit(byId("f")!);
    expect(byId("email-error")!.textContent).toBe("Hãy nhập email.");
    expect(byId("full-name-error")!.textContent).toBe("Hãy nhập họ và tên.");
    expect(byId("again-error")!.textContent).toBe("Hai lần nhập mật khẩu chưa khớp nhau.");
    expect(document.activeElement).toBe(byId("email"));
  });

  it("asks for the minimum length the server set", () => {
    render(<Signup props={{ ...on, minLength: 10 }} />);
    fireEvent.change(byId("password")!, { target: { value: "short" } });
    fireEvent.blur(byId("password")!);
    expect(byId("password-error")!.textContent).toBe("Mật khẩu cần ít nhất 10 ký tự.");
  });

  it("says an email already has an account (409)", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ detail: "x" }), { status: 409 }));
    render(<Signup props={on} />);
    fireEvent.change(byId("email")!, { target: { value: "a@b.vn" } });
    fireEvent.change(byId("full-name")!, { target: { value: "Lan" } });
    fireEvent.change(byId("password")!, { target: { value: "longenough1" } });
    fireEvent.change(byId("again")!, { target: { value: "longenough1" } });
    fireEvent.submit(byId("f")!);
    expect(await screen.findByText("Email này đã có tài khoản. Hãy đăng nhập.")).not.toBeNull();
  });
});

// SEC-04: startsWith alone let through "/\\evil", a tab or a newline, which the browser's
// URL parser still reads as another origin. (Moved here from test_security.py, D136.)
describe("safeNext (SEC-04)", () => {
  const origin = "http://localhost:8000";
  it.each([
    ["/practice", "/practice"],
    ["/practice?x=1#top", "/practice?x=1#top"],
    ["/my-progress?q=a%20b", "/my-progress?q=a%20b"],
  ])("keeps %s", (value, want) => {
    expect(safeNext(value, origin)).toBe(want);
  });
  it.each([
    "https://evil.example/",
    "http://localhost:8000.evil.example/",
    "//evil.example",
    "/\\evil.example",
    "\\/evil.example",
    "\\\\evil.example",
    "/%5Cevil.example",
    "/%2F%2Fevil.example",
    "/%2f/evil.example",
    "/\t/evil.example",
    "/\n/evil.example",
    "/\r/evil.example",
    "/%09/evil.example",
    "/ /evil.example",
    "/\u0000/evil.example",
    "javascript:alert(1)",
    "JavaScript:alert(1)",
    "data:text/html,x",
    "",
    null,
    5,
  ])("refuses %j", (value) => {
    expect(safeNext(value, origin)).toBeNull();
  });
});
