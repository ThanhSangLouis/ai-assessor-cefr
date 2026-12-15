import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { TermsScreen } from "./Terms";

afterEach(cleanup);

const props = { role: null, supportEmail: null, admin: false, pendingMinutes: 17, passageRuns: "0.5" };

it("shows guests the login step and the configured prices and time limit", () => {
  render(<TermsScreen props={props} />);
  expect(screen.getByRole("link", { name: /Đăng nhập/ }).getAttribute("href")).toBe("/credits");
  expect(screen.queryByRole("link", { name: /Xem đơn/ })).toBeNull();
  expect(screen.getByText("0.5")).toBeTruthy();
  const toggle = screen.getByRole("button", { name: /thời hạn thanh toán/ });
  fireEvent.click(toggle);
  expect(toggle.getAttribute("aria-expanded")).toBe("true");
  expect(document.getElementById(toggle.getAttribute("aria-controls")!)?.textContent).toContain("17 phút");
  fireEvent.click(toggle);
  expect(toggle.getAttribute("aria-expanded")).toBe("false");
});

it("links students to orders and preserves the full support address", () => {
  const supportEmail = "help-desk@example.org";
  render(<TermsScreen props={{ ...props, role: "student", supportEmail }} />);
  expect(screen.getByRole("link", { name: /Xem đơn/ }).getAttribute("href")).toBe("/credits?tab=orders");
  const email = document.getElementById("support-email");
  expect(email?.textContent).toBe(supportEmail);
  expect(email?.getAttribute("href")).toBe("mailto:" + supportEmail);
});
