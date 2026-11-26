# Carta QR

Un **QR único y permanente** por restaurante. El QR apunta siempre a la misma URL (`/m/<enlace>`);
lo único que cambia es la carta que el admin sube cada día.

- Lunes: el admin sube la foto de la carta → el cliente escanea y ve la carta del lunes.
- Martes: sube otra foto → el **mismo QR** muestra la carta del martes.
- Se pueden programar cartas para días futuros. Si un día no se sube nada, se muestra la última carta publicada.
- Una carta puede tener varias imágenes (páginas). Las imágenes se comprimen en el navegador antes de subirlas.

## Rutas

| Ruta | Para qué |
|---|---|
| `/` | Presentación |
| `/admin` | Panel: login, QR (descargar / imprimir), subir carta, historial |
| `/m/<enlace>` | Lo que ve el cliente al escanear (carta del día) |

## Probar sin configurar nada (modo demo)

```bash
cd carta-qr
npm install
npm run dev
```

Entra a `http://localhost:3000/admin` con usuario `demo` y contraseña `123456`.
En modo demo todo se guarda en `localStorage` del navegador (solo sirve para probar en el mismo equipo).

## Producción (Supabase + Vercel)

1. Crea un proyecto en Supabase y ejecuta completo `database.sql` en el SQL Editor
   (crea tablas, RLS y el bucket público `cartas`).
2. Crea `.env.local` con:
   ```
   NEXT_PUBLIC_SUPABASE_URL=https://TU_PROYECTO.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=TU_SUPABASE_ANON_KEY
   ```
3. En Vercel importa el repo, pon **Root Directory = `carta-qr`** y agrega esas dos variables.
4. Crea el usuario del restaurante en el SQL Editor (no hay registro público ni correos):
   ```sql
   select private.crear_usuario('karina', '123456');
   -- cambiar contraseña:
   select private.cambiar_clave('karina', 'otraClave');
   ```
   Luego esa persona entra a `/admin` con su usuario y contraseña, registra el restaurante y elige el enlace.
5. Descarga o imprime el QR **una vez** y ponlo en las mesas.

> Genera e imprime el QR desde el dominio definitivo (el de producción): el QR contiene la URL
> del sitio donde lo generaste. El enlace (`slug`) queda bloqueado en la base de datos para que
> el QR impreso nunca deje de funcionar.

## Datos

- `restaurants`: un restaurante por usuario (`owner_id`), `slug` único e inmutable.
- `menus`: una carta por restaurante y fecha (`menu_date`), con `images` (URLs públicas) y `note`.
- Lectura pública; escritura solo del dueño (RLS). Imágenes en Storage bajo `<restaurant_id>/<fecha>/`.
