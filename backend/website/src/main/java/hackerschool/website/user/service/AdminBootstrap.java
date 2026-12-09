package hackerschool.website.user.service;

import hackerschool.website.user.domain.Admin;
import hackerschool.website.user.domain.Role;
import hackerschool.website.user.dto.CreateMemberRequest;
import hackerschool.website.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

/**
 * First run only: if {@code app.bootstrap.admin-email} is set and there is no admin yet, creates one.
 * Creating a member sends the usual invite email, so the admin sets their password through that link.
 * Once any admin exists this does nothing, so the setting can stay in place.
 */
@Slf4j
@Component
@RequiredArgsConstructor
class AdminBootstrap implements ApplicationRunner {
    private final UserService userService;
    private final UserRepository userRepository;

    @Value("${app.bootstrap.admin-email:}")
    private String adminEmail;

    @Value("${app.bootstrap.admin-name:Admin}")
    private String adminName;

    @Override
    public void run(ApplicationArguments args) {
        if (adminEmail.isBlank()) {
            return;
        }
        if (!userRepository.findAllByType(Admin.class).isEmpty()) {
            log.debug("An admin already exists; skipping admin bootstrap");
            return;
        }
        // The type can't change after creation, so an existing non-admin account is left alone
        if (userRepository.existsByEmail(adminEmail.trim().toLowerCase())) {
            log.warn("Admin bootstrap skipped: {} already belongs to a non-admin user", adminEmail);
            return;
        }
        userService.createMember(new CreateMemberRequest(adminName, adminEmail, null, null, null), Role.ADMIN);
        log.info("Created the first admin ({}); an invite email with the set-password link is on its way", adminEmail);
    }
}
