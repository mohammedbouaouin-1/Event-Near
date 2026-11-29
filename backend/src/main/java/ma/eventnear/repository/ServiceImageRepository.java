package ma.eventnear.repository;

import ma.eventnear.domain.entity.ServiceImage;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface ServiceImageRepository extends JpaRepository<ServiceImage, Long> {
    Optional<ServiceImage> findByIdAndServiceId(Long id, Long serviceId);
}
