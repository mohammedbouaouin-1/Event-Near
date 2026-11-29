package ma.eventnear.service;

import lombok.RequiredArgsConstructor;
import ma.eventnear.domain.entity.*;
import ma.eventnear.domain.enums.BookingStatus;
import ma.eventnear.domain.enums.UserRole;
import ma.eventnear.domain.enums.VerificationStatus;
import ma.eventnear.dto.admin.AdminDtos.*;
import ma.eventnear.dto.auth.UserResponse;
import ma.eventnear.dto.review.ReviewResponse;
import ma.eventnear.exception.ApiException;
import ma.eventnear.repository.*;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.text.Normalizer;
import java.time.Instant;
import java.util.List;
import java.util.Locale;

@Service
@RequiredArgsConstructor
public class AdminService {

    private final UserRepository userRepository;
    private final ProfessionalProfileRepository profileRepository;
    private final EventRepository eventRepository;
    private final BookingRepository bookingRepository;
    private final QuoteRequestRepository quoteRequestRepository;
    private final ProposalRepository proposalRepository;
    private final ServiceOfferingRepository serviceOfferingRepository;
    private final ReviewRepository reviewRepository;
    private final CityRepository cityRepository;
    private final CategoryRepository categoryRepository;
    private final EventTypeRepository eventTypeRepository;
    private final ReviewService reviewService;
    private final NotificationService notificationService;

    @Transactional(readOnly = true)
    public GlobalStatsResponse getGlobalStats() {
        return new GlobalStatsResponse(
                userRepository.count(),
                userRepository.countByRole(UserRole.ORGANIZER),
                profileRepository.count(),
                profileRepository.countByVerificationStatus(VerificationStatus.PENDING),
                profileRepository.countByVerificationStatus(VerificationStatus.VERIFIED),
                eventRepository.count(),
                bookingRepository.count(),
                bookingRepository.countByStatus(BookingStatus.CONFIRMED)
                        + bookingRepository.countByStatus(BookingStatus.COMPLETED),
                reviewRepository.count()
        );
    }

    @Transactional(readOnly = true)
    public ProStatsResponse getProStats(String proEmail) {
        ProfessionalProfile pro = profileRepository.findByUserEmailIgnoreCase(proEmail)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Profil professionnel introuvable"));

        return new ProStatsResponse(
                serviceOfferingRepository.countByProfessionalId(pro.getId()),
                quoteRequestRepository.countByProfessionalId(pro.getId()),
                proposalRepository.countByProfessionalId(pro.getId()),
                bookingRepository.countByProfessionalIdAndStatus(pro.getId(), BookingStatus.CONFIRMED),
                bookingRepository.countByProfessionalIdAndStatus(pro.getId(), BookingStatus.COMPLETED),
                pro.getAverageRating(),
                pro.getReviewCount()
        );
    }

    @Transactional(readOnly = true)
    public List<UserResponse> listUsers() {
        return userRepository.findAll(Sort.by(Sort.Direction.DESC, "createdAt")).stream()
                .map(UserResponse::from)
                .toList();
    }

    @Transactional
    public UserResponse toggleUserActive(String adminEmail, Long userId) {
        User admin = userRepository.findByEmailIgnoreCase(adminEmail)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Administrateur introuvable"));
        User target = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Utilisateur introuvable"));

        if (admin.getId().equals(target.getId())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Vous ne pouvez pas désactiver votre propre compte");
        }

        target.setActive(!Boolean.TRUE.equals(target.getActive()));
        return UserResponse.from(userRepository.save(target));
    }

    @Transactional(readOnly = true)
    public List<AdminProfessionalItem> listProfessionals() {
        return profileRepository.findAll(Sort.by(Sort.Direction.DESC, "createdAt")).stream()
                .map(p -> new AdminProfessionalItem(
                        p.getId(),
                        p.getBusinessName(),
                        p.getUser().getFirstName() + " " + p.getUser().getLastName(),
                        p.getUser().getEmail(),
                        p.getPrimaryCity().getName(),
                        p.getVerificationStatus(),
                        p.getAverageRating(),
                        p.getReviewCount()
                ))
                .toList();
    }

