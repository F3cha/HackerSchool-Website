package hackerschool.website.auth.service;

import hackerschool.website.auth.domain.PasswordToken;
import hackerschool.website.auth.domain.PasswordTokenPurpose;
import hackerschool.website.auth.repository.PasswordTokenRepository;
import hackerschool.website.shared.exception.BadRequestException;
import hackerschool.website.user.domain.User;
import lombok.RequiredArgsConstructor;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.concurrent.TimeUnit;

@Service
@RequiredArgsConstructor
public class PasswordTokenService {
    private static final SecureRandom RANDOM = new SecureRandom();
    private final PasswordTokenRepository passwordTokenRepository;

    // Returns the raw token for the email link; only its hash is saved
    @Transactional
    public String issue(User user, PasswordTokenPurpose purpose) {
        Instant now = Instant.now();
        passwordTokenRepository.invalidateUnused(user.getId(), purpose, now);
        byte[] raw = new byte[32];
        RANDOM.nextBytes(raw);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(raw);
        passwordTokenRepository.save(new PasswordToken(user, hash(token), purpose, now));
        return token;
    }

    // Marks the token as used and returns it; wrong, used and expired tokens all get the same error
    @Transactional
    public PasswordToken consume(String token) {
        Instant now = Instant.now();
        PasswordToken passwordToken = passwordTokenRepository.findByTokenHash(hash(token))
                .filter(t -> t.isUsable(now))
                .orElseThrow(() -> new BadRequestException("This link is invalid or has expired"));
        passwordToken.markUsed(now);
        return passwordToken;
    }

    @Scheduled(fixedDelay = 1, timeUnit = TimeUnit.HOURS)
    @Transactional
    public void deleteExpired() {
        passwordTokenRepository.deleteExpired(Instant.now());
    }

    private static String hash(String token) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 is always available", e);
        }
    }
}
