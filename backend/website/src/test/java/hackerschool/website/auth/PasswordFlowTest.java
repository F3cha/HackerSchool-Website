package hackerschool.website.auth;

import hackerschool.website.auth.domain.ExternalUser;
import hackerschool.website.auth.repository.ExternalUserRepository;
import hackerschool.website.support.RecordingMailService;
import hackerschool.website.user.domain.Admin;
import hackerschool.website.user.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

@Import(RecordingMailService.Config.class)
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
		"spring.datasource.url=jdbc:h2:mem:password;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
		"spring.datasource.username=sa",
		"spring.datasource.password=",
		"spring.flyway.enabled=false",
		"spring.jpa.hibernate.ddl-auto=create-drop",
		"app.jwt.secret=test-secret-0123456789abcdef0123456789",
		"app.mail.frontend-url=http://frontend.test"
})
class PasswordFlowTest {

	private static final Pattern ACCESS_TOKEN = Pattern.compile("\"accessToken\"\\s*:\\s*\"([^\"]+)\"");

	@LocalServerPort
	int port;

	@Autowired
	RecordingMailService mail;

	@Autowired
	UserRepository userRepository;

	@Autowired
	ExternalUserRepository externalUserRepository;

	@Autowired
	PasswordEncoder passwordEncoder;

	private final HttpClient http = HttpClient.newHttpClient();

	@Test
	void forgotPasswordResetsPassword() throws Exception {
		assertEquals(201, post("/api/auth/register",
				"{\"name\":\"Rui\",\"email\":\"rui@example.com\",\"password\":\"old-password\"}", null).statusCode());

		assertEquals(202, post("/api/auth/forgot-password", "{\"email\":\"nobody@example.com\"}", null).statusCode());
		assertEquals(202, post("/api/auth/forgot-password", "{\"email\":\"rui@example.com\"}", null).statusCode());
		String token = mail.await("rui@example.com", "Reset").linkToken();

		HttpResponse<String> set = post("/api/auth/set-password", "{\"token\":\"" + token + "\",\"password\":\"new-password\"}", null);
		assertEquals(200, set.statusCode(), set.body());
		assertTrue(set.body().contains("accessToken"));

		assertEquals(401, login("rui@example.com", "old-password").statusCode());
		assertEquals(200, login("rui@example.com", "new-password").statusCode());
		// Links are single use
		assertEquals(400, post("/api/auth/set-password", "{\"token\":\"" + token + "\",\"password\":\"other-password\"}", null).statusCode());
		assertTrue(mail.sent.stream().noneMatch(m -> m.to().equals("nobody@example.com")));

		// 2 per email per day: Rui used one above, so one more works, then 429. Unknown emails are limited the same way.
		assertEquals(202, post("/api/auth/forgot-password", "{\"email\":\"rui@example.com\"}", null).statusCode());
		HttpResponse<String> limited = post("/api/auth/forgot-password", "{\"email\":\"rui@example.com\"}", null);
		assertEquals(429, limited.statusCode(), limited.body());
		assertTrue(limited.headers().firstValue("Retry-After").isPresent());
		assertEquals(202, post("/api/auth/forgot-password", "{\"email\":\"nobody@example.com\"}", null).statusCode());
		assertEquals(429, post("/api/auth/forgot-password", "{\"email\":\"nobody@example.com\"}", null).statusCode());
	}

	@Test
	void adminCreatedMemberGetsInvite() throws Exception {
		Admin admin = userRepository.save(new Admin("Root", "root@example.com", null, null, null, null));
		externalUserRepository.save(new ExternalUser(admin, passwordEncoder.encode("admin-password")));
		String adminToken = accessToken(login("root@example.com", "admin-password").body());

		HttpResponse<String> created = post("/api/admin/users/members?role=MEMBER",
				"{\"name\":\"Marta\",\"email\":\"marta@example.com\",\"istId\":\"ist1000001\"}", adminToken);
		assertEquals(201, created.statusCode(), created.body());

		String token = mail.await("marta@example.com", "Welcome").linkToken();
		HttpResponse<String> set = post("/api/auth/set-password", "{\"token\":\"" + token + "\",\"password\":\"marta-password\"}", null);
		assertEquals(200, set.statusCode(), set.body());

		HttpResponse<String> login = login("marta@example.com", "marta-password");
		assertEquals(200, login.statusCode(), login.body());
		assertTrue(login.body().contains("\"role\":\"MEMBER\""), login.body());
	}

	private HttpResponse<String> login(String email, String password) throws Exception {
		return post("/api/auth/login", "{\"email\":\"" + email + "\",\"password\":\"" + password + "\"}", null);
	}

	private HttpResponse<String> post(String path, String json, String bearer) throws Exception {
		HttpRequest.Builder request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
				.header("Content-Type", "application/json")
				.POST(HttpRequest.BodyPublishers.ofString(json));
		if (bearer != null) {
			request.header("Authorization", "Bearer " + bearer);
		}
		return http.send(request.build(), HttpResponse.BodyHandlers.ofString());
	}

	private static String accessToken(String body) {
		return group(ACCESS_TOKEN, body);
	}

	private static String group(Pattern pattern, String text) {
		Matcher matcher = pattern.matcher(text);
		assertTrue(matcher.find(), text);
		return matcher.group(1);
	}
}
