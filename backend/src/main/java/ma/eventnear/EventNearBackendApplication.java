package ma.eventnear;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class EventNearBackendApplication {

    public static void main(String[] args) {
        SpringApplication.run(EventNearBackendApplication.class, args);
    }
}
