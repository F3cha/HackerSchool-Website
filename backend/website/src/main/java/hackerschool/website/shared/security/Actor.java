package hackerschool.website.shared.security;

import hackerschool.website.user.domain.Role;
import org.springframework.security.oauth2.jwt.Jwt;

/**
 * Who is making the request, taken from the JWT. Controllers build it and pass it to services,
 * so services never trust ids sent in the request.
 */
public record Actor(Long userId, Role role) {

	/** {@code null} when the request has no token (public endpoints). */
	public static Actor from(Jwt jwt) {
		if (jwt == null) {
			return null;
		}
		return new Actor(Long.valueOf(jwt.getSubject()), Role.valueOf(jwt.getClaimAsString("role")));
	}

	public boolean isAdmin() {
		return role == Role.ADMIN;
	}

	public boolean is(Long otherUserId) {
		return userId.equals(otherUserId);
	}
}
