package com.motoflow.notification.api;

import com.motoflow.notification.application.AppException;
import com.motoflow.notification.domain.DomainException;
import jakarta.servlet.http.HttpServletRequest;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

/** Traduce excepciones a ProblemDetails con los mismos códigos de estado que el resto de MotoFlow. */
@RestControllerAdvice
public class ErrorHandling {
    private static final Logger log = LoggerFactory.getLogger(ErrorHandling.class);

    @ExceptionHandler(AppException.NotFound.class)
    ResponseEntity<ProblemDetail> notFound(AppException.NotFound e, HttpServletRequest request) {
        return respond(HttpStatus.NOT_FOUND, e.code(), e.getMessage(), request);
    }

    @ExceptionHandler(AppException.Forbidden.class)
    ResponseEntity<ProblemDetail> forbidden(AppException.Forbidden e, HttpServletRequest request) {
        return respond(HttpStatus.FORBIDDEN, e.code(), e.getMessage(), request);
    }

    @ExceptionHandler(AppException.Conflict.class)
    ResponseEntity<ProblemDetail> conflict(AppException.Conflict e, HttpServletRequest request) {
        return respond(HttpStatus.CONFLICT, e.code(), e.getMessage(), request);
    }

    @ExceptionHandler(DomainException.class)
    ResponseEntity<ProblemDetail> domain(DomainException e, HttpServletRequest request) {
        return respond(HttpStatus.UNPROCESSABLE_CONTENT, e.code(), e.getMessage(), request);
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    ResponseEntity<ProblemDetail> malformed(HttpMessageNotReadableException e, HttpServletRequest request) {
        return respond(HttpStatus.BAD_REQUEST, "malformed_json", "El cuerpo de la petición no es válido.", request);
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    ResponseEntity<ProblemDetail> badParameter(MethodArgumentTypeMismatchException e, HttpServletRequest request) {
        if (UUID.class.equals(e.getRequiredType()) && request.getRequestURI().contains("/" + e.getValue() + "/")) {
            return respond(HttpStatus.NOT_FOUND, "not_found", "El recurso no existe.", request);
        }
        var response = respond(HttpStatus.BAD_REQUEST, "validation_failed", "Datos inválidos", request);
        response.getBody().setProperty("errors", List.of(Map.of("field", e.getName(), "message", "El valor no es válido.")));
        return response;
    }

    @ExceptionHandler(NoResourceFoundException.class)
    ResponseEntity<ProblemDetail> noRoute(NoResourceFoundException e, HttpServletRequest request) {
        return respond(HttpStatus.NOT_FOUND, "not_found", "El recurso no existe.", request);
    }

    @ExceptionHandler(AccessDeniedException.class)
    ResponseEntity<ProblemDetail> accessDenied(AccessDeniedException e, HttpServletRequest request) {
        return respond(HttpStatus.FORBIDDEN, "forbidden", "No tienes permiso para realizar esta acción.", request);
    }

    @ExceptionHandler(Exception.class)
    ResponseEntity<ProblemDetail> unexpected(Exception e, HttpServletRequest request) {
        log.error("Unhandled exception", e);
        return respond(HttpStatus.INTERNAL_SERVER_ERROR, "unexpected_error", "Ocurrió un error inesperado. Inténtalo de nuevo.", request);
    }

    private static ResponseEntity<ProblemDetail> respond(HttpStatus status, String code, String detail, HttpServletRequest request) {
        return ResponseEntity.status(status)
                .contentType(MediaType.APPLICATION_PROBLEM_JSON)
                .body(Problems.of(status, code, detail, request.getRequestURI()));
    }
}
