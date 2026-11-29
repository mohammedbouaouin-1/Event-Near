package ma.eventnear.dto.booking;

import jakarta.validation.constraints.NotBlank;

public record CancelBookingRequest(
        @NotBlank(message = "Veuillez indiquer le motif d'annulation")
        String reason
) {}
