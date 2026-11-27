package com.motoflow.notification.domain;

import java.util.List;

/** Roles emitidos por Identity en el claim "role" del JWT. */
public final class Roles {
    public static final String ADMIN = "Admin";
    public static final String SALES = "Sales";
    public static final String RECEPTIONIST = "Receptionist";
    public static final String TECHNICIAN = "Technician";
    public static final String WORKSHOP_MANAGER = "WorkshopManager";

    public static final List<String> ALL = List.of(ADMIN, SALES, RECEPTIONIST, TECHNICIAN, WORKSHOP_MANAGER);

    private Roles() {
    }
}
