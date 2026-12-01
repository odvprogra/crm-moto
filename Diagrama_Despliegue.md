# MotoFlow · Diagrama de despliegue

Proyecto 05 · Venta y servicio técnico de motocicletas · Ingeniería Web 3

Todo el sistema corre en contenedores Docker y se levanta con **un solo comando**
(`docker compose up`). Hay dos formas de levantarlo, que comparten la misma base:

| Entorno            | Archivos de compose                                  | Qué cambia                                                              |
| ------------------ | ---------------------------------------------------- | ----------------------------------------------------------------------- |
| Desarrollo y demo  | `docker-compose.yml` + `docker-compose.override.yml` | Puertos de cada pieza abiertos, datos de ejemplo, OpenAPI, Mailpit      |
| Producción         | `docker-compose.yml` + `docker-compose.prod.yml`     | Solo HTTPS (Caddy), secretos obligatorios, sin datos de ejemplo, SMTP real |

Las secciones 1 a 8 describen el entorno de desarrollo y demo; la sección 9, lo que cambia en
producción.

La lógica de cada servicio está en [Diagrama_Arquitectura.md](Diagrama_Arquitectura.md) y el dominio
en [Event_Storming.md](Event_Storming.md). Los diagramas usan Mermaid.

---

## 1. Vista de despliegue

```mermaid
flowchart LR
  subgraph pc["«dispositivo» Computadora o tablet del personal"]
    br["Navegador web"]
  end

  subgraph host["«nodo» Equipo con Docker Engine · docker compose"]
    subgraph edge["Red edge"]
      web["«contenedor» web<br/>Next.js 16 · Node 24<br/>puerto 3000"]
    end

    gw["«contenedor» gateway<br/>YARP · .NET 10<br/>puerto 8080<br/>conectado a edge y backend"]

    subgraph backend["Red backend · interna"]
      subgraph svc["Microservicios · .NET, TypeScript, Python y Java · puerto 8080 cada uno"]
        idn["identity-service"]
        sal["sales-service"]
        mot["motorcycle-service"]
        wks["workshop-service"]
        inv["inventory-service"]
        ntf["notification-service"]
      end
      pg[("«contenedor» postgres<br/>PostgreSQL 17 · 5432<br/>6 bases de datos")]
      mq{{"«contenedor» rabbitmq<br/>RabbitMQ 4 · 5672"}}
      mp["«contenedor» mailpit<br/>SMTP 1025 · bandeja 8025"]
    end
  end

  br -->|"HTTP :3000"| web
  web -->|"HTTP :8080 · JWT"| gw
  gw --> idn
  gw --> sal
  gw --> mot
  gw --> wks
  gw --> inv
  gw --> ntf
  svc -->|"TCP 5432 · un usuario por base"| pg
  svc <-->|"AMQP 5672"| mq
  ntf -->|"SMTP 1025"| mp
```

Puntos clave:

- **El navegador solo llega al contenedor `web`.** El servidor de Next.js es el único que habla con
  el Gateway.
- **El Gateway es la única puerta al backend.** Está en las dos redes; los microservicios, la base
  de datos y RabbitMQ están solo en la red `backend`, así que `web` no puede llamarlos directamente.
- **Cada servicio tiene su propia base de datos** dentro del mismo motor PostgreSQL, con su propio
  usuario. Ese usuario no tiene permisos sobre las bases de los demás (sección 3).

---

## 2. Contenedores

| Contenedor             | Imagen                                          | Puerto interno | Puerto en el equipo        | Redes          | Depende de                         | Volumen         |
| ---------------------- | ----------------------------------------------- | -------------- | -------------------------- | -------------- | ---------------------------------- | --------------- |
| `web`                  | Build de `web/` sobre `node:24-alpine` | 3000 | 3000           | edge           | `gateway`                          | —               |
| `gateway`              | Imagen común con `gateway/`                     | 8080           | 8080 (solo desarrollo)     | edge, backend  | Los 6 servicios                    | —               |
| `identity-service`     | Imagen común con `services/identity/`           | 8080           | 5101 (solo desarrollo)     | backend        | `postgres`, `rabbitmq`             | `identity-keys` |
| `sales-service`        | `services/sales/Dockerfile` (Node 24)           | 8080           | 5102 (solo desarrollo)     | backend        | `postgres`, `rabbitmq`             | —               |
| `motorcycle-service`   | `services/motorcycle/Dockerfile` (Python 3.13)  | 8080           | 5103 (solo desarrollo)     | backend        | `postgres`, `rabbitmq`             | —               |
| `workshop-service`     | Imagen común con `services/workshop/`           | 8080           | 5104 (solo desarrollo)     | backend        | `postgres`, `rabbitmq`             | —               |
| `inventory-service`    | `services/inventory/Dockerfile` (Node 24)       | 8080           | 5105 (solo desarrollo)     | backend        | `postgres`, `rabbitmq`             | —               |
| `notification-service` | `services/notification/Dockerfile` (Java 21)    | 8080           | 5106 (solo desarrollo)     | backend        | `postgres`, `rabbitmq`, `mailpit`  | —               |
| `postgres`             | `postgres:17.11-alpine`                         | 5432           | 5432 (solo desarrollo)     | backend        | —                                  | `postgres-data` |
| `rabbitmq`             | `rabbitmq:4.3-management-alpine`                | 5672, 15672    | 15672 (consola web)        | backend        | —                                  | `rabbitmq-data` |
| `mailpit`              | `axllent/mailpit:v1.33`                         | 1025, 8025     | 8025 (bandeja web)         | backend        | —                                  | —               |

