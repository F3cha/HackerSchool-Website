package hackerschool.website.auth.service;

import hackerschool.website.auth.domain.PasswordTokenPurpose;
import hackerschool.website.auth.event.PasswordResetRequestedEvent;
import hackerschool.website.shared.mail.MailProperties;
import hackerschool.website.shared.mail.MailService;
import hackerschool.website.user.event.MemberCreatedEvent;
import hackerschool.website.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Sends auth emails after the transaction commits, off the request thread.
 * A failed send is logged by Spring's async handler and does not fail the request.
 */
@Component
@RequiredArgsConstructor
public class AuthMailListener {
    private final MailService mailService;
    private final MailProperties mailProperties;
    private final PasswordTokenService passwordTokenService;
    private final UserRepository userRepository;

    @Async
    @TransactionalEventListener
    public void onPasswordResetRequested(PasswordResetRequestedEvent event) {
        mailService.send(event.email(), "Reset your HackerSchool password", """
                Hi %s,

                Someone asked to reset the password of your HackerSchool account.
                Choose a new one here (the link works for %d minutes):

                %s

                If it wasn't you, ignore this email; your password stays the same.
                """.formatted(event.name(), PasswordTokenPurpose.RESET.validity().toMinutes(), link(event.token())));
    }

    @Async
    @TransactionalEventListener
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void onMemberCreated(MemberCreatedEvent event) {
        String token = passwordTokenService.issue(userRepository.getReferenceById(event.userId()), PasswordTokenPurpose.INVITE);
        mailService.send(event.email(), "Welcome to HackerSchool", """
                Hi %s,

                An account was created for you on the HackerSchool website.
                Set your password here (the link works for %d days):

                %s
                """.formatted(event.name(), PasswordTokenPurpose.INVITE.validity().toDays(), link(token)));
    }

    private String link(String token) {
        return mailProperties.frontendUrl() + "/set-password?token=" + token;
    }
}
