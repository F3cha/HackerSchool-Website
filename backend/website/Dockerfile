FROM eclipse-temurin:21-jdk AS build
WORKDIR /src


COPY gradlew settings.gradle build.gradle ./
COPY gradle gradle
RUN ./gradlew dependencies --no-daemon > /dev/null

COPY src src
RUN ./gradlew bootJar --no-daemon -x test


# Stage 2 - RUN
FROM eclipse-temurin:21-jre
WORKDIR /app

RUN useradd --system --uid 1001 spring && mkdir uploads && chown spring uploads

USER spring

COPY --from=build /src/build/libs/website-0.0.1-SNAPSHOT.jar app.jar

EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
