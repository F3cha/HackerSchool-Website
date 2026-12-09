package hackerschool.website.auth.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Used for both "forgot password" and invite links.
 */
public record SetPasswordRequest(
		@NotBlank String token,
		// BCrypt ignores everything after 72 bytes
		@NotBlank @Size(min = 8, max = 72) String password) {
}
