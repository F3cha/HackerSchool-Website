package hackerschool.website.activity.service;

import hackerschool.website.activity.domain.Activity;
import hackerschool.website.activity.domain.ActivityStatus;
import hackerschool.website.activity.domain.ParticipationStatus;
import hackerschool.website.activity.dto.ActivityRequest;
import hackerschool.website.activity.dto.ActivityResponse;
import hackerschool.website.activity.dto.ParticipationResponse;
import hackerschool.website.activity.repository.ActivityRepository;
import hackerschool.website.shared.exception.BadRequestException;
import hackerschool.website.shared.exception.ConflictException;
import hackerschool.website.shared.exception.NotFoundException;
import hackerschool.website.shared.security.Actor;
import hackerschool.website.shared.storage.StorageService;
import hackerschool.website.user.domain.Role;
import hackerschool.website.user.event.UserDeletedEvent;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;

/**
 * What the service promises, not how it does it: real repositories on an in-memory database, so no test depends on
 * which queries are used. Each test rolls back.
 */
@DataJpaTest(properties = {
		"spring.test.database.replace=none",
		"spring.datasource.url=jdbc:h2:mem:activityservice;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
		"spring.jpa.hibernate.ddl-auto=create-drop"
})
@Import(ActivityService.class)
class ActivityServiceTest {

	private static final Actor ADMIN = new Actor(1L, Role.ADMIN);
	private static final Actor ANA = new Actor(2L, Role.CLIENT);
	private static final Actor RUI = new Actor(3L, Role.CLIENT);
	private static final LocalDate DAY = LocalDate.now().plusDays(30);

	@Autowired
	ActivityService service;

	@Autowired
	ActivityRepository activityRepository;

	@Autowired
	EntityManager entityManager;

	@MockitoBean
	StorageService storageService;

	// --- Creating ---

	@Test
	void createsAnActivityThatEndsTheNextDay() {
		LocalDateTime start = DAY.atTime(22, 0);
		LocalDateTime end = DAY.plusDays(1).atTime(2, 0); // earlier on the clock, but a day later

		ActivityResponse created = service.createActivity(request("HackNight", start, end, start.minusDays(1), 20, 0), ADMIN);
		sync();

		ActivityResponse saved = service.getActivity(created.id(), ADMIN);
		assertEquals(start, saved.startingTime());
		assertEquals(end, saved.endingTime());
	}

	@Test
	void createsAnActivityOnASingleDay() {
		ActivityResponse created = service.createActivity(sameDay("Git 101", 20, 500), ADMIN);

		assertNotNull(created.id());
		assertEquals("Git 101", created.name());
		assertEquals(500, created.priceCents());
		assertEquals(20, created.freeSeats());
		assertEquals(ActivityStatus.DRAFT, created.status());
	}

	@Test
	void rejectsAnActivityThatEndsBeforeItStarts() {
		LocalDateTime start = DAY.atTime(18, 0);

		assertThrows(BadRequestException.class, () ->
				service.createActivity(request("Same day", start, start.minusHours(1), start.minusDays(1), 20, 0), ADMIN));
		assertThrows(BadRequestException.class, () ->
				service.createActivity(request("Day before", start, start.minusDays(1), start.minusDays(2), 20, 0), ADMIN));
		assertEquals(0, activityRepository.count());
	}

	@Test
	void rejectsADeadlineAfterTheStart() {
		LocalDateTime start = DAY.atTime(18, 0);

		assertThrows(BadRequestException.class, () ->
				service.createActivity(request("Late", start, start.plusHours(2), start.plusMinutes(1), 20, 0), ADMIN));
		assertEquals(0, activityRepository.count());
	}

	// --- Updating ---

	@Test
	void updatesAnActivityToEndTheNextDay() {
		Long id = service.createActivity(sameDay("Git 101", 20, 0), ADMIN).id();
		LocalDateTime start = DAY.atTime(22, 0);
		LocalDateTime end = DAY.plusDays(1).atTime(2, 0);

		service.updateActivity(id, request("Git all night", start, end, start.minusDays(1), 30, 250));
		sync();

		ActivityResponse updated = service.getActivity(id, ADMIN);
		assertEquals("Git all night", updated.name());
		assertEquals(end, updated.endingTime());
		assertEquals(30, updated.capacity());
		assertEquals(250, updated.priceCents());
	}

	@Test
	void rejectsUpdatingToInvalidDates() {
		Long id = service.createActivity(sameDay("Git 101", 20, 0), ADMIN).id();
		LocalDateTime start = DAY.atTime(18, 0);

		assertThrows(BadRequestException.class, () ->
				service.updateActivity(id, request("Git 101", start, start.minusHours(1), start.minusDays(1), 20, 0)));
	}

	// --- Draft, published, cancelled, deleted ---

	@Test
	void onlyAdminsSeeDrafts() {
		Long id = service.createActivity(sameDay("Secret", 20, 0), ADMIN).id();

		assertEquals("Secret", service.getActivity(id, ADMIN).name());
		assertThrows(NotFoundException.class, () -> service.getActivity(id, ANA));
		assertThrows(NotFoundException.class, () -> service.getActivity(id, null));
		assertEquals(List.of(), service.listPublishedActivities());

		service.publishActivity(id);
		assertEquals("Secret", service.getActivity(id, null).name());
		assertEquals(1, service.listPublishedActivities().size());
	}

