package hackerschool.website.content.repository;

import hackerschool.website.content.domain.BlogPost;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface BlogPostRepository extends JpaRepository<BlogPost, Long> {

	@EntityGraph(attributePaths = "project")
	Page<BlogPost> findAllByApprovedTrue(Pageable pageable);

	@EntityGraph(attributePaths = "project")
	Page<BlogPost> findAllByApprovedTrueAndProjectId(Long projectId, Pageable pageable);

	@EntityGraph(attributePaths = "project")
	List<BlogPost> findAllByAuthorIdOrderByCreatedAtDesc(Long authorId);

	// Newest first, approved or not: the admin content list
	@EntityGraph(attributePaths = "project")
	List<BlogPost> findAllByOrderByCreatedAtDesc();

	// Oldest first: the review queue
	@EntityGraph(attributePaths = "project")
	List<BlogPost> findAllByApprovedFalseOrderByCreatedAtAsc();

	// Posts outlive their project and become org news
	@Modifying
	@Query("update BlogPost b set b.project = null where b.project.id = :projectId")
	void detachFromProject(@Param("projectId") Long projectId);

}
