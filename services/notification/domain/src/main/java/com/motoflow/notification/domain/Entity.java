package com.motoflow.notification.domain;

import java.util.UUID;

public abstract class Entity {
    protected UUID id = Ids.newId();

    public UUID id() {
        return id;
    }
}
