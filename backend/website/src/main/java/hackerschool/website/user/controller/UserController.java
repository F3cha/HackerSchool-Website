package hackerschool.website.user.controller;

import hackerschool.website.user.domain.Role;
import hackerschool.website.user.dto.*;
import hackerschool.website.user.service.UserService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

// Admin-only user management. Self-service endpoints (/api/users/me) will live elsewhere.
@RestController
@RequestMapping("/api/admin/users")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class UserController {

    private final UserService userService;

    // Optional ?role= filters by exact type (MEMBER excludes EXTERNALMEMBER and ADMIN)
    @GetMapping
    public List<UserResponse> listUsers(@RequestParam(required = false) Role role) {
        return role == null ? userService.listUsers() : userService.listUsersByRole(role);
    }

    @GetMapping("/{id}")
    public UserResponse getUser(@PathVariable Long id) {
        return userService.getUser(id);
    }

    @PostMapping("/clients")
    @ResponseStatus(HttpStatus.CREATED)
    public UserResponse createClient(@Valid @RequestBody CreateClientRequest request) {
        return userService.createClient(request);
    }

    // role is MEMBER, EXTERNALMEMBER or ADMIN
    @PostMapping("/members")
    @ResponseStatus(HttpStatus.CREATED)
    public UserResponse createMember(@Valid @RequestBody CreateMemberRequest request, @RequestParam(defaultValue = "MEMBER") Role role) {
        return userService.createMember(request, role);
    }

    @PutMapping("/{id}")
    public UserResponse updateUser(@PathVariable Long id, @Valid @RequestBody UpdateUserRequest request) {
        return userService.updateUser(id, request);
    }

    @PutMapping("/{id}/profile")
    public UserResponse updateMemberProfile(@PathVariable Long id, @Valid @RequestBody UpdateMemberProfileRequest request) {
        return userService.updateMemberProfile(id, request);
    }

    @PutMapping(value = "/{id}/photo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public UserResponse updateMemberPhoto(@PathVariable Long id, @RequestParam("photo") MultipartFile photo) {
        return userService.updateMemberPhoto(id, photo);
    }

    @DeleteMapping("/{id}/photo")
    public UserResponse removeMemberPhoto(@PathVariable Long id) {
        return userService.removeMemberPhoto(id);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteUser(@PathVariable Long id) {
        userService.deleteUser(id);
    }
}
