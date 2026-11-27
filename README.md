# Nameless — versión multipágina reparada

Esta versión parte del ZIP modular recibido y conserva sus archivos completos de estilos, catálogo, asistente y autenticación. Cada sección principal es un HTML independiente, por lo que la navegación usa el historial normal del navegador (atrás/adelante).

## Estructura

```text
index.html
library.html
wishlist.html
friends.html
profile.html
settings.html
css/
  styles.css
  auth.css
  navigation.css
js/
  config.js
  core.js
  layout.js
  catalog.js
  wizard.js
  auth.js
  profile.js
  settings.js
```

## Instalación en GitHub Pages

1. Subí el contenido completo de este ZIP a la raíz del repositorio.
2. Reemplazá los archivos existentes cuando GitHub lo solicite.
3. No mezcles esta versión con los antiguos `app.js`, `auth.js` o `auth.css` ubicados en la raíz.
4. GitHub Pages debe publicar desde `main` y `/(root)`.

## Datos del catálogo

Biblioteca, wishlist y actividad continúan en `localStorage` del navegador, igual que en la versión base. El código de esta versión no filtra IDs ni elimina juegos durante la carga o al volver con atrás/adelante. Los datos locales no se sincronizan entre dispositivos.

## Cuenta y Discord

La sesión y el username se gestionan con Supabase Auth. El username se guarda en `user_metadata.username` y es el único dato de cuenta mostrado en la esquina de la barra lateral. El correo se muestra únicamente dentro de la página de perfil.

Para Discord, mantené habilitado el proveedor en Supabase y configurá el callback de Discord como:
`https://acttrendpzwvpkmesmcg.supabase.co/auth/v1/callback`

En Supabase → Authentication → URL Configuration, permití la URL del sitio de GitHub Pages, incluyendo las rutas de las páginas. El retorno OAuth se dirige a la página desde la que se inició el acceso.

## Configuración

La URL y la publishable key están en `js/config.js`. La publishable key puede estar en el frontend; nunca agregues una secret/service-role key al repositorio.
