package hackerschool.website.shared.storage;

import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.io.InputStreamResource;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import software.amazon.awssdk.services.s3.model.GetObjectResponse;

import java.time.Duration;

/**
 * Serves files from the bucket at {@code /files/...}, the same URLs local storage uses, so links already saved in
 * post text keep working. Keys are random and a file never changes, so browsers may cache it for a year.
 */
@RestController
@ConditionalOnProperty(name = "app.storage.type", havingValue = "s3")
@RequiredArgsConstructor
class StoredFileController {

	private final S3StorageService storage;
	private final StorageProperties properties;

	@GetMapping("${app.storage.public-path:/files}/**")
	ResponseEntity<InputStreamResource> get(HttpServletRequest request) {
		String prefix = request.getContextPath() + properties.publicPath() + "/";
		String key = request.getRequestURI().substring(prefix.length());
		if (key.isEmpty() || key.contains("..")) {
			return ResponseEntity.notFound().build();
		}

		return storage.open(key)
				.map(file -> {
					GetObjectResponse info = file.response();
					String type = info.contentType() == null ? MediaType.APPLICATION_OCTET_STREAM_VALUE : info.contentType();
					ResponseEntity.BodyBuilder response = ResponseEntity.ok()
							.contentType(MediaType.parseMediaType(type))
							.cacheControl(CacheControl.maxAge(Duration.ofDays(365)).cachePublic().immutable());
					if (info.contentLength() != null) {
						response.contentLength(info.contentLength());
					}
					// Spring closes the stream once the body is written
					return response.body(new InputStreamResource(file));
				})
				.orElseGet(() -> ResponseEntity.notFound().build());
	}
}
