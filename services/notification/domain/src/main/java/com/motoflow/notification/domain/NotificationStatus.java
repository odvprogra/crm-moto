package com.motoflow.notification.domain;

public enum NotificationStatus {
    PENDING("pending"),
    SENT("sent"),
    FAILED("failed"),
    SKIPPED("skipped");

    private final String code;

    NotificationStatus(String code) {
        this.code = code;
    }

    /** Texto que se guarda en la base y viaja en la API. */
    public String code() {
        return code;
    }

    public static NotificationStatus fromCode(String code) {
        for (var value : values()) {
            if (value.code.equals(code)) {
                return value;
            }
        }
        throw new IllegalArgumentException("Unknown notification status: " + code);
    }
}
