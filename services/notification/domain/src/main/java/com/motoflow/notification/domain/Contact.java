package com.motoflow.notification.domain;

import java.time.Instant;
import java.util.UUID;

/** Copia mínima del cliente (contacts_ref), mantenida con los eventos de Sales. */
public class Contact extends AggregateRoot {
    private String fullName = "";
    private String email;
    private String phone = "";
    private Instant updatedAt;

    protected Contact() {
    }

    public static Contact create(UUID customerId, Instant now) {
        var contact = new Contact();
        contact.id = customerId;
        contact.updatedAt = now;
        return contact;
    }

    public void update(String fullName, String phone, String email, Instant now) {
        this.fullName = fullName;
        this.phone = phone;
        this.email = Guard.optional(email);
        this.updatedAt = now;
    }

    public String fullName() {
        return fullName;
    }

    public String email() {
        return email;
    }

    public String phone() {
        return phone;
    }

    public Instant updatedAt() {
        return updatedAt;
    }
}
