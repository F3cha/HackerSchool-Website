package hackerschool.website.content.service;

import hackerschool.website.content.domain.Project;
import hackerschool.website.content.domain.ProjectPhoto;
import hackerschool.website.content.dto.PersonSummary;
import hackerschool.website.content.dto.ProjectPhotoResponse;
import hackerschool.website.content.dto.ProjectRequest;
import hackerschool.website.content.dto.ProjectResponse;
import hackerschool.website.content.repository.BlogPostRepository;
import hackerschool.website.content.repository.ProjectRepository;
import hackerschool.website.shared.dto.PageResponse;
import hackerschool.website.shared.exception.ForbiddenException;
import hackerschool.website.shared.exception.NotFoundException;
import hackerschool.website.shared.security.Actor;
import hackerschool.website.shared.storage.StorageService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

/**
 * Only admins create, change and delete projects (the controller enforces it), so new projects are public right away.
 * The creator check and the approval flow stay for projects created before that rule.
 */
@Service
@RequiredArgsConstructor
public class ProjectService {
    private static final String PHOTO_FOLDER = "projects";
    private static final int MAX_PAGE_SIZE = 50;
    private final ProjectRepository projectRepository;
    private final BlogPostRepository blogPostRepository;
    private final StorageService storageService;
    private final PeopleLookup peopleLookup;
    private final ContentImageService contentImageService;

    @Transactional
    public ProjectResponse createProject(ProjectRequest request, Actor actor) {
        Set<Long> memberIds = withCreator(request.memberIds(), actor.userId());
        peopleLookup.ensureMembers(memberIds);
        Project project = new Project(request.title(), request.summary(), request.description(), blankToNull(request.githubUrl()), actor.userId(), memberIds);
        if (actor.isAdmin()) {
            project.approve();
        }
        Project saved = projectRepository.save(project);
        contentImageService.syncProject(saved.getId(), saved.getDescription());
        return toResponse(saved);
    }

    // Public sees approved projects; creator, members and admins also see pending ones
    @Transactional(readOnly = true)
    public ProjectResponse getProject(Long id, Actor actor) {
        Project project = findProject(id);
        if (!project.isApproved() && !canView(project, actor)) {
            throw new NotFoundException("Project", id);
        }
        return toResponse(project);
    }

    // Public page, newest first
    @Transactional(readOnly = true)
    public PageResponse<ProjectResponse> listApprovedProjects(int page, int size) {
        PageRequest pageRequest = PageRequest.of(page, Math.min(size, MAX_PAGE_SIZE), Sort.by(Sort.Direction.DESC, "createdAt"));
        return PageResponse.from(projectRepository.findAllByApprovedTrue(pageRequest), this::toResponses);
    }

    // Created by or including the user, approved or not
    @Transactional(readOnly = true)
    public List<ProjectResponse> listMyProjects(Actor actor) {
        return toResponses(projectRepository.findAllInvolving(actor.userId()));
    }

    // Admin review queue, oldest first
    @Transactional(readOnly = true)
    public List<ProjectResponse> listPendingProjects() {
        return toResponses(projectRepository.findAllByApprovedFalseOrderByCreatedAtAsc());
    }

    // Admin content list: every project, newest first
    @Transactional(readOnly = true)
    public List<ProjectResponse> listAllProjects() {
        return toResponses(projectRepository.findAllByOrderByCreatedAtDesc());
    }

    @Transactional
    public ProjectResponse updateProject(Long id, ProjectRequest request, Actor actor) {
        Project project = findEditableProject(id, actor);
        Set<Long> memberIds = withCreator(request.memberIds(), project.getCreatedById());
        peopleLookup.ensureMembers(memberIds);
        project.update(request.title(), request.summary(), request.description(), blankToNull(request.githubUrl()), memberIds);
        contentImageService.syncProject(id, request.description());
        markEdited(project, actor);
        return toResponse(project);
    }

    @Transactional
    public ProjectResponse approveProject(Long id) {
        Project project = findProject(id);
        project.approve();
        return toResponse(project);
    }

    @Transactional
    public ProjectResponse addPhoto(Long id, MultipartFile photo, Actor actor) {
        Project project = findEditableProject(id, actor);
        project.addPhoto(storageService.store(photo, PHOTO_FOLDER));
        markEdited(project, actor);
        // Flush so the new photo has its id in the response
        return toResponse(projectRepository.saveAndFlush(project));
    }

    // Removing a photo doesn't need a new review
    @Transactional
    public ProjectResponse removePhoto(Long id, Long photoId, Actor actor) {
        Project project = findEditableProject(id, actor);
        ProjectPhoto photo = project.getPhotos().stream()
                .filter(p -> p.getId().equals(photoId))
                .findFirst()
                .orElseThrow(() -> new NotFoundException("Photo", photoId));
        project.removePhoto(photo);
        storageService.delete(photo.getPath());
        return toResponse(project);
    }

    // Its blog posts stay, as org news
    @Transactional
    public void deleteProject(Long id, Actor actor) {
        Project project = findEditableProject(id, actor);
        blogPostRepository.detachFromProject(id);
        project.getPhotos().forEach(photo -> storageService.delete(photo.getPath()));
        contentImageService.deleteForProject(id);
        projectRepository.delete(project);
    }

    Project findProject(Long id) {
        return projectRepository.findById(id)
                .orElseThrow(() -> new NotFoundException("Project", id));
    }

    private Project findEditableProject(Long id, Actor actor) {
        Project project = findProject(id);
        if (!actor.isAdmin() && !actor.is(project.getCreatedById())) {
            throw new ForbiddenException("Only the project's creator or an admin can change it");
        }
        return project;
    }

    private boolean canView(Project project, Actor actor) {
        return actor != null && (actor.isAdmin() || actor.is(project.getCreatedById()) || project.getMemberIds().contains(actor.userId()));
    }

    private void markEdited(Project project, Actor actor) {
        if (!actor.isAdmin()) {
            project.markPending();
        }
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value;
    }

    private static Set<Long> withCreator(Set<Long> memberIds, Long creatorId) {
        Set<Long> ids = new LinkedHashSet<>();
        ids.add(creatorId);
        ids.addAll(memberIds);
        return ids;
    }

    private ProjectResponse toResponse(Project project) {
        return toResponses(List.of(project)).getFirst();
    }

    // One user lookup for the whole list
    private List<ProjectResponse> toResponses(List<Project> projects) {
        Set<Long> userIds = new HashSet<>();
        projects.forEach(p -> {
            userIds.add(p.getCreatedById());
            userIds.addAll(p.getMemberIds());
        });
        Map<Long, PersonSummary> people = peopleLookup.byIds(userIds);
        return projects.stream()
                .map(p -> ProjectResponse.from(
                        p,
                        people.get(p.getCreatedById()),
                        p.getMemberIds().stream().map(people::get).filter(Objects::nonNull).toList(),
                        p.getPhotos().stream().map(photo -> new ProjectPhotoResponse(photo.getId(), storageService.urlFor(photo.getPath()))).toList()))
                .toList();
    }
}
