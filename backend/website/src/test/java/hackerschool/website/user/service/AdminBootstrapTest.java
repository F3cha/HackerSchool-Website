package hackerschool.website.user.service;

import hackerschool.website.support.RecordingMailService;
import hackerschool.website.user.domain.Admin;
import hackerschool.website.user.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
		"spring.datasource.url=jdbc:h2:mem:bootstrap;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
		"spring.jpa.hibernate.ddl-auto=create-drop",
		"app.bootstrap.admin-email=Root@Example.com",
		"app.bootstrap.admin-name=Gonçalo",
		"app.mail.frontend-url=http://frontend.test"
})
@Import(RecordingMailService.Config.class)
class AdminBootstrapTest {

	@LocalServerPort
	int port;

	@Autowired
	RecordingMailService mail;

	@Autowired
	AdminBootstrap adminBootstrap;

	@Autowired
	UserRepository userRepository;

	private final HttpClient http = HttpClient.newHttpClient();

	@Test
	void firstRunCreatesAdminAndEmailsSetPasswordLink() throws Exception {
		RecordingMailService.SentMail invite = mail.await("root@example.com", "Welcome");
		assertTrue(invite.body().contains("Gonçalo"), invite.body());

		// The link's page is served by the backend
		HttpResponse<String> page = http.send(HttpRequest.newBuilder(uri("/set-password?token=" + invite.linkToken())).build(),
				HttpResponse.BodyHandlers.ofString());
		assertEquals(200, page.statusCode());
		assertTrue(page.body().contains("Set your password"));

		HttpResponse<String> set = post("/api/auth/set-password", "{\"token\":\"" + invite.linkToken() + "\",\"password\":\"admin-password\"}");
		assertEquals(200, set.statusCode(), set.body());

		HttpResponse<String> login = post("/api/auth/login", "{\"email\":\"root@example.com\",\"password\":\"admin-password\"}");
		assertEquals(200, login.statusCode(), login.body());
		assertTrue(login.body().contains("\"role\":\"ADMIN\""), login.body());

		// Running again (next startup) does nothing once an admin exists
		adminBootstrap.run(null);
		assertEquals(1, userRepository.findAllByType(Admin.class).size());
		assertEquals(1, mail.sent.stream().filter(m -> m.to().equals("root@example.com")).count());
	}

	private URI uri(String path) {
		return URI.create("http://localhost:" + port + path);
	}

	private HttpResponse<String> post(String path, String json) throws Exception {
		return http.send(HttpRequest.newBuilder(uri(path))
				.header("Content-Type", "application/json")
				.POST(HttpRequest.BodyPublishers.ofString(json))
				.build(), HttpResponse.BodyHandlers.ofString());
	}
}
