package com.ndoyoung.profile;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.io.InputStream;
import org.springframework.core.io.ClassPathResource;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class ProfileController {

    private final Profile profile;

    // 서버가 켜질 때 profile.json 을 한 번 읽어 둡니다.
    public ProfileController(ObjectMapper objectMapper) throws IOException {
        try (InputStream in = new ClassPathResource("profile.json").getInputStream()) {
            this.profile = objectMapper.readValue(in, Profile.class);
        }
    }

    @GetMapping("/profile")
    public Profile getProfile() {
        return profile;
    }

    @GetMapping("/health")
    public String health() {
        return "ok";
    }
}
