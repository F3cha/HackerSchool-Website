package hackerschool.website.auth.repository;

import hackerschool.website.auth.domain.PasswordToken;
import hackerschool.website.auth.domain.PasswordTokenPurpose;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Optional;

public interface PasswordTokenRepository extends JpaRepository<PasswordToken, Long> {

	@Query("select t from PasswordToken t join fetch t.user where t.tokenHash = :tokenHash")
	Optional<PasswordToken> findByTokenHash(@Param("tokenHash") String tokenHash);

	// Only the newest link of each kind works
	@Modifying
	@Query("update PasswordToken t set t.usedAt = :now where t.user.id = :userId and t.purpose = :purpose and t.usedAt is null")
	void invalidateUnused(@Param("userId") Long userId, @Param("purpose") PasswordTokenPurpose purpose, @Param("now") Instant now);

	@Modifying
	@Query("delete from PasswordToken t where t.expiresAt < :now")
	void deleteExpired(@Param("now") Instant now);

}
