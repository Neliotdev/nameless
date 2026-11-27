// ==========================================
// NAMELESS — Configuración (solo en settings.html)
// ==========================================

document.querySelectorAll(".theme-choice").forEach(button => {
  button.classList.toggle("selected", button.dataset.theme === savedTheme);

  button.addEventListener("click", () => {
    const theme = button.dataset.theme;
    document.body.dataset.theme = theme;
    localStorage.setItem("nameless-theme", theme);

    document.querySelectorAll(".theme-choice").forEach(choiceButton => {
      choiceButton.classList.toggle(
        "selected",
        choiceButton.dataset.theme === theme
      );
    });

    toast("Tema actualizado.");
  });
});
