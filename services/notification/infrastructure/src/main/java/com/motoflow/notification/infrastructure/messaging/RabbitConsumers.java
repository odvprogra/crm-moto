package com.motoflow.notification.infrastructure.messaging;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.amqp.core.BindingBuilder;
import org.springframework.amqp.core.Declarable;
import org.springframework.amqp.core.Declarables;
import org.springframework.amqp.core.FanoutExchange;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.core.MessageBuilder;
import org.springframework.amqp.core.Queue;
import org.springframework.amqp.rabbit.connection.ConnectionFactory;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.amqp.rabbit.listener.SimpleMessageListenerContainer;
import org.springframework.context.SmartLifecycle;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Consumidores de RabbitMQ con la misma topología que arma MassTransit, para convivir con los
 * servicios .NET: exchange del tipo de mensaje → exchange de la cola → cola. Cada cola tiene su
 * propio hilo, 3 reintentos (0,5 s, 2 s y 5 s) y, si sigue fallando, el mensaje va a "cola_error".
 */
public class RabbitConsumers implements SmartLifecycle {
    private static final Logger log = LoggerFactory.getLogger(RabbitConsumers.class);
    private static final long[] RETRY_DELAYS_MS = {500, 2000, 5000};
    private static final Map<String, Object> CLASSIC_QUEUE = Map.of("x-queue-type", "classic");

    private final List<Subscription<?>> subscriptions;
    private final ConnectionFactory connectionFactory;
    private final RabbitTemplate rabbit;
    private final TransactionTemplate transactions;
    private final Inbox inbox;
    private final List<SimpleMessageListenerContainer> containers = new ArrayList<>();
    private volatile boolean running;

    public RabbitConsumers(
            List<Subscription<?>> subscriptions,
            ConnectionFactory connectionFactory,
            RabbitTemplate rabbit,
            PlatformTransactionManager transactionManager,
            Inbox inbox) {
        this.subscriptions = subscriptions;
        this.connectionFactory = connectionFactory;
        this.rabbit = rabbit;
        this.transactions = new TransactionTemplate(transactionManager);
        this.inbox = inbox;
    }

    /** Exchanges, colas y enlaces que RabbitAdmin declara al conectarse. Si ya existen, no cambia nada. */
    public static Declarables topology(List<Subscription<?>> subscriptions) {
        List<Declarable> declarables = new ArrayList<>();
        for (var subscription : subscriptions) {
            var messageExchange = new FanoutExchange(subscription.messageType(), true, false);
            var queueExchange = new FanoutExchange(subscription.queue(), true, false);
            var queue = new Queue(subscription.queue(), true, false, false, CLASSIC_QUEUE);
            var errorExchange = new FanoutExchange(subscription.errorQueue(), true, false);
            var errorQueue = new Queue(subscription.errorQueue(), true, false, false, CLASSIC_QUEUE);

            declarables.add(messageExchange);
            declarables.add(queueExchange);
            declarables.add(queue);
            declarables.add(BindingBuilder.bind(queueExchange).to(messageExchange));
            declarables.add(BindingBuilder.bind(queue).to(queueExchange));
            declarables.add(errorExchange);
            declarables.add(errorQueue);
            declarables.add(BindingBuilder.bind(errorQueue).to(errorExchange));
        }
        return new Declarables(declarables);
    }

    @Override
    public void start() {
        for (var subscription : subscriptions) {
            var container = new SimpleMessageListenerContainer(connectionFactory);
            container.setQueueNames(subscription.queue());
            container.setPrefetchCount(16);
            container.setMissingQueuesFatal(false);
            container.setMessageListener(message -> consume(subscription, message));
            container.start();
            containers.add(container);
        }
        running = true;
        log.info("Listening on {} queues", subscriptions.size());
    }

    @Override
    public void stop() {
        containers.forEach(SimpleMessageListenerContainer::stop);
        containers.clear();
        running = false;
    }

    @Override
    public boolean isRunning() {
        return running;
    }

    @Override
    public int getPhase() {
        // Arranca después de la base de datos y antes de aceptar peticiones HTTP.
        return Integer.MAX_VALUE - 100;
    }

    void consume(Subscription<?> subscription, Message message) {
        Envelope envelope;
        try {
            envelope = Envelope.parse(message.getBody());
        } catch (RuntimeException unreadable) {
            log.error("Unreadable message on {}", subscription.queue(), unreadable);
            moveToErrorQueue(subscription, message, unreadable);
            return;
        }

        if (envelope.correlationId() != null) {
            MDC.put("correlationId", envelope.correlationId().toString());
        }
        try {
            for (int attempt = 0; ; attempt++) {
                try {
                    transactions.executeWithoutResult(status -> {
                        if (inbox.tryRecord(envelope.eventId(), subscription.queue())) {
                            subscription.handle(envelope);
                        } else {
                            log.info("Skipping duplicate {} on {}", envelope.eventId(), subscription.queue());
                        }
                    });
                    log.info("Consumed {} {}", subscription.type().getSimpleName(), envelope.eventId());
                    return;
                } catch (RuntimeException failure) {
                    if (attempt >= RETRY_DELAYS_MS.length) {
                        log.error("Giving up on {} {} after {} retries", subscription.queue(), envelope.eventId(), attempt, failure);
                        moveToErrorQueue(subscription, message, failure);
                        return;
                    }
                    log.warn("Retrying {} {} ({}): {}", subscription.queue(), envelope.eventId(), attempt + 1, failure.getMessage());
                    sleep(RETRY_DELAYS_MS[attempt]);
                }
            }
        } finally {
            MDC.remove("correlationId");
        }
    }

    private void moveToErrorQueue(Subscription<?> subscription, Message message, Exception failure) {
        Message faulted = MessageBuilder.fromMessage(message)
                .setHeader("MT-Reason", "fault")
                .setHeader("MT-Fault-ExceptionType", failure.getClass().getName())
                .setHeader("MT-Fault-Message", String.valueOf(failure.getMessage()))
                .setHeader("MT-Fault-Timestamp", Instant.now().toString())
                .build();
        rabbit.send(subscription.errorQueue(), "", faulted);
    }

    private static void sleep(long millis) {
        try {
            Thread.sleep(millis);
        } catch (InterruptedException interrupted) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Interrupted while waiting to retry", interrupted);
        }
    }

}
