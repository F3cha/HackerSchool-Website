package hackerschool.website.user.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Used for every kind of member (member, external member, admin); the service picks the type.
 */
public record CreateMemberRequest(
		@NotBlank @Size(max = 255) String name,
		@NotBlank @Email @Size(max = 255) String email,
		@Size(max = 20) String phoneNumber,
		@Size(max = 32) String istId,
		String bio) {
}
