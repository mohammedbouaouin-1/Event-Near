package ma.eventnear.dto.professional;

import ma.eventnear.domain.entity.Availability;
import ma.eventnear.domain.enums.AvailabilityStatus;

import java.time.LocalDate;

public record AvailabilityResponse(
        Long id,
        LocalDate unavailableDate,
        AvailabilityStatus status,
        String note
) {
    public static AvailabilityResponse from(Availability availability) {
        return new AvailabilityResponse(
                availability.getId(),
                availability.getUnavailableDate(),
                availability.getStatus(),
                availability.getNote()
        );
    }

    public static AvailabilityResponse publicFrom(Availability availability) {
        return new AvailabilityResponse(
                availability.getId(),
                availability.getUnavailableDate(),
                availability.getStatus(),
                null
        );
    }
}
