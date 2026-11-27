package com.motoflow.notification.infrastructure.persistence;

import com.motoflow.notification.domain.NotificationChannel;
import com.motoflow.notification.domain.NotificationStatus;
import jakarta.persistence.AttributeConverter;

/** Los enums se guardan en snake_case ("in_app", "pending"), igual que en el resto de MotoFlow. */
public final class Converters {
    private Converters() {
    }

    public static class ChannelConverter implements AttributeConverter<NotificationChannel, String> {
        @Override
        public String convertToDatabaseColumn(NotificationChannel value) {
            return value == null ? null : value.code();
        }

        @Override
        public NotificationChannel convertToEntityAttribute(String value) {
            return value == null ? null : NotificationChannel.fromCode(value);
        }
    }

    public static class StatusConverter implements AttributeConverter<NotificationStatus, String> {
        @Override
        public String convertToDatabaseColumn(NotificationStatus value) {
            return value == null ? null : value.code();
        }

        @Override
        public NotificationStatus convertToEntityAttribute(String value) {
            return value == null ? null : NotificationStatus.fromCode(value);
        }
    }
}
