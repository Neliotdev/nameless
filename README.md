# Nameless — versión con catálogo rediseñado

## Publicar en GitHub Pages

1. Descomprimí el ZIP.
2. Subí todo el contenido de la carpeta `nameless/` a la raíz del repositorio.
3. Aceptá reemplazar `index.html`, `css/` y `js/`.
4. Conservá la configuración de GitHub Pages y de Supabase.
5. No borres los datos del navegador: biblioteca y deseados siguen en `localStorage`.

La app ahora mantiene un único documento y cambia de vista con el router SPA. La wishlist vive dentro de Biblioteca, en la pestaña **Deseados**. La URL se actualiza con `?page=library&view=wishlist`, por lo que atrás/adelante recuperan la vista anterior.

## SteamGridDB (carátulas y fondos)

El frontend consulta la función segura `game-artwork` de Supabase. La clave de SteamGridDB nunca se expone en el navegador.

Se incluye el código en `supabase/functions/game-artwork/index.ts`. Para habilitar la obtención de arte:

1. En Supabase, verificá que exista el secreto `STEAMGRIDDB_API_KEY` con tu API key de SteamGridDB.
2. Desplegá la función `game-artwork` en el mismo proyecto de Supabase. Con Supabase CLI, desde esta carpeta:

   ```bash
   supabase functions deploy game-artwork --project-ref acttrendpzwvpkmesmcg
   ```

3. La función busca carátulas (`grids`) y fondos panorámicos (`heroes`). El código cliente usa esas imágenes para la previsualización, la personalización y el fondo ambiental de las tarjetas.

Si preferís hacerlo desde el panel web, abrí **Edge Functions**, creá una función llamada `game-artwork`, pegá el contenido de `supabase/functions/game-artwork/index.ts` y desplegala. La función debe exigir sesión JWT (verificación JWT activada).

Si ya habías guardado la API key con otro nombre, renombrá el secreto a `STEAMGRIDDB_API_KEY` o cambiá ese nombre en la función antes de desplegarla.

## Iconos PNG

Los espacios de iconos ya están preparados. Colocá los PNG indicados en `assets/icons/README.txt`; si un archivo existe, reemplaza automáticamente el glifo provisional.

## Datos existentes

No se limpia ni se filtra `nameless-library`, `nameless-wishlist` ni `nameless-activities`. La nueva lógica elimina el antiguo indicador «quiero platinar» de la interfaz, pero mantiene `platinumDone` para los juegos ya platinados.
