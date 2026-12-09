package hackerschool.website.auth;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
		"spring.datasource.url=jdbc:h2:mem:auth;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
		"spring.datasource.username=sa",
		"spring.datasource.password=",
		"spring.flyway.enabled=false",
		"spring.jpa.hibernate.ddl-auto=create-drop",
		"app.jwt.secret=test-secret-0123456789abcdef0123456789"
})
class AuthFlowTest {

	private static final Pattern TOKEN = Pattern.compile("\"accessToken\"\\s*:\\s*\"([^\"]+)\"");

	@LocalServerPort
	int port;

	private final HttpClient http = HttpClient.newHttpClient();

	@Test
	void registerLoginAndUseToken() throws Exception {
		HttpResponse<String> register = post("/api/auth/register",
				"{\"name\":\"Ana\",\"email\":\"Ana@Example.com\",\"password\":\"password123\"}");
		assertEquals(201, register.statusCode(), register.body());
		assertTrue(register.body().contains("\"role\":\"CLIENT\""), register.body());

		// Email is matched case-insensitively
		HttpResponse<String> login = post("/api/auth/login", "{\"email\":\"ana@example.com\",\"password\":\"password123\"}");
		assertEquals(200, login.statusCode(), login.body());
		String token = token(login.body());

		assertEquals(401, post("/api/auth/login", "{\"email\":\"ana@example.com\",\"password\":\"wrong-password\"}").statusCode());
		assertEquals(401, post("/api/auth/login", "{\"email\":\"nobody@example.com\",\"password\":\"password123\"}").statusCode());

		HttpResponse<String> me = get("/api/auth/me", token);
		assertEquals(200, me.statusCode(), me.body());
		assertTrue(me.body().contains("\"email\":\"ana@example.com\""), me.body());

		assertEquals(401, get("/api/auth/me", null).statusCode());
		assertEquals(401, get("/api/auth/me", token + "x").statusCode());
		// Clients are not admins
		assertEquals(403, get("/api/admin/users", token).statusCode());

		assertEquals(409, post("/api/auth/register",
				"{\"name\":\"Ana\",\"email\":\"ana@example.com\",\"password\":\"password123\"}").statusCode());
	}

	@Test
	void threeWrongPasswordsLockTheLogin() throws Exception {
		assertEquals(201, post("/api/auth/register",
				"{\"name\":\"Ines\",\"email\":\"ines@example.com\",\"password\":\"password123\"}").statusCode());
		String wrong = "{\"email\":\"ines@example.com\",\"password\":\"wrong-password\"}";

		assertEquals(401, post("/api/auth/login", wrong).statusCode());
		assertEquals(401, post("/api/auth/login", wrong).statusCode());
		HttpResponse<String> third = post("/api/auth/login", wrong);
		assertEquals(429, third.statusCode(), third.body());
		assertEquals("600", third.headers().firstValue("Retry-After").orElse(null));

		// Even the right password is refused while locked
		HttpResponse<String> locked = post("/api/auth/login", "{\"email\":\"ines@example.com\",\"password\":\"password123\"}");
		assertEquals(429, locked.statusCode());
		assertTrue(locked.body().contains("Try again in 10 minutes"), locked.body());
	}

	private HttpResponse<String> post(String path, String json) throws Exception {
		HttpRequest request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
				.header("Content-Type", "application/json")
				.POST(HttpRequest.BodyPublishers.ofString(json))
				.build();
		return http.send(request, HttpResponse.BodyHandlers.ofString());
	}

	private HttpResponse<String> get(String path, String token) throws Exception {
		HttpRequest.Builder request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path)).GET();
		if (token != null) {
			request.header("Authorization", "Bearer " + token);
		}
		return http.send(request.build(), HttpResponse.BodyHandlers.ofString());
	}

	private static String token(String body) {
		Matcher matcher = TOKEN.matcher(body);
		assertTrue(matcher.find(), body);
		return matcher.group(1);
	}
}