Los puertos marcados "solo desarrollo" sirven para abrir la documentación OpenAPI de cada servicio o
conectarse a la base con un cliente SQL. En la demo, la única entrada necesaria es el puerto 3000.
Todos esos puertos los publica `docker-compose.override.yml`; la base no publica ninguno.

Los nueve contenedores propios (los siete .NET y `web`) y los de PostgreSQL y RabbitMQ tienen
**healthcheck**, y los logs de todos rotan (10 MB por archivo, 5 archivos) para no llenar el disco.

---

## 3. Bases de datos aisladas

Un solo contenedor PostgreSQL con seis bases. Un script de inicio (`infra/postgres/init.sql`) crea
cada base con un usuario dueño que solo puede entrar a la suya. Las contraseñas no están en el
script: las lee de las variables `*_DB_PASSWORD` del archivo `.env`.

```mermaid
flowchart LR
  subgraph pg["Contenedor postgres · PostgreSQL 17"]
    d1[("identity_db")]
    d2[("sales_db")]
    d3[("motorcycle_db")]
    d4[("workshop_db")]
    d5[("inventory_db")]
    d6[("notification_db")]
  end

  idn["identity-service"] -->|"usuario identity_user"| d1
  sal["sales-service"] -->|"usuario sales_user"| d2
  mot["motorcycle-service"] -->|"usuario motorcycle_user"| d3
  wks["workshop-service"] -->|"usuario workshop_user"| d4
  inv["inventory-service"] -->|"usuario inventory_user"| d5
  ntf["notification-service"] -->|"usuario notification_user"| d6
```

Así la regla "un servicio nunca lee la base de otro" no depende solo de la disciplina del equipo:
la base de datos la hace cumplir.

Cada servicio aplica sus migraciones de EF Core al arrancar. Con `Seed__DemoData=true` (desarrollo
y demo) carga además datos de ejemplo: usuarios, marcas, modelos, unidades y repuestos.

---

## 4. Orden de arranque

```mermaid
flowchart LR
  pg["postgres<br/>listo cuando pg_isready responde"]
  mq["rabbitmq<br/>listo cuando rabbitmq-diagnostics ping responde"]
  mp["mailpit"]
  svc["6 microservicios<br/>aplican migraciones y datos de ejemplo"]
  gw["gateway"]
  web["web"]

  pg --> svc
  mq --> svc
  mp --> svc
  svc --> gw --> web
```

`depends_on` con `condition: service_healthy` encadena el arranque: los servicios esperan a
PostgreSQL y RabbitMQ, el Gateway espera a los seis servicios y `web` espera al Gateway. Cada
microservicio expone `/health`, que revisa su conexión a la base de datos y al broker; el
healthcheck del contenedor lo consulta cada 10 segundos.

---

## 5. Camino de una petición

```mermaid
sequenceDiagram
  autonumber
  participant B as Navegador
  participant W as web :3000
  participant G as gateway :8080
  participant S as workshop-service :8080
  participant P as postgres :5432
  participant Q as rabbitmq :5672

  B->>W: GET /taller con la cookie de sesión
  W->>G: GET /api/v1/service-orders con el JWT
  G->>S: Reenvía por la red backend
  S->>P: Consulta en workshop_db
  P-->>S: Filas
  S-->>G: 200 JSON
  G-->>W: 200 JSON
  W-->>B: HTML renderizado
  Note over S,Q: Si la acción cambia datos, el servicio guarda el evento en su outbox y lo publica en RabbitMQ
```

