package hackerschool.website.content.dto;

import hackerschool.website.user.dto.UserResponse;

/**
 * What content shows about a user: an author or a project member.
 */
public record PersonSummary(
		Long id,
		String name,
		String photoUrl) {

	public static PersonSummary from(UserResponse user) {
		return new PersonSummary(user.id(), user.name(), user.photoUrl());
	}
}
