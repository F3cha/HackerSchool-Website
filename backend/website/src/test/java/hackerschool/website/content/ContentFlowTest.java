package hackerschool.website.content;

import hackerschool.website.auth.domain.ExternalUser;
import hackerschool.website.auth.repository.ExternalUserRepository;
import hackerschool.website.content.service.ContentImageService;
import hackerschool.website.user.domain.Admin;
import hackerschool.website.user.domain.Client;
import hackerschool.website.user.domain.ExternalMember;
import hackerschool.website.user.domain.Member;
import hackerschool.website.user.domain.User;
import hackerschool.website.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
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
import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
		"spring.datasource.url=jdbc:h2:mem:content;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
		"spring.jpa.hibernate.ddl-auto=create-drop"
})
class ContentFlowTest {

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

	@Autowired
	ContentImageService contentImageService;

	private final HttpClient http = HttpClient.newHttpClient();

	private String admin;
	private String ana;
	private String bruno;
	private String client;
	private long anaId;
	private long brunoId;
	private long clientId;

	// Fresh users per test; emails are unique per run so tests don't collide
	@BeforeEach
	void createUsers() throws Exception {
		String run = UUID.randomUUID().toString().substring(0, 8);
		admin = token(save(new Admin("Admin", "admin-" + run + "@example.com", null, null, null, null)));
		Member anaUser = new Member("Ana", "ana-" + run + "@example.com", null, null, "Ana's bio", null);
		ana = token(save(anaUser));
		anaId = anaUser.getId();
		ExternalMember brunoUser = new ExternalMember("Bruno", "bruno-" + run + "@example.com", null, null, null, null);
		bruno = token(save(brunoUser));
		brunoId = brunoUser.getId();
		Client clientUser = new Client("Carla", "carla-" + run + "@example.com", null);
		client = token(save(clientUser));
		clientId = clientUser.getId();
	}

	@Test
	void blogPostNeedsApprovalAndOnlyAuthorOrAdminCanChangeIt() throws Exception {
		assertEquals(403, send("POST", "/api/blogposts", client, "{\"title\":\"Hi\",\"content\":\"Clients can't post\"}").statusCode());
		assertEquals(401, send("POST", "/api/blogposts", null, "{\"title\":\"Hi\",\"content\":\"Anonymous\"}").statusCode());

		JsonNode post = json(send("POST", "/api/blogposts", ana, "{\"title\":\"Workshop recap\",\"content\":\"It went well\"}"), 201);
		long id = post.get("id").asLong();
		assertFalse(post.get("approved").asBoolean());
		assertEquals("Ana", post.get("author").get("name").asString());

		// Pending: hidden from the public and other members, visible to the author and admins
		assertEquals(404, send("GET", "/api/blogposts/" + id, null, null).statusCode());
		assertEquals(404, send("GET", "/api/blogposts/" + id, bruno, null).statusCode());
		assertEquals(200, send("GET", "/api/blogposts/" + id, ana, null).statusCode());
		assertTrue(containsId(json(send("GET", "/api/blogposts/pending", admin, null), 200), id));
		assertEquals(403, send("GET", "/api/blogposts/pending", ana, null).statusCode());
		// The admin list has everything, approved or not; only admins get it
		assertTrue(containsId(json(send("GET", "/api/blogposts/all", admin, null), 200), id));
		assertEquals(403, send("GET", "/api/blogposts/all", ana, null).statusCode());
		assertFalse(containsId(json(send("GET", "/api/blogposts", null, null), 200).get("content"), id));

		assertTrue(json(send("POST", "/api/blogposts/" + id + "/approve", admin, null), 200).get("approved").asBoolean());
		assertTrue(containsId(json(send("GET", "/api/blogposts", null, null), 200).get("content"), id));

		// Another member can't edit or delete it
		assertEquals(403, send("PUT", "/api/blogposts/" + id, bruno, "{\"title\":\"Hacked\",\"content\":\"x\"}").statusCode());
		assertEquals(403, send("DELETE", "/api/blogposts/" + id, bruno, null).statusCode());

		// The author's edit goes back to review
		JsonNode edited = json(send("PUT", "/api/blogposts/" + id, ana, "{\"title\":\"Workshop recap v2\",\"content\":\"Even better\"}"), 200);
		assertFalse(edited.get("approved").asBoolean());
		assertEquals(404, send("GET", "/api/blogposts/" + id, null, null).statusCode());

		// Admin can remove anyone's post
		assertEquals(204, send("DELETE", "/api/blogposts/" + id, admin, null).statusCode());
		assertEquals(404, send("GET", "/api/blogposts/" + id, admin, null).statusCode());
	}

