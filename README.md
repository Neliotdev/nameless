# Nameless — proyecto modular

Sitio estático: abrilo desde un servidor (hosting, Live Server, etc.), no con doble clic.

## Estructura
```
index.html  library.html  wishlist.html  friends.html  profile.html  settings.html
css/  styles.css (sin cambios) · auth.css (+ username y Discord) · navigation.css (nuevo)
js/   config.js    claves de Supabase (un solo lugar)
      core.js      datos guardados, utilidades, avisos y tema (todas las páginas)
      layout.js    barra lateral, barra superior, asistente y pantalla de acceso
      catalog.js   tarjetas, listas y estadísticas
      wizard.js    buscador y asistente para añadir/editar juegos
      auth.js      sesión, registro, Discord y username
      profile.js   solo en profile.html
      settings.js  solo en settings.html
```

## Agregar una página nueva
1. Copiá un HTML existente, cambiá `<body data-page="...">`, el `<title>` y el contenido de `<section class="page active">`.
2. Sumala a la lista `PAGES` de `js/layout.js` (aparece sola en el menú).

## Configuración en Supabase
- **Discord:** Authentication → Providers → Discord (Client ID y Secret de la app de Discord).
  En Discord Developer Portal, agregá como Redirect URI: `https://acttrendpzwvpkmesmcg.supabase.co/auth/v1/callback`.
- **URL permitidas:** Authentication → URL Configuration → Redirect URLs: agregá tu sitio con comodín (`https://tu-sitio.com/**`),
  porque después de entrar vuelve a la misma página donde estabas.
- **Username:** se guarda en los datos de la cuenta (`user_metadata.username`). No hace falta configurar nada.
