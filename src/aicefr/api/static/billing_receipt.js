// Biên nhận (SCRUM-175): "In hoặc lưu PDF" opens the browser's print dialog; the
// print sheet is A4 with the screen's shell and buttons hidden (billing_receipt.css).
(() => {
  const print = document.getElementById("print");
  if (print) print.addEventListener("click", () => window.print());
})();