	@Test
	void imagesInTheTextLiveAsLongAsTheTextUsesThem() throws Exception {
		assertEquals(403, upload("/api/content-images", client, "image").statusCode());
		assertEquals(401, upload("/api/content-images", null, "image").statusCode());

		String kept = json(upload("/api/content-images", ana, "image"), 201).get("url").asString();
		String dropped = json(upload("/api/content-images", ana, "image"), 201).get("url").asString();
		String neverUsed = json(upload("/api/content-images", ana, "image"), 201).get("url").asString();
		assertTrue(kept.startsWith("/files/content/"));
		assertEquals(200, send("GET", kept, null, null).statusCode());

		long id = json(send("POST", "/api/blogposts", ana, postJson("![a](" + kept + ") and ![b](" + dropped + ")")), 201).get("id").asLong();
		// The edit takes one image out of the text
		json(send("PUT", "/api/blogposts/" + id, ana, postJson("Only ![a](" + kept + ")")), 200);

		// The export lists every image Ana uploaded
		String export = send("GET", "/api/users/me/export", ana, null).body();
		assertTrue(export.contains(kept) && export.contains(dropped) && export.contains(neverUsed));

		// Cleanup removes the unused ones and keeps the one in the post
		contentImageService.deleteUnusedSince(LocalDateTime.now().plusMinutes(1));
		assertEquals(200, send("GET", kept, null, null).statusCode());
		assertEquals(404, send("GET", dropped, null, null).statusCode());
		assertEquals(404, send("GET", neverUsed, null, null).statusCode());

		// Deleting the post deletes its images
		assertEquals(204, send("DELETE", "/api/blogposts/" + id, ana, null).statusCode());
		assertEquals(404, send("GET", kept, null, null).statusCode());
	}

	@Test
	void adminPostsAreLiveImmediately() throws Exception {
		JsonNode post = json(send("POST", "/api/blogposts", admin, "{\"title\":\"Org news\",\"content\":\"New season\"}"), 201);
		assertTrue(post.get("approved").asBoolean());
		assertEquals(200, send("GET", "/api/blogposts/" + post.get("id").asLong(), null, null).statusCode());
	}

