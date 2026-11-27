package com.motoflow.notification.infrastructure.email;

import com.motoflow.notification.application.NotificationService;
import java.util.concurrent.TimeUnit;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Cada pocos segundos envía los correos pendientes (hasta 20 por vuelta). */
@Component
public class EmailDispatchWorker {
    private static final Logger log = LoggerFactory.getLogger(EmailDispatchWorker.class);
    private static final int BATCH_SIZE = 20;

    private final NotificationService notifications;

    public EmailDispatchWorker(NotificationService notifications) {
        this.notifications = notifications;
    }

    @Scheduled(
            initialDelayString = "${motoflow.notifications.dispatch-seconds:5}",
            fixedDelayString = "${motoflow.notifications.dispatch-seconds:5}",
            timeUnit = TimeUnit.SECONDS)
    public void dispatch() {
        try {
            int processed = notifications.dispatchPendingEmails(BATCH_SIZE);
            if (processed > 0) {
                log.info("Processed {} pending emails", processed);
            }
        } catch (RuntimeException failure) {
            log.error("Email dispatch failed", failure);
        }
    }
}
