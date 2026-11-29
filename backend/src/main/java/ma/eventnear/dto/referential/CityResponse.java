package ma.eventnear.dto.referential;

import ma.eventnear.domain.entity.City;

public record CityResponse(Long id, String name, String region) {
    public static CityResponse from(City city) {
        return new CityResponse(city.getId(), city.getName(), city.getRegion());
    }
}
