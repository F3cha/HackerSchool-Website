package hackerschool.website.content.repository;

import hackerschool.website.content.domain.ContentImage;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;

public interface ContentImageRepository extends JpaRepository<ContentImage, Long> {

	List<ContentImage> findAllByPathIn(Collection<String> paths);

	List<ContentImage> findAllByBlogPostId(Long blogPostId);

	List<ContentImage> findAllByProjectId(Long projectId);

	List<ContentImage> findAllByUploaderIdOrderByCreatedAtDesc(Long uploaderId);

	long countByUploaderIdAndUnusedSinceIsNotNull(Long uploaderId);

	// Unused images older than the grace period
	List<ContentImage> findAllByUnusedSinceBefore(LocalDateTime cutoff);

	List<ContentImage> findAllByUploaderIdAndUnusedSinceIsNotNull(Long uploaderId);
}
