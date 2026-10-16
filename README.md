# MotoCRM · Frontend

Interfaz web de MotoCRM, el CRM para talleres de motos: clientes, motos, órdenes de mantenimiento y
recordatorios del próximo servicio. La API está en
[motos-crm-backend](https://github.com/odvprogra/motos-crm-backend).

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
- La API levantada en http://localhost:4000 (ver el README del backend)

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

| Variable  | Por defecto             | Para                                      |
| --------- | ----------------------- | ----------------------------------------- |
| `API_URL` | `http://localhost:4000` | URL de la API, solo se usa en el servidor |

## Documentación

- [Arquitectura](docs/arquitectura.md) · [Dominio y glosario](docs/dominio.md)
- Convenciones: [código](docs/convenciones/codigo.md), [interfaz](docs/convenciones/ui.md),
  [API](docs/convenciones/api.md), [tests](docs/convenciones/testing.md),
  [Git y pull requests](docs/convenciones/git.md)
- [Decisiones de arquitectura](docs/adr/README.md)
- [Contexto para asistentes de IA](AGENTS.md)
