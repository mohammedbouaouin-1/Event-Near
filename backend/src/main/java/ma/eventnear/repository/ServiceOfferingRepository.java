package ma.eventnear.repository;

import ma.eventnear.domain.entity.ServiceOffering;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ServiceOfferingRepository extends JpaRepository<ServiceOffering, Long> {
    List<ServiceOffering> findByProfessionalIdOrderByCreatedAtDesc(Long professionalId);
    Optional<ServiceOffering> findByIdAndProfessionalId(Long id, Long professionalId);
    long countByProfessionalId(Long professionalId);
}
