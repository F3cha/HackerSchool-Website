package hackerschool.website.privacy.controller;

import hackerschool.website.activity.service.ActivityService;
import hackerschool.website.auth.dto.DeleteAccountRequest;
import hackerschool.website.auth.service.AuthService;
import hackerschool.website.content.service.BlogPostService;
import hackerschool.website.content.service.ContentImageService;
import hackerschool.website.content.service.ProjectService;
import hackerschool.website.privacy.dto.MyDataExport;
import hackerschool.website.shared.security.Access;
import hackerschool.website.shared.security.Actor;
import hackerschool.website.user.domain.Role;
import hackerschool.website.user.service.UserService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.List;

/**
 * The logged-in user's GDPR rights: a copy of their data, and deleting their account.
 * Its own module because it gathers data from all the others.
 */
@RestController
@RequestMapping("/api/users/me")
@RequiredArgsConstructor
public class MyDataController {

    private final UserService userService;
    private final AuthService authService;
    private final ActivityService activityService;
    private final BlogPostService blogPostService;
    private final ProjectService projectService;
    private final ContentImageService contentImageService;

    @GetMapping("/export")
    @PreAuthorize(Access.ANY_USER)
    public MyDataExport export(@AuthenticationPrincipal Jwt jwt) {
        Actor actor = Actor.from(jwt);
        boolean member = actor.role() != Role.CLIENT;
        return new MyDataExport(
                Instant.now(),
                userService.getUser(actor.userId()),
                activityService.exportRegistrations(actor.userId()),
                // Only members can write posts or have projects
                member ? blogPostService.listMyBlogPosts(actor) : List.of(),
                member ? projectService.listMyProjects(actor) : List.of(),
                member ? contentImageService.listMyImageUrls(actor) : List.of());
    }

    // Needs the current password. Upcoming registrations are cancelled; posts and projects stay without an author,
    // with the images in their text. Uploaded images not in any post or project are deleted.
    @DeleteMapping
    @PreAuthorize(Access.ANY_USER)
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteMyAccount(@Valid @RequestBody DeleteAccountRequest request, @AuthenticationPrincipal Jwt jwt) {
        authService.deleteMyAccount(Actor.from(jwt).userId(), request.password());
    }
}
