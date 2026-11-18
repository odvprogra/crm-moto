# 0007. El backend son microservicios .NET detrás de un API Gateway

- **Estado:** Aceptada
- **Fecha:** 2026-11-08
- **Reemplaza a:** [0002](0002-dos-repositorios-nextjs.md)

## Contexto

El enunciado del Proyecto 05 (PDF del docente) exige microservicios con API Gateway, DDD,
persistencia independiente, CQRS y eventos. La ADR-0002 suponía un backend único en Next.js, que no
cumple esos criterios.

## Decisión

Vamos a usar seis microservicios en .NET 10 (Identity, Customer/Sales, Motorcycle, Workshop,
Inventory, Notification), cada uno con su base PostgreSQL, comunicados por RabbitMQ y publicados
detrás de un Gateway YARP que enruta por recurso (`/api/v1/customers`, `/api/v1/service-orders`…).
El frontend sigue siendo este Next.js y solo habla con el Gateway, desde el servidor.

## Alternativas consideradas

- **Mantener el backend en Next.js:** no cumple los criterios obligatorios del PDF.
- **Que el navegador llame a cada servicio:** expone la topología interna y obliga a CORS y a
  manejar el token en el cliente.

## Consecuencias

- **Positivas:** el frontend no conoce la división interna; un recurso puede cambiar de servicio sin
  tocar la interfaz.
- **Negativas:** algunos pasos son eventualmente consistentes (reservas, entrega, repuestos) y la
  interfaz debe mostrar los estados intermedios.
