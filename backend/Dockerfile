# ---- 1단계: Gradle Wrapper로 jar 빌드 ----
FROM eclipse-temurin:17-jdk-alpine AS build
WORKDIR /src

# Wrapper와 빌드 설정만 먼저 복사해 의존성을 받아 두면,
# 코드만 바뀔 때 다시 다운로드하지 않음 (빌드 캐시)
COPY gradlew settings.gradle build.gradle ./
COPY gradle ./gradle
RUN chmod +x gradlew && ./gradlew dependencies --no-daemon -q > /dev/null

COPY src ./src
RUN ./gradlew bootJar --no-daemon -q -x test

# ---- 2단계: 실행용 가벼운 이미지 (JRE만 포함) ----
FROM eclipse-temurin:17-jre-alpine
WORKDIR /app
COPY --from=build /src/build/libs/app.jar app.jar

EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
