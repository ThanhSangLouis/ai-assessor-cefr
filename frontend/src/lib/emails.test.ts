import { addEmails, takeEmails } from "./emails";

it("turns each finished address into a tag and keeps the piece still being typed", () => {
  expect(takeEmails("An@x.vn, binh@x.vn\nch")).toEqual({ emails: ["an@x.vn", "binh@x.vn"], rest: "ch" });
});

it("takes the last piece too once the text is complete", () => {
  expect(takeEmails(" an@x.vn ;\n\nbinh@x.vn", true)).toEqual({ emails: ["an@x.vn", "binh@x.vn"], rest: "" });
});

it("leaves what is not an email in the box", () => {
  expect(takeEmails("an@x.vn khong-phai-email binh@", true)).toEqual({
    emails: ["an@x.vn"],
    rest: "khong-phai-email binh@",
  });
});

it("keeps each address once", () => {
  expect(addEmails(["an@x.vn"], ["binh@x.vn", "an@x.vn"])).toEqual(["an@x.vn", "binh@x.vn"]);
});
