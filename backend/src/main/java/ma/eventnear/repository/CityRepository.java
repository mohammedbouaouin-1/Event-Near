package ma.eventnear.repository;

import ma.eventnear.domain.entity.City;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CityRepository extends JpaRepository<City, Long> {
    List<City> findByActiveTrueOrderByNameAsc();
}
