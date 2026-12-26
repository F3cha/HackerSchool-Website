package hackerschool.website.auth.service;

import hackerschool.website.auth.domain.ExternalUser;
import hackerschool.website.auth.domain.PasswordTokenPurpose;
import hackerschool.website.auth.dto.AuthResponse;
import hackerschool.website.auth.dto.ForgotPasswordRequest;
import hackerschool.website.auth.dto.LoginRequest;
import hackerschool.website.auth.dto.RegisterRequest;
import hackerschool.website.auth.dto.SetPasswordRequest;
import hackerschool.website.auth.event.PasswordResetRequestedEvent;
import hackerschool.website.auth.repository.ExternalUserRepository;
import hackerschool.website.user.domain.User;
import hackerschool.website.user.dto.CreateClientRequest;
import hackerschool.website.user.dto.UserResponse;
import hackerschool.website.user.repository.UserRepository;
import hackerschool.website.user.service.UserService;
import hackerschool.website.shared.exception.BadRequestException;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;

@Service
@RequiredArgsConstructor
public class AuthService {
    private final AuthenticationManager authenticationManager;
    private final JwtTokenProvider jwtTokenProvider;
    private final PasswordEncoder passwordEncoder;
    private final ExternalUserRepository externalUserRepository;
    private final UserRepository userRepository;
    private final UserService userService;
    private final PasswordTokenService passwordTokenService;
    private final ApplicationEventPublisher eventPublisher;
    private final LoginAttemptService loginAttemptService;
    private final PasswordResetLimiter passwordResetLimiter;

    // Public sign-up: creates a client with a password login and logs them in
    @Transactional
    public AuthResponse register(RegisterRequest request) {
        //TODO add captcha verification here
        UserResponse user = userService.createClient(new CreateClientRequest(request.name(), request.email(), request.phoneNumber()));
        externalUserRepository.save(new ExternalUser(userRepository.getReferenceById(user.id()), passwordEncoder.encode(request.password())));
        return issueToken(user);
    }

    // Wrong email or password is 401; the 3rd failure in a row locks this email + IP for 10 minutes (429)
    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request, String ip) {
        String email = normalizeEmail(request.email());
        loginAttemptService.checkNotLocked(email, ip);
        Authentication authentication;
        try {
            authentication = authenticationManager.authenticate(
                    UsernamePasswordAuthenticationToken.unauthenticated(email, request.password()));
        } catch (AuthenticationException e) {
            loginAttemptService.recordFailure(email, ip);
            throw e;
        }
        loginAttemptService.recordSuccess(email, ip);
        AuthenticatedUser principal = (AuthenticatedUser) authentication.getPrincipal();
        return issueToken(userService.getUser(principal.id()));
    }

    // 202 whether or not the account exists, so emails can't be probed. 2 requests per email per day, then 429.
    @Transactional
    public void forgotPassword(ForgotPasswordRequest request) {
        String email = normalizeEmail(request.email());
        passwordResetLimiter.acquire(email);
        userRepository.findByEmail(email).ifPresent(user -> {
            String token = passwordTokenService.issue(user, PasswordTokenPurpose.RESET);
            eventPublisher.publishEvent(new PasswordResetRequestedEvent(user.getEmail(), user.getName(), token));
        });
    }

    // Reset and invite links both land here. Creates the password login if the user had none, then logs them in.
    @Transactional
    public AuthResponse setPassword(SetPasswordRequest request) {
        User user = passwordTokenService.consume(request.token()).getUser();
        String passwordHash = passwordEncoder.encode(request.password());
        externalUserRepository.findByUserId(user.getId()).ifPresentOrElse(
                login -> login.changePassword(passwordHash),
                () -> externalUserRepository.save(new ExternalUser(user, passwordHash)));
        loginAttemptService.clear(user.getEmail());
        return issueToken(userService.getUser(user.getId()));
    }

    // The user deletes themselves; the password proves it's really them. 400 (not 401) on a wrong one,
    // so the frontend doesn't take it as an expired session.
    @Transactional
    public void deleteMyAccount(Long userId, String password) {
        boolean confirmed = externalUserRepository.findByUserId(userId)
                .map(login -> passwordEncoder.matches(password, login.getPasswordHash()))
                .orElse(false);
        if (!confirmed) {
            throw new BadRequestException("Wrong password");
        }
        String email = userService.getUser(userId).email();
        userService.deleteUser(userId);
        loginAttemptService.clear(email);
    }

    @Transactional(readOnly = true)
    public UserResponse currentUser(Long userId) {
        return userService.getUser(userId);
    }

    private static String normalizeEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }

    private AuthResponse issueToken(UserResponse user) {
        String token = jwtTokenProvider.generateToken(user.id(), user.email(), user.role());
        return AuthResponse.bearer(token, jwtTokenProvider.expiresInSeconds(), user);
    }

}
