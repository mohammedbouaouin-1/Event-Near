package ma.eventnear.repository;

import ma.eventnear.domain.entity.Review;
import ma.eventnear.domain.enums.ModerationStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ReviewRepository extends JpaRepository<Review, Long> {
    boolean existsByBookingId(Long bookingId);
    List<Review> findByProfessionalIdAndModerationStatusOrderByCreatedAtDesc(
            Long professionalId,
            ModerationStatus moderationStatus
    );
    List<Review> findAllByOrderByCreatedAtDesc();
}
