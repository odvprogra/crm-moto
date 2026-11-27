package com.motoflow.notification.infrastructure.persistence;

import com.motoflow.notification.application.Ports.ContactRepository;
import com.motoflow.notification.application.Ports.NotificationRepository;
import com.motoflow.notification.domain.Contact;
import com.motoflow.notification.domain.Notification;
import com.motoflow.notification.domain.NotificationChannel;
import com.motoflow.notification.domain.NotificationRead;
import com.motoflow.notification.domain.NotificationStatus;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Repository;

/** Escrituras con JPA (Hibernate): los agregados se cargan, cambian y se guardan al cerrar la transacción. */
public final class JpaRepositories {
    private JpaRepositories() {
    }

    @Repository
    public static class JpaContactRepository implements ContactRepository {
        @PersistenceContext
        private EntityManager entityManager;

        @Override
        public Optional<Contact> get(UUID id) {
            return Optional.ofNullable(entityManager.find(Contact.class, id));
        }

        @Override
        public void add(Contact contact) {
            entityManager.persist(contact);
        }
    }

    @Repository
    public static class JpaNotificationRepository implements NotificationRepository {
        @PersistenceContext
        private EntityManager entityManager;

        @Override
        public Optional<Notification> get(UUID id) {
            return Optional.ofNullable(entityManager.find(Notification.class, id));
        }

        @Override
        public List<Notification> listPendingEmails(int limit) {
            return entityManager.createQuery(
                            "select n from Notification n where n.channel = :channel and n.status = :status order by n.createdAt",
                            Notification.class)
                    .setParameter("channel", NotificationChannel.EMAIL)
                    .setParameter("status", NotificationStatus.PENDING)
                    .setMaxResults(limit)
                    .getResultList();
        }

        @Override
        public boolean hasRead(UUID notificationId, UUID userId) {
            return !entityManager.createQuery(
                            "select r.id from NotificationRead r where r.notificationId = :notificationId and r.userId = :userId",
                            UUID.class)
                    .setParameter("notificationId", notificationId)
                    .setParameter("userId", userId)
                    .setMaxResults(1)
                    .getResultList()
                    .isEmpty();
        }

        @Override
        public void add(Notification notification) {
            entityManager.persist(notification);
        }

        @Override
        public void addRead(NotificationRead read) {
            entityManager.persist(read);
        }
    }
}
