# MotoFlow · Contexto para asistentes de IA

Proyecto 05 de Ingeniería Web 3: venta y servicio técnico de motocicletas. La regla final es el PDF
del docente; la definición vigente está en `Proyecto.md`, `Event_Storming.md`,
`Diagrama_Arquitectura.md` y `Diagrama_Despliegue.md`. El `.docx` quedó como antecedente.

El backend (seis microservicios, YARP, RabbitMQ, PostgreSQL) está en la raíz. Es políglota:
Identity, Workshop y el gateway están en .NET 10; Sales e Inventory en TypeScript + NestJS 12
(`services/sales`, `services/inventory`); Motorcycle en Python 3.13 + FastAPI (`services/motorcycle`)
y Notification en Java 21 + Spring Boot 4 (`services/notification`, módulos Maven). El frontend
(Next.js 16) vive en `web/` y tiene su propio `CLAUDE.md`, sus reglas y sus skills;
para cualquier cambio de pantalla se siguen esas reglas.

## Comandos

| Qué                       | Comando                                      |
| ------------------------- | -------------------------------------------- |
| Compilar                  | `dotnet build MotoFlow.slnx`                 |
| Pruebas de dominio (.NET) | `dotnet test MotoFlow.slnx`                  |
| Pruebas de Notification (Java) | `mvn -f services/notification/pom.xml test` |
| Pruebas de Sales e Inventory (TypeScript) | `cd services/<s> && npm ci && npm run typecheck && npm test` |
| Pruebas de Motorcycle (Python) | `cd services/motorcycle && python -m pytest` (dependencias en `pyproject.toml`) |
| Reconstruir un servicio   | `docker compose up -d --build --no-deps <servicio>-service` |
| Levantar todo (desarrollo) | `docker compose up --build -d` (necesita `.env`, copia de `.env.example`) |
| Validar producción        | `docker compose -f docker-compose.yml -f docker-compose.prod.yml config --quiet` con un `.env` de `.env.production.example` |
| Prueba de punta a punta   | `python tests/e2e/flujo_demo.py` (API) y `cd tests/e2e && npm run ui` (navegador) |
| Datos de prueba completos | `docker compose down -v && docker compose up -d` y luego `python tests/datos/cargar_datos.py` |
| Verificar el frontend     | `cd web && npm run format && npm run lint && npm run typecheck && npm test && npm run build` |
| Nueva migración           | `dotnet tool restore` y `dotnet ef migrations add <Nombre> -p services/<s>/src/MotoFlow.<S>.Infrastructure -o Migrations` |
| Nueva migración (Java)    | Nuevo `V<n>__<nombre>.sql` en `services/notification/infrastructure/src/main/resources/db/migration` (Flyway) |
| Nueva migración (TypeScript) | Nuevo `services/<s>/migrations/V<n>__<nombre>.sql`; se aplica al arrancar |
| Nueva migración (Python)  | Nuevo archivo en `services/motorcycle/migrations/versions/` (Alembic, `down_revision` = la anterior) |

## Reglas que no se negocian

1. **Un servicio nunca lee la base de datos de otro.** Si necesita un dato ajeno, lo consulta por
   API o guarda una copia mínima (`*_ref`) actualizada por eventos.
2. **El dominio no depende de nada externo**: ni EF Core, ni MassTransit, ni ASP.NET. Las capas son
   Api → Application → Domain; Infrastructure implementa los puertos.
3. **Todo cambio de estado relevante levanta un evento de dominio.** El traductor
   `<Servicio>IntegrationEvents` de cada Application lo convierte en evento o comando de
   integración y lo publica con `IMessageBus` (outbox de MassTransit). Nunca se publica directo al
   broker.
4. **Los nombres de eventos y comandos salen del catálogo** de `Diagrama_Arquitectura.md` §5. Si
   falta uno, se agrega primero al catálogo y a `shared/MotoFlow.Contracts`.
5. **`shared/` no lleva lógica de negocio**: `Contracts` son solo datos y `BuildingBlocks` son piezas
   técnicas.
6. **Las reglas de negocio viven en los agregados** y fallan con `DomainException(code, mensaje)`.
   Los códigos son estables (`service_order.diagnosis_missing`) porque el frontend los usa.
7. **Lecturas con Dapper, escrituras con EF Core** (CQRS ligero). Las consultas devuelven DTOs; los
   endpoints de acciones devuelven el recurso actualizado.
8. **Código en inglés; mensajes al usuario, documentación y commits del equipo en español.**
9. **Si cambia el comportamiento, se actualizan en el mismo cambio** las pruebas, el
   `Event_Storming.md` (reglas R1–R36) y el contrato de la API en `README.md`.
10. **Cambios de modelo, con migración**, nunca editando una migración ya aplicada.
11. **Ningún secreto ni puerto en `docker-compose.yml`.** Las contraseñas salen del `.env` con
    `${VAR:?}`; los puertos y los datos de ejemplo van en `docker-compose.override.yml`, y lo de
    producción en `docker-compose.prod.yml`. Lo que es solo de desarrollo (`Seed:DemoData`,
    `OpenApi:Enabled`) queda apagado por defecto en la base.
12. **En los servicios que no son .NET valen las mismas reglas.** Las capas son módulos o paquetes
    separados y el dominio no depende de nada externo: en Java, sin Spring ni anotaciones de JPA (se
    mapea en `orm.xml`); en TypeScript, sin decoradores de Nest ni de TypeORM (los repositorios mapean
    filas con `EntitySchema`); en Python, sin SQLAlchemy (mapeo imperativo). Una prueba de
    arquitectura en cada servicio lo verifica. Escrituras con el ORM y lecturas con SQL directo. Los
    eventos de integración salen por un outbox propio (`outbox_messages`) y los consumidores usan
    inbox (`inbox_messages`), tres reintentos y cola `_error`. El código compartido entre Sales e
    Inventory (`src/*/shared/`) es idéntico en los dos: si se cambia en uno, se copia al otro. Los mensajes respetan el
    formato de RabbitMQ de `Diagrama_Arquitectura.md` §5.1 (exchange `MotoFlow.Contracts.<Contexto>:<Mensaje>`,
    sobre de MassTransit, cola `<cola>_error`). Cada servicio copia solo los contratos que usa y
    `shared/MotoFlow.Contracts` queda como referencia. Las colas conservan su nombre al cambiar de
    lenguaje, para no dejar colas huérfanas acumulando mensajes.
