package ma.eventnear.controller;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import ma.eventnear.dto.notification.NotificationResponse;
import ma.eventnear.service.NotificationService;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/notifications")
@RequiredArgsConstructor
@Tag(name = "Notifications", description = "Notifications internes de l'utilisateur authentifié")
public class NotificationController {

    private final NotificationService notificationService;

    @GetMapping
    @Operation(summary = "Lister mes dernières notifications")
    public List<NotificationResponse> list(Authentication auth) {
        return notificationService.listMyNotifications(auth.getName());
    }

    @GetMapping("/unread-count")
    @Operation(summary = "Compter les notifications non lues")
    public Map<String, Long> unreadCount(Authentication auth) {
        return Map.of("unreadCount", notificationService.countUnread(auth.getName()));
    }

    @PatchMapping("/{notificationId}/read")
    @Operation(summary = "Marquer une notification comme lue")
    public NotificationResponse markAsRead(Authentication auth, @PathVariable Long notificationId) {
        return notificationService.markAsRead(auth.getName(), notificationId);
    }

    @PatchMapping("/read-all")
    @Operation(summary = "Marquer toutes les notifications comme lues")
    public Map<String, Integer> markAllAsRead(Authentication auth) {
        return Map.of("updated", notificationService.markAllAsRead(auth.getName()));
    }
}
