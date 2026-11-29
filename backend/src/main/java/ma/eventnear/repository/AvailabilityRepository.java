package ma.eventnear.repository;

import ma.eventnear.domain.entity.Availability;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface AvailabilityRepository extends JpaRepository<Availability, Long> {
    List<Availability> findByProfessionalIdOrderByUnavailableDateAsc(Long professionalId);
    List<Availability> findByProfessionalIdAndUnavailableDateGreaterThanEqualOrderByUnavailableDateAsc(
            Long professionalId,
            LocalDate fromDate
    );
    boolean existsByProfessionalIdAndUnavailableDate(Long professionalId, LocalDate date);
    Optional<Availability> findByIdAndProfessionalId(Long id, Long professionalId);
    Optional<Availability> findByBookingId(Long bookingId);
}
