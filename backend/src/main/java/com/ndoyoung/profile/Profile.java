package com.ndoyoung.profile;

import java.util.List;

/**
 * 자기소개 페이지에 보여줄 데이터.
 * src/main/resources/profile.json 의 구조와 1:1로 대응합니다.
 */
public record Profile(
        String name,
        String tagline,
        String about,
        String values,
        List<Link> links,
        List<String> skills,
        List<Experience> experiences,
        List<Project> projects
) {
    public record Link(String label, String url) {}

    public record Experience(String period, String title, String description) {}

    public record Project(String title, String description, String url) {}
}
