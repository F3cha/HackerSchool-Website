package hackerschool.website.content.dto;

import hackerschool.website.content.domain.Project;

/**
 * Link from a blog post to its project.
 */
public record ProjectRef(
		Long id,
		String title) {

	public static ProjectRef from(Project project) {
		return project == null ? null : new ProjectRef(project.getId(), project.getTitle());
	}
}
