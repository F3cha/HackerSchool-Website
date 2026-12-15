package hackerschool.website.content.service;

import hackerschool.website.content.domain.BlogPost;
import hackerschool.website.content.domain.Project;
import hackerschool.website.content.dto.BlogPostRequest;
import hackerschool.website.content.dto.BlogPostResponse;
import hackerschool.website.content.dto.PersonSummary;
import hackerschool.website.content.repository.BlogPostRepository;
import hackerschool.website.shared.dto.PageResponse;
import hackerschool.website.shared.exception.ForbiddenException;
import hackerschool.website.shared.exception.NotFoundException;
import hackerschool.website.shared.security.Actor;
import hackerschool.website.shared.storage.StorageService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.Map;

/**
 * Any member can write a post; only its author or an admin can change or delete it.
 * Posts by non-admins (and their later edits) wait for admin approval before they are public.
 */
@Service
@RequiredArgsConstructor
public class BlogPostService {
    private static final String IMAGE_FOLDER = "blog";
    private static final int MAX_PAGE_SIZE = 50;
    private final BlogPostRepository blogPostRepository;
    private final ProjectService projectService;
    private final StorageService storageService;
    private final PeopleLookup peopleLookup;
    private final ContentImageService contentImageService;

    @Transactional
    public BlogPostResponse createBlogPost(BlogPostRequest request, Actor actor) {
        BlogPost blogPost = new BlogPost(request.title(), request.content(), actor.userId(), findProject(request.projectId()));
        if (actor.isAdmin()) {
            blogPost.approve();
        }
        BlogPost saved = blogPostRepository.save(blogPost);
        contentImageService.syncBlogPost(saved.getId(), saved.getContent());
        return toResponse(saved);
    }

    // Public sees approved posts; the author and admins also see pending ones
    @Transactional(readOnly = true)
    public BlogPostResponse getBlogPost(Long id, Actor actor) {
        BlogPost blogPost = findBlogPost(id);
        if (!blogPost.isApproved() && !(actor != null && (actor.isAdmin() || actor.is(blogPost.getAuthorId())))) {
            throw new NotFoundException("Blog post", id);
        }
        return toResponse(blogPost);
    }

    // Public page, newest first. With projectId: only that project's posts.
    @Transactional(readOnly = true)
    public PageResponse<BlogPostResponse> listApprovedBlogPosts(Long projectId, int page, int size) {
        PageRequest pageRequest = PageRequest.of(page, Math.min(size, MAX_PAGE_SIZE), Sort.by(Sort.Direction.DESC, "createdAt"));
        Page<BlogPost> posts = projectId == null
                ? blogPostRepository.findAllByApprovedTrue(pageRequest)
                : blogPostRepository.findAllByApprovedTrueAndProjectId(projectId, pageRequest);
        return PageResponse.from(posts, this::toResponses);
    }

    @Transactional(readOnly = true)
    public List<BlogPostResponse> listMyBlogPosts(Actor actor) {
        return toResponses(blogPostRepository.findAllByAuthorIdOrderByCreatedAtDesc(actor.userId()));
    }

    // Admin content list: every post, newest first
    @Transactional(readOnly = true)
    public List<BlogPostResponse> listAllBlogPosts() {
        return toResponses(blogPostRepository.findAllByOrderByCreatedAtDesc());
    }

    // Admin review queue, oldest first
    @Transactional(readOnly = true)
    public List<BlogPostResponse> listPendingBlogPosts() {
        return toResponses(blogPostRepository.findAllByApprovedFalseOrderByCreatedAtAsc());
    }

    @Transactional
    public BlogPostResponse updateBlogPost(Long id, BlogPostRequest request, Actor actor) {
        BlogPost blogPost = findEditableBlogPost(id, actor);
        blogPost.update(request.title(), request.content(), findProject(request.projectId()));
        contentImageService.syncBlogPost(id, request.content());
        markEdited(blogPost, actor);
        return toResponse(blogPost);
    }

    @Transactional
    public BlogPostResponse approveBlogPost(Long id) {
        BlogPost blogPost = findBlogPost(id);
        blogPost.approve();
        return toResponse(blogPost);
    }

    // Stores the new image first and only deletes the old one once the swap is done
    @Transactional
    public BlogPostResponse updateImage(Long id, MultipartFile image, Actor actor) {
        BlogPost blogPost = findEditableBlogPost(id, actor);
        String oldImage = blogPost.getImagePath();
        blogPost.updateImagePath(storageService.store(image, IMAGE_FOLDER));
        storageService.delete(oldImage);
        markEdited(blogPost, actor);
        return toResponse(blogPost);
    }

    @Transactional
    public BlogPostResponse removeImage(Long id, Actor actor) {
        BlogPost blogPost = findEditableBlogPost(id, actor);
        storageService.delete(blogPost.getImagePath());
        blogPost.updateImagePath(null);
        return toResponse(blogPost);
    }

    @Transactional
    public void deleteBlogPost(Long id, Actor actor) {
        BlogPost blogPost = findEditableBlogPost(id, actor);
        storageService.delete(blogPost.getImagePath());
        contentImageService.deleteForBlogPost(id);
        blogPostRepository.delete(blogPost);
    }

    private BlogPost findBlogPost(Long id) {
        return blogPostRepository.findById(id)
                .orElseThrow(() -> new NotFoundException("Blog post", id));
    }

    // Admins can change or delete anyone's post
    private BlogPost findEditableBlogPost(Long id, Actor actor) {
        BlogPost blogPost = findBlogPost(id);
        if (!actor.isAdmin() && !actor.is(blogPost.getAuthorId())) {
            throw new ForbiddenException("Only the author or an admin can change this post");
        }
        return blogPost;
    }

    private Project findProject(Long projectId) {
        return projectId == null ? null : projectService.findProject(projectId);
    }

    private void markEdited(BlogPost blogPost, Actor actor) {
        if (!actor.isAdmin()) {
            blogPost.markPending();
        }
    }

    private BlogPostResponse toResponse(BlogPost blogPost) {
        return toResponses(List.of(blogPost)).getFirst();
    }

    // One user lookup for the whole list
    private List<BlogPostResponse> toResponses(List<BlogPost> blogPosts) {
        Map<Long, PersonSummary> authors = peopleLookup.byIds(blogPosts.stream().map(BlogPost::getAuthorId).toList());
        return blogPosts.stream()
                .map(b -> BlogPostResponse.from(b, authors.get(b.getAuthorId()), storageService.urlFor(b.getImagePath())))
                .toList();
    }
}
