# syntax=docker/dockerfile:1
# Notification Service (Java 21 + Spring Boot). Contexto de build: services/notification.
FROM maven:3.9.11-eclipse-temurin-21-noble AS build
WORKDIR /src
COPY pom.xml .
COPY domain/ domain/
COPY application/ application/
COPY infrastructure/ infrastructure/
COPY api/ api/
# Las pruebas corren en CI y con `mvn test`; la imagen solo empaqueta.
RUN --mount=type=cache,id=maven,target=/root/.m2,sharing=locked \
    mvn -B -q package -DskipTests

FROM eclipse-temurin:21.0.9_10-jre-noble
WORKDIR /app
RUN groupadd --system app && useradd --system --gid app --no-create-home app
COPY --from=build /src/api/target/notification-service.jar app.jar
USER app
EXPOSE 8080
HEALTHCHECK --interval=10s --timeout=5s --start-period=60s --retries=6 \
    CMD ["bash", "-c", "exec 3<>/dev/tcp/127.0.0.1/8080 && printf 'GET /health HTTP/1.0\\r\\n\\r\\n' >&3 && head -n 1 <&3 | grep -q ' 200 '"]
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75", "-jar", "/app/app.jar"]