---

## 6. Configuración

Los secretos viven en un archivo `.env` (no se sube al repositorio). `.env.example` trae los valores
de desarrollo y `.env.production.example` la plantilla de producción. Si falta una variable
obligatoria, `docker compose` se detiene y dice cuál: no hay contraseñas por defecto.

Variables del archivo `.env`:

| Variable                                   | Obligatoria        | Para qué                                                        |
| ------------------------------------------ | ------------------ | --------------------------------------------------------------- |
| `POSTGRES_PASSWORD`                        | Siempre            | Superusuario de PostgreSQL                                      |
| `IDENTITY_DB_PASSWORD` … `NOTIFICATION_DB_PASSWORD` | Siempre   | Contraseña del usuario de cada base (seis variables)            |
| `RABBITMQ_USER`, `RABBITMQ_PASSWORD`       | Siempre            | Usuario del broker                                              |
| `DEMO_PASSWORD`                            | No (desarrollo)    | Contraseña de los usuarios de demo                              |
| `SITE_ADDRESS`                             | Producción         | Dominio público que atiende Caddy                               |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` | Producción      | Primer administrador (se crea una sola vez)                     |
| `SMTP_HOST`, `SMTP_FROM`                   | Producción         | Servidor de correo y remitente                                  |
| `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `SMTP_ENABLE_SSL` | No | Por defecto 587 con STARTTLS                        |
| `JWT_EXPIRATION_HOURS`                     | No                 | Duración de la sesión (8 por defecto)                           |
| `COMPOSE_FILE`, `COMPOSE_PROFILES`         | No                 | Qué archivos y perfiles usa `docker compose` en ese equipo      |

Configuración que reciben los contenedores:

| Variable                       | La usa                       | Ejemplo                                                                  |
| ------------------------------ | ---------------------------- | ------------------------------------------------------------------------ |
| `API_URL`                      | `web`                        | `http://gateway:8080`                                                    |
| `SESSION_COOKIE_SECURE`        | `web`                        | `true` por defecto; `false` solo en local, sin HTTPS                     |
| `Seed__DemoData`               | `identity`, `motorcycle`, `inventory` | `true` en desarrollo; `false` en producción                     |
| `Seed__AdminEmail`, `Seed__AdminPassword`, `Seed__AdminName` | `identity` | Primer administrador cuando no hay datos de ejemplo      |
| `OpenApi__Enabled`             | Cada microservicio           | `true` en desarrollo; `false` en producción                              |
| `RateLimiting__Login__PermitLimit`, `RateLimiting__Login__WindowSeconds` | `gateway` | `10` intentos cada `60` segundos por cliente |
| `Jwt__ExpirationHours`         | `identity`                   | `8`                                                                      |
| `ReverseProxy__Clusters__*`    | `gateway`                    | `http://sales-service:8080` (una dirección por servicio)                 |
| `Jwt__Issuer`                  | `identity`, `gateway`, servicios | `motoflow-identity`                                                  |
| `Jwt__Audience`                | `identity`, `gateway`, servicios | `motoflow-api`                                                       |
| `Jwt__Authority`               | `gateway`, servicios         | `http://identity-service:8080` (de ahí descubren la clave pública)       |
| `Jwt__PrivateKeyPath`          | `identity`                   | `/app/keys/jwt-private.pem` (volumen `identity-keys`; se genera si no existe) |
| `ConnectionStrings__Default`   | Cada microservicio           | `Host=postgres;Database=sales_db;Username=sales_user;Password=…;Gss Encryption Mode=Disable` |
| `RabbitMq__Host`               | Cada microservicio           | `rabbitmq`                                                               |
| `RabbitMq__Username`, `RabbitMq__Password` | Cada microservicio | `motoflow` / `…`                                                     |
| `Smtp__Host`, `Smtp__Port`     | `notification`               | `mailpit` / `1025`                                                       |
| `Smtp__Username`, `Smtp__Password`, `Smtp__EnableSsl`, `Smtp__From` | `notification` | Credenciales, STARTTLS y remitente del SMTP real |
| `Sales__ReservationExpirationHours` | `sales`                 | `48`                                                                     |
| `Sales__QuotationValidityDays` | `sales`                      | `7`                                                                      |
| `Workshop__MaxOrdersInProgressPerTechnician` | `workshop`     | `3`                                                                      |

---

## 7. Archivos de despliegue en el repositorio

