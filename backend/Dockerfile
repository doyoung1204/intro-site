# ---- 1단계: Maven으로 jar 빌드 ----
FROM maven:3.9-eclipse-temurin-17 AS build
WORKDIR /src

# 의존성만 먼저 받아 두면, 코드만 바뀔 때 다시 다운로드하지 않음 (빌드 캐시)
COPY pom.xml .
RUN mvn -q -B dependency:go-offline

COPY src ./src
RUN mvn -q -B package -DskipTests

# ---- 2단계: 실행용 가벼운 이미지 (JRE만 포함) ----
FROM eclipse-temurin:17-jre-alpine
WORKDIR /app
COPY --from=build /src/target/app.jar app.jar

EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
