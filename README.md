# Number Clash.io

Juego web competitivo en tiempo real para dos personas. Antes de crear una
partida se puede elegir su nombre, privacidad y reglas. Se puede jugar en modo
demostración sin configurar un servidor o en línea usando Supabase.
La interfaz está disponible en valenciano, español e inglés mediante el selector
de idioma del encabezado.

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
  application/                    Casos de uso y puertos de la aplicación
  infrastructure/supabase/       Adaptador REST y WebSocket de Supabase
  presentation/                   Plantillas y diálogos de configuración
  main.js                         Composición e inyección de dependencias
supabase/schema.sql               Esquema y políticas de la base de datos
```

El dominio contiene únicamente reglas puras y no depende de la interfaz ni del
servidor. Los casos de uso de `application/` coordinan el dominio mediante
puertos sin conocer implementaciones concretas. La infraestructura expone las
operaciones de Supabase mediante `fetch` y WebSocket sin SDK. Las vistas reciben
datos y generan HTML, mientras `main.js` conecta la aplicación con sus adaptadores.
La página principal incluye un ranking de los diez primeros jugadores, calculado
por victorias y desempate por puntos entre las 500 partidas públicas finalizadas
más recientes, además de la lista de salas que esperan rival.

## Reglas y opciones

- El tablero predeterminado tiene 8 × 8 casillas; el creador puede elegir un
  lado de 4 a 12. Cada casilla tiene un valor de 1 a 5 y un propietario.
- El modo predeterminado es simultáneo, con un minuto de duración y hasta 20
  jugadas por persona. Se puede configurar entre 60 y 600 segundos y limitar
  cada jugador a entre 1 y 64 jugadas; en este modo la partida termina cuando
  ambos alcanzan su límite, se completa el tablero o se agota el tiempo.
- En el modo por turnos empieza el anfitrión. Una jugada válida consume un turno
  y alterna al rival; si vence el reloj individual (5–120 segundos, predeterminado
  15), el turno pasa sin capturar. La partida termina al completar el tablero,
  por tiempo global o al alcanzar el máximo opcional de 2–128 turnos individuales
  (predeterminado 64). Durante la partida se muestran a la vez el tiempo global
  restante y el tiempo del turno actual.
- Las sesiones guardadas se verifican con Supabase Auth al iniciar la aplicación,
  al volver a la pestaña y periódicamente. Si Auth rechaza el token o ha caducado,
  se cierra la sesión local; los errores temporales de red no la invalidan.
- Se puede capturar una casilla vacía si comparte un lado con una casilla propia.
  Las diagonales no cuentan.
- La puntuación suma el valor de la casilla; capturar junto a dos o más casillas
  propias concede 2 puntos adicionales.
- En cualquier final gana quien tenga más puntos; con la misma puntuación hay
  empate. Abandonar también finaliza la partida.
- En modo demostración el rival local selecciona una casilla legal para que se
  pueda probar el flujo sin una segunda conexión.

Las reglas implementadas en el navegador sirven para el prototipo, pero no son
una autoridad segura: el estado y los movimientos se envían desde el cliente.
Para una competición real, valida los movimientos y la puntuación en un backend
de confianza antes de persistirlos.

## Base de datos y estado de partida

Ejecuta [`supabase/schema.sql`](./supabase/schema.sql) en el SQL Editor del
proyecto Supabase para crear o actualizar tablas, políticas y funciones REST.
La tabla `public.matches` guarda una fila por sala:

- `id`, `created_at`, `host_name`, `match_name` y `visibility` identifican la
  sala y si se muestra en el lobby público.
- `player1_id` y `player2_id` identifican a los participantes.
- `status` limita el ciclo de vida a `waiting`, `playing` y `finished`.
- `state` es JSONB con el estado serializado: tablero (64 objetos
  `{ id, value, owner }` en la configuración predeterminada), opciones, jugadas,
  turnos, puntuaciones, nombres, marcas de tiempo, versión y motivo de finalización.
- `finished_at`, `finish_reason` y `left_player` permiten consultar el historial
  sin reconstruir el resultado desde eventos.
- El ranking consulta únicamente partidas finalizadas y públicas; el cliente
  agrupa las estadísticas por nombre visible. No incluye partidas privadas ni
  pretende ser una clasificación global histórica.
- Las partidas privadas generan un código aleatorio de 12 caracteres. Solo se
  muestra en el lobby local del anfitrión; se guarda en claro en
  `private_room_codes`, una tabla no publicada por Realtime y sin permisos de
  lectura directa para los clientes. Las funciones SQL crean y buscan estas
  salas; la lista normal muestra solo salas públicas. Al actualizar una base de
  datos existente, las salas que solo tenían guardado el hash anterior deben
  volver a crearse, porque ese código original no se puede recuperar.

El tablero se envía como parte del campo JSONB `state`; la aplicación genera un
nuevo arreglo local al capturar una casilla. Para persistir una jugada, la RPC
`update_match_state` modifica solo esa posición del array mediante `jsonb_set`;
el resto del estado (marcador, turno y versión) se actualiza junto con ella.
Los clientes reciben el snapshot completo por Realtime. Las consultas de unión
y finalización filtran también por el estado esperado para evitar que dos
clientes reclamen o finalicen la misma sala a la vez; `version` permite ignorar
estados entrantes antiguos. La RPC no valida las reglas ni serializa jugadas
concurrentes: para una competición real, el servidor debe validar movimientos
y versiones antes de persistirlos.

**Seguridad:** los códigos de sala se almacenan en claro en una tabla privada;
esta opción evita depender del soporte del navegador para calcular hashes, pero
reduce la protección de los códigos si se filtra la base de datos. La política
RLS permite consultar salas públicas y oculta las privadas de las consultas
normales. Sin embargo, las políticas de escritura
siguen siendo abiertas para facilitar la demostración y las reglas se ejecutan
en el cliente. No uses estas políticas en producción sin autenticar participantes
y validar las transiciones del juego en un backend de confianza. La clave `anon`
es pública por diseño y nunca se debe incluir una clave `service_role` en el
frontend.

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
  movimientos válidos, puntuación, ganador, temporizador, dimensiones y límites.
- `src/infrastructure/supabase/supabase.test.js` comprueba Auth REST,
  persistencia de salas públicas/privadas, códigos de acceso, errores HTTP,
  reclamación condicional, WebSocket, presencia, reconexión y cierre.
- `src/presentation/views/game.test.js` comprueba la presentación de los dos
  temporizadores del modo por turnos y los turnos restantes.
- `src/presentation/i18n.test.js` comprueba el cambio de idioma para etiquetas
  traducidas.

Para obtener capturas de la ejecución y del informe de cobertura, ejecuta
`npm test` y `npm run coverage` localmente.

![alt text]({DC96AC4A-E1B6-48B1-B85E-5823C73D381D}.png)
