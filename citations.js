const dialog = document.querySelector(".citation-dialog");
const code = dialog.querySelector("code");
const status = dialog.querySelector(".citation-status");
const copy = dialog.querySelector("[data-copy-citation]");

for (const trigger of document.querySelectorAll("[data-citation]")) {
  const template = document.getElementById(trigger.dataset.citation);
  trigger.addEventListener("click", () => {
    code.textContent = template.content.textContent.trim();
    status.textContent = "";
    dialog.showModal();
  });
  trigger.hidden = false;
}

copy.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(code.textContent);
    status.textContent = "Citation copied.";
  } catch {
    status.textContent = "Select the citation text to copy it.";
  }
});
