package hackerschool.website.activity.controller;

import hackerschool.website.activity.dto.ActivityRequest;
import hackerschool.website.activity.dto.ActivityResponse;
import hackerschool.website.activity.dto.ParticipationResponse;
import hackerschool.website.activity.service.ActivityService;
import hackerschool.website.shared.security.Access;
import hackerschool.website.shared.security.Actor;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

// Admins create and manage activities; any logged-in user (client or member) can enroll
@RestController
@RequestMapping("/api/activities")
@RequiredArgsConstructor
public class ActivityController {

    private final ActivityService activityService;

    // Public: published activities, soonest first
    @GetMapping
    public List<ActivityResponse> listPublished() {
        return activityService.listPublishedActivities();
    }

    @GetMapping("/all")
    @PreAuthorize(Access.ADMIN)
    public List<ActivityResponse> listAll() {
        return activityService.listAllActivities();
    }

    // The logged-in user's workshops: confirmed or awaiting payment
    @GetMapping("/mine")
    @PreAuthorize(Access.ANY_USER)
    public List<ActivityResponse> listMyActivities(@AuthenticationPrincipal Jwt jwt) {
        return activityService.listMyActivities(Actor.from(jwt));
    }

    // Public, but drafts are only returned to admins
    @GetMapping("/{id}")
    public ActivityResponse getActivity(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
        return activityService.getActivity(id, Actor.from(jwt));
    }

    @PostMapping
    @PreAuthorize(Access.ADMIN)
    @ResponseStatus(HttpStatus.CREATED)
    public ActivityResponse createActivity(@Valid @RequestBody ActivityRequest request, @AuthenticationPrincipal Jwt jwt) {
        return activityService.createActivity(request, Actor.from(jwt));
    }

    @PutMapping("/{id}")
    @PreAuthorize(Access.ADMIN)
    public ActivityResponse updateActivity(@PathVariable Long id, @Valid @RequestBody ActivityRequest request) {
        return activityService.updateActivity(id, request);
    }

    // The workshop's picture (JPEG, PNG or WebP, up to 5 MB); replaces the old one
    @PutMapping(value = "/{id}/photo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize(Access.ADMIN)
    public ActivityResponse updatePhoto(@PathVariable Long id, @RequestParam("photo") MultipartFile photo) {
        return activityService.updatePhoto(id, photo);
    }

    @DeleteMapping("/{id}/photo")
    @PreAuthorize(Access.ADMIN)
    public ActivityResponse removePhoto(@PathVariable Long id) {
        return activityService.removePhoto(id);
    }

    @PostMapping("/{id}/publish")
    @PreAuthorize(Access.ADMIN)
    public ActivityResponse publishActivity(@PathVariable Long id) {
        return activityService.publishActivity(id);
    }

    @PostMapping("/{id}/cancel")
    @PreAuthorize(Access.ADMIN)
    public ActivityResponse cancelActivity(@PathVariable Long id) {
        return activityService.cancelActivity(id);
    }

    // Permanent; only for cancelled activities (409 otherwise)
    @DeleteMapping("/{id}")
    @PreAuthorize(Access.ADMIN)
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteActivity(@PathVariable Long id) {
        activityService.deleteActivity(id);
    }

    // Enroll the logged-in user
    @PostMapping("/{id}/participations")
    @PreAuthorize(Access.ANY_USER)
    @ResponseStatus(HttpStatus.CREATED)
    public ParticipationResponse register(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
        return activityService.register(id, Actor.from(jwt));
    }

    // The logged-in user cancels their own registration (before the activity starts)
    @DeleteMapping("/{id}/participations/mine")
    @PreAuthorize(Access.ANY_USER)
    public ParticipationResponse cancelMine(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
        return activityService.cancelMyParticipation(id, Actor.from(jwt));
    }

    @GetMapping("/{id}/participations")
    @PreAuthorize(Access.ADMIN)
    public List<ParticipationResponse> listParticipations(@PathVariable Long id) {
        return activityService.listParticipations(id);
    }

    @GetMapping("/participations/mine")
    @PreAuthorize(Access.ANY_USER)
    public List<ParticipationResponse> listMine(@AuthenticationPrincipal Jwt jwt) {
        return activityService.listMyParticipations(Actor.from(jwt));
    }

    // Marks a pending participation as paid by hand, until online payments exist
    @PostMapping("/participations/{participationId}/confirm")
    @PreAuthorize(Access.ADMIN)
    public ParticipationResponse confirmParticipation(@PathVariable Long participationId) {
        return activityService.confirmParticipation(participationId);
    }
}
