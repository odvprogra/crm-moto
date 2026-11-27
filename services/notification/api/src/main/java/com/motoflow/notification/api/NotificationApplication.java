package com.motoflow.notification.api;

import com.motoflow.notification.infrastructure.NotificationInfrastructure;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Import;
import org.springframework.scheduling.annotation.EnableScheduling;

/** Notification Service: avisa a clientes (correo) y al personal (avisos internos) a partir de eventos. */
@SpringBootApplication
@EnableScheduling
@Import(NotificationInfrastructure.class)
public class NotificationApplication {
    public static void main(String[] args) {
        SpringApplication.run(NotificationApplication.class, args);
    }
}