	@Test
	void projectMembersPhotosAndBlogPosts() throws Exception {
		// Only admins create projects
		assertEquals(403, send("POST", "/api/projects", ana, projectJson("Robot", brunoId)).statusCode());
		assertEquals(403, send("POST", "/api/projects", client, projectJson("Robot", brunoId)).statusCode());

		// Clients can't be project members
		assertEquals(400, send("POST", "/api/projects", admin,
				projectJson("Robot", clientId)).statusCode());

		// Only GitHub repo links are accepted
		assertEquals(400, send("POST", "/api/projects", admin, projectJson("Robot", brunoId)
				.replace("https://github.com/hackerschool/robot", "javascript:alert(1)")).statusCode());
		assertEquals(400, send("POST", "/api/projects", admin, projectJson("Robot", brunoId)
				.replace("https://github.com/hackerschool/robot", "https://evil.com/hackerschool/robot")).statusCode());

		JsonNode project = json(send("POST", "/api/projects", admin, projectJson("Robot", brunoId)), 201);
		long projectId = project.get("id").asLong();
		assertEquals("https://github.com/hackerschool/robot", project.get("githubUrl").asString());
		// An admin's project is public right away
		assertTrue(project.get("approved").asBoolean());
		assertEquals(200, send("GET", "/api/projects/" + projectId, null, null).statusCode());
		assertTrue(containsId(json(send("GET", "/api/projects", null, null), 200).get("content"), projectId));
		// The creator is always a member
		assertEquals(2, project.get("members").size());
		assertTrue(containsId(json(send("GET", "/api/projects/mine", bruno, null), 200), projectId));
		assertTrue(containsId(json(send("GET", "/api/projects/all", admin, null), 200), projectId));
		assertEquals(403, send("GET", "/api/projects/all", bruno, null).statusCode());

		// Team members can't change it either
		assertEquals(403, send("PUT", "/api/projects/" + projectId, bruno, projectJson("Robot 2", brunoId)).statusCode());
		assertEquals(403, upload("/api/projects/" + projectId + "/photos", bruno, "photo").statusCode());
		assertEquals("Robot 2", json(send("PUT", "/api/projects/" + projectId, admin, projectJson("Robot 2", brunoId)), 200)
				.get("title").asString());

		JsonNode withPhoto = json(upload("/api/projects/" + projectId + "/photos", admin, "photo"), 201);
		assertEquals(1, withPhoto.get("photos").size());
		long photoId = withPhoto.get("photos").get(0).get("id").asLong();
		assertTrue(withPhoto.get("photos").get(0).get("url").asString().startsWith("/files/projects/"));

		// A post about the project shows up in the project's news
		JsonNode post = json(send("POST", "/api/blogposts", admin,
				"{\"title\":\"Robot update\",\"content\":\"It walks\",\"projectId\":" + projectId + "}"), 201);
		long postId = post.get("id").asLong();
		assertEquals("Robot 2", post.get("project").get("title").asString());
		assertTrue(containsId(json(send("GET", "/api/blogposts?projectId=" + projectId, null, null), 200).get("content"), postId));

		assertEquals(0, json(send("DELETE", "/api/projects/" + projectId + "/photos/" + photoId, admin, null), 200).get("photos").size());

		// Deleting the project keeps its posts as org news
		assertEquals(403, send("DELETE", "/api/projects/" + projectId, bruno, null).statusCode());
		assertEquals(204, send("DELETE", "/api/projects/" + projectId, admin, null).statusCode());
		JsonNode orphan = json(send("GET", "/api/blogposts/" + postId, null, null), 200);
		assertTrue(orphan.get("project").isNull());
	}

	@Test
	void publicMembersListShowsMembersWithoutPrivateData() throws Exception {
		JsonNode members = json(send("GET", "/api/members", null, null), 200);
		assertTrue(containsId(members, anaId));
		assertTrue(containsId(members, brunoId));
		// Clients aren't members
		assertFalse(containsId(members, clientId));
		for (JsonNode member : members) {
			assertFalse(member.has("email"));
			assertFalse(member.has("phoneNumber"));
		}
	}

	private static String postJson(String content) {
		return "{\"title\":\"With images\",\"content\":\"" + content + "\"}";
	}

	private String projectJson(String title, long memberId) {
		return "{\"title\":\"" + title + "\",\"summary\":\"A robot\",\"description\":\"Long text\","
				+ "\"githubUrl\":\"https://github.com/hackerschool/robot\",\"memberIds\":[" + memberId + "]}";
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

	private HttpResponse<String> upload(String path, String bearer, String field) throws Exception {
		String boundary = "----test" + UUID.randomUUID();
		ByteArrayOutputStream body = new ByteArrayOutputStream();
		body.write(("--" + boundary + "\r\nContent-Disposition: form-data; name=\"" + field + "\"; filename=\"p.png\"\r\n"
				+ "Content-Type: image/png\r\n\r\n").getBytes(StandardCharsets.UTF_8));
		body.write(PNG);
		body.write(("\r\n--" + boundary + "--\r\n").getBytes(StandardCharsets.UTF_8));
		HttpRequest request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
				.header("Content-Type", "multipart/form-data; boundary=" + boundary)
				.header("Authorization", "Bearer " + bearer)
				.POST(HttpRequest.BodyPublishers.ofByteArray(body.toByteArray()))
				.build();
		return http.send(request, HttpResponse.BodyHandlers.ofString());
	}
}
