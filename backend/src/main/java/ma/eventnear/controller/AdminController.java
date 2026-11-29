package ma.eventnear.controller;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import ma.eventnear.dto.admin.AdminDtos.*;
import ma.eventnear.dto.auth.UserResponse;
import ma.eventnear.dto.review.ReviewResponse;
import ma.eventnear.service.AdminService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/admin")
@RequiredArgsConstructor
@Tag(name = "Administration", description = "Validation des professionnels, référentiels, modération et statistiques")
public class AdminController {

    private final AdminService adminService;

    @GetMapping("/stats")
    @Operation(summary = "Statistiques globales de la plateforme")
    public GlobalStatsResponse getStats() {
        return adminService.getGlobalStats();
    }

    @GetMapping("/users")
    @Operation(summary = "Lister les utilisateurs")
    public List<UserResponse> listUsers() {
        return adminService.listUsers();
    }

    @PatchMapping("/users/{userId}/toggle-active")
    @Operation(summary = "Activer ou désactiver un compte utilisateur")
    public UserResponse toggleUser(Authentication auth, @PathVariable Long userId) {
        return adminService.toggleUserActive(auth.getName(), userId);
    }

    @GetMapping("/professionals")
    @Operation(summary = "Lister tous les profils professionnels")
    public List<AdminProfessionalItem> listProfessionals() {
        return adminService.listProfessionals();
    }

    @PatchMapping("/professionals/{professionalId}/verify")
    @Operation(summary = "Valider ou rejeter un profil professionnel")
    public AdminProfessionalItem verifyProfessional(
            Authentication auth,
            @PathVariable Long professionalId,
            @Valid @RequestBody VerifyProfessionalRequest request
    ) {
        return adminService.verifyProfessional(auth.getName(), professionalId, request.status());
    }

    @GetMapping("/reviews")
    @Operation(summary = "Lister tous les avis pour modération")
    public List<ReviewResponse> listReviews() {
        return adminService.listAllReviews();
    }

    @PatchMapping("/reviews/{reviewId}/moderate")
    @Operation(summary = "Modérer un avis (PUBLISHED, FLAGGED, HIDDEN)")
    public ReviewResponse moderateReview(
            @PathVariable Long reviewId,
            @Valid @RequestBody ModerateReviewRequest request
    ) {
        return adminService.moderateReview(reviewId, request);
    }

    @GetMapping("/cities")
    public List<AdminCityItem> listCities() {
        return adminService.listCities();
    }

    @PostMapping("/cities")
    public ResponseEntity<AdminCityItem> createCity(@Valid @RequestBody CreateCityRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(adminService.createCity(request));
    }

    @PatchMapping("/cities/{cityId}/toggle")
    public AdminCityItem toggleCity(@PathVariable Long cityId) {
        return adminService.toggleCity(cityId);
    }

    @GetMapping("/categories")
    public List<AdminCategoryItem> listCategories() {
        return adminService.listCategories();
    }

    @PostMapping("/categories")
    public ResponseEntity<AdminCategoryItem> createCategory(@Valid @RequestBody CreateCategoryRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(adminService.createCategory(request));
    }

    @PatchMapping("/categories/{categoryId}/toggle")
    public AdminCategoryItem toggleCategory(@PathVariable Long categoryId) {
        return adminService.toggleCategory(categoryId);
    }

    @GetMapping("/event-types")
    public List<AdminEventTypeItem> listEventTypes() {
        return adminService.listEventTypes();
    }

    @PostMapping("/event-types")
    public ResponseEntity<AdminEventTypeItem> createEventType(@Valid @RequestBody CreateEventTypeRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(adminService.createEventType(request));
    }

    @PatchMapping("/event-types/{eventTypeId}/toggle")
    public AdminEventTypeItem toggleEventType(@PathVariable Long eventTypeId) {
        return adminService.toggleEventType(eventTypeId);
    }
}
