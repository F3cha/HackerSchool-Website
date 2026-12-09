package hackerschool.website.content.dto;

import hackerschool.website.content.domain.Project;

import java.time.LocalDateTime;
import java.util.List;

/**
 * Blog posts about the project: {@code GET /api/blogposts?projectId={id}}.
 */
public record ProjectResponse(
		Long id,
		String title,
		String summary,
		String description,
		String githubUrl,
		boolean approved,
		PersonSummary createdBy,
		List<PersonSummary> members,
		List<ProjectPhotoResponse> photos,
		LocalDateTime createdAt,
		LocalDateTime updatedAt) {

	public static ProjectResponse from(Project project, PersonSummary createdBy, List<PersonSummary> members, List<ProjectPhotoResponse> photos) {
		return new ProjectResponse(
				project.getId(),
				project.getTitle(),
				project.getSummary(),
				project.getDescription(),
				project.getGithubUrl(),
				project.isApproved(),
				createdBy,
				members,
				photos,
				project.getCreatedAt(),
				project.getUpdatedAt());
	}
}
