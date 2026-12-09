package hackerschool.website.auth.controller;

import hackerschool.website.auth.dto.AuthResponse;
import hackerschool.website.auth.dto.ForgotPasswordRequest;
import hackerschool.website.auth.dto.LoginRequest;
import hackerschool.website.auth.dto.RegisterRequest;
import hackerschool.website.auth.dto.SetPasswordRequest;
import hackerschool.website.auth.service.AuthService;
import hackerschool.website.user.dto.UserResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public AuthResponse register(@Valid @RequestBody RegisterRequest request) {
        return authService.register(request);
    }

    @PostMapping("/login")
    // Behind a reverse proxy, set server.forward-headers-strategy so getRemoteAddr() is the real client IP
    public AuthResponse login(@Valid @RequestBody LoginRequest request, HttpServletRequest httpRequest) {
        return authService.login(request, httpRequest.getRemoteAddr());
    }

    // 202 whether or not the email exists
    @PostMapping("/forgot-password")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public void forgotPassword(@Valid @RequestBody ForgotPasswordRequest request) {
        authService.forgotPassword(request);
    }

    // For both reset and invite links; logs the user in
    @PostMapping("/set-password")
    public AuthResponse setPassword(@Valid @RequestBody SetPasswordRequest request) {
        return authService.setPassword(request);
    }

    // The JWT subject is the user id
    @GetMapping("/me")
    public UserResponse me(@AuthenticationPrincipal Jwt jwt) {
        return authService.currentUser(Long.valueOf(jwt.getSubject()));
    }
}
