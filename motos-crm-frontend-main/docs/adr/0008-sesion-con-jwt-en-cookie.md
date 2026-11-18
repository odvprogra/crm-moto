# 0008. Sesión con el JWT de Identity en una cookie httpOnly

- **Estado:** Aceptada
- **Fecha:** 2026-11-08

## Contexto

Identity emite un JWT de 8 horas con los roles del usuario. El Gateway y los servicios lo validan.
La interfaz necesita el token para llamar al Gateway y los roles para mostrar el menú y las acciones.

## Decisión

Vamos a guardar el token en la cookie `motoflow_session` (`httpOnly`, `SameSite=Lax`, `Secure`
configurable con `SESSION_COOKIE_SECURE`) y leerlo solo en el servidor (`src/lib/auth/session.ts`).
`src/proxy.ts` redirige a `/login` si no hay sesión válida. Los roles se leen del propio token sin
verificar la firma, solo para decidir qué mostrar; la autorización real la hacen el Gateway y los
servicios. No hay refresh token: al vencer, se vuelve a iniciar sesión.

## Alternativas consideradas

- **Auth.js:** agrega una librería y un modelo de sesión propio que duplica lo que ya resuelve
  Identity.
- **Guardar el token en `localStorage`:** queda expuesto a cualquier script de la página.
- **Sesión cifrada propia (iron-session):** otra dependencia y otra clave que administrar.

## Consecuencias

- **Positivas:** el token nunca llega al JavaScript del navegador; sin dependencias nuevas.
- **Negativas:** cada página que lee la sesión es dinámica y necesita su `loading.tsx`; una sesión de
  más de 8 horas obliga a ingresar de nuevo.
