package ma.eventnear.repository;

import ma.eventnear.domain.entity.EventType;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface EventTypeRepository extends JpaRepository<EventType, Long> {
    List<EventType> findByActiveTrueOrderByNameAsc();
}