```text
motoflow/
├── docker-compose.yml            base común: contenedores, redes, volúmenes y healthchecks
├── docker-compose.override.yml   desarrollo y demo: puertos, datos de ejemplo, OpenAPI, Mailpit
├── docker-compose.prod.yml       producción: Caddy con HTTPS, primer administrador, SMTP real
├── .env.example                  valores de desarrollo
├── .env.production.example       plantilla de producción, sin secretos
├── .github/workflows/ci.yml      compila, prueba y construye las imágenes en cada cambio
├── infra/
│   ├── caddy/
│   │   └── Caddyfile             proxy HTTPS de producción
│   ├── docker/
│   │   └── service.Dockerfile    imagen común de lo que sigue en .NET (gateway, Identity, Workshop)
│   └── postgres/
│       └── init.sql              crea las 6 bases y sus usuarios
├── gateway/
├── services/
└── web/
    └── Dockerfile                Next.js en modo standalone, usuario sin privilegios
```

Los tres contenedores .NET (gateway, Identity y Workshop) salen del mismo `service.Dockerfile`, que
recibe el proyecto a publicar como argumento (`PROJECT`, `ASSEMBLY`). Usa dos etapas: compila con la
imagen `sdk:10.0` y ejecuta con la imagen `aspnet:10.0`, más liviana, con un usuario sin privilegios.
Los demás servicios tienen su propio Dockerfile en su carpeta, también en dos etapas cuando compilan
y con un usuario sin privilegios: Sales e Inventory (Node 24 Alpine), Motorcycle (Python 3.13 slim) y
Notification (Maven y JRE 21). Todos exponen el puerto 8080 y responden `GET /health` para el
healthcheck. El contenedor `web` usa su propio Dockerfile (Node 24, salida `standalone` de Next.js). En desarrollo se levantan 11
contenedores; en producción también son 11: sale Mailpit y entra Caddy.

---

## 8. Cómo levantarlo

```bash
cp .env.example .env
docker compose up --build -d
```

| Qué                          | Dirección                 |
| ---------------------------- | ------------------------- |
| MotoFlow Web                 | http://localhost:3000     |
| API Gateway                  | http://localhost:8080     |
| Consola de RabbitMQ          | http://localhost:15672    |
| Bandeja de correo (Mailpit)  | http://localhost:8025     |

Para revisar un problema: `docker compose ps` muestra el estado de cada contenedor y
`docker compose logs -f <contenedor>` sus logs. Los logs de todos los servicios incluyen el
`correlationId`, así que una venta o una orden se puede seguir de punta a punta.

---

## 9. Producción

```mermaid
flowchart LR
  br["Navegador"]

  subgraph host["«nodo» Servidor Linux con Docker Engine"]
    subgraph pub["Red public"]
      cd["«contenedor» caddy<br/>Caddy 2 · puertos 80 y 443<br/>certificado automático"]
    end
    web["«contenedor» web<br/>en public y edge"]
    gw["«contenedor» gateway<br/>en edge y backend"]
    subgraph backend["Red backend"]
      svc["6 microservicios"]
      pg[("postgres")]
      mq{{"rabbitmq<br/>consola en 127.0.0.1:15672"}}
    end
  end

  smtp["Servidor SMTP<br/>externo · 587 STARTTLS"]

  br -->|"HTTPS :443"| cd
  cd -->|"HTTP :3000"| web
  web -->|"HTTP :8080 · JWT"| gw
  gw --> svc
  svc --> pg
  svc <--> mq
  svc -->|"notification"| smtp
```

Qué cambia respecto a desarrollo:

| Tema               | Desarrollo y demo                         | Producción                                                        |
| ------------------ | ----------------------------------------- | ----------------------------------------------------------------- |
| Entrada            | `http://localhost:3000`                   | `https://<dominio>` por Caddy, con certificado de Let's Encrypt   |
| Puertos publicados | 3000, 8080, 5101–5106, 5432, 15672, 8025  | Solo 80 y 443. La consola de RabbitMQ queda en `127.0.0.1:15672`  |
| Secretos           | Valores de ejemplo de `.env.example`      | Generados para el servidor; compose no arranca si falta uno       |
| Datos iniciales    | Usuarios, catálogo y repuestos de ejemplo | Ninguno: solo el primer administrador (`ADMIN_EMAIL`)             |
| Cookie de sesión   | Sin `Secure` (HTTP local)                 | `Secure`, más HSTS en Caddy                                       |
| OpenAPI y Scalar   | Abiertos en cada servicio                 | Apagados                                                          |
| Correo             | Mailpit                                   | SMTP real (o Mailpit con el perfil `simulated-mail`)              |
| Límite de login    | 200 intentos por minuto (para las pruebas) | 10 intentos por minuto por dirección                             |

