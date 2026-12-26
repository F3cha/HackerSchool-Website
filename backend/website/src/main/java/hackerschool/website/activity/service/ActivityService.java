package hackerschool.website.activity.service;

import hackerschool.website.activity.domain.Activity;
import hackerschool.website.activity.domain.ActivityStatus;
import hackerschool.website.activity.domain.Participation;
import hackerschool.website.activity.domain.ParticipationStatus;
import hackerschool.website.activity.dto.ActivityRequest;
import hackerschool.website.activity.dto.ActivityResponse;
import hackerschool.website.activity.dto.ParticipationResponse;
import hackerschool.website.activity.dto.RegistrationExport;
import hackerschool.website.activity.repository.ActivityRepository;
import hackerschool.website.activity.repository.ParticipationRepository;
import hackerschool.website.shared.exception.BadRequestException;
import hackerschool.website.shared.exception.ConflictException;
import hackerschool.website.shared.exception.NotFoundException;
import hackerschool.website.shared.security.Actor;
import hackerschool.website.user.event.UserDeletedEvent;
import org.springframework.context.event.EventListener;
import hackerschool.website.shared.storage.StorageService;
import lombok.RequiredArgsConstructor;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.concurrent.TimeUnit;


@Service
@RequiredArgsConstructor
public class ActivityService {
    private static final List<ParticipationStatus> SEAT_TAKING_STATUSES = List.of(ParticipationStatus.PENDING_PAYMENT, ParticipationStatus.CONFIRMED);
    private static final Duration PAYMENT_WINDOW = Duration.ofHours(24); // time to pay before the seat is released, wh
    private static final String PHOTO_FOLDER = "activities";
    private final ActivityRepository activityRepository;
    private final ParticipationRepository participationRepository;
    private final StorageService storageService;

    @Transactional
    public ActivityResponse createActivity(ActivityRequest request, Actor admin) {
        validateDates(request);
        validateDateIsOnlyOneDay(request);
        Activity activity = activityRepository.save(new Activity(request.name(), request.description(), request.location(), request.startingTime(), request.endingTime(), request.applicationDeadline(), request.capacity(), request.priceCents(), admin.userId())
        );
        return ActivityResponse.from(activity, activity.getCapacity().longValue(), storageService.urlFor(activity.getPhotoPath()));
    }

    @Transactional
    public ActivityResponse updateActivity(Long id, ActivityRequest request) {
        validateDates(request);
        validateDateIsOnlyOneDay(request);
        Activity activity = findActivity(id);
        activity.setName(request.name());
        activity.setDescription(request.description());
        activity.setLocation(request.location());
        activity.setStartingTime(request.startingTime());
        activity.setEndingTime(request.endingTime());
        activity.setApplicationDeadline(request.applicationDeadline());
        activity.setCapacity(request.capacity());
        activity.setPriceCents(request.priceCents());
        return toResponse(activity);
    }

    @Transactional
    public ActivityResponse publishActivity(Long id) {
        Activity activity = findActivity(id);
        if (activity.getStatus() != ActivityStatus.DRAFT) {
            throw new ConflictException("Only draft activities can be published");
        }
        activity.setStatus(ActivityStatus.PUBLISHED);
        return toResponse(activity);
    }

    @Transactional
    public ActivityResponse cancelActivity(Long id) {
        Activity activity = findActivity(id);
        if (activity.getStatus() == ActivityStatus.CANCELLED) {
            throw new ConflictException("Activity is already cancelled");
        }
        activity.setStatus(ActivityStatus.CANCELLED);
        // TODO: refund confirmed participations of paid activities once payments exist
        participationRepository.findAllByActivityId(id).forEach(Participation::cancelParticipation);
        return toResponse(activity);
    }

    // Drafts are only visible to admins; everyone else gets 404 for them
    // Permanent: removes the activity, its registrations and its photo. Only cancelled activities,
    // so a live one can't disappear by accident (cancel first, which also tells everyone their seat is gone).
    @Transactional
    public void deleteActivity(Long id) {
        Activity activity = findActivity(id);
        if (activity.getStatus() != ActivityStatus.CANCELLED) {
            throw new ConflictException("Only cancelled activities can be deleted");
        }
        participationRepository.deleteAllByActivityId(id);
        activityRepository.delete(activity);
        storageService.delete(activity.getPhotoPath());
    }

    @Transactional(readOnly = true)
    public ActivityResponse getActivity(Long id, Actor actor) {
        Activity activity = findActivity(id);
        if (activity.getStatus() == ActivityStatus.DRAFT && (actor == null || !actor.isAdmin())) {
            throw new NotFoundException("Activity", id);
        }
        return toResponse(activity);
    }

    // Public page: published activities only, soonest first
    @Transactional(readOnly = true)
    public List<ActivityResponse> listPublishedActivities() {
        return activityRepository.findAllByStatusOrderByStartingTimeAsc(ActivityStatus.PUBLISHED).stream()
                .map(this::toResponse)
                .toList();
    }

    // Stores the new photo first and only deletes the old one once the swap is done
    @Transactional
    public ActivityResponse updatePhoto(Long id, MultipartFile photo) {
        Activity activity = findActivity(id);
        String oldPhoto = activity.getPhotoPath();
        activity.setPhotoPath(storageService.store(photo, PHOTO_FOLDER));
        storageService.delete(oldPhoto);
        return toResponse(activity);
    }

    @Transactional
    public ActivityResponse removePhoto(Long id) {
        Activity activity = findActivity(id);
        storageService.delete(activity.getPhotoPath());
        activity.setPhotoPath(null);
        return toResponse(activity);
    }

