# Nameless — SPA

Esta versión usa un único documento persistente (`index.html`). El router carga solo el fragmento de cada sección desde `pages/`, actualiza la URL con `?page=...` y usa el historial del navegador. No se recarga el shell ni se vuelven a ejecutar Supabase/auth en cada cambio de sección.

## Estructura

- `index.html`: shell persistente, sidebar, topbar, modal y autenticación.
- `pages/`: contenido HTML de Inicio, Biblioteca, Wishlist, Amigos, Perfil y Configuración.
- `css/`: estilos completos incluidos.
- `js/`: catálogo, asistente, autenticación, perfil, configuración y router.

## URLs

- `/?page=home`
- `/?page=library`
- `/?page=wishlist`
- `/?page=profile`
- `/?page=library&filter=completed&sort=rating`

## Instalación

Subí todo el contenido de la carpeta `nameless` a la raíz del repositorio GitHub Pages, reemplazando los archivos anteriores. Eliminá los HTML viejos `library.html`, `wishlist.html`, `friends.html`, `profile.html`, `settings.html`; ahora sus vistas viven en `pages/`. Conservá el repositorio y su configuración de Pages.

## Datos y servicios

La biblioteca y wishlist continúan en `localStorage`, como en la base. Supabase Auth y la publishable key permanecen en `js/config.js`. Nunca agregues una service-role/secret key al frontend.
