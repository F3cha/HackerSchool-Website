package hackerschool.website.content.dto;

import hackerschool.website.content.domain.BlogPost;

import java.time.LocalDateTime;

/**
 * {@code author} is null if the user was deleted; {@code project} is null for org news.
 */
public record BlogPostResponse(
		Long id,
		String title,
		String content,
		String imageUrl,
		boolean approved,
		PersonSummary author,
		ProjectRef project,
		LocalDateTime createdAt,
		LocalDateTime updatedAt) {

	public static BlogPostResponse from(BlogPost blogPost, PersonSummary author, String imageUrl) {
		return new BlogPostResponse(
				blogPost.getId(),
				blogPost.getTitle(),
				blogPost.getContent(),
				imageUrl,
				blogPost.isApproved(),
				author,
				ProjectRef.from(blogPost.getProject()),
				blogPost.getCreatedAt(),
				blogPost.getUpdatedAt());
	}
}
