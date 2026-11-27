package com.motoflow.notification.infrastructure.persistence;

import com.motoflow.notification.application.Ports.DomainEventDispatcher;
import com.motoflow.notification.application.Ports.UnitOfWork;
import com.motoflow.notification.domain.DomainEvent;
import java.util.List;
import java.util.function.Supplier;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/** Una transacción de base de datos. Si ya hay una abierta (por ejemplo la del consumidor), se suma a ella. */
@Component
public class SpringUnitOfWork implements UnitOfWork {
    private final TransactionTemplate transactions;

    public SpringUnitOfWork(PlatformTransactionManager transactionManager) {
        this.transactions = new TransactionTemplate(transactionManager);
    }

    @Override
    public <T> T execute(Supplier<T> work) {
        return transactions.execute(status -> work.get());
    }

    /** Los eventos de dominio se publican dentro del proceso; Notification no publica eventos de integración. */
    @Component
    public static class SpringDomainEventDispatcher implements DomainEventDispatcher {
        private static final Logger log = LoggerFactory.getLogger(SpringDomainEventDispatcher.class);
        private final ApplicationEventPublisher publisher;

        public SpringDomainEventDispatcher(ApplicationEventPublisher publisher) {
            this.publisher = publisher;
        }

        @Override
        public void dispatch(List<DomainEvent> events) {
            for (var event : events) {
                log.debug("Domain event {}", event);
                publisher.publishEvent(event);
            }
        }
    }
}
