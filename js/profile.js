// NAMELESS — Perfil y foto de cuenta.
(() => {
  let unsubscribeUser = null;
  function initProfilePage() {
    const form = document.getElementById("usernameForm");
    if (!form) {
      if (unsubscribeUser) { unsubscribeUser(); unsubscribeUser = null; }
      return;
    }
    if (form.dataset.initialized === "true") return;
    form.dataset.initialized = "true";
    const auth = window.NamelessAuth;
    if (!auth) return;

    const avatar = document.getElementById("accountAvatar");
    const title = document.getElementById("accountTitle");
    const email = document.getElementById("accountEmail");
    const provider = document.getElementById("accountProvider");
    const input = document.getElementById("usernameInput");
    const save = document.getElementById("usernameSave");
    const hint = document.getElementById("usernameFeedback");
    const signOutButton = document.getElementById("profileSignOut");
    const avatarChoose = document.getElementById("avatarChoose");
    const avatarFile = document.getElementById("avatarFile");
    const avatarFeedback = document.getElementById("avatarFeedback");
    const defaultHint = "De 3 a 20 caracteres: letras, números, puntos, guiones y guiones bajos.";
    let savedUsername = "";

    function setHint(text, type = "info") { hint.textContent = text; hint.dataset.type = type; }
    function setAvatar(user) {
      const url = user?.user_metadata?.avatar_url || "";
      avatar.replaceChildren();
      if (url) {
        const image = document.createElement("img");
        image.src = url; image.alt = "Foto de perfil";
        image.onerror = () => { avatar.textContent = (savedUsername[0] || "N").toUpperCase(); };
        avatar.append(image);
      } else avatar.textContent = (savedUsername[0] || "N").toUpperCase();
    }
    function fill(user) {
      savedUsername = auth.getUsername(user);
      setAvatar(user);
      title.textContent = savedUsername;
      email.textContent = user.email || "Cuenta de Cataloguito";
      email.dataset.fullEmail = user.email || "Cuenta de Cataloguito";
      email.textContent = "••••••••••••••••";
      provider.textContent = auth.providerLabel(user);
      input.value = savedUsername;
      save.disabled = true;
    }
    if (unsubscribeUser) unsubscribeUser();
    unsubscribeUser = auth.onUser(fill);
    const emailToggle = document.getElementById("toggleEmail");
    emailToggle?.addEventListener("click", () => {
      const visible = emailToggle.getAttribute("aria-pressed") !== "true";
      email.textContent = visible ? (email.dataset.fullEmail || "") : "••••••••••••••••";
      emailToggle.setAttribute("aria-pressed", String(visible));
      emailToggle.setAttribute("aria-label", visible ? "Ocultar correo" : "Mostrar correo");
    });
    input.addEventListener("input", () => {
      save.disabled = input.value.trim() === savedUsername;
      setHint(defaultHint);
    });
    form.addEventListener("submit", async event => {
      event.preventDefault();
      const value = input.value.trim();
      if (value === savedUsername) return;
      const problem = auth.validateUsername(value);
      if (problem) { setHint(problem, "error"); return; }
      save.disabled = true; input.disabled = true;
      try {
        await auth.updateUsername(value);
        setHint("Username actualizado.", "success");
        toast("Username actualizado.");
      } catch (error) {
        setHint(error?.message || "No se pudo guardar el username.", "error");
        save.disabled = false;
      } finally { input.disabled = false; }
    });
    avatarChoose.addEventListener("click", () => avatarFile.click());
    avatarFile.addEventListener("change", async () => {
      const file = avatarFile.files?.[0];
      if (!file) return;
      avatarChoose.disabled = true;
      avatarFeedback.textContent = "Subiendo foto…";
      avatarFeedback.dataset.type = "info";
      try {
        const user = await auth.updateAvatar(file);
        fill(user);
        avatarFeedback.textContent = "Foto de perfil actualizada.";
        avatarFeedback.dataset.type = "success";
      } catch (error) {
        avatarFeedback.textContent = error?.message || "No se pudo actualizar la foto.";
        avatarFeedback.dataset.type = "error";
      } finally { avatarChoose.disabled = false; avatarFile.value = ""; }
    });
    signOutButton.addEventListener("click", async () => {
      signOutButton.disabled = true;
      const { error } = await auth.signOut();
      if (error) { signOutButton.disabled = false; toast("No se pudo cerrar la sesión."); }
    });
  }
  window.addEventListener("nameless:pagechange", initProfilePage);
  initProfilePage();
})();
