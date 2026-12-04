package ma.eventnear.service;

import lombok.RequiredArgsConstructor;
import ma.eventnear.domain.entity.ProfessionalProfile;
import ma.eventnear.domain.entity.ServiceImage;
import ma.eventnear.domain.entity.ServiceOffering;
import ma.eventnear.domain.enums.PriceType;
import ma.eventnear.domain.enums.VerificationStatus;
import ma.eventnear.dto.professional.AvailabilityResponse;
import ma.eventnear.dto.professional.ProfessionalCardResponse;
import ma.eventnear.dto.professional.ProfessionalDetailResponse;
import ma.eventnear.dto.professional.ServiceOfferingResponse;
import ma.eventnear.dto.review.ReviewResponse;
import ma.eventnear.exception.ApiException;
import ma.eventnear.repository.AvailabilityRepository;
import ma.eventnear.repository.ProfessionalProfileRepository;
import ma.eventnear.repository.ServiceOfferingRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ProfessionalSearchService {

    private static final BigDecimal BUDGET_TOLERANCE = new BigDecimal("1.20");
    private static final double RATING_PRIOR_COUNT = 3.0;
    private static final double RATING_PRIOR_VALUE = 3.5;

    private final ProfessionalProfileRepository profileRepository;
    private final ServiceOfferingRepository serviceRepository;
    private final AvailabilityRepository availabilityRepository;
    private final ReviewService reviewService;

    public List<ProfessionalCardResponse> search(
            Long cityId,
            Long categoryId,
            BigDecimal maxBudget,
            LocalDate eventDate,
            BigDecimal minRating,
            String query,
            String sortBy
    ) {
        String normalizedQuery = query != null && !query.isBlank() ? query.trim().toLowerCase(Locale.ROOT) : null;

        List<ProfessionalCardResponse> results = new ArrayList<>();
        for (ProfessionalProfile profile : profileRepository.findAll()) {
            if (!Boolean.TRUE.equals(profile.getUser().getActive())
                    || profile.getVerificationStatus() == VerificationStatus.REJECTED) {
                continue;
            }
            if (cityId != null && !coversCity(profile, cityId)) {
                continue;
            }
            if (minRating != null && profile.getAverageRating().compareTo(minRating) < 0) {
                continue;
            }
            if (eventDate != null && availabilityRepository.existsByProfessionalIdAndUnavailableDate(profile.getId(), eventDate)) {
                continue;
            }

            List<ServiceOffering> activeServices = profile.getServices().stream()
                    .filter(s -> Boolean.TRUE.equals(s.getActive()))
                    .toList();

            List<ServiceOffering> matchingServices = activeServices;
            if (categoryId != null) {
                matchingServices = matchingServices.stream()
                        .filter(s -> s.getCategory().getId().equals(categoryId))
                        .toList();
                if (matchingServices.isEmpty()) {
                    continue;
                }
            }

            if (maxBudget != null && !fitsBudget(matchingServices, maxBudget)) {
                continue;
            }

            if (normalizedQuery != null && !matchesKeyword(profile, matchingServices, normalizedQuery)) {
                continue;
            }

            int score = computeRelevanceScore(profile, matchingServices, activeServices, cityId, maxBudget, eventDate);
            results.add(toCard(profile, matchingServices, activeServices, score));
        }

        sortResults(results, sortBy);
        return results;
    }

    public ProfessionalDetailResponse getPublicDetail(Long professionalId) {
        ProfessionalProfile profile = profileRepository.findById(professionalId)
                .filter(p -> Boolean.TRUE.equals(p.getUser().getActive())
                        && p.getVerificationStatus() != VerificationStatus.REJECTED)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Professionnel introuvable"));

        List<ServiceOfferingResponse> activeServices = serviceRepository
                .findByProfessionalIdOrderByCreatedAtDesc(profile.getId()).stream()
                .filter(s -> Boolean.TRUE.equals(s.getActive()))
                .map(ServiceOfferingResponse::from)
                .toList();

        List<AvailabilityResponse> upcomingUnavailable = availabilityRepository
                .findByProfessionalIdAndUnavailableDateGreaterThanEqualOrderByUnavailableDateAsc(
                        profile.getId(),
                        LocalDate.now()
                ).stream()
                .map(AvailabilityResponse::publicFrom)
                .toList();

        List<ReviewResponse> reviews = reviewService.listPublishedForProfessional(profile.getId());

        return ProfessionalDetailResponse.from(profile, activeServices, upcomingUnavailable, reviews);
    }

    public ProfessionalCardResponse toCard(ProfessionalProfile profile) {
        List<ServiceOffering> activeServices = profile.getServices().stream()
                .filter(s -> Boolean.TRUE.equals(s.getActive()))
                .toList();
        int score = computeRelevanceScore(profile, activeServices, activeServices, null, null, null);
        return toCard(profile, activeServices, activeServices, score);
    }

    private int computeRelevanceScore(
            ProfessionalProfile profile,
            List<ServiceOffering> matchingServices,
            List<ServiceOffering> allActiveServices,
            Long cityId,
            BigDecimal maxBudget,
            LocalDate eventDate
    ) {
        double geoScore;
        if (cityId == null) {
            geoScore = 15.0;
        } else if (profile.getPrimaryCity().getId().equals(cityId)) {
            geoScore = 25.0;
        } else {
            geoScore = 18.0;
        }

        double budgetScore = computeBudgetScore(matchingServices, maxBudget);
        double availabilityScore = (eventDate != null) ? 20.0 : 15.0;

        int reviewCount = profile.getReviewCount() != null ? profile.getReviewCount() : 0;
        double average = profile.getAverageRating() != null ? profile.getAverageRating().doubleValue() : 0.0;
        // Une moyenne pondérée évite de favoriser un profil avec un seul avis.
        double weightedRating = (reviewCount * average + RATING_PRIOR_COUNT * RATING_PRIOR_VALUE)
                / (reviewCount + RATING_PRIOR_COUNT);
        double ratingScore = weightedRating * 4.0;

        double qualityScore = 0.0;
        if (profile.getVerificationStatus() == VerificationStatus.VERIFIED) {
            qualityScore += 6.0;
        }
        Instant sixMonthsAgo = Instant.now().minus(180, ChronoUnit.DAYS);
        boolean hasRecentPrice = allActiveServices.stream()
                .anyMatch(s -> s.getPriceUpdatedAt() != null && s.getPriceUpdatedAt().isAfter(sixMonthsAgo));
        long photoCount = allActiveServices.stream().mapToLong(s -> s.getImages().size()).sum();
        if (photoCount >= 3 && hasRecentPrice) {
            qualityScore += 4.0;
        } else if (hasRecentPrice || photoCount >= 1) {
            qualityScore += 2.0;
        }

        return (int) Math.min(100, Math.round(geoScore + budgetScore + availabilityScore + ratingScore + qualityScore));
    }

    private boolean fitsBudget(List<ServiceOffering> services, BigDecimal budget) {
        BigDecimal limit = budget.multiply(BUDGET_TOLERANCE);
        return services.stream().anyMatch(service ->
                service.getPriceType() == PriceType.ON_QUOTE
                        || (service.getMinPrice() != null && service.getMinPrice().compareTo(limit) <= 0));
    }

    private double computeBudgetScore(List<ServiceOffering> services, BigDecimal maxBudget) {
        if (maxBudget == null) {
            return 15.0;
        }
        Optional<BigDecimal> minPrice = services.stream()
                .map(ServiceOffering::getMinPrice)
                .filter(Objects::nonNull)
                .min(Comparator.naturalOrder());

        if (minPrice.isEmpty()) {
            boolean hasOnQuote = services.stream().anyMatch(s -> s.getPriceType() == PriceType.ON_QUOTE);
            return hasOnQuote ? 12.0 : 0.0;
        }

        double price = minPrice.get().doubleValue();
        double budget = maxBudget.doubleValue();
        if (budget <= 0 || price <= budget) {
            return 25.0;
        }
        double overrunRatio = (price - budget) / budget;
        if (overrunRatio <= 0.20) {
            return 25.0 * (1.0 - (overrunRatio / 0.20));
        }
        return 0.0;
    }

    private ProfessionalCardResponse toCard(
            ProfessionalProfile profile,
            List<ServiceOffering> pricedServices,
            List<ServiceOffering> allActiveServices,
            int relevanceScore
    ) {
        BigDecimal startingPrice = pricedServices.stream()
                .map(ServiceOffering::getMinPrice)
                .filter(Objects::nonNull)
                .min(Comparator.naturalOrder())
                .orElse(null);

        List<String> orderedImages = allActiveServices.stream()
                .sorted(Comparator.comparing(ServiceOffering::getId))
                .flatMap(s -> s.getImages().stream()
                        .sorted(Comparator.comparing(ServiceImage::getIsCover).reversed()
                                .thenComparing(ServiceImage::getDisplayOrder)))
                .map(ServiceImage::getImageUrl)
                .distinct()
                .toList();
        String coverUrl = orderedImages.isEmpty() ? null : orderedImages.get(0);
        String secondaryUrl = orderedImages.size() > 1 ? orderedImages.get(1) : null;

        List<String> categories = allActiveServices.stream()
                .map(s -> s.getCategory().getName())
                .distinct()
                .sorted()
                .toList();

        Set<String> cities = new LinkedHashSet<>();
        cities.add(profile.getPrimaryCity().getName());
        profile.getAreas().forEach(a -> cities.add(a.getCity().getName()));

        return new ProfessionalCardResponse(
                profile.getId(),
                profile.getBusinessName(),
                profile.getDescription(),
                profile.getPrimaryCity().getId(),
                profile.getPrimaryCity().getName(),
                profile.getVerificationStatus(),
                profile.getAverageRating(),
                profile.getReviewCount(),
                profile.getIsDemo(),
                startingPrice,
                coverUrl,
                secondaryUrl,
                categories,
                new ArrayList<>(cities),
                relevanceScore
        );
    }

    private boolean coversCity(ProfessionalProfile profile, Long cityId) {
        if (profile.getPrimaryCity().getId().equals(cityId)) {
            return true;
        }
        return profile.getAreas().stream().anyMatch(a -> a.getCity().getId().equals(cityId));
    }

    private boolean matchesKeyword(ProfessionalProfile profile, List<ServiceOffering> services, String keyword) {
        if (containsIgnoreCase(profile.getBusinessName(), keyword)
                || containsIgnoreCase(profile.getDescription(), keyword)) {
            return true;
        }
        return services.stream().anyMatch(s ->
                containsIgnoreCase(s.getTitle(), keyword)
                        || containsIgnoreCase(s.getDescription(), keyword)
                        || containsIgnoreCase(s.getCategory().getName(), keyword)
        );
    }

    private boolean containsIgnoreCase(String text, String keyword) {
        return text != null && text.toLowerCase(Locale.ROOT).contains(keyword);
    }

    private void sortResults(List<ProfessionalCardResponse> results, String sortBy) {
        if ("price_asc".equalsIgnoreCase(sortBy) || "price".equalsIgnoreCase(sortBy)) {
            results.sort(Comparator.comparing(
                    ProfessionalCardResponse::startingPrice,
                    Comparator.nullsLast(Comparator.naturalOrder())
            ));
        } else if ("price_desc".equalsIgnoreCase(sortBy)) {
            results.sort(Comparator.comparing(
                    ProfessionalCardResponse::startingPrice,
                    Comparator.nullsLast(Comparator.reverseOrder())
            ));
        } else if ("rating".equalsIgnoreCase(sortBy)) {
            results.sort(Comparator
                    .comparing(ProfessionalCardResponse::averageRating, Comparator.reverseOrder())
                    .thenComparing(ProfessionalCardResponse::reviewCount, Comparator.reverseOrder()));
        } else {
            results.sort(Comparator
                    .comparing(ProfessionalCardResponse::relevanceScore, Comparator.reverseOrder())
                    .thenComparing(ProfessionalCardResponse::averageRating, Comparator.reverseOrder())
                    .thenComparing(ProfessionalCardResponse::businessName, String.CASE_INSENSITIVE_ORDER));
        }
    }
}
