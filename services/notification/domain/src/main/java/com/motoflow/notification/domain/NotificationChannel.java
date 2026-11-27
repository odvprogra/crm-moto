package com.motoflow.notification.domain;

public enum NotificationChannel {
    EMAIL("email"),
    IN_APP("in_app");

    private final String code;

    NotificationChannel(String code) {
        this.code = code;
    }

    /** Texto que se guarda en la base y viaja en la API. */
    public String code() {
        return code;
    }

    public static NotificationChannel fromCode(String code) {
        for (var value : values()) {
            if (value.code.equals(code)) {
                return value;
            }
        }
        throw new IllegalArgumentException("Unknown notification channel: " + code);
    }
}
