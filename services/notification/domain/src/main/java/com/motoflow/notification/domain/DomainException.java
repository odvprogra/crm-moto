package com.motoflow.notification.domain;

/** Regla de negocio incumplida. El código es estable porque el frontend lo usa. */
public class DomainException extends RuntimeException {
    private final String code;

    public DomainException(String code, String message) {
        super(message);
        this.code = code;
    }

    public String code() {
        return code;
    }
}
