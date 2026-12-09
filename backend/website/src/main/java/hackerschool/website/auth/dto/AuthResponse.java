package hackerschool.website.auth.dto;

import hackerschool.website.user.dto.UserResponse;

/**
 * Send the token back as {@code Authorization: Bearer <accessToken>}.
 */
public record AuthResponse(
		String accessToken,
		String tokenType,
		long expiresInSeconds,
		UserResponse user) {

	public static AuthResponse bearer(String accessToken, long expiresInSeconds, UserResponse user) {
		return new AuthResponse(accessToken, "Bearer", expiresInSeconds, user);
	}
}
