package hackerschool.website.user.controller;

import hackerschool.website.shared.security.Access;
import hackerschool.website.shared.security.Actor;
import hackerschool.website.user.dto.UpdateMyProfileRequest;
import hackerschool.website.user.dto.UserResponse;
import hackerschool.website.user.service.UserService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

// The logged-in user's own profile. Only members (any kind, admins included) have a photo and bio; clients don't.
@RestController
@RequestMapping("/api/users/me")
@RequiredArgsConstructor
public class ProfileController {

    private final UserService userService;

    // Name, phone and (members) bio; the email and job title can't be changed here
    @PutMapping
    @PreAuthorize(Access.ANY_USER)
    public UserResponse updateMyProfile(@Valid @RequestBody UpdateMyProfileRequest request, @AuthenticationPrincipal Jwt jwt) {
        return userService.updateMyProfile(Actor.from(jwt).userId(), request);
    }

    // JPEG, PNG or WebP, up to 5 MB; replaces the old photo
    @PutMapping(value = "/photo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize(Access.MEMBER)
    public UserResponse updateMyPhoto(@RequestParam("photo") MultipartFile photo, @AuthenticationPrincipal Jwt jwt) {
        return userService.updateMemberPhoto(Actor.from(jwt).userId(), photo);
    }

    @DeleteMapping("/photo")
    @PreAuthorize(Access.MEMBER)
    public UserResponse removeMyPhoto(@AuthenticationPrincipal Jwt jwt) {
        return userService.removeMemberPhoto(Actor.from(jwt).userId());
    }
}
