// NAMELESS — Configuración. Se inicializa al montar la vista.
(() => {
  function initSettingsPage() {
    const buttons = document.querySelectorAll(".theme-choice");
    if (!buttons.length || buttons[0].dataset.initialized === "true") return;
    buttons.forEach(button => {
      button.dataset.initialized = "true";
      button.classList.toggle("selected", button.dataset.theme === (localStorage.getItem("nameless-theme") || "blue"));
      button.addEventListener("click", () => {
        const theme = button.dataset.theme;
        document.body.dataset.theme = theme;
        localStorage.setItem("nameless-theme", theme);
        document.querySelectorAll(".theme-choice").forEach(choice => choice.classList.toggle("selected", choice.dataset.theme === theme));
        toast("Tema actualizado.");
      });
    });
  }
  window.addEventListener("nameless:pagechange", initSettingsPage);
  initSettingsPage();
})();
