package hackerschool.website.user.dto;

import hackerschool.website.user.domain.Member;
import hackerschool.website.user.domain.Role;

/**
 * What anyone can see about a member on the public site. No email or phone.
 */
public record PublicMemberResponse(
		Long id,
		String name,
		Role role,
		String jobTitle,
		String bio,
		String photoUrl) {

	public static PublicMemberResponse from(Member member, String photoUrl) {
		return new PublicMemberResponse(member.getId(), member.getName(), member.getRole(), member.getJobTitle(), member.getBio(), photoUrl);
	}
}
