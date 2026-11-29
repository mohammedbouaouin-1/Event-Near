package ma.eventnear.repository;

import ma.eventnear.domain.entity.EventService;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface EventServiceRepository extends JpaRepository<EventService, Long> {
    Optional<EventService> findByIdAndEventId(Long id, Long eventId);
}
