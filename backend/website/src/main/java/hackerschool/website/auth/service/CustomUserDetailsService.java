package hackerschool.website.auth.service;

import hackerschool.website.auth.domain.ExternalUser;
import hackerschool.website.auth.repository.ExternalUserRepository;
import hackerschool.website.user.domain.User;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;

/**
 * Looks up password logins by email for Spring's {@code DaoAuthenticationProvider}.
 */
@Service
@RequiredArgsConstructor
public class CustomUserDetailsService implements UserDetailsService {

    private final ExternalUserRepository externalUserRepository;

    @Override
    @Transactional(readOnly = true)
    public UserDetails loadUserByUsername(String email) throws UsernameNotFoundException {
        ExternalUser login = externalUserRepository.findByEmail(email.trim().toLowerCase(Locale.ROOT))
                .orElseThrow(() -> new UsernameNotFoundException("No password login for " + email));
        User user = login.getUser();
        return new AuthenticatedUser(user.getId(), user.getEmail(), login.getPasswordHash(), user.getRole());
    }
}
