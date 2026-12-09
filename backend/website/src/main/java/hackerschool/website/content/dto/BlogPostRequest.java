package hackerschool.website.content.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * The cover image is uploaded separately. Leave {@code projectId} empty for org news.
 */
public record BlogPostRequest(
		@NotBlank @Size(max = 255) String title,
		@NotBlank String content,
		Long projectId) {
}
