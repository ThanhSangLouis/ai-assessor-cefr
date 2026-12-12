// Điều khoản mua lượt (SCRUM-176): a long support address may break after "-" or "@"
// so it stays on screen; the mailto link keeps the whole address.
(() => {
  const link = document.getElementById("support-email");
  if (!link) return;
  const address = link.textContent;
  link.replaceChildren();
  address.split(/(?<=[-@])/).forEach((part, index) => {
    if (index) link.append(document.createElement("wbr"));
    link.append(part);
  });
})();
