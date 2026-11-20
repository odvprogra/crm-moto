# MotoFlow · Frontend

Interfaz web de MotoFlow: ventas, taller, repuestos e historial de mantenimiento en una sola
plataforma. Habla con el API Gateway del backend (.NET), que está en la raíz del proyecto.

## Stack

| Capa    | Tecnología                                      |
| ------- | ----------------------------------------------- |
| UI      | Next.js 16 (App Router) · React 19 · TypeScript |
| Estilos | Tailwind CSS 4 con tokens propios               |
| Tests   | Vitest · Testing Library                        |

## Estructura

```text
src/app/              Rutas en español (/clientes, /clientes/nuevo, /clientes/[id])
src/features/         Una carpeta por concepto del negocio (customers es la de referencia)
src/components/       Componentes genéricos (ui/) y estructura de la app (layout/)
src/lib/              Cliente de la API, Problem Details y formato de fechas y dinero
docs/                 Arquitectura, dominio, convenciones y decisiones (ADRs)
.claude/              Skills, agentes y hooks para Claude Code
AGENTS.md             Contexto para asistentes de IA
```

## Requisitos

- Node.js 24 o superior
- El backend levantado: `docker compose up -d` en la raíz (Gateway en http://localhost:8080)

## Primera vez

```bash
cp .env.example .env.local   # en PowerShell: Copy-Item .env.example .env.local
npm install                  # también activa el hook que valida los commits
```

## Levantar el frontend

```bash
npm run dev
```

Abre http://localhost:3000. Si la API no está arriba, la pantalla de clientes muestra el mensaje de
error con el botón para reintentar.

## Verificar antes de un pull request

```bash
npm run format && npm run lint && npm run typecheck && npm test && npm run build
```

La CI corre lo mismo en cada pull request.

## Configuración

| Variable                | Por defecto             | Para                                        |
| ----------------------- | ----------------------- | ------------------------------------------- |
| `API_URL`               | `http://localhost:8080` | URL del Gateway, solo se usa en el servidor |
| `SESSION_COOKIE_SECURE` | `true`                  | `false` solo en local, cuando no hay HTTPS  |

En producción la aplicación queda detrás de Caddy con HTTPS
([ADR-0011](docs/adr/0011-despliegue-de-produccion.md)); el paso a paso está en
`Diagrama_Despliegue.md`, en la raíz del proyecto.

## Documentación

- [Arquitectura](docs/arquitectura.md) · [Dominio y glosario](docs/dominio.md)
- Convenciones: [código](docs/convenciones/codigo.md), [interfaz](docs/convenciones/ui.md),
  [API](docs/convenciones/api.md), [tests](docs/convenciones/testing.md),
  [Git y pull requests](docs/convenciones/git.md)
- [Decisiones de arquitectura](docs/adr/README.md)
- [Contexto para asistentes de IA](AGENTS.md)
