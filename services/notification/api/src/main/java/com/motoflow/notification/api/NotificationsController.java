package com.motoflow.notification.api;

import com.motoflow.notification.application.NotificationService;
import com.motoflow.notification.application.Paging.PageRequest;
import com.motoflow.notification.application.Paging.PagedList;
import com.motoflow.notification.application.Ports.NotificationDto;
import com.motoflow.notification.application.Ports.NotificationQueries;
import com.motoflow.notification.domain.Roles;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/notifications")
@Tag(name = "Notificaciones")
public class NotificationsController {
    private final NotificationService notifications;
    private final NotificationQueries queries;

    public NotificationsController(NotificationService notifications, NotificationQueries queries) {
        this.notifications = notifications;
        this.queries = queries;
    }

    /** Avisos internos del usuario: los dirigidos a él y los de sus roles. */
    @GetMapping({"", "/"})
    public PagedList<NotificationDto> listMine(
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size,
            @RequestParam(required = false) Boolean unreadOnly,
            JwtAuthenticationToken authentication) {
        var user = SecurityConfiguration.currentUser(authentication);
        var roles = Roles.ALL.stream().filter(user::isInRole).toList();
        return queries.listMine(PageRequest.of(page, size), user.userId(), roles, Boolean.TRUE.equals(unreadOnly));
    }

    @PostMapping("/{id}/read")
    public ResponseEntity<Void> markRead(@PathVariable UUID id, JwtAuthenticationToken authentication) {
        notifications.markRead(id, SecurityConfiguration.currentUser(authentication));
        return ResponseEntity.noContent().build();
    }

    /** Historial de todo lo enviado (correos y avisos). Solo administración. */
    @GetMapping("/sent")
    @PreAuthorize("hasRole('Admin')")
    public PagedList<NotificationDto> listSent(
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size,
            @RequestParam(required = false) String channel,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) UUID customerId) {
        return queries.listSent(PageRequest.of(page, size), channel, status, customerId);
    }
}
