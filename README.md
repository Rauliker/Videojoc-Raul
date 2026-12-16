# Number Clash.io

Juego web competitivo en tiempo real para dos personas. Se puede jugar en modo
demostración sin configurar un servidor o en línea usando Supabase.

## Tecnologías

- JavaScript Vanilla y Vite; no se utiliza el SDK de Supabase.
- Supabase Auth REST, PostgREST y Realtime WebSocket.
- Vitest y cobertura V8.
- Vercel para el alojamiento y GitHub Actions para CI/CD.

## Arquitectura

El código está organizado por responsabilidad:

```text
src/
  domain/game.js                  Reglas puras del juego
  infrastructure/supabase/       Adaptador REST y WebSocket de Supabase
  presentation/                   Plantillas y diálogo de confirmación
  main.js                         Composición de la aplicación y navegación
supabase/schema.sql               Esquema y políticas de la base de datos
```

El dominio no depende de la interfaz ni del servidor. La infraestructura expone
operaciones de Supabase sin SDK, y las vistas reciben datos y generan HTML; el
punto de entrada conecta esas capas y coordina las acciones del juego.

## Reglas del juego

- El tablero tiene 8 × 8 casillas. Cada casilla tiene identificador, valor de
  1 a 5 y propietario (vacía, jugador azul o jugador rojo).
- Los jugadores empiezan en esquinas opuestas y juegan simultáneamente durante
  60 segundos.
- Se puede capturar una casilla vacía si comparte un lado con una casilla propia.
  Las diagonales no cuentan.
- La puntuación suma el valor de la casilla; capturar junto a dos o más casillas
  propias concede 2 puntos adicionales.
- Al terminar el tiempo gana quien tenga más puntos; con la misma puntuación hay
  empate. Abandonar finaliza la partida.
- En modo demostración el rival local selecciona una casilla legal para que se
  pueda probar el flujo sin una segunda conexión.

Las reglas implementadas en el navegador sirven para el prototipo, pero no son
una autoridad segura: el estado y los movimientos se envían desde el cliente.
Para una competición real, valida los movimientos y la puntuación en un backend
de confianza antes de persistirlos.

## Base de datos y estado de partida

Ejecuta [`supabase/schema.sql`](./supabase/schema.sql) en el SQL Editor del
proyecto Supabase. La tabla `public.matches` guarda una fila por sala:

- `id`, `created_at` y `host_name` identifican la sala.
- `player1_id` y `player2_id` identifican a los participantes.
- `status` limita el ciclo de vida a `waiting`, `playing` y `finished`.
- `state` es JSONB con el estado serializado de la partida: el tablero (64
  objetos `{ id, value, owner }`), puntuaciones, nombres, marcas de tiempo,
  versión y motivo de finalización.
- `finished_at`, `finish_reason` y `left_player` permiten consultar el historial
  sin reconstruir el resultado desde eventos.

El tablero se envía como parte del campo JSONB `state`; la aplicación genera un
nuevo arreglo al capturar una casilla y persiste el nuevo estado. Las consultas
de unión y finalización filtran también por el estado esperado para evitar que
dos clientes reclamen o finalicen la misma sala a la vez. Realtime notifica los
cambios de la tabla y los mensajes de la partida; `version` permite ignorar
estados entrantes antiguos. Esto no es un bloqueo transaccional de jugadas: una
validación autoritativa del servidor sigue siendo necesaria para evitar
actualizaciones concurrentes incompatibles.

**Seguridad:** las políticas RLS incluidas son abiertas para facilitar una
demostración de clase; permiten leer y modificar partidas sin validar al jugador.
No uses estas políticas en producción sin restringir permisos y validar las
transiciones del juego. La clave `anon` es pública por diseño y nunca se debe
incluir una clave `service_role` en el frontend.

## Configuración local

Requisitos: Node.js 20 o posterior y npm.

```bash
npm ci
```

Copia `.env.example` a `.env` y completa:

```dotenv
VITE_SUPABASE_URL=https://<proyecto>.supabase.co
VITE_SUPABASE_ANON_KEY=<clave-anon-publica>
```

Sin estas variables la aplicación ofrece el modo de demostración. Comandos:

```bash
npm run dev
npm test
npm run coverage
npm run build
npm run preview
```

La lógica del juego y el adaptador de comunicación con Supabase deben mantener
el 100 % de cobertura en sentencias, ramas, funciones y líneas. Vitest aplica
estos umbrales y genera el informe HTML en `coverage/`; la interfaz no forma
parte del objetivo de cobertura.

## CI/CD y Vercel

El flujo de GitHub Actions ejecuta `npm ci`, cobertura y compilación en cada PR
hacia `main` y en cada push a `main`. El flujo de despliegue solo se ejecuta tras
un CI exitoso para un push a `main`, y vuelve a comprobar cobertura y compilación
antes de publicar.

Configura en GitHub los secretos `VERCEL_TOKEN`, `VERCEL_ORG_ID` y
`VERCEL_PROJECT_ID`. Añade `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` como
variables de entorno del proyecto Vercel. Usa este flujo como publicador de
producción y desactiva despliegues automáticos de producción en la integración
Git de Vercel para que no haya una ruta que evite la comprobación de CI.

## Pruebas

- `src/domain/game.test.js` comprueba creación del tablero, vecindades,
  movimientos válidos, puntuación, ganador y temporizador.
- `src/infrastructure/supabase/supabase.test.js` comprueba Auth REST,
  persistencia de salas, errores HTTP, reclamación condicional, WebSocket,
  presencia, reconexión y cierre.
- La interfaz no requiere tests según los requisitos del proyecto.

Para obtener capturas de la ejecución y del informe de cobertura, ejecuta
`npm test` y `npm run coverage` localmente.
