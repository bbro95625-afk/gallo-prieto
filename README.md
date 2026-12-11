# Gallo Prieto

Sitio web responsive para Gallo Prieto, en Avenida Duarte #259, Navarrete, Santiago, República Dominicana.

## Vista previa local

1. Instala las dependencias con `npm install`.
2. Inicia el sitio con `npm start`.
3. Abre `http://localhost:3000`.

La vista local permite probar las secciones públicas, los filtros del menú, la galería ampliable, el formulario de contacto por WhatsApp y las interacciones de reseñas en modo de prueba.

## Contenido del menú

El catálogo y sus categorías se administran en `data/menu.json`. Cada producto acepta:

- `category`: categoría del producto.
- `name`: nombre.
- `description`: descripción.
- `price`: precio en RD$ o `null` mientras no esté confirmado.
- `image`: URL de imagen.
- `imageNote`: aviso que identifica las imágenes ilustrativas.

No se deben publicar precios, descripciones, fotografías del restaurante ni programación de eventos hasta contar con datos confirmados. Las fotografías de muestra están identificadas como ilustrativas.

## Supabase y funciones administrativas

1. En el SQL Editor del proyecto Supabase, ejecuta `supabase/schema.sql`.
2. Crea el usuario administrador desde Authentication > Users.
3. Copia el UUID de esa cuenta y autorízala ejecutando en SQL Editor:

   ```sql
   insert into public.admin_users (user_id)
   values ('UUID-DE-LA-CUENTA-AUTORIZADA');
   ```

4. Despliega la función de recepción de reseñas con Supabase CLI:

   `supabase functions deploy submit-review`

5. En la configuración de secretos de Edge Functions, añade `REVIEW_RATE_LIMIT_SALT` con un valor aleatorio privado. Supabase proporciona `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` a la función; nunca los copies al frontend.
6. El sitio usa la URL y la clave pública `anon/publishable` en `public/supabase-config.js`. Esa clave es pública por diseño; el acceso real lo limitan las políticas RLS de `schema.sql`.
7. Abre el botón **Administración** en la navegación del sitio (o `http://localhost:3000/admin.html`) e inicia sesión con la cuenta autorizada.

El panel permite crear, editar y eliminar productos, artistas, eventos y fotografías; cambiar la publicación de imágenes; y aprobar o rechazar opiniones. Las opiniones nuevas quedan pendientes de moderación. La función `submit-review` valida campos, evita duplicados exactos y limita envíos por IP con una huella hash.

## Estado de funciones

- Dirección, teléfono, correo y horario aparecen en el sitio; el estado abierto/cerrado se calcula para la zona horaria de Santo Domingo usando el horario oficial del perfil: todos los días, 3:30 p. m.–2:00 a. m.
- Los perfiles oficiales enlazados son Instagram `@galloprietord` y Facebook `asaderogalloprieto`.
- La página no muestra calificaciones externas sin un enlace a su fuente.
- Si Supabase todavía no tiene sus tablas creadas, las opiniones solo se guardan en el navegador cuando se usa `localhost`; no se publican ni se envían a Gallo Prieto.
- El formulario de contacto prepara un mensaje en WhatsApp.
- La cartelera queda vacía hasta recibir artistas y fechas oficiales.
- El panel requiere iniciar sesión con una cuenta autorizada en `public.admin_users`.
- La función segura `submit-review` está desplegada y su secreto de límite de envíos se guarda en Supabase, nunca en el frontend.

## Estructura

- `public/`: interfaz, estilos y JavaScript del sitio.
- `public/admin.html`: panel privado de administración.
- `docs/`: copia estática publicada por GitHub Pages; mantenerla sincronizada con `public/` y `data/menu.json`.
- `data/menu.json`: catálogo editable de productos.
- `src/`: rutas y controlador Express.
- `server.js`: servidor de desarrollo local.
- `supabase/schema.sql`: tablas, índices, almacenamiento y políticas RLS.
- `supabase/functions/submit-review/`: función segura para recibir opiniones.

## Sitio público

La página está publicada en [GitHub Pages](https://bbro95625-afk.github.io/gallo-prieto/), configurado para publicar `docs/`. Esta carpeta contiene la versión estática del frontend; Express solo se ejecuta en local. El menú estático de respaldo se encuentra en `docs/data/menu.json`.
