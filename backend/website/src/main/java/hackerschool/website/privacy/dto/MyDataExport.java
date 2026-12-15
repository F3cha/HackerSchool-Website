package hackerschool.website.privacy.dto;

import hackerschool.website.activity.dto.RegistrationExport;
import hackerschool.website.content.dto.BlogPostResponse;
import hackerschool.website.content.dto.ProjectResponse;
import hackerschool.website.user.dto.UserResponse;

import java.time.Instant;
import java.util.List;

/**
 * Everything the site stores about one user, for the GDPR rights of access and portability.
 * The password is left out: only its hash is stored, and it's of no use to anyone.
 */
public record MyDataExport(
		Instant exportedAt,
		UserResponse profile,
		List<RegistrationExport> workshopRegistrations,
		List<BlogPostResponse> blogPosts,
		List<ProjectResponse> projects,
		// Images uploaded for the text of posts and projects, used or not
		List<String> contentImages) {
}
