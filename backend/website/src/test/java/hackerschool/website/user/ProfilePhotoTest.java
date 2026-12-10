package hackerschool.website.user;

import hackerschool.website.auth.domain.ExternalUser;
import hackerschool.website.auth.repository.ExternalUserRepository;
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

import java.io.ByteArrayOutputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
		"spring.datasource.url=jdbc:h2:mem:profile;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
		"spring.jpa.hibernate.ddl-auto=create-drop"
})
class ProfilePhotoTest {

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
	void memberSetsAndRemovesTheirOwnPhoto() throws Exception {
		String run = UUID.randomUUID().toString().substring(0, 8);
		Member anaUser = new Member("Ana", "ana-" + run + "@example.com", null, null, null, null);
		String ana = token(save(anaUser));
		String client = token(save(new Client("Carla", "carla-" + run + "@example.com", null)));

		// Clients have no photo; logged-out users can't upload; only images are accepted
		assertEquals(403, upload(client, "image/png").statusCode());
		assertEquals(401, upload(null, "image/png").statusCode());
		assertEquals(400, upload(ana, "text/html").statusCode());
		assertEquals(400, upload(ana, "image/gif").statusCode());

		JsonNode me = json(upload(ana, "image/png"), 200);
		assertEquals(anaUser.getId(), me.get("id").asLong());
		String url = me.get("photoUrl").asString();
		assertTrue(url.startsWith("/files/members/"));
		assertEquals(200, send("GET", url, null).statusCode());
		// The new photo is what /me and the public members page show
		assertEquals(url, json(send("GET", "/api/auth/me", ana), 200).get("photoUrl").asString());

		// A new photo replaces the old file
		String replaced = json(upload(ana, "image/png"), 200).get("photoUrl").asString();
		assertNotEquals(url, replaced);
		assertEquals(404, send("GET", url, null).statusCode());

		assertNull(json(send("DELETE", "/api/users/me/photo", ana), 200).get("photoUrl").asString(null));
		assertEquals(404, send("GET", replaced, null).statusCode());
	}

	private User save(User user) {
		userRepository.save(user);
		externalUserRepository.save(new ExternalUser(user, passwordEncoder.encode("password123")));
		return user;
	}

	private String token(User user) throws Exception {
		HttpRequest request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/auth/login"))
				.header("Content-Type", "application/json")
				.POST(HttpRequest.BodyPublishers.ofString("{\"email\":\"" + user.getEmail() + "\",\"password\":\"password123\"}"))
				.build();
		return json(http.send(request, HttpResponse.BodyHandlers.ofString()), 200).get("accessToken").asString();
	}

	private static JsonNode json(HttpResponse<String> response, int expectedStatus) {
		assertEquals(expectedStatus, response.statusCode(), response.body());
		return JSON.readTree(response.body());
	}

	private HttpResponse<String> send(String method, String path, String bearer) throws Exception {
		HttpRequest.Builder request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
				.method(method, HttpRequest.BodyPublishers.noBody());
		if (bearer != null) {
			request.header("Authorization", "Bearer " + bearer);
		}
		return http.send(request.build(), HttpResponse.BodyHandlers.ofString());
	}

	private HttpResponse<String> upload(String bearer, String contentType) throws Exception {
		String boundary = "----test" + UUID.randomUUID();
		ByteArrayOutputStream body = new ByteArrayOutputStream();
		body.write(("--" + boundary + "\r\nContent-Disposition: form-data; name=\"photo\"; filename=\"p.png\"\r\n"
				+ "Content-Type: " + contentType + "\r\n\r\n").getBytes(StandardCharsets.UTF_8));
		body.write(PNG);
		body.write(("\r\n--" + boundary + "--\r\n").getBytes(StandardCharsets.UTF_8));
		HttpRequest.Builder request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/users/me/photo"))
				.header("Content-Type", "multipart/form-data; boundary=" + boundary)
				.PUT(HttpRequest.BodyPublishers.ofByteArray(body.toByteArray()));
		if (bearer != null) {
			request.header("Authorization", "Bearer " + bearer);
		}
		return http.send(request.build(), HttpResponse.BodyHandlers.ofString());
	}
}
