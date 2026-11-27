package com.motoflow.notification.domain;

public final class Guard {
    private Guard() {
    }

    public static String required(String value, String code, String message) {
        if (value == null || value.isBlank()) {
            throw new DomainException(code, message);
        }
        return value.trim();
    }

    public static String optional(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
