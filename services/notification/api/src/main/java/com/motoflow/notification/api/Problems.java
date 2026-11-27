package com.motoflow.notification.api;

import java.io.IOException;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.Map;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import tools.jackson.databind.json.JsonMapper;

/** Respuestas de error con el mismo formato que los servicios .NET: ProblemDetails + "code". */
public final class Problems {
    private static final JsonMapper JSON = JsonMapper.builder().build();

    private Problems() {
    }

    public static ProblemDetail of(HttpStatus status, String code, String detail, String instance) {
        var problem = ProblemDetail.forStatusAndDetail(status, detail);
        problem.setTitle(status.getReasonPhrase());
        problem.setType(URI.create("https://tools.ietf.org/html/rfc9110#section-15." + section(status)));
        if (instance != null) {
            problem.setInstance(URI.create(instance));
        }
        problem.setProperty("code", code);
        return problem;
    }

    /** Para filtros de seguridad, que escriben la respuesta antes de llegar a los controladores. */
    public static void write(HttpServletRequest request, HttpServletResponse response, HttpStatus status, String code, String detail)
            throws IOException {
        var problem = of(status, code, detail, request.getRequestURI());
        // Se arma a mano: fuera de Spring MVC, Jackson no conoce el mixin que aplana "properties".
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("type", problem.getType().toString());
        body.put("title", problem.getTitle());
        body.put("status", problem.getStatus());
        body.put("detail", problem.getDetail());
        body.put("instance", request.getRequestURI());
        body.put("code", code);
        response.setStatus(status.value());
        response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        response.getWriter().write(JSON.writeValueAsString(body));
    }

    private static String section(HttpStatus status) {
        return switch (status.value()) {
            case 400 -> "5.1";
            case 401 -> "5.2";
            case 403 -> "5.4";
            case 404 -> "5.5";
            case 409 -> "5.10";
            case 422 -> "5.21";
            default -> "6.1";
        };
    }
}
