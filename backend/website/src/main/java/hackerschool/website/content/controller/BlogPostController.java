package hackerschool.website.content.controller;

import hackerschool.website.content.dto.BlogPostRequest;
import hackerschool.website.content.dto.BlogPostResponse;
import hackerschool.website.content.service.BlogPostService;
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
@RequestMapping("/api/blogposts")
@RequiredArgsConstructor
public class BlogPostController {

    private final BlogPostService blogPostService;

    // Public: approved posts, newest first. ?projectId= for one project's news.
    @GetMapping
    public PageResponse<BlogPostResponse> listApproved(@RequestParam(required = false) Long projectId,
                                                       @RequestParam(defaultValue = "0") int page,
                                                       @RequestParam(defaultValue = "10") int size) {
        return blogPostService.listApprovedBlogPosts(projectId, page, size);
    }

    @GetMapping("/{id}")
    public BlogPostResponse getBlogPost(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
        return blogPostService.getBlogPost(id, Actor.from(jwt));
    }

    @GetMapping("/mine")
    @PreAuthorize(Access.MEMBER)
    public List<BlogPostResponse> listMine(@AuthenticationPrincipal Jwt jwt) {
        return blogPostService.listMyBlogPosts(Actor.from(jwt));
    }

    // Admin: everything, approved or not, newest first
    @GetMapping("/all")
    @PreAuthorize(Access.ADMIN)
    public List<BlogPostResponse> listAll() {
        return blogPostService.listAllBlogPosts();
    }

    @GetMapping("/pending")
    @PreAuthorize(Access.ADMIN)
    public List<BlogPostResponse> listPending() {
        return blogPostService.listPendingBlogPosts();
    }

    @PostMapping
    @PreAuthorize(Access.MEMBER)
    @ResponseStatus(HttpStatus.CREATED)
    public BlogPostResponse createBlogPost(@Valid @RequestBody BlogPostRequest request, @AuthenticationPrincipal Jwt jwt) {
        return blogPostService.createBlogPost(request, Actor.from(jwt));
    }

    @PutMapping("/{id}")
    @PreAuthorize(Access.MEMBER)
    public BlogPostResponse updateBlogPost(@PathVariable Long id, @Valid @RequestBody BlogPostRequest request, @AuthenticationPrincipal Jwt jwt) {
        return blogPostService.updateBlogPost(id, request, Actor.from(jwt));
    }

    @PutMapping(value = "/{id}/image", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize(Access.MEMBER)
    public BlogPostResponse updateImage(@PathVariable Long id, @RequestParam("image") MultipartFile image, @AuthenticationPrincipal Jwt jwt) {
        return blogPostService.updateImage(id, image, Actor.from(jwt));
    }

    @DeleteMapping("/{id}/image")
    @PreAuthorize(Access.MEMBER)
    public BlogPostResponse removeImage(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
        return blogPostService.removeImage(id, Actor.from(jwt));
    }

    @PostMapping("/{id}/approve")
    @PreAuthorize(Access.ADMIN)
    public BlogPostResponse approveBlogPost(@PathVariable Long id) {
        return blogPostService.approveBlogPost(id);
    }

    @DeleteMapping("/{id}")
    @PreAuthorize(Access.MEMBER)
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteBlogPost(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
        blogPostService.deleteBlogPost(id, Actor.from(jwt));
    }
}
