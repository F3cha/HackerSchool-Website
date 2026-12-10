package hackerschool.website.privacy;

import hackerschool.website.auth.domain.ExternalUser;
import hackerschool.website.auth.repository.ExternalUserRepository;
import hackerschool.website.user.domain.Admin;
import hackerschool.website.user.domain.Client;
import hackerschool.website.user.domain.Member;
import hackerschool.website.user.domain.User;
import hackerschool.website.user.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.security.crypto.password.PasswordEncoder;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.LocalDateTime;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
		"spring.datasource.url=jdbc:h2:mem:privacy;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
		"spring.jpa.hibernate.ddl-auto=create-drop"
})
class MyDataFlowTest {

	private static final JsonMapper JSON = JsonMapper.builder().build();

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
	void userEditsExportsAndDeletesTheirAccount() throws Exception {
		String run = UUID.randomUUID().toString().substring(0, 8);
		String admin = token(save(new Admin("Admin", "admin-" + run + "@example.com", null, null, null, null)));
		Client carlaUser = new Client("Carla", "carla-" + run + "@example.com", null);
		String carla = token(save(carlaUser));
		long workshop = publishedActivity(admin, "Arduino 101");
		json(send("POST", "/api/activities/" + workshop + "/participations", carla, null), 201);
		assertEquals(9, json(send("GET", "/api/activities/" + workshop, null, null), 200).get("freeSeats").asInt());

		// Name and phone change; the email stays; a client's bio is ignored
		JsonNode edited = json(send("PUT", "/api/users/me", carla, "{\"name\":\"Carla S.\",\"phoneNumber\":\"912345678\",\"bio\":\"hi\"}"), 200);
		assertEquals("Carla S.", edited.get("name").asString());
		assertEquals("912345678", edited.get("phoneNumber").asString());
		assertEquals(carlaUser.getEmail(), edited.get("email").asString());
		assertTrue(edited.get("bio").isNull());
		assertEquals(400, send("PUT", "/api/users/me", carla, "{\"name\":\"  \"}").statusCode());

		// The export has the profile and the registration, and never the password
		HttpResponse<String> exportResponse = send("GET", "/api/users/me/export", carla, null);
		JsonNode export = json(exportResponse, 200);
		assertEquals("Carla S.", export.get("profile").get("name").asString());
		assertEquals("Arduino 101", export.get("workshopRegistrations").get(0).get("workshop").asString());
		assertTrue(!exportResponse.body().toLowerCase().contains("password"));
		assertEquals(401, send("GET", "/api/users/me/export", null, null).statusCode());

		// Deleting needs the right password (400, not 401, so the session isn't dropped)
		assertEquals(400, send("DELETE", "/api/users/me", carla, "{\"password\":\"wrong\"}").statusCode());
		assertEquals(204, send("DELETE", "/api/users/me", carla, "{\"password\":\"password123\"}").statusCode());

		// Gone: can't log in, the token no longer works, and the seat is free again
		assertEquals(401, login(carlaUser.getEmail()).statusCode());
		assertEquals(404, send("GET", "/api/auth/me", carla, null).statusCode());
		assertEquals(10, json(send("GET", "/api/activities/" + workshop, null, null), 200).get("freeSeats").asInt());
		assertEquals("CANCELLED", json(send("GET", "/api/activities/" + workshop + "/participations", admin, null), 200)
				.get(0).get("status").asString());
	}

	@Test
	void memberEditsTheirBioAndTheLastAdminCantLeave() throws Exception {
		String run = UUID.randomUUID().toString().substring(0, 8);
		String ana = token(save(new Member("Ana", "ana-" + run + "@example.com", null, null, null, null)));
		assertEquals("Builds robots", json(send("PUT", "/api/users/me", ana, "{\"name\":\"Ana\",\"bio\":\"Builds robots\"}"), 200)
				.get("bio").asString());

		// Only this test's admin is left, so it can't delete itself
		userRepository.findAllByType(Admin.class).forEach(userRepository::delete);
		Admin onlyAdmin = new Admin("Only admin", "only-" + run + "@example.com", null, null, null, null);
		String only = token(save(onlyAdmin));
		assertEquals(409, send("DELETE", "/api/users/me", only, "{\"password\":\"password123\"}").statusCode());

		save(new Admin("Second admin", "second-" + run + "@example.com", null, null, null, null));
		assertEquals(204, send("DELETE", "/api/users/me", only, "{\"password\":\"password123\"}").statusCode());
	}

	private long publishedActivity(String admin, String name) throws Exception {
		LocalDateTime start = LocalDateTime.now().plusDays(7).withNano(0);
		String body = "{\"name\":\"" + name + "\",\"startingTime\":\"" + start + "\",\"endingTime\":\"" + start.plusHours(2)
				+ "\",\"applicationDeadline\":\"" + start.minusDays(1) + "\",\"capacity\":10,\"priceCents\":0}";
		long id = json(send("POST", "/api/activities", admin, body), 201).get("id").asLong();
		json(send("POST", "/api/activities/" + id + "/publish", admin, null), 200);
		return id;
	}

	private User save(User user) {
		userRepository.save(user);
		externalUserRepository.save(new ExternalUser(user, passwordEncoder.encode("password123")));
		return user;
	}

	private HttpResponse<String> login(String email) throws Exception {
		return send("POST", "/api/auth/login", null, "{\"email\":\"" + email + "\",\"password\":\"password123\"}");
	}

	private String token(User user) throws Exception {
		return json(login(user.getEmail()), 200).get("accessToken").asString();
	}

	private static JsonNode json(HttpResponse<String> response, int expectedStatus) {
		assertEquals(expectedStatus, response.statusCode(), response.body());
		return JSON.readTree(response.body());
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
