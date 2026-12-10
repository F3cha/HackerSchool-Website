package hackerschool.website.user.repository;

import hackerschool.website.user.domain.Member;
import hackerschool.website.user.domain.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {

	boolean existsByEmail(String email);

	Optional<User> findByEmail(String email);

	List<User> findAllByOrderByNameAsc();

	// Exact type only: Member does not include ExternalMember or Admin here
	@Query("select u from User u where type(u) = :type order by u.name")
	List<User> findAllByType(@Param("type") Class<? extends User> type);

	@Query("select count(m) > 0 from Member m where m.istId = :istId")
	boolean existsMemberByIstId(@Param("istId") String istId);

	// Includes ExternalMember and Admin
	@Query("select m from Member m order by m.name")
	List<Member> findAllMembers();

	@Query("select m from Member m where m.istId = :istId")
	Optional<Member> findMemberByIstId(@Param("istId") String istId);

}
