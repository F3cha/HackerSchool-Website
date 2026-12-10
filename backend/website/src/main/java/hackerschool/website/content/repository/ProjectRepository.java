package hackerschool.website.content.repository;

import hackerschool.website.content.domain.Project;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface ProjectRepository extends JpaRepository<Project, Long> {

	Page<Project> findAllByApprovedTrue(Pageable pageable);

	// Projects the user created or is a member of
	@Query("select p from Project p where p.createdById = :userId or :userId member of p.memberIds order by p.createdAt desc")
	List<Project> findAllInvolving(@Param("userId") Long userId);

	// Newest first, approved or not: the admin content list
	List<Project> findAllByOrderByCreatedAtDesc();

	// Oldest first: the review queue
	List<Project> findAllByApprovedFalseOrderByCreatedAtAsc();

}
