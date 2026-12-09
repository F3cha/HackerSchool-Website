package hackerschool.website.auth.repository;

import hackerschool.website.auth.domain.ExternalUser;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface ExternalUserRepository extends JpaRepository<ExternalUser, Long> {

	@Query("select e from ExternalUser e join fetch e.user u where u.email = :email")
	Optional<ExternalUser> findByEmail(@Param("email") String email);

	Optional<ExternalUser> findByUserId(Long userId);

}
