package hackerschool.website.user.dto;

/**
 * Member-only profile fields. The photo is uploaded separately as a file.
 */
public record UpdateMemberProfileRequest(
		String bio) {
}
