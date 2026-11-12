# tuvehiculoGT — MVP (v0.1.1)

Aplicación multiplataforma para iOS, Android, tabletas y web con Expo + React Native + TypeScript. El backend es Supabase (Auth, PostgreSQL y Storage). El diseño usa azul, blanco y gris, con el lema **Compra, vende, importa**.

## Qué hace hoy

- **Cuenta:** registro, inicio y cierre de sesión con correo y contraseña. Sin sesión, toda ruta redirige a `/cuenta`.
- **Inicio:** accesos a Comprar, Vender, Importar y Subastas, y las tres publicaciones más recientes como destacados.
- **Catálogo:** vehículos publicados con fotografía principal, búsqueda por marca, modelo o año y filtros Todos, Venta inmediata y En importación. «Importar» abre el catálogo con el filtro En importación.
- **Detalle:** galería, datos y estado. El propietario puede editar el vehículo y cambiar su estado: publicar, pausar o marcar como vendido.
- **Publicar:** formulario con validación y hasta 6 fotografías, comprimidas en el dispositivo (1,600 px de ancho, 4.5 MB como máximo) y subidas al bucket `vehicle-images`. El vehículo se guarda como borrador.
- **Mis vehículos:** lista de publicaciones propias con su estado, dentro de la cuenta.
- **Subastas:** pantalla informativa. El esquema está modelado y el interruptor `auctions_enabled` está en `false`.

## Qué falta

Recuperación de contraseña, contacto real con el vendedor, aprobación administrativa de publicaciones, panel administrativo, paginación del catálogo, pruebas automatizadas, íconos y pantalla de inicio, términos de uso y política de privacidad, y las funciones transaccionales de subastas. Ver `docs/ROADMAP.md`.

## Requisitos

- Node.js LTS.
- Un proyecto Supabase.
- Una cuenta de Expo para compilar y distribuir.

## Ejecutar localmente

```bash
npm install
npx expo start
```

Para probar en un teléfono, instala **Expo Go** y escanea el QR. `npm run typecheck` verifica los tipos.

## Configurar Supabase

1. Crea un proyecto en Supabase.
2. En el SQL Editor, ejecuta `supabase/schema.sql` en un proyecto **nuevo**. Crea las tablas, las políticas RLS y el bucket `vehicle-images`.
3. Copia `.env.example` a `.env` y rellena `EXPO_PUBLIC_SUPABASE_URL` y `EXPO_PUBLIC_SUPABASE_ANON_KEY` con la URL y la clave pública (anon) del proyecto.
4. Reinicia Expo después de modificar `.env`.

Nunca incluyas la clave `service_role` en la aplicación ni compartas el archivo `.env`. Si el proyecto Supabase ya tiene tablas, compara su esquema con `schema.sql` antes de ejecutar nada.

## Estados de una publicación

| Estado | Código | Visible en el catálogo |
| --- | --- | --- |
| Borrador | `draft` | No |
| Publicado | `published` | Sí |
| Pausado | `paused` | No |
| Vendido | `sold` | No |

Hoy el propietario publica por sí mismo. La aprobación por un administrador está en la hoja de ruta.

## Subastas

El interruptor global `auctions_enabled` inicia en `false` y las pujas no tienen permisos de escritura desde el cliente. Antes de aceptar ofertas reales deben desarrollarse funciones RPC transaccionales que validen estado del lote, horario, participante autorizado, incremento mínimo, idempotencia, cierre y adjudicación. No habilitar subastas únicamente cambiando el interruptor.
