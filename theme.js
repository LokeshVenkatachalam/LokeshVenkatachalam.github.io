(() => {
  const root = document.documentElement;
  const storageKey = "site-theme";
  const systemTheme = window.matchMedia("(prefers-color-scheme: dark)");

  try {
    const saved = localStorage.getItem(storageKey);
    if (saved === "light" || saved === "dark") root.dataset.theme = saved;
  } catch {
    // A theme can still be selected when browser storage is blocked.
  }

  document.addEventListener("DOMContentLoaded", () => {
    const controls = document.querySelector(".theme-choice");
    const buttons = controls.querySelectorAll("button");

    function updateButtons() {
      const active = root.dataset.theme || (systemTheme.matches ? "dark" : "light");
      for (const button of buttons) {
        button.setAttribute("aria-pressed", button.dataset.themeChoice === active);
      }
    }

    for (const button of buttons) {
      button.addEventListener("click", () => {
        const theme = button.dataset.themeChoice;
        root.dataset.theme = theme;
        try {
          localStorage.setItem(storageKey, theme);
        } catch {
          // Keep the selection active for this page.
        }
        updateButtons();
      });
    }

    systemTheme.addEventListener("change", updateButtons);
    updateButtons();
    controls.hidden = false;
  });
})();
