# tuvehiculoGT — MVP inicial

Aplicación base multiplataforma para iOS, Android, tablets y web de desarrollo usando Expo + React Native + TypeScript. El backend previsto es Supabase/PostgreSQL. El diseño usa azul, blanco y gris, con el lema **Compra, vende, importa**.

## Incluido en esta entrega

- Inicio adaptable con accesos a Comprar, Vender, Importar y Subastas.
- Catálogo de demostración con búsqueda, filtros y detalle de vehículos.
- Formulario inicial de publicación con validación local (todavía no guarda en servidor).
- Pantalla de subastas planificada, desactivada para pujas reales.
- Pantalla informativa de cuenta/configuración.
- `supabase/schema.sql`: modelo inicial para perfiles, empresas, inventario, imágenes, consultas, eventos/lotes/participantes/reglas/pujas/resultados de subastas y comisiones.
- Interruptor `auctions_enabled=false` y políticas de seguridad iniciales para no permitir pujas desde el cliente.

**Importante:** los vehículos y precios de la aplicación son ficticios para pruebas. Esta entrega es un scaffold funcional de interfaz, no una aplicación lista para producción. Aún falta conectar el formulario de publicación a Supabase, implementar autenticación real, almacenamiento de imágenes, pruebas, funciones transaccionales de puja, notificaciones y despliegue/publicación en tiendas.

## Requisitos

- Node.js LTS instalado en tu Mac.
- Una cuenta de Expo para compilar/distribuir si lo deseas.
- Proyecto Supabase (se puede crear después para probar primero la interfaz).

## Ejecutar localmente

1. Descarga y descomprime este ZIP.
2. Abre Terminal y entra a la carpeta `tuvehiculoGT`.
3. Instala dependencias:

   ```bash
   npm install
   ```

4. Inicia el servidor de desarrollo:

   ```bash
   npx expo start
   ```

5. Para probar en un celular, instala **Expo Go** en el dispositivo y escanea el QR. Para iOS, puedes usar un iPhone físico o simulador de Xcode; para Android, Android Studio/emulador. Expo Go tiene limitaciones frente a una compilación de producción.

## Configurar Supabase

1. Crea un proyecto en Supabase.
2. En el SQL Editor, revisa y ejecuta `supabase/schema.sql` en un proyecto nuevo.
3. Copia `.env.example` a `.env`.
4. Rellena `EXPO_PUBLIC_SUPABASE_URL` y `EXPO_PUBLIC_SUPABASE_ANON_KEY` con la URL y clave pública (anon/publishable) del proyecto.
5. Reinicia Expo después de modificar `.env`.

Nunca incluyas la clave `service_role` en la app móvil ni en el navegador. Antes de producción, revisa las políticas RLS con casos de prueba y define las políticas operativas definitivas.

## Arquitectura de subastas

El esquema reserva las entidades necesarias desde el comienzo. El interruptor global `auctions_enabled` inicia en `false`; las pujas no tienen permisos directos de escritura desde el cliente. Antes de aceptar ofertas reales deben desarrollarse funciones seguras de servidor/RPC transaccionales que validen estado del lote, horario, participante autorizado, incremento mínimo, idempotencia, cierre y adjudicación. No habilitar subastas únicamente cambiando el interruptor.

## Próximos hitos de desarrollo

1. Autenticación real (registro, inicio de sesión, recuperación de contraseña).
2. Conectar catálogo a Supabase y crear buckets privados/públicos con reglas de imágenes.
3. Publicación persistente y flujo de aprobación administrativa.
4. Contactos/consultas y permisos por rol.
5. Panel administrativo y pruebas en iOS/Android/tablet.
6. Subastas transaccionales y acuerdos comerciales a mediano plazo.
7. Portal web de producción en Next.js conectado al mismo backend.
