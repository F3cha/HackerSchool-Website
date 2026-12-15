package hackerschool.website.content.service;

import hackerschool.website.content.domain.ContentImage;
import hackerschool.website.content.dto.ContentImageResponse;
import hackerschool.website.content.repository.ContentImageRepository;
import hackerschool.website.shared.exception.ConflictException;
import hackerschool.website.shared.security.Actor;
import hackerschool.website.shared.storage.StorageService;
import hackerschool.website.user.event.UserDeletedEvent;
import lombok.RequiredArgsConstructor;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;
import java.util.concurrent.TimeUnit;
import java.util.function.Consumer;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * Images inside the text of blog posts and projects. Uploading one returns its URL for the Markdown;
 * saving the text links the images it mentions and releases the ones it no longer does.
 * Released or never-used images are deleted after {@link #GRACE_PERIOD}, and with their post or project.
 */
@Service
@RequiredArgsConstructor
public class ContentImageService {
    static final String FOLDER = "content";
    static final Duration GRACE_PERIOD = Duration.ofHours(24);
    // Keeps one person from filling the disk with images they never use
    static final int MAX_UNUSED_PER_USER = 30;
    // The storage key inside an image URL, e.g. /files/content/3f2a....jpg -> content/3f2a....jpg
    private static final Pattern IMAGE_KEY = Pattern.compile("/(" + FOLDER + "/[0-9a-f-]{36}\\.(?:jpg|png))");

    private final ContentImageRepository contentImageRepository;
    private final StorageService storageService;

    @Transactional
    public ContentImageResponse upload(MultipartFile image, Actor actor) {
        if (contentImageRepository.countByUploaderIdAndUnusedSinceIsNotNull(actor.userId()) >= MAX_UNUSED_PER_USER) {
            throw new ConflictException("Too many images that aren't in any post yet. Save your post, or try again tomorrow.");
        }
        String key = storageService.store(image, FOLDER);
        contentImageRepository.save(new ContentImage(key, actor.userId()));
        return new ContentImageResponse(storageService.urlFor(key));
    }

    // After a blog post's text is saved
    @Transactional
    public void syncBlogPost(Long blogPostId, String markdown) {
        sync(markdown, contentImageRepository.findAllByBlogPostId(blogPostId), image -> image.useInBlogPost(blogPostId));
    }

    // After a project's description is saved
    @Transactional
    public void syncProject(Long projectId, String markdown) {
        sync(markdown, contentImageRepository.findAllByProjectId(projectId), image -> image.useInProject(projectId));
    }

    @Transactional
    public void deleteForBlogPost(Long blogPostId) {
        delete(contentImageRepository.findAllByBlogPostId(blogPostId));
    }

    @Transactional
    public void deleteForProject(Long projectId) {
        delete(contentImageRepository.findAllByProjectId(projectId));
    }

    // For the user's data export: every image they uploaded, used or not
    @Transactional(readOnly = true)
    public List<String> listMyImageUrls(Actor actor) {
        return contentImageRepository.findAllByUploaderIdOrderByCreatedAtDesc(actor.userId()).stream()
                .map(image -> storageService.urlFor(image.getPath()))
                .toList();
    }

    // A deleted user's unused uploads go; images in posts and projects stay with them, like the text does
    @EventListener
    public void onUserDeleted(UserDeletedEvent event) {
        delete(contentImageRepository.findAllByUploaderIdAndUnusedSinceIsNotNull(event.userId()));
    }

    @Scheduled(fixedDelay = 1, initialDelay = 1, timeUnit = TimeUnit.HOURS)
    @Transactional
    public void deleteUnused() {
        deleteUnusedSince(LocalDateTime.now().minus(GRACE_PERIOD));
    }

    // Deletes images that have been unused since before the given time
    @Transactional
    public void deleteUnusedSince(LocalDateTime cutoff) {
        delete(contentImageRepository.findAllByUnusedSinceBefore(cutoff));
    }

    /**
     * Links the images the text mentions that nobody uses yet, and releases the owner's images it no longer mentions.
     * An image another post or project already uses is left with it.
     */
    private void sync(String markdown, List<ContentImage> current, Consumer<ContentImage> use) {
        Set<String> mentioned = keysIn(markdown);
        current.stream().filter(image -> !mentioned.contains(image.getPath())).forEach(ContentImage::release);
        if (!mentioned.isEmpty()) {
            contentImageRepository.findAllByPathIn(mentioned).stream().filter(ContentImage::isUnused).forEach(use);
        }
    }

    private void delete(List<ContentImage> images) {
        images.forEach(image -> storageService.delete(image.getPath()));
        contentImageRepository.deleteAll(images);
    }

    static Set<String> keysIn(String markdown) {
        Matcher matcher = IMAGE_KEY.matcher(markdown == null ? "" : markdown);
        return matcher.results().map(result -> result.group(1)).collect(Collectors.toSet());
    }
}
