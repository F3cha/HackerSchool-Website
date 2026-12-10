package hackerschool.website.user.dto;

import jakarta.validation.constraints.Size;

/**
 * Member-only profile fields. The photo is uploaded separately as a file.
 * Admin-only: members must not be able to give themselves a job title.
 */
public record UpdateMemberProfileRequest(
		String bio,
		@Size(max = 100) String jobTitle) {
}
