// ==========================================
// NAMELESS — Mi perfil (solo en profile.html)
// Muestra los datos de la cuenta, permite cambiar el username y cerrar sesión.
// ==========================================

(() => {
  const auth = window.NamelessAuth;
  if (!auth) return;

  const avatar = document.getElementById("accountAvatar");
  const title = document.getElementById("accountTitle");
  const email = document.getElementById("accountEmail");
  const provider = document.getElementById("accountProvider");
  const form = document.getElementById("usernameForm");
  const input = document.getElementById("usernameInput");
  const save = document.getElementById("usernameSave");
  const hint = document.getElementById("usernameFeedback");
  const signOutButton = document.getElementById("profileSignOut");

  const DEFAULT_HINT = "De 3 a 20 caracteres: letras, números, puntos, guiones y guiones bajos.";
  let savedUsername = "";

  function setHint(text, type = "info") {
    hint.textContent = text;
    hint.dataset.type = type;
  }

  function fill(user) {
    savedUsername = auth.getUsername(user);
    avatar.textContent = (savedUsername[0] || "N").toUpperCase();
    title.textContent = savedUsername;
    email.textContent = user.email || "Cuenta de Nameless";
    provider.textContent = auth.providerLabel(user);
    input.value = savedUsername;
    save.disabled = true;
  }

  auth.onUser(fill);

  input.addEventListener("input", () => {
    save.disabled = input.value.trim() === savedUsername;
    setHint(DEFAULT_HINT);
  });

  form.addEventListener("submit", async event => {
    event.preventDefault();

    const value = input.value.trim();
    if (value === savedUsername) return;

    const problem = auth.validateUsername(value);
    if (problem) {
      setHint(problem, "error");
      return;
    }

    save.disabled = true;
    input.disabled = true;

    try {
      await auth.updateUsername(value); // actualiza también el nombre de la barra lateral
      setHint("Username actualizado.", "success");
      toast("Username actualizado.");
    } catch (error) {
      setHint(error?.message || "No se pudo guardar el username.", "error");
      save.disabled = false;
    } finally {
      input.disabled = false;
    }
  });

  signOutButton.addEventListener("click", async () => {
    signOutButton.disabled = true;
    const { error } = await auth.signOut();
    if (error) {
      signOutButton.disabled = false;
      toast("No se pudo cerrar la sesión.");
    }
  });
})();
