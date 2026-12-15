package hackerschool.website.content.controller;

import hackerschool.website.content.dto.ProjectRequest;
import hackerschool.website.content.dto.ProjectResponse;
import hackerschool.website.content.service.ProjectService;
import hackerschool.website.shared.dto.PageResponse;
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

@RestController
@RequestMapping("/api/projects")
@RequiredArgsConstructor
public class ProjectController {

    private final ProjectService projectService;

    // Public: approved projects, newest first. Their posts: GET /api/blogposts?projectId={id}
    @GetMapping
    public PageResponse<ProjectResponse> listApproved(@RequestParam(defaultValue = "0") int page,
                                                      @RequestParam(defaultValue = "10") int size) {
        return projectService.listApprovedProjects(page, size);
    }

    @GetMapping("/{id}")
    public ProjectResponse getProject(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
        return projectService.getProject(id, Actor.from(jwt));
    }

    @GetMapping("/mine")
    @PreAuthorize(Access.MEMBER)
    public List<ProjectResponse> listMine(@AuthenticationPrincipal Jwt jwt) {
        return projectService.listMyProjects(Actor.from(jwt));
    }

    // Admin: everything, approved or not, newest first
    @GetMapping("/all")
    @PreAuthorize(Access.ADMIN)
    public List<ProjectResponse> listAll() {
        return projectService.listAllProjects();
    }

    @GetMapping("/pending")
    @PreAuthorize(Access.ADMIN)
    public List<ProjectResponse> listPending() {
        return projectService.listPendingProjects();
    }

    // Only admins create, change and delete projects
    @PostMapping
    @PreAuthorize(Access.ADMIN)
    @ResponseStatus(HttpStatus.CREATED)
    public ProjectResponse createProject(@Valid @RequestBody ProjectRequest request, @AuthenticationPrincipal Jwt jwt) {
        return projectService.createProject(request, Actor.from(jwt));
    }

    @PutMapping("/{id}")
    @PreAuthorize(Access.ADMIN)
    public ProjectResponse updateProject(@PathVariable Long id, @Valid @RequestBody ProjectRequest request, @AuthenticationPrincipal Jwt jwt) {
        return projectService.updateProject(id, request, Actor.from(jwt));
    }

    @PostMapping(value = "/{id}/photos", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize(Access.ADMIN)
    @ResponseStatus(HttpStatus.CREATED)
    public ProjectResponse addPhoto(@PathVariable Long id, @RequestParam("photo") MultipartFile photo, @AuthenticationPrincipal Jwt jwt) {
        return projectService.addPhoto(id, photo, Actor.from(jwt));
    }

    @DeleteMapping("/{id}/photos/{photoId}")
    @PreAuthorize(Access.ADMIN)
    public ProjectResponse removePhoto(@PathVariable Long id, @PathVariable Long photoId, @AuthenticationPrincipal Jwt jwt) {
        return projectService.removePhoto(id, photoId, Actor.from(jwt));
    }

    @PostMapping("/{id}/approve")
    @PreAuthorize(Access.ADMIN)
    public ProjectResponse approveProject(@PathVariable Long id) {
        return projectService.approveProject(id);
    }

    @DeleteMapping("/{id}")
    @PreAuthorize(Access.ADMIN)
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteProject(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
        projectService.deleteProject(id, Actor.from(jwt));
    }
}
