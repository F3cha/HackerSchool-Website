package hackerschool.website.activity.repository;

import hackerschool.website.activity.domain.Participation;
import hackerschool.website.activity.domain.ParticipationStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface ParticipationRepository extends JpaRepository<Participation, Long> {
    List<Participation> findAllByActivityId(Long activityId);
    List<Participation> findAllByUserIdOrderByCreatedAtDesc(Long userId);

    // True if the user has a participation in this activity whose status is not the given one (pass CANCELLED)
    boolean existsByActivityIdAndUserIdAndStatusNot(Long activityId, Long userId, ParticipationStatus status);

    // The user's live participation in this activity, if any (pass CANCELLED)
    Optional<Participation> findFirstByActivityIdAndUserIdAndStatusNot(Long activityId, Long userId, ParticipationStatus status);

    // A user's registrations with their activity, for the data export
    @Query("select p from Participation p join fetch p.activity where p.userId = :userId order by p.createdAt desc")
    List<Participation> findAllWithActivityByUserId(@Param("userId") Long userId);

    // Frees the seats a (deleted) user holds in activities that haven't started; past ones stay as history
    @Modifying
    @Query("""
           update Participation p
           set p.status = hackerschool.website.activity.domain.ParticipationStatus.CANCELLED
           where p.userId = :userId
             and p.status <> hackerschool.website.activity.domain.ParticipationStatus.CANCELLED
             and p.activity.id in (select a.id from Activity a where a.startingTime > :now)
           """)
    int cancelUpcomingForUser(@Param("userId") Long userId, @Param("now") LocalDateTime now);

    // Removes every participation of an activity, so the activity itself can be deleted
    @Modifying
    @Query("delete from Participation p where p.activity.id = :activityId")
    int deleteAllByActivityId(@Param("activityId") Long activityId);

    // Cancels every unpaid participation created before the cutoff, freeing its seat. Returns how many were cancelled.
    @Modifying
    @Query("""
           update Participation p
           set p.status = hackerschool.website.activity.domain.ParticipationStatus.CANCELLED
           where p.status = hackerschool.website.activity.domain.ParticipationStatus.PENDING_PAYMENT
             and p.createdAt < :cutoff
           """)
    int cancelUnpaidCreatedBefore(@Param("cutoff") LocalDateTime cutoff);
}