package hackerschool.website.user.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * What users can change about themselves. The email is the login, so it stays as is (ask an admin);
 * the job title is admin-only; bio is ignored for clients, who have none.
 */
public record UpdateMyProfileRequest(
		@NotBlank @Size(max = 255) String name,
		@Size(max = 20) String phoneNumber,
		@Size(max = 2000) String bio) {
}