    // Every registration of the user, cancelled ones included, for their data export
    @Transactional(readOnly = true)
    public List<RegistrationExport> exportRegistrations(Long userId) {
        return participationRepository.findAllWithActivityByUserId(userId).stream()
                .map(RegistrationExport::from)
                .toList();
    }

    // A deleted user's seats in upcoming activities go back to others. Runs inside the deleting transaction.
    @EventListener
    public void onUserDeleted(UserDeletedEvent event) {
        participationRepository.cancelUpcomingForUser(event.userId(), LocalDateTime.now());
    }

    // The user's own workshops: those they're confirmed in or holding an unpaid seat in, soonest first
    @Transactional(readOnly = true)
    public List<ActivityResponse> listMyActivities(Actor actor) {
        return activityRepository.findAllWithParticipation(actor.userId(), SEAT_TAKING_STATUSES).stream()
                .map(this::toResponse)
                .toList();
    }

    // Admin view: every activity, newest first
    @Transactional(readOnly = true)
    public List<ActivityResponse> listAllActivities() {
        return activityRepository.findAllByOrderByStartingTimeDesc().stream()
                .map(this::toResponse)
                .toList();
    }

    // Unpaid participations lose their seat once the payment window has passed.
    // Runs every minute, and at the start of each registration so the seat count is never stale there.
    @Scheduled(fixedDelay = 1, initialDelay = 1, timeUnit = TimeUnit.MINUTES)
    @Transactional
    public void releaseUnpaidSeats() {
        participationRepository.cancelUnpaidCreatedBefore(LocalDateTime.now().minus(PAYMENT_WINDOW));
    }

    // Any logged-in user (client, member or admin) enrolls themselves; the id comes from the token, never the request
    @Transactional
    public ParticipationResponse register(Long activityId, Actor actor) {
        releaseUnpaidSeats();
        Activity activity = activityRepository.findByIdForUpdate(activityId)
                .orElseThrow(() -> new NotFoundException("Activity", activityId));
        if (!activity.isRegistrationOpen()) {
            throw new BadRequestException("Registration is not open for this activity");
        }
        if (participationRepository.existsByActivityIdAndUserIdAndStatusNot(activityId, actor.userId(), ParticipationStatus.CANCELLED)) {
            throw new ConflictException("You are already registered for this activity");
        }
        if (countFreeSeats(activity) <= 0) {
            throw new ConflictException("Activity is full");
        }
        boolean paysFee = true;    //actor.role() == Role.CLIENT; uncoment for members to get free seats
        Participation participation = participationRepository.save(new Participation(activity, actor.userId(), paysFee));
        return ParticipationResponse.from(participation);
    }

    // The logged-in user drops out, freeing the seat. Only before the activity starts.
    @Transactional
    public ParticipationResponse cancelMyParticipation(Long activityId, Actor actor) {
        Activity activity = findActivity(activityId);
        Participation participation = participationRepository
                .findFirstByActivityIdAndUserIdAndStatusNot(activityId, actor.userId(), ParticipationStatus.CANCELLED)
                .orElseThrow(() -> new NotFoundException("Participation in activity", activityId));
        if (!LocalDateTime.now().isBefore(activity.getStartingTime())) {
            throw new BadRequestException("The activity has already started");
        }
        // TODO: refund once payments exist, like cancelActivity
        participation.cancelParticipation();
        return ParticipationResponse.from(participation);
    }

    @Transactional(readOnly = true)
    public List<ParticipationResponse> listMyParticipations(Actor actor) {
        return participationRepository.findAllByUserIdOrderByCreatedAtDesc(actor.userId()).stream()
                .map(ParticipationResponse::from)
                .toList();
    }

    // Admin view: everyone who registered for an activity, cancelled ones included
    @Transactional(readOnly = true)
    public List<ParticipationResponse> listParticipations(Long activityId) {
        findActivity(activityId);
        return participationRepository.findAllByActivityId(activityId).stream()
                .map(ParticipationResponse::from)
                .toList();
    }

    // Marks a pending participation as paid. Rejected if the payment window has already passed.
    @Transactional
    public ParticipationResponse confirmParticipation(Long participationId) {
        releaseUnpaidSeats();
        Participation participation = participationRepository.findById(participationId)
                .orElseThrow(() -> new NotFoundException("Participation", participationId));
        if (participation.getStatus() != ParticipationStatus.PENDING_PAYMENT) {
            throw new ConflictException("Only pending participations can be confirmed");
        }
        participation.confirm();
        return ParticipationResponse.from(participation);
    }

    private Activity findActivity(Long id) {
        return activityRepository.findById(id)
                .orElseThrow(() -> new NotFoundException("Activity", id));
    }

    private long countFreeSeats(Activity activity) {
        return activityRepository.countFreeSeats(activity.getId(), SEAT_TAKING_STATUSES)
                .orElse(activity.getCapacity().longValue());
    }

    private ActivityResponse toResponse(Activity activity) {
        return ActivityResponse.from(activity, countFreeSeats(activity), storageService.urlFor(activity.getPhotoPath()));
    }

    private void validateDates(ActivityRequest request) {
        if (request.startingTime().isAfter(request.endingTime())) {
            throw new BadRequestException("Starting time must be before ending time");
        }
        if (request.applicationDeadline().isAfter(request.startingTime())) {
            throw new BadRequestException("Application deadline must be before starting time");
        }
    }

    private void validateDateIsOnlyOneDay(ActivityRequest request) {
        if (ChronoUnit.DAYS.between(request.startingTime().toLocalDate(), request.endingTime().toLocalDate()) > 1) {
            throw new BadRequestException("The activity must end on the day it starts or the day after");
        }
    }


}
