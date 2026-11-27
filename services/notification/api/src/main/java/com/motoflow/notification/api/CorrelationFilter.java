package com.motoflow.notification.api;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.UUID;
import org.slf4j.MDC;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/** X-Correlation-Id: se toma de la petición (o se genera) y se devuelve en la respuesta y en los logs. */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class CorrelationFilter extends OncePerRequestFilter {
    public static final String HEADER = "X-Correlation-Id";

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String correlationId = parse(request.getHeader(HEADER));
        response.setHeader(HEADER, correlationId);
        MDC.put("correlationId", correlationId);
        try {
            chain.doFilter(request, response);
        } finally {
            MDC.remove("correlationId");
        }
    }

    private static String parse(String header) {
        try {
            if (header != null) {
                var value = UUID.fromString(header.trim());
                if (!value.equals(new UUID(0, 0))) {
                    return value.toString();
                }
            }
        } catch (IllegalArgumentException ignored) {
            // Un valor inválido se reemplaza por uno nuevo.
        }
        return com.motoflow.notification.domain.Ids.newId().toString();
    }
}