	@Test
	void anActivityIsPublishedAndCancelledOnlyOnce() {
		Long id = published(20, 0);
		assertThrows(ConflictException.class, () -> service.publishActivity(id));

		assertEquals(ActivityStatus.CANCELLED, service.cancelActivity(id).status());
		assertThrows(ConflictException.class, () -> service.cancelActivity(id));
	}

	@Test
	void cancellingAnActivityCancelsItsRegistrations() {
		Long id = published(20, 0);
		service.register(id, ANA);

		service.cancelActivity(id);
		sync();

		assertEquals(ParticipationStatus.CANCELLED, service.listMyParticipations(ANA).getFirst().status());
	}

	@Test
	void onlyCancelledActivitiesCanBeDeleted() {
		Long id = published(20, 0);
		service.register(id, ANA);
		assertThrows(ConflictException.class, () -> service.deleteActivity(id));

		service.cancelActivity(id);
		sync();
		service.deleteActivity(id);
		sync();

		assertThrows(NotFoundException.class, () -> service.getActivity(id, ADMIN));
		assertEquals(List.of(), service.listMyParticipations(ANA));
	}

	// --- Registering ---

	@Test
	void freeActivitiesConfirmTheSeatRightAway() {
		Long id = published(20, 0);

		ParticipationResponse registration = service.register(id, ANA);

		assertEquals(ParticipationStatus.CONFIRMED, registration.status());
		assertEquals(ANA.userId(), registration.userId());
		assertEquals(19, service.getActivity(id, ANA).freeSeats());
	}

	@Test
	void paidActivitiesHoldTheSeatUntilConfirmed() {
		Long id = published(20, 500);

		ParticipationResponse registration = service.register(id, ANA);
		assertEquals(ParticipationStatus.PENDING_PAYMENT, registration.status());
		assertEquals(19, service.getActivity(id, ANA).freeSeats());

		assertEquals(ParticipationStatus.CONFIRMED, service.confirmParticipation(registration.id()).status());
		assertThrows(ConflictException.class, () -> service.confirmParticipation(registration.id()));
	}

	@Test
	void unpaidSeatsAreReleasedAfterADay() {
		Long id = published(1, 500);
		Long registration = service.register(id, ANA).id();
		sync();
		entityManager.createQuery("update Participation p set p.createdAt = :time where p.id = :id")
				.setParameter("time", LocalDateTime.now().minusHours(25))
				.setParameter("id", registration)
				.executeUpdate();

		// The only seat is free again
		assertEquals(ParticipationStatus.PENDING_PAYMENT, service.register(id, RUI).status());
		assertThrows(ConflictException.class, () -> service.confirmParticipation(registration));
	}

	@Test
	void nobodyRegistersTwiceOrInAFullActivity() {
		Long id = published(1, 0);
		service.register(id, ANA);

		assertThrows(ConflictException.class, () -> service.register(id, ANA));
		assertThrows(ConflictException.class, () -> service.register(id, RUI));
	}

	@Test
	void registrationIsOnlyOpenWhilePublishedAndBeforeTheDeadline() {
		Long draft = service.createActivity(sameDay("Draft", 20, 0), ADMIN).id();
		LocalDateTime now = LocalDateTime.now();
		Long closed = existing(now.plusDays(1), now.plusDays(2), now.minusHours(1));

		assertThrows(BadRequestException.class, () -> service.register(draft, ANA));
		assertThrows(BadRequestException.class, () -> service.register(closed, ANA));
		assertThrows(NotFoundException.class, () -> service.register(999_999L, ANA));
	}

	// --- Dropping out ---

	@Test
	void droppingOutFreesTheSeat() {
		Long id = published(1, 0);
		service.register(id, ANA);

		assertEquals(ParticipationStatus.CANCELLED, service.cancelMyParticipation(id, ANA).status());
		assertEquals(ParticipationStatus.CONFIRMED, service.register(id, RUI).status());
		// Ana no longer has a registration to cancel
		assertThrows(NotFoundException.class, () -> service.cancelMyParticipation(id, ANA));
	}

	@Test
	void deletedUsersGiveTheirSeatsBack() {
		Long id = published(1, 0);
		service.register(id, ANA);
		sync();

		service.onUserDeleted(new UserDeletedEvent(ANA.userId()));
		sync();

		assertEquals(1, service.getActivity(id, null).freeSeats());
	}

	// --- Helpers ---

	private Long published(int capacity, long priceCents) {
		Long id = service.createActivity(sameDay("Workshop", capacity, priceCents), ADMIN).id();
		service.publishActivity(id);
		return id;
	}

	// Published straight in the database, for dates that can't be created through the service anymore
	private Long existing(LocalDateTime start, LocalDateTime end, LocalDateTime deadline) {
		Activity activity = new Activity("Existing", null, null, start, end, deadline, 20, 0L, ADMIN.userId());
		activity.setStatus(ActivityStatus.PUBLISHED);
		return activityRepository.save(activity).getId();
	}

	private static ActivityRequest sameDay(String name, int capacity, long priceCents) {
		LocalDateTime start = DAY.atTime(18, 0);
		return request(name, start, start.plusHours(2), start.minusDays(1), capacity, priceCents);
	}

	private static ActivityRequest request(String name, LocalDateTime start, LocalDateTime end, LocalDateTime deadline,
										   int capacity, long priceCents) {
		return new ActivityRequest(name, "Description", "Lisbon", start, end, deadline, capacity, priceCents);
	}

	// Writes pending changes and forgets loaded entities, so what follows is read back from the database
	private void sync() {
		entityManager.flush();
		entityManager.clear();
	}
}