### 9.1 Primer despliegue

Requisitos: un servidor Linux con Docker Engine y el plugin de compose, un dominio cuyo DNS apunte al
servidor y los puertos 80 y 443 abiertos.

```bash
git clone <repositorio> motoflow && cd motoflow
cp .env.production.example .env
# editar .env: dominio, administrador, SMTP y un secreto distinto por variable (openssl rand -hex 24)
docker compose up --build -d
docker compose ps
```

`.env.production.example` deja `COMPOSE_FILE=docker-compose.yml:docker-compose.prod.yml`, así que en
el servidor `docker compose` usa siempre la base más producción y nunca el archivo de desarrollo. Sin
esa variable, el comando equivalente es
`docker compose -f docker-compose.yml -f docker-compose.prod.yml up --build -d`.

Al terminar, todos los contenedores deben figurar `healthy`. Se entra a `https://<dominio>` con
`ADMIN_EMAIL` y `ADMIN_PASSWORD`, se cambia esa contraseña en **Mi cuenta** y se crean los demás
usuarios en **Usuarios**. El catálogo y los repuestos se cargan desde la aplicación.

Las contraseñas de las bases solo se aplican la primera vez que arranca el volumen de PostgreSQL.
Para cambiarlas después hay que hacerlo también dentro de la base (`ALTER USER … PASSWORD …`).

### 9.2 Actualizar

```bash
git pull
docker compose up --build -d
```

Cada servicio aplica sus migraciones pendientes al arrancar. Compose reemplaza solo los contenedores
cuya imagen cambió; hay un corte de unos segundos por servicio (una sola instancia de cada uno).

### 9.3 Copias de seguridad

Los datos están en tres volúmenes: `postgres-data` (todo el negocio), `identity-keys` (la clave que
firma los JWT) y `rabbitmq-data` (mensajes en tránsito).

```bash
mkdir -p backups
docker compose exec -T postgres pg_dumpall -U postgres | gzip > backups/motoflow-$(date +%F).sql.gz
```

Para restaurar en un servidor nuevo se usa el **mismo `.env`** (la copia trae las contraseñas de los
usuarios de la base), con el volumen de PostgreSQL vacío y solo ese contenedor levantado:

```bash
docker compose up -d --wait postgres
gunzip -c backups/motoflow-2026-11-10.sql.gz | docker compose exec -T postgres psql -U postgres -q
docker compose up -d
```

Los avisos `role … already exists` y `database … already exists` son esperados: el script de inicio
ya creó los usuarios y las bases vacías, y la copia las llena. El procedimiento está probado de
punta a punta (copia, borrado de volúmenes, restauración e inicio de sesión).

Si se pierde `identity-keys`, Identity genera una clave nueva y todas las sesiones abiertas dejan de
valer: los usuarios solo tienen que volver a ingresar.

### 9.4 Operación

| Necesidad                         | Cómo                                                                                   |
| --------------------------------- | -------------------------------------------------------------------------------------- |
| Estado de los contenedores        | `docker compose ps` (columna de salud)                                                 |
| Logs de un servicio               | `docker compose logs -f --since 1h sales-service`                                      |
| Seguir una venta u orden          | Buscar su `correlationId` en los logs de todos los servicios                           |
| Consola de RabbitMQ               | Túnel SSH: `ssh -L 15672:127.0.0.1:15672 usuario@servidor` y abrir `localhost:15672`   |
| Mensajes que fallaron             | Colas terminadas en `_error` en la consola de RabbitMQ                                 |
| Correos que no salieron           | **Avisos** → "Correos enviados a clientes" (administrador): los que figuran "Falló"    |
| Usuario que olvidó su contraseña  | El administrador la restablece en **Usuarios**                                         |

### 9.5 Límites conocidos

- **Una instancia por servicio en un solo servidor.** No hay alta disponibilidad; escalar a varios
  nodos pide un orquestador (Kubernetes o Swarm) y un PostgreSQL y un RabbitMQ administrados.
- **Las sesiones duran hasta 8 horas** y no se revocan antes: un usuario desactivado conserva el
  acceso hasta que vence su token. `JWT_EXPIRATION_HOURS` acorta ese margen.
- **El pago sigue siendo simulado** y no hay facturación electrónica, como indica el enunciado.
- **Sin monitoreo externo.** Los healthchecks y los logs están en el servidor; las alertas quedan
  para una herramienta aparte.
