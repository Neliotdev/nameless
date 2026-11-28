# Nameless — versión con catálogo rediseñado

## Publicar en GitHub Pages

1. Descomprimí el ZIP.
2. Subí todo el contenido de la carpeta `nameless/` a la raíz del repositorio.
3. Aceptá reemplazar `index.html`, `css/` y `js/`.
4. Conservá la configuración de GitHub Pages y de Supabase.
5. No borres los datos del navegador antes de comprobar que la sincronización quedó activa.

## Sincronización entre dispositivos (obligatorio)

En Supabase abrí **SQL Editor**, pegá y ejecutá este bloque. Crea la tabla privada que guarda una colección por usuario y activa Row Level Security:

```sql
create table if not exists public.user_catalogs (
  user_id uuid primary key references auth.users(id) on delete cascade,
  library jsonb not null default '[]'::jsonb,
  wishlist jsonb not null default '[]'::jsonb,
  activities jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.user_catalogs enable row level security;

drop policy if exists "Users can read their own catalog" on public.user_catalogs;
create policy "Users can read their own catalog"
on public.user_catalogs for select to authenticated
using (auth.uid() = user_id);

drop policy if exists "Users can insert their own catalog" on public.user_catalogs;
create policy "Users can insert their own catalog"
on public.user_catalogs for insert to authenticated
with check (auth.uid() = user_id);

drop policy if exists "Users can update their own catalog" on public.user_catalogs;
create policy "Users can update their own catalog"
on public.user_catalogs for update to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);
```

La primera cuenta/dispositivo que inicie sesión y todavía no tenga fila en la nube sube su colección local. Los demás dispositivos descargan esa copia al iniciar sesión. Después, cada cambio se guarda automáticamente en la nube. La copia remota pasa a ser la versión compartida; evitá editar la misma colección simultáneamente en dos dispositivos sin conexión.


La app ahora mantiene un único documento y cambia de vista con el router SPA. La biblioteca, los deseados y la actividad se sincronizan por cuenta mediante la tabla `user_catalogs` de Supabase. La wishlist vive dentro de Biblioteca, en la pestaña **Deseados**. La URL se actualiza con `?page=library&view=wishlist`, por lo que atrás/adelante recuperan la vista anterior.

## SteamGridDB (carátulas y fondos)

El buscador utiliza los campos `cover`, `background`, `covers` y `backgrounds` que devuelve la función `search-games` (RAWG + SteamGridDB). Si a un resultado le falta alguna imagen, el frontend consulta la función segura `game-artwork` de respaldo. La clave de SteamGridDB nunca se expone en el navegador.

Se incluye el código en `supabase/functions/game-artwork/index.ts`. Para habilitar la obtención de arte:

1. En Supabase, verificá que exista el secreto `STEAMGRIDDB_API_KEY` con tu API key de SteamGridDB.
2. Desplegá la función `game-artwork` en el mismo proyecto de Supabase. Con Supabase CLI, desde esta carpeta:

   ```bash
   supabase functions deploy game-artwork --project-ref acttrendpzwvpkmesmcg
   ```

3. La función de respaldo busca carátulas verticales (`grids`, 600×900) y fondos panorámicos (`heroes`). La previsualización, la personalización y el fondo ambiental reutilizan el arte devuelto por Supabase.

Si preferís hacerlo desde el panel web, abrí **Edge Functions**, creá una función llamada `game-artwork`, pegá el contenido de `supabase/functions/game-artwork/index.ts` y desplegala. La función debe exigir sesión JWT (verificación JWT activada).

Si ya habías guardado la API key con otro nombre, renombrá el secreto a `STEAMGRIDDB_API_KEY` o cambiá ese nombre en la función antes de desplegarla.

## Iconos

La interfaz utiliza iconos SVG integrados en el código. No hace falta cargar PNGs ni mantener una carpeta de iconos.

## Datos existentes

No se limpia ni se filtra `nameless-library`, `nameless-wishlist` ni `nameless-activities`. La nueva lógica elimina el antiguo indicador «quiero platinar» de la interfaz, pero mantiene `platinumDone` para los juegos ya platinados.


## Fotos de perfil (Supabase Storage)

La foto de perfil se guarda en un bucket público de Supabase Storage llamado `avatars`. El error `bucket not found` significa que el bucket todavía no existe en el proyecto. En **SQL Editor**, ejecutá primero esto para crearlo como público:

```sql
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do update set public = true;
```

Después ejecutá estas políticas en SQL Editor (permiten leer fotos públicamente y que cada usuario gestione solamente su propia carpeta):

```sql
create policy "Users can upload their own avatar"
on storage.objects for insert to authenticated
with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "Users can update their own avatar"
on storage.objects for update to authenticated
using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "Public avatar reads"
on storage.objects for select to public
using (bucket_id = 'avatars');
```

El perfil permite JPG, PNG y WebP de hasta 5 MB. No compartas claves privadas de Supabase en el frontend.
