package hackerschool.website.shared.mail;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * {@code app.mail.*}: the From address and the frontend base URL used for links in emails.
 */
@ConfigurationProperties("app.mail")
public record MailProperties(String from, String frontendUrl) {
}
