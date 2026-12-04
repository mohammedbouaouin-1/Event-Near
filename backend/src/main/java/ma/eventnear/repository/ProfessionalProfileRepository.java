package ma.eventnear.repository;

import jakarta.persistence.LockModeType;
import ma.eventnear.domain.entity.ProfessionalProfile;
import ma.eventnear.domain.enums.VerificationStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface ProfessionalProfileRepository extends JpaRepository<ProfessionalProfile, Long> {
    Optional<ProfessionalProfile> findByUserId(Long userId);
    Optional<ProfessionalProfile> findByUserEmailIgnoreCase(String email);
    long countByVerificationStatus(VerificationStatus status);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM ProfessionalProfile p WHERE p.id = :id")
    Optional<ProfessionalProfile> findByIdForUpdate(@Param("id") Long id);
}
