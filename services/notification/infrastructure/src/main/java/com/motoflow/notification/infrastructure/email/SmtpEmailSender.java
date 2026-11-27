package com.motoflow.notification.infrastructure.email;

import com.motoflow.notification.application.Ports.EmailSender;
import jakarta.mail.internet.InternetAddress;
import java.nio.charset.StandardCharsets;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Component;

/** Correo por SMTP: Mailpit en desarrollo, un servidor real con STARTTLS en producción. */
@Component
public class SmtpEmailSender implements EmailSender {
    private final JavaMailSender mail;
    private final String from;

    public SmtpEmailSender(JavaMailSender mail, @Value("${motoflow.smtp.from}") String from) {
        this.mail = mail;
        this.from = from;
    }

    @Override
    public void send(String toEmail, String toName, String subject, String body) throws Exception {
        var message = mail.createMimeMessage();
        var helper = new MimeMessageHelper(message, false, StandardCharsets.UTF_8.name());
        helper.setFrom(new InternetAddress(from, "MotoFlow", StandardCharsets.UTF_8.name()));
        helper.setTo(new InternetAddress(toEmail, toName, StandardCharsets.UTF_8.name()));
        helper.setSubject(subject);
        helper.setText("Hola " + toName + ":\n\n" + body + "\n\nMotoFlow · Concesionaria y taller");
        mail.send(message);
    }
}
