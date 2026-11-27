package com.motoflow.notification.infrastructure.email;

import java.nio.charset.StandardCharsets;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.JavaMailSenderImpl;

/**
 * Cliente SMTP. Solo se autentica si hay usuario (Mailpit no lo pide) y EnableSsl activa STARTTLS,
 * igual que SmtpClient en .NET.
 */
@Configuration
public class MailConfiguration {

    @Bean
    JavaMailSender javaMailSender(
            @Value("${motoflow.smtp.host}") String host,
            @Value("${motoflow.smtp.port}") int port,
            @Value("${motoflow.smtp.username:}") String username,
            @Value("${motoflow.smtp.password:}") String password,
            @Value("${motoflow.smtp.enable-ssl:false}") boolean enableSsl) {
        var sender = new JavaMailSenderImpl();
        sender.setHost(host);
        sender.setPort(port);
        sender.setDefaultEncoding(StandardCharsets.UTF_8.name());

        var properties = sender.getJavaMailProperties();
        properties.put("mail.transport.protocol", "smtp");
        properties.put("mail.smtp.connectiontimeout", "10000");
        properties.put("mail.smtp.timeout", "10000");
        properties.put("mail.smtp.writetimeout", "10000");
        properties.put("mail.smtp.starttls.enable", String.valueOf(enableSsl));
        properties.put("mail.smtp.starttls.required", String.valueOf(enableSsl));

        boolean authenticate = username != null && !username.isBlank();
        properties.put("mail.smtp.auth", String.valueOf(authenticate));
        if (authenticate) {
            sender.setUsername(username);
            sender.setPassword(password);
        }
        return sender;
    }
}
