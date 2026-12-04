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

import static ma.eventnear.service.ServiceSupport.trimOrNull;

@Service
@RequiredArgsConstructor
public class AdminService {

    private final UserRepository userRepository;
    private final ServiceSupport serviceSupport;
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
        User admin = serviceSupport.requireUser(adminEmail);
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
                .map(AdminProfessionalItem::from)
                .toList();
    }

    @Transactional
    public AdminProfessionalItem verifyProfessional(String adminEmail, Long professionalId, VerificationStatus status) {
        User admin = serviceSupport.requireUser(adminEmail);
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

        return AdminProfessionalItem.from(saved);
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
        review.setModerationReason(trimOrNull(request.reason()));
        Review saved = reviewRepository.save(review);

        reviewService.recalculateProfessionalRating(saved.getProfessional());
        return ReviewResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public List<AdminCityItem> listCities() {
        return cityRepository.findAll(Sort.by("name")).stream()
                .map(AdminCityItem::from)
                .toList();
    }

    @Transactional
    public AdminCityItem createCity(CreateCityRequest request) {
        City city = cityRepository.save(City.builder()
                .name(request.name().trim())
                .region(trimOrNull(request.region()))
                .active(request.active() == null || request.active())
                .build());
        return AdminCityItem.from(city);
    }

    @Transactional
    public AdminCityItem toggleCity(Long cityId) {
        City city = cityRepository.findById(cityId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Ville introuvable"));
        city.setActive(!Boolean.TRUE.equals(city.getActive()));
        return AdminCityItem.from(cityRepository.save(city));
    }

    @Transactional(readOnly = true)
    public List<AdminCategoryItem> listCategories() {
        return categoryRepository.findAll(Sort.by("name")).stream()
                .map(AdminCategoryItem::from)
                .toList();
    }

    @Transactional
    public AdminCategoryItem createCategory(CreateCategoryRequest request) {
        Category cat = categoryRepository.save(Category.builder()
                .name(request.name().trim())
                .slug(toSlug(request.name()))
                .icon(trimOrNull(request.icon()))
                .description(trimOrNull(request.description()))
                .active(true)
                .build());
        return AdminCategoryItem.from(cat);
    }

    @Transactional
    public AdminCategoryItem toggleCategory(Long categoryId) {
        Category cat = categoryRepository.findById(categoryId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Catégorie introuvable"));
        cat.setActive(!Boolean.TRUE.equals(cat.getActive()));
        return AdminCategoryItem.from(categoryRepository.save(cat));
    }

    @Transactional(readOnly = true)
    public List<AdminEventTypeItem> listEventTypes() {
        return eventTypeRepository.findAll(Sort.by("name")).stream()
                .map(AdminEventTypeItem::from)
                .toList();
    }

    @Transactional
    public AdminEventTypeItem createEventType(CreateEventTypeRequest request) {
        EventType et = eventTypeRepository.save(EventType.builder()
                .name(request.name().trim())
                .slug(toSlug(request.name()))
                .description(trimOrNull(request.description()))
                .active(true)
                .build());
        return AdminEventTypeItem.from(et);
    }

    @Transactional
    public AdminEventTypeItem toggleEventType(Long eventTypeId) {
        EventType et = eventTypeRepository.findById(eventTypeId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Type d'événement introuvable"));
        et.setActive(!Boolean.TRUE.equals(et.getActive()));
        return AdminEventTypeItem.from(eventTypeRepository.save(et));
    }

    private String toSlug(String input) {
        String normalized = Normalizer.normalize(input.trim(), Normalizer.Form.NFD)
                .replaceAll("\\p{InCombiningDiacriticalMarks}+", "");
        return normalized.toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("(^-|-$)", "");
    }
}
