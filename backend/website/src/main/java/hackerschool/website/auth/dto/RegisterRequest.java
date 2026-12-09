package hackerschool.website.auth.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Public sign-up. Always creates a client; members are created by an admin.
 */
public record RegisterRequest(
		@NotBlank @Size(max = 255) String name,
		@NotBlank @Email @Size(max = 255) String email,
		// BCrypt ignores everything after 72 bytes
		@NotBlank @Size(min = 8, max = 72) String password,
		@Size(max = 20) String phoneNumber) {
}
