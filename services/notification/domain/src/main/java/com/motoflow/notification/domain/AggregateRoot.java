package com.motoflow.notification.domain;

import java.util.ArrayList;
import java.util.List;

public abstract class AggregateRoot extends Entity {
    private final transient List<DomainEvent> domainEvents = new ArrayList<>();

    protected void raise(DomainEvent event) {
        domainEvents.add(event);
    }

    /** Devuelve los eventos pendientes y los limpia. */
    public List<DomainEvent> pullDomainEvents() {
        var events = List.copyOf(domainEvents);
        domainEvents.clear();
        return events;
    }
}
