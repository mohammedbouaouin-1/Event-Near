package ma.eventnear.dto.review;

import ma.eventnear.domain.entity.Review;
import ma.eventnear.domain.enums.ModerationStatus;

import java.time.Instant;

public record ReviewResponse(
        Long id,
        Long bookingId,
        Long professionalId,
        String professionalName,
        String organizerName,
        Integer rating,
        String comment,
        ModerationStatus moderationStatus,
        String moderationReason,
        Instant createdAt
) {
    public static ReviewResponse from(Review review) {
        return new ReviewResponse(
                review.getId(),
                review.getBooking().getId(),
                review.getProfessional().getId(),
                review.getProfessional().getBusinessName(),
                review.getOrganizer().getFirstName() + " " + review.getOrganizer().getLastName(),
                review.getRating().intValue(),
                review.getComment(),
                review.getModerationStatus(),
                review.getModerationReason(),
                review.getCreatedAt()
        );
    }
}
