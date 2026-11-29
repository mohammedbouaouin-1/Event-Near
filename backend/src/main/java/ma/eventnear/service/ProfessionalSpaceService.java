package ma.eventnear.service;

import lombok.RequiredArgsConstructor;
import ma.eventnear.domain.entity.*;
import ma.eventnear.domain.enums.AvailabilityStatus;
import ma.eventnear.domain.enums.PriceType;
import ma.eventnear.dto.professional.*;
import ma.eventnear.exception.ApiException;
import ma.eventnear.repository.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.HashSet;
import java.util.List;
import java.util.Objects;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class ProfessionalSpaceService {

    private final UserRepository userRepository;
    private final CityRepository cityRepository;
    private final CategoryRepository categoryRepository;
    private final ProfessionalProfileRepository profileRepository;
    private final ServiceOfferingRepository serviceRepository;
    private final ServiceImageRepository imageRepository;
    private final AvailabilityRepository availabilityRepository;
    private final FileStorageService fileStorageService;
    private final ReviewService reviewService;

    @Transactional(readOnly = true)
    public ProfessionalDetailResponse getMyProfile(String email) {
        ProfessionalProfile profile = requireProfileByEmail(email);
        return toDetailResponse(profile);
    }

    @Transactional
    public ProfessionalDetailResponse upsertMyProfile(String email, ProfessionalProfileRequest request) {
        User user = userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Utilisateur introuvable"));

        City primaryCity = cityRepository.findById(request.primaryCityId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Ville principale introuvable"));

        ProfessionalProfile profile = profileRepository.findByUserId(user.getId())
                .orElseGet(() -> ProfessionalProfile.builder().user(user).build());

        profile.setBusinessName(request.businessName().trim());
        profile.setDescription(trimOrNull(request.description()));
        profile.setPrimaryCity(primaryCity);
        profile.setAddress(trimOrNull(request.address()));
        profile.setWebsiteUrl(trimOrNull(request.websiteUrl()));
        profile.setInstagramHandle(trimOrNull(request.instagramHandle()));

        profile = profileRepository.save(profile);

        profile.getAreas().clear();
        profileRepository.flush();

        if (request.areas() != null) {
            Set<Long> seenCities = new HashSet<>();
            for (ProfessionalProfileRequest.AreaRequest areaReq : request.areas()) {
                if (!seenCities.add(areaReq.cityId())) {
                    continue;
                }
                City areaCity = cityRepository.findById(areaReq.cityId())
                        .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Ville de zone introuvable"));

                profile.getAreas().add(ProfessionalArea.builder()
                        .professional(profile)
                        .city(areaCity)
                        .travelFee(areaReq.travelFee())
                        .note(trimOrNull(areaReq.note()))
                        .build());
            }
        }

        ProfessionalProfile saved = profileRepository.save(profile);
        return toDetailResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<ServiceOfferingResponse> listMyServices(String email) {
        ProfessionalProfile profile = requireProfileByEmail(email);
        return serviceRepository.findByProfessionalIdOrderByCreatedAtDesc(profile.getId()).stream()
                .map(ServiceOfferingResponse::from)
                .toList();
    }

    @Transactional
    public ServiceOfferingResponse createService(String email, ServiceOfferingRequest request) {
        ProfessionalProfile profile = requireProfileByEmail(email);
        validatePricing(request.priceType(), request.minPrice(), request.maxPrice());

        Category category = categoryRepository.findById(request.categoryId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Catégorie introuvable"));

        ServiceOffering service = ServiceOffering.builder()
                .professional(profile)
                .category(category)
                .title(request.title().trim())
                .description(trimOrNull(request.description()))
                .priceType(request.priceType())
                .minPrice(request.priceType() == PriceType.ON_QUOTE ? null : request.minPrice())
                .maxPrice(request.priceType() == PriceType.ON_QUOTE ? null : request.maxPrice())
                .priceUpdatedAt(Instant.now())
                .active(request.active() == null || request.active())
                .build();

        return ServiceOfferingResponse.from(serviceRepository.save(service));
    }

    @Transactional
    public ServiceOfferingResponse updateService(String email, Long serviceId, ServiceOfferingRequest request) {
        ProfessionalProfile profile = requireProfileByEmail(email);
        validatePricing(request.priceType(), request.minPrice(), request.maxPrice());

        ServiceOffering service = serviceRepository.findByIdAndProfessionalId(serviceId, profile.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Prestation introuvable"));

        Category category = categoryRepository.findById(request.categoryId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Catégorie introuvable"));

        BigDecimal newMin = request.priceType() == PriceType.ON_QUOTE ? null : request.minPrice();
        BigDecimal newMax = request.priceType() == PriceType.ON_QUOTE ? null : request.maxPrice();

        boolean priceChanged = service.getPriceType() != request.priceType()
                || !Objects.equals(service.getMinPrice(), newMin)
                || !Objects.equals(service.getMaxPrice(), newMax);

        service.setCategory(category);
        service.setTitle(request.title().trim());
        service.setDescription(trimOrNull(request.description()));
        service.setPriceType(request.priceType());
        service.setMinPrice(newMin);
        service.setMaxPrice(newMax);
        if (priceChanged) {
            service.setPriceUpdatedAt(Instant.now());
        }
        if (request.active() != null) {
            service.setActive(request.active());
        }

        return ServiceOfferingResponse.from(serviceRepository.save(service));
    }

    @Transactional
    public void deleteService(String email, Long serviceId) {
        ProfessionalProfile profile = requireProfileByEmail(email);
        ServiceOffering service = serviceRepository.findByIdAndProfessionalId(serviceId, profile.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Prestation introuvable"));

        for (ServiceImage img : service.getImages()) {
            fileStorageService.deleteIfExists(img.getStorageKey());
        }
        serviceRepository.delete(service);
    }

    @Transactional
    public ServiceOfferingResponse.ServiceImageResponse uploadServiceImage(
            String email,
            Long serviceId,
            MultipartFile file
    ) {
        ProfessionalProfile profile = requireProfileByEmail(email);
        ServiceOffering service = serviceRepository.findByIdAndProfessionalId(serviceId, profile.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Prestation introuvable"));

        FileStorageService.StoredFile stored = fileStorageService.storeServiceImage(file);
        boolean isFirst = service.getImages().isEmpty();

        ServiceImage image = ServiceImage.builder()
                .service(service)
                .imageUrl(stored.publicUrl())
                .storageKey(stored.storageKey())
                .displayOrder(service.getImages().size())
                .isCover(isFirst)
                .build();

        return ServiceOfferingResponse.ServiceImageResponse.from(imageRepository.save(image));
    }

    @Transactional
    public void deleteServiceImage(String email, Long serviceId, Long imageId) {
        ProfessionalProfile profile = requireProfileByEmail(email);
        ServiceOffering service = serviceRepository.findByIdAndProfessionalId(serviceId, profile.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Prestation introuvable"));

        ServiceImage image = imageRepository.findByIdAndServiceId(imageId, service.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Image introuvable"));

        fileStorageService.deleteIfExists(image.getStorageKey());
        service.getImages().remove(image);
        imageRepository.delete(image);
    }

    @Transactional(readOnly = true)
    public List<AvailabilityResponse> listMyAvailabilities(String email) {
        ProfessionalProfile profile = requireProfileByEmail(email);
        return availabilityRepository.findByProfessionalIdOrderByUnavailableDateAsc(profile.getId()).stream()
                .map(AvailabilityResponse::from)
                .toList();
    }

    @Transactional
    public AvailabilityResponse blockDate(String email, AvailabilityRequest request) {
        ProfessionalProfile profile = requireProfileByEmail(email);

        if (availabilityRepository.existsByProfessionalIdAndUnavailableDate(profile.getId(), request.unavailableDate())) {
            throw new ApiException(HttpStatus.CONFLICT, "Cette date est déjà marquée comme indisponible");
        }

        Availability availability = Availability.builder()
                .professional(profile)
                .unavailableDate(request.unavailableDate())
                .status(AvailabilityStatus.BLOCKED_MANUAL)
                .note(trimOrNull(request.note()))
                .build();

        return AvailabilityResponse.from(availabilityRepository.save(availability));
    }

    @Transactional
    public void unblockDate(String email, Long availabilityId) {
        ProfessionalProfile profile = requireProfileByEmail(email);
        Availability availability = availabilityRepository.findByIdAndProfessionalId(availabilityId, profile.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Indisponibilité introuvable"));

        if (availability.getStatus() == AvailabilityStatus.BOOKED) {
            throw new ApiException(HttpStatus.CONFLICT, "Impossible de libérer une date liée à une réservation confirmée");
        }

        availabilityRepository.delete(availability);
    }

    private ProfessionalProfile requireProfileByEmail(String email) {
        return profileRepository.findByUserEmailIgnoreCase(email)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Veuillez d'abord compléter votre profil professionnel"));
    }

    private ProfessionalDetailResponse toDetailResponse(ProfessionalProfile profile) {
        List<ServiceOfferingResponse> services = serviceRepository
                .findByProfessionalIdOrderByCreatedAtDesc(profile.getId()).stream()
                .map(ServiceOfferingResponse::from)
                .toList();

        List<AvailabilityResponse> availabilities = availabilityRepository
                .findByProfessionalIdAndUnavailableDateGreaterThanEqualOrderByUnavailableDateAsc(
                        profile.getId(),
                        LocalDate.now()
                ).stream()
                .map(AvailabilityResponse::from)
                .toList();

        return ProfessionalDetailResponse.from(
                profile,
                services,
                availabilities,
                reviewService.listPublishedForProfessional(profile.getId())
        );
    }

    private void validatePricing(PriceType priceType, BigDecimal minPrice, BigDecimal maxPrice) {
        if (priceType != PriceType.ON_QUOTE && minPrice == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Un tarif minimum est requis pour ce type de tarification");
        }
        if (minPrice != null && maxPrice != null && maxPrice.compareTo(minPrice) < 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Le tarif maximum doit être supérieur ou égal au tarif minimum");
        }
    }

    private String trimOrNull(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
