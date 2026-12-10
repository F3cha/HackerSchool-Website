package hackerschool.website.user.dto;

import hackerschool.website.user.domain.Member;
import hackerschool.website.user.domain.Role;
import hackerschool.website.user.domain.User;

import java.time.Instant;

/**
 * Same shape for every kind of user. istId, jobTitle, bio and photoUrl are only set for members.
 */
public record UserResponse(
		Long id,
		String name,
		String email,
		String phoneNumber,
		Role role,
		Instant createdAt,
		String istId,
		String jobTitle,
		String bio,
		String photoUrl) {

	public static UserResponse from(User user, String photoUrl) {
		Member member = user instanceof Member m ? m : null;
		return new UserResponse(
				user.getId(),
				user.getName(),
				user.getEmail(),
				user.getPhoneNumber(),
				user.getRole(),
				user.getCreatedAt(),
				member != null ? member.getIstId() : null,
				member != null ? member.getJobTitle() : null,
				member != null ? member.getBio() : null,
				photoUrl);
	}
}
