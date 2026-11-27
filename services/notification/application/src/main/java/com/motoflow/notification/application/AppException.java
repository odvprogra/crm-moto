package com.motoflow.notification.application;

/** Error de aplicación con código estable. La API lo traduce a ProblemDetails. */
public abstract class AppException extends RuntimeException {
    private final String code;

    protected AppException(String code, String message) {
        super(message);
        this.code = code;
    }

    public String code() {
        return code;
    }

    public static final class NotFound extends AppException {
        public NotFound(String code, String message) {
            super(code, message);
        }
    }

    public static final class Forbidden extends AppException {
        public Forbidden(String code, String message) {
            super(code, message);
        }
    }

    public static final class Conflict extends AppException {
        public Conflict(String code, String message) {
            super(code, message);
        }
    }
}
