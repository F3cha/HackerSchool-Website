package hackerschool.website.content.controller;

import hackerschool.website.content.dto.ContentImageResponse;
import hackerschool.website.content.service.ContentImageService;
import hackerschool.website.shared.security.Access;
import hackerschool.website.shared.security.Actor;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/content-images")
@RequiredArgsConstructor
public class ContentImageController {

    private final ContentImageService contentImageService;

    // An image for the text of a post or project. Saving that text keeps it; unused, it's deleted after a day.
    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize(Access.MEMBER)
    @ResponseStatus(HttpStatus.CREATED)
    public ContentImageResponse upload(@RequestParam("image") MultipartFile image, @AuthenticationPrincipal Jwt jwt) {
        return contentImageService.upload(image, Actor.from(jwt));
    }
}
