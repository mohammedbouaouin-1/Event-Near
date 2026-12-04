package ma.eventnear.service;

import lombok.RequiredArgsConstructor;
import ma.eventnear.domain.entity.Notification;
import ma.eventnear.domain.entity.User;
import ma.eventnear.dto.notification.NotificationResponse;
import ma.eventnear.exception.ApiException;
import ma.eventnear.repository.NotificationRepository;
import ma.eventnear.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class NotificationService {

    private final NotificationRepository notificationRepository;
    private final UserRepository userRepository;

    @Transactional
    public void notify(User recipient, String type, String title, String message, String refType, Long refId) {
        notificationRepository.save(Notification.builder()
                .user(recipient)
                .type(type)
                .title(title)
                .message(message)
                .referenceType(refType)
                .referenceId(refId)
                .isRead(false)
                .build());
    }

    @Transactional(readOnly = true)
    public List<NotificationResponse> listMyNotifications(String email) {
        User user = requireUser(email);
        return notificationRepository.findTop30ByUserIdOrderByCreatedAtDesc(user.getId()).stream()
                .map(NotificationResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public long countUnread(String email) {
        User user = requireUser(email);
        return notificationRepository.countByUserIdAndIsReadFalse(user.getId());
    }

    @Transactional
    public NotificationResponse markAsRead(String email, Long notificationId) {
        User user = requireUser(email);
        Notification notif = notificationRepository.findByIdAndUserId(notificationId, user.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Notification introuvable"));
        notif.setIsRead(true);
        return NotificationResponse.from(notificationRepository.save(notif));
    }

    @Transactional
    public int markAllAsRead(String email) {
        User user = requireUser(email);
        return notificationRepository.markAllAsReadByUserId(user.getId());
    }

    private User requireUser(String email) {
        return userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Utilisateur introuvable"));
    }
}
