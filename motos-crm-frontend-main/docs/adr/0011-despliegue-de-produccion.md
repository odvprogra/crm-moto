# 0011. Producción con Docker Compose detrás de Caddy

- **Estado:** Propuesta
- **Fecha:** 2026-11-10

## Contexto

El sistema solo se levantaba para la demo: `docker-compose.yml` publicaba todos los puertos, traía las
contraseñas escritas, cargaba usuarios de ejemplo con una contraseña conocida y servía por HTTP con
la cookie de sesión sin `Secure`. El despliegue fuera de Docker local estaba pendiente. Para ponerlo
en un servidor hace falta HTTPS, secretos propios y que nada de lo que es de desarrollo quede
abierto.

## Decisión

Vamos a desplegar con el mismo Docker Compose, separado en una base común y dos variantes:
`docker-compose.override.yml` para desarrollo y `docker-compose.prod.yml` para producción. En
producción, Caddy atiende HTTPS con certificado automático y es lo único que publica puertos; el
frontend queda detrás.

Para el frontend esto significa:

- La cookie de sesión es `Secure` por defecto; solo `SESSION_COOKIE_SECURE=false` la relaja, en local.
- `next.config.ts` envía cabeceras de seguridad en todas las rutas (`X-Frame-Options`,
  `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` y una CSP sin `script-src`).
- La acción de login reenvía la dirección del navegador al Gateway, que limita los intentos.
- La imagen tiene `HEALTHCHECK` y Caddy espera a que esté sana.

## Alternativas consideradas

- **Kubernetes:** da alta disponibilidad y escalado, pero el proyecto corre en un solo servidor y el
  equipo no lo opera; es mucho más que lo que pide el enunciado.
- **Plataformas administradas (Vercel para el frontend, contenedores en la nube para el backend):**
  parte el despliegue en dos proveedores y obliga a exponer el Gateway a internet, que hoy solo es
  alcanzable desde el frontend.
- **CSP estricta con `nonce`:** bloquea scripts inyectados, pero obliga a renderizar cada página de
  forma dinámica y choca con Cache Components. Queda para cuando haya contenido de terceros.
- **Nginx con Certbot:** equivalente a Caddy, con más configuración y la renovación del certificado
  por separado.

## Consecuencias

- **Positivas:** un solo comando también en producción; sin secretos ni datos de demo en el
  servidor; el Gateway, los servicios y la base no son alcanzables desde fuera.
- **Negativas:** una instancia por servicio, con un corte breve en cada actualización; la CSP no
  restringe scripts; en local hay que mantener `SESSION_COOKIE_SECURE=false` o el navegador no envía
  la cookie por HTTP (salvo en `localhost`, que Chrome y Firefox tratan como seguro).
