package ma.eventnear.controller;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import ma.eventnear.dto.admin.AdminDtos;
import ma.eventnear.dto.professional.*;
import ma.eventnear.service.AdminService;
import ma.eventnear.service.ProfessionalSpaceService;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequestMapping("/api/v1/pro")
@RequiredArgsConstructor
@Tag(name = "Espace Professionnel", description = "Profil, prestations, portfolio et disponibilités")
public class ProfessionalSpaceController {

    private final ProfessionalSpaceService professionalSpaceService;
    private final AdminService adminService;

    @GetMapping("/stats")
    @Operation(summary = "Statistiques simples du professionnel")
    public AdminDtos.ProStatsResponse getMyStats(Authentication auth) {
        return adminService.getProStats(auth.getName());
    }

    @GetMapping("/profile")
    @Operation(summary = "Consulter mon profil professionnel")
    public ProfessionalDetailResponse getMyProfile(Authentication auth) {
        return professionalSpaceService.getMyProfile(auth.getName());
    }

    @PutMapping("/profile")
    @Operation(summary = "Créer ou mettre à jour mon profil et mes zones d'intervention")
    public ProfessionalDetailResponse upsertMyProfile(
            Authentication auth,
            @Valid @RequestBody ProfessionalProfileRequest request
    ) {
        return professionalSpaceService.upsertMyProfile(auth.getName(), request);
    }

    @GetMapping("/services")
    @Operation(summary = "Lister mes prestations")
    public List<ServiceOfferingResponse> listMyServices(Authentication auth) {
        return professionalSpaceService.listMyServices(auth.getName());
    }

    @PostMapping("/services")
    @Operation(summary = "Ajouter une prestation")
    public ResponseEntity<ServiceOfferingResponse> createService(
            Authentication auth,
            @Valid @RequestBody ServiceOfferingRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(professionalSpaceService.createService(auth.getName(), request));
    }

    @PutMapping("/services/{serviceId}")
    @Operation(summary = "Modifier une prestation")
    public ServiceOfferingResponse updateService(
            Authentication auth,
            @PathVariable Long serviceId,
            @Valid @RequestBody ServiceOfferingRequest request
    ) {
        return professionalSpaceService.updateService(auth.getName(), serviceId, request);
    }

    @DeleteMapping("/services/{serviceId}")
    @Operation(summary = "Supprimer une prestation")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteService(Authentication auth, @PathVariable Long serviceId) {
        professionalSpaceService.deleteService(auth.getName(), serviceId);
    }

    @PostMapping(value = "/services/{serviceId}/images", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Téléverser une photo pour une prestation (JPEG/PNG/WEBP, 5 Mo max)")
    public ResponseEntity<ServiceOfferingResponse.ServiceImageResponse> uploadImage(
            Authentication auth,
            @PathVariable Long serviceId,
            @RequestParam("file") MultipartFile file
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(professionalSpaceService.uploadServiceImage(auth.getName(), serviceId, file));
    }

    @DeleteMapping("/services/{serviceId}/images/{imageId}")
    @Operation(summary = "Supprimer une photo d'une prestation")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteImage(
            Authentication auth,
            @PathVariable Long serviceId,
            @PathVariable Long imageId
    ) {
        professionalSpaceService.deleteServiceImage(auth.getName(), serviceId, imageId);
    }

    @GetMapping("/availabilities")
    @Operation(summary = "Lister mes dates indisponibles")
    public List<AvailabilityResponse> listAvailabilities(Authentication auth) {
        return professionalSpaceService.listMyAvailabilities(auth.getName());
    }

    @PostMapping("/availabilities")
    @Operation(summary = "Bloquer une date")
    public ResponseEntity<AvailabilityResponse> blockDate(
            Authentication auth,
            @Valid @RequestBody AvailabilityRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(professionalSpaceService.blockDate(auth.getName(), request));
    }

    @DeleteMapping("/availabilities/{availabilityId}")
    @Operation(summary = "Débloquer une date bloquée manuellement")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void unblockDate(Authentication auth, @PathVariable Long availabilityId) {
        professionalSpaceService.unblockDate(auth.getName(), availabilityId);
    }
}