    @Transactional
    public AdminProfessionalItem verifyProfessional(String adminEmail, Long professionalId, VerificationStatus status) {
        User admin = userRepository.findByEmailIgnoreCase(adminEmail)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Administrateur introuvable"));
        ProfessionalProfile profile = profileRepository.findById(professionalId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Profil professionnel introuvable"));

        profile.setVerificationStatus(status);
        profile.setVerifiedAt(status == VerificationStatus.VERIFIED ? Instant.now() : null);
        profile.setVerifiedByAdmin(admin);
        ProfessionalProfile saved = profileRepository.save(profile);

        String statusLabel = switch (status) {
            case VERIFIED -> "vérifié";
            case REJECTED -> "rejeté";
            case PENDING -> "en attente de validation";
        };
        String message = status == VerificationStatus.VERIFIED
                ? "Votre profil professionnel « " + saved.getBusinessName() + " » a été vérifié."
                : "Le statut de votre profil professionnel « " + saved.getBusinessName() + " » est désormais : " + statusLabel + ".";

        notificationService.notify(saved.getUser(), "PROFILE_VERIFICATION", "Validation du profil", message, "PROFILE", saved.getId());

        return new AdminProfessionalItem(
                saved.getId(),
                saved.getBusinessName(),
                saved.getUser().getFirstName() + " " + saved.getUser().getLastName(),
                saved.getUser().getEmail(),
                saved.getPrimaryCity().getName(),
                saved.getVerificationStatus(),
                saved.getAverageRating(),
                saved.getReviewCount()
        );
    }

    @Transactional(readOnly = true)
    public List<ReviewResponse> listAllReviews() {
        return reviewRepository.findAllByOrderByCreatedAtDesc().stream()
                .map(ReviewResponse::from)
                .toList();
    }

    @Transactional
    public ReviewResponse moderateReview(Long reviewId, ModerateReviewRequest request) {
        Review review = reviewRepository.findById(reviewId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Avis introuvable"));

        review.setModerationStatus(request.status());
        review.setModerationReason(request.reason() != null && !request.reason().isBlank() ? request.reason().trim() : null);
        Review saved = reviewRepository.save(review);

        reviewService.recalculateProfessionalRating(saved.getProfessional());
        return ReviewResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public List<AdminCityItem> listCities() {
        return cityRepository.findAll(Sort.by("name")).stream()
                .map(c -> new AdminCityItem(c.getId(), c.getName(), c.getRegion(), c.getActive()))
                .toList();
    }

    @Transactional
    public AdminCityItem createCity(CreateCityRequest request) {
        City city = cityRepository.save(City.builder()
                .name(request.name().trim())
                .region(request.region() != null ? request.region().trim() : null)
                .active(request.active() == null || request.active())
                .build());
        return new AdminCityItem(city.getId(), city.getName(), city.getRegion(), city.getActive());
    }

    @Transactional
    public AdminCityItem toggleCity(Long cityId) {
        City city = cityRepository.findById(cityId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Ville introuvable"));
        city.setActive(!Boolean.TRUE.equals(city.getActive()));
        City saved = cityRepository.save(city);
        return new AdminCityItem(saved.getId(), saved.getName(), saved.getRegion(), saved.getActive());
    }

    @Transactional(readOnly = true)
    public List<AdminCategoryItem> listCategories() {
        return categoryRepository.findAll(Sort.by("name")).stream()
                .map(c -> new AdminCategoryItem(c.getId(), c.getName(), c.getSlug(), c.getIcon(), c.getDescription(), c.getActive()))
                .toList();
    }

    @Transactional
    public AdminCategoryItem createCategory(CreateCategoryRequest request) {
        Category cat = categoryRepository.save(Category.builder()
                .name(request.name().trim())
                .slug(toSlug(request.name()))
                .icon(request.icon() != null ? request.icon().trim() : null)
                .description(request.description() != null ? request.description().trim() : null)
                .active(true)
                .build());
        return new AdminCategoryItem(cat.getId(), cat.getName(), cat.getSlug(), cat.getIcon(), cat.getDescription(), cat.getActive());
    }

    @Transactional
    public AdminCategoryItem toggleCategory(Long categoryId) {
        Category cat = categoryRepository.findById(categoryId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Catégorie introuvable"));
        cat.setActive(!Boolean.TRUE.equals(cat.getActive()));
        Category saved = categoryRepository.save(cat);
        return new AdminCategoryItem(saved.getId(), saved.getName(), saved.getSlug(), saved.getIcon(), saved.getDescription(), saved.getActive());
    }

    @Transactional(readOnly = true)
    public List<AdminEventTypeItem> listEventTypes() {
        return eventTypeRepository.findAll(Sort.by("name")).stream()
                .map(t -> new AdminEventTypeItem(t.getId(), t.getName(), t.getSlug(), t.getDescription(), t.getActive()))
                .toList();
    }

    @Transactional
    public AdminEventTypeItem createEventType(CreateEventTypeRequest request) {
        EventType et = eventTypeRepository.save(EventType.builder()
                .name(request.name().trim())
                .slug(toSlug(request.name()))
                .description(request.description() != null ? request.description().trim() : null)
                .active(true)
                .build());
        return new AdminEventTypeItem(et.getId(), et.getName(), et.getSlug(), et.getDescription(), et.getActive());
    }

    @Transactional
    public AdminEventTypeItem toggleEventType(Long eventTypeId) {
        EventType et = eventTypeRepository.findById(eventTypeId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Type d'événement introuvable"));
        et.setActive(!Boolean.TRUE.equals(et.getActive()));
        EventType saved = eventTypeRepository.save(et);
        return new AdminEventTypeItem(saved.getId(), saved.getName(), saved.getSlug(), saved.getDescription(), saved.getActive());
    }

    private String toSlug(String input) {
        String normalized = Normalizer.normalize(input.trim(), Normalizer.Form.NFD)
                .replaceAll("\\p{InCombiningDiacriticalMarks}+", "");
        return normalized.toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("(^-|-$)", "");
    }
}
