package ma.eventnear.service;

import lombok.RequiredArgsConstructor;
import ma.eventnear.domain.entity.Booking;
import ma.eventnear.domain.entity.ProfessionalProfile;
import ma.eventnear.domain.entity.Review;
import ma.eventnear.domain.entity.User;
import ma.eventnear.domain.enums.BookingStatus;
import ma.eventnear.domain.enums.ModerationStatus;
import ma.eventnear.dto.review.ReviewCreate;
import ma.eventnear.dto.review.ReviewResponse;
import ma.eventnear.exception.ApiException;
import ma.eventnear.repository.BookingRepository;
import ma.eventnear.repository.ProfessionalProfileRepository;
import ma.eventnear.repository.ReviewRepository;
import ma.eventnear.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;

@Service
@RequiredArgsConstructor
public class ReviewService {

    private final ReviewRepository reviewRepository;
    private final BookingRepository bookingRepository;
    private final UserRepository userRepository;
    private final ProfessionalProfileRepository profileRepository;
    private final NotificationService notificationService;

    @Transactional
    public ReviewResponse createReview(String organizerEmail, Long bookingId, ReviewCreate request) {
        User organizer = userRepository.findByEmailIgnoreCase(organizerEmail)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Utilisateur introuvable"));

        Booking booking = bookingRepository.findByIdAndOrganizerId(bookingId, organizer.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Réservation introuvable"));

        if (booking.getStatus() != BookingStatus.COMPLETED) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Vous ne pouvez évaluer qu'une prestation terminée");
        }
        if (reviewRepository.existsByBookingId(booking.getId())) {
            throw new ApiException(HttpStatus.CONFLICT, "Un avis a déjà été publié pour cette réservation");
        }

        String comment = request.comment() != null && !request.comment().isBlank()
                ? request.comment().trim()
                : null;

        Review review = reviewRepository.save(Review.builder()
                .booking(booking)
                .organizer(organizer)
                .professional(booking.getProfessional())
                .rating(request.rating().shortValue())
                .comment(comment)
                .moderationStatus(ModerationStatus.PUBLISHED)
                .build());

        recalculateProfessionalRating(booking.getProfessional());

        notificationService.notify(
                booking.getProfessional().getUser(),
                "REVIEW_RECEIVED",
                "Nouvel avis client",
                organizer.getFirstName() + " vous a attribué une note de " + request.rating() + "/5.",
                "REVIEW",
                review.getId()
        );

        return ReviewResponse.from(review);
    }

    @Transactional(readOnly = true)
    public List<ReviewResponse> listPublishedForProfessional(Long professionalId) {
        return reviewRepository
                .findByProfessionalIdAndModerationStatusOrderByCreatedAtDesc(professionalId, ModerationStatus.PUBLISHED)
                .stream()
                .map(ReviewResponse::from)
                .toList();
    }

    @Transactional
    public void recalculateProfessionalRating(ProfessionalProfile professional) {
        List<Review> published = reviewRepository.findByProfessionalIdAndModerationStatusOrderByCreatedAtDesc(
                professional.getId(),
                ModerationStatus.PUBLISHED
        );

        int count = published.size();
        if (count == 0) {
            professional.setAverageRating(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP));
            professional.setReviewCount(0);
        } else {
            double sum = published.stream().mapToInt(r -> r.getRating().intValue()).sum();
            BigDecimal avg = BigDecimal.valueOf(sum)
                    .divide(BigDecimal.valueOf(count), 2, RoundingMode.HALF_UP);
            professional.setAverageRating(avg);
            professional.setReviewCount(count);
        }
        profileRepository.save(professional);
    }
}
