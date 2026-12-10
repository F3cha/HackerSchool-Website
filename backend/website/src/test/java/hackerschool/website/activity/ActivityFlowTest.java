package hackerschool.website.activity;

import hackerschool.website.auth.domain.ExternalUser;
import hackerschool.website.auth.repository.ExternalUserRepository;
import hackerschool.website.user.domain.Admin;
import hackerschool.website.user.domain.Client;
import hackerschool.website.user.domain.User;
import hackerschool.website.user.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.security.crypto.password.PasswordEncoder;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.io.ByteArrayOutputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
		"spring.datasource.url=jdbc:h2:mem:activities;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
		"spring.jpa.hibernate.ddl-auto=create-drop"
})
class ActivityFlowTest {

	private static final JsonMapper JSON = JsonMapper.builder().build();
	// Smallest valid PNG (1x1)
	private static final byte[] PNG = java.util.Base64.getDecoder().decode(
			"iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==");

	@LocalServerPort
	int port;

	@Autowired
	UserRepository userRepository;

	@Autowired
	ExternalUserRepository externalUserRepository;

	@Autowired
	PasswordEncoder passwordEncoder;

	private final HttpClient http = HttpClient.newHttpClient();

	@Test
	void onlyWorkshopsWithALiveRegistration() throws Exception {
		String run = UUID.randomUUID().toString().substring(0, 8);
		String admin = token(save(new Admin("Admin", "admin-" + run + "@example.com", null, null, null, null)));
		String client = token(save(new Client("Carla", "carla-" + run + "@example.com", null)));

		long paid = publishedActivity(admin, "Paid", 500);
		long free = publishedActivity(admin, "Free", 0);
		long cancelledByMe = publishedActivity(admin, "Changed my mind", 0);
		long notRegistered = publishedActivity(admin, "Not for me", 0);

		json(send("POST", "/api/activities/" + paid + "/participations", client), 201);
		json(send("POST", "/api/activities/" + free + "/participations", client), 201);
		json(send("POST", "/api/activities/" + cancelledByMe + "/participations", client), 201);
		json(send("DELETE", "/api/activities/" + cancelledByMe + "/participations/mine", client), 200);

		// Awaiting payment and confirmed are in; a cancelled registration and no registration are not
		JsonNode mine = json(send("GET", "/api/activities/mine", client), 200);
		assertTrue(containsId(mine, paid));
		assertTrue(containsId(mine, free));
		assertFalse(containsId(mine, cancelledByMe));
		assertFalse(containsId(mine, notRegistered));

		assertEquals(401, send("GET", "/api/activities/mine", null).statusCode());
	}

	@Test
	void adminSetsAndRemovesTheWorkshopPhoto() throws Exception {
		String run = UUID.randomUUID().toString().substring(0, 8);
		String admin = token(save(new Admin("Admin", "admin-" + run + "@example.com", null, null, null, null)));
		String client = token(save(new Client("Carla", "carla-" + run + "@example.com", null)));
		long id = publishedActivity(admin, "With photo", 0);

		assertEquals(403, upload("/api/activities/" + id + "/photo", client, "image/png").statusCode());
		assertEquals(400, upload("/api/activities/" + id + "/photo", admin, "text/html").statusCode());

		String url = json(upload("/api/activities/" + id + "/photo", admin, "image/png"), 200).get("photoUrl").asString();
		assertTrue(url.startsWith("/files/activities/"));
		// The stored file is served publicly
		assertEquals(200, send("GET", url, null).statusCode());

		// A new photo replaces the old file
		String replaced = json(upload("/api/activities/" + id + "/photo", admin, "image/png"), 200).get("photoUrl").asString();
		assertFalse(replaced.equals(url));
		assertEquals(404, send("GET", url, null).statusCode());

		JsonNode removed = json(send("DELETE", "/api/activities/" + id + "/photo", admin), 200);
		assertNull(removed.get("photoUrl").asString(null));
		assertEquals(404, send("GET", replaced, null).statusCode());
	}

	private HttpResponse<String> upload(String path, String bearer, String contentType) throws Exception {
		String boundary = "----test" + UUID.randomUUID();
		ByteArrayOutputStream body = new ByteArrayOutputStream();
		body.write(("--" + boundary + "\r\nContent-Disposition: form-data; name=\"photo\"; filename=\"p.png\"\r\n"
				+ "Content-Type: " + contentType + "\r\n\r\n").getBytes(StandardCharsets.UTF_8));
		body.write(PNG);
		body.write(("\r\n--" + boundary + "--\r\n").getBytes(StandardCharsets.UTF_8));
		HttpRequest request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
				.header("Content-Type", "multipart/form-data; boundary=" + boundary)
				.header("Authorization", "Bearer " + bearer)
				.PUT(HttpRequest.BodyPublishers.ofByteArray(body.toByteArray()))
				.build();
		return http.send(request, HttpResponse.BodyHandlers.ofString());
	}

	private long publishedActivity(String admin, String name, long priceCents) throws Exception {
		LocalDateTime start = LocalDateTime.now().plusDays(7).withNano(0);
		String body = "{\"name\":\"" + name + "\",\"startingTime\":\"" + start + "\",\"endingTime\":\"" + start.plusHours(2)
				+ "\",\"applicationDeadline\":\"" + start.minusDays(1) + "\",\"capacity\":10,\"priceCents\":" + priceCents + "}";
		long id = json(send("POST", "/api/activities", admin, body), 201).get("id").asLong();
		json(send("POST", "/api/activities/" + id + "/publish", admin), 200);
		return id;
	}

	private User save(User user) {
		userRepository.save(user);
		externalUserRepository.save(new ExternalUser(user, passwordEncoder.encode("password123")));
		return user;
	}

	private String token(User user) throws Exception {
		JsonNode login = json(send("POST", "/api/auth/login", null,
				"{\"email\":\"" + user.getEmail() + "\",\"password\":\"password123\"}"), 200);
		return login.get("accessToken").asString();
	}

	private static boolean containsId(JsonNode array, long id) {
		for (JsonNode node : array) {
			if (node.get("id").asLong() == id) {
				return true;
			}
		}
		return false;
	}

	private static JsonNode json(HttpResponse<String> response, int expectedStatus) {
		assertEquals(expectedStatus, response.statusCode(), response.body());
		return JSON.readTree(response.body());
	}

	private HttpResponse<String> send(String method, String path, String bearer) throws Exception {
		return send(method, path, bearer, null);
	}

	private HttpResponse<String> send(String method, String path, String bearer, String json) throws Exception {
		HttpRequest.Builder request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
				.method(method, json == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(json));
		if (json != null) {
			request.header("Content-Type", "application/json");
		}
		if (bearer != null) {
			request.header("Authorization", "Bearer " + bearer);
		}
		return http.send(request.build(), HttpResponse.BodyHandlers.ofString());
	}
}
