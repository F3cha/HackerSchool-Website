package hackerschool.website.content.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.Set;

/**
 * Photos are uploaded separately. {@code memberIds} must all be members; the creator is always added.
 */
public record ProjectRequest(
		@NotBlank @Size(max = 255) String title,
		@NotBlank @Size(max = 500) String summary,
		@NotBlank String description,
		// Optional; only GitHub repo links, so nothing like javascript: ends up in an href
		@Size(max = 255) @Pattern(regexp = "(https://github\\.com/[\\w.-]+/[\\w.-]+/?)?",message = "must be a GitHub repository URL like https://github.com/owner/repo") String githubUrl,
		@NotNull Set<@NotNull Long> memberIds) {
}
