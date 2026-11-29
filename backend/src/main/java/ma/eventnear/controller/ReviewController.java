package ma.eventnear.controller;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import ma.eventnear.dto.review.ReviewCreate;
import ma.eventnear.dto.review.ReviewResponse;
import ma.eventnear.service.ReviewService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/bookings")
@RequiredArgsConstructor
@Tag(name = "Avis & Évaluations", description = "Publication d'avis vérifiés après prestation terminée")
public class ReviewController {

    private final ReviewService reviewService;

    @PostMapping("/{bookingId}/reviews")
    @Operation(summary = "Publier un avis sur une réservation terminée")
    public ResponseEntity<ReviewResponse> createReview(
            Authentication auth,
            @PathVariable Long bookingId,
            @Valid @RequestBody ReviewCreate request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(reviewService.createReview(auth.getName(), bookingId, request));
    }
}
