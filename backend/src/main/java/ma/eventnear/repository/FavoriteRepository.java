package ma.eventnear.repository;

import ma.eventnear.domain.entity.Favorite;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface FavoriteRepository extends JpaRepository<Favorite, Long> {
    List<Favorite> findByOrganizerIdOrderByCreatedAtDesc(Long organizerId);
    boolean existsByOrganizerIdAndProfessionalId(Long organizerId, Long professionalId);
    Optional<Favorite> findByOrganizerIdAndProfessionalId(Long organizerId, Long professionalId);
}
